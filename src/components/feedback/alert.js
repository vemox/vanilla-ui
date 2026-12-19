import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const VARIANTS = ["info", "success", "warning", "error"];

/**
 * Inline alert. Errors and warnings use role="alert" (assertive); info/success use role="status" (polite).
 * @param {{ variant?: "info"|"success"|"warning"|"error", title?: string, description?: string|Node, dismissible?: boolean,
 *   onDismiss?: () => void, className?: string }} [props]
 */
export function Alert({ variant = "info", title, description, dismissible = false, onDismiss, className } = {}) {
  const disposer = new Disposer();
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  const icon = AppIcon({ name: VARIANTS.includes(variant) ? variant : "info", className: "vui-alert__icon", strokeWidth: 2 });
  const body = h("div", { class: "vui-alert__body" },
    title ? h("p", { class: "vui-alert__title" }, title) : null,
    description != null ? h("div", { class: title ? "vui-alert__desc" : "" }, description) : null,
  );
  const root = h("div", { role, class: cx("vui-alert", className), "data-variant": VARIANTS.includes(variant) ? variant : "info" }, icon, body);
  const component = defineComponent(root, "alert", disposer);

  if (dismissible) {
    const close = h("button", { type: "button", "aria-label": msg("Dismiss"), class: "vui-dismiss" }, AppIcon({ name: "close" }));
    listen(disposer, close, "click", () => {
      onDismiss?.();
      component.destroy();
    });
    root.append(close);
  }
  return component;
}
