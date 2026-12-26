import { h, withDefaults } from "../../core/element.js";
import { AppIcon } from "../../core/icons.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { formControl } from "../inputs/form-control.js";
import { fieldFor, named } from "./inputs-shared.js";

/** Score 0-4 from length and character variety. A hint for people, not a security check. @param {string} value */
export function passwordScore(value) {
  const text = String(value ?? "");
  if (!text) return 0;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(text)).length;
  const length = text.length >= 16 ? 3 : text.length >= 12 ? 2 : text.length >= 8 ? 1 : 0;
  return clamp(length + variety - 1, 1, 4);
}

/**
 * Password field with show/hide and a strength meter. The server must still enforce its own rules.
 * @param {{ label?: string, name?: string, value?: string, defaultValue?: string, required?: boolean, minLength?: number, autocomplete?: string, onChange?: Function }} options
 */
export function PasswordStrengthInput(options = {}) {
  const props = withDefaults({ minLength: 8, autocomplete: "new-password" }, options);
  named(props, "PasswordStrengthInput");
  const disposer = new Disposer();
  const { id, field } = fieldFor(props, "password");
  // the same frame and eye button as PasswordInput, so the two password fields look and work alike
  const input = h("input", { id, type: "password", class: "vui-input__control", name: props.name, autocomplete: props.autocomplete });
  const reveal = h("button", { type: "button", class: "vui-input__action", "aria-label": msg("Show password"), "aria-pressed": "false", "aria-controls": id }, AppIcon({ name: "eye" }));
  const bar = h("span", { class: "vui-strength__bar", "aria-hidden": "true" }, ...[1, 2, 3, 4].map(() => h("span")));
  const text = h("span", { class: "vui-strength__text", role: "status" });
  const strength = h("div", { class: "vui-strength" }, bar, text);
  field.root.append(field.labelEl, h("div", { class: "vui-input" }, input, reveal), strength, field.descEl, field.errEl);
  field.bind(input);
  const LABELS = ["", msg("Weak"), msg("Fair"), msg("Good"), msg("Strong")];
  const form = formControl({ props, name: "password-strength-input", root: field.root, control: input, disposer, messages: field, fallback: "",
    render: (value) => {
      if (input.value !== value) input.value = value;
      const score = passwordScore(value);
      strength.dataset.score = String(score);
      text.textContent = score ? msg("Strength: {level}", { level: LABELS[score] }) : "";
    },
    check: (value) => (value && value.length < props.minLength ? msg("Use at least {n} characters.", { n: props.minLength }) : null),
    api: { getScore: () => passwordScore(input.value) } });
  listen(disposer, input, "input", (event) => form.commit(input.value, event));
  listen(disposer, input, "blur", () => { if (props.required || input.value) form.showError(form.currentError()); });
  listen(disposer, reveal, "click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    reveal.setAttribute("aria-label", msg(show ? "Hide password" : "Show password"));
    reveal.setAttribute("aria-pressed", String(show));
    reveal.replaceChildren(AppIcon({ name: show ? "eye-off" : "eye" }));
  });
  return form.element;
}
