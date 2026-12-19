import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { content } from "./layout-shared.js";

/**
 * Show/hide section on the native <details> element.
 * @param {{ title?: string, children?: any, open?: boolean, onToggle?: (open: boolean) => void, className?: string }} [options]
 */
export function Collapsible({ title, children, open = false, onToggle, className } = {}) {
  const disposer = new Disposer();
  const body = content(h("div", { class: "vui-collapsible__body" }), children);
  const root = h("details", { class: ["vui-collapsible", className] }, h("summary", { class: "vui-collapsible__summary" }, title), body);
  root.open = open;
  listen(disposer, root, "toggle", () => onToggle?.(root.open));
  return defineComponent(root, "collapsible", disposer, { body, isOpen: () => root.open, toggle(force) { root.open = force ?? !root.open; } });
}
