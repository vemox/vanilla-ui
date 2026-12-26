import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { link } from "./navigation-shared.js";

/**
 * Breadcrumb trail. The last item is the current page. With `maxItems` the middle collapses behind an expand button.
 * @param {{ items?: { label: string, href?: string, icon?: string|Node, badge?: string|number, id?: string, items?: any[] }[], label?: string, maxItems?: number, onNavigate?: (item: any, event: Event) => void, className?: string }} [options]
 */
export function Breadcrumbs({ items = [], label = msg("Breadcrumb"), maxItems, onNavigate, className } = {}) {
  items ??= [];
  const disposer = new Disposer();
  const list = h("ol", { class: "vui-breadcrumbs__list" });
  const root = h("nav", { "aria-label": label, class: ["vui-breadcrumbs", className] }, list);
  let all = items;
  let expanded = false;
  function render() {
    const collapse = !expanded && maxItems >= 2 && all.length > maxItems;
    const visible = collapse ? [all[0], null, ...all.slice(all.length - (maxItems - 1))] : all;
    list.replaceChildren(...visible.map((item, i) => {
      if (!item) return h("li", {}, h("button", { type: "button", class: "vui-breadcrumbs__more", "aria-label": msg("Show all levels") }, "…"));
      const last = i === visible.length - 1;
      return h("li", {}, last ? h("span", { "aria-current": "page" }, item.label) : link({ ...item, current: false }, { "data-index": String(all.indexOf(item)) }));
    }));
  }
  listen(disposer, list, "click", (event) => {
    if (event.target.closest(".vui-breadcrumbs__more")) { expanded = true; render(); list.querySelectorAll("a")[1]?.focus(); return; }
    const a = event.target.closest("a[data-index]");
    if (a) onNavigate?.(all[Number(a.dataset.index)], event);
  });
  render();
  return defineComponent(root, "breadcrumbs", disposer, { setItems(next) { all = next; expanded = false; render(); } });
}
