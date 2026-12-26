/**
 * Application sidebar: nested groups of any depth, an icon rail with fly-out menus, and an off-canvas mode for
 * small screens. It is a list of links and disclosure buttons (not an ARIA tree), so Tab works as people expect;
 * the arrow keys are an extra.
 */
import { append, h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon, iconFrom } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { Drawer } from "../overlays/modal.js";

/**
 * @typedef {object} SidebarItem
 * @property {string} [id] used for expansion state; defaults to the href or label
 * @property {string} [label]
 * @property {string} [href]
 * @property {string|Node} [icon] an icon name, a node, or text
 * @property {string} [description] second line, shown when expanded
 * @property {string|number} [badge]
 * @property {number} [count] shown as "99+" above 99
 * @property {"success"|"warning"|"error"|"info"} [status] coloured dot
 * @property {string} [statusLabel] spoken text for the dot
 * @property {boolean} [disabled]
 * @property {boolean} [open] start expanded
 * @property {SidebarItem[]} [children]
 * @property {SidebarItem[]} [items] older name for `children`
 * @property {"item"|"separator"|"heading"} [type]
 * @property {Node} [content] custom content instead of a link
 */

const childrenOf = (item) => item.children ?? item.items;
const idOf = (item) => String(item.id ?? item.href ?? item.label);

/**
 * @param {{ items?: SidebarItem[], label?: string, current?: string, collapsible?: boolean, collapsed?: boolean,
 *   expand?: "multiple"|"single", match?: "exact"|"prefix", isActive?: (item: SidebarItem, current: string) => boolean,
 *   header?: Node|string, footer?: Node|string, width?: string, collapsedWidth?: string, persistKey?: string,
 *   pinnable?: boolean, pinned?: boolean, stagger?: boolean, mobileQuery?: string, mobile?: boolean,
 *   onNavigate?: (href: string, event: Event, item: SidebarItem) => void, onCollapse?: (collapsed: boolean) => void,
 *   onToggle?: (id: string, open: boolean) => void, onOpenChange?: (open: boolean) => void, className?: string }} [options]
 */
