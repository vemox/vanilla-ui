import { h } from "../../core/element.js";
import { content, length, make } from "./layout-shared.js";

/**
 * Flex stack. gap is in 0.25rem steps (or any CSS length).
 * @param {{ children?: any, direction?: "column"|"row", gap?: number|string, align?: string, justify?: string, wrap?: boolean, className?: string }} [options]
 */
export const Stack = ({ children, direction = "column", gap = 4, align, justify, wrap = false, className } = {}) =>
  make(content(h("div", { class: ["vui-stack", className], style: { "--vui-gap": length(gap), flexDirection: direction, alignItems: align, justifyContent: justify, flexWrap: wrap ? "wrap" : null } }), children), "stack");
