import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";

/**
 * Cards on a pile: one on top, the edges of the next ones behind it. Previous / Next buttons and the arrow keys move through them;
 * cards that are not on top stay in the DOM with `hidden`. "2 of 5" says where you are. Reduced motion: the top card changes without
 * the slide.
 * @param {{ cards: any[], label: string, index?: number, loop?: boolean, className?: string, onChange?: (index: number) => void }} options
 *   `cards` are nodes (or text); `index` starts there; `loop` wraps from the last card to the first.
 */
export function CardStack(options) {
  const props = withDefaults({ index: 0, loop: false }, options);
  const cards = props.cards ?? [];
  warnUnless(cards.length > 0, "CardStack needs `cards`");
  warnUnless(props.label, "CardStack needs a `label`");
  const disposer = new Disposer();
  const id = uid("stack");
  const panels = cards.map((card, i) => h("div", { id: `${id}-${i}`, class: "vui-card-stack__card", role: "group", "aria-roledescription": msg("card"),
    "aria-label": msg("{n} of {total}", { n: i + 1, total: cards.length }), hidden: true }, card instanceof Node ? card : String(card)));
  const pile = h("div", { class: "vui-card-stack__pile", "aria-live": "off" }, ...panels);
  const status = h("span", { class: "vui-card-stack__status", "aria-live": "polite" });
  const prev = h("button", { type: "button", class: "vui-card-stack__button", "aria-label": msg("Previous card") }, AppIcon({ name: "arrow-left", size: 16 }));
  const next = h("button", { type: "button", class: "vui-card-stack__button", "aria-label": msg("Next card") }, AppIcon({ name: "arrow-right", size: 16 }));
  const root = h("section", { class: ["vui-card-stack", props.className].filter(Boolean).join(" "), "aria-label": props.label, "aria-roledescription": msg("card stack") },
    pile, h("div", { class: "vui-card-stack__controls" }, prev, status, next));
  let index = Math.max(0, Math.min(props.index, cards.length - 1));

  function paint() {
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    const behind = Math.min(2, cards.length - 1 - (props.loop ? 0 : index));
    root.dataset.behind = String(Math.max(0, props.loop ? Math.min(2, cards.length - 1) : behind));
    status.textContent = msg("{n} of {total}", { n: index + 1, total: cards.length });
    prev.disabled = !props.loop && index === 0;
    next.disabled = !props.loop && index === cards.length - 1;
  }
  function go(to) {
    const count = cards.length;
    const target = props.loop ? (to + count) % count : Math.max(0, Math.min(to, count - 1));
    if (target === index) return;
    const forward = to > index;
    const old = panels[index];
    index = target;
    paint();
    props.onChange?.(index);
    if (prefersReducedMotion() || typeof old.animate !== "function") return;
    // the old card leaves on top of the new one, then takes its hidden state again
    old.hidden = false;
    old.classList.add("vui-card-stack__card--leaving");
    const ease = "cubic-bezier(0.2, 0.8, 0.2, 1)";
    old.animate([{ transform: "translateX(0) rotate(0)", opacity: 1 }, { transform: `translateX(${forward ? -24 : 24}%) rotate(${forward ? -4 : 4}deg)`, opacity: 0 }], { duration: 320, easing: ease })
      .finished.finally(() => { old.classList.remove("vui-card-stack__card--leaving"); old.hidden = panels.indexOf(old) !== index; });
    panels[index].animate([{ transform: "translateY(10px) scale(0.97)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 320, easing: ease });
  }
  listen(disposer, prev, "click", () => go(index - 1));
  listen(disposer, next, "click", () => go(index + 1));
  listen(disposer, root, "keydown", (event) => {
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    const rtl = getComputedStyle(root).direction === "rtl";
    if (event.key === (rtl ? "ArrowLeft" : "ArrowRight")) { event.preventDefault(); go(index + 1); }
    else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) { event.preventDefault(); go(index - 1); }
    else if (event.key === "Home") { event.preventDefault(); go(0); }
    else if (event.key === "End") { event.preventDefault(); go(cards.length - 1); }
  });
  paint();
  return defineComponent(root, "card-stack", disposer, {
    panels,
    getIndex: () => index,
    /** Show card `i` (fires onChange). */
    goTo: (i) => go(i),
    next: () => go(index + 1),
    previous: () => go(index - 1),
  });
}
