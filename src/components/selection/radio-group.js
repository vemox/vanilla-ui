import { msg } from "../../core/i18n.js";
import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createMessages } from "../inputs/field.js";

/**
 * Radio group built from native `<input type="radio">` elements sharing one `name`, so arrow-key
 * navigation, single selection, label clicks and form submission are all native.
 * The container is `<fieldset role="radiogroup">` with a `<legend>`.
 *
 * @param {Object} options
 * @param {string} [options.label] group label (legend). One of label/ariaLabel is needed.
 * @param {{ value: string, label: string, description?: string, disabled?: boolean }[]} options.options values must be unique strings
 * @param {string|null} [options.value] controlled (null = nothing selected) @param {string|null} [options.defaultValue] uncontrolled
 * @param {string} [options.name] form field name (default: generated)
 * @param {"vertical"|"horizontal"} [options.orientation="vertical"]
 * @param {boolean} [options.required] @param {boolean} [options.disabled]
 * @param {string} [options.description] @param {string} [options.error] @param {string} [options.ariaLabel]
 * @param {(value: string, event: Event) => void} [options.onChange]
 * @returns with getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
 */
export function RadioGroup(options = {}) {
  const props = withDefaults({ options: [], orientation: "vertical" }, options);
  warnUnless(props.label || props.ariaLabel, "RadioGroup without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("radiogroup");
  const name = props.name ?? `${id}-name`;
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: null });
  let externalError = "";

  const legend = h("legend", { class: "vui-choice__legend" });
  const list = h("div", {});
  const messages = createMessages(id, { description: props.description, error: props.error });
  const root = h("fieldset", { id, role: "radiogroup", class: "vui-choice" }, legend, list, messages.descEl, messages.errEl);
  messages.bind(root);

  const radios = () => [...list.querySelectorAll("input[type=radio]")];

  function render() {
    const values = props.options.map((o) => o.value);
    assertProp(values.every((v) => typeof v === "string") && new Set(values).size === values.length, "radio option values must be unique strings");
    legend.replaceChildren(props.label ?? "");
    if (props.required && props.label) legend.append(h("span", { class: "vui-required", "aria-hidden": "true" }, "*"));
    legend.hidden = !props.label;
    if (props.ariaLabel) root.setAttribute("aria-label", props.ariaLabel);
    root.setAttribute("aria-required", props.required ? "true" : "false");
    root.disabled = Boolean(props.disabled);
    messages.setDescription(props.description);
    list.className = "vui-choice__list";
    list.dataset.orientation = props.orientation === "horizontal" ? "horizontal" : "vertical";
    list.replaceChildren(...props.options.map((o) => {
      const inputId = `${id}-${o.value}`;
      const input = h("input", { id: inputId, type: "radio", name, value: o.value, class: "vui-radio" });
      input.disabled = Boolean(o.disabled);
      input.required = Boolean(props.required);
      if (o.description) input.setAttribute("aria-describedby", `${inputId}-desc`);
      return h("div", { class: "vui-choice__item" },
        h("label", { for: inputId, class: "vui-choice__label" }, input, h("span", {}, o.label)),
        o.description ? h("span", { id: `${inputId}-desc`, class: "vui-choice__desc" }, o.description) : null);
    }));
    reflect();
  }
  function reflect() {
    for (const r of radios()) r.checked = r.value === state.get();
  }
  const showError = (message) => messages.setError(message);
  function currentError() {
    if (externalError) return externalError;
    return props.required && state.get() == null ? (props.requiredMessage ?? msg("Select an option.")) : null;
  }

  listen(disposer, list, "change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    externalError = "";
    if (!state.controlled) state.set(input.value);
    props.onChange?.(input.value, event);
    reflect(); // controlled: app declined -> restore; accepted via setValue -> already reflected
    if (messages.hasError()) showError(currentError());
  });

  render();
  return defineComponent(root, "radio-group", disposer, {
    /** @returns {string|null} */
    getValue: () => state.get(),
    /** Programmatic change; no callbacks. */
    setValue(next) {
      state.set(next ?? null);
      reflect();
    },
    reset() {
      state.set(state.initial ?? null);
      externalError = "";
      reflect();
      showError("");
    },
    validate() {
      const message = currentError();
      showError(message ?? "");
      return !message;
    },
    isValid: () => !currentError(),
    setError(message) {
      externalError = message ?? "";
      showError(externalError || currentError() || "");
    },
    clearError() {
      externalError = "";
      showError("");
    },
    /** Focus the selected radio, or the first enabled one. */
    focus() {
      (radios().find((r) => r.checked) ?? radios().find((r) => !r.disabled))?.focus();
    },
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) state.set(value);
      render();
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}
