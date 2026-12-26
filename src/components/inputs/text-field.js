import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import * as rules from "../../core/validation.js";
import { createField } from "./field.js";

const DATE_TYPES = new Set(["date", "time", "datetime-local", "month", "week"]);
const TYPES = new Set(["text", "email", "password", "search", "number", "tel", "url", ...DATE_TYPES]);
const DATE_NOUN = { date: "date", time: "time", "datetime-local": "date and time", month: "month", week: "week" };
const AFFIX = "vui-input__affix";
const ICON_BUTTON = "vui-input__action";

/**
 * Shared implementation for Input (all text-like types) and Textarea.
 * Value semantics: see `createValueState` (value = controlled, defaultValue = uncontrolled).
 * @returns root element with the public API documented on `Input`
 */
function createTextControl(options, kind) {
  const props = withDefaults({ type: "text", size: "md", validateOn: "blur", rows: 3 }, options);
  const isTextarea = kind === "textarea";
  assertProp(isTextarea || TYPES.has(props.type), `unsupported input type "${props.type}"`);
  warnUnless(props.label || props.ariaLabel, "Input without `label` or `ariaLabel` has no accessible name");

  const disposer = new Disposer();
  const id = props.id ?? uid(isTextarea ? "textarea" : "input");
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: "" });
  let externalError = "";
  let touched = false;

  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, error: props.error, className: props.className });
  const control = h(isTextarea ? "textarea" : "input", {
    id,
    class: cx("vui-input__control", isTextarea && "vui-input__control--multiline"),
  });
  const shell = h("div", { class: "vui-input" });
  const counter = h("span", { class: "vui-field__counter", "aria-hidden": "true" });
  const meta = h("div", { class: "vui-field__meta" });

  const prefixEl = props.prefix != null ? h("span", { class: AFFIX, "data-side": "start" }, props.prefix) : null;
  const suffixEl = props.suffix != null ? h("span", { class: AFFIX, "data-side": "end" }, props.suffix) : null;
  const clearBtn = props.clearable ? h("button", { type: "button", class: ICON_BUTTON, "aria-label": msg("Clear"), hidden: true }, AppIcon({ name: "close" })) : null;
  const revealBtn = !isTextarea && props.type === "password" ? h("button", { type: "button", class: ICON_BUTTON, "aria-label": msg("Show password") }, AppIcon({ name: "eye" })) : null;

  shell.append(...[prefixEl, control, clearBtn, revealBtn, suffixEl].filter(Boolean));
  meta.append(field.descEl, props.showCounter && props.maxLength ? counter : "");
  field.root.append(field.labelEl, shell, meta, field.errEl);
  field.bind(control);

  /* ---- DOM <- props -------------------------------------------------- */
  function buildRules() {
    const list = [];
    if (props.required) list.push(rules.required());
    if (props.minLength != null) list.push(rules.minLength(props.minLength));
    if (props.maxLength != null) list.push(rules.maxLength(props.maxLength));
    if (!isTextarea && props.type === "email") list.push(rules.email());
    if (!isTextarea && props.type === "url") list.push(rules.url());
    if (!isTextarea && props.type === "number") {
      if (props.min != null) list.push(rules.min(Number(props.min)));
      if (props.max != null) list.push(rules.max(Number(props.max)));
    }
    if (!isTextarea && DATE_TYPES.has(props.type)) {
      // ISO-style values (YYYY-MM-DD, HH:MM, YYYY-MM-DDTHH:MM ...) sort correctly as plain strings, which is what the browser returns.
      const noun = DATE_NOUN[props.type];
      if (props.min) list.push(rules.custom((v) => !v || String(v) >= String(props.min), msg("Choose a {noun} on or after {limit}.", { noun: msg(noun), limit: props.min })));
      if (props.max) list.push(rules.custom((v) => !v || String(v) <= String(props.max), msg("Choose a {noun} on or before {limit}.", { noun: msg(noun), limit: props.max })));
    }
    if (props.pattern) {
      const re = props.pattern instanceof RegExp ? props.pattern : new RegExp(`^(?:${props.pattern})$`);
      list.push(rules.pattern(re, props.patternMessage));
    }
    return list.concat(props.rules ?? []);
  }

  function updateAdornments() {
    const hasValue = control.value !== "";
    if (clearBtn) clearBtn.hidden = !hasValue || Boolean(props.disabled || props.readOnly);
    if (props.showCounter && props.maxLength) counter.textContent = `${control.value.length}/${props.maxLength}`;
    if (isTextarea && props.autoResize) {
      // `rows` is the floor: measure from the natural height and only grow. A detached control measures 0, so it keeps `rows`.
      control.style.height = "";
      const frame = control.offsetHeight - control.clientHeight;
      if (control.isConnected && control.scrollHeight > control.clientHeight) control.style.height = `${control.scrollHeight + frame}px`;
    }
  }

  function sync() {
    shell.dataset.size = ["sm", "md", "lg"].includes(props.size) ? props.size : "md";
    shell.dataset.disabled = String(Boolean(props.disabled));
    shell.dataset.readonly = String(Boolean(props.readOnly));
    field.setLabel(props.label, props.required);
    field.setDescription(props.description);
    if (!isTextarea) {
      control.type = props.type;
      setAttr(control, "inputmode", props.inputMode);
      setAttr(control, "min", props.min);
      setAttr(control, "max", props.max);
      setAttr(control, "step", props.step);
    } else setAttr(control, "rows", props.rows);
    setAttr(control, "name", props.name);
    setAttr(control, "placeholder", props.placeholder);
    setAttr(control, "autocomplete", props.autocomplete);
    setAttr(control, "aria-label", props.ariaLabel);
    setAttr(control, "maxlength", props.maxLength);
    setAttr(control, "minlength", props.minLength);
    setAttr(control, "pattern", typeof props.pattern === "string" ? props.pattern : null);
    control.required = Boolean(props.required);
    control.disabled = Boolean(props.disabled);
    if (revealBtn) revealBtn.disabled = Boolean(props.disabled);
    control.readOnly = Boolean(props.readOnly);
    updateAdornments();
  }

  function render() {
    if (control.value !== String(state.get())) control.value = state.get(); // skip no-op writes: keeps caret position
    updateAdornments();
  }

  /* ---- validation ---------------------------------------------------- */
  function currentError() {
    if (externalError) return externalError;
    if (control.validity?.badInput) return !isTextarea && DATE_TYPES.has(props.type) ? msg("Enter a valid {noun}.", { noun: msg(DATE_NOUN[props.type]) }) : msg("Enter a valid number.");
    return rules.validate(control.value, buildRules(), { control });
  }
  function showError(message) {
    field.setError(message);
    shell.dataset.invalid = String(Boolean(message));
  }

  /* ---- events -------------------------------------------------------- */
  listen(disposer, control, "input", (event) => {
    const next = control.value;
    externalError = ""; // a server error describes the old value
    if (!state.controlled) state.set(next);
    props.onInput?.(next, event);
    if (state.controlled && control.value !== String(state.get())) control.value = state.get(); // app declined the change
    updateAdornments();
    if (props.validateOn === "input" || field.hasError()) showError(currentError());
  });
  listen(disposer, control, "change", (event) => props.onChange?.(control.value, event));
  listen(disposer, control, "focus", (event) => props.onFocus?.(event));
  listen(disposer, control, "blur", (event) => {
    touched = true;
    props.onBlur?.(event);
    if (props.validateOn !== "submit") showError(currentError());
  });
  if (clearBtn) {
    listen(disposer, clearBtn, "click", (event) => {
      if (!state.controlled) state.set("");
      control.value = "";
      props.onInput?.("", event);
      props.onChange?.("", event);
      if (state.controlled && control.value !== String(state.get())) control.value = state.get();
      updateAdornments();
      control.focus();
    });
  }
  if (revealBtn) {
    listen(disposer, revealBtn, "click", () => {
      const reveal = control.type === "password";
      control.type = reveal ? "text" : "password";
      revealBtn.setAttribute("aria-label", msg(reveal ? "Hide password" : "Show password"));
      revealBtn.replaceChildren(AppIcon({ name: reveal ? "eye-off" : "eye" }));
    });
  }

  sync();
  render();
  showError(props.error ?? "");

  return defineComponent(field.root, isTextarea ? "textarea" : "input", disposer, {
    /** The underlying native <input>/<textarea>. */
    control,
    /** Current value as a string (native semantics). */
    getValue: () => state.get(),
    /** Number inputs: parsed value, or null when empty/invalid (never NaN/Infinity). */
    getNumber: () => rules.parseNumber(control.value),
    /** Set the value programmatically (works in controlled and uncontrolled mode; does not fire callbacks). */
    setValue(next) {
      state.set(next == null ? "" : String(next));
      render();
    },
    /** Restore the initial value and clear errors. */
    reset() {
      state.set(state.initial ?? "");
      externalError = "";
      touched = false;
      render();
      showError("");
    },
    /** Validate now and show the result. @returns {boolean} */
    validate() {
      const message = currentError();
      showError(message);
      return !message;
    },
    isValid: () => !currentError(),
    isTouched: () => touched,
    /** Show a message from outside (e.g. server-side validation). Cleared on next edit. */
    setError(message) {
      externalError = message ?? "";
      showError(externalError || currentError());
    },
    clearError() {
      externalError = "";
      showError("");
    },
    focus: (opts) => control.focus(opts),
    /** Patch options after creation (label, description, disabled, readOnly, placeholder, size, required, rules, ...). `value` calls setValue. */
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      sync();
      if (value !== undefined) {
        state.set(String(value));
        render();
      }
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}

/**
 * Text-like input with label, description, error, optional prefix/suffix, clear and counter.
 *
 * @param {Object} [options]
 * @param {"text"|"email"|"password"|"search"|"number"|"tel"|"url"|"date"|"time"|"datetime-local"|"month"|"week"} [options.type="text"]
 *   Date/time types use the browser's native control (localised editing, mobile pickers); `min`/`max` become validation rules.
 * @param {string} [options.label] visible label (or give `ariaLabel`)
 * @param {string} [options.description] helper text @param {string} [options.error] initial error message
 * @param {string} [options.value] controlled value @param {string} [options.defaultValue] uncontrolled initial value
 * @param {string} [options.name] @param {string} [options.placeholder] @param {string} [options.id]
 * @param {string} [options.autocomplete] @param {string} [options.inputMode] @param {string} [options.ariaLabel] @param {boolean} [options.hideLabel] @param {string} [options.className]
 * @param {boolean} [options.required] @param {boolean} [options.disabled] @param {boolean} [options.readOnly]
 * @param {number} [options.minLength] @param {number} [options.maxLength] @param {number|string} [options.min] @param {number|string} [options.max]
 * @param {string|RegExp} [options.pattern] string patterns follow HTML semantics (whole-value match)
 * @param {import("../../core/validation.js").Rule[]} [options.rules] extra validation rules, run after the built-in ones
 * @param {"blur"|"input"|"submit"} [options.validateOn="blur"] once an error is shown it re-validates on every input
 * @param {"sm"|"md"|"lg"} [options.size="md"] @param {string|Node} [options.prefix] @param {string|Node} [options.suffix]
 * @param {boolean} [options.clearable] @param {boolean} [options.showCounter] needs `maxLength`
 * @param {(value: string, event: Event) => void} [options.onInput] every keystroke
 * @param {(value: string, event: Event) => void} [options.onChange] on commit (blur/Enter)
 * @returns root with: control, getValue, getNumber, setValue, reset, validate, isValid, setError, clearError, focus, update, destroy
 */
export const Input = (options = {}) => createTextControl(options, "input");

/** Multi-line input. Extra options: `rows`, `autoResize`. Same API as Input. */
export const Textarea = (options = {}) => createTextControl(options, "textarea");

/** Input preset: type=email, email keyboard and autofill; the address format is validated. Takes the same options as Input. */
export const EmailInput = (o = {}) => Input({ autocomplete: "email", inputMode: "email", ...o, type: "email" });
/** Input preset: type=password with current-password autofill (pass autocomplete: "new-password" when setting one). Takes the same options as Input. */
export const PasswordInput = (o = {}) => Input({ autocomplete: "current-password", ...o, type: "password" });
/** Input preset: type=search, clearable. Takes the same options as Input. */
export const SearchInput = (o = {}) => Input({ clearable: true, inputMode: "search", ...o, type: "search" });
/** Input preset: type=number with a decimal keyboard; supports min, max and step. Takes the same options as Input. */
export const NumberInput = (o = {}) => Input({ inputMode: "decimal", ...o, type: "number" });
/** Input preset: type=tel with phone keyboard and autofill. Takes the same options as Input. */
export const TelInput = (o = {}) => Input({ autocomplete: "tel", inputMode: "tel", ...o, type: "tel" });
/** Input preset: type=url; the address is validated. Takes the same options as Input. */
export const UrlInput = (o = {}) => Input({ autocomplete: "url", inputMode: "url", ...o, type: "url" });
/** Native date input (value: "YYYY-MM-DD"). `min`/`max` are ISO dates and also validate typed values. */
export const DateInput = (o = {}) => Input({ ...o, type: "date" });
/** Native time input (value: "HH:MM", or "HH:MM:SS" when `step` < 60). */
export const TimeInput = (o = {}) => Input({ ...o, type: "time" });
/** Native date-and-time input (value: "YYYY-MM-DDTHH:MM"). */
export const DateTimeInput = (o = {}) => Input({ ...o, type: "datetime-local" });
