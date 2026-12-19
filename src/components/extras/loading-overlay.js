import { append, h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Spinner } from "../feedback/spinner.js";

/**
 * Covers a region while it is busy. The content underneath cannot be clicked or focused meanwhile.
 * @param {{ children?: any, active?: boolean, label?: string }} options
 */
export function LoadingOverlay({ children, active = false, label = msg("Loading") } = {}) {
  const content = h("div", { class: "vui-overlay__content" });
  append(content, children);
  const spinner = Spinner({ label, decorative: true });
  const status = h("span", { role: "status", class: "ui:sr-only" });
  const veil = h("div", { class: "vui-overlay__veil" }, spinner, h("span", { "aria-hidden": "true" }, label));
  const root = h("div", { class: "vui-overlay" }, content, veil, status);
  let on = false;
  function setActive(next) {
    on = Boolean(next);
    veil.hidden = !on;
    content.inert = on;
    root.setAttribute("aria-busy", String(on));
    status.textContent = on ? label : "";
  }
  setActive(active);
  return defineComponent(root, "loading-overlay", new Disposer(), { content, setActive, isActive: () => on });
}
