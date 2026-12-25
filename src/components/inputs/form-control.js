import { createValueState } from "../../core/form.js";
import { defineComponent } from "../../core/lifecycle.js";
import { validate } from "../../core/validation.js";
import * as rules from "../../core/validation.js";

/**
 * @template {object} A
 * The form-component contract (value, validation, errors, public API) shared by the newer inputs.
 * @param {Object} o
 * @param {Object} o.props @param {string} o.name data-vui name @param {HTMLElement} o.root @param {HTMLElement} o.control focus target
 * @param {import("../../core/lifecycle.js").Disposer} o.disposer
 * @param {{ setError(m: string): void, hasError(): boolean }} o.messages
 * @param {(value: any) => void} o.render reflect the value into the DOM
 * @param {any} o.fallback empty value @param {(v: any) => any} [o.coerce] @param {(value: any) => string|null} [o.check] extra validation
 * @param {A} [o.api] extra public members
 */
export function formControl({ props, name, root, control, disposer, messages, render, fallback, coerce = (v) => v ?? fallback, check, api = {} }) {
  const state = createValueState({
    value: props.value === undefined ? undefined : coerce(props.value),
    defaultValue: props.defaultValue === undefined ? undefined : coerce(props.defaultValue),
    fallback,
  });
  let externalError = "";
  const currentError = () => externalError
    || validate(state.get(), [...(props.required ? [rules.required(props.requiredMessage)] : []), ...(props.rules ?? [])])
    || check?.(state.get()) || "";
  const showError = (message) => messages.setError(message);

  /** Controls this helper switched off, so that `update({ disabled: false })` gives back exactly those. @type {Set<HTMLInputElement>} */
  const held = new Set();
  const release = () => { for (const el of held) el.disabled = false; held.clear(); };
  /** `disabled` covers every control of the field (steppers, clear buttons, second inputs), also those a render just made. */
  const hold = () => {
    if (!props.disabled) return;
    for (const el of root.querySelectorAll("input, select, textarea, button")) {
      const field = /** @type {HTMLInputElement} */ (el);
      if (!field.disabled) { field.disabled = true; held.add(field); }
    }
  };
  const paint = () => { release(); render(state.get()); hold(); };

  /** A change made by the user. Controlled components revert unless the app calls setValue(). */
  function commit(next, event) {
    externalError = "";
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    paint();
    if (messages.hasError()) showError(currentError());
  }

  paint();
  showError(props.error ?? "");
  const base = {
    control,
    getValue: () => state.get(),
    setValue(next) { state.set(coerce(next)); paint(); },
    reset() { state.set(state.initial); externalError = ""; paint(); showError(""); },
    validate() { const m = currentError(); showError(m); return !m; },
    isValid: () => !currentError(),
    setError(message) { externalError = message ?? ""; showError(externalError || currentError()); },
    clearError() { externalError = ""; showError(""); },
    focus: (options) => control.focus(options),
  };
  const { update } = /** @type {any} */ (api);
  if (update) /** @type {any} */ (api).update = (patch) => { release(); const result = update(patch); hold(); return result; };
  // defineProperties keeps getters in `api` live; the cast keeps its members in the element's type
  const members = /** @type {typeof base & A} */ (Object.defineProperties(base, Object.getOwnPropertyDescriptors(api)));
  const element = defineComponent(root, name, disposer, members);
  return { element, commit, get: () => state.get(), showError, currentError };
}
