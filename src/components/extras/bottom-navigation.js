import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon, iconFrom } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Bar of primary destinations for small screens.
 * @param {{ items: {id: string, label: string, href?: string, icon?: string|Node, badge?: string|number}[], current?: string, label?: string, fixed?: boolean, onNavigate?: (item: {id: string, label: string, href?: string, icon?: string|Node, badge?: string|number}, event: Event) => void }} options
 */
export function BottomNavigation({ items = [], current, label = msg("Primary"), fixed = false, onNavigate } = {}) {
  items ??= [];
  assertProp(items.length, "BottomNavigation needs `items`");
  const disposer = new Disposer();
  const links = items.map((item) => h("a", { href: item.href ?? "#", class: "vui-bottomnav__link", "data-id": item.id },
    h("span", { class: "vui-bottomnav__icon", "aria-hidden": "true" }, iconFrom(item.icon) ?? AppIcon({ name: "circle" })),
    h("span", {}, item.label),
    item.badge != null ? h("span", { class: "vui-bottomnav__badge" }, String(item.badge), h("span", { class: "ui:sr-only" }, " new")) : null));
  const root = h("nav", { class: "vui-bottomnav", "aria-label": label, "data-fixed": String(fixed) }, ...links);
  const setCurrent = (id) => links.forEach((a) => (a.dataset.id === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  listen(disposer, root, "click", (event) => {
    const a = event.target.closest("a[data-id]");
    if (!a) return;
    const item = items.find((x) => x.id === a.dataset.id);
    if (!item.href) event.preventDefault();
    setCurrent(item.id);
    onNavigate?.(item, event);
  });
  setCurrent(current ?? items[0].id);
  return defineComponent(root, "bottom-navigation", disposer, { setCurrent });
}
