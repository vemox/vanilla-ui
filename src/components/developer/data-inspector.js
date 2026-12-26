/** Explore nested data, search it, copy paths and, when allowed, change it. The input object is never mutated. */
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { copyText, download, safeStringify, toolButton } from "./toolkit.js";

export const typeOf = (value) => (value === null ? "null" : Array.isArray(value) ? "array" : value instanceof Date ? "date" : value instanceof Map ? "map" : value instanceof Set ? "set" : typeof value);
const container = (value) => ["object", "array", "map", "set"].includes(typeOf(value));
const entriesOf = (value) => (value instanceof Map ? [...value].map(([k, v]) => [String(k), v]) : value instanceof Set ? [...value].map((v, i) => [String(i), v]) : Object.entries(value));
/** `["a", 0, "b c"]` → `a[0]["b c"]` */
export const formatPath = (path) => path.reduce((out, part) => (/^\d+$/.test(part) ? `${out}[${part}]` : /^[A-Za-z_$][\w$]*$/.test(part) ? (out ? `${out}.${part}` : part) : `${out}[${JSON.stringify(part)}]`), "");

const PAGE = 100;

/** A copy of `data` with the change applied along `path`; everything else is shared with the original. */
function changedCopy(data, path, change) {
  const clone = (node) => (Array.isArray(node) ? [...node] : { ...node });
  if (!path.length) return change.value;
  const root = clone(data);
  let node = root;
  for (const part of path.slice(0, -1)) node = node[part] = clone(node[part]);
  const last = path.at(-1);
  if (change.remove) {
    if (Array.isArray(node)) node.splice(Number(last), 1);
    else delete node[last];
  } else Object.defineProperty(node, last, { value: change.value, writable: true, enumerable: true, configurable: true }); // "__proto__" stays a plain key
  return root;
}

