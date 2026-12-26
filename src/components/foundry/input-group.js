import { AppIcon } from "../../core/icons.js";
import { h, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { fieldFor, named } from "../extras/inputs-shared.js";
import { formControl } from "../inputs/form-control.js";

/** A string becomes text; a node is used as it is. */
const content = (value) => (value == null ? null : value instanceof Node ? value : document.createTextNode(String(value)));

/**
 * One text field frame with parts around the input: a leading addon (text or an element you pass, like "https://"), a leading
 * icon, a trailing addon ("@example.com") and a trailing button (a Button you pass). Clicking an addon or the icon focuses the input.
 * Disabled and invalid paint the whole group. Unlike Field, which only adds a label and messages around any control, this
 * owns the input and the frame. Value: the input's text.
 * @param {{ label?: string, ariaLabel?: string, hideLabel?: boolean, description?: string, error?: string, value?: string, defaultValue?: string,
 *   name?: string, id?: string, type?: string, placeholder?: string, inputMode?: string, autocomplete?: string, required?: boolean, disabled?: boolean,
 *   readOnly?: boolean, size?: "sm"|"md"|"lg", leading?: string|Node, trailing?: string|Node, icon?: string, action?: HTMLElement, rules?: any[],
 *   className?: string, onInput?: (value: string, event: Event) => void, onChange?: (value: string, event: Event) => void }} [options]
 */
export function InputGroup(options = {}) {
  const props = withDefaults({ type: "text", size: "md" }, options);
  named(props, "InputGroup");
  const disposer = new Disposer();
  const { id, field } = fieldFor(props, "input-group");
  const input = h("input", { id, class: "vui-input__control vui-input-group__control", type: props.type, name: props.name, placeholder: props.placeholder,
    inputmode: props.inputMode, autocomplete: props.autocomplete, "aria-label": props.label ? null : props.ariaLabel });
  input.disabled = Boolean(props.disabled);
  input.readOnly = Boolean(props.readOnly);
  input.required = Boolean(props.required);
  const part = (side, value) => (value == null ? null : h("span", { class: "vui-input-group__addon", "data-side": side }, typeof value === "string" ? h("bdi", {}, value) : content(value)));
  const icon = props.icon ? h("span", { class: "vui-input-group__icon", "aria-hidden": "true" }, AppIcon({ name: props.icon, size: 16 })) : null;
  const action = props.action ? h("span", { class: "vui-input-group__action" }, props.action) : null;
  const group = h("div", { class: "vui-input vui-input-group", "data-size": props.size, "data-disabled": String(Boolean(props.disabled)), "data-readonly": String(Boolean(props.readOnly)) },
    part("start", props.leading), icon, input, part("end", props.trailing), action);
  if (props.disabled) for (const button of action?.querySelectorAll("button") ?? []) button.disabled = true;
  field.bind(input);
  field.root.append(field.labelEl, group, field.descEl, field.errEl);
  const messages = {
    setError(message) { field.setError(message); group.dataset.invalid = String(Boolean(message)); },
    hasError: () => field.hasError(),
  };
  const form = formControl({ props, name: "input-group", root: field.root, control: input, disposer, messages, fallback: "", coerce: (v) => String(v ?? ""),
    render: (value) => { if (input.value !== value) input.value = value; },
    api: { group, input } });
  listen(disposer, input, "input", (event) => { props.onInput?.(input.value, event); form.commit(input.value, event); });
  listen(disposer, input, "blur", () => { if (props.required || input.value) form.showError(form.currentError()); });
  // the addons and icon are part of the field: a click there puts the caret in the input
  listen(disposer, group, "pointerdown", (event) => {
    const target = /** @type {Element} */ (event.target);
    if (target.closest(".vui-input-group__addon, .vui-input-group__icon") && !input.disabled) { event.preventDefault(); input.focus(); }
  });
  return form.element;
}
