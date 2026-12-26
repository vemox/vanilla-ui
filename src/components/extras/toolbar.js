import { append, h } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Toolbar: one Tab stop, arrow keys move between its controls.
 * @param {{ label: string, items: Node[], orientation?: "horizontal"|"vertical", className?: string }} options
 */
export function Toolbar({ label, items = [], orientation = "horizontal", className } = {}) {
  items ??= [];
  warnUnless(label, "Toolbar without `label` has no accessible name");
  const disposer = new Disposer();
  const root = h("div", { role: "toolbar", "aria-label": label, "aria-orientation": orientation, class: ["vui-toolbar", className] });
  append(root, items);
  const selector = "button, a[href]";
  const controls = () => [...root.querySelectorAll(selector)];
  const roving = rovingTabindex(root, { selector, orientation }, disposer);
  roving.setActive(controls().find((el) => !el.disabled));
  listen(disposer, root, "focusin", (event) => { const el = event.target.closest(selector); if (el) roving.setActive(el); });
  return defineComponent(root, "toolbar", disposer, {});
}
