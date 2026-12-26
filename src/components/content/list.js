import { append, h } from "../../core/element.js";
import { Disposer } from "../../core/lifecycle.js";
import { make } from "./content-shared.js";

/**
 * Rows with title, description, leading and trailing content. A row is a link (href) or a button (onClick) when interactive.
 * @param {{ items?: { title: string, description?: string, meta?: string, leading?: any, trailing?: any, href?: string, onClick?: (event: Event) => void }[], label?: string, className?: string }} [options]
 */
export function List({ items = [], label, className } = {}) {
  items ??= [];
  const disposer = new Disposer();
  const root = h("ul", { class: ["vui-list", className], "aria-label": label });
  function setItems(next) {
    root.replaceChildren(...next.map((item) => {
      const tag = item.href ? "a" : item.onClick ? "button" : "div";
      const row = h(tag, { class: "vui-list__row", href: item.href, type: tag === "button" ? "button" : null });
      if (item.leading) append(row, h("span", { class: "vui-list__leading" }, item.leading));
      row.append(h("span", { class: "vui-list__text" }, h("span", { class: "vui-list__title" }, item.title), item.description ? h("span", { class: "vui-list__description" }, item.description) : ""));
      if (item.meta) append(row, h("span", { class: "vui-list__meta" }, item.meta));
      if (item.onClick) row.addEventListener("click", item.onClick);
      return h("li", {}, row);
    }));
  }
  setItems(items);
  return make(root, "list", { setItems }, disposer);
}
