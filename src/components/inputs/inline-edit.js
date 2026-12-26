import { h, uid, withDefaults } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { createMessages } from "./field.js";

/**
 * Text that turns into an input. Enter saves, Escape cancels. `onSave` may return a promise; if it rejects the editor stays open and shows the error.
 * - options label (required), value, placeholder, onSave(next), required
 * @param {{ label: string, value?: string, placeholder?: string, required?: boolean, id?: string, className?: string, onSave?: (value: string) => unknown }} options
 */
export function InlineEdit(options = {}) {
  const props = withDefaults({ value: "", placeholder: msg("Empty") }, options);
  assertProp(props.label, "InlineEdit needs a `label`");
  const disposer = new Disposer();
  const id = props.id ?? uid("inline");
  let value = String(props.value);
  let busy = false;
  const messages = createMessages(id);
  const text = h("span", { class: "vui-inline__text" });
  const view = h("button", { type: "button", class: "vui-inline__view" }, text, h("span", { "aria-hidden": "true", class: "vui-inline__icon" }, AppIcon({ name: "edit" })));
  const input = h("input", { id, type: "text", class: "vui-control vui-control--text vui-inline__input", "aria-label": props.label });
  const save = Button({ label: msg("Save"), size: "sm", type: "submit" });
  const cancel = Button({ label: msg("Cancel"), size: "sm", variant: "ghost", onClick: () => leave() });
  const editor = h("form", { class: "vui-inline__editor", novalidate: true, hidden: true }, input, save, cancel);
  messages.bind(input);
  const root = h("div", { class: "vui-inline" }, view, editor, messages.errEl);

  function paint() {
    text.textContent = value || props.placeholder;
    text.classList.toggle("vui-inline__text--empty", !value);
    view.setAttribute("aria-label", msg("Edit {label}: {value}", { label: props.label, value: value || props.placeholder }));
  }
  function edit() {
    input.value = value;
    view.hidden = true;
    editor.hidden = false;
    messages.setError("");
    input.focus();
    input.select();
  }
  function leave() {
    if (busy) return;
    editor.hidden = true;
    view.hidden = false;
    messages.setError("");
    view.focus();
  }
  async function submit() {
    if (busy) return;
    const next = input.value.trim();
    if (props.required && !next) return messages.setError("This field is required.");
    if (next === value) return leave();
    busy = true;
    save.setLoading(true);
    try {
      await props.onSave?.(next);
      value = next;
      paint();
      busy = false;
      leave();
    } catch (error) {
      messages.setError(error?.message || "Could not save.");
      input.focus();
    } finally {
      busy = false;
      save.setLoading(false);
    }
  }
  listen(disposer, view, "click", edit);
  listen(disposer, editor, "submit", (event) => { event.preventDefault(); submit(); });
  listen(disposer, input, "keydown", (event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); leave(); } });
  disposer.add(() => { save.destroy(); cancel.destroy(); });
  paint();
  return defineComponent(root, "inline-edit", disposer, {
    getValue: () => value,
    setValue(next) { value = String(next ?? ""); paint(); },
    edit,
    cancel: leave,
    focus: () => (editor.hidden ? view : input).focus(),
  });
}
