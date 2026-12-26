import { cx, h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { createMessages } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";

/**
 * Pill-shaped checkboxes (or radios with `multiple: false`) for filters and quick choices. A form field like any other.
 * @param {{ label: string, options: {value: string, label: string, disabled?: boolean}[], multiple?: boolean, name?: string, value?: any, defaultValue?: any, required?: boolean, description?: string, onChange?: (value: any, event: Event) => void }} options
 */
export function ChipGroup(options = {}) {
  const props = withDefaults({ multiple: true, options: [] }, options);
  warnUnless(props.label, "ChipGroup needs a `label`");
  const disposer = new Disposer();
  const id = props.id ?? uid("chips");
  const messages = createMessages(id, { description: props.description });
  const inputs = props.options.map((o) => h("input", { type: props.multiple ? "checkbox" : "radio", name: props.name ?? id, value: o.value, class: "vui-chipgroup__input", disabled: o.disabled ? true : null }));
  const row = h("div", { class: "vui-chipgroup__row" }, ...props.options.map((o, i) => h("label", { class: "vui-chipgroup__chip" }, inputs[i], h("span", { class: "vui-chipgroup__check", "aria-hidden": "true" }, AppIcon({ name: "check" })), h("span", {}, o.label))));
  const root = h("fieldset", { id, class: cx("vui-group", "vui-chipgroup", props.className) }, h("legend", { class: "vui-group__label" }, props.label), row, messages.descEl, messages.errEl);
  messages.bind?.(root, { invalid: false });
  const chosen = () => inputs.filter((i) => i.checked).map((i) => i.value);
  const form = formControl({
    props, name: "chip-group", root, control: inputs[0], disposer, messages, fallback: props.multiple ? [] : "",
    coerce: (v) => (props.multiple ? (Array.isArray(v) ? v.map(String) : []) : String(v ?? "")),
    render: (value) => inputs.forEach((i) => { i.checked = props.multiple ? value.includes(i.value) : value === i.value; }),
  });
  listen(disposer, root, "change", (event) => form.commit(props.multiple ? chosen() : chosen()[0] ?? "", event));
  return form.element;
}
