import { h, uid } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { autoUpdate, computePosition } from "../../core/position.js";
import { link } from "./navigation-shared.js";

/**
 * Site navigation using the disclosure pattern: items are links, or buttons that show a panel of links (`items`).
 * One panel is open at a time; Escape and outside presses close it.
 * @param {{ items?: { label: string, href?: string, icon?: string|Node, badge?: string|number, id?: string, current?: boolean, items?: any[] }[], label?: string, onNavigate?: (item: any, event: Event) => void, className?: string }} [options]
 */
export function NavigationMenu({ items = [], label = msg("Main"), onNavigate, className } = {}) {
  items ??= [];
  const disposer = new Disposer();
  const list = h("ul", { class: "vui-navmenu__list" });
  const root = h("nav", { "aria-label": label, class: ["vui-navmenu", className] }, list);
  const toggles = [];
  let open = null;
  let live = null;
  function close(restore = false) {
    if (!open) return;
    const { button, panel } = open;
    button.setAttribute("aria-expanded", "false");
    panel.hidden = true;
    live.dispose();
    live = null;
    open = null;
    if (restore) button.focus();
  }
  function show(entry) {
    close();
    open = entry;
    live = new Disposer();
    entry.button.setAttribute("aria-expanded", "true");
    entry.panel.hidden = false;
    // position: fixed escapes scrolling/clipping ancestors while the panel stays next to its button in the Tab order.
    const place = () => {
      const size = entry.panel.getBoundingClientRect();
      const at = computePosition(entry.button.getBoundingClientRect(), { width: size.width, height: size.height }, { placement: "bottom-start", offset: 4 });
      entry.panel.style.left = `${at.x}px`;
      entry.panel.style.top = `${at.y}px`;
    };
    place();
    autoUpdate(entry.panel, place, live);
    live.add(pushLayer({ onEscape(event) { event.preventDefault(); close(true); } }));
    onOutsidePress(() => [entry.item], () => close(), live);
  }
  list.append(...items.map((item) => {
    if (!item.items) return h("li", {}, link(item, { class: "vui-navmenu__link" }));
    const panelId = uid("navpanel");
    const button = h("button", { type: "button", class: "vui-navmenu__link", "aria-expanded": "false", "aria-controls": panelId }, item.label, AppIcon({ name: "chevron-down", className: "vui-navmenu__chevron" }));
    const panel = h("ul", { id: panelId, class: "vui-navmenu__panel", hidden: true }, ...item.items.map((child) => h("li", {}, link(child, { class: "vui-navmenu__link" }))));
    const li = h("li", { class: "vui-navmenu__group" }, button, panel);
    const entry = { button, panel, item: li };
    toggles.push(entry);
    listen(disposer, button, "click", () => (open === entry ? close() : show(entry)));
    listen(disposer, li, "focusout", (event) => { if (open === entry && event.relatedTarget && !li.contains(event.relatedTarget)) close(); });
    return li;
  }));
  listen(disposer, list, "click", (event) => {
    const a = event.target.closest("a");
    if (!a) return;
    onNavigate?.(a.getAttribute("href"), event);
    close();
  });
  disposer.add(() => close());
  return defineComponent(root, "navigation-menu", disposer, { close: () => close() });
}
