import { AppIcon } from "../../core/icons.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { keepNativeMenuOff, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { onOutsidePress } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { fieldFor, named } from "../extras/inputs-shared.js";
import { formControl } from "../inputs/form-control.js";

/**
 * ISO 3166 code, English name, calling code. A static table: nothing is fetched. Where several countries share a code
 * (+1, +7) the first listed is the default for pasted numbers. `keepZero`: the national number keeps its leading 0 in
 * international form (Italy); elsewhere a leading trunk 0 is dropped ("0151 ..." in Germany is "+49 151 ...").
 * @type {{ code: string, name: string, dial: string, keepZero?: boolean }[]}
 */
export const PHONE_COUNTRIES = [
  ["US", "United States", "1"], ["CA", "Canada", "1"], ["GB", "United Kingdom", "44"], ["DE", "Germany", "49"], ["FR", "France", "33"], ["ES", "Spain", "34"],
  ["IT", "Italy", "39", true], ["NL", "Netherlands", "31"], ["BE", "Belgium", "32"], ["CH", "Switzerland", "41"], ["AT", "Austria", "43"], ["LU", "Luxembourg", "352"],
  ["IE", "Ireland", "353"], ["PT", "Portugal", "351"], ["DK", "Denmark", "45"], ["SE", "Sweden", "46"], ["NO", "Norway", "47"], ["FI", "Finland", "358"],
  ["IS", "Iceland", "354"], ["PL", "Poland", "48"], ["CZ", "Czechia", "420"], ["SK", "Slovakia", "421"], ["HU", "Hungary", "36"], ["SI", "Slovenia", "386"],
  ["HR", "Croatia", "385"], ["RS", "Serbia", "381"], ["RO", "Romania", "40"], ["BG", "Bulgaria", "359"], ["GR", "Greece", "30"], ["CY", "Cyprus", "357"],
  ["MT", "Malta", "356"], ["EE", "Estonia", "372"], ["LV", "Latvia", "371"], ["LT", "Lithuania", "370"], ["UA", "Ukraine", "380"], ["TR", "Türkiye", "90"],
  ["RU", "Russia", "7"], ["KZ", "Kazakhstan", "7"], ["IL", "Israel", "972"], ["AE", "United Arab Emirates", "971"], ["SA", "Saudi Arabia", "966"], ["QA", "Qatar", "974"],
  ["EG", "Egypt", "20"], ["MA", "Morocco", "212"], ["NG", "Nigeria", "234"], ["GH", "Ghana", "233"], ["KE", "Kenya", "254"], ["ZA", "South Africa", "27"],
  ["IN", "India", "91"], ["PK", "Pakistan", "92"], ["BD", "Bangladesh", "880"], ["LK", "Sri Lanka", "94"], ["NP", "Nepal", "977"], ["CN", "China", "86"],
  ["HK", "Hong Kong", "852"], ["TW", "Taiwan", "886"], ["JP", "Japan", "81"], ["KR", "South Korea", "82"], ["SG", "Singapore", "65"], ["MY", "Malaysia", "60"],
  ["TH", "Thailand", "66"], ["VN", "Vietnam", "84"], ["ID", "Indonesia", "62"], ["PH", "Philippines", "63"], ["AU", "Australia", "61"], ["NZ", "New Zealand", "64"],
  ["MX", "Mexico", "52"], ["BR", "Brazil", "55"], ["AR", "Argentina", "54"], ["CL", "Chile", "56"], ["CO", "Colombia", "57"], ["PE", "Peru", "51"],
  ["VE", "Venezuela", "58"], ["UY", "Uruguay", "598"], ["EC", "Ecuador", "593"], ["CR", "Costa Rica", "506"], ["PA", "Panama", "507"],
].map(([code, name, dial, keepZero]) => ({ code, name, dial, ...(keepZero ? { keepZero: true } : {}) }));

const digitsOf = (text) => String(text ?? "").replace(/\D/g, "");

/**
 * Split an international number ("+49 151 2345678", "0049...", "+1 (416) 555-0100") into a country and the national digits.
 * The longest matching calling code wins; for a shared code the `prefer` country is kept when it matches.
 * @returns {{ country: { code: string, name: string, dial: string } | null, national: string }}
 */
