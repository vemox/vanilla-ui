import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";

/**
 * One word in a sentence that changes every few seconds ("Build forms / tables / editors"), sliding up while the width eases to the
 * next word. Assistive tech gets every word once, in a visually hidden list, and no live region fires on the timer. Reduced motion:
 * the first word, no cycle. Pauses while the tab is hidden and while the pointer or focus is on it.
 * @param {{ words: string[], interval?: number, label?: string, className?: string }} options
 *   `interval` ms per word (default 2600); `label` is put before the hidden list of words (none by default: "forms, tables, or editors").
 */
export function TextSwap(options) {
  const props = withDefaults({ interval: 2600 }, options);
  const words = (props.words ?? []).map(String).filter(Boolean);
  warnUnless(words.length > 0, "TextSwap needs `words`");
  const disposer = new Disposer();
  const word = h("span", { class: "vui-text-swap__word" }, words[0] ?? "");
  const visual = h("span", { class: "vui-text-swap__visual", "aria-hidden": "true" }, word);
  // read as part of the sentence: "Build forms, data tables, or editors today."
  const joined = typeof Intl.ListFormat === "function" ? new Intl.ListFormat(document.documentElement.lang || undefined, { type: "disjunction" }).format(words) : words.join(", ");
  const list = h("span", { class: "ui:sr-only" }, props.label ? `${props.label} ${joined}` : joined);
  const root = h("span", { class: ["vui-text-swap", props.className].filter(Boolean).join(" ") }, visual, list);
  let index = 0;
  let timer = 0;
  let held = false;

  function swap() {
    if (held || document.hidden || words.length < 2) return;
    const fromWidth = visual.getBoundingClientRect().width;
    const old = word.cloneNode(true);
    old.classList.add("vui-text-swap__word--out");
    index = (index + 1) % words.length;
    word.textContent = words[index];
    root.dataset.index = String(index);
    if (typeof visual.animate !== "function" || prefersReducedMotion()) return;
    visual.append(old);
    const toWidth = word.getBoundingClientRect().width;
    const ease = "cubic-bezier(0.2, 0.8, 0.2, 1)";
    visual.animate([{ width: `${fromWidth}px` }, { width: `${toWidth}px` }], { duration: 420, easing: ease });
    word.animate([{ transform: "translateY(0.9em)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 420, easing: ease });
    old.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-0.9em)", opacity: 0 }], { duration: 360, easing: ease, fill: "forwards" })
      .finished.then(() => old.remove(), () => old.remove());
  }
  function play() {
    clearInterval(timer);
    if (prefersReducedMotion() || words.length < 2) return;
    timer = setInterval(swap, Math.max(1200, props.interval));
  }
  for (const type of ["pointerenter", "focusin"]) listen(disposer, root, type, () => { held = true; });
  for (const type of ["pointerleave", "focusout"]) listen(disposer, root, type, () => { held = false; });
  play();
  disposer.add(() => clearInterval(timer));
  return defineComponent(root, "text-swap", disposer, {
    /** Index of the word on screen. */
    getIndex: () => index,
    /** Show the next word now (also under reduced motion). */
    next() { const was = held; held = false; swap(); held = was; },
  });
}
