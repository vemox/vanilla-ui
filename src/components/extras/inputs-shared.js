/** Helpers shared by the components that were split out of inputs.js. */
import { h, uid } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { createField, createMessages } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";

export const named = (props, what) => warnUnless(props.label || props.ariaLabel, `${what} without \`label\` or \`ariaLabel\` has no accessible name`);

export function fieldFor(props, prefix) {
  const id = props.id ?? uid(prefix);
  return { id, field: createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className }) };
}

export function groupFor(props, prefix, className, ...body) {
  const id = props.id ?? uid(prefix);
  const messages = createMessages(id, { description: props.description });
  const root = h("fieldset", { id, class: ["vui-group", className, props.className] }, h("legend", { class: "vui-group__label" }, props.label ?? props.ariaLabel), ...body, messages.descEl, messages.errEl);
  messages.bind(root, { invalid: false });
  return { id, root, messages };
}

export function radios({ props, prefix, name, className, content }) {
  assertProp(Array.isArray(props.options) && props.options.length, `${name} needs \`options\``);
  named(props, name);
  const disposer = new Disposer();
  const group = props.name ?? uid(`${prefix}-name`);
  const inputs = props.options.map((o) => {
    const input = h("input", { type: "radio", class: "vui-radio vui-card-radio__input", name: group, value: o.value });
    input.disabled = Boolean(props.disabled || o.disabled);
    return input;
  });
  const { root, messages } = groupFor(props, prefix, className, h("div", { class: `${className}__list` }, ...props.options.map((o, i) => content(o, inputs[i]))));
  const form = formControl({ props, name, root, control: inputs[0], disposer, messages, fallback: "", coerce: (v) => String(v ?? ""),
    render: (value) => inputs.forEach((input) => { input.checked = input.value === value; }),
    api: { focus: (o) => (inputs.find((i) => i.checked) ?? inputs.find((i) => !i.disabled))?.focus(o) } });
  listen(disposer, root, "change", (event) => form.commit(event.target.value, event));
  return form.element;
}
