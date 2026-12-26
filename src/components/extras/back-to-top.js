import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * "Back to top" button, shown once the page (or `target`) has scrolled further than `threshold` pixels.
 * @param {{ target?: HTMLElement|Window, threshold?: number, label?: string, fixed?: boolean }} options `fixed: false` keeps it in the flow
 */
export function BackToTop({ target = window, threshold = 300, label = msg("Back to top"), fixed = true } = {}) {
  target ??= window;
  const disposer = new Disposer();
  const button = h("button", { type: "button", class: "vui-backtotop", "data-fixed": String(fixed), "aria-label": label, title: label }, AppIcon({ name: "arrow-up" }));
  const offset = () => (target === window ? window.scrollY : target.scrollTop);
  const sync = () => { button.hidden = offset() <= threshold; };
  listen(disposer, target, "scroll", sync, { passive: true });
  listen(disposer, button, "click", () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollTo?.({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const focusTarget = target === window ? document.querySelector("main") ?? document.body : target;
    if (!focusTarget.hasAttribute("tabindex")) focusTarget.setAttribute("tabindex", "-1");
    focusTarget.focus({ preventScroll: true });
  });
  sync();
  return defineComponent(button, "back-to-top", disposer, { refresh: sync });
}