export function parsePhone(text, countries = PHONE_COUNTRIES, prefer) {
  const raw = String(text ?? "").trim();
  const digits = digitsOf(raw.startsWith("00") ? raw.slice(2) : raw);
  if (!raw.startsWith("+") && !raw.startsWith("00")) return { country: null, national: digits };
  const matches = countries.filter((c) => digits.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length);
  if (!matches.length) return { country: null, national: digits };
  const best = matches.filter((c) => c.dial === matches[0].dial);
  const country = best.find((c) => c.code === prefer) ?? best[0];
  return { country, national: digits.slice(country.dial.length) };
}

/** "+" + calling code + national digits (a leading trunk 0 dropped unless the country keeps it), or "" when there are no digits. */
export function toE164(country, national) {
  let digits = digitsOf(national);
  if (!country || !digits) return "";
  if (!country.keepZero) digits = digits.replace(/^0+/, "");
  return digits ? `+${country.dial}${digits}` : "";
}

/**
 * Phone number with a country button: the calling code comes from the country, the field takes the national number.
 * The value is an E.164 string ("+4915123456789") or "". Pasting or typing a number that starts with "+" or "00" picks
 * the country. The country list opens with Enter, Space or the arrow keys; in it, the arrows, Home and End move, typing
 * letters jumps to a country, Enter picks and Escape closes. TelInput stays the plain input.
 * @param {{ label?: string, ariaLabel?: string, hideLabel?: boolean, description?: string, error?: string, value?: string, defaultValue?: string,
 *   defaultCountry?: string, countries?: { code: string, name: string, dial: string, keepZero?: boolean }[], name?: string, id?: string,
 *   placeholder?: string, required?: boolean, disabled?: boolean, size?: "sm"|"md"|"lg", rules?: any[], className?: string,
 *   onChange?: (value: string, event?: Event) => void, onCountryChange?: (code: string) => void }} [options]
 */
