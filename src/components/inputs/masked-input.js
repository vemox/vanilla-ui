import { h, uid } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { createField } from "./field.js";
import { formControl } from "./form-control.js";

const TOKENS = { 0: /\d/, A: /\p{L}/u, "*": /[\p{L}\d]/u };

/**
 * Format `text` with a mask: `0` digit, `A` letter, `*` letter or digit, anything else is a literal inserted automatically.
 * Characters that do not fit are dropped. @returns {{ value: string, raw: string, complete: boolean }}
 */
export function applyMask(text, mask) {
  const chars = [...String(text ?? "")];
  let value = "";
  let raw = "";
  let pending = "";
  let i = 0;
  for (const slot of mask) {
    const test = TOKENS[slot];
    if (!test) {
      pending += slot;
      if (chars[i] === slot) i++;
      continue;
    }
    while (i < chars.length && !test.test(chars[i])) i++;
    if (i >= chars.length) break;
    value += pending + chars[i];
    raw += chars[i];
    pending = "";
    i++;
  }
  return { value, raw, complete: raw.length === [...mask].filter((c) => TOKENS[c]).length };
}

/**
 * Text input that formats while typing. The value is the formatted text; `getRawValue()` returns only the typed characters.
 * An incomplete entry is invalid. - options `mask` (see applyMask) plus the usual input options
 * @param {import("../../types.js").InputOptions & { mask: string, incompleteMessage?: string }} options
 */
export function MaskedInput(options = {}) {
  const props = { ...options };
  assertProp(typeof props.mask === "string" && props.mask, "MaskedInput needs a `mask`");
  warnUnless(props.label || props.ariaLabel, "MaskedInput without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("mask");
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const digitsOnly = [...props.mask].every((c) => c !== "A" && c !== "*");
  const input = h("input", { id, type: "text", class: "vui-control vui-control--text", "data-size": props.size ?? "md", name: props.name, placeholder: props.placeholder ?? props.mask, inputmode: digitsOnly ? "numeric" : "text",
    autocomplete: props.autocomplete ?? "off", "aria-label": props.ariaLabel });
  input.disabled = Boolean(props.disabled);
  input.readOnly = Boolean(props.readOnly);
  field.bind(input);
  field.root.append(field.labelEl, input, field.descEl, field.errEl);
  const format = (v) => applyMask(v, props.mask).value;

  const form = formControl({
    props, name: "masked-input", root: field.root, control: input, disposer, messages: field, fallback: "", coerce: format,
    render: (value) => { if (input.value !== value) input.value = value; },
    check: (value) => (value && !applyMask(value, props.mask).complete ? (props.incompleteMessage ?? msg("Complete the value.")) : null),
    api: { getRawValue: () => applyMask(input.value, props.mask).raw },
  });
  listen(disposer, input, "input", (event) => {
    const caret = input.selectionStart ?? input.value.length;
    const atEnd = caret >= input.value.length;
    const before = applyMask(input.value.slice(0, caret), props.mask).value.length;
    input.value = format(input.value);
    if (!atEnd) input.setSelectionRange(before, before);
    form.commit(input.value, event);
  });
  listen(disposer, input, "blur", () => { if (props.validateOn !== "submit") form.showError(form.currentError()); });
  return form.element;
}
