import { h, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { formControl } from "../inputs/form-control.js";
import { groupFor, named } from "./inputs-shared.js";

/**
 * Hours and minutes. The value is the total number of minutes, or null when both boxes are empty.
 * @param {{ label: string, name?: string, value?: number|null, defaultValue?: number|null, required?: boolean, maxHours?: number, onChange?: Function }} options
 */
export function DurationInput(options = {}) {
  const props = withDefaults({ maxHours: 999 }, options);
  named(props, "DurationInput");
  const disposer = new Disposer();
  const box = (unit, max) => h("input", { type: "number", min: "0", max: String(max), inputmode: "numeric", class: "vui-control vui-control--text vui-duration__box", "aria-label": `${props.label ?? props.ariaLabel}: ${unit}` });
  const hours = box("hours", props.maxHours);
  const minutes = box("minutes", 59);
  const hidden = h("input", { type: "hidden", name: props.name });
  const { root, messages } = groupFor(props, "duration", "vui-duration",
    h("div", { class: "vui-row" }, hours, h("span", { "aria-hidden": "true" }, "h"), minutes, h("span", { "aria-hidden": "true" }, "min")), hidden);
  const coerce = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.trunc(Number(v))));
  const read = () => (hours.value === "" && minutes.value === "" ? null : (Math.max(0, Math.trunc(Number(hours.value))) * 60) + Math.max(0, Math.trunc(Number(minutes.value))));
  const form = formControl({ props, name: "duration-input", root, control: hours, disposer, messages, fallback: null, coerce,
    render: (value) => {
      hidden.value = value == null ? "" : String(value);
      if (read() === value) return;
      hours.value = value == null ? "" : String(Math.floor(value / 60));
      minutes.value = value == null ? "" : String(value % 60);
    },
    check: (v) => (v != null && v > props.maxHours * 60 + 59 ? msg("Enter at most {n} hours.", { n: props.maxHours }) : null) });
  listen(disposer, root, "input", (event) => form.commit(read(), event));
  listen(disposer, root, "focusout", (event) => { if (!root.contains(event.relatedTarget)) { const v = form.get(); if (v != null) { hours.value = String(Math.floor(v / 60)); minutes.value = String(v % 60); } } });
  return form.element;
}
