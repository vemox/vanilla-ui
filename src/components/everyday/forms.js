import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { resetForm, validateForm } from "../../core/form.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { Combobox } from "../inputs/combobox.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import { Input } from "../inputs/text-field.js";
import { Switch } from "../selection/boolean-control.js";
import { nodes } from "./shared.js";

/* ------------------------------------------------------------------ Form */

/** The value-holding components directly inside `root` (not the ones nested in another such component). */
function fieldsOf(root) {
  const all = [...root.querySelectorAll("[data-vui]")].filter((el) => typeof el.getValue === "function");
  return all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
}
const nameOf = (el) => el.dataset.name || el.control?.name || el.querySelector?.("[name]")?.getAttribute("name") || "";

/**
 * A form for kit fields: on submit it validates every field, focuses the first invalid one and says how many need attention (a polite
 * status), or calls `onSubmit(values)` with `{ name: value }` from each field's `name`. While a returned promise runs, the form is
 * aria-busy and its submit buttons are disabled; a rejection shows its message. It knows whether anything changed since it was created
 * or last saved (`isDirty`).
 * @param {{ children?: any, label?: string, onSubmit?: (values: Record<string, any>) => any, onInvalid?: (fields: HTMLElement[]) => void,
 *   submitLabel?: string, resetLabel?: string, actions?: boolean, className?: string }} [options]
 */
export function Form(options = {}) {
  const props = withDefaults({ actions: true }, options);
  const disposer = new Disposer();
  const body = h("div", { class: "vui-form__body" });
  const status = h("p", { class: "vui-form__status", role: "status" });
  const foot = h("div", { class: "vui-form__actions" });
  const form = h("form", { class: ["vui-form", props.className].filter(Boolean).join(" "), novalidate: true }, body, foot, status);
  let saved = "";
  let busy = false;
  let submitButton = null;
  let resetButton = null;
  const values = () => Object.fromEntries(fieldsOf(body).map((el, i) => [nameOf(el) || `field${i + 1}`, el.getValue()]));
  const snapshot = () => JSON.stringify(values());
  function render() {
    if (props.label) form.setAttribute("aria-label", props.label); else form.removeAttribute("aria-label");
    body.replaceChildren(...nodes(props.children));
    submitButton?.destroy?.();
    resetButton?.destroy?.();
    submitButton = props.actions ? Button({ label: props.submitLabel ?? msg("Save"), type: "submit" }) : null;
    resetButton = props.actions && props.resetLabel ? Button({ label: props.resetLabel, type: "reset", variant: "ghost" }) : null;
    foot.replaceChildren(...[resetButton, submitButton].filter(Boolean));
    foot.hidden = !props.actions;
    saved = snapshot();
  }
  function setBusy(next) {
    busy = next;
    form.setAttribute("aria-busy", String(busy));
    for (const b of form.querySelectorAll("button[type=submit]")) b.disabled = busy;
    submitButton?.setLoading?.(busy);
  }
  async function submit() {
    if (busy) return false;
    status.textContent = "";
    delete status.dataset.tone;
    const { invalid } = validateForm(body);
    if (invalid.length) {
      status.dataset.tone = "error";
      status.textContent = invalid.length === 1 ? msg("1 field needs your attention.") : msg("{count} fields need your attention.", { count: invalid.length });
      invalid[0].focus?.();
      props.onInvalid?.(invalid);
      return false;
    }
    setBusy(true);
    try {
      await props.onSubmit?.(values());
      saved = snapshot();
      status.dataset.tone = "success";
      status.textContent = msg("Saved.");
      return true;
    } catch (error) {
      status.dataset.tone = "error";
      status.textContent = String(error?.message ?? error ?? msg("Could not save."));
      return false;
    } finally {
      setBusy(false);
    }
  }
  listen(disposer, form, "submit", (event) => { event.preventDefault(); submit(); });
  listen(disposer, form, "reset", (event) => { event.preventDefault(); resetForm(body); status.textContent = ""; });
  disposer.add(() => { submitButton?.destroy?.(); resetButton?.destroy?.(); });
  render();
  return defineComponent(form, "form", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    getValues: values,
    submit,
    isDirty: () => snapshot() !== saved,
    /** Forget the changes made so far (after you saved them some other way). */
    markSaved() { saved = snapshot(); },
    reset() { resetForm(body); status.textContent = ""; },
  });
}

/* ------------------------------------------------------------------ SwitchGroup */

/**
 * A titled set of on/off settings (notifications, privacy): a fieldset whose legend names the group, one switch per setting with an
 * optional description. The value is the list of `value`s that are on. `min` requires at least that many on.
 * @param {{ label: string, items: { value: string, label: string, description?: string, disabled?: boolean }[], value?: string[], defaultValue?: string[],
 *   description?: string, min?: number, minMessage?: string, disabled?: boolean, name?: string, onChange?: (value: string[], event?: Event) => void, className?: string }} options
 */
