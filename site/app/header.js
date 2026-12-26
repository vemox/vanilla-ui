/*
 * The site menu, shared by the landing's floating bar and the docs top bar: links with a highlight that glides behind them, and
 * two panels (component groups, guides) that open on hover, on click of the arrow and from the keyboard.
 */
import { href } from "./router.js";

export const GROUP_ICONS = { Actions: "play", Inputs: "edit", Selection: "check", "Dates and time": "calendar", Files: "folder", "Data display": "table", Developer: "terminal", Editors: "file-text", Media: "image",
  Navigation: "chevrons-right", Overlays: "layers", Feedback: "bell", Layout: "layout-dashboard", Content: "quote", Motion: "activity" };
export const GUIDE_ICONS = { install: "download", imports: "next", architecture: "grid", configuration: "settings", theming: "palette", tokens: "key", transitions: "repeat", animation: "activity", forms: "edit", accessibility: "users" };
export const PAGE_ICONS = { icons: "star", utilities: "code", studio: "palette", changelog: "clock" };

/** Which menu entry a page belongs to. */
const sectionOf = (key) => (key.startsWith("component:") ? "components" : key.startsWith("guide:") || ["page:utilities", "page:changelog"].includes(key) ? "guides" : key === "page:icons" ? "icons" : key === "page:studio" ? "studio" : "");

