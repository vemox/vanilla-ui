import { append, h } from "../../core/element.js";
import { make } from "./content-shared.js";

/**
 * Description list of label/value pairs.
 * @param {{ items?: { label: string, value: any }[], layout?: "inline"|"stacked", className?: string }} [options]
 */
export function KeyValue({ items = [], layout = "inline", className } = {}) {
  items ??= [];
  const root = h("dl", { class: ["vui-kv", className], "data-layout": layout });
  const setItems = (next) => root.replaceChildren(...next.map(({ label, value }) => h("div", { class: "vui-kv__row" }, h("dt", {}, label), append(h("dd", {}), value ?? "—"))));
  setItems(items);
  return make(root, "key-value", { setItems });
}