export function SwitchGroup(options) {
  const props = withDefaults({ items: [] }, options);
  warnUnless(props.label, "SwitchGroup needs a `label` (the legend)");
  const disposer = new Disposer();
  const id = uid("switches");
  const legend = h("legend", { class: "vui-switch-group__legend" });
  const desc = h("p", { id: `${id}-desc`, class: "vui-field__desc" });
  const err = h("p", { id: `${id}-err`, class: "vui-field__error", "aria-live": "polite" });
  const list = h("div", { class: "vui-switch-group__list" });
  const root = h("fieldset", { id, class: ["vui-switch-group", props.className].filter(Boolean).join(" "), "aria-describedby": `${id}-desc ${id}-err` }, legend, desc, list, err);
  let switches = [];
  const messages = { setError(m) { err.textContent = m ?? ""; root.toggleAttribute("data-invalid", Boolean(m)); }, hasError: () => Boolean(err.textContent) };
  const form = formControl({
    props, name: "switch-group", root, control: list, disposer, messages, fallback: [],
    coerce: (v) => (Array.isArray(v) ? v.map(String) : []),
    render: (value) => { for (const s of switches) s.setValue(value.includes(s.dataset.value)); },
    check: (value) => (props.min && value.length < props.min ? (props.minMessage ?? msg("Turn on at least {count}.", { count: props.min })) : null),
    api: {
      update(patch) { assignOptions(props, patch); build(); },
      focus: (o) => switches.find((s) => !s.control?.disabled)?.focus?.(o),
    },
  });
  function build() {
    for (const s of switches) s.destroy();
    legend.textContent = props.label ?? "";
    desc.textContent = props.description ?? "";
    desc.hidden = !props.description;
    root.disabled = Boolean(props.disabled);
    const current = form?.get?.() ?? [];
    switches = props.items.map((item) => {
      const s = Switch({ label: item.label, description: item.description, disabled: item.disabled, defaultChecked: current.includes(item.value), name: props.name, value: item.value,
        onChange: (on, event) => { const now = form.get(); form.commit(on ? [...new Set([...now, item.value])] : now.filter((v) => v !== item.value), event); } });
      s.dataset.value = item.value;
      return s;
    });
    list.replaceChildren(...switches);
  }
  build();
  for (const s of switches) s.setValue(form.get().includes(s.dataset.value));
  disposer.add(() => { for (const s of switches) s.destroy(); });
  return form.element;
}

/* ------------------------------------------------------------------ CheckboxCard */

/**
 * A choice presented as a card (a plan add-on, a feature to enable): the whole card is the checkbox's label, so a click anywhere toggles
 * it, and the native checkbox keeps keyboard, form and screen-reader behaviour. Selected cards get a hairline accent border.
 * @param {{ label: string, description?: string, icon?: string, meta?: any, checked?: boolean, defaultChecked?: boolean, value?: string, name?: string,
 *   disabled?: boolean, required?: boolean, onChange?: (checked: boolean, event?: Event) => void, className?: string }} options
 */
export function CheckboxCard(options) {
  const props = withDefaults({ value: "on" }, options);
  const disposer = new Disposer();
  const id = uid("checkcard");
  const input = h("input", { id, type: "checkbox", class: "vui-checkbox vui-check-card__input" });
  const title = h("span", { id: `${id}-label`, class: "vui-check-card__title" });
  const desc = h("span", { id: `${id}-desc`, class: "vui-check-card__desc" });
  const icon = h("span", { class: "vui-check-card__icon", "aria-hidden": "true" });
  const meta = h("span", { class: "vui-check-card__meta" });
  const err = h("span", { id: `${id}-err`, class: "vui-field__error", "aria-live": "polite" });
  const label = h("label", { for: id, class: "vui-check-card__label" }, icon, h("span", { class: "vui-check-card__text" }, title, desc), meta, input);
  const root = h("div", { class: ["vui-check-card", props.className].filter(Boolean).join(" ") }, label, err);
  input.setAttribute("aria-describedby", `${id}-desc ${id}-err`);
  const messages = { setError(m) { err.textContent = m ?? ""; input.setAttribute("aria-invalid", String(Boolean(m))); }, hasError: () => Boolean(err.textContent) };
  const paintStatic = () => {
    title.textContent = props.label ?? "";
    desc.textContent = props.description ?? "";
    desc.hidden = !props.description;
    icon.replaceChildren(...(props.icon ? [AppIcon({ name: props.icon })] : []));
    icon.hidden = !props.icon;
    meta.replaceChildren(...nodes(props.meta));
    input.name = props.name ?? "";
    input.value = props.value;
    input.disabled = Boolean(props.disabled);
    root.dataset.disabled = String(Boolean(props.disabled));
  };
  const form = formControl({
    props: { ...props, value: props.checked, defaultValue: props.defaultChecked, requiredMessage: props.requiredMessage ?? msg("Select this to continue.") },
    name: "checkbox-card", root, control: input, disposer, messages, fallback: false, coerce: (v) => Boolean(v),
    render: (checked) => { input.checked = checked; root.dataset.checked = String(checked); },
    api: { update(patch) { assignOptions(props, patch); paintStatic(); } },
  });
  // required for a checkbox means "must be checked"
  if (props.required) input.required = true;
  listen(disposer, input, "change", (event) => form.commit(input.checked, event));
  paintStatic();
  return form.element;
}