export function PhoneInput(options = {}) {
  const props = withDefaults({ size: "md", defaultCountry: "US" }, options);
  named(props, "PhoneInput");
  const countries = props.countries?.length ? props.countries : PHONE_COUNTRIES;
  const disposer = new Disposer();
  const { id, field } = fieldFor(props, "phone");
  const listId = uid("phone-countries");
  let country = countries.find((c) => c.code === props.defaultCountry) ?? countries[0];

  const codeText = h("span", { class: "vui-phone__code" });
  const trigger = h("button", { type: "button", class: "vui-phone__country", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-controls": listId },
    codeText, AppIcon({ name: "chevron-down", size: 14 }));
  const input = h("input", { id, class: "vui-input__control vui-phone__number", type: "tel", inputmode: "tel", autocomplete: "tel-national",
    placeholder: props.placeholder, "aria-label": props.label ? null : props.ariaLabel });
  // the submitted value is the E.164 string, in a hidden input with the field's name
  const hidden = props.name ? h("input", { type: "hidden", name: props.name }) : null;
  input.disabled = trigger.disabled = Boolean(props.disabled);
  input.required = Boolean(props.required);
  const frame = h("div", { class: "vui-input vui-phone", "data-size": props.size, "data-disabled": String(Boolean(props.disabled)) }, trigger, input, hidden);
  const list = h("ul", { id: listId, role: "listbox", class: "vui-popup vui-listbox vui-phone__list", "aria-label": msg("Country"), tabindex: "-1", hidden: true },
    ...countries.map((c) => h("li", { role: "option", class: "vui-option", id: `${listId}-${c.code}`, "data-code": c.code, "aria-selected": "false" },
      h("span", { class: "vui-phone__name" }, c.name), h("span", { class: "vui-phone__dial" }, `+${c.dial}`))));
  keepNativeMenuOff(disposer, list);
  const floating = createFloating({ anchor: frame, floating: list, placement: "bottom-start", offset: 4, constrainHeight: true });
  disposer.add(() => floating.destroy());
  field.bind(input);
  field.root.append(field.labelEl, frame, field.descEl, field.errEl);

  const optionEls = () => [...list.children];
  let active = -1;
  const paintCountry = () => {
    codeText.textContent = `${country.code} +${country.dial}`;
    // the name starts with the visible text (label in name), then says what it is
    trigger.setAttribute("aria-label", msg("{code} +{dial}, {name}. Change country", { code: country.code, dial: country.dial, name: country.name }));
    for (const li of optionEls()) li.setAttribute("aria-selected", String(li.dataset.code === country.code));
  };
  const setActive = (i) => {
    const items = optionEls();
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((li, n) => li.setAttribute("data-active", String(n === active)));
    list.setAttribute("aria-activedescendant", items[active].id);
    items[active].scrollIntoView?.({ block: "nearest" });
  };
  const isOpen = () => !list.hidden;
  const open = () => {
    if (props.disabled || isOpen()) return;
    list.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    floating.show();
    setActive(countries.indexOf(country));
    list.focus();
  };
  const close = (refocus = true) => {
    if (!isOpen()) return;
    list.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    floating.hide();
    if (refocus) trigger.focus();
  };

  const messages = {
    setError(message) { field.setError(message); frame.dataset.invalid = String(Boolean(message)); },
    hasError: () => field.hasError(),
  };
  const form = formControl({ props, name: "phone-input", root: field.root, control: input, disposer, messages, fallback: "",
    coerce: (v) => { if (!v) return ""; const parsed = parsePhone(v, countries, country.code); return toE164(parsed.country ?? country, parsed.national); },
    render: (value) => {
      if (hidden) hidden.value = value;
      if (!value) { if (digitsOf(input.value) && document.activeElement !== input) input.value = ""; return; }
      const parsed = parsePhone(value, countries, country.code);
      if (parsed.country && parsed.country.code !== country.code) { country = parsed.country; paintCountry(); }
      if (toE164(country, input.value) !== value) input.value = parsed.national;
    },
    check: (value) => {
      const national = value ? value.length - 1 - country.dial.length : 0;
      return value && (national < 4 || value.length > 16) ? msg("Enter a complete phone number.") : null;
    },
    api: {
      /** The selected country's ISO code. */
      getCountry: () => country.code,
      /** Pick a country by ISO code; the national number stays. */
      setCountry(code) { const next = countries.find((c) => c.code === code); if (next) choose(next); },
      input, trigger,
    } });

  function choose(next, event) {
    const changed = next.code !== country.code;
    country = next;
    paintCountry();
    if (changed) props.onCountryChange?.(country.code);
    form.commit(toE164(country, input.value), event);
  }

  listen(disposer, input, "input", (event) => {
    const text = input.value.trim();
    if (text.startsWith("+") || text.startsWith("00")) {
      const parsed = parsePhone(text, countries, country.code);
      if (parsed.country) {
        if (parsed.country.code !== country.code) { country = parsed.country; paintCountry(); props.onCountryChange?.(country.code); }
        input.value = parsed.national;
      }
    }
    form.commit(toE164(country, input.value), event);
  });
  listen(disposer, input, "blur", () => { if (props.required || input.value) form.showError(form.currentError()); });
  listen(disposer, trigger, "click", () => (isOpen() ? close() : open()));
  listen(disposer, trigger, "keydown", (event) => {
    if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); open(); }
  });
  let typed = "";
  let typedAt = 0;
  listen(disposer, list, "keydown", (event) => {
    const items = optionEls();
    const moves = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: items.length - 1, PageDown: active + 8, PageUp: active - 8 };
    if (event.key in moves) { event.preventDefault(); setActive(moves[event.key]); return; }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(countries[active], event); close(); input.focus(); return; }
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "Tab") { close(false); return; }
    if (event.key.length === 1 && /\S/.test(event.key)) {
      // typeahead: letters typed within a second build a prefix of the country name
      const now = Date.now();
      typed = now - typedAt > 1000 ? event.key.toLowerCase() : typed + event.key.toLowerCase();
      typedAt = now;
      const from = typed.length === 1 ? active + 1 : active;
      const order = [...countries.slice(from), ...countries.slice(0, from)];
      const hit = order.find((c) => c.name.toLowerCase().startsWith(typed));
      if (hit) setActive(countries.indexOf(hit));
    }
  });
  listen(disposer, list, "click", (event) => {
    const li = /** @type {Element} */ (event.target).closest("[role=option]");
    if (!li) return;
    choose(countries.find((c) => c.code === li.dataset.code), event);
    close(false);
    input.focus();
  });
  onOutsidePress(() => [frame, list], () => close(false), disposer);

  paintCountry();
  return form.element;
}
