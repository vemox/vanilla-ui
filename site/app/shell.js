/*
 * The frame around every page: skip link, top bar, sidebar (desktop) or drawer (phone), main area and the
 * page outline rail. Built from the kit itself: Drawer, IconButton, ThemeSwitcher (scheme.js), CommandPalette, ScrollProgress.
 */
import { href } from "./router.js";
import { search, emptyResults } from "./search.js";
import { GROUP_ICONS, PAGE_ICONS } from "./header.js";

const GROUPS_KEY = "vui-docs:groups";

function readGroups() {
  try { const value = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "{}"); return value && typeof value === "object" ? value : {}; } catch { return {}; }
}
function writeGroups(state) {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify(state)); } catch { /* the state lives for this visit only */ }
}

export const isMac = () => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? "") || /Mac OS X/.test(globalThis.navigator?.userAgent ?? "");

/**
 * The navigation list: filter field, overview link, guides and one collapsible group per category.
 * Two of these exist at a time at most (the sidebar and the phone drawer); they share the collapse state.
 */
export function createNav(lib, catalog, index, { onNavigate, onSearchShortcut } = {}) {
  const { h, AppIcon } = lib;
  const groups = readGroups();
  const items = [];
  const link = (entry, label, icon) => {
    const a = h("a", { class: "site-nav__link", href: entry.href, "data-key": entry.key }, icon ? AppIcon({ name: icon, size: 16, className: "site-nav__icon" }) : null, h("span", { class: "site-nav__label" }, label));
    items.push({ key: entry.key, a });
    return a;
  };
  const keyOf = (kind, name) => `${kind}:${name}`;
  const entryOf = new Map(index.map((e) => [e.key, e]));

  const field = h("input", { type: "search", class: "site-nav__search", placeholder: "Filter this list", "aria-label": "Search components", autocomplete: "off", spellcheck: "false" });
  const searchBox = h("div", { class: "site-nav__searchbox" }, AppIcon({ name: "search", size: 16, className: "site-nav__searchicon" }), field);
  const status = h("p", { class: "site-nav__status", role: "status", hidden: true });

  const section = (id, title, count, icon, children) => {
    const open = groups[id] !== false;
    const listId = `site-nav-${id.replace(/\W+/g, "-")}`;
    const toggle = h("button", { type: "button", class: "site-nav__group-toggle", "aria-expanded": String(open), "aria-controls": listId },
      AppIcon({ name: icon, size: 16, className: "site-nav__icon" }), h("span", { class: "site-nav__title" }, title), count == null ? null : h("span", { class: "site-nav__count" }, String(count)), AppIcon({ name: "chevron-down", size: 14, className: "site-nav__chevron" }));
    const list = h("ul", { id: listId, class: "site-nav__list", role: "list" }, children.map((child) => h("li", {}, child)));
    const wrap = h("div", { class: "site-nav__collapse" }, list);
    const group = h("section", { class: "site-nav__group", "data-group": id, "data-open": open ? "" : null }, toggle, wrap);
    toggle.addEventListener("click", () => {
      const next = !group.hasAttribute("data-open");
      group.toggleAttribute("data-open", next);
      toggle.setAttribute("aria-expanded", String(next));
      groups[id] = next;
      writeGroups(groups);
    });
    return group;
  };

  const overview = h("ul", { class: "site-nav__list site-nav__top", role: "list" },
    h("li", {}, link({ key: "page:landing", href: href("landing") }, "Overview", "home")),
    catalog.pages.map((p) => h("li", {}, link(entryOf.get(keyOf("page", p.id)), p.title, PAGE_ICONS[p.id]))));
  const sections = [
    section("guides", "Guides", null, "file-text", catalog.guides.map((g) => link(entryOf.get(keyOf("guide", g.id)), g.title))),
    ...catalog.groups.map((g) => section(g.category, g.category, g.items.length, GROUP_ICONS[g.category] ?? "circle", g.items.map((c) => link(entryOf.get(keyOf("component", c.name)), c.title)))),
  ];
  const nav = h("nav", { class: "site-nav__tree", "aria-label": "Components and guides" }, overview, sections);
  const root = h("div", { class: "site-nav" }, searchBox, status, nav);

  let filtered = null;
  function applyFilter() {
    const query = field.value.trim();
    if (!query) {
      filtered = null;
      root.removeAttribute("data-filtering");
      for (const item of items) item.a.parentElement.hidden = false;
      for (const group of sections) group.hidden = false;
      status.hidden = true;
      return;
    }
    const found = search(index.filter((e) => e.kind !== "utility"), query);
    filtered = found;
    const keys = new Set(found.map((e) => e.key));
    root.setAttribute("data-filtering", "");
    for (const item of items) item.a.parentElement.hidden = !keys.has(item.key);
    for (const group of sections) group.hidden = !group.querySelector("li:not([hidden])");
    status.hidden = false;
    status.textContent = found.length ? `${found.length} ${found.length === 1 ? "match" : "matches"}` : "No components match. Try the export name, like DataTable.";
  }
  field.addEventListener("input", applyFilter);
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && filtered?.length) {
      event.preventDefault();
      location.hash = filtered[0].href;
      onNavigate?.(filtered[0]);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      visibleLinks()[0]?.focus();
    } else if (event.key === "Escape" && field.value) {
      event.preventDefault();
      field.value = "";
      applyFilter();
    }
  });
  const visibleLinks = () => [...nav.querySelectorAll("a")].filter((a) => !a.closest("li[hidden], section[hidden]")
    && (root.hasAttribute("data-filtering") || !a.closest(".site-nav__group:not([data-open])")));
  nav.addEventListener("keydown", (event) => {
    const links = visibleLinks();
    const at = links.indexOf(/** @type {any} */ (document.activeElement));
    if (at < 0) return;
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: links.length - 1 }[event.key];
    if (go === undefined) return;
    event.preventDefault();
    if (go < 0) field.focus();
    else links[Math.min(go, links.length - 1)]?.focus();
  });
  nav.addEventListener("click", (event) => {
    const a = /** @type {Element} */ (event.target).closest("a");
    if (a) onNavigate?.(entryOf.get(a.dataset.key));
  });
  root.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && document.activeElement === field) onSearchShortcut?.();
  });

  function setCurrent(key) {
    for (const item of items) {
      const on = item.key === key;
      if (on) {
        item.a.setAttribute("aria-current", "page");
        const group = item.a.closest(".site-nav__group");
        if (group && !group.hasAttribute("data-open")) { group.setAttribute("data-open", ""); group.querySelector(".site-nav__group-toggle").setAttribute("aria-expanded", "true"); }
      } else item.a.removeAttribute("aria-current");
    }
  }
  function reveal() {
    const current = nav.querySelector("[aria-current=page]");
    if (!current) return;
    const scroller = root.closest(".site-sidebar__scroll, .vui-dialog__body") ?? root.parentElement;
    if (!scroller) return;
    const a = current.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    if (a.top < s.top + 48 || a.bottom > s.bottom - 16) scroller.scrollTop += a.top - s.top - s.height / 3;
  }
  return { root, field, setCurrent, reveal, items };
}

/** Command palette over the shared index: ranked results, recent picks and featured pages on an empty query. */
export function createPalette(lib, index, recent) {
  const { CommandPalette } = lib;
  const commandOf = (entry, group) => ({ id: entry.key, label: entry.label, group, hint: entry.kind === "component" ? entry.group : entry.kind === "utility" ? "Utility" : entry.kind === "guide" ? "Guide" : "Page", entry });
  const filter = (query, _all) => {
    if (!query.trim()) {
      const { recent: picks, featured } = emptyResults(index, recent.list());
      return [...picks.map((e) => commandOf(e, "Recent")), ...featured.map((e) => commandOf(e, "Featured"))];
    }
    return search(index, query, 40).map((e) => commandOf(e, "Results"));
  };
  return CommandPalette({
    label: "Search the documentation",
    placeholder: "Search components, guides and helpers",
    commands: index.map((e) => commandOf(e, "")),
    filter,
    onSelect: (command) => {
      recent.push(command.entry.key);
      location.hash = command.entry.href;
    },
  });
}
