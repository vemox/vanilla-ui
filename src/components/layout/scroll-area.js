import { h } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { content, make } from "./layout-shared.js";

/**
 * Keyboard-scrollable region.
 * @param {{ children?: any, label?: string, maxHeight?: string, className?: string }} [options]
 */
export function ScrollArea({ children, label, maxHeight = "16rem", className } = {}) {
  warnUnless(label, "ScrollArea without `label` has no accessible name");
  return make(content(h("div", { role: "region", tabindex: "0", "aria-label": label, class: ["vui-scroll", className], style: { maxHeight } }), children), "scroll-area");
}
