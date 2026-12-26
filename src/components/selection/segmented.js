import { msg } from "../../core/i18n.js";
import { slidingIndicator } from "../../core/indicator.js";
import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createMessages } from "../inputs/field.js";

const SIZES = ["sm", "md", "lg"];

/**
 * Segmented control: a row of mutually exclusive options. Built from native radio inputs (so arrow keys, form submission and screen-reader
 * announcements are native) inside a `<fieldset role="radiogroup">`; the selected segment is highlighted with `has-[:checked]`.
 *
 * @param {Object} options
 * @param {{ value: string, label: string, disabled?: boolean }[]} options.options values must be unique strings
 * @param {string|null} [options.value] controlled @param {string|null} [options.defaultValue] uncontrolled @param {string} [options.name]
 * @param {string} [options.label] group label (or `ariaLabel`) @param {"sm"|"md"|"lg"} [options.size="md"] @param {boolean} [options.fullWidth] @param {boolean} [options.required] @param {boolean} [options.disabled]
 * @param {string} [options.description] @param {string} [options.error] @param {(value: string, event: Event) => void} [options.onChange]
 * @returns with getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
 */
export function SegmentedControl(options = {}) {
  const props = withDefaults({ options: [], size: "md" }, options);
  warnUnless(props.label || props.ariaLabel, "SegmentedControl without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("segmented");
  const name = props.name ?? `${id}-name`;
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: null });
  let externalError = "";

  const legend = h("legend", { class: "vui-choice__legend" });
  const track = h("div", { class: "vui-segmented__track" });
  const messages = createMessages(id, { description: props.description, error: props.error });
  const root = h("fieldset", { id, role: "radiogroup", class: "vui-choice vui-segmented" }, legend, track, messages.descEl, messages.errEl);
  messages.bind(root);
  const radios = () => [...track.querySelectorAll("input[type=radio]")];
  const moveIndicator = slidingIndicator(track, () => track.querySelector("input:checked")?.closest("label") ?? null, disposer);

  function render() {
    const values = props.options.map((o) => o.value);
    assertProp(values.every((v) => typeof v === "string") && new Set(values).size === values.length, "segmented option values must be unique strings");
    legend.replaceChildren(props.label ?? "");
    legend.hidden = !props.label;
    if (props.ariaLabel) root.setAttribute("aria-label", props.ariaLabel);
    root.setAttribute("aria-required", props.required ? "true" : "false");
    root.disabled = Boolean(props.disabled);
    messages.setDescription(props.description);
    track.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    track.toggleAttribute("data-full", Boolean(props.fullWidth));
    track.replaceChildren(...props.options.map((o) => {
      const input = h("input", { type: "radio", name, value: o.value, class: "ui:sr-only" });
      input.disabled = Boolean(o.disabled);
      input.required = Boolean(props.required);
      return h("label", { class: "vui-segmented__item" }, input, o.label);
    }));
    reflect();
  }
  const reflect = () => { for (const r of radios()) r.checked = r.value === state.get(); moveIndicator(); };
  const showError = (m) => messages.setError(m ?? "");
  const currentError = () => externalError || (props.required && state.get() == null ? (props.requiredMessage ?? msg("Select an option.")) : null);

  listen(disposer, track, "change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    externalError = "";
    if (!state.controlled) state.set(input.value);
    props.onChange?.(input.value, event);
    reflect();
    if (messages.hasError()) showError(currentError());
  });

  render();
  return defineComponent(root, "segmented-control", disposer, {
    getValue: () => state.get(),
    setValue(next) { state.set(next ?? null); reflect(); },
    reset() { state.set(state.initial ?? null); externalError = ""; reflect(); showError(""); },
    validate() { const m = currentError(); showError(m); return !m; },
    isValid: () => !currentError(),
    setError(message) { externalError = message ?? ""; showError(externalError || currentError()); },
    clearError() { externalError = ""; showError(""); },
    focus() { (radios().find((r) => r.checked) ?? radios().find((r) => !r.disabled))?.focus(); },
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) state.set(value);
      render();
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}

