import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Popover } from "../overlays/popover.js";
import { formatRelative } from "./relative-time.js";

/**
 * Bell button with an unread count that opens a list of notifications.
 * @param {{ label?: string, items?: {id: string, title: string, body?: string, time?: string, unread?: boolean}[], onSelect?: (id: string) => void, onReadAll?: () => void }} options
 */
export function NotificationCenter({ label = msg("Notifications"), items = [], onSelect, onReadAll } = {}) {
  items ??= [];
  const disposer = new Disposer();
  let list = items.map((item) => ({ ...item }));
  const badge = h("span", { class: "vui-bell__badge", "aria-hidden": "true" });
  const trigger = h("button", { type: "button", class: "vui-bell" }, h("span", { class: "vui-bell__icon", "aria-hidden": "true" }, AppIcon({ name: "bell" })), badge);
  const ul = h("ul", { class: "vui-inbox__list" });
  const empty = h("p", { class: "vui-inbox__empty" }, msg("You are all caught up."));
  const readAll = h("button", { type: "button", class: "vui-textbutton" }, msg("Mark all as read"));
  const panel = h("div", { class: "vui-inbox" }, h("div", { class: "vui-inbox__header" }, h("h2", { class: "vui-inbox__title" }, label), readAll), ul, empty);
  const popover = Popover({ trigger, content: panel, label, placement: "bottom-end" });
  const status = h("span", { role: "status", class: "ui:sr-only" });
  const root = h("span", { class: "vui-inline-action" }, popover, status);
  const unread = () => list.filter((i) => i.unread).length;
  // a date is shown as "5 minutes ago"; any other text ("just now", "Tuesday") is shown as given
  const when = (time) => {
    const date = /^\d{4}-\d{2}-\d{2}/.test(time) ? new Date(time) : null;
    return date && !Number.isNaN(date.getTime())
      ? h("time", { class: "vui-inbox__time", datetime: time, title: date.toLocaleString() }, formatRelative(date))
      : h("span", { class: "vui-inbox__time" }, time);
  };
  function paint() {
    const n = unread();
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.hidden = n === 0;
    readAll.disabled = n === 0;
    trigger.setAttribute("aria-label", n ? msg("{label}, {n} unread", { label, n }) : label);
    empty.hidden = list.length > 0;
    ul.replaceChildren(...list.map((item) => h("li", {}, h("button", { type: "button", class: "vui-inbox__item", "data-id": item.id, "data-unread": String(Boolean(item.unread)) },
      h("span", { class: "vui-inbox__name" }, item.title, item.unread ? h("span", { class: "ui:sr-only" }, ` (${msg("Unread")})`) : null),
      item.body ? h("span", { class: "vui-inbox__body" }, item.body) : null,
      item.time ? when(item.time) : null))));
  }
  listen(disposer, ul, "click", (event) => {
    const button = event.target.closest("[data-id]");
    if (!button) return;
    const item = list.find((i) => i.id === button.dataset.id);
    item.unread = false;
    paint();
    ul.querySelector(`[data-id="${CSS.escape(item.id)}"]`)?.focus();
    onSelect?.(item.id);
  });
  listen(disposer, readAll, "click", () => {
    list.forEach((i) => { i.unread = false; });
    paint();
    ul.querySelector("button")?.focus();
    onReadAll?.();
  });
  function add(item) {
    list = [{ unread: true, ...item }, ...list];
    paint();
    status.textContent = msg("New notification: {title}", { title: item.title });
    trigger.removeAttribute("data-ring");
    void trigger.offsetWidth; // restarts the animation
    trigger.setAttribute("data-ring", "");
  }
  paint();
  disposer.add(() => popover.destroy());
  return defineComponent(root, "notification-center", disposer, { add, unreadCount: unread });
}
