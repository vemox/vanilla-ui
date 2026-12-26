import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import { OverflowMenu } from "../overlays/menu.js";
import { safeUrl } from "../editor/url.js";
import { nodes } from "./shared.js";

/** Watch an element's width; returns nothing, cleans up with the disposer. */
function onWidth(disposer, el, fn) {
  if (typeof ResizeObserver !== "function") return;
  let last = -1;
  const ro = new ResizeObserver(([entry]) => { const w = Math.round(entry.contentRect.width); if (w !== last) { last = w; fn(w); } });
  ro.observe(el);
  disposer.add(() => ro.disconnect());
}

/**
 * The site's main navigation bar: brand, links and actions. The link of the page being shown gets aria-current="page". When the links
 * do not fit (measured), they fold into a "Menu" disclosure button that opens them as a list under the bar; Escape or choosing a link
 * closes it and focus goes back to the button. Only safe addresses are linked.
 * @param {{ label: string, brand?: any, brandHref?: string, items: { label: string, href: string, current?: boolean }[], actions?: any,
 *   menuLabel?: string, onNavigate?: (item: object, event: MouseEvent) => void, className?: string }} options
 */
export function Navbar(options) {
  const props = withDefaults({ items: [] }, options);
  warnUnless(props.label, "Navbar needs a `label` (it names the navigation landmark)");
  const disposer = new Disposer();
  const listId = uid("navbar");
  const list = h("ul", { id: listId, class: "vui-navbar__links" });
  const toggle = h("button", { type: "button", class: "vui-navbar__toggle", "aria-expanded": "false", "aria-controls": listId, hidden: true },
    AppIcon({ name: "menu" }), h("span", {}, ""));
  const brand = h("div", { class: "vui-navbar__brand" });
  const actions = h("div", { class: "vui-navbar__actions" });
  const root = h("nav", { class: ["vui-navbar", props.className].filter(Boolean).join(" ") }, brand, toggle, list, actions);
  let collapsed = false;
  let open = false;
  const setOpen = (next, restore = false) => {
    open = Boolean(next) && collapsed;
    root.dataset.open = String(open);
    toggle.setAttribute("aria-expanded", String(open));
    if (!open && restore) toggle.focus();
  };
  function fit() {
    root.dataset.collapsed = "false";
    toggle.hidden = true;
    collapsed = false;
    const room = root.clientWidth - brand.offsetWidth - actions.offsetWidth - 32;
    collapsed = root.clientWidth > 0 && list.scrollWidth > room;
    root.dataset.collapsed = String(collapsed);
    toggle.hidden = !collapsed;
    if (!collapsed) setOpen(false);
  }
  function render() {
    root.setAttribute("aria-label", props.label ?? msg("Main"));
    toggle.lastChild.textContent = props.menuLabel ?? msg("Menu");
    const href = safeUrl(props.brandHref);
    brand.replaceChildren(...(props.brand == null ? [] : href ? [h("a", { href, class: "vui-navbar__home" }, ...nodes(props.brand))] : nodes(props.brand)));
    list.replaceChildren(...props.items.map((item) => {
      const url = safeUrl(item.href);
      const link = h("a", { class: "vui-navbar__link", href: url ?? undefined, "aria-current": item.current ? "page" : undefined }, item.label);
      link.addEventListener("click", (event) => { props.onNavigate?.(item, event); setOpen(false); });
      return h("li", {}, link);
    }));
    actions.replaceChildren(...nodes(props.actions));
    requestAnimationFrame(fit);
  }
  listen(disposer, toggle, "click", () => setOpen(!open));
  listen(disposer, root, "keydown", (event) => { if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false, true); } });
  listen(disposer, document, "pointerdown", (event) => { if (open && !root.contains(/** @type {Node} */ (event.target))) setOpen(false); });
  onWidth(disposer, root, fit);
  render();
  return defineComponent(root, "navbar", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** Mark the link with this href as the current page. */
    setCurrent(href) { props.items = props.items.map((item) => ({ ...item, current: item.href === href })); render(); },
    isCollapsed: () => collapsed,
    isOpen: () => open,
    setOpen: (next) => setOpen(next),
    fit,
  });
}

