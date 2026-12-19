import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Two-sided card turned over by a button. The hidden side is inert.
 * @param {{ front: any, back: any, label: string, flipLabel?: string, backLabel?: string, onFlip?: (flipped: boolean) => void }} options
 */
export function FlipCard({ front, back, label, flipLabel = msg("Show details"), backLabel = msg("Show front"), onFlip } = {}) {
  assertProp(label, "FlipCard needs a `label`");
  const disposer = new Disposer();
  const face = (side, content) => h("div", { class: `vui-flip__face vui-flip__${side}` }, content);
  const faces = [face("front", front), face("back", back)];
  const inner = h("div", { class: "vui-flip__inner" }, ...faces);
  const button = h("button", { type: "button", class: "vui-textbutton vui-flip__button" });
  const root = h("div", { class: "vui-flip", role: "group", "aria-label": label }, inner, button);
  let flipped = false;
  function flip(next = !flipped) {
    const changed = next !== flipped;
    flipped = next;
    root.dataset.flipped = String(flipped);
    faces[0].inert = flipped;
    faces[1].inert = !flipped;
    faces[0].setAttribute("aria-hidden", String(flipped));
    faces[1].setAttribute("aria-hidden", String(!flipped));
    button.textContent = flipped ? backLabel : flipLabel;
    if (changed) onFlip?.(flipped);
  }
  listen(disposer, button, "click", () => flip());
  flip(false);
  return defineComponent(root, "flip-card", disposer, { flip, isFlipped: () => flipped });
}
