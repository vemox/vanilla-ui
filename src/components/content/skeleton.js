import { h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { make } from "./content-shared.js";

/**
 * Placeholder while content loads. shape: text | circle | rect
 * @param {{ shape?: "text"|"circle"|"rect", lines?: number, width?: string, height?: string, label?: string, className?: string }} [options]
 */
export function Skeleton({ shape = "text", lines = 3, width, height, label = msg("Loading"), className } = {}) {
  const count = shape === "text" ? Math.min(100, Math.max(1, Math.floor(lines) || 1)) : 1;
  return make(h("div", { role: "status", class: ["vui-skeleton", className] }, h("span", { class: "ui:sr-only" }, label),
    ...Array.from({ length: count }, (_, i) => h("span", { "aria-hidden": "true", class: "vui-skeleton__bar", "data-shape": shape, style: { width: width ?? (shape === "text" && count > 1 && i === count - 1 ? "60%" : undefined), height } }))), "skeleton");
}
