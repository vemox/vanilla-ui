/** Helpers shared by the components that were split out of pickers.js. */
import { h, uid } from "../../core/element.js";
import { createMessages } from "../inputs/field.js";

export function group(props, prefix, className, ...body) {
  const id = props.id ?? uid(prefix);
  const messages = createMessages(id, { description: props.description });
  const root = h("fieldset", { id, class: ["vui-group", className, props.className] }, h("legend", { class: "vui-group__label" }, props.label), ...body, messages.descEl, messages.errEl);
  messages.bind(root, { invalid: false });
  return { id, root, messages };
}