/* ------------------------------------------------------------------ ToggleGroup */

/**
 * Buttons that each stay pressed or not (text alignment, view filters): one Tab stop, arrow keys move between them, Space or Enter
 * presses. `type: "single"` keeps at most one pressed (pressing it again releases it unless `required`); "multiple" lets any number be
 * pressed. A named group of aria-pressed buttons, so it also works where radio semantics would be wrong (several may be on).
 * @param {{ label: string, items: { value: string, label: string, icon?: string, disabled?: boolean }[], type?: "single"|"multiple", value?: any, defaultValue?: any,
 *   required?: boolean, iconOnly?: boolean, size?: "sm"|"md", disabled?: boolean, onChange?: (value: any, event?: Event) => void, className?: string }} options
 */
export function ToggleGroup(options) {
  const props = withDefaults({ type: "single", items: [], size: "md" }, options);
  warnUnless(props.label, "ToggleGroup needs a `label`");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-toggle-group", props.className].filter(Boolean).join(" "), role: "group" });
  const multiple = () => props.type === "multiple";
  let buttons = [];
  let focusIndex = 0;
  const messages = { setError() {}, hasError: () => false };
  const form = formControl({
    props, name: "toggle-group", root, control: root, disposer, messages, fallback: props.type === "multiple" ? [] : null,
    coerce: (v) => (props.type === "multiple" ? (Array.isArray(v) ? v.map(String) : []) : v == null || v === "" ? null : String(v)),
    render: (value) => {
      for (const b of buttons) b.setAttribute("aria-pressed", String(multiple() ? value.includes(b.dataset.value) : value === b.dataset.value));
    },
    api: {
      update(patch) { assignOptions(props, patch); build(); },
      focus: (o) => buttons[focusIndex]?.focus(o),
    },
  });
  function rove() {
    const usable = buttons.filter((b) => !b.disabled);
    if (!usable.includes(buttons[focusIndex])) focusIndex = buttons.indexOf(usable[0]);
    buttons.forEach((b, i) => { b.tabIndex = i === focusIndex ? 0 : -1; });
  }
  function press(button, event) {
    const v = button.dataset.value;
    const now = form.get();
    if (multiple()) form.commit(now.includes(v) ? now.filter((x) => x !== v) : [...now, v], event);
    else if (now === v) { if (!props.required) form.commit(null, event); } else form.commit(v, event);
  }
  function build() {
    root.setAttribute("aria-label", props.label ?? "");
    root.dataset.size = props.size;
    buttons = props.items.map((item) => {
      const b = h("button", { type: "button", class: "vui-toggle-group__item", "data-value": item.value, "aria-pressed": "false", "aria-label": props.iconOnly ? item.label : undefined, title: props.iconOnly ? item.label : undefined },
        ...(item.icon ? [AppIcon({ name: item.icon })] : []), ...(props.iconOnly ? [] : [h("span", {}, item.label)]));
      b.disabled = Boolean(item.disabled || props.disabled);
      return b;
    });
    root.replaceChildren(...buttons);
    rove();
    form?.element && form.element.setValue?.(form.get());
  }
  listen(disposer, root, "click", (event) => {
    const button = /** @type {HTMLElement} */ (event.target).closest?.("button[data-value]");
    if (!button || button.disabled) return;
    focusIndex = buttons.indexOf(button);
    rove();
    press(button, event);
  });
  listen(disposer, root, "keydown", (event) => {
    const at = buttons.indexOf(/** @type {any} */ (document.activeElement));
    if (at < 0) return;
    const rtl = getComputedStyle(root).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[event.key];
    let next = at;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    else if (step) { do next = (next + step + buttons.length) % buttons.length; while (buttons[next].disabled && next !== at); }
    else return;
    event.preventDefault();
    focusIndex = next;
    rove();
    buttons[next].focus();
  });
  build();
  form.element.setValue(form.get());
  return form.element;
}

/* ------------------------------------------------------------------ text inputs with a format */

