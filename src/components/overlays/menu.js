import { msg } from "../../core/i18n.js";
import { AppIcon, iconFrom } from "../../core/icons.js";
import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { focusAdjacent } from "../../core/focus.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { Button, ButtonGroup, IconButton } from "../actions/button.js";
import { PANEL_CLASS } from "./popover.js";

/**
 * Menu items:
 * - `{ id, label, onSelect?, disabled?, destructive?, icon?, shortcut? }` an action
 * - `{ type: "checkbox", label, checked?, onChange?(checked) }` toggles; Space keeps the menu open, Enter and click close it
 * - `{ type: "radio", label, group?, checked?, onSelect? }` one of a group is checked
 * - `{ label, items: [...] }` a submenu (Right arrow opens it, Left arrow or Escape returns)
 * - `{ type: "separator" }` or `{ type: "label", label }` (a non-interactive heading)
 *
 * Checkbox and radio choices are written back to the item objects, so a reopened menu shows them.
 * @typedef {{ id?: string, label?: string, type?: "item"|"separator"|"label"|"checkbox"|"radio", onSelect?: (item: object, event: Event) => void, onChange?: (checked: boolean, item: object) => void,
 *   checked?: boolean, group?: string, items?: MenuItem[], disabled?: boolean, destructive?: boolean, icon?: string|Node, shortcut?: string }} MenuItem
 */

const ITEM_SELECTOR = "[role^=menuitem]";

/**
 * Shared menu logic (WAI-ARIA menu button pattern). The panel is portaled like every floating element; a submenu is another controller
 * anchored to its parent item.
 * Keys: Down/Up (wrapping, skipping disabled), Home/End, typeahead, Enter/Space activate, Right/Left open and leave submenus, Escape closes
 * one level and returns focus, Tab closes everything and continues from the trigger's place in the page. Focus follows the pointer.
 */
