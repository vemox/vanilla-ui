import { h } from "../../core/element.js";
import { content, make } from "./layout-shared.js";

/**
 * Centered max-width wrapper. size: sm | md | lg | xl | full
 * @param {{ children?: any, size?: import("../../types.js").Size|"xl"|"full", className?: string }} [options]
 */
export const Container = ({ children, size = "lg", className } = {}) => make(content(h("div", { class: ["vui-container", className], "data-size": size }), children), "container");