/** @returns {{ list: HTMLElement, panel: HTMLElement, setCurrent(key: string): void, destroy(): void }} put `list` in the bar and `panel` last in it */
export function createMenu(lib, catalog, { className } = {}) {
  const { h, AppIcon } = lib;
  const first = catalog.byName.get("Button").href;
  const row = ({ url, icon, title, text, count }) => h("a", { class: "hd-card", href: url }, h("span", { class: "hd-card__icon" }, AppIcon({ name: icon, size: 16 })), h("span", { class: "hd-card__body" }, h("span", { class: "hd-card__title" }, title, count ? h("span", { class: "hd-card__count", "aria-hidden": "true" }, String(count)) : null), h("span", { class: "hd-card__text" }, text)));
  const sheets = {
    components: h("div", { class: "hd-sheet" },
      h("div", { class: "hd-sheet__grid hd-sheet__grid--3" }, catalog.groups.map((g) => row({ url: g.items[0].href, icon: GROUP_ICONS[g.category] ?? "circle", title: g.category, count: g.items.length, text: g.items.slice(0, 3).map((c) => c.title).join(", ") }))),
      h("p", { class: "hd-sheet__foot" }, h("span", {}, `${catalog.components.length} components in ${catalog.groups.length} groups`), h("a", { href: href("studio") }, "Style them in the theme studio", AppIcon({ name: "arrow-right", size: 14 })))),
    guides: h("div", { class: "hd-sheet" },
      h("div", { class: "hd-sheet__grid hd-sheet__grid--3" }, catalog.guides.map((g) => row({ url: g.href, icon: GUIDE_ICONS[g.id] ?? "file-text", title: g.title, text: g.description })), row({ url: href("utilities"), icon: PAGE_ICONS.utilities, title: "Utilities", text: `${catalog.utilities.length} helper functions.` }), row({ url: href("changelog"), icon: PAGE_ICONS.changelog, title: "Changelog", text: "What changed in every version." }))),
  };
  const panel = h("div", { class: "hd-panel", hidden: true }, Object.values(sheets));
  const glow = h("span", { class: "hd-glow", "aria-hidden": "true" });
  const entries = [["components", "Components", first], ["guides", "Guides", "#/guides/install"], ["icons", "Icons", href("icons")], ["studio", "Theme studio", href("studio")]];
  const items = new Map();
  let openId = "";
  let timer = 0;

  const list = h("ul", { class: `hd-links${className ? ` ${className}` : ""}`, role: "list" }, entries.map(([id, label, url]) => {
    const a = h("a", { href: url, class: "hd-link" }, label);
    const arrow = sheets[id] ? h("button", { type: "button", class: "hd-arrow", "aria-expanded": "false", "aria-label": `${label} menu` }, AppIcon({ name: "chevron-down", size: 14 })) : null;
    const li = h("li", { class: "hd-item", "data-menu": arrow ? "" : null }, a, arrow);
    items.set(id, { li, a, arrow });
    li.addEventListener("pointerenter", (event) => { if (event.pointerType === "touch") return; slide(li); plan(sheets[id] ? id : "", openId ? 60 : 140); });
    arrow?.addEventListener("click", () => { clearTimeout(timer); show(openId === id && arrow.getAttribute("aria-expanded") === "true" && !arrow.dataset.hover ? "" : id, true); delete arrow.dataset.hover; });
    li.addEventListener("focusin", () => slide(li));
    return li;
  }));
  list.prepend(h("li", { class: "hd-glow__slot", "aria-hidden": "true", role: "presentation" }, glow));

  function slide(li) {
    const from = list.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    if (!glow.hasAttribute("data-on")) { glow.style.transition = "none"; }
    glow.style.width = `${r.width}px`;
    glow.style.transform = `translateX(${r.left - from.left}px)`;
    if (!glow.hasAttribute("data-on")) { void glow.offsetWidth; glow.style.transition = ""; }
    glow.setAttribute("data-on", "");
  }
  const rest = () => glow.removeAttribute("data-on");
  /** Open by hover only after a short stay, close only after a short absence: crossing the bar opens nothing. */
  function plan(id, wait) { clearTimeout(timer); timer = setTimeout(() => { show(id); if (id) items.get(id).arrow.dataset.hover = ""; }, wait); }
  function show(id) {
    if (id === openId) return;
    openId = id;
    panel.hidden = !id;
    for (const [key, sheet] of Object.entries(sheets)) sheet.hidden = key !== id;
    for (const [key, { arrow }] of items) { arrow?.setAttribute("aria-expanded", String(key === id)); if (key !== id && arrow) delete arrow.dataset.hover; }
    if (!id) rest();
  }
  const zone = (event) => list.contains(event.target) || panel.contains(event.target);
  list.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") { plan("", 220); if (!openId) rest(); } });
  panel.addEventListener("pointerenter", () => clearTimeout(timer));
  panel.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") plan("", 220); });
  const onDown = (event) => { if (openId && !zone(event)) show(""); };
  const onKey = (event) => {
    if (event.key !== "Escape" || !openId) return;
    const { arrow } = items.get(openId);
    if (panel.contains(document.activeElement)) arrow.focus();
    clearTimeout(timer);
    show("");
  };
  list.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown") return;
    const id = [...items].find(([, item]) => item.li.contains(/** @type {Node} */ (event.target)))?.[0];
    if (!id || !sheets[id]) return;
    event.preventDefault();
    show(id);
    sheets[id].querySelector("a").focus();
  });
  panel.addEventListener("keydown", (event) => {
    const links = [...sheets[openId].querySelectorAll("a")];
    const at = links.indexOf(/** @type {any} */ (document.activeElement));
    const go = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: links.length - 1 }[event.key];
    if (at < 0 || go === undefined) return;
    event.preventDefault();
    if (go < 0) items.get(openId).arrow.focus();
    else links[Math.min(go, links.length - 1)].focus();
  });
  const onFocus = (event) => { if (openId && !zone(event)) show(""); if (!list.contains(event.target)) { if (!openId) rest(); } };
  const onHash = () => { clearTimeout(timer); show(""); };
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("keydown", onKey);
  document.addEventListener("focusin", onFocus);
  window.addEventListener("hashchange", onHash);
  // a link to the page that is already open changes no address: close the panel all the same
  panel.addEventListener("click", (event) => { if (/** @type {Element} */ (event.target).closest("a")) onHash(); });

  return {
    list, panel,
    setCurrent(key) { const id = sectionOf(key); for (const [name, { a }] of items) { if (name === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); } },
    destroy() {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("hashchange", onHash);
    },
  };
}
