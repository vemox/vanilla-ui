import { msg } from "../../core/i18n.js";
import { cx, h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createMessages } from "../inputs/field.js";

const SIZES = ["sm", "md", "lg"];

/**
 * Shared implementation of Checkbox and Switch: a native `<input type="checkbox">`
 * (so forms, labels and keyboard behaviour are native) with different visuals.
 * Switch adds role="switch". Value semantics: `checked` = controlled, `defaultChecked` = uncontrolled.
 */
export function createBooleanControl(options, kind) {
  const props = withDefaults({ size: "md", value: "on" }, options);
  const isSwitch = kind === "switch";
  warnUnless(props.label || props.ariaLabel, `${isSwitch ? "Switch" : "Checkbox"} without \`label\` or \`ariaLabel\` has no accessible name`);

  const disposer = new Disposer();
  const id = props.id ?? uid(kind);
  const state = createValueState({ value: props.checked, defaultValue: props.defaultChecked, fallback: false });
  let externalError = "";

  const input = h("input", { id, type: "checkbox", class: isSwitch ? "vui-switch__input ui:sr-only" : "vui-checkbox" });
  if (isSwitch) input.setAttribute("role", "switch");

  const labelText = h("span", { class: "vui-choice__text" });
  const messages = createMessages(id, { description: props.description, error: props.error });
  messages.bind(input);

  let visual;
  if (isSwitch) {
    const track = h("span", { class: "vui-switch__track", "data-part": "track" });
    const thumb = h("span", { class: "vui-switch__thumb", "data-part": "thumb" });
    visual = h("span", { class: "vui-switch" }, input, track, thumb);
    visual.track = track;
    visual.thumb = thumb;
  } else visual = input;

  const label = h("label", { for: id, class: "vui-choice__label" }, visual, labelText);
  const root = h("div", { class: cx("vui-choice__item", isSwitch ? "vui-choice--switch" : "vui-choice--checkbox", props.className) }, label, messages.descEl, messages.errEl);

  function sync() {
    labelText.replaceChildren(props.label ?? "");
    if (props.required && props.label) labelText.append(h("span", { class: "vui-required", "aria-hidden": "true" }, "*"));
    labelText.hidden = !props.label;
    setAttr(input, "name", props.name);
    input.value = props.value;
    setAttr(input, "aria-label", props.ariaLabel);
    input.required = Boolean(props.required);
    input.disabled = Boolean(props.disabled);
    messages.setDescription(props.description);
    (isSwitch ? visual : input).dataset.size = SIZES.includes(props.size) ? props.size : "md";
    input.indeterminate = Boolean(props.indeterminate) && !isSwitch;
  }
  function render() {
    input.checked = Boolean(state.get());
    if (state.get()) input.indeterminate = false;
  }
  const showError = (message) => messages.setError(message);
  function currentError() {
    if (externalError) return externalError;
    if (props.required && !input.checked) return props.requiredMessage ?? msg(isSwitch ? "This must be turned on." : "This must be checked.");
    return null;
  }

  listen(disposer, input, "change", (event) => {
    const next = input.checked;
    externalError = "";
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    if (input.checked !== Boolean(state.get())) input.checked = Boolean(state.get()); // controlled: app declined
    if (messages.hasError()) showError(currentError());
  });
  listen(disposer, input, "focus", (event) => props.onFocus?.(event));
  listen(disposer, input, "blur", (event) => props.onBlur?.(event));

  sync();
  render();

  return defineComponent(root, kind, disposer, {
    /** The native <input type="checkbox">. */
    control: input,
    /** @returns {boolean} */
    getValue: () => state.get(),
    /** @param {boolean} next programmatic change; fires no callbacks */
    setValue(next) {
      state.set(Boolean(next));
      render();
    },
    reset() {
      state.set(Boolean(state.initial));
      externalError = "";
      render();
      showError("");
    },
    validate() {
      const message = currentError();
      showError(message ?? "");
      return !message;
    },
    isValid: () => !currentError(),
    setError(message) {
      externalError = message ?? "";
      showError(externalError || currentError() || "");
    },
    clearError() {
      externalError = "";
      showError("");
    },
    focus: (opts) => input.focus(opts),
    update(patch = {}) {
      const { checked, ...rest } = patch;
      assignOptions(props, rest);
      sync();
      if (checked !== undefined) {
        state.set(Boolean(checked));
        render();
      }
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}

/**
 * Checkbox (native). Callback: `onChange(checked: boolean, event)`.
 * Options: label, description, error, checked | defaultChecked, indeterminate, value ("on"), name, required,
 * disabled, size ("sm"|"md"|"lg"), ariaLabel, id, className, onChange, onFocus, onBlur.
 * Returns the root element with: control, getValue, setValue, reset, validate, isValid, setError, clearError, focus, update, destroy.
 */
export const Checkbox = (options = {}) => createBooleanControl(options, "checkbox");

/** Switch: same API and semantics as Checkbox, rendered as a toggle with role="switch" (sizes: "sm"|"md"). */
export const Switch = (options = {}) => createBooleanControl(options, "switch");