/** A single text input with the form contract: format on input, validate, and expose extra API. */
function formattedInput(props, { name, format = (v) => v, check, inputAttrs = {}, api = {}, prefix, onInput }) {
  const disposer = new Disposer();
  const id = props.id ?? uid(name);
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const input = h("input", { id, type: "text", class: "vui-input__control", name: props.name, placeholder: props.placeholder, autocomplete: props.autocomplete ?? "off",
    spellcheck: "false", autocapitalize: "off", "aria-label": props.ariaLabel, ...inputAttrs });
  input.disabled = Boolean(props.disabled);
  input.readOnly = Boolean(props.readOnly);
  const lead = prefix ? h("span", { class: "vui-input__prefix vui-formatted__prefix", "aria-hidden": "true" }, prefix) : null;
  const shell = h("div", { class: "vui-input", "data-size": props.size ?? "md" }, ...(lead ? [lead] : []), input);
  field.bind(input);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl);
  const form = formControl({
    props, name, root: field.root, control: input, disposer, messages: field, fallback: "", coerce: (v) => format(String(v ?? "")),
    render: (value) => { if (input.value !== value) input.value = value; },
    check, api,
  });
  listen(disposer, input, "input", (event) => {
    const atEnd = (input.selectionStart ?? input.value.length) >= input.value.length;
    const next = format(input.value);
    if (next !== input.value) { input.value = next; if (atEnd) input.setSelectionRange(next.length, next.length); }
    form.commit(input.value, event);
    onInput?.(input.value, event);
  });
  listen(disposer, input, "blur", () => { if (props.validateOn !== "submit" && input.value) form.showError(form.currentError()); });
  shell.addEventListener("click", (event) => { if (event.target === shell) input.focus(); });
  return { form, field, input, shell, disposer };
}

/* ------------------------------------------------------------------ IBANInput */

const IBAN_LENGTHS = { AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24,
  FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LI: 21, LT: 20, LU: 20,
  LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SE: 24, SI: 19, SK: 24, SM: 27,
  TN: 24, TR: 26, UA: 29, VG: 24, XK: 20 };

/** Check an IBAN: known country, its length and the mod-97 checksum. @returns {{ valid: boolean, country: string|null, reason?: "country"|"length"|"checksum" }} */
export function checkIban(value) {
  const iban = String(value ?? "").replace(/\s+/g, "").toUpperCase();
  const country = iban.slice(0, 2);
  if (!IBAN_LENGTHS[country]) return { valid: false, country: null, reason: "country" };
  if (iban.length !== IBAN_LENGTHS[country] || !/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return { valid: false, country, reason: "length" };
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const digits = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1 ? { valid: true, country } : { valid: false, country, reason: "checksum" };
}
const regionName = (code, locale) => { try { return new Intl.DisplayNames(locale ? [locale] : undefined, { type: "region" }).of(code) ?? code; } catch { return code; } };

/**
 * An IBAN field: letters upper-cased and grouped in fours while typing ("DE89 3704 0044 0532 0130 00"), checked on leaving the field
 * for a known country, that country's length and the mod-97 checksum. The value is the grouped form; `getElectronic()` returns it without
 * spaces. The description names the country once it is recognised.
 * @param {import("../../types.js").FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, countries?: string[], locale?: string,
 *   onChange?: (value: string, event?: Event) => void }} [options]
 */
export function IBANInput(options = {}) {
  const props = withDefaults({ label: msg("IBAN"), placeholder: "DE89 3704 0044 0532 0130 00" }, options);
  const group = (v) => v.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 34).replace(/(.{4})(?=.)/g, "$1 ");
  const describe = (value) => {
    const { country } = checkIban(value);
    const known = country ?? (IBAN_LENGTHS[value.replace(/\s/g, "").slice(0, 2).toUpperCase()] ? value.slice(0, 2).toUpperCase() : null);
    parts.field.setDescription?.(known ? msg("Bank account in {country}", { country: regionName(known, props.locale) }) : props.description ?? "");
  };
  const parts = formattedInput(props, {
    name: "iban-input", format: group, inputAttrs: { inputmode: "text", autocomplete: props.autocomplete ?? "off", maxlength: "42" },
    check: (value) => {
      if (!value) return null;
      const result = checkIban(value);
      if (props.countries && result.country && !props.countries.includes(result.country)) return msg("IBANs from {country} are not accepted here.", { country: regionName(result.country, props.locale) });
      return result.valid ? null : result.reason === "country" ? msg("Start with the two-letter country code.") : result.reason === "length" ? msg("This IBAN is too short or too long.") : msg("This IBAN has a typo: the check digits do not match.");
    },
    api: {
      getElectronic: () => parts.input.value.replace(/\s/g, ""),
      update(patch) { assignOptions(props, patch); describe(parts.input.value); },
    },
    onInput: (value) => describe(value),
  });
  describe(parts.input.value);
  return parts.form.element;
}

/* ------------------------------------------------------------------ PostalCodeInput */

