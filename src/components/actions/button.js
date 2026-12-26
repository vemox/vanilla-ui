import { iconFrom } from "../../core/icons.js";
import { append, cx, h, replaceChildren, setAttr, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Spinner } from "../feedback/spinner.js";

/** Variant names accepted by Button. */
/** @type {import("../../types.js").ButtonVariant[]} */
export const BUTTON_VARIANTS = ["primary", "secondary", "outline", "ghost", "subtle", "destructive"];
const SIZES = ["sm", "md", "lg"];

/** Wrap an icon (string glyph or Node) so assistive tech ignores it. */
function iconNode(icon) {
  if (icon == null || icon === false) return null;
  return h("span", { class: "vui-btn__icon", "aria-hidden": "true" }, iconFrom(icon));
}

/**
 * Button (renders `<a>` when `href` is given, otherwise `<button>`).
 *
 * Loading keeps the element focusable (aria-disabled + aria-busy) and swallows clicks, including
 * form submission, so double-submits are impossible. `disabled` uses the native attribute for buttons.
 *
 * - [options]
 * - [options.label] visible text (or pass `children`)
 * - [options.children] Node/string/array, alternative to `label`
 * - [options.variant="primary"]
 * - [options.size="md"]
 * - [options.type="button"] ignored for links
 * - [options.href] renders a link button
 * - [options.disabled] - [options.loading] - [options.fullWidth]
 * - [options.iconStart] - [options.iconEnd]
 * - [options.ariaLabel] - [options.name] - [options.value] - [options.id]
 * - [options.className]
 * - [options.onClick] not called while disabled/loading
 * Returns with `update(patch)`, `setLoading(bool)`, `destroy()`
 * @param {{ label?: string, children?: any, variant?: import("../../types.js").ButtonVariant, size?: import("../../types.js").Size, type?: "button"|"submit"|"reset", href?: string, disabled?: boolean, loading?: boolean, fullWidth?: boolean, iconStart?: string|Node, iconEnd?: string|Node, ariaLabel?: string, title?: string, name?: string, value?: string, id?: string, className?: string, iconOnly?: boolean, pressed?: boolean, onClick?: (event: MouseEvent) => void }} [options]
 */
export function Button(options = {}) {
  const props = withDefaults({ variant: "primary", size: "md", type: "button" }, options);
  const disposer = new Disposer();
  const isLink = props.href != null;
  const el = document.createElement(isLink ? "a" : "button");
  const blocked = () => Boolean(props.disabled || props.loading);

  function sync() {
    el.setAttribute("class", cx("vui-btn", props.iconOnly && "vui-btn--icon", props.fullWidth && "vui-btn--full", props.className));
    el.dataset.variant = BUTTON_VARIANTS.includes(props.variant) ? props.variant : "primary";
    el.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    setAttr(el, "id", props.id);
    setAttr(el, "aria-label", props.ariaLabel);
    setAttr(el, "title", props.iconOnly ? props.ariaLabel : props.title);
    setAttr(el, "aria-busy", props.loading ? "true" : null);
    setAttr(el, "aria-pressed", props.pressed === undefined ? null : String(Boolean(props.pressed)));
    if (isLink) {
      setAttr(el, "href", blocked() ? null : props.href);
      setAttr(el, "tabindex", blocked() ? "-1" : null);
      setAttr(el, "role", blocked() ? "link" : null);
      setAttr(el, "aria-disabled", blocked() ? "true" : null);
    } else {
      el.type = props.type;
      el.disabled = Boolean(props.disabled);
      setAttr(el, "aria-disabled", props.loading && !props.disabled ? "true" : null);
      setAttr(el, "name", props.name);
      setAttr(el, "value", props.value);
    }
    const start = props.loading ? Spinner({ size: "sm", decorative: true, className: "vui-btn__spinner" }) : iconNode(props.iconStart);
    const text = props.iconOnly ? null : props.children ?? (props.label != null ? props.label : null);
    replaceChildren(el, start, text != null ? h("span", {}, text) : null, iconNode(props.iconEnd));
  }

  // First listener on the element: runs before any consumer listener added later.
  listen(disposer, el, "click", (event) => {
    if (blocked()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    props.onClick?.(event);
  });

  sync();
  return defineComponent(el, "button", disposer, {
    /** Patch any option (label, variant, size, disabled, loading, onClick, ...). */
    update(patch = {}) {
      assignOptions(props, patch);
      sync();
    },
    /** @param {boolean} loading */
    setLoading(loading) {
      props.loading = Boolean(loading);
      sync();
    },
  });
}

/**
 * Icon-only button. `label` is required: it becomes the accessible name and tooltip.
 * - options same as Button, plus `icon` (string glyph or Node) and required `label`
 * @param {{ icon: string|Node, label: string, variant?: import("../../types.js").ButtonVariant, size?: import("../../types.js").Size, type?: "button"|"submit"|"reset", href?: string, disabled?: boolean, loading?: boolean, id?: string, className?: string, onClick?: (event: MouseEvent) => void }} options
 */
export function IconButton({ icon, label, variant = "ghost", ...rest } = {}) {
  assertProp(typeof label === "string" && label.length > 0, "IconButton requires a `label` (its accessible name)");
  assertProp(icon != null, "IconButton requires an `icon`");
  return Button({ ...rest, variant, iconOnly: true, iconStart: icon, ariaLabel: label, label: undefined });
}

/**
 * A button that toggles between pressed and not pressed (aria-pressed).
 * Controlled with `pressed`, uncontrolled with `defaultPressed`. Callback: `onChange(pressed, event)`.
 * @param {{ label?: string, children?: any, pressed?: boolean, defaultPressed?: boolean, onChange?: (pressed: boolean, event: Event) => void, variant?: import("../../types.js").ButtonVariant, pressedVariant?: import("../../types.js").ButtonVariant, size?: import("../../types.js").Size, disabled?: boolean, iconStart?: string|Node, ariaLabel?: string, className?: string, onClick?: (event: MouseEvent) => void }} [options]
 */
export function ToggleButton({ pressed, defaultPressed = false, onChange, variant = "outline", pressedVariant = "subtle", onClick, ...rest } = {}) {
  const state = createValueState({ value: pressed, defaultValue: defaultPressed, fallback: false });
  const variants = { off: variant, on: pressedVariant };
  const button = Button({ ...rest, variant: state.get() ? variants.on : variants.off, pressed: state.get() });
  const apply = (next) => {
    state.set(Boolean(next));
    button.update({ pressed: state.get(), variant: state.get() ? variants.on : variants.off });
  };
  button.update({
    onClick(event) {
      const next = !state.get();
      onClick?.(event);
      if (!state.controlled) apply(next);
      onChange?.(next, event);
    },
  });
  return Object.assign(button, {
    getValue: () => state.get(),
    /** @param {boolean} next */
    setValue: apply,
  });
}

/**
 * Group related buttons. Attached groups share borders/corners.
 * @param {{ children?: any, label?: string, orientation?: "horizontal"|"vertical", attached?: boolean, className?: string }} [props]
 */
export function ButtonGroup({ children, label, orientation = "horizontal", attached = true, className } = {}) {
  warnUnless(label, "ButtonGroup without `label`: give the group an accessible name");
  const vertical = orientation === "vertical";
  const root = h("div", {
    role: "group",
    "aria-label": label,
    class: cx("vui-btn-group", className),
    "data-orientation": vertical ? "vertical" : "horizontal",
    "data-attached": String(attached),
  });
  append(root, children);
  return defineComponent(root, "button-group", new Disposer());
}