function createMenuController({ getItems, label, anchor, trigger, portalContext, placement = "bottom-start", offset = 4, onSelect, onOpenChange, parent }) {
  const id = uid("menu");
  const panel = h("div", { id, role: "menu", tabindex: "-1", "aria-orientation": "vertical", class: cx(PANEL_CLASS, "vui-menu") });
  panel.style.zIndex = "var(--vui-z-dropdown)";
  if (label) panel.setAttribute("aria-label", label);
  const floating = createFloating({ anchor, floating: panel, placement, offset, constrainHeight: true, portalContext });
  let live = null;
  let child = null; // { controller, item: button }
  let hoverTimer = null;
  let typed = "";
  let opener = null; // where focus was, for menus without a trigger button (context menus)
  let typedTimer = null;
  const buttons = () => [...panel.querySelectorAll(ITEM_SELECTOR)];
  const enabledButtons = () => buttons().filter((b) => b.getAttribute("aria-disabled") !== "true");
  const panels = () => (child ? [panel, ...child.controller.panels()] : [panel]);
  const itemOf = (el) => getItems()[Number(el.dataset.index)];

  function renderItem(item, i) {
    if (item.type === "separator") return h("div", { role: "separator", class: "vui-menu__separator" });
    if (item.type === "label") return h("div", { role: "presentation", class: "vui-menu__label" }, item.label);
    const checkable = item.type === "checkbox" || item.type === "radio";
    const el = h("button", { type: "button", role: checkable ? `menuitem${item.type}` : "menuitem", tabindex: "-1", "data-index": String(i), "data-destructive": String(Boolean(item.destructive)), class: "vui-menu__item" },
      checkable ? h("span", { "aria-hidden": "true", class: "vui-menu__check" }, item.type === "checkbox" ? AppIcon({ name: "check" }) : null) : null,
      item.icon ? h("span", { "aria-hidden": "true", class: "vui-menu__icon" }, iconFrom(item.icon)) : null,
      h("span", { class: "vui-menu__text" }, item.label),
      item.shortcut ? h("span", { class: "vui-menu__shortcut", "aria-hidden": "true" }, item.shortcut) : null,
      item.items ? h("span", { class: "vui-menu__sub", "aria-hidden": "true" }, AppIcon({ name: "chevron-right" })) : null);
    if (checkable) el.setAttribute("aria-checked", String(Boolean(item.checked)));
    if (item.items) { el.setAttribute("aria-haspopup", "menu"); el.setAttribute("aria-expanded", "false"); }
    if (item.disabled) el.setAttribute("aria-disabled", "true");
    return el;
  }
  function render() {
    panel.replaceChildren(...getItems().map(renderItem));
  }
  function focusItem(el) {
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: "nearest" });
  }
  function move(from, dir) {
    const list = enabledButtons();
    if (!list.length) return;
    const index = list.indexOf(from);
    focusItem(list[(index + dir + list.length) % list.length] ?? list[0]);
  }

  function closeChild(restoreFocus = false) {
    clearTimeout(hoverTimer);
    if (!child) return;
    const { controller, item } = child;
    child = null;
    controller.destroy();
    item.setAttribute("aria-expanded", "false");
    item.removeAttribute("aria-controls");
    if (restoreFocus) focusItem(item);
  }
  function openChild(el, focus) {
    const item = itemOf(el);
    if (!item?.items || item.disabled) return;
    if (child?.item !== el) {
      closeChild();
      const controller = createMenuController({
        getItems: () => validate(item.items), label: item.label, anchor: el, portalContext: portalContext ?? anchor, placement: "right-start", offset: 2, onSelect,
        parent: { back: () => closeChild(true), dismiss: (restore) => dismissAll(restore), leave: (event) => leave(event), keep: () => clearTimeout(hoverTimer) },
      });
      child = { controller, item: el };
      controller.open(focus ? "first" : "none");
      el.setAttribute("aria-expanded", "true");
      el.setAttribute("aria-controls", controller.panel.id);
    } else if (focus) child.controller.focusFirst();
  }
  /** Close this menu and every menu above it. */
  function dismissAll(restoreFocus) {
    if (parent) parent.dismiss(restoreFocus);
    else close(restoreFocus);
  }
  function leave(event) {
    if (parent) return parent.leave(event);
    close(false);
    if (trigger) focusAdjacent(trigger, event.shiftKey, panel);
  }

  function activate(el, event, keepOpen = false) {
    const item = itemOf(el);
    if (!item || item.disabled) return;
    if (item.items) return openChild(el, true);
    if (item.type === "checkbox") {
      item.checked = !item.checked;
      el.setAttribute("aria-checked", String(item.checked));
      item.onChange?.(item.checked, item);
    } else if (item.type === "radio") {
      for (const other of getItems()) if (other.type === "radio" && other.group === item.group) other.checked = other === item;
      for (const button of buttons()) if (button.getAttribute("role") === "menuitemradio") button.setAttribute("aria-checked", String(Boolean(itemOf(button).checked)));
    }
    if (!keepOpen) dismissAll(true);
    item.onSelect?.(item, event);
    onSelect?.(item, event);
  }
  function typeahead(char) {
    typed += char.toLowerCase();
    clearTimeout(typedTimer);
    typedTimer = setTimeout(() => { typed = ""; }, 600);
    const list = enabledButtons();
    const start = Math.max(0, list.indexOf(document.activeElement)) + (typed.length === 1 ? 1 : 0);
    const ordered = list.slice(start).concat(list.slice(0, start));
    focusItem(ordered.find((b) => b.textContent.trim().toLowerCase().startsWith(typed)));
  }

  function focusFirst() {
    const list = enabledButtons();
    focusItem(list[0]);
    if (!list.length) panel.focus();
  }
  function open(which = "first") {
    if (live) return;
    opener = /** @type {HTMLElement|null} */ (document.activeElement);
    render();
    live = new Disposer();
    floating.show();
    trigger?.setAttribute("aria-expanded", "true");
    live.add(pushLayer({ onEscape(event) { event.preventDefault(); if (parent) parent.back(); else close(true); } }));
    if (!parent) onOutsidePress(() => [...panels(), trigger], () => close(false), live);
    listen(live, panel, "keydown", (event) => {
      const current = event.target.closest(ITEM_SELECTOR);
      const { key } = event;
      if (key === "ArrowDown") { event.preventDefault(); move(current, 1); }
      else if (key === "ArrowUp") { event.preventDefault(); move(current, -1); }
      else if (key === "Home") { event.preventDefault(); focusItem(enabledButtons()[0]); }
      else if (key === "End") { event.preventDefault(); focusItem(enabledButtons().at(-1)); }
      else if (key === "ArrowRight" && current) { event.preventDefault(); openChild(current, true); }
      else if (key === "ArrowLeft" && parent) { event.preventDefault(); parent.back(); }
      else if ((key === "Enter" || key === " ") && current) {
        event.preventDefault();
        activate(current, event, key === " " && /checkbox|radio/.test(current.getAttribute("role")));
      } else if (key === "Tab") { event.preventDefault(); leave(event); }
      else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeahead(key);
    });
    // The panel is portaled away from its target, so the target's own contextmenu handler never sees a right-click here: without this
    // the browser's menu opened on top of ours. Text fields inside a popup keep the native menu (copy and paste).
    listen(live, panel, "contextmenu", (event) => {
      if (/** @type {Element} */ (event.target).closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
      event.preventDefault();
      event.stopPropagation();
    });
    listen(live, panel, "pointerenter", () => parent?.keep());
    listen(live, panel, "pointermove", (event) => {
      const el = event.target.closest(ITEM_SELECTOR);
      if (!el || el.getAttribute("aria-disabled") === "true") return;
      if (document.activeElement !== el) focusItem(el);
      clearTimeout(hoverTimer);
      // short delays let the pointer cut diagonally across neighbours on its way into an open submenu
      if (el.hasAttribute("aria-haspopup")) { if (child?.item !== el) hoverTimer = setTimeout(() => openChild(el, false), 90); }
      else if (child) hoverTimer = setTimeout(() => closeChild(), 250);
    });
    listen(live, panel, "click", (event) => {
      const el = event.target.closest(ITEM_SELECTOR);
      if (el) activate(el, event);
    });
    if (which !== "none") {
      const list = enabledButtons();
      focusItem(which === "last" ? list.at(-1) : list[0]);
      if (!list.length) panel.focus();
    }
    onOpenChange?.(true);
  }
  function close(restoreFocus = true) {
    if (!live) return;
    closeChild();
    live.dispose();
    live = null;
    floating.hide();
    clearTimeout(typedTimer);
    trigger?.setAttribute("aria-expanded", "false");
    if (restoreFocus) {
      const back = trigger ?? (opener?.isConnected && opener !== document.body ? opener : null);
      back?.focus({ preventScroll: true });
    }
    onOpenChange?.(false);
  }
  return {
    panel, panels, open, close, focusFirst, isOpen: () => Boolean(live), reposition: () => floating.update(),
    destroy() { close(false); floating.destroy(); clearTimeout(typedTimer); },
  };
}