const POSTAL = {
  US: [/^\d{5}(-\d{4})?$/, "12345"], CA: [/^[A-Z]\d[A-Z] \d[A-Z]\d$/, "A1A 1A1"], GB: [/^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/, "SW1A 1AA"], IE: [/^[A-Z]\d[\dW] [\dA-Z]{4}$/, "D02 X285"],
  DE: [/^\d{5}$/, "10115"], FR: [/^\d{5}$/, "75001"], IT: [/^\d{5}$/, "00184"], ES: [/^\d{5}$/, "28013"], AT: [/^\d{4}$/, "1010"], CH: [/^\d{4}$/, "8001"], BE: [/^\d{4}$/, "1000"],
  NL: [/^\d{4} [A-Z]{2}$/, "1012 AB"], DK: [/^\d{4}$/, "1050"], NO: [/^\d{4}$/, "0150"], SE: [/^\d{3} \d{2}$/, "111 22"], FI: [/^\d{5}$/, "00100"], PL: [/^\d{2}-\d{3}$/, "00-001"],
  PT: [/^\d{4}-\d{3}$/, "1000-001"], CZ: [/^\d{3} \d{2}$/, "110 00"], JP: [/^\d{3}-\d{4}$/, "100-0001"], AU: [/^\d{4}$/, "2000"], NZ: [/^\d{4}$/, "6011"], IN: [/^\d{6}$/, "110001"],
  BR: [/^\d{5}-\d{3}$/, "01310-100"], MX: [/^\d{5}$/, "06000"],
};
/** Countries PostalCodeInput knows the format of (others accept any 2-10 letters, digits, spaces and dashes). */
export const POSTAL_COUNTRIES = Object.keys(POSTAL);

/** Normalise a postal code for `country`: upper case, and the space or dash where the country puts one. */
export function formatPostalCode(value, country) {
  const raw = String(value ?? "").toUpperCase().replace(/[^A-Z0-9 -]/g, "");
  const compact = raw.replace(/[\s-]/g, "");
  switch (country) {
    case "GB": return compact.length > 4 ? `${compact.slice(0, -3)} ${compact.slice(-3)}`.slice(0, 8) : compact;
    case "CA": case "IE": return compact.length > 3 ? `${compact.slice(0, 3)} ${compact.slice(3, 6)}` : compact;
    case "NL": return compact.length > 4 ? `${compact.slice(0, 4)} ${compact.slice(4, 6)}` : compact;
    case "SE": case "CZ": return compact.length > 3 ? `${compact.slice(0, 3)} ${compact.slice(3, 5)}` : compact;
    case "PL": return compact.length > 2 ? `${compact.slice(0, 2)}-${compact.slice(2, 5)}` : compact;
    case "PT": return compact.length > 4 ? `${compact.slice(0, 4)}-${compact.slice(4, 7)}` : compact;
    case "JP": return compact.length > 3 ? `${compact.slice(0, 3)}-${compact.slice(3, 7)}` : compact;
    case "BR": return compact.length > 5 ? `${compact.slice(0, 5)}-${compact.slice(5, 8)}` : compact;
    case "US": return compact.length > 5 ? `${compact.slice(0, 5)}-${compact.slice(5, 9)}` : compact;
    default: return POSTAL[country] ? compact.slice(0, 6) : raw.slice(0, 10);
  }
}

/**
 * A postal code field that knows the format of `country` (25 countries: US ZIP and ZIP+4, UK, Canada, the Netherlands, Poland, Japan…):
 * it upper-cases and inserts the space or dash while typing, shows the country's example as placeholder, and checks the format on leaving
 * the field. Change `country` with update() (the value is re-formatted). Uses autocomplete="postal-code".
 * @param {import("../../types.js").FieldOptions & { country?: string, value?: string, defaultValue?: string, placeholder?: string, onChange?: (value: string, event?: Event) => void }} [options]
 */
export function PostalCodeInput(options = {}) {
  const props = withDefaults({ label: msg("Postal code"), country: "US" }, options);
  const parts = formattedInput(props, {
    name: "postal-code-input", format: (v) => formatPostalCode(v, props.country),
    inputAttrs: { autocomplete: props.autocomplete ?? "postal-code", placeholder: props.placeholder ?? POSTAL[props.country]?.[1] ?? "", inputmode: /^(US|DE|FR|IT|ES|AT|CH|BE|DK|NO|FI|AU|NZ|IN|MX|JP|BR|PL|PT|SE|CZ)$/.test(props.country) ? "numeric" : "text" },
    check: (value) => {
      if (!value) return null;
      const rule = POSTAL[props.country];
      if (rule) return rule[0].test(value) ? null : msg("Use the format {example}.", { example: rule[1] });
      return /^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(value) ? null : msg("Check the postal code.");
    },
    api: {
      update(patch) {
        assignOptions(props, patch);
        parts.input.placeholder = props.placeholder ?? POSTAL[props.country]?.[1] ?? "";
        parts.form.element.setValue(parts.input.value);
      },
      getCountry: () => props.country,
    },
  });
  return parts.form.element;
}

/* ------------------------------------------------------------------ SlugInput */

/** "Café Crème — Menu 2026!" -> "cafe-creme-menu-2026": letters without accents, digits, single hyphens. */
export function slugify(text, { maxLength = 80, separator = "-" } = {}) {
  return String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/æ/gi, "ae").replace(/ø/gi, "o").replace(/œ/gi, "oe")
    .toLowerCase().replace(/[^a-z0-9]+/g, separator).replace(new RegExp(`^${separator}+|${separator}+$`, "g"), "").slice(0, maxLength).replace(new RegExp(`${separator}+$`), "");
}

