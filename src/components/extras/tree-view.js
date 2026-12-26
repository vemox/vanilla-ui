import { h } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Tree view (WAI-ARIA tree). Up/Down move, Right opens or enters, Left closes or goes to the parent, Home/End jump,
 * typing a letter jumps, Enter/Space selects.
 * @param {{ label: string, items: {id: string, label: string, children?: object[]}[], expanded?: string[], selected?: string, onSelect?: (id: string, item: {id: string, label: string, children?: object[]}) => void, onToggle?: (id: string, open: boolean) => void }} options
 */
export function TreeView({ label, items = [], expanded = [], selected, onSelect, onToggle } = {}) {
  items ??= [];
  expanded ??= [];
  warnUnless(label, "TreeView without `label` has no accessible name");
  const disposer = new Disposer();
  const open = new Set(expanded);
  const byId = new Map();
  const parents = new Map();
  let chosen = selected ?? null;
  // A flat list with aria-level/setsize/posinset: each item's name is exactly its own text.
  const rows = [];
  const build = (nodes, level, parent) => nodes.forEach((node, i) => {
    byId.set(node.id, node);
    if (parent) parents.set(node.id, parent);
    const branch = Boolean(node.children?.length);
    rows.push(h("li", { role: "treeitem", class: "vui-tree__item", tabindex: "-1", "data-id": node.id, "aria-level": String(level), "aria-setsize": String(nodes.length), "aria-posinset": String(i + 1),
      "aria-expanded": branch ? String(open.has(node.id)) : null, "aria-selected": String(node.id === chosen), style: { "--vui-tree-level": String(level - 1) } },
    h("span", { class: "vui-tree__toggle", "aria-hidden": "true" }, node.children?.length ? AppIcon({ name: "chevron-right" }) : null), node.label));
    if (branch) build(node.children, level + 1, node.id);
  });
  build(items, 1);
  const root = h("ul", { role: "tree", class: "vui-tree", "aria-label": label }, ...rows);
  const all = () => rows;
  const parentOf = (li) => rows.find((x) => x.dataset.id === parents.get(li.dataset.id));
  const reveal = () => rows.forEach((li) => {
    let hidden = false;
    for (let id = parents.get(li.dataset.id); id; id = parents.get(id)) hidden ||= !open.has(id);
    li.hidden = hidden;
  });
  reveal();
  const shown = () => rows.filter((li) => !li.hidden);
  const focusItem = (li) => { if (!li) return; rows.forEach((x) => { x.tabIndex = x === li ? 0 : -1; }); li.focus(); };
  function toggle(li, force) {
    if (!li.hasAttribute("aria-expanded")) return;
    const next = force ?? li.getAttribute("aria-expanded") !== "true";
    li.setAttribute("aria-expanded", String(next));
    if (next) open.add(li.dataset.id); else open.delete(li.dataset.id);
    reveal();
    onToggle?.(li.dataset.id, next);
  }
  function select(li) {
    chosen = li.dataset.id;
    all().forEach((x) => x.setAttribute("aria-selected", String(x === li)));
    onSelect?.(chosen, byId.get(chosen));
  }
  if (rows[0]) (shown().find((li) => li.dataset.id === chosen) ?? rows[0]).tabIndex = 0;
  listen(disposer, root, "click", (event) => {
    const li = event.target.closest("[role=treeitem]");
    if (!li) return;
    focusItem(li);
    if (event.target.closest(".vui-tree__toggle")) return toggle(li);
    toggle(li);
    select(li);
  });
  listen(disposer, root, "keydown", (event) => {
    const li = event.target.closest("[role=treeitem]");
    if (!li || event.ctrlKey || event.metaKey || event.altKey) return;
    const list = shown();
    const i = list.indexOf(li);
    const isOpen = li.getAttribute("aria-expanded");
    if (event.key === "ArrowDown") focusItem(list[i + 1]);
    else if (event.key === "ArrowUp") focusItem(list[i - 1]);
    else if (event.key === "Home") focusItem(list[0]);
    else if (event.key === "End") focusItem(list.at(-1));
    else if (event.key === "ArrowRight") { if (isOpen === "false") toggle(li, true); else if (isOpen === "true") focusItem(list[i + 1]); }
    else if (event.key === "ArrowLeft") { if (isOpen === "true") toggle(li, false); else focusItem(parentOf(li)); }
    else if (event.key === "Enter" || event.key === " ") select(li);
    else if (event.key.length === 1) {
      const letter = event.key.toLowerCase();
      focusItem([...list.slice(i + 1), ...list.slice(0, i)].find((x) => byId.get(x.dataset.id).label.toLowerCase().startsWith(letter)));
    } else return;
    event.preventDefault();
  });
  return defineComponent(root, "tree-view", disposer, {
    getSelected: () => chosen,
    getExpanded: () => [...open],
    expandAll: () => all().forEach((li) => toggle(li, true)),
    collapseAll: () => all().forEach((li) => toggle(li, false)),
  });
}
