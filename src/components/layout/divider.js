import { h } from "../../core/element.js";
import { make } from "./layout-shared.js";

/**
 * Separator, optionally with a text label.
 * @param {{ orientation?: "horizontal"|"vertical", label?: string, className?: string }} [options]
 */
export const Divider = ({ orientation = "horizontal", label, className } = {}) =>
  make(h("div", { role: "separator", "aria-orientation": orientation, "aria-label": label, class: ["vui-divider", className] }, label ? h("span", { "aria-hidden": "true" }, label) : null), "divider");