/**
 * Checkbox group: several native checkboxes sharing one `name` (so a plain form submits every checked value) in a `<fieldset role="group">`.
 * Value is an array of strings. `required` means at least one; `minSelected` / `maxSelected` add count rules (maxSelected disables the
 * unchecked boxes once reached, so the limit can never be exceeded).
 *
 * @param {Object} options
 * @param {{ value: string, label: string, description?: string, disabled?: boolean }[]} options.options
 * @param {string[]} [options.value] controlled @param {string[]} [options.defaultValue] uncontrolled @param {string} [options.name] @param {string} [options.label]
 * @param {"vertical"|"horizontal"} [options.orientation="vertical"] @param {boolean} [options.required] @param {number} [options.minSelected] @param {number} [options.maxSelected] @param {boolean} [options.disabled]
 * @param {string} [options.description] @param {string} [options.error] @param {(values: string[], event: Event) => void} [options.onChange]
 * @returns with getValue(): string[], setValue(values), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
 */
export function CheckboxGroup(options = {}) {
  const props = withDefaults({ options: [], orientation: "vertical" }, options);
  warnUnless(props.label || props.ariaLabel, "CheckboxGroup without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("checkboxgroup");
  const name = props.name ?? `${id}-name`;
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: [] });
  let externalError = "";

  const legend = h("legend", { class: "vui-choice__legend" });
  const list = h("div", {});
  const messages = createMessages(id, { description: props.description, error: props.error });
  const root = h("fieldset", { id, role: "group", class: "vui-choice" }, legend, list, messages.descEl, messages.errEl);
  messages.bind(root);
  const boxes = () => [...list.querySelectorAll("input[type=checkbox]")];

  function render() {
    const values = props.options.map((o) => o.value);
    assertProp(values.every((v) => typeof v === "string") && new Set(values).size === values.length, "checkbox option values must be unique strings");
    legend.replaceChildren(props.label ?? "");
    legend.hidden = !props.label;
    if (props.ariaLabel) root.setAttribute("aria-label", props.ariaLabel);
    root.disabled = Boolean(props.disabled);
    messages.setDescription(props.description);
    list.className = "vui-choice__list";
    list.dataset.orientation = props.orientation === "horizontal" ? "horizontal" : "vertical";
    list.replaceChildren(...props.options.map((o) => {
      const inputId = `${id}-${o.value}`;
      const input = h("input", { id: inputId, type: "checkbox", name, value: o.value, class: "vui-checkbox" });
      if (o.description) input.setAttribute("aria-describedby", `${inputId}-desc`);
      return h("div", { class: "vui-choice__item" },
        h("label", { for: inputId, class: "vui-choice__label" }, input, h("span", {}, o.label)),
        o.description ? h("span", { id: `${inputId}-desc`, class: "vui-choice__desc" }, o.description) : null);
    }));
    reflect();
  }
  function reflect() {
    const chosen = new Set(state.get());
    const atMax = props.maxSelected != null && chosen.size >= props.maxSelected;
    props.options.forEach((o, i) => {
      const box = boxes()[i];
      box.checked = chosen.has(o.value);
      box.disabled = Boolean(o.disabled) || (atMax && !box.checked);
    });
  }
  const showError = (m) => messages.setError(m ?? "");
  function currentError() {
    if (externalError) return externalError;
    const n = state.get().length;
    if (props.required && n === 0) return props.requiredMessage ?? msg("Select at least one option.");
    if (props.minSelected != null && n < props.minSelected) return msg(props.minSelected === 1 ? "Select at least {n} option." : "Select at least {n} options.", { n: props.minSelected });
    if (props.maxSelected != null && n > props.maxSelected) return msg(props.maxSelected === 1 ? "Select at most {n} option." : "Select at most {n} options.", { n: props.maxSelected });
    return null;
  }

  listen(disposer, list, "change", (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    externalError = "";
    const next = props.options.map((o, i) => (boxes()[i].checked ? o.value : null)).filter((v) => v !== null);
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    reflect(); // controlled: app declined -> restore; also enforces maxSelected
    if (messages.hasError()) showError(currentError());
  });

  render();
  return defineComponent(root, "checkbox-group", disposer, {
    /** @returns {string[]} the checked values, in option order */
    getValue: () => props.options.map((o) => o.value).filter((v) => state.get().includes(v)),
    setValue(values) { state.set([...(values ?? [])]); reflect(); },
    reset() { state.set([...(state.initial ?? [])]); externalError = ""; reflect(); showError(""); },
    validate() { const m = currentError(); showError(m); return !m; },
    isValid: () => !currentError(),
    setError(message) { externalError = message ?? ""; showError(externalError || currentError()); },
    clearError() { externalError = ""; showError(""); },
    focus() { (boxes().find((b) => !b.disabled))?.focus(); },
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) state.set([...value]);
      render();
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}
