import { h } from "../../core/element.js";
import { content, make } from "./layout-shared.js";

/**
 * Keeps its single child at a fixed ratio, e.g. "16/9".
 * @param {{ children?: any, ratio?: string, className?: string }} [options]
 */
export const AspectRatio = ({ children, ratio = "16/9", className } = {}) => make(content(h("div", { class: ["vui-ratio", className], style: { aspectRatio: ratio } }), children), "aspect-ratio");
