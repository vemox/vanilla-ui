import { msg } from "../../core/i18n.js";
import { h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createField } from "../inputs/field.js";

/** "#abc", "abc", "#AABBCC", "aabbcc" -> "#aabbcc"; anything else -> null. */
export function normalizeHex(value) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? "").trim());
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return `#${hex.toLowerCase()}`;
}

/**
 * Colour input: the browser's native colour control (OS picker, keyboard operable) synced with a typed hex field and optional preset swatches.
 * The value is always "#rrggbb" in lower case, or "" when unset (a native colour input can never be empty, so this component owns that state).
 * Typing accepts "#abc", "abc" and "#aabbcc". Presets are toggle buttons named by their colour. Same value convention as the other inputs
 * (`value` = controlled, `defaultValue` = uncontrolled) and the same field API. Submitted in a plain form as `name` (the hex field).
 *
 * @param {Object} [options]
 * @param {string} [options.label] @param {string} [options.description] @param {string} [options.error] @param {string} [options.name]
 * @param {string} [options.value] @param {string} [options.defaultValue] @param {string[]} [options.presets] @param {boolean} [options.required] @param {boolean} [options.disabled]
 * @param {(value: string, event: Event) => void} [options.onInput] while picking/typing (valid colours only) @param {(value: string, event: Event) => void} [options.onChange] on commit
 * @returns with control (the hex text input), picker (the native colour input), getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
 */
export function ColorInput(options = {}) {
  const props = withDefaults({ presets: [] }, options);
  warnUnless(props.label || props.ariaLabel, "ColorInput without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("color");
  const initial = (v) => (v === undefined ? undefined : (normalizeHex(v) ?? ""));
  const state = createValueState({ value: initial(props.value), defaultValue: initial(props.defaultValue), fallback: "" });
  let externalError = "";
  let typed = null; // the raw text the user is typing while it is not (yet) a valid colour

  const field = createField({ id, label: props.label, required: props.required, description: props.description, error: props.error, className: props.className });
  const picker = h("input", { type: "color", class: "vui-color__picker" });
  const text = h("input", { type: "text", id, spellcheck: "false", autocomplete: "off", maxlength: "7", placeholder: "#rrggbb", class: "vui-color__text" });
  const swatches = h("div", { role: "group", class: "vui-color__swatches" });
  const row = h("div", { class: "vui-color__row" }, picker, text);
  field.root.append(field.labelEl, row, swatches, field.descEl, field.errEl);
  field.bind(text);

  const currentError = () => externalError || (typed !== null && typed !== "" && !normalizeHex(typed) ? msg("Enter a colour like #1a2b3c.") : props.required && !state.get() ? (props.requiredMessage ?? msg("Choose a colour.")) : null);
  const showError = (message) => {
    field.setError(message ?? "");
    text.dataset.invalid = String(Boolean(message));
  };

  function render() {
    const value = state.get();
    picker.value = value || "#000000";
    if (typed === null) text.value = value;
    swatches.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.color === value)));
  }
  function sync() {
    field.setLabel(props.label, props.required);
    field.setDescription(props.description);
    picker.setAttribute("aria-label", props.label ? msg("{label} colour picker", { label: props.label }) : (props.ariaLabel ?? msg("Colour picker")));
    setAttr(text, "aria-label", props.ariaLabel);
    setAttr(text, "name", props.name);
    text.disabled = picker.disabled = Boolean(props.disabled);
    swatches.setAttribute("aria-label", msg("Preset colours"));
    swatches.hidden = props.presets.length === 0;
    swatches.replaceChildren(...props.presets.map((c) => {
      const color = normalizeHex(c);
      const b = h("button", { type: "button", "data-color": color, "aria-label": color, "aria-pressed": "false", title: color, class: "vui-color__preset" });
      b.style.backgroundColor = color;
      b.disabled = Boolean(props.disabled);
      return b;
    }));
  }
  /** Apply a user edit that resulted in a valid colour (or an empty value). */
  function edit(next, event, { commitNow = false } = {}) {
    externalError = "";
    typed = null;
    if (!state.controlled) state.set(next);
    props.onInput?.(next, event);
    if (commitNow) props.onChange?.(next, event);
    render(); // controlled: restores the app's value unless it accepted the change via setValue
    if (field.hasError()) showError(currentError());
  }

  listen(disposer, picker, "input", (event) => edit(picker.value.toLowerCase(), event));
  listen(disposer, picker, "change", (event) => props.onChange?.(picker.value.toLowerCase(), event));
  listen(disposer, text, "input", (event) => {
    typed = text.value;
    const hex = normalizeHex(text.value);
    if (hex) { edit(hex, event); typed = text.value; } else if (text.value.trim() === "") edit("", event);
    else { externalError = ""; if (field.hasError()) showError(currentError()); }
  });
  listen(disposer, text, "change", (event) => {
    const hex = normalizeHex(text.value);
    if (hex || text.value.trim() === "") props.onChange?.(hex ?? "", event);
  });
  listen(disposer, text, "blur", () => {
    const hex = normalizeHex(text.value);
    if (hex) { typed = null; text.value = state.get() || hex; render(); }
    showError(currentError());
  });
  listen(disposer, swatches, "click", (event) => {
    const button = event.target.closest("button[data-color]");
    if (button) edit(button.dataset.color, event, { commitNow: true });
  });

  sync();
  render();
  showError(props.error ?? "");

  return defineComponent(field.root, "color-input", disposer, {
    control: text,
    picker,
    /** @returns {string} "#rrggbb" or "" */
    getValue: () => state.get(),
    /** Programmatic change (no callbacks). Invalid input becomes "". */
    setValue(next) {
      typed = null;
      state.set(normalizeHex(next) ?? "");
      render();
    },
    reset() {
      typed = null;
      externalError = "";
      state.set(state.initial ?? "");
      render();
      showError("");
    },
    validate() {
      const message = currentError();
      showError(message);
      return !message;
    },
    isValid: () => !currentError(),
    setError(message) {
      externalError = message ?? "";
      showError(externalError || currentError());
    },
    clearError() {
      externalError = "";
      showError("");
    },
    focus: (opts) => text.focus(opts),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) { typed = null; state.set(normalizeHex(value) ?? ""); }
      sync();
      render();
    },
  });
}
