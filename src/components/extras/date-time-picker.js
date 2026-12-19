import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { DatePicker, TimePicker } from "../dates/date-pickers.js";
import { formControl } from "../inputs/form-control.js";
import { group } from "./pickers-shared.js";

/**
 * A date picker and a time list together. The value is local "YYYY-MM-DDTHH:mm", or "" until both are chosen.
 * @param {{ label: string, name?: string, value?: string, defaultValue?: string, required?: boolean, step?: number, locale?: string, onChange?: Function }} options
 */
export function DateTimePicker(options = {}) {
  const props = { step: 30, ...options };
  assertProp(props.label, "DateTimePicker needs a `label`");
  const disposer = new Disposer();
  const coerce = (v) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v ?? "") ? v : "");
  const initial = coerce(props.value ?? props.defaultValue);
  let editing = false; // a half-filled pair must not be wiped by the repaint of an empty value
  const changed = (event) => {
    const d = date.getValue();
    const t = time.getValue();
    editing = true;
    try { form.commit(d && t ? `${d}T${t}` : "", event); }
    finally { editing = false; }
  };
  const locale = props.locale ? { locale: props.locale } : {};
  const date = DatePicker({ label: msg("{label}: date", { label: props.label }), defaultValue: initial.slice(0, 10), onChange: (_v, e) => changed(e), ...locale });
  const time = TimePicker({ label: msg("{label}: time", { label: props.label }), step: props.step, defaultValue: initial.slice(11), onChange: (_v, e) => changed(e), ...locale });
  const hidden = h("input", { type: "hidden", name: props.name });
  const { root, messages } = group(props, "datetime", "vui-datetime", h("div", { class: "vui-row vui-row--top" }, date, time), hidden);
  const form = formControl({ props, name: "date-time-picker", root, control: date.control, disposer, messages, fallback: "", coerce,
    render: (value) => {
      hidden.value = value;
      if (editing) return;
      date.setValue(value.slice(0, 10));
      time.setValue(value.slice(11));
    } });
  disposer.add(() => { date.destroy(); time.destroy(); });
  return form.element;
}