export function Sidebar(options = {}) {
  const props = withDefaults({ items: [], label: msg("Sidebar"), collapsible: true, collapsed: false, expand: "multiple", match: "exact", pinned: true }, options);
  const disposer = new Disposer();
  const uidBase = uid("sidebar");
  const open = new Set();
  let collapsed = Boolean(props.collapsed);
  let pinned = Boolean(props.pinned);
  let peeking = false;
  let current = props.current;
  let mobile = false;

  /* ---- persistence ---- */
  const key = props.persistKey ? `vui-sidebar:${props.persistKey}` : null;
  let saved = null;
  if (key) {
    try {
      saved = JSON.parse(window.localStorage.getItem(key) ?? "null");
    } catch {
      saved = null;
    }
    if (saved) {
      collapsed = Boolean(saved.collapsed);
      pinned = saved.pinned !== false;
    }
  }
  const persist = () => {
    if (!key) return;
    try {
      window.localStorage.setItem(key, JSON.stringify({ collapsed, pinned, open: [...open] }));
    } catch {
      /* storage may be full or blocked; the sidebar still works */
    }
  };

  /* ---- model ---- */
  /** @type {Map<string, { item: SidebarItem, parent: string|null }>} */
  let index = new Map();
  function scan(items, parent = null) {
    for (const item of items) {
      if (item.type === "separator" || item.type === "heading" || item.content) continue;
      const id = idOf(item);
      warnUnless(!index.has(id), `Sidebar: two entries share the id "${id}"`);
      index.set(id, { item, parent });
      if (childrenOf(item)) {
        if (item.open) open.add(id);
        scan(childrenOf(item), id);
      }
    }
  }
  const matches = (item) => {
    if (!current) return false;
    if (props.isActive) return props.isActive(item, current);
    if (idOf(item) === current || item.href === current) return true;
    return props.match === "prefix" && !!item.href && item.href !== "#" && current.startsWith(item.href.replace(/\/?$/, "/"));
  };
  /** The deepest entry that matches; with prefix matching the longest address wins. */
  function activeId() {
    let best = null;
    for (const [id, { item }] of index) {
      if (matches(item) && (!best || (item.href?.length ?? 0) > (index.get(best).item.href?.length ?? 0))) best = id;
    }
    return best;
  }
  const ancestors = (id) => {
    const out = [];
    for (let at = index.get(id)?.parent; at; at = index.get(at)?.parent) out.push(at);
    return out;
  };

  /* ---- rendering ---- */
  const iconOf = (item, depth) => {
    const icon = iconFrom(item.icon) ?? (depth === 0 ? String(item.label).slice(0, 1) : null);
    return icon == null ? null : h("span", { class: "vui-sidebar__icon", "aria-hidden": "true" }, icon);
  };
  const extras = (item) => [
    item.badge != null ? h("span", { class: "vui-sidebar__badge" }, String(item.badge)) : null,
    item.count != null ? h("span", { class: "vui-sidebar__badge", "data-kind": "count" }, item.count > 99 ? "99+" : String(item.count)) : null,
    item.status ? h("span", { class: "vui-sidebar__status", "data-status": item.status }, h("span", { class: "ui:sr-only" }, item.statusLabel ?? item.status)) : null,
  ];
  const content = (item, depth) => [
    iconOf(item, depth),
    h("span", { class: "vui-sidebar__text" }, h("span", { class: "vui-sidebar__label" }, item.label),
      item.description ? h("span", { class: "vui-sidebar__desc" }, item.description) : null),
    ...extras(item),
  ];

  /** @param {SidebarItem[]} items @param {number} depth @param {string} scope keeps ids unique between the list and fly-outs */
  function build(items, depth, scope) {
    return items.map((item, position) => {
      if (item.type === "separator") return h("li", { class: "vui-sidebar__separator", "aria-hidden": "true" });
      if (item.type === "heading") return h("li", { class: "vui-sidebar__heading" }, item.label);
      if (item.content) return h("li", { class: "vui-sidebar__custom" }, item.content);
      const id = idOf(item);
      const li = h("li", { style: props.stagger ? { "--vui-stagger": String(position) } : undefined });
      const shared = { class: "vui-sidebar__item", "data-id": id, "data-depth": String(depth), title: item.description ? `${item.label} — ${item.description}` : item.label };
      if (childrenOf(item)) {
        const region = `${uidBase}-${scope}-${id.replace(/[^\w-]+/g, "-")}`;
        const button = h("button", { type: "button", ...shared, "aria-expanded": "false", "aria-controls": region, disabled: item.disabled ? true : null },
          content(item, depth), h("span", { class: "vui-sidebar__chevron", "aria-hidden": "true" }, AppIcon({ name: "chevron-right" })));
        const inner = h("ul", { class: "vui-sidebar__list vui-sidebar__list--nested" }, build(childrenOf(item), depth + 1, scope));
        const wrap = h("div", { id: region, class: "vui-sidebar__region", inert: true }, h("div", { class: "vui-sidebar__clip" }, inner));
        return append(li, button, wrap);
      }
      if (item.disabled) return append(li, h("a", { ...shared, "aria-disabled": "true", role: "link" }, content(item, depth)));
      return append(li, h("a", { ...shared, href: item.href ?? "#" }, content(item, depth)));
    });
  }

  const list = h("ul", { class: "vui-sidebar__list vui-sidebar__list--root" });
  const toggle = h("button", { type: "button", class: "vui-sidebar__toggle", "aria-pressed": "false" }, AppIcon({ name: "sidebar" }), h("span", { class: "ui:sr-only" }, msg("Collapse sidebar")));
  const pin = props.pinnable ? h("button", { type: "button", class: "vui-sidebar__toggle vui-sidebar__pin", "aria-pressed": "true" }, AppIcon({ name: "pin" }), h("span", { class: "ui:sr-only" }, msg("Keep sidebar open"))) : null;
  const header = h("div", { class: "vui-sidebar__header" }, h("div", { class: "vui-sidebar__brand" }, props.header), pin, props.collapsible ? toggle : null);
  if (!props.header && !props.collapsible && !props.pinnable) header.hidden = true;
  const panel = h("div", { class: "vui-sidebar__panel" }, header, h("div", { class: "vui-sidebar__scroll" }, list),
    props.footer ? h("div", { class: "vui-sidebar__footer" }, props.footer) : null);
  const root = h("nav", { "aria-label": props.label, class: ["vui-sidebar", props.className], "data-stagger": props.stagger ? "" : null }, panel);
  if (props.width) root.style.setProperty("--vui-sidebar-width", props.width);
  if (props.collapsedWidth) root.style.setProperty("--vui-sidebar-rail", props.collapsedWidth);

  const rail = () => collapsed && !mobile && !peeking;

  /** Bring every button, region and link under `scope` in line with the state. */
  function paint(scope) {
    const active = activeId();
    const trail = active ? ancestors(active) : [];
    for (const node of scope.querySelectorAll(".vui-sidebar__item")) {
      const id = node.getAttribute("data-id");
      if (node.hasAttribute("aria-expanded")) {
        const expanded = open.has(id) && !(rail() && scope === panel);
        node.setAttribute("aria-expanded", String(expanded));
        const region = node.nextElementSibling;
        region.toggleAttribute("inert", !expanded);
        node.toggleAttribute("data-active-parent", trail.includes(id));
      }
      if (id === active) node.setAttribute("aria-current", "page");
      else node.removeAttribute("aria-current");
    }
  }
  const paintAll = () => {
    paint(panel);
    if (flyout) paint(flyout.element);
  };

  function setOpen(id, value, notify = true) {
    const entry = index.get(id);
    if (!entry || !childrenOf(entry.item) || open.has(id) === value) return;
    if (value) {
      if (props.expand === "single") {
        for (const [other, { parent }] of index) if (other !== id && parent === entry.parent) open.delete(other);
      }
      open.add(id);
    } else open.delete(id);
    paintAll();
    persist();
    if (notify) props.onToggle?.(id, value);
  }
  function revealActive() {
    const active = activeId();
    if (!active) return;
    for (const id of ancestors(active)) {
      if (props.expand === "single") {
        for (const [other, { parent }] of index) if (parent === index.get(id).parent) open.delete(other);
      }
      open.add(id);
    }
  }

  function render(items) {
    closeFlyout();
    index = new Map();
    open.clear();
    scan(items);
    for (const id of saved?.open ?? []) if (index.has(id)) open.add(id);
    revealActive();
    list.replaceChildren(...build(items, 0, "main"));
    paintAll();
  }

  /* ---- icon rail: tooltips and fly-out menus ---- */
  const tip = h("div", { class: "vui-tooltip vui-sidebar__tip", role: "presentation" });
  let tipFloating = null;
  const hideTip = () => {
    tipFloating?.destroy();
    tipFloating = null;
  };
  const showTip = (node) => {
    hideTip();
    if (!rail() || node.hasAttribute("aria-expanded")) return;
    tip.textContent = index.get(node.dataset.id)?.item.label ?? "";
    tipFloating = createFloating({ anchor: node, floating: tip, placement: "right", offset: 10 });
    tipFloating.show();
  };

  let flyout = null;
  function closeFlyout({ restore = false } = {}) {
    if (!flyout) return;
    const { element, floating, release, disposer: own, anchor } = flyout;
    flyout = null;
    release();
    own.dispose();
    floating.destroy();
    element.remove();
    anchor.setAttribute("aria-expanded", "false");
    if (restore) anchor.focus();
  }
  function openFlyout(anchor, focus) {
    const { item } = index.get(anchor.dataset.id);
    if (flyout?.anchor === anchor) return closeFlyout({ restore: true });
    closeFlyout();
    hideTip();
    const element = h("div", { class: "vui-sidebar-flyout", "data-vui": "sidebar-flyout", role: "group", "aria-label": item.label, id: `${uidBase}-flyout` },
      h("p", { class: "vui-sidebar-flyout__title" }, item.label), h("ul", { class: "vui-sidebar__list" }, build(childrenOf(item), 1, "flyout")));
    const floating = createFloating({ anchor, floating: element, placement: "right-start", offset: 10, constrainHeight: true });
    const own = new Disposer();
    flyout = { element, floating, anchor, disposer: own, release: pushLayer({ onEscape: (event) => { event.preventDefault(); closeFlyout({ restore: true }); } }) };
    floating.show();
    anchor.setAttribute("aria-expanded", "true");
    paint(element);
    onOutsidePress(() => [element, anchor], () => closeFlyout(), own);
    listen(own, element, "click", (event) => activate(event));
    listen(own, element, "keydown", (event) => {
      if (event.key === "ArrowLeft" && !event.target.hasAttribute("aria-expanded")) closeFlyout({ restore: true });
      else if (event.key === "Tab") {
        const stops = [...element.querySelectorAll("a[href], button:not(:disabled)")].filter((n) => !n.closest("[inert]"));
        if (event.target === (event.shiftKey ? stops[0] : stops.at(-1))) closeFlyout({ restore: true });
      } else arrows(event, element);
    });
    if (focus) element.querySelector("a[href], button")?.focus();
  }

  /* ---- interaction ---- */
  function activate(event) {
    const node = event.target.closest(".vui-sidebar__item");
    if (!node) return;
    const id = node.getAttribute("data-id");
    if (node.getAttribute("aria-disabled") === "true") return event.preventDefault();
    if (node.hasAttribute("aria-expanded")) {
      if (rail() && node.closest(".vui-sidebar__panel")) return openFlyout(node, event.detail === 0);
      return setOpen(id, !open.has(id));
    }
    const { item } = index.get(id);
    current = item.href ?? id;
    revealActive();
    paintAll();
    persist();
    props.onNavigate?.(item.href ?? "#", event, item);
    hideTip();
    closeFlyout();
    if (mobile) drawer?.close("navigate");
  }

  function arrows(event, scope) {
    const node = event.target.closest?.(".vui-sidebar__item");
    if (!node) return;
    const stops = [...scope.querySelectorAll(".vui-sidebar__item")].filter((n) => !n.closest("[inert]") && !n.disabled && n.getAttribute("aria-disabled") !== "true");
    const at = stops.indexOf(node);
    const id = node.getAttribute("data-id");
    const expandable = node.hasAttribute("aria-expanded");
    const go = { ArrowDown: stops[at + 1], ArrowUp: stops[at - 1], Home: stops[0], End: stops.at(-1) };
    if (event.key in go) go[event.key]?.focus();
    else if (event.key === "ArrowRight" && expandable) {
      if (rail() && scope === panel) openFlyout(node, true);
      else if (open.has(id)) stops[at + 1]?.focus();
      else setOpen(id, true);
    } else if (event.key === "ArrowLeft" && expandable && open.has(id)) setOpen(id, false);
    else if (event.key === "ArrowLeft" && node.dataset.depth !== "0") node.closest(".vui-sidebar__region")?.previousElementSibling?.focus();
    else return;
    event.preventDefault();
  }

  listen(disposer, panel, "click", (event) => {
    if (event.target.closest(".vui-sidebar__list")) activate(event);
  });
  listen(disposer, panel, "keydown", (event) => {
    if (!event.altKey && !event.ctrlKey && !event.metaKey) arrows(event, panel);
  });
  listen(disposer, panel, "pointerover", (event) => {
    const node = event.pointerType !== "touch" && event.target.closest(".vui-sidebar__item");
    if (node) showTip(node);
  });
  listen(disposer, panel, "pointerout", (event) => {
    if (!event.relatedTarget?.closest?.(".vui-sidebar__item")) hideTip();
  });
  listen(disposer, panel, "focusin", (event) => {
    const node = event.target.closest(".vui-sidebar__item");
    if (node) showTip(node);
  });
  listen(disposer, panel, "focusout", hideTip);

  /* ---- collapse and pin ---- */
  function applyShape() {
    closeFlyout();
    hideTip();
    root.dataset.collapsed = String(rail());
    toggle.setAttribute("aria-pressed", String(collapsed));
    pin?.setAttribute("aria-pressed", String(pinned));
    paint(panel);
  }
  function setCollapsed(value, notify = false) {
    collapsed = Boolean(value);
    peeking = false;
    applyShape();
    persist();
    if (notify) props.onCollapse?.(collapsed);
  }
  function setPinned(value) {
    pinned = Boolean(value);
    collapsed = !pinned;
    peeking = false;
    applyShape();
    persist();
    props.onCollapse?.(collapsed);
  }
  listen(disposer, toggle, "click", () => setCollapsed(!collapsed, true));
  if (pin) {
    listen(disposer, pin, "click", () => setPinned(!pinned));
    // an unpinned rail opens while the pointer or focus is inside it
    const peek = (value) => {
      if (pinned || !collapsed || mobile || peeking === value) return;
      peeking = value;
      applyShape();
    };
    listen(disposer, root, "pointerenter", (event) => event.pointerType !== "touch" && peek(true));
    listen(disposer, root, "pointerleave", () => !root.contains(document.activeElement) && peek(false));
    listen(disposer, root, "focusout", (event) => !root.contains(event.relatedTarget) && peek(false));
  }

  /* ---- off-canvas ---- */
  let drawer = null;
  const trigger = h("button", { type: "button", class: "vui-sidebar-trigger", "data-vui": "sidebar-trigger", "aria-haspopup": "dialog", "aria-expanded": "false" },
    AppIcon({ name: "menu" }), h("span", { class: "ui:sr-only" }, msg("Open navigation")));
  const openMobile = () => {
    if (!mobile || drawer.isOpen()) return;
    drawer.open();
    trigger.setAttribute("aria-expanded", "true");
    props.onOpenChange?.(true);
  };
  listen(disposer, trigger, "click", openMobile);
  function ensureDrawer() {
    if (drawer) return;
    drawer = Drawer({ side: "left", ariaLabel: props.label, className: "vui-sidebar-drawer", showClose: true,
      onClose: () => { trigger.setAttribute("aria-expanded", "false"); props.onOpenChange?.(false); } });
    let start = null;
    listen(disposer, drawer.dialog, "pointerdown", (event) => { start = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null; });
    listen(disposer, drawer.dialog, "pointerup", (event) => {
      if (start && start.x - event.clientX > 60 && Math.abs(event.clientY - start.y) < 60) drawer.close("swipe");
      start = null;
    });
    disposer.add(() => drawer.destroy());
  }
  function setMobile(value) {
    if (value === mobile) return;
    closeFlyout();
    hideTip();
    mobile = value;
    peeking = false;
    root.toggleAttribute("data-mobile", mobile);
    if (mobile) {
      ensureDrawer();
      drawer.setContent(panel);
    } else {
      drawer?.close();
      root.append(panel);
    }
    applyShape();
  }

  render(props.items);
  applyShape();
  if (props.mobileQuery && typeof window.matchMedia === "function") {
    const query = window.matchMedia(props.mobileQuery);
    listen(disposer, query, "change", () => setMobile(query.matches));
    setMobile(query.matches);
  }
  if (props.mobile) setMobile(true);
  disposer.add(() => {
    closeFlyout();
    hideTip();
    trigger.remove();
  });

  return defineComponent(root, "sidebar", disposer, {
    /** Button that opens the off-canvas menu; place it in your header. */
    get trigger() {
      return trigger;
    },
    setCurrent(href) {
      current = href;
      revealActive();
      paintAll();
    },
    setCollapsed: (value) => setCollapsed(value),
    isCollapsed: () => collapsed,
    setPinned,
    expand: (id) => setOpen(id, true),
    collapse: (id) => setOpen(id, false),
    toggleGroup: (id) => setOpen(id, !open.has(id)),
    expandAll() {
      for (const [id, { item }] of index) if (childrenOf(item)) open.add(id);
      paintAll();
      persist();
    },
    collapseAll() {
      open.clear();
      paintAll();
      persist();
    },
    getExpanded: () => [...open],
    setItems(items) {
      saved = null;
      render(items);
    },
    setMobile,
    open: openMobile,
    close: () => drawer?.close(),
    isOpen: () => Boolean(drawer?.isOpen()),
  });
}
