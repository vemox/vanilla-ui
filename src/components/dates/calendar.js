import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import * as model from "./calendar-model.js";

const KEY_MOVES = {
  ArrowLeft: { days: -1 }, ArrowRight: { days: 1 }, ArrowUp: { days: -7 }, ArrowDown: { days: 7 },
  PageUp: { months: -1 }, PageDown: { months: 1 },
};

/**
 * Month calendar (ARIA grid). Single-date or range selection, min/max/disabled dates, localised month and weekday names, and full
 * keyboard operation: arrows move by day/week, Home/End jump to the start/end of the week, PageUp/PageDown change month
 * (with Shift: year), Enter/Space select. Disabled dates are skipped by keyboard navigation, never focused. The heading is a live region,
 * so month changes are announced.
 *
 * Dates are ISO strings ("YYYY-MM-DD"); all arithmetic is timezone-independent (see calendar-model.js).
 *
 * - [options]
 * - [options.mode="single"]
 * - [options.value] controlled (a string, or `{ start, end }` in range mode)
 * - [options.defaultValue] uncontrolled initial value
 * - [options.min] - [options.max] - [options.disabledDates] - [options.isDateDisabled]
 * - [options.locale] default: the browser language - [options.firstDay] 0 = Sunday ... 6 (default: from the locale)
 * - [options.showOutsideDays=true] show days of neighbouring months (selectable when enabled)
 * - [options.fixedWeeks=false] always six rows - [options.captionLayout="label"] dropdown: month and year selects
 * - [options.bordered=true] false: no border/radius (when placed inside a framed container such as a popover)
 * - [options.showToday=false] a "Today" button - [options.minLength] - [options.maxLength] range length limits (days, inclusive)
 * - [options.defaultMonth] ISO date or month ("2026-03") shown initially - [options.label="Calendar"] - [options.today] ISO date to treat as today (tests)
 * - [options.onChange] user selections (range: after every pick; `end` is null until the second)
 * - [options.onMonthChange]
 * Returns with getValue(), setValue(value), getView(), setView(year, month), focusDate(iso?), update(patch), destroy()
 * @param {{ mode?: "single"|"range", value?: any, defaultValue?: any, onChange?: (value: any, event?: Event) => void, locale?: string, firstDay?: number, min?: string, max?: string, disabledDates?: string[]|Set<string>, isDateDisabled?: (date: string) => boolean, showOutsideDays?: boolean, fixedWeeks?: boolean, captionLayout?: "label"|"dropdown", showToday?: boolean, label?: string, today?: string, defaultMonth?: string, minLength?: number, maxLength?: number, bordered?: boolean, className?: string }} [options]
 */
