import { append, h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";

/**
 * Card shown on hover or keyboard focus of a link or button. It is extra information only: keep the same content reachable elsewhere.
 * @param {{ trigger: HTMLElement, content: any, openDelay?: number, closeDelay?: number }} options
 */
export function HoverCard({ trigger, content, openDelay = 350, closeDelay = 200 } = {}) {
  assertProp(trigger instanceof HTMLElement, "HoverCard needs a `trigger` element");
  const disposer = new Disposer();
  const id = uid("hovercard");
  const card = h("div", { id, class: "vui-popup vui-hovercard", role: "tooltip" });
  append(card, content);
  const wrapper = h("span", { class: "vui-inline-action" }, trigger);
  const floating = createFloating({ anchor: trigger, floating: card, placement: "bottom-start", offset: 6 });
  wrapper.append(card);
  trigger.setAttribute("aria-describedby", id);
  let timer = null;
  let release = null;
  const set = (open) => {
    clearTimeout(timer);
    if (open) { floating.show(); release ??= pushLayer({ onEscape: (e) => { e.preventDefault(); set(false); } }); }
    else { floating.hide(); release?.(); release = null; }
  };
  const later = (open, delay) => { clearTimeout(timer); timer = setTimeout(() => set(open), delay); };
  for (const el of [trigger, card]) {
    listen(disposer, el, "pointerenter", (e) => { if (e.pointerType !== "touch") later(true, openDelay); });
    listen(disposer, el, "pointerleave", () => later(false, closeDelay));
  }
  listen(disposer, trigger, "focus", () => set(true));
  listen(disposer, trigger, "blur", () => later(false, closeDelay));
  disposer.add(() => { set(false); floating.destroy(); });
  return defineComponent(wrapper, "hover-card", disposer, { card, show: () => set(true), hide: () => set(false), isOpen: floating.isShown });
}