const validate = (items) => {
  assertProp(Array.isArray(items), "menu `items` must be an array");
  return items;
};

/**
 * Dropdown menu opened by a trigger button.
 * @param {Object} options
 * @param {HTMLElement} options.trigger @param {MenuItem[]} options.items @param {string} [options.label] accessible name of the menu
 * @param {string} [options.placement="bottom-start"] @param {(item: MenuItem, event: Event) => void} [options.onSelect] called for every selection, after the item's own onSelect
 * @param {(open: boolean) => void} [options.onOpenChange]
 * @returns wrapper around the trigger with panel, open(), close(), isOpen(), update(patch), destroy()
 */
export function DropdownMenu(options = {}) {
  const props = withDefaults({ placement: "bottom-start" }, options);
  assertProp(props.trigger instanceof HTMLElement, "DropdownMenu needs a `trigger` element");
  warnUnless(props.label || props.trigger?.textContent?.trim() || props.trigger?.getAttribute?.("aria-label"), "DropdownMenu without `label` has no accessible name");
  const disposer = new Disposer();
  const trigger = props.trigger;
  const wrapper = h("span", { class: "vui-anchor" }, trigger);
  const menu = createMenuController({
    getItems: () => validate(props.items ?? []), label: props.label ?? trigger.getAttribute("aria-label") ?? trigger.textContent?.trim(), anchor: trigger, trigger, placement: props.placement,
    onSelect: (item, event) => props.onSelect?.(item, event), onOpenChange: (open) => props.onOpenChange?.(open),
  });
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-controls", menu.panel.id);
  trigger.setAttribute("aria-expanded", "false");
  listen(disposer, trigger, "click", () => (menu.isOpen() ? menu.close(true) : menu.open("first")));
  listen(disposer, trigger, "keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); menu.open("first"); }
    else if (event.key === "ArrowUp") { event.preventDefault(); menu.open("last"); }
  });
  disposer.add(() => menu.destroy());
  return defineComponent(wrapper, "dropdown-menu", disposer, {
    trigger,
    panel: menu.panel,
    open: () => menu.open("first"),
    close: () => menu.close(true),
    isOpen: menu.isOpen,
    update(patch = {}) {
      assignOptions(props, patch);
    },
  });
}

/**
 * Menu behind a AppIcon({ name: "more" }) icon button, for rows of secondary actions. Options: items, label (default "More actions"), size, variant, placement (default "bottom-end"), onSelect.
 * @param {{ items?: MenuItem[], label?: string, size?: import("../../types.js").Size, variant?: import("../../types.js").ButtonVariant, placement?: string, onSelect?: (item: MenuItem, event: Event) => void }} [options]
 */