/**
 * The URL part of a page or project ("cafe-creme-menu"). While `source` (a field you pass, such as the title input) changes, the slug
 * follows it; once the person edits the slug themselves it stops following, until "Follow the title" (the link button) is pressed. What
 * is typed is cleaned as it goes (lower case, no accents, single hyphens). `prefix` shows where it will live ("acme.com/blog/").
 * @param {import("../../types.js").FieldOptions & { source?: HTMLElement, prefix?: string, value?: string, defaultValue?: string, maxLength?: number,
 *   followLabel?: string, onChange?: (value: string, event?: Event) => void }} [options]
 */
export function SlugInput(options = {}) {
  const props = withDefaults({ label: msg("URL"), maxLength: 80 }, options);
  let following = !props.value && !props.defaultValue;
  const relink = h("button", { type: "button", class: "vui-slug__follow", hidden: true }, AppIcon({ name: "link", size: 14 }), h("span", {}, ""));
  const clean = (v) => {
    const typed = String(v ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+/, "");
    return typed.slice(0, props.maxLength);
  };
  const parts = formattedInput(props, {
    name: "slug-input", format: clean, prefix: props.prefix, inputAttrs: { autocomplete: "off", inputmode: "url", maxlength: String(props.maxLength) },
    check: (value) => (value && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) ? msg("Use letters, digits and single hyphens, not at the ends.") : null),
    api: {
      isFollowing: () => following,
      follow() { following = true; sync(); paint(); },
      update(patch) { assignOptions(props, patch); watch(); paint(); },
    },
    onInput: () => { if (following) { following = false; paint(); } },
  });
  const paint = () => { relink.hidden = following || !props.source; relink.lastChild.textContent = props.followLabel ?? msg("Follow the title"); };
  const sourceValue = () => (typeof props.source?.getValue === "function" ? props.source.getValue() : props.source?.value ?? props.source?.querySelector?.("input, textarea")?.value ?? "");
  function sync(event) {
    if (!following || !props.source) return;
    const next = slugify(sourceValue(), { maxLength: props.maxLength });
    parts.input.value = next;
    parts.form.commit(next, event);
  }
  let unwatch = null;
  function watch() {
    unwatch?.();
    if (!props.source) return;
    const handler = (event) => sync(event);
    props.source.addEventListener("input", handler);
    unwatch = () => props.source?.removeEventListener("input", handler);
  }
  listen(parts.disposer, relink, "click", () => { following = true; sync(); paint(); parts.input.focus(); });
  parts.disposer.add(() => unwatch?.());
  parts.field.root.append(relink);
  watch();
  paint();
  sync();
  if (props.error) parts.form.showError(props.error); // following the title at once is not an answer to the error the app passed
  return parts.form.element;
}

/* ------------------------------------------------------------------ UsernameInput */

/**
 * A username field that checks availability while typing: after a pause, `check(name)` (your server call; true, false, or a message
 * for "taken") runs and the result is announced politely ("Checking…", "ada is available", "ada is taken"). Only the latest check
 * counts; an older answer arriving late is ignored. Characters are limited to `pattern` (letters, digits, _ . - by default) and lengths
 * to minLength–maxLength. validate() fails while a name is taken or still being checked.
 * @param {import("../../types.js").FieldOptions & { check?: (name: string) => boolean|string|Promise<boolean|string>, minLength?: number, maxLength?: number,
 *   pattern?: RegExp, delay?: number, value?: string, defaultValue?: string, onChange?: (value: string, event?: Event) => void }} [options]
 */
export function UsernameInput(options = {}) {
  const props = withDefaults({ label: msg("Username"), minLength: 3, maxLength: 30, pattern: /^[a-z0-9._-]+$/i, delay: 350 }, options);
  const status = h("p", { class: "vui-username__status", role: "status" });
  let state = "idle";
  let taken = "";
  let timer = 0;
  let ticket = 0;
  const local = (value) => {
    if (!value) return null;
    if (value.length < props.minLength) return msg("Use at least {count} characters.", { count: props.minLength });
    if (value.length > props.maxLength) return msg("Use at most {count} characters.", { count: props.maxLength });
    return props.pattern.test(value) ? null : msg("Use letters, digits, dots, hyphens and underscores.");
  };
  const say = (next, text) => { state = next; status.dataset.state = next; status.textContent = text; };
  const parts = formattedInput(props, {
    name: "username-input", format: (v) => v.replace(/\s+/g, ""), inputAttrs: { autocomplete: props.autocomplete ?? "username", maxlength: String(props.maxLength + 5) },
    check: (value) => local(value) ?? (state === "checking" ? msg("Still checking this name.") : state === "taken" ? taken : null),
    api: {
      getStatus: () => state,
      update(patch) { assignOptions(props, patch); },
      recheck: () => run(parts.input.value),
    },
    onInput: (value) => run(value),
  });
  async function run(value) {
    clearTimeout(timer);
    const mine = ++ticket;
    if (!value || local(value) || !props.check) { say(value && !local(value) && !props.check ? "idle" : "idle", ""); return; }
    say("checking", msg("Checking…"));
    await new Promise((resolve) => { timer = setTimeout(resolve, props.delay); });
    if (mine !== ticket) return;
    try {
      const answer = await props.check(value);
      if (mine !== ticket) return;
      if (answer === true) say("available", msg("{name} is available", { name: value }));
      else { taken = typeof answer === "string" ? answer : msg("{name} is taken", { name: value }); say("taken", taken); }
    } catch {
      if (mine === ticket) say("error", msg("Could not check this name. You can still try to save it."));
    }
    if (parts.field.hasError?.()) parts.form.showError(parts.form.currentError());
  }
  parts.disposer.add(() => { clearTimeout(timer); ticket++; });
  parts.field.root.append(status);
  return parts.form.element;
}

