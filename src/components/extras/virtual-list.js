import { append, h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";

/**
 * Long list that only renders the rows on screen. Rows have a fixed height.
 * @param {{ label: string, items: any[], rowHeight?: number, height?: number, render?: (item: any, index: number) => any, overscan?: number }} options
 */
export function VirtualList({ label = msg("List"), items = [], rowHeight = 36, height = 288, render = (item) => String(item), overscan = 4 } = {}) {
  items ??= [];
  assertProp(rowHeight > 0 && height > 0, "VirtualList `rowHeight` and `height` must be positive");
  const disposer = new Disposer();
  let data = items;
  let range = "";
  const list = h("div", { role: "list", class: "vui-virtual__list", "aria-label": label });
  const root = h("div", { class: "vui-virtual", tabindex: "0", role: "group", "aria-label": `${label} (scrollable)`, style: { height: `${height}px` } }, list);
  function draw(force = false) {
    const first = Math.max(0, Math.floor(root.scrollTop / rowHeight) - overscan);
    const last = Math.min(data.length, Math.ceil((root.scrollTop + height) / rowHeight) + overscan);
    if (!force && range === `${first}:${last}`) return;
    range = `${first}:${last}`;
    list.style.height = `${data.length * rowHeight}px`;
    list.replaceChildren(...data.slice(first, last).map((item, i) => {
      const row = h("div", { role: "listitem", class: "vui-virtual__row", "aria-setsize": String(data.length), "aria-posinset": String(first + i + 1), style: { top: `${(first + i) * rowHeight}px`, height: `${rowHeight}px` } });
      return append(row, render(item, first + i));
    }));
  }
  listen(disposer, root, "scroll", () => draw(), { passive: true });
  draw(true);
  return defineComponent(root, "virtual-list", disposer, {
    setItems(next) { data = next; draw(true); },
    scrollToIndex(i) { root.scrollTop = clamp(i, 0, Math.max(0, data.length - 1)) * rowHeight; draw(); },
  });
}
