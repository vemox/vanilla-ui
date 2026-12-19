import { h, svg as s } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";

/**
 * A word with a hand-drawn underline that draws once, the first time the word scrolls into view. The text stays plain
 * text in the flow; the stroke is decorative (aria-hidden) and uses the primary token. Under reduced motion it is
 * already drawn.
 * @param {{ text: string, className?: string, threshold?: number }} options `threshold` how much of the word must be visible (0-1, default 0.6)
 */
export function PointerHighlight({ text, className, threshold = 0.6 } = {}) {
  const disposer = new Disposer();
  // a drawn stroke, not an icon: built with the svg() helper
  const svg = s("svg", { class: "vui-phl__line", viewBox: "0 0 100 10", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
    s("path", { d: "M1.5 7.2 C 22 3.8, 48 3.2, 74 4.6 S 94 6.4, 98.5 5.2" }));
  const root = h("span", { class: ["vui-phl", className].filter(Boolean).join(" ") }, h("span", { class: "vui-phl__text" }, String(text ?? "")), svg);

  // the stroke does not scale with the box (non-scaling stroke), so its dash is in screen pixels: about the word's width
  const draw = () => {
    const width = svg.getBoundingClientRect?.().width || 0;
    if (width) root.style.setProperty("--vui-phl-length", `${Math.ceil(width * 1.05) + 4}px`);
    root.setAttribute("data-drawn", "");
  };
  if (prefersReducedMotion() || typeof IntersectionObserver !== "function") draw();
  else {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { draw(); observer.disconnect(); }
    }, { threshold });
    observer.observe(root);
    disposer.add(() => observer.disconnect());
  }

  return defineComponent(root, "pointer-highlight", disposer, {
    /** Draw the line again from the start. */
    replay() {
      root.removeAttribute("data-drawn");
      void root.offsetWidth;
      draw();
    },
    /** @param {{ text?: string }} patch */
    update({ text: next } = {}) { if (next != null) root.querySelector(".vui-phl__text").textContent = String(next); },
  });
}
