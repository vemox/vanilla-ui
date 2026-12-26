import { handOnFocus } from "../../core/focus.js";
import { h, withDefaults } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { formControl } from "../inputs/form-control.js";
import { fieldFor, named } from "./inputs-shared.js";

const decimals = (n) => (String(n).split(".")[1] ?? "").length;

/**
 * Number with − and + buttons. The value is a number, or null when empty. Results are rounded to the precision of `step`.
 * @param {{ label?: string, name?: string, min?: number, max?: number, step?: number, value?: number|null, defaultValue?: number|null, required?: boolean, onChange?: Function }} options
 */
export function NumberStepper(options = {}) {
  const props = withDefaults({ step: 1, min: -Infinity, max: Infinity }, options);
  assertProp(props.step > 0, "NumberStepper `step` must be positive");
  assertProp(props.min <= props.max, "NumberStepper `min` must not exceed `max`");
  named(props, "NumberStepper");
  const disposer = new Disposer();
  const { id, field } = fieldFor(props, "stepper");
  const input = h("input", { id, type: "number", class: "vui-control vui-control--text vui-stepnum__input", name: props.name, step: "any", inputmode: "decimal" });
  const minus = h("button", { type: "button", class: "vui-affix", "aria-label": msg("Decrease {label}", { label: props.label ?? props.ariaLabel }) }, AppIcon({ name: "minus" }));
  const plus = h("button", { type: "button", class: "vui-affix", "aria-label": msg("Increase {label}", { label: props.label ?? props.ariaLabel }) }, AppIcon({ name: "plus" }));
  field.root.append(field.labelEl, h("div", { class: "vui-affixed" }, minus, input, plus), field.descEl, field.errEl);
  field.bind(input);
  const coerce = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const form = formControl({ props, name: "number-stepper", root: field.root, control: input, disposer, messages: field, fallback: null, coerce,
    render: (value) => {
      if (coerce(input.value) !== value) input.value = value == null ? "" : String(value);
      const [lowest, highest] = [value != null && value <= props.min, value != null && value >= props.max];
      if (lowest) handOnFocus(minus, input);
      if (highest) handOnFocus(plus, input);
      minus.disabled = lowest;
      plus.disabled = highest;
    },
    check: (v) => (v == null ? null : v < props.min ? msg("Enter {n} or more.", { n: props.min }) : v > props.max ? msg("Enter {n} or less.", { n: props.max }) : null) });
  const bump = (direction, event) => {
    const from = form.get() ?? (Number.isFinite(props.min) ? props.min - direction * props.step : 0);
    const precision = Math.max(decimals(props.step), decimals(from));
    form.commit(clamp(Number((from + direction * props.step).toFixed(precision)), props.min, props.max), event);
  };
  listen(disposer, minus, "click", (e) => bump(-1, e));
  listen(disposer, plus, "click", (e) => bump(1, e));
  listen(disposer, input, "input", (event) => form.commit(coerce(input.value), event));
  listen(disposer, input, "keydown", (event) => {
    if (event.key === "Enter" && event.repeat) event.preventDefault();
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    bump(event.key === "ArrowUp" ? 1 : -1, event);
  });
  return form.element;
}
