import { h } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Expandable view of JSON-like data. All keys and values are inserted as text.
 * @param {{ data: any, label?: string, expandDepth?: number }} options
 */
export function JsonViewer({ data, label = msg("JSON"), expandDepth = 1 } = {}) {
  warnUnless(label, "JsonViewer without `label` has no accessible name");
  const scalar = (value) => h("span", { class: "vui-json__value", "data-type": value === null ? "null" : typeof value }, typeof value === "string" ? JSON.stringify(value) : String(value));
  const key = (name) => (name == null ? null : h("span", { class: "vui-json__key" }, `${name}: `));
  function node(value, name, depth, seen) {
    if (value === null || typeof value !== "object") return h("div", { class: "vui-json__line" }, key(name), scalar(value));
    if (seen.has(value)) return h("div", { class: "vui-json__line" }, key(name), "[circular]");
    const array = Array.isArray(value);
    const entries = Object.entries(value);
    const summary = `${msg(array ? "Array" : "Object")} (${entries.length})`;
    const next = new Set(seen).add(value);
    const body = h("div", { class: "vui-json__body" });
    const details = h("details", { class: "vui-json__node" }, h("summary", {}, key(name), summary), body);
    // children are built the first time a branch opens, so large data stays cheap
    const fill = () => { if (!body.childElementCount) body.append(...entries.map(([k, v]) => node(v, k, depth + 1, next))); };
    details.addEventListener("toggle", () => { if (details.open) fill(); });
    if (depth < expandDepth) { details.open = true; fill(); }
    return details;
  }
  const root = h("div", { class: "vui-json", role: "region", tabindex: "0", "aria-label": label }, node(data, null, 0, new Set()));
  return defineComponent(root, "json-viewer", new Disposer(), {});
}
