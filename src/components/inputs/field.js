import { assertProp } from "../../core/events.js";
import { cx, h, setAttr, uid } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Description + error message elements and the aria wiring for one control.
 * The error element stays in the DOM (empty) so its live region announces changes reliably.
 * @param {string} id base id used to derive `${id}-desc` and `${id}-err`
 * @param {{ description?: string, error?: string }} [options]
 */
export function createMessages(id, { description, error } = {}) {
  const descEl = h("p", { id: `${id}-desc`, class: "vui-field__desc" });
  const errEl = h("p", { id: `${id}-err`, "aria-live": "polite", class: "vui-field__error" });
  let control = null;
  let reflectInvalid = true;

  function wire() {
    descEl.hidden = !descEl.textContent;
    if (!control) return;
    const ids = [descEl.textContent ? descEl.id : null, errEl.textContent ? errEl.id : null].filter(Boolean);
    setAttr(control, "aria-describedby", ids.length ? ids.join(" ") : null);
    if (reflectInvalid) setAttr(control, "aria-invalid", errEl.textContent ? "true" : null);
  }
  const api = {
    descEl,
    errEl,
    /** Attach the control that owns these messages. `invalid: false` skips aria-invalid (not valid on every role). */
    bind(el, { invalid = true } = {}) {
      control = el;
      reflectInvalid = invalid;
      wire();
    },
    setDescription(text) {
      descEl.textContent = text ?? "";
      wire();
    },
    setError(text) {
      errEl.textContent = text ?? "";
      wire();
    },
    hasError: () => Boolean(errEl.textContent),
  };
  api.setDescription(description);
  api.setError(error);
  return api;
}

/**
 * Label + control + description + error in a vertical stack.
 * @param {{ id: string, label?: string, required?: boolean, hideLabel?: boolean, description?: string, error?: string, className?: string }} opts
 */
export function createField({ id, label, required, hideLabel, description, error, className }) {
  const messages = createMessages(id, { description, error });
  const labelEl = h("label", { for: id, class: cx("vui-field__label", hideLabel && "ui:sr-only") });
  const root = h("div", { class: cx("vui-field", className) });

  function setLabel(text, isRequired = required) {
    labelEl.replaceChildren(text ?? "");
    if (isRequired) labelEl.append(h("span", { class: "vui-required", "aria-hidden": "true" }, "*"));
    labelEl.hidden = !text;
  }
  setLabel(label, required);
  return { root, labelEl, setLabel, ...messages };
}

/**
 * Wrap any control element with a label, description and error.
 * @param {{ control: HTMLElement, label?: string, description?: string, error?: string, required?: boolean, hideLabel?: boolean, id?: string, className?: string }} props
 */
export function Field({ control, label, description, error, required, hideLabel, id, className } = {}) {
  assertProp(control instanceof HTMLElement, "Field needs a `control` element");
  const fieldId = id ?? control.id ?? uid("field");
  control.id = fieldId;
  const field = createField({ id: fieldId, label, required, hideLabel, description, error, className });
  field.bind(control);
  field.root.append(field.labelEl, control, field.descEl, field.errEl);
  return defineComponent(field.root, "field", new Disposer(), {
    control,
    setError: field.setError,
    setDescription: field.setDescription,
    setLabel: field.setLabel,
  });
}
