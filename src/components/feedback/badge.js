import { cx, h } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const VARIANTS = ["neutral", "primary", "success", "warning", "error", "info"];
const known = (v) => (VARIANTS.includes(v) ? v : "neutral");

/**
 * Small status label.
 * @param {{ label?: string, variant?: "neutral"|"primary"|"success"|"warning"|"error"|"info", size?: "sm"|"md", dot?: boolean, className?: string }} [props]
 */
export function Badge({ label = "", variant = "neutral", size = "md", dot = false, className } = {}) {
  const text = document.createTextNode(label);
  const root = h(
    "span",
    { class: cx("vui-badge", className), "data-variant": known(variant), "data-size": size === "sm" ? "sm" : "md" },
    dot ? h("span", { class: "vui-badge__dot", "aria-hidden": "true" }) : null,
    text,
  );
  return defineComponent(root, "badge", new Disposer(), {
    /** @param {{label?: string}} patch */
    update(patch = {}) {
      if (patch.label !== undefined) text.data = patch.label;
    },
  });
}

/**
 * Status indicator: a coloured dot with a text label (colour is never the only signal).
 * @param {{ status?: "neutral"|"success"|"warning"|"error"|"info", label?: string, className?: string }} [options]
 */
export function StatusIndicator({ status = "neutral", label, className } = {}) {
  const root = h(
    "span",
    { class: cx("vui-status", className), "data-status": known(status) },
    h("span", { class: "vui-status__dot", "aria-hidden": "true" }),
    label ?? status,
  );
  return defineComponent(root, "status-indicator", new Disposer());
}