export function OverflowMenu({ items, label = msg("More actions"), size = "md", variant = "ghost", placement = "bottom-end", onSelect } = {}) {
  return DropdownMenu({ trigger: IconButton({ icon: AppIcon({ name: "more" }), label, variant, size }), items, label, placement, onSelect });
}

/**
 * Primary action plus a menu of alternatives. The main button runs `onClick`; the chevron opens the menu.
 * @param {{ label: string, onClick?: (event: Event) => void, items: MenuItem[], variant?: string, size?: string, menuLabel?: string, disabled?: boolean, onSelect?: Function }} options
 */
export function SplitButton({ label, onClick, items, variant = "primary", size = "md", menuLabel = msg("More options"), disabled = false, onSelect } = {}) {
  const main = Button({ label, onClick, variant, size, disabled });
  const chevron = IconButton({ icon: AppIcon({ name: "chevron-down" }), label: menuLabel, variant, size, disabled });
  const menu = DropdownMenu({ trigger: chevron, items, label: menuLabel, placement: "bottom-end", onSelect });
  const group = ButtonGroup({ label, children: [main, menu] });
  // The chevron sits inside the menu wrapper; keep the attached look by styling the wrapper like a group child.
  group.classList.add("vui-splitbutton");
  const disposer = new Disposer();
  disposer.add(() => { menu.destroy(); main.destroy(); }); // the portaled menu panel must not outlive the component
  return defineComponent(group, "split-button", disposer, { main, menu, chevron });
}

/**
 * Context menu for a target element: opens at the pointer on right click, and on the keyboard (ContextMenu key / Shift+F10) next to the element.
 * The native menu is suppressed only on the target.
 * @param {{ target: HTMLElement, items: MenuItem[], label?: string, onSelect?: Function }} options
 * @returns wrapper around the target with panel, openAt(x, y), close(), isOpen(), destroy()
 */
export function ContextMenu(options = {}) {
  const props = { ...options };
  const target = props.target;
  assertProp(target instanceof HTMLElement, "ContextMenu needs a `target` element");
  const disposer = new Disposer();
  const wrapper = h("span", { class: "vui-contents" }, target);
  let point = { x: 0, y: 0 };
  const anchor = { getBoundingClientRect: () => ({ left: point.x, top: point.y, right: point.x, bottom: point.y, width: 0, height: 0, x: point.x, y: point.y }) };
  const menu = createMenuController({ getItems: () => validate(props.items ?? []), label: props.label ?? msg("Context menu"), anchor, portalContext: target, placement: "bottom-start", offset: 2, onSelect: (i, e) => props.onSelect?.(i, e) });
  const openAt = (x, y) => { point = { x, y }; menu.open("first"); };
  listen(disposer, target, "contextmenu", (event) => {
    event.preventDefault();
    const keyboard = event.clientX === 0 && event.clientY === 0 && event.button !== 2;
    if (keyboard) {
      const r = target.getBoundingClientRect();
      openAt(r.left + Math.min(24, r.width / 2), r.top + Math.min(24, r.height / 2));
    } else openAt(event.clientX, event.clientY);
  });
  disposer.add(() => menu.destroy());
  return defineComponent(wrapper, "context-menu", disposer, { target, panel: menu.panel, openAt, close: () => menu.close(false), isOpen: menu.isOpen });
}

/**
 * A menu opened at a point, with items chosen at open time: the building block for context menus inside bigger components.
 * @param {{ label?: string, onSelect?: (item: MenuItem, event: Event) => void }} [options]
 */
export function createPointMenu({ label = msg("Context menu"), onSelect } = {}) {
  let items = [];
  let point = { x: 0, y: 0 };
  let menu = null;
  const anchor = { getBoundingClientRect: () => ({ left: point.x, top: point.y, right: point.x, bottom: point.y, width: 0, height: 0, x: point.x, y: point.y }) };
  return {
    /** @param {number} x @param {number} y @param {MenuItem[]} list @param {Element} [context] element the menu belongs to (decides where it is portaled) */
    openAt(x, y, list, context = document.body) {
      menu?.destroy();
      items = list;
      point = { x, y };
      if (!items.length) return false;
      menu = createMenuController({ getItems: () => validate(items), label, anchor, portalContext: context, placement: "bottom-start", offset: 2, onSelect });
      menu.open("first");
      return true;
    },
    close: () => menu?.close(true),
    isOpen: () => Boolean(menu?.isOpen()),
    get panel() { return menu?.panel ?? null; },
    destroy() { menu?.destroy(); menu = null; },
  };
}
