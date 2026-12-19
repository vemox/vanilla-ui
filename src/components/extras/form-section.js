import { append, h, uid } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Titled group of fields (`<fieldset>`). `setDisabled(true)` disables every control inside.
 * @param {{ title: string, description?: string, children?: any, disabled?: boolean, className?: string }} options
 */
export function FormSection({ title, description, children, disabled = false, className } = {}) {
  assertProp(title, "FormSection needs a `title`");
  const id = uid("section");
  const body = h("div", { class: "vui-formsection__body" });
  append(body, children);
  const root = h("fieldset", { class: ["vui-formsection", className], "aria-describedby": description ? id : null },
    h("legend", { class: "vui-formsection__title" }, title), description ? h("p", { id, class: "vui-formsection__desc" }, description) : null, body);
  root.disabled = disabled;
  return defineComponent(root, "form-section", new Disposer(), { body, setDisabled(on) { root.disabled = Boolean(on); } });
}