/* ------------------------------------------------------------------ ConfirmField */

/**
 * Type-to-confirm for something that cannot be undone: the destructive button stays disabled until the exact `phrase` is typed
 * (case-sensitive unless `ignoreCase`), then runs `onConfirm` (busy while a returned promise runs). Paste is allowed: what matters is
 * that the person read the phrase, which is shown in the label.
 * @param {{ phrase: string, label?: string, actionLabel?: string, description?: string, ignoreCase?: boolean, onConfirm?: () => any, disabled?: boolean, className?: string }} options
 */
export function ConfirmField(options) {
  const props = withDefaults({ actionLabel: msg("Delete") }, options);
  warnUnless(props.phrase, "ConfirmField needs a `phrase`");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-confirm-field", props.className].filter(Boolean).join(" ") });
  let input = null;
  let button = null;
  let busy = false;
  const matches = () => {
    const typed = input?.getValue?.() ?? "";
    return props.ignoreCase ? typed.trim().toLowerCase() === String(props.phrase).toLowerCase() : typed.trim() === props.phrase;
  };
  const paint = () => { if (button) button.disabled = busy || props.disabled || !matches(); };
  async function confirm() {
    if (!matches() || busy) return false;
    busy = true;
    button.setLoading?.(true);
    paint();
    try { await props.onConfirm?.(); return true; } finally { busy = false; button.setLoading?.(false); paint(); }
  }
  function render() {
    input?.destroy?.();
    button?.destroy?.();
    const label = props.label ?? msg("Type {phrase} to confirm", { phrase: props.phrase });
    input = Input({ label, description: props.description, autocomplete: "off", onInput: paint, disabled: props.disabled });
    input.control.spellcheck = false;
    button = Button({ label: props.actionLabel, variant: "destructive", onClick: () => confirm() });
    root.replaceChildren(input, button);
    paint();
  }
  disposer.add(() => { input?.destroy?.(); button?.destroy?.(); });
  render();
  return defineComponent(root, "confirm-field", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    getValue: () => input.getValue(),
    isConfirmed: matches,
    confirm,
    reset() { input.setValue(""); paint(); },
  });
}

/* ------------------------------------------------------------------ CountrySelect */

const REGIONS = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ "
  + "DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP "
  + "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ "
  + "OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ "
  + "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW").split(" ");
/** ISO 3166-1 alpha-2 codes CountrySelect lists. */
export const COUNTRY_CODES = Object.freeze([...REGIONS]);

/**
 * Choose a country: a searchable list of every ISO 3166 country, named in the reader's language (Intl.DisplayNames, `locale`). No flags:
 * they are not a language, and some systems draw them as letter pairs. Typing matches the name. `priority` codes are listed first. The value is the code ("DE").
 * @param {{ label?: string, value?: string, defaultValue?: string, countries?: string[], priority?: string[], locale?: string, required?: boolean, disabled?: boolean,
 *   placeholder?: string, name?: string, onChange?: (code: string) => void, className?: string }} [options]
 */
export function CountrySelect(options = {}) {
  const props = withDefaults({ label: msg("Country"), priority: [] }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-country-select", props.className].filter(Boolean).join(" ") });
  let combo = null;
  const options_ = () => {
    const codes = (props.countries ?? REGIONS).map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));
    const named = codes.map((code) => ({ value: code, name: regionName(code, props.locale) }));
    const collator = new Intl.Collator(props.locale);
    named.sort((a, b) => collator.compare(a.name, b.name));
    const first = props.priority.map((c) => named.find((n) => n.value === c)).filter(Boolean);
    const rest = named.filter((n) => !props.priority.includes(n.value));
    return [...first, ...rest].map((n) => ({ value: n.value, label: n.name }));
  };
  function render() {
    const current = combo?.getValue?.() ?? props.value ?? props.defaultValue ?? "";
    combo?.destroy?.();
    combo = Combobox({ label: props.label, name: props.name, options: options_(), defaultValue: current || undefined, required: props.required, disabled: props.disabled,
      placeholder: props.placeholder ?? msg("Search countries"), onChange: (code) => props.onChange?.(code) });
    combo.dataset.name = props.name ?? "";
    root.replaceChildren(combo);
  }
  disposer.add(() => combo?.destroy?.());
  render();
  return defineComponent(root, "country-select", disposer, {
    getValue: () => combo.getValue() ?? "",
    setValue: (code) => combo.setValue(code),
    validate: () => combo.validate(),
    focus: (o) => combo.focus?.(o),
    reset: () => combo.reset?.(),
    update(patch) { assignOptions(props, patch); render(); },
    nameOf: (code) => regionName(code, props.locale),
  });
}

