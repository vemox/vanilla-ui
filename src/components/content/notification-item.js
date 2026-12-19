import { append, h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { IconButton } from "../actions/button.js";
import { make } from "./content-shared.js";

/**
 * One entry of a notification centre.
 * @param {{ title: string, message?: string, time?: string|number|Date, unread?: boolean, actions?: any, onDismiss?: () => void, onRead?: () => void, locale?: string, className?: string }} options
 */
export function NotificationItem({ title, message, time, unread = false, actions, onDismiss, onRead, locale, className } = {}) {
  assertProp(title, "NotificationItem needs a `title`");
  const disposer = new Disposer();
  const id = uid("notification");
  const flag = h("span", { class: "vui-notice__dot" }, h("span", { class: "ui:sr-only" }, msg("Unread")));
  const body = h("div", { class: "vui-notice__body" }, h("p", { id, class: "vui-notice__title" }, title), message ? h("p", { class: "vui-notice__message" }, message) : null,
    time ? h("time", { class: "vui-notice__time", datetime: new Date(time).toISOString() }, new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(time))) : null);
  const row = h("div", { class: "vui-notice__actions" });
  if (actions) append(row, actions);
  const root = h("article", { class: ["vui-notice", className], "aria-labelledby": id }, flag, body, row);
  function setUnread(value) { root.dataset.unread = String(Boolean(value)); flag.hidden = !value; }
  if (onDismiss) {
    const dismiss = IconButton({ icon: AppIcon({ name: "close" }), label: msg("Dismiss: {title}", { title }), size: "sm", onClick: () => { onDismiss(); root.destroy(); } });
    row.append(dismiss);
    disposer.add(() => dismiss.destroy());
  }
  listen(disposer, body, "click", () => { if (root.dataset.unread === "true") { setUnread(false); onRead?.(); } });
  setUnread(unread);
  return make(root, "notification-item", { setUnread }, disposer);
}