/**
 * The bar at the top of an app screen: an optional navigation button (it opens your drawer or sidebar and reflects `navigationOpen`),
 * the screen title and actions. Actions that do not fit the width (measured) move into a "More actions" menu, keeping their order.
 * @param {{ title: any, actions?: { label: string, icon: string, onSelect: () => void, disabled?: boolean }[], onNavigation?: () => void,
 *   navigationLabel?: string, navigationControls?: string, navigationOpen?: boolean, sticky?: boolean, className?: string }} options
 */
export function AppBar(options) {
  const props = withDefaults({ actions: [], sticky: true }, options);
  const disposer = new Disposer();
  const titleId = uid("appbar");
  const nav = h("div", { class: "vui-app-bar__nav" });
  const title = h("div", { id: titleId, class: "vui-app-bar__title" });
  const visible = h("div", { class: "vui-app-bar__actions" });
  const root = h("header", { class: ["vui-app-bar", props.className].filter(Boolean).join(" ") }, nav, title, visible);
  let shown = Infinity;
  let overflow = null;
  function buildActions() {
    overflow?.destroy?.();
    overflow = null;
    const list = props.actions ?? [];
    const keep = list.slice(0, shown);
    const rest = list.slice(shown);
    const buttons = keep.map((action) => {
      const b = IconButton({ icon: action.icon, label: action.label, variant: "ghost", onClick: () => action.onSelect?.() });
      b.disabled = Boolean(action.disabled);
      return b;
    });
    if (rest.length) {
      overflow = OverflowMenu({ label: msg("More actions"), items: rest.map((action) => ({ label: action.label, icon: action.icon, disabled: action.disabled, onSelect: () => action.onSelect?.() })) });
      buttons.push(overflow);
    }
    visible.replaceChildren(...buttons);
  }
  function fit() {
    const total = (props.actions ?? []).length;
    shown = total;
    buildActions();
    if (!root.clientWidth) return; // not laid out (hidden, or not in the page yet): show everything
    const room = () => root.clientWidth - nav.offsetWidth - Math.min(title.scrollWidth, 160) - 24;
    while (shown > 0 && visible.scrollWidth > room()) { shown -= 1; buildActions(); }
  }
  function render() {
    root.dataset.sticky = String(Boolean(props.sticky));
    title.replaceChildren(...nodes(props.title));
    nav.replaceChildren();
    if (props.onNavigation) {
      const button = IconButton({ icon: "menu", label: props.navigationLabel ?? msg("Open navigation"), variant: "ghost", onClick: () => props.onNavigation() });
      button.setAttribute("aria-expanded", String(Boolean(props.navigationOpen)));
      if (props.navigationControls) button.setAttribute("aria-controls", props.navigationControls);
      nav.append(button);
    }
    fit();
  }
  onWidth(disposer, root, fit);
  disposer.add(() => overflow?.destroy?.());
  render();
  return defineComponent(root, "app-bar", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** How many actions are shown as buttons (the rest are in the menu). */
    visibleActions: () => Math.min(shown, (props.actions ?? []).length),
    fit,
  });
}

const NOTE_ICONS = { neutral: "info", info: "info", tip: "star", caution: "warning" };

/**
 * A side note in running content: extra context, a tip, a caution. Unlike Alert it is not a live region: it is part of the page and is
 * read in order, as an aside named by its title (role="note").
 * @param {{ title?: string, children?: any, tone?: "neutral"|"info"|"tip"|"caution", icon?: string|false, className?: string }} options
 */