/* ------------------------------------------------------------------ AddressFields */

/** Countries that write the postal code before the city, and those that need a region (state, province). */
const POSTAL_FIRST = new Set(["DE", "AT", "CH", "FR", "IT", "ES", "NL", "BE", "DK", "NO", "SE", "FI", "PL", "PT", "CZ", "MX", "BR"]);
const regionLabels = () => ({ US: msg("State"), CA: msg("Province"), AU: msg("State"), IN: msg("State"), BR: msg("State"), MX: msg("State"), JP: msg("Prefecture"), IT: msg("Province"),
  ES: msg("Province"), IE: msg("County") });

/**
 * A postal address as a group of fields that follows the country: the postal code comes before the city where people write it that
 * way (Germany, France…), a region field (State, Province, Prefecture) appears only where addresses use one, and the postal code checks
 * that country's format. Every field has its autocomplete token, so browsers can fill it. The value is
 * `{ line1, line2, city, region, postalCode, country }`.
 * @param {{ legend?: string, value?: object, defaultValue?: object, country?: string, countries?: string[], required?: boolean, disabled?: boolean,
 *   locale?: string, onChange?: (value: object) => void, className?: string }} [options]
 */
export function AddressFields(options = {}) {
  const props = withDefaults({ legend: msg("Address") }, options);
  const disposer = new Disposer();
  const legend = h("legend", { class: "vui-address__legend" });
  const grid = h("div", { class: "vui-address__grid" });
  const root = h("fieldset", { class: ["vui-address", props.className].filter(Boolean).join(" ") }, legend, grid);
  let value = { line1: "", line2: "", city: "", region: "", postalCode: "", country: props.country ?? "US", ...(props.defaultValue ?? {}), ...(props.value ?? {}) };
  let parts = {};
  const emit = () => props.onChange?.({ ...value });
  const set = (key) => (v) => { value = { ...value, [key]: v }; emit(); };
  function build() {
    for (const p of Object.values(parts)) p.destroy?.();
    legend.textContent = props.legend ?? "";
    root.disabled = Boolean(props.disabled);
    const req = Boolean(props.required);
    const country = CountrySelect({ label: msg("Country"), defaultValue: value.country, countries: props.countries, locale: props.locale, required: req,
      onChange: (code) => { value = { ...value, country: code || value.country }; build(); emit(); parts.country?.focus?.(); } });
    const line1 = Input({ label: msg("Street and number"), autocomplete: "address-line1", defaultValue: value.line1, required: req, onInput: set("line1") });
    const line2 = Input({ label: msg("Apartment, suite (optional)"), autocomplete: "address-line2", defaultValue: value.line2, onInput: set("line2") });
    const city = Input({ label: msg("City"), autocomplete: "address-level2", defaultValue: value.city, required: req, onInput: set("city") });
    const postal = PostalCodeInput({ country: value.country, defaultValue: value.postalCode, required: req, onChange: set("postalCode") });
    const regionLabel = regionLabels()[value.country];
    const region = regionLabel ? Input({ label: regionLabel, autocomplete: "address-level1", defaultValue: value.region, required: req && value.country === "US", onInput: set("region") }) : null;
    if (!regionLabel) value = { ...value, region: "" };
    parts = { country, line1, line2, city, postal, ...(region ? { region } : {}) };
    for (const [key, el] of Object.entries(parts)) el.dataset.part = key;
    const place = POSTAL_FIRST.has(value.country) ? [postal, city] : [city, ...(region ? [region] : []), postal];
    grid.replaceChildren(country, line1, line2, ...place, ...(POSTAL_FIRST.has(value.country) && region ? [region] : []));
  }
  disposer.add(() => { for (const p of Object.values(parts)) p.destroy?.(); });
  build();
  return defineComponent(root, "address-fields", disposer, {
    getValue: () => ({ ...value }),
    setValue(next) { value = { ...value, ...next }; build(); },
    validate() { return Object.values(parts).map((p) => p.validate?.() ?? true).every(Boolean); },
    focus: (o) => parts.line1?.focus?.(o),
    update(patch) { assignOptions(props, patch); if (patch.value) value = { ...value, ...patch.value }; build(); },
    /** The order of the parts as laid out now (country, line1, line2, then city/postal/region in the country's order). */
    order: () => [...grid.children].map((el) => el.dataset.part),
  });
}
