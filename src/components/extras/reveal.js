import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Content that fades and rises into place when it scrolls into view. It is hidden only visually, so assistive technology always has it.
 * @param {{ children?: any, effect?: "up"|"fade"|"scale", stagger?: boolean, delay?: number, once?: boolean }} options `stagger` animates each child in turn
 */
export function Reveal({ children, effect = "up", stagger = false, delay = 0, once = true } = {}) {
  const disposer = new Disposer();
  const root = h("div", { class: "vui-reveal", "data-effect": effect, "data-stagger": stagger ? "true" : null }, children);
  root.style.setProperty("--vui-reveal-delay", `${delay}ms`);
  [...root.children].forEach((child, i) => child.style.setProperty("--vui-index", String(Math.min(i, 12))));
  if (typeof IntersectionObserver !== "function") root.dataset.shown = "true";
  else {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible) root.dataset.shown = "true";
      else if (!once) delete root.dataset.shown;
      if (visible && once) observer.disconnect();
    }, { threshold: 0.15 });
    observer.observe(root);
    disposer.add(() => observer.disconnect());
  }
  // keyboard users must never land on something still invisible
  listen(disposer, root, "focusin", () => { root.dataset.shown = "true"; });
  return defineComponent(root, "reveal", disposer, {});
}
