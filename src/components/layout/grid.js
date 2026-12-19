import { h } from "../../core/element.js";
import { content, length, make } from "./layout-shared.js";

/**
 * Responsive grid: fixed `columns`, or as many `minColumnWidth` columns as fit.
 * @param {{ children?: any, columns?: number, minColumnWidth?: string, gap?: number|string, className?: string }} [options]
 */
export const Grid = ({ children, columns, minColumnWidth = "16rem", gap = 4, className } = {}) =>
  make(content(h("div", { class: ["vui-grid", className], style: { "--vui-gap": length(gap), gridTemplateColumns: columns ? `repeat(${columns}, minmax(0, 1fr))` : `repeat(auto-fill, minmax(min(${minColumnWidth}, 100%), 1fr))` } }), children), "grid");
