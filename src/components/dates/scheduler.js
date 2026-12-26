import { msg } from "../../core/i18n.js";
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { startDrag } from "../../core/drag.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { addMonths, fromDayNumber, getFirstDayOfWeek, getMonthGrid, startOfWeek, today, toDayNumber } from "./calendar-model.js";
import { DAY, dayOf, fromMinutes, isoDay, layoutDay, onDay, resizeEvent, shiftEvent, spanOf, toMinutes } from "./scheduler-model.js";

/** @typedef {{ id: string, title: string, start: string, end?: string, allDay?: boolean, resourceId?: string, color?: "primary"|"success"|"warning"|"danger"|"info" }} SchedulerEvent */

const VIEWS = ["month", "week", "day"];
const COLORS = ["primary", "success", "warning", "danger", "info"];
const PER_CELL = 3;

/**
 * Calendar of events with month, week and day views; the day view can have one column per resource. Events can be
 * dragged, resized and moved with the keyboard.
 * - [options] label, events, view, views, date ("YYYY-MM-DD"), resources [{ id, title }], hours { start, end },
 *   slotMinutes, firstDay, locale, editable, today, onEventClick(event), onSlotSelect({ start, end, resourceId, allDay }),
 *   onEventChange(event, previous) (return false to refuse), onDateChange(date), onViewChange(view)
 * @param {{ label: string, events?: SchedulerEvent[], view?: "month"|"week"|"day", views?: ("month"|"week"|"day")[], date?: string,
 *   resources?: { id: string, title: string }[], hours?: { start: number, end: number }, slotMinutes?: number, firstDay?: number,
 *   locale?: string, editable?: boolean, today?: string, onEventClick?: (event: SchedulerEvent) => void,
 *   onSlotSelect?: (slot: { start: string, end: string, resourceId?: string, allDay: boolean }) => void,
 *   onEventChange?: (event: SchedulerEvent, previous: SchedulerEvent) => unknown, onDateChange?: (date: string) => void,
 *   onViewChange?: (view: string) => void, className?: string }} options
 */