/** Text typed for a value of a given type; throws when it does not fit. */
function read(text, type) {
  if (type === "string") return text;
  if (type === "number") {
    const n = Number(text);
    if (!text.trim() || Number.isNaN(n)) throw new Error(msg("Enter a number"));
    return n;
  }
  if (type === "boolean") {
    if (text !== "true" && text !== "false") throw new Error(msg("Enter true or false"));
    return text === "true";
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * @param {{ label: string, data: any, editable?: boolean, expandDepth?: number, search?: boolean,
 *   onChange?: (data: any, change: { path: string[], type: "set"|"remove"|"add", value?: any, previous?: any }) => void,
 *   className?: string }} options
 */
export function DataInspector(options) {
  const props = withDefaults({ editable: false, expandDepth: 1, search: true }, options);
  warnUnless(props.label, "DataInspector needs a `label`");
  const disposer = new Disposer();
  let data = props.data;
  let query = "";
  const open = new Set(); // JSON of paths the reader toggled away from the default
  const limits = new Map();
  let editing = null;

  const tree = h("ul", { class: "vui-inspect__tree", "aria-label": props.label });
  const status = h("p", { class: "vui-inspect__status", role: "status" });
  const search = h("input", { type: "search", class: "vui-control vui-inspect__search", placeholder: msg("Search keys and values"), "aria-label": msg("Search keys and values") });
  const root = h("div", { class: ["vui-inspect", props.className] },
    h("div", { class: "vui-inspect__bar" }, props.search ? search : null, h("span", { class: "vui-inspect__spacer" }),
      toolButton(disposer, { action: "copy-all", label: msg("Copy as JSON"), icon: "copy", run: async () => { status.textContent = (await copyText(safeStringify(data, 2))) ? msg("Copied") : msg("Copying is not available"); } }),
      toolButton(disposer, { action: "export", label: msg("Export JSON"), icon: "download", run: () => download("data.json", safeStringify(data, 2), "application/json") })),
    tree, status);

  const isOpen = (id, depth) => (depth < props.expandDepth) !== open.has(id);
  const preview = (value) => {
    const type = typeOf(value);
    if (type === "string") return JSON.stringify(value.length > 200 ? `${value.slice(0, 200)}…` : value);
    if (type === "date") return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
    if (type === "function") return `ƒ ${value.name || "anonymous"}`;
    if (container(value)) return `${type === "array" || type === "set" ? "[" : "{"}${entriesOf(value).length}${type === "array" || type === "set" ? "]" : "}"}`;
    return String(value);
  };
  const hits = (value, key, seen) => {
    if (String(key).toLowerCase().includes(query)) return true;
    if (!container(value)) return preview(value).toLowerCase().includes(query);
    if (seen.has(value)) return false;
    seen.add(value);
    const found = entriesOf(value).some(([k, v]) => hits(v, k, seen));
    seen.delete(value);
    return found;
  };

  function node(value, key, path, depth, seen) {
    const id = JSON.stringify(path);
    const nested = container(value) && !seen.has(value);
    const expanded = nested && (query ? true : isOpen(id, depth));
    // Map and Set members are shown but not rewritten
    const writable = props.editable && ![...seen].some((s) => s instanceof Map || s instanceof Set);
    const actions = h("span", { class: "vui-inspect__actions" },
      h("button", { type: "button", class: "vui-dev__button", "data-act": "copy", "aria-label": msg("Copy {name}", { name: key }), title: msg("Copy value") }, AppIcon({ name: "copy" })),
      path.length ? h("button", { type: "button", class: "vui-dev__button", "data-act": "path", "aria-label": msg("Copy path of {name}", { name: key }), title: msg("Copy path") }, AppIcon({ name: "link" })) : null,
      writable && (typeOf(value) === "object" || typeOf(value) === "array") ? h("button", { type: "button", class: "vui-dev__button", "data-act": "add", "aria-label": msg("Add to {name}", { name: key }), title: msg("Add property") }, AppIcon({ name: "plus" })) : null,
      writable && path.length ? h("button", { type: "button", class: "vui-dev__button", "data-act": "remove", "aria-label": msg("Remove {name}", { name: key }), title: msg("Remove") }, AppIcon({ name: "trash" })) : null);
    let valueNode;
    if (editing === id) {
      valueNode = h("form", { class: "vui-inspect__form" },
        h("input", { class: "vui-control vui-inspect__input", "aria-label": msg("New value of {name}", { name: key }), value: typeOf(value) === "string" ? value : String(value), spellcheck: "false" }),
        h("button", { type: "submit", class: "vui-dev__button", "aria-label": msg("Save") }, AppIcon({ name: "check" })));
    } else if (writable && !container(value) && !["function", "date", "symbol", "bigint"].includes(typeOf(value))) {
      valueNode = h("button", { type: "button", class: "vui-inspect__value", "data-act": "edit", "data-type": typeOf(value), "aria-label": msg("Edit {name}: {value}", { name: key, value: preview(value) }) }, preview(value));
    } else valueNode = h("span", { class: "vui-inspect__value", "data-type": typeOf(value) }, seen.has(value) ? "[circular]" : preview(value));

    const toggle = nested
      ? h("button", { type: "button", class: "vui-inspect__toggle", "data-act": "toggle", "aria-expanded": String(expanded), "aria-label": msg("Toggle {name}", { name: key }) }, AppIcon({ name: "chevron-right" }))
      : h("span", { class: "vui-inspect__toggle" });
    const item = h("li", { class: "vui-inspect__node", "data-path": id },
      h("div", { class: "vui-inspect__row" }, toggle, h("span", { class: "vui-inspect__key" }, key), h("span", { class: "vui-inspect__type" }, typeOf(value)), valueNode, actions));
    if (expanded) {
      const next = new Set(seen).add(value);
      const all = entriesOf(value);
      const shown = query ? all.filter(([k, v]) => String(key).toLowerCase().includes(query) || hits(v, k, new Set([value]))) : all;
      const limit = limits.get(id) ?? PAGE;
      item.append(h("ul", { class: "vui-inspect__children" },
        shown.slice(0, limit).map(([k, v]) => node(v, k, [...path, k], depth + 1, next)),
        shown.length > limit ? h("li", {}, h("button", { type: "button", class: "vui-inspect__more", "data-act": "more" }, msg("Show {count} more", { count: Math.min(PAGE, shown.length - limit) }))) : null));
    }
    return item;
  }

  function render(focus) {
    const matches = !query || hits(data, "data", new Set());
    tree.replaceChildren(matches ? node(data, "data", [], 0, new Set()) : h("li", { class: "vui-inspect__empty" }, msg("Nothing matches")));
    if (focus) {
      const item = [...tree.querySelectorAll("[data-path]")].find((li) => li.dataset.path === focus[0]);
      (item?.querySelector(`:scope > .vui-inspect__row ${focus[1]}`) ?? item?.querySelector("button"))?.focus();
    }
  }
  const at = (path) => path.reduce((value, part) => (value instanceof Map ? [...value].find(([k]) => String(k) === part)?.[1] : value instanceof Set ? [...value][Number(part)] : value[part]), data);
  function commit(path, change, type) {
    const previous = type === "add" ? undefined : at(path);
    data = changedCopy(data, path, change);
    render([JSON.stringify(type === "remove" ? path.slice(0, -1) : path), "button"]);
    props.onChange?.(data, { path, type, value: change.value, previous });
  }

  listen(disposer, tree, "click", async (event) => {
    const button = /** @type {Element} */ (event.target).closest("[data-act]");
    if (!button) return;
    const item = button.closest("[data-path]");
    const id = item.getAttribute("data-path");
    const path = JSON.parse(id);
    const act = button.getAttribute("data-act");
    if (act === "toggle") {
      if (open.has(id)) open.delete(id);
      else open.add(id);
      render([id, '[data-act="toggle"]']);
    } else if (act === "more") {
      limits.set(id, (limits.get(id) ?? PAGE) + PAGE);
      render([id, "button"]);
    } else if (act === "copy" || act === "path") {
      const value = at(path);
      const text = act === "path" ? formatPath(path) : typeof value === "string" ? value : safeStringify(value, 2) ?? String(value);
      status.textContent = (await copyText(text)) ? msg("Copied") : msg("Copying is not available");
    } else if (act === "edit") {
      editing = id;
      render();
      tree.querySelector(".vui-inspect__input").select();
    } else if (act === "remove") commit(path, { remove: true }, "remove");
    else if (act === "add") {
      const target = at(path);
      let key = String(Array.isArray(target) ? target.length : "key");
      for (let n = 2; !Array.isArray(target) && Object.hasOwn(target, key); n++) key = `key${n}`;
      if (!isOpen(id, path.length)) open.has(id) ? open.delete(id) : open.add(id);
      const child = [...path, key];
      data = changedCopy(data, child, { value: "" });
      editing = JSON.stringify(child);
      render();
      tree.querySelector(".vui-inspect__input").focus();
      props.onChange?.(data, { path: child, type: "add", value: "" });
    }
  });
  listen(disposer, tree, "submit", (event) => {
    event.preventDefault();
    const item = /** @type {Element} */ (event.target).closest("[data-path]");
    const path = JSON.parse(item.getAttribute("data-path"));
    const current = at(path);
    let value;
    try {
      value = read(event.target.querySelector("input").value, current === "" ? "any" : typeOf(current));
    } catch (failure) {
      status.textContent = failure.message;
      return;
    }
    editing = null;
    status.textContent = "";
    commit(path, { value }, "set");
  });
  listen(disposer, tree, "keydown", (event) => {
    if (event.key !== "Escape" || !editing) return;
    event.preventDefault();
    event.stopPropagation();
    const id = editing;
    editing = null;
    status.textContent = "";
    render([id, '[data-act="edit"]']);
  });
  listen(disposer, search, "input", () => { query = search.value.trim().toLowerCase(); render(); });
  render();

  return defineComponent(root, "data-inspector", disposer, {
    getData: () => data,
    setData(next) {
      data = next;
      editing = null;
      render();
    },
    search(text) {
      search.value = text;
      query = text.trim().toLowerCase();
      render();
    },
    expandAll() {
      props.expandDepth = 50;
      open.clear();
      render();
    },
    collapseAll() {
      props.expandDepth = 1;
      open.clear();
      render();
    },
  });
}
