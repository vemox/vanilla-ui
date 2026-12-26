import { h, uid, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { createMessages } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import { named } from "../extras/inputs-shared.js";

const digitsOf = (text) => String(text ?? "").replace(/\D/g, "");

/** Card brand from the first digits (IIN): "visa", "mastercard", "amex" or "unknown". */
export function cardBrand(number) {
  const d = digitsOf(number);
  if (/^3[47]/.test(d)) return "amex";
  if (/^4/.test(d)) return "visa";
  const two = Number(d.slice(0, 2));
  const four = Number(d.slice(0, 4));
  if ((two >= 51 && two <= 55) || (d.length >= 4 && four >= 2221 && four <= 2720)) return "mastercard";
  return "unknown";
}

/** The Luhn checksum every card number carries. */
export function luhnValid(number) {
  const d = digitsOf(number);
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

const GROUPS = { amex: [4, 6, 5], visa: [4, 4, 4, 4, 3], mastercard: [4, 4, 4, 4], unknown: [4, 4, 4, 4, 3] };
const LENGTHS = { amex: [15], visa: [13, 16, 19], mastercard: [16], unknown: [12, 13, 14, 15, 16, 17, 18, 19] };
const COMPLETE = { amex: 15, visa: 16, mastercard: 16, unknown: 19 };
const CVC = { amex: 4, visa: 3, mastercard: 3, unknown: 3 };
const LABELS = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", unknown: "" };

/** "4242424242424242" -> "4242 4242 4242 4242"; American Express groups 4-6-5. */
export function formatCardNumber(number) {
  const d = digitsOf(number);
  const brand = cardBrand(d);
  const max = Math.max(...LENGTHS[brand]);
  const out = [];
  let at = 0;
  for (const size of GROUPS[brand]) {
    if (at >= Math.min(d.length, max)) break;
    out.push(d.slice(at, Math.min(at + size, max)));
    at += size;
  }
  return out.join(" ");
}

/** Put the caret after the same number of digits it was after before the text was reformatted. */
function keepCaret(input, formatted, digitsBefore) {
  input.value = formatted;
  let seen = 0;
  let at = formatted.length;
  if (digitsBefore === 0) at = 0;
  else for (let i = 0; i < formatted.length; i++) if (/\d/.test(formatted[i]) && ++seen === digitsBefore) { at = i + 1; break; }
  if (document.activeElement === input) input.setSelectionRange(at, at);
}

/**
 * Card number, expiry and security code in one frame. The number is grouped as you type (4-4-4-4, American Express 4-6-5)
 * and the brand is read from its first digits (Visa, Mastercard, American Express, else unknown); the code takes 4 digits
 * for American Express, else 3. Value: `{ number, expiry, cvc }`, digits only (expiry "MMYY"). Validation: Luhn, a real
 * month that has not passed, code length. Focus moves on when a part is complete. The value is never logged.
 * @param {{ label?: string, ariaLabel?: string, description?: string, error?: string, value?: { number?: string, expiry?: string, cvc?: string },
 *   defaultValue?: { number?: string, expiry?: string, cvc?: string }, required?: boolean, disabled?: boolean, name?: string, id?: string,
 *   rules?: any[], now?: () => Date, className?: string, onChange?: (value: { number: string, expiry: string, cvc: string }, event?: Event) => void }} [options]
 *   `now` is for tests and for checking expiry against another clock.
 */
export function CreditCardInput(options = {}) {
  const props = withDefaults({ label: msg("Card"), now: () => new Date() }, options);
  named(props, "CreditCardInput");
  const disposer = new Disposer();
  const id = props.id ?? uid("card");
  const messages0 = createMessages(id, { description: props.description });
  const number = h("input", { id: `${id}-number`, class: "vui-input__control vui-card__number", inputmode: "numeric", autocomplete: "cc-number", "aria-label": msg("Card number"), placeholder: "1234 1234 1234 1234", name: props.name ? `${props.name}-number` : null });
  const expiry = h("input", { id: `${id}-expiry`, class: "vui-input__control vui-card__expiry", inputmode: "numeric", autocomplete: "cc-exp", "aria-label": msg("Expiry date (MM/YY)"), placeholder: msg("MM/YY"), maxlength: "5", name: props.name ? `${props.name}-expiry` : null });
  const cvc = h("input", { id: `${id}-cvc`, class: "vui-input__control vui-card__cvc", inputmode: "numeric", autocomplete: "cc-csc", "aria-label": msg("Security code"), placeholder: "CVC", maxlength: "4", name: props.name ? `${props.name}-cvc` : null });
  const brand = h("span", { class: "vui-card__brand", "aria-live": "polite" });
  const frame = h("div", { class: "vui-input vui-card", "data-disabled": String(Boolean(props.disabled)) }, number, brand, h("span", { class: "vui-card__sep", "aria-hidden": "true" }), expiry, h("span", { class: "vui-card__sep", "aria-hidden": "true" }), cvc);
  const inputs = [number, expiry, cvc];
  for (const input of inputs) { input.disabled = Boolean(props.disabled); input.required = Boolean(props.required); }
  const root = h("fieldset", { id, class: ["vui-group vui-card-field", props.className].filter(Boolean).join(" ") },
    h("legend", { class: "vui-group__label" }, props.label ?? props.ariaLabel), frame, messages0.descEl, messages0.errEl);
  for (const input of inputs) messages0.bind(input, { invalid: false });
  const messages = {
    setError(message) { messages0.setError(message); frame.dataset.invalid = String(Boolean(message)); for (const input of inputs) input.setAttribute("aria-invalid", String(Boolean(message))); },
    hasError: () => messages0.hasError(),
  };
  const empty = { number: "", expiry: "", cvc: "" };
  const clean = (v) => ({ number: digitsOf(v?.number).slice(0, 19), expiry: digitsOf(v?.expiry).slice(0, 4), cvc: digitsOf(v?.cvc).slice(0, 4) });
  const read = () => clean({ number: number.value, expiry: expiry.value, cvc: cvc.value });

  const form = formControl({ props, name: "credit-card-input", root, control: number, disposer, messages, fallback: empty, coerce: (v) => clean(v ?? empty),
    render: (value) => {
      const kind = cardBrand(value.number);
      root.dataset.brand = kind;
      brand.textContent = LABELS[kind];
      cvc.maxLength = CVC[kind];
      if (digitsOf(number.value) !== value.number) number.value = formatCardNumber(value.number);
      const exp = value.expiry.length > 2 ? `${value.expiry.slice(0, 2)}/${value.expiry.slice(2)}` : value.expiry;
      if (digitsOf(expiry.value) !== value.expiry) expiry.value = exp;
      if (cvc.value !== value.cvc) cvc.value = value.cvc;
    },
    check: (value) => {
      if (!value.number && !value.expiry && !value.cvc) return props.required ? msg("Enter your card details.") : null;
      const kind = cardBrand(value.number);
      if (!LENGTHS[kind].includes(value.number.length) || !luhnValid(value.number)) return msg("This card number is not valid.");
      const month = Number(value.expiry.slice(0, 2));
      const year = 2000 + Number(value.expiry.slice(2));
      if (value.expiry.length !== 4 || month < 1 || month > 12) return msg("Enter the expiry date as MM/YY.");
      const now = props.now();
      if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return msg("This card has expired.");
      if (value.cvc.length !== CVC[kind]) return msg("Enter the {n}-digit security code.", { n: CVC[kind] });
      return null;
    },
    api: {
      /** "visa", "mastercard", "amex" or "unknown". */
      getBrand: () => cardBrand(digitsOf(number.value)),
      inputs: { number, expiry, cvc },
    } });

  listen(disposer, number, "input", (event) => {
    const caretDigits = digitsOf(number.value.slice(0, number.selectionStart ?? number.value.length)).length;
    const value = read();
    keepCaret(number, formatCardNumber(value.number), caretDigits);
    form.commit(read(), event);
    const kind = cardBrand(value.number);
    if ((value.number.length === COMPLETE[kind] || value.number.length === 19) && luhnValid(value.number)) expiry.focus();
  });
  listen(disposer, expiry, "input", (event) => {
    let d = digitsOf(expiry.value).slice(0, 4);
    if (d.length === 1 && Number(d) > 1) d = `0${d}`; // "4" means April
    expiry.value = d.length > 2 || (d.length === 2 && event.inputType !== "deleteContentBackward") ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    form.commit(read(), event);
    if (d.length === 4) cvc.focus();
  });
  listen(disposer, cvc, "input", (event) => {
    cvc.value = digitsOf(cvc.value).slice(0, cvc.maxLength);
    form.commit(read(), event);
  });
  // Backspace in an empty part goes back to the previous one
  for (const [input, previous] of [[expiry, number], [cvc, expiry]]) {
    listen(disposer, input, "keydown", (event) => {
      if (event.key === "Backspace" && !input.value) { event.preventDefault(); previous.focus(); previous.setSelectionRange(previous.value.length, previous.value.length); }
    });
  }
  listen(disposer, root, "focusout", (event) => {
    if (root.contains(/** @type {Node} */ (event.relatedTarget))) return;
    const value = form.get();
    if (props.required || value.number || value.expiry || value.cvc) form.showError(form.currentError());
  });
  return form.element;
}
