/** Value-state and form helpers shared by form components. */

/**
 * Controlled/uncontrolled convention (identical for every input component):
 *  - pass `value`        -> controlled: user input never changes the displayed value by itself;
 *                          the app must call `setValue()` (typically inside onInput/onChange).
 *  - pass `defaultValue` -> uncontrolled: the component owns the value.
 * The mode is fixed at creation. `setValue()` always works in both modes.
 */
export function createValueState({ value, defaultValue, fallback }) {
  const controlled = value !== undefined;
  const initial = controlled ? value : (defaultValue ?? fallback);
  let current = initial;
  return {
    controlled,
    initial,
    get: () => current,
    set(next) {
      current = next;
    },
  };
}

/**
 * Validate every component inside a form that exposes `validate()`.
 * Returns the invalid components so callers can build an error summary or focus the first.
 * Components are validated in DOM order; all are validated (no early exit) so every error shows.
 * @param {HTMLElement} formOrRoot
 * @returns {{ valid: boolean, invalid: HTMLElement[] }}
 */
export function validateForm(formOrRoot) {
  const invalid = [];
  for (const el of formOrRoot.querySelectorAll("[data-vui]")) {
    if (typeof el.validate === "function" && el.validate() === false) invalid.push(el);
  }
  return { valid: invalid.length === 0, invalid };
}

/** Reset every component inside a form that exposes `reset()`. */
export function resetForm(formOrRoot) {
  for (const el of formOrRoot.querySelectorAll("[data-vui]")) {
    if (typeof el.reset === "function") el.reset();
  }
}