export function Note(options = {}) {
  const props = withDefaults({ tone: "neutral" }, options);
  const id = uid("note");
  const root = h("aside", { class: ["vui-note", props.className].filter(Boolean).join(" "), role: "note" });
  const render = () => {
    root.dataset.tone = props.tone;
    const icon = props.icon === false ? null : AppIcon({ name: props.icon ?? NOTE_ICONS[props.tone] ?? "info", className: "vui-note__icon" });
    const head = props.title ? h("p", { id, class: "vui-note__title" }, props.title) : null;
    if (head) root.setAttribute("aria-labelledby", id); else root.removeAttribute("aria-labelledby");
    root.replaceChildren(...(icon ? [icon] : []), h("div", { class: "vui-note__body" }, ...(head ? [head] : []), h("div", { class: "vui-note__text" }, ...nodes(props.children))));
  };
  render();
  return defineComponent(root, "note", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

const INLINE_ICONS = { info: "info", success: "success", warning: "warning", error: "error" };

/**
 * A one-line status beside the thing it is about ("Saved", "3 seats left", "Could not connect"). With `live`, changes made with set()
 * are announced: politely for info/success/warning, assertively for errors. The icon shape and the words carry the meaning, not colour.
 * @param {{ children?: any, tone?: "info"|"success"|"warning"|"error", live?: boolean, className?: string }} [options]
 */
export function InlineMessage(options = {}) {
  const props = withDefaults({ tone: "info", live: false }, options);
  const root = h("p", { class: ["vui-inline-message", props.className].filter(Boolean).join(" ") });
  const text = h("span", { class: "vui-inline-message__text" });
  const render = () => {
    root.dataset.tone = props.tone;
    if (props.live) root.setAttribute("role", props.tone === "error" ? "alert" : "status"); else root.removeAttribute("role");
    text.replaceChildren(...nodes(props.children));
    root.replaceChildren(AppIcon({ name: INLINE_ICONS[props.tone] ?? "info", className: "vui-inline-message__icon" }), text);
    root.hidden = !text.textContent.trim();
  };
  render();
  return defineComponent(root, "inline-message", new Disposer(), {
    update(patch) { assignOptions(props, patch); render(); },
    /** Show a new message (announced when `live`); an empty message hides it. */
    set(children, tone = props.tone) { props.children = children; props.tone = tone; render(); },
    clear() { props.children = ""; render(); },
  });
}

const matchesAccept = (file, accept) => {
  if (!accept) return true;
  const list = (Array.isArray(accept) ? accept : String(accept).split(",")).map((a) => a.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return list.some((a) => (a.startsWith(".") ? name.endsWith(a) : a.endsWith("/*") ? type.startsWith(a.slice(0, -1)) : type === a));
};

/**
 * A button that opens the file chooser, for places where a whole drop zone is too much ("Upload avatar", "Import CSV"). Files are
 * checked against `accept` and `maxSize` here too (the chooser's filter can be bypassed); `onSelect` gets the accepted files and the
 * rejected ones with a reason. Nothing is uploaded. The input is reset after each pick, so the same file can be chosen again.
 * @param {{ label: string, accept?: string|string[], multiple?: boolean, maxSize?: number, capture?: "user"|"environment", variant?: string, size?: string,
 *   icon?: string, disabled?: boolean, onSelect?: (files: File[], rejected: { file: File, reason: string }[]) => void, className?: string }} options
 */
export function FileButton(options) {
  const props = withDefaults({ icon: "upload", variant: "outline" }, options);
  warnUnless(props.label, "FileButton needs a `label`");
  const disposer = new Disposer();
  const input = h("input", { type: "file", class: "ui:sr-only", tabindex: "-1", "aria-hidden": "true", "aria-label": props.label });
  const button = Button({ label: props.label, variant: props.variant, size: props.size, iconStart: props.icon, onClick: () => input.click() });
  const root = h("span", { class: ["vui-file-button", props.className].filter(Boolean).join(" ") }, button, input);
  let last = [];
  const render = () => {
    button.update?.({ label: props.label, variant: props.variant, size: props.size, iconStart: props.icon, disabled: props.disabled });
    input.setAttribute("aria-label", props.label ?? "");
    input.accept = Array.isArray(props.accept) ? props.accept.join(",") : props.accept ?? "";
    input.multiple = Boolean(props.multiple);
    if (props.capture) input.setAttribute("capture", props.capture); else input.removeAttribute("capture");
    input.disabled = Boolean(props.disabled);
  };
  /** Check and report files (the change handler uses it; tests and drop targets can too). */
  function take(files) {
    const accepted = [];
    const rejected = [];
    for (const file of files) {
      if (!matchesAccept(file, props.accept)) rejected.push({ file, reason: msg("{name} is not an accepted file type.", { name: file.name }) });
      else if (props.maxSize && file.size > props.maxSize) rejected.push({ file, reason: msg("{name} is larger than the limit.", { name: file.name }) });
      else accepted.push(file);
    }
    last = props.multiple ? accepted : accepted.slice(0, 1);
    props.onSelect?.(last, rejected);
    return { accepted: last, rejected };
  }
  listen(disposer, input, "change", () => { take([...(input.files ?? [])]); input.value = ""; });
  disposer.add(() => button.destroy?.());
  render();
  return defineComponent(root, "file-button", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** The files accepted by the last pick. */
    getFiles: () => [...last],
    take,
    focus: (o) => button.focus(o),
    input,
  });
}

/**
 * A row of actions for the thing on screen (a document, a record): one Tab stop, arrow keys move between actions (role="toolbar").
 * Actions that do not fit the width (measured) move, in order, into a "More actions" menu at the end.
 * @param {{ label: string, actions: { label: string, icon?: string, onSelect: () => void, variant?: string, disabled?: boolean }[], size?: string,
 *   className?: string }} options
 */
export function ActionBar(options) {
  const props = withDefaults({ actions: [], size: "sm" }, options);
  warnUnless(props.label, "ActionBar needs a `label` (it names the toolbar)");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-action-bar", props.className].filter(Boolean).join(" "), role: "toolbar", "aria-orientation": "horizontal" });
  let shown = Infinity;
  let overflow = null;
  let focusIndex = 0;
  const targets = () => [...root.querySelectorAll(":scope > button, :scope > [data-vui=dropdown-menu] > button, :scope > .vui-anchor > button")].filter((b) => !b.disabled);
  function rove() {
    const list = targets();
    focusIndex = Math.min(focusIndex, Math.max(0, list.length - 1));
    list.forEach((b, i) => { b.tabIndex = i === focusIndex ? 0 : -1; });
  }
  function build() {
    overflow?.destroy?.();
    overflow = null;
    const all = props.actions ?? [];
    const buttons = all.slice(0, shown).map((action) => {
      const b = Button({ label: action.label, iconStart: action.icon, variant: action.variant ?? "ghost", size: props.size, onClick: () => action.onSelect?.() });
      b.disabled = Boolean(action.disabled);
      return b;
    });
    const rest = all.slice(shown);
    if (rest.length) {
      overflow = OverflowMenu({ label: msg("More actions"), size: props.size, items: rest.map((a) => ({ label: a.label, icon: a.icon, disabled: a.disabled, onSelect: () => a.onSelect?.() })) });
      buttons.push(overflow);
    }
    root.replaceChildren(...buttons);
    rove();
  }
  function fit() {
    shown = (props.actions ?? []).length;
    build();
    while (shown > 0 && root.scrollWidth > root.clientWidth + 1) { shown -= 1; build(); }
  }
  listen(disposer, root, "keydown", (event) => {
    const list = targets();
    const at = list.indexOf(/** @type {any} */ (document.activeElement));
    if (at < 0) return;
    const rtl = getComputedStyle(root).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: -Infinity, End: Infinity }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    focusIndex = step === -Infinity ? 0 : step === Infinity ? list.length - 1 : (at + step + list.length) % list.length;
    rove();
    list[focusIndex].focus();
  });
  listen(disposer, root, "focusin", (event) => { const at = targets().indexOf(/** @type {any} */ (event.target)); if (at >= 0) { focusIndex = at; rove(); } });
  const render = () => { root.setAttribute("aria-label", props.label ?? msg("Actions")); fit(); };
  onWidth(disposer, root, fit);
  disposer.add(() => overflow?.destroy?.());
  render();
  return defineComponent(root, "action-bar", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    visibleActions: () => Math.min(shown, (props.actions ?? []).length),
    fit,
  });
}
