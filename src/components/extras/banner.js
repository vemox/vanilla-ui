import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Page-wide message strip.
 * @param {{ message: string, variant?: "info"|"success"|"warning"|"error", action?: {label: string, onClick?: Function}, dismissible?: boolean, onDismiss?: () => void, label?: string }} options
 */
export function Banner({ message, variant = "info", action, dismissible = true, onDismiss, label = msg("Announcement") } = {}) {
  assertProp(message, "Banner needs a `message`");
  const disposer = new Disposer();
  const act = action ? h("button", { type: "button", class: "vui-textbutton" }, action.label) : null;
  const close = dismissible ? h("button", { type: "button", class: "vui-banner__close", "aria-label": msg("Dismiss") }, AppIcon({ name: "close" })) : null;
  const text = h("p", { class: "vui-banner__text" }, message);
  const root = h("div", { class: "vui-banner", role: "region", "aria-label": label, "data-variant": variant }, text, act, close);
  if (act) listen(disposer, act, "click", (e) => action.onClick?.(e));
  if (close) listen(disposer, close, "click", () => { root.hidden = true; onDismiss?.(); });
  return defineComponent(root, "banner", disposer, { show() { root.hidden = false; }, setMessage(next) { text.textContent = next; } });
}
