import { h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Link that stays hidden until focused and jumps past repeated content.
 * @param {{ target: HTMLElement|string, label?: string }} options
 */
export function SkipLink({ target, label = msg("Skip to content") } = {}) {
  assertProp(target, "SkipLink needs a `target`");
  const disposer = new Disposer();
  const root = h("a", { class: "vui-skiplink", href: typeof target === "string" ? target : `#${(target.id ||= uid("content"))}` }, label);
  listen(disposer, root, "click", (event) => {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return;
    event.preventDefault();
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus();
    el.scrollIntoView?.({ block: "start" });
  });
  return defineComponent(root, "skip-link", disposer, {});
}
