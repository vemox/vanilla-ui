import { h, uid } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp01 } from "./motion-shared.js";

/**
 * Thin bar showing how far the page (or `target`) has been scrolled.
 * @param {{ target?: HTMLElement|Window, label?: string, fixed?: boolean }} options `fixed: false` keeps it in the flow
 */
export function ScrollProgress({ target = window, label = msg("Reading progress"), fixed = true } = {}) {
  target ??= window;
  const disposer = new Disposer();
  const bar = h("div", { class: "vui-scrollprogress__bar" });
  const root = h("div", { id: uid("scroll"), class: "vui-scrollprogress", "data-fixed": String(fixed), role: "progressbar", "aria-label": label, "aria-valuemin": "0", "aria-valuemax": "100" }, bar);
  function update() {
    const el = target === window ? document.documentElement : target;
    const range = el.scrollHeight - el.clientHeight;
    const ratio = range > 0 ? clamp01(el.scrollTop / range) : 0;
    bar.style.transform = `scaleX(${ratio})`;
    root.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
  }
  listen(disposer, target, "scroll", update, { passive: true });
  listen(disposer, window, "resize", update);
  update();
  return defineComponent(root, "scroll-progress", disposer, { update });
}
