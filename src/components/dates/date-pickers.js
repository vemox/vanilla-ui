import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { IconButton } from "../actions/button.js";
import { DateInput } from "../inputs/text-field.js";
import { createMessages } from "../inputs/field.js";
import { Popover } from "../overlays/popover.js";
import { NativeSelect } from "../selection/select.js";
import { Calendar } from "./calendar.js";
import * as model from "./calendar-model.js";

const browserLocale = () => (typeof navigator === "undefined" ? "en-US" : navigator.language);

const calendarIcon = () => AppIcon({ name: "calendar" });

/** The calendar opens under the whole field, edge to edge with it, not under the small button inside. */
const fieldBox = (trigger) => ({ getBoundingClientRect: () => (trigger.closest(".vui-input") ?? trigger).getBoundingClientRect() });

/** Set a native input's value and fire the events a user edit would (so listeners, forms and validation react normally). */
function userEdit(control, value) {
  control.value = value;
  control.dispatchEvent(new Event("input", { bubbles: true }));
  control.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Date picker: the browser's NATIVE date input (typed entry with localised segments, mobile pickers, correct screen-reader semantics)
 * plus a button that opens a Calendar in a popover. Choosing a day sets the input and fires the same `input`/`change` events as typing,
 * so `onInput`/`onChange`, validation, forms and controlled mode behave exactly like DateInput. Typing while the calendar is open updates it.
 * Same field API as Input (value / defaultValue, getValue, setValue, validate, setError, reset, ...), plus `calendar`, `popover`,
 * `openCalendar()`, `closeCalendar()`.
 *
 * - options all DateInput options (label, description, error, name, value, defaultValue, required, disabled, min, max, size, onInput, onChange, ...) plus:
 * - [options.locale] calendar language (default: the browser's) - [options.firstDay] - [options.disabledDates]
 * - [options.isDateDisabled] - [options.showToday] - [options.captionLayout]
 * - [options.calendarLabel="Choose date"] accessible name of the button and the popover
 * @param {import("../../types.js").InputOptions & { locale?: string, firstDay?: number, disabledDates?: string[]|Set<string>, isDateDisabled?: (date: string) => boolean, showToday?: boolean, captionLayout?: "label"|"dropdown", calendarLabel?: string }} [options]
 */
export function DatePicker(options = {}) {
  const { locale = browserLocale(), firstDay, disabledDates, isDateDisabled, showToday, captionLayout, calendarLabel = msg("Choose date"), onChange, ...inputOptions } = options;
  const calendar = Calendar({ mode: "single", locale, firstDay, min: inputOptions.min, max: inputOptions.max, disabledDates, isDateDisabled, showToday, captionLayout, bordered: false, label: inputOptions.label ? `${inputOptions.label} calendar` : "Calendar", today: options.today });
  const trigger = IconButton({ icon: calendarIcon(), label: calendarLabel, variant: "ghost", size: "sm", className: "vui-input__action" });
  let field = null;
  const syncCalendar = () => {
    const value = field.getValue();
    calendar.setValue(model.parseISODate(value) ? value : null);
  };
  const popover = Popover({
    trigger, anchor: fieldBox(trigger), offset: 4, content: calendar, label: calendarLabel, placement: "bottom-end", padded: false, autoFocus: false,
    onOpenChange(open) {
      if (!open) return;
      syncCalendar();
      calendar.focusDate(model.parseISODate(field.getValue()) ? field.getValue() : undefined);
    },
  });
  field = DateInput({ ...inputOptions, suffix: popover });
  field.control.setAttribute("data-hide-picker", ""); // our calendar button replaces the browser's built-in indicator
  // onChange is handled here (not by Input) so that a calendar pick reports the day that was PICKED: in controlled mode Input reverts
  // the control right after `input` unless the app accepted it, so reading control.value at `change` time would report the old value.
  let picked = null;
  field.control.addEventListener("change", (event) => {
    const value = picked ?? field.control.value;
    picked = null;
    onChange?.(value, event);
  });
  calendar.update({ onChange: (iso) => { picked = iso; userEdit(field.control, iso); picked = null; syncCalendar(); popover.close(); } });
  field.control.addEventListener("input", () => { if (popover.isOpen()) syncCalendar(); });
  Object.defineProperties(field, { calendar: { value: calendar }, popover: { value: popover } });
  // the calendar button follows the field: no calendar for a value that cannot be changed
  const followField = () => { trigger.update({ disabled: Boolean(field.control.disabled || field.control.readOnly) }); };
  followField();
  const baseUpdate = field.update;
  field.update = function update(patch) { baseUpdate.call(field, patch); followField(); };
  field.openCalendar = () => { if (!trigger.disabled) popover.open(); };
  field.closeCalendar = () => popover.close();
  const baseDestroy = field.destroy;
  field.destroy = function destroy() {
    popover.destroy();
    calendar.destroy();
    baseDestroy.call(field);
  };
  return field;
}

/**
 * Date range picker: two native date inputs (start, end) and one Calendar popover in range mode. The same value convention as the other
 * inputs: `value` = controlled, `defaultValue` = uncontrolled, as `{ start, end }` ISO strings (empty string when unset). Selecting in the
 * calendar fills the inputs (the popover closes when the range is complete); typing updates the calendar. An end before the start is reported
 * as an error on the end input.
 *
 * @param {Object} [options]
 * @param {string} [options.label] group label (legend) @param {string} [options.description] @param {string} [options.startLabel="Start date"] @param {string} [options.endLabel="End date"]
 * @param {{ start?: string, end?: string }} [options.value] controlled @param {{ start?: string, end?: string }} [options.defaultValue] uncontrolled
 * @param {string} [options.name] form name prefix: fields are submitted as `${name}-start` and `${name}-end`
 * @param {string} [options.min] @param {string} [options.max] @param {boolean} [options.required] @param {boolean} [options.disabled]
 * @param {number} [options.minLength] @param {number} [options.maxLength] range length limits in days (inclusive)
 * @param {string} [options.locale] @param {number} [options.firstDay] @param {string[]|Set<string>} [options.disabledDates] @param {(date: string) => boolean} [options.isDateDisabled] gets the ISO date
 * @param {(range: { start: string, end: string }, event: Event) => void} [options.onChange]
 * @returns with getValue(), setValue(range), reset(), validate(), isValid(), setError(), clearError(), focus(), calendar, update(patch), destroy()
 */
export function DateRangePicker(options = {}) {
  const props = withDefaults({ startLabel: msg("Start date"), endLabel: msg("End date"), locale: browserLocale() }, options);
  warnUnless(props.label || props.ariaLabel, "DateRangePicker without `label` has no accessible name for the group");
  const disposer = new Disposer();
  const id = props.id ?? uid("daterange");
  const norm = (r) => ({ start: r?.start ?? "", end: r?.end ?? "" });
  const state = createValueState({ value: props.value === undefined ? undefined : norm(props.value), defaultValue: norm(props.defaultValue), fallback: { start: "", end: "" } });
  let externalError = "";

  const calendar = Calendar({ mode: "range", locale: props.locale, firstDay: props.firstDay, min: props.min, max: props.max, disabledDates: props.disabledDates, isDateDisabled: props.isDateDisabled,
    minLength: props.minLength, maxLength: props.maxLength, bordered: false, label: msg("{label} calendar", { label: props.label ?? msg("Date range") }), today: props.today });
  const trigger = IconButton({ icon: calendarIcon(), label: msg("Choose date range"), variant: "ghost", size: "sm", className: "vui-input__action" });
  const popover = Popover({ trigger, anchor: fieldBox(trigger), offset: 4, content: calendar, label: msg("Choose date range"), placement: "bottom-end", padded: false, autoFocus: false,
    onOpenChange(open) { if (open) { syncCalendar(); calendar.focusDate(model.parseISODate(state.get().start) ? state.get().start : undefined); } } });
  const baseInput = (label, which, extra = {}) => DateInput({ label, name: props.name ? `${props.name}-${which}` : undefined, min: props.min, max: props.max, disabled: props.disabled, required: props.required,
    className: "vui-daterange__input", onInput: (_value, event) => fromInputs(event), ...extra });
  const startInput = baseInput(props.startLabel, "start");
  // The calendar button lives INSIDE the end field (like DatePicker's), which keeps it aligned with the input however labels and messages wrap.
  const endInput = baseInput(props.endLabel, "end", { suffix: popover });
  for (const input of [startInput, endInput]) input.control.setAttribute("data-hide-picker", "");

  const legend = h("legend", { class: "vui-choice__legend" });
  const messages = createMessages(id, { description: props.description });
  trigger.update({ disabled: Boolean(props.disabled) });
  const row = h("div", { class: "vui-daterange__row" }, startInput, endInput);
  const root = h("fieldset", { id, class: cx("vui-choice vui-daterange", props.className) }, legend, row, messages.descEl);
  messages.bind(root, { invalid: false });

  function syncCalendar() {
    const { start, end } = state.get();
    calendar.setValue({ start: model.parseISODate(start) ? start : null, end: model.parseISODate(end) ? end : null });
  }
  function writeInputs(range) {
    startInput.setValue(range.start);
    endInput.setValue(range.end);
  }
  /** Validate order and length, show the error on the end input. */
  function orderError() {
    if (externalError) return externalError;
    const [s, e] = [model.parseISODate(state.get().start), model.parseISODate(state.get().end)];
    if (s && e && model.compareDates(e, s) < 0) return msg("The end date must be on or after the start date.");
    if (s && e && props.minLength && model.rangeLength(s, e) < props.minLength) return msg(props.minLength === 1 ? "Choose at least {n} day." : "Choose at least {n} days.", { n: props.minLength });
    if (s && e && props.maxLength && model.rangeLength(s, e) > props.maxLength) return msg(props.maxLength === 1 ? "Choose at most {n} day." : "Choose at most {n} days.", { n: props.maxLength });
    return null;
  }
  function commit(range, event) {
    if (!state.controlled) state.set(range);
    props.onChange?.({ ...range }, event);
    writeInputs(state.get()); // controlled: the app declined or changed it
    if (popover.isOpen()) syncCalendar();
    const message = orderError();
    if (message) endInput.setError(message); else endInput.clearError();
  }
  function fromInputs(event) {
    externalError = "";
    commit({ start: startInput.getValue(), end: endInput.getValue() }, event);
  }
  calendar.update({
    onChange(picked, event) {
      commit({ start: picked.start ?? "", end: picked.end ?? "" }, event);
      if (picked.start && picked.end) popover.close();
    },
  });

  function sync() {
    legend.textContent = props.label ?? "";
    legend.hidden = !props.label;
    if (props.ariaLabel) root.setAttribute("aria-label", props.ariaLabel);
    messages.setDescription(props.description);
  }
  sync();
  writeInputs(state.get());
  disposer.add(() => { popover.destroy(); calendar.destroy(); startInput.destroy(); endInput.destroy(); });

  return defineComponent(root, "date-range-picker", disposer, {
    calendar,
    popover,
    /** @returns {{ start: string, end: string }} */
    getValue: () => ({ ...state.get() }),
    /** Programmatic change; no callbacks. */
    setValue(range) {
      state.set(norm(range));
      externalError = "";
      startInput.clearError(); // a programmatic value replaces whatever error the previous one had
      endInput.clearError();
      writeInputs(state.get());
      syncCalendar();
    },
    reset() {
      state.set(norm(props.defaultValue));
      externalError = "";
      writeInputs(state.get());
      startInput.clearError();
      endInput.clearError();
      syncCalendar();
    },
    validate() {
      const a = startInput.validate();
      const b = endInput.validate();
      const message = orderError();
      if (message) endInput.setError(message);
      return a && b && !message;
    },
    isValid: () => startInput.isValid() && endInput.isValid() && !orderError(),
    setError(message) {
      externalError = message ?? "";
      if (externalError) endInput.setError(externalError); else endInput.clearError();
    },
    clearError() {
      externalError = "";
      endInput.clearError();
    },
    focus: (opts) => startInput.focus(opts),
    update(patch = {}) {
      assignOptions(props, patch);
      startInput.update({ label: props.startLabel, min: props.min, max: props.max, disabled: props.disabled, required: props.required });
      endInput.update({ label: props.endLabel, min: props.min, max: props.max, disabled: props.disabled, required: props.required });
      trigger.update({ disabled: Boolean(props.disabled) });
      calendar.update({ min: props.min, max: props.max, locale: props.locale, minLength: props.minLength, maxLength: props.maxLength });
      sync();
    },
  });
}

/**
 * Time picker: a native select of times at a fixed step, labelled in the user's locale (12 or 24 hour). The value is always "HH:MM" (24-hour),
 * whatever the display. A current value that is not on the step (e.g. "09:10" with a 30 minute step) is kept as an extra option rather than dropped.
 * Same field API as NativeSelect (value / defaultValue, getValue, validate, ...). For free typing use TimeInput.
 *
 * - [options] NativeSelect options (label, description, error, name, value, defaultValue, required, disabled, size, onChange, placeholder ...) plus:
 * - [options.step=30] minutes between options - [options.min="00:00"] - [options.max="23:59"]
 * - [options.locale] - [options.hour12] force 12 or 24 hour display (default: the locale's)
 * @param {import("../../types.js").FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, step?: number, min?: string, max?: string, locale?: string, hour12?: boolean, onChange?: (value: string, event: Event) => void }} [options]
 */
export function TimePicker(options = {}) {
  const { step = 30, min = "00:00", max = "23:59", locale = browserLocale(), hour12, placeholder = msg("Select time"), ...rest } = options;
  // 24-hour labels are always zero-padded ("00:30", "09:00"): without it `hour12: false` gives "0:30" in some locales while the locale default
  // gives "00:30", and a list of times only lines up when every hour has two digits.
  const is24 = ["h23", "h24"].includes(new Intl.DateTimeFormat(locale, { hour: "numeric", hour12 }).resolvedOptions().hourCycle);
  const formatter = new Intl.DateTimeFormat(locale, { hour: is24 ? "2-digit" : "numeric", minute: "2-digit", hour12, timeZone: "UTC" });
  const labelOf = (hhmm) => {
    const t = model.parseTime(hhmm);
    return formatter.format(new Date(Date.UTC(2000, 0, 1, t.hour, t.minute)));
  };
  const buildOptions = (cfg, current) => {
    const times = model.getTimeOptions({ step: cfg.step, min: cfg.min, max: cfg.max });
    if (current && model.parseTime(current) && !times.includes(current)) times.push(current);
    times.sort();
    return times.map((value) => ({ value, label: labelOf(value) }));
  };
  const initial = options.value ?? options.defaultValue;
  assertProp(initial == null || initial === "" || model.parseTime(initial), `TimePicker value must be "HH:MM", got "${initial}"`);
  const select = NativeSelect({ placeholder, ...rest, options: buildOptions({ step, min, max }, initial) });
  const baseUpdate = select.update;
  const config = { step, min, max };
  select.update = (patch = {}) => {
    const { step: s, min: lo, max: hi, ...others } = patch;
    Object.assign(config, Object.fromEntries(Object.entries({ step: s, min: lo, max: hi }).filter(([, v]) => v !== undefined)));
    baseUpdate({ ...others, options: buildOptions(config, select.getValue()) });
  };
  return select;
}
