import { h, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { formControl } from "../inputs/form-control.js";
import { fieldFor, named } from "./inputs-shared.js";

/** Parse a localised amount ("1.234,5" in de-DE) into a number, or null. @param {string} text @param {string} [locale] */
export function parseAmount(text, locale) {
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const group = parts.find((p) => p.type === "group")?.value ?? ",";
  const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
  const clean = String(text ?? "").replaceAll(group, "").replace(decimal, ".").replace(/[^\d.-]/g, "");
  if (!/\d/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

/**
 * Money input: formatted with the currency when not focused, plain while editing. The value is a number or null.
 * Use integer minor units or a decimal type for arithmetic on the server.
 * @param {{ label?: string, name?: string, currency?: string, locale?: string, value?: number|null, defaultValue?: number|null, required?: boolean, onChange?: Function }} options
 */
export function CurrencyInput(options = {}) {
  const props = withDefaults({ currency: "EUR", locale: undefined }, options);
  named(props, "CurrencyInput");
  const disposer = new Disposer();
  const { id, field } = fieldFor(props, "currency");
  const money = new Intl.NumberFormat(props.locale, { style: "currency", currency: props.currency });
  const plain = new Intl.NumberFormat(props.locale, { useGrouping: false, maximumFractionDigits: money.resolvedOptions().maximumFractionDigits });
  const input = h("input", { id, type: "text", inputmode: "decimal", class: "vui-control vui-control--text", autocomplete: "off" });
  const hidden = h("input", { type: "hidden", name: props.name });
  field.root.append(field.labelEl, input, hidden, field.descEl, field.errEl);
  field.bind(input);
  const coerce = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const form = formControl({ props, name: "currency-input", root: field.root, control: input, disposer, messages: field, fallback: null, coerce,
    render: (value) => {
      hidden.value = value == null ? "" : String(value);
      if (document.activeElement !== input) input.value = value == null ? "" : money.format(value);
      else if (parseAmount(input.value, props.locale) !== value) input.value = value == null ? "" : plain.format(value);
    } });
  // rewriting the text would drop the selection made by Tab, so select it again: typing then replaces the amount
  listen(disposer, input, "focus", () => { const v = form.get(); input.value = v == null ? "" : plain.format(v); input.select(); });
  listen(disposer, input, "input", (event) => form.commit(parseAmount(input.value, props.locale), event));
  listen(disposer, input, "blur", () => { const v = form.get(); input.value = v == null ? "" : money.format(v); form.showError(form.currentError()); });
  return form.element;
}
