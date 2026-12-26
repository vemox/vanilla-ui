import { append, h } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Cards of different heights packed into columns. Reading order runs down each column.
 * @param {{ items: any[], columnWidth?: string, gap?: string, className?: string }} options
 */
export function Masonry({ items = [], columnWidth = "14rem", gap = "1rem", className } = {}) {
  items ??= [];
  const root = h("div", { class: ["vui-masonry", className], style: { columnWidth, columnGap: gap, "--vui-masonry-gap": gap } });
  const add = (item) => root.append(append(h("div", { class: "vui-masonry__item" }), item));
  items.forEach(add);
  return defineComponent(root, "masonry", new Disposer(), { addItem: add });
}