export function Calendar(options = {}) {
  const props = withDefaults({ mode: "single", showOutsideDays: true, fixedWeeks: false, captionLayout: "label", showToday: false, label: msg("Calendar"), locale: typeof navigator === "undefined" ? "en-US" : navigator.language }, options);
  assertProp(props.mode === "single" || props.mode === "range", `mode must be "single" or "range"`);
  const disposer = new Disposer();
  const id = uid("calendar");
  const isRange = () => props.mode === "range";
  const firstDay = () => props.firstDay ?? model.getFirstDayOfWeek(props.locale);
  const todayDate = () => model.toDate(props.today) ?? model.today();
  const constraints = () => ({ min: props.min, max: props.max, disabledDates: props.disabledDates, isDisabled: props.isDateDisabled });
  const empty = () => (isRange() ? { start: null, end: null } : null);
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: empty() });

  /* ---- derived selection ---- */
  const selection = () => {
    const v = state.get();
    if (isRange()) return { start: model.toDate(v?.start), end: model.toDate(v?.end) };
    return { start: model.toDate(v), end: null };
  };

  /* ---- view + roving focus ---- */
  const sel0 = selection();
  let focused = model.moveDate(model.clampDate(sel0.start ?? model.toDate(/^\d{4}-\d{2}$/.test(props.defaultMonth ?? "") ? `${props.defaultMonth}-01` : props.defaultMonth) ?? todayDate(), props.min, props.max), {}, constraints());
  let view = { year: focused.year, month: focused.month };
  let hover = null;

  /* ---- structure ---- */
  const heading = h("h2", { id: `${id}-heading`, "aria-live": "polite", class: "vui-calendar__heading" });
  const prev = IconButton({ icon: AppIcon({ name: "chevron-left" }), label: msg("Previous month"), variant: "ghost", size: "sm", onClick: () => goToMonth(-1) });
  const next = IconButton({ icon: AppIcon({ name: "chevron-right" }), label: msg("Next month"), variant: "ghost", size: "sm", onClick: () => goToMonth(1) });
  const selectClass = "vui-calendar__select";
  const monthSelect = h("select", { "aria-label": msg("Month"), class: selectClass });
  const yearSelect = h("select", { "aria-label": msg("Year"), class: selectClass });
  const selects = h("div", { class: "vui-calendar__selects" }, monthSelect, yearSelect);
  const header = h("div", { class: "vui-calendar__header" }, prev, heading, selects, next);
  const thead = h("thead", {});
  const tbody = h("tbody", {});
  const grid = h("table", { role: "grid", "aria-labelledby": `${id}-heading`, class: "vui-calendar__grid" }, thead, tbody);
  const todayButton = Button({ label: msg("Today"), size: "sm", variant: "ghost", onClick: () => goToToday() });
  const root = h("div", { role: "group", "aria-label": props.label, class: cx("vui-calendar", props.className), "data-bordered": String(props.bordered !== false) }, header, grid, todayButton);

  const buttons = () => [...tbody.querySelectorAll("button[data-date]")];
  const buttonFor = (date) => tbody.querySelector(`button[data-date="${model.formatISODate(date)}"]`);

  function renderHeader() {
    const dropdown = props.captionLayout === "dropdown";
    heading.hidden = dropdown;
    selects.hidden = !dropdown;
    heading.textContent = model.formatDate({ ...view, day: 1 }, props.locale, { month: "long", year: "numeric" });
    if (dropdown) {
      monthSelect.replaceChildren(...Array.from({ length: 12 }, (_, i) => h("option", { value: String(i + 1) }, model.getMonthName(i + 1, props.locale))));
      const lo = model.toDate(props.min)?.year ?? view.year - 100;
      const hi = model.toDate(props.max)?.year ?? view.year + 100;
      yearSelect.replaceChildren(...Array.from({ length: Math.max(1, hi - lo + 1) }, (_, i) => h("option", { value: String(lo + i) }, String(lo + i))));
      monthSelect.value = String(view.month);
      yearSelect.value = String(view.year);
    }
    const prevDisabled = !model.canGoToPreviousMonth(view.year, view.month, props.min);
    const nextDisabled = !model.canGoToNextMonth(view.year, view.month, props.max);
    const hadFocus = (prevDisabled && document.activeElement === prev) || (nextDisabled && document.activeElement === next);
    prev.update({ disabled: prevDisabled });
    next.update({ disabled: nextDisabled });
    if (hadFocus) buttonFor(focused)?.focus(); // a disabled button cannot keep focus
    todayButton.hidden = !props.showToday;
  }

  function renderWeekdays() {
    const names = model.getWeekdayNames(props.locale, firstDay(), "short");
    const full = model.getWeekdayNames(props.locale, firstDay(), "long");
    thead.replaceChildren(h("tr", {}, ...names.map((name, i) => h("th", { scope: "col", abbr: full[i], class: "vui-calendar__weekday" }, name))));
  }

  function renderGrid() {
    const weeks = model.getMonthGrid(view.year, view.month, { firstDay: firstDay(), fixedWeeks: props.fixedWeeks });
    tbody.replaceChildren(...weeks.map((week) => h("tr", {}, ...week.map((cell) => {
      if (!cell.inMonth && !props.showOutsideDays) return h("td", { "aria-hidden": "true", class: "vui-calendar__cell" });
      const button = h("button", { type: "button", tabindex: "-1", "data-date": cell.iso, "aria-label": model.formatDate(cell.date, props.locale, { dateStyle: "full" }), class: "vui-calendar__day" }, String(cell.date.day));
      return h("td", { role: "gridcell", class: "vui-calendar__cell" }, button);
    }))));
    reflect();
  }

  /** Selection, today, disabled, outside-month, range preview and the roving tabindex, updated in place. */
  function reflect() {
    const { start, end } = selection();
    const t = todayDate();
    const previewRange = isRange() && start && !end && hover ? model.normalizeRange(start, hover) : null;
    const constraint = constraints();
    for (const button of buttons()) {
      const date = model.parseISODate(button.dataset.date);
      const selectedSingle = !isRange() && model.isSameDate(date, start);
      const isEdge = isRange() && (model.isSameDate(date, start) || model.isSameDate(date, end));
      const inRange = isRange() && start && end && model.isInRange(date, start, end);
      const disabled = model.isDateDisabled(date, constraint);
      button.dataset.selected = String(selectedSingle || isEdge);
      button.dataset.inRange = String(Boolean(inRange) && !isEdge);
      button.dataset.preview = String(Boolean(previewRange && model.isInRange(date, previewRange.start, previewRange.end)) && !isEdge);
      button.dataset.today = String(model.isSameDate(date, t));
      button.dataset.outside = String(date.month !== view.month);
      button.dataset.disabled = String(disabled);
      if (disabled) button.setAttribute("aria-disabled", "true"); else button.removeAttribute("aria-disabled");
      if (model.isSameDate(date, t)) button.setAttribute("aria-current", "date"); else button.removeAttribute("aria-current");
      button.parentElement.setAttribute("aria-selected", String(selectedSingle || isEdge || Boolean(inRange)));
      button.tabIndex = model.isSameDate(date, focused) ? 0 : -1;
    }
    if (!buttons().some((b) => b.tabIndex === 0)) buttons().find((b) => b.dataset.outside === "false" && b.dataset.disabled === "false")?.setAttribute("tabindex", "0");
  }

  function setView(year, month, { silent = false } = {}) {
    if (year === view.year && month === view.month) return;
    view = { year, month };
    renderGrid(); // the grid first: renderHeader() may need to move focus into it
    renderHeader();
    if (!silent) props.onMonthChange?.({ ...view });
  }
  function goToMonth(delta) {
    const target = model.addMonths({ ...view, day: 1 }, delta);
    focused = model.moveDate(model.addMonths(focused, delta), {}, constraints());
    setView(target.year, target.month);
    reflect();
  }
  function goToToday() {
    focused = model.moveDate(model.clampDate(todayDate(), props.min, props.max), {}, constraints());
    setView(focused.year, focused.month);
    reflect();
    buttonFor(focused)?.focus();
    if (!isRange() && !model.isDateDisabled(focused, constraints())) commit(focused, new Event("click"));
  }

  /** Apply a user pick (honouring controlled mode). */
  function commit(date, event) {
    if (model.isDateDisabled(date, constraints())) return;
    focused = date;
    let nextValue;
    if (isRange()) {
      const picked = model.pickRangeDate(selection(), date, { minLength: props.minLength, maxLength: props.maxLength });
      nextValue = { start: picked.start ? model.formatISODate(picked.start) : null, end: picked.end ? model.formatISODate(picked.end) : null };
    } else nextValue = model.formatISODate(date);
    if (!state.controlled) state.set(nextValue);
    if (date.month !== view.month || date.year !== view.year) setView(date.year, date.month);
    hover = null;
    reflect();
    props.onChange?.(nextValue, event);
  }

  /* ---- events ---- */
  listen(disposer, tbody, "click", (event) => {
    const button = event.target.closest("button[data-date]");
    if (!button || button.dataset.disabled === "true") return;
    commit(model.parseISODate(button.dataset.date), event);
  });
  // Keep the roving date in sync with DOM focus: a day can gain focus without going through our key handler (clicking a disabled day, a screen
  // reader's virtual cursor, script), and the next arrow key must continue from where focus really is.
  listen(disposer, tbody, "focusin", (event) => {
    const button = event.target.closest("button[data-date]");
    if (!button) return;
    const date = model.parseISODate(button.dataset.date);
    if (model.isSameDate(date, focused)) return;
    focused = date;
    reflect();
  });
  listen(disposer, tbody, "pointerover", (event) => {
    const button = event.target.closest("button[data-date]");
    if (!button || !isRange()) return;
    const date = model.parseISODate(button.dataset.date);
    if (!model.isSameDate(date, hover)) { hover = date; reflect(); }
  });
  listen(disposer, tbody, "pointerleave", () => { if (hover) { hover = null; reflect(); } });
  listen(disposer, tbody, "keydown", (event) => {
    if (!event.target.closest("button[data-date]")) return;
    let move = KEY_MOVES[event.key];
    if (event.key === "PageUp" || event.key === "PageDown") move = event.shiftKey ? { years: event.key === "PageUp" ? -1 : 1 } : move;
    if (event.key === "Home") move = { days: -((model.dayOfWeek(focused) - firstDay() + 7) % 7) };
    if (event.key === "End") move = { days: 6 - ((model.dayOfWeek(focused) - firstDay() + 7) % 7) };
    if (!move) return;
    event.preventDefault();
    const target = model.moveDate(focused, move, constraints());
    if (model.isSameDate(target, focused)) return;
    focused = target;
    if (target.month !== view.month || target.year !== view.year) setView(target.year, target.month);
    if (isRange()) hover = target;
    reflect();
    buttonFor(target)?.focus();
  });
  const fromSelects = (year, month) => {
    focused = model.moveDate(model.clampDate({ year, month, day: Math.min(focused.day, model.daysInMonth(year, month)) }, props.min, props.max), {}, constraints());
    setView(focused.year, focused.month);
    reflect();
  };
  listen(disposer, monthSelect, "change", () => fromSelects(view.year, Number(monthSelect.value)));
  listen(disposer, yearSelect, "change", () => fromSelects(Number(yearSelect.value), view.month));
  disposer.add(() => { prev.destroy(); next.destroy(); todayButton.destroy(); });

  renderWeekdays();
  renderHeader();
  renderGrid();

  return defineComponent(root, "calendar", disposer, {
    grid,
    /** @returns {string|null|{start: string|null, end: string|null}} */
    getValue: () => (isRange() ? { ...state.get() } : state.get()),
    /** Programmatic change; no callback. Moves the view to the selected date. */
    setValue(value) {
      state.set(value ?? empty());
      const { start } = selection();
      if (start) {
        focused = model.moveDate(start, {}, constraints());
        setView(focused.year, focused.month, { silent: true });
      }
      reflect();
    },
    getView: () => ({ ...view }),
    setView(year, month) {
      focused = model.moveDate(model.clampDate({ year, month, day: Math.min(focused.day, model.daysInMonth(year, month)) }, props.min, props.max), {}, constraints());
      setView(focused.year, focused.month);
      reflect();
    },
    /** Move keyboard focus to a date (default: the selected date, else the roving date) and show its month. */
    focusDate(iso) {
      const target = model.toDate(iso) ?? selection().start ?? focused;
      focused = model.moveDate(model.clampDate(target, props.min, props.max), {}, constraints());
      setView(focused.year, focused.month, { silent: true });
      reflect();
      buttonFor(focused)?.focus();
    },
    update(patch = {}) {
      assignOptions(props, patch);
      assertProp(props.mode === "single" || props.mode === "range", `mode must be "single" or "range"`);
      root.setAttribute("aria-label", props.label);
      focused = model.moveDate(model.clampDate(focused, props.min, props.max), {}, constraints());
      view = { year: focused.year, month: focused.month };
      renderWeekdays();
      renderGrid();
      renderHeader();
    },
  });
}