export function Scheduler(options) {
  const props = withDefaults({ events: [], views: VIEWS, hours: { start: 8, end: 18 }, slotMinutes: 30, editable: false, locale: typeof navigator === "undefined" ? "en-US" : navigator.language }, options);
  warnUnless(props.label, "Scheduler needs a `label`");
  const disposer = new Disposer();
  const firstDay = props.firstDay ?? getFirstDayOfWeek(props.locale);
  const todayDay = () => Math.floor((toMinutes(props.today) ?? toDayNumber(today()) * DAY) / DAY);
  let view = props.view ?? props.views[0];
  let day = Math.floor((toMinutes(props.date) ?? todayDay() * DAY) / DAY);
  let events = props.events.map((event) => ({ ...event }));

  const format = (options_) => new Intl.DateTimeFormat(props.locale, { timeZone: "UTC", ...options_ });
  const at = (minutes) => new Date(minutes * 60_000);
  const dayName = (d) => format({ weekday: "long", day: "numeric", month: "long" }).format(at(d * DAY));
  const timeName = (minutes) => format({ hour: "numeric", minute: "2-digit" }).format(at(minutes));

  const title = h("h2", { class: "vui-scheduler__title", "aria-live": "polite" });
  const live = h("div", { class: "ui:sr-only", role: "status" });
  const body = h("div", { class: "vui-scheduler__body" });
  const button = (label, content, run, extra = {}) => {
    const node = h("button", { type: "button", class: "vui-scheduler__button", "aria-label": content ? null : label, ...extra }, content ?? extra.icon);
    listen(disposer, node, "click", run);
    return node;
  };
  const previous = h("button", { type: "button", class: "vui-scheduler__button", "aria-label": msg("Previous") }, AppIcon({ name: "chevron-left" }));
  const next = h("button", { type: "button", class: "vui-scheduler__button", "aria-label": msg("Next") }, AppIcon({ name: "chevron-right" }));
  listen(disposer, previous, "click", () => step(-1));
  listen(disposer, next, "click", () => step(1));
  const names = { month: msg("Month"), week: msg("Week"), day: msg("Day") };
  const switcher = h("div", { class: "vui-scheduler__views", role: "group", "aria-label": msg("View") },
    props.views.map((name) => button(names[name], names[name], () => setView(name), { "data-view": name })));
  const root = h("div", { class: ["vui-scheduler", props.className], role: "group", "aria-label": props.label },
    h("div", { class: "vui-scheduler__bar" }, previous, next, button(msg("Today"), msg("Today"), () => setDate(isoDay(todayDay()))), title, switcher),
    body, live);

  const days = () => {
    if (view === "day") return [day];
    const start = toDayNumber(startOfWeek(fromDayNumber(day), firstDay));
    return Array.from({ length: 7 }, (_, i) => start + i);
  };
  const spans = () => events.map((event) => ({ event, span: spanOf(event) })).filter((item) => item.span);

  function heading() {
    if (view === "month") return format({ month: "long", year: "numeric" }).format(at(day * DAY));
    if (view === "day") return format({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at(day * DAY));
    const list = days();
    return format({ day: "numeric", month: "short", year: "numeric" }).formatRange(at(list[0] * DAY), at(list[6] * DAY));
  }

  /** What a screen reader hears after the visible title and start time. */
  function details(event, span) {
    const when = event.allDay ? msg("all day") : msg("until {end}", { end: timeName(span.end) });
    const resource = props.resources?.find((r) => r.id === event.resourceId)?.title;
    return ["", dayName(dayOf(span.start)), when, resource].filter((part) => part !== undefined).join(", ");
  }
  const describe = (event, span) => [event.title, event.allDay ? "" : timeName(span.start)].filter(Boolean).join(", ") + details(event, span);

  function chip(event, span, extra = {}) {
    return h("button", { type: "button", class: "vui-scheduler__event", "data-id": event.id, "data-color": COLORS.includes(event.color) ? event.color : "primary", "aria-keyshortcuts": props.editable ? "Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight" : null, ...extra },
      h("span", { class: "vui-scheduler__eventtitle" }, event.title),
      event.allDay ? null : h("span", { class: "vui-scheduler__eventtime" }, timeName(span.start)),
      h("span", { class: "ui:sr-only" }, details(event, span)));
  }

  /* ---- month ---- */
  function month() {
    const date = fromDayNumber(day);
    const weeks = getMonthGrid(date.year, date.month, { firstDay });
    const all = spans().sort((a, b) => a.span.start - b.span.start);
    const head = h("tr", {}, weeks[0].map((cell) => h("th", { scope: "col" }, format({ weekday: "short" }).format(at(toDayNumber(cell.date) * DAY)))));
    const rows = weeks.map((week) => h("tr", {}, week.map((cell) => {
      const number = toDayNumber(cell.date);
      const list = all.filter((item) => onDay(item.span, number));
      const pick = h("button", { type: "button", class: "vui-scheduler__daynumber", "data-slot-day": String(number), "aria-label": dayName(number), "aria-current": number === todayDay() ? "date" : null }, String(cell.date.day));
      const more = list.length > PER_CELL
        ? h("button", { type: "button", class: "vui-scheduler__more", "data-more": String(number) }, msg("+{count} more", { count: list.length - PER_CELL + 1 }))
        : null;
      return h("td", { "data-day": String(number), "data-outside": cell.inMonth ? null : "" }, pick,
        h("ul", { class: "vui-scheduler__list" }, list.slice(0, more ? PER_CELL - 1 : PER_CELL).map(({ event, span }) => h("li", {}, chip(event, span)))), more);
    })));
    return h("table", { class: "vui-scheduler__month" }, h("caption", { class: "ui:sr-only" }, heading()), h("thead", {}, head), h("tbody", {}, rows));
  }

  /* ---- week and day ---- */
  const columns = () => (view === "day" && props.resources?.length
    ? props.resources.map((resource) => ({ day, resourceId: resource.id, label: resource.title }))
    : days().map((d) => ({ day: d, resourceId: undefined, label: format({ weekday: "short", day: "numeric" }).format(at(d * DAY)) })));
  const range = () => ({ from: clamp(props.hours.start, 0, 23) * 60, to: clamp(props.hours.end, props.hours.start + 1, 24) * 60 });

  function timeGrid() {
    const list = columns();
    const { from, to } = range();
    const all = spans();
    const mine = (column) => all.filter((item) => onDay(item.span, column.day) && (column.resourceId === undefined || item.event.resourceId === column.resourceId));
    const percent = (minutes) => `${((minutes - from) / (to - from)) * 100}%`;
    const heads = h("div", { class: "vui-scheduler__heads" }, h("span", {}), list.map((column) => h("span", { class: "vui-scheduler__head", "data-today": column.day === todayDay() && column.resourceId === undefined ? "" : null }, column.label)));
    const allDay = h("div", { class: "vui-scheduler__allday" }, h("span", { class: "vui-scheduler__time" }, msg("all day")),
      list.map((column) => h("div", { class: "vui-scheduler__alldaycell" }, mine(column).filter((item) => item.event.allDay || item.span.end - item.span.start >= DAY).map((item) => chip(item.event, item.span)))));
    const labels = [];
    for (let minute = from; minute < to; minute += 60) labels.push(h("span", { class: "vui-scheduler__time", style: { top: percent(minute) } }, format({ hour: "numeric" }).format(at(minute))));
    const lanes = list.map((column, i) => {
      const base = column.day * DAY;
      const timed = mine(column).filter((item) => !item.event.allDay && item.span.end - item.span.start < DAY)
        .map(({ event, span }) => ({ event, span, start: clamp(span.start - base, from, to - 15), end: clamp(span.end - base, from + 15, to) }))
        .filter((item) => item.span.start - base < to && item.span.end - base > from);
      return h("div", { class: "vui-scheduler__column", tabindex: "0", role: "group", "data-column": String(i), "aria-label": msg("{name}: choose a time with the arrow keys and Enter", { name: column.resourceId === undefined ? dayName(column.day) : column.label }) },
        h("span", { class: "vui-scheduler__cursor", hidden: true }),
        layoutDay(timed).map((item) => {
          const node = chip(item.event, /** @type {any} */ (item).span, { style: { top: percent(item.start), height: `${((item.end - item.start) / (to - from)) * 100}%`, left: `${(item.lane / item.lanes) * 100}%`, width: `${100 / item.lanes}%` } });
          if (item.end - item.start <= 45) node.dataset.short = "";
          if (props.editable) node.append(h("span", { class: "vui-scheduler__resize", "aria-hidden": "true" }));
          return node;
        }));
    });
    return h("div", { class: "vui-scheduler__time-grid", style: { "--vui-columns": String(list.length), "--vui-slots": String((to - from) / props.slotMinutes) } },
      heads, allDay, h("div", { class: "vui-scheduler__scroll" }, h("div", { class: "vui-scheduler__gutter" }, labels), lanes));
  }

  function render(focusId) {
    title.textContent = heading();
    root.dataset.view = view;
    for (const node of switcher.children) node.setAttribute("aria-pressed", String(node.getAttribute("data-view") === view));
    body.replaceChildren(view === "month" ? month() : timeGrid());
    if (focusId !== undefined) /** @type {HTMLElement|undefined} */ ([...body.querySelectorAll("[data-id]")].find((node) => node.getAttribute("data-id") === focusId))?.focus();
  }

  function setView(name) {
    if (!props.views.includes(name) || name === view) return;
    view = name;
    render();
    props.onViewChange?.(view);
  }
  function setDate(iso) {
    const minutes = toMinutes(iso);
    if (minutes === null) return;
    day = dayOf(minutes);
    render();
    props.onDateChange?.(isoDay(day));
  }
  function step(direction) {
    if (view === "month") {
      const date = addMonths({ ...fromDayNumber(day), day: 1 }, direction);
      setDate(isoDay(toDayNumber(date)));
    } else setDate(isoDay(day + direction * (view === "week" ? 7 : 1)));
  }

  /** Apply a change made by the user, unless the app refuses it. */
  function change(id, next) {
    const i = events.findIndex((event) => String(event.id) === id);
    const before = events[i];
    if (props.onEventChange?.({ ...next }, { ...before }) === false) { render(id); return false; }
    events = events.map((event, n) => (n === i ? next : event));
    render(id);
    live.textContent = describe(next, spanOf(next));
    return true;
  }
  const eventOf = (id) => events.find((event) => String(event.id) === id);

  /* ---- pointer ---- */
  listen(disposer, body, "click", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const item = target.closest("[data-id]");
    if (item) {
      const found = eventOf(item.getAttribute("data-id"));
      if (found) props.onEventClick?.({ ...found });
      return;
    }
    const more = target.closest("[data-more]");
    if (more) { day = Number(more.getAttribute("data-more")); setView(props.views.includes("day") ? "day" : view); return; }
    const slot = target.closest("[data-slot-day]") ?? target.closest("td[data-day]");
    if (slot) { pickDay(Number(slot.getAttribute("data-slot-day") ?? slot.getAttribute("data-day"))); return; }
    const column = /** @type {HTMLElement|null} */ (target.closest("[data-column]"));
    if (column) {
      const box = column.getBoundingClientRect();
      pickTime(columns()[Number(column.dataset.column)], minuteAt((event.clientY - box.top) / box.height));
    }
  });
  const minuteAt = (fraction) => {
    const { from, to } = range();
    return clamp(from + Math.floor((fraction * (to - from)) / props.slotMinutes) * props.slotMinutes, from, to - props.slotMinutes);
  };
  const pickDay = (number) => props.onSlotSelect?.({ start: isoDay(number), end: isoDay(number), allDay: true });
  const pickTime = (column, minute) => props.onSlotSelect?.({ start: fromMinutes(column.day * DAY + minute), end: fromMinutes(column.day * DAY + minute + props.slotMinutes), resourceId: column.resourceId, allDay: false });

  listen(disposer, body, "pointerdown", (event) => {
    if (!props.editable) return;
    const target = /** @type {HTMLElement} */ (event.target);
    const node = /** @type {HTMLElement|null} */ (target.closest("[data-id]"));
    if (!node || event.button !== 0) return;
    const found = eventOf(node.getAttribute("data-id"));
    const resizing = Boolean(target.closest(".vui-scheduler__resize"));
    const column = /** @type {HTMLElement|null} */ (node.closest("[data-column]"));
    const origin = { x: event.clientX, y: event.clientY };
    const box = column?.getBoundingClientRect();
    const height = node.offsetHeight;
    const under = (point) => document.elementsFromPoint(point.x, point.y).find((el) => el !== node && !node.contains(el) && el.matches(column ? "[data-column]" : "td[data-day]"));
    const deltaMinutes = (point) => {
      const { from, to } = range();
      return Math.round(((point.y - origin.y) / box.height) * (to - from) / 15) * 15;
    };
    const restore = () => { delete node.dataset.dragging; node.style.translate = ""; node.style.height = resizing ? `${height}px` : node.style.height; };
    startDrag(event, {
      container: body,
      onStart: () => { node.dataset.dragging = ""; },
      onMove: (point) => {
        if (resizing) node.style.height = `${Math.max(12, height + point.y - origin.y)}px`;
        else node.style.translate = `${point.x - origin.x}px ${point.y - origin.y}px`;
      },
      onCancel: () => render(found.id),
      onDrop: (point) => {
        const cell = /** @type {HTMLElement|undefined} */ (under(point));
        restore();
        if (column) {
          if (resizing) return void change(String(found.id), resizeEvent(found, deltaMinutes(point)));
          const list = columns();
          const source = list[Number(column.dataset.column)];
          const goal = cell ? list[Number(cell.dataset.column)] : source;
          const moved = shiftEvent(found, (goal.day - source.day) * DAY + deltaMinutes(point));
          if (goal.resourceId !== undefined) moved.resourceId = goal.resourceId;
          change(String(found.id), moved);
        } else {
          const goal = cell ?? null;
          const start = /** @type {HTMLElement|null} */ (node.closest("td[data-day]"));
          if (!goal || !start) return render(found.id);
          change(String(found.id), shiftEvent(found, (Number(goal.dataset.day) - Number(start.dataset.day)) * DAY));
        }
      },
    });
  });

  /* ---- keyboard ---- */
  const cursor = new WeakMap();
  function moveCursor(column, minute) {
    const { from, to } = range();
    const value = clamp(minute, from, to - props.slotMinutes);
    cursor.set(column, value);
    const mark = /** @type {HTMLElement} */ (column.querySelector(".vui-scheduler__cursor"));
    mark.hidden = false;
    mark.style.top = `${((value - from) / (to - from)) * 100}%`;
    mark.style.height = `${(props.slotMinutes / (to - from)) * 100}%`;
    mark.scrollIntoView?.({ block: "nearest" });
    live.textContent = timeName(value);
  }
  listen(disposer, body, "focusin", (event) => {
    const column = /** @type {HTMLElement} */ (event.target);
    if (column.matches("[data-column]")) moveCursor(column, cursor.get(column) ?? range().from);
  });
  listen(disposer, body, "focusout", (event) => {
    const column = /** @type {HTMLElement} */ (event.target);
    if (column.matches("[data-column]")) /** @type {HTMLElement} */ (column.querySelector(".vui-scheduler__cursor")).hidden = true;
  });
  listen(disposer, body, "keydown", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const arrow = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (target.matches("[data-column]")) {
      const value = cursor.get(target) ?? range().from;
      if (arrow && arrow[1]) { event.preventDefault(); moveCursor(target, value + arrow[1] * props.slotMinutes); }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pickTime(columns()[Number(target.dataset.column)], value); }
      return;
    }
    const id = target.getAttribute("data-id");
    if (!arrow || !id || !event.shiftKey || !props.editable) return;
    event.preventDefault();
    const found = eventOf(id);
    const [sideways, vertical] = arrow;
    if (view === "month") change(id, shiftEvent(found, (sideways + vertical * 7) * DAY));
    else if (event.altKey) { if (vertical && !found.allDay) change(id, resizeEvent(found, vertical * 15)); }
    else if (vertical) { if (!found.allDay) change(id, shiftEvent(found, vertical * 15)); }
    else if (view === "day" && props.resources?.length) {
      const i = props.resources.findIndex((r) => r.id === found.resourceId);
      const goal = props.resources[i + sideways];
      if (goal) change(id, { ...found, resourceId: goal.id });
    } else change(id, shiftEvent(found, sideways * DAY));
  });

  render();
  return defineComponent(root, "scheduler", disposer, {
    getEvents: () => events.map((event) => ({ ...event })),
    setEvents(list) { events = list.map((event) => ({ ...event })); render(); },
    getView: () => view,
    setView,
    getDate: () => isoDay(day),
    setDate,
    next: () => step(1),
    previous: () => step(-1),
  });
}
