import { h } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";

/**
 * A thin vertical rail with a bead that follows how far a scrolling container you pass has scrolled (a long panel, a chat, a
 * code view). Not the page: for a bar across the top of the page, use ScrollProgress. Decorative: the container keeps its own
 * scrollbar and keyboard scrolling. Reduced motion: the bead jumps to its place instead of gliding.
 * @param {{ target: HTMLElement, className?: string }} options
 */
export function ScrollRail(options) {
  const props = { ...options };
  warnUnless(props.target instanceof HTMLElement, "ScrollRail needs a `target` element that scrolls");
  const disposer = new Disposer();
  const bead = h("span", { class: "vui-scroll-rail__bead" });
  const fill = h("span", { class: "vui-scroll-rail__fill" });
  const root = h("div", { class: ["vui-scroll-rail", props.className].filter(Boolean).join(" "), "aria-hidden": "true" }, fill, bead);
  let frame = 0;
  let fraction = 0;
  function measure() {
    frame = 0;
    const target = props.target;
    const range = target ? target.scrollHeight - target.clientHeight : 0;
    fraction = range > 0 ? Math.min(1, Math.max(0, target.scrollTop / range)) : 0;
    root.dataset.glide = String(!prefersReducedMotion());
    root.dataset.scrollable = String(range > 0);
    root.style.setProperty("--vui-rail-progress", String(fraction));
  }
  const schedule = () => { frame ||= requestAnimationFrame(measure); };
  if (props.target) {
    listen(disposer, props.target, "scroll", schedule, { passive: true });
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(schedule);
      observer.observe(props.target);
      if (props.target.firstElementChild) observer.observe(props.target.firstElementChild);
      disposer.add(() => observer.disconnect());
    }
  }
  disposer.add(() => cancelAnimationFrame(frame));
  measure();
  return defineComponent(root, "scroll-rail", disposer, {
    /** How far the target has scrolled, 0-1. */
    getProgress: () => fraction,
    /** Measure again now (after changing the target's content without a resize). */
    refresh: measure,
  });
}
