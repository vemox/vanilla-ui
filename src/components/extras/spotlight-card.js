import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Surface with a soft light that follows the pointer. Purely decorative.
 * @param {{ children?: any }} options
 */
export function SpotlightCard({ children } = {}) {
  const disposer = new Disposer();
  const body = h("div", { class: "vui-spotlight__body" }, children);
  const root = h("div", { class: "vui-spotlight" }, body);
  listen(disposer, root, "pointermove", (event) => {
    const box = root.getBoundingClientRect();
    root.style.setProperty("--vui-spot-x", `${event.clientX - box.left}px`);
    root.style.setProperty("--vui-spot-y", `${event.clientY - box.top}px`);
  });
  return defineComponent(root, "spotlight-card", disposer, { body });
}
