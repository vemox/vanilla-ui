import { h, svg, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";

const nodes = (value) => (value == null || value === false ? [] : (Array.isArray(value) ? value : [value]).filter((v) => v != null && v !== false)
  .map((v) => (v instanceof Node ? v : document.createTextNode(String(v)))));

/**
 * A rounded frame with a stroke segment travelling around its border, for the one thing on a screen that is live (a running job, the
 * recommended plan). The optional glow is a second, wider stroke at low opacity, not a blur. Colour: `color` of the element (the
 * primary by default). Reduced motion: the segment rests in one place. The animation pauses while the tab is hidden.
 * @param {{ children?: any, duration?: number, length?: number, glow?: boolean, width?: number, className?: string }} [options]
 *   `duration` ms per lap (default 4000); `length` share of the perimeter the segment covers (default 0.22); `width` stroke px (default 1).
 */
export function BorderTrace(options = {}) {
  const props = withDefaults({ duration: 4000, length: 0.22, glow: false, width: 1 }, options);
  const disposer = new Disposer();
  const content = h("div", { class: "vui-border-trace__content" }, ...nodes(props.children));
  const shape = () => svg("rect", { x: "0.5", y: "0.5", pathLength: "1", fill: "none" });
  const glow = shape();
  const run = shape();
  glow.setAttribute("class", "vui-border-trace__glow");
  run.setAttribute("class", "vui-border-trace__run");
  const overlay = svg("svg", { class: "vui-border-trace__svg", "aria-hidden": "true", focusable: "false" }, glow, run);
  const root = h("div", { class: ["vui-border-trace", props.className].filter(Boolean).join(" ") }, content, overlay);
  let animations = [];

  function size() {
    const w = root.clientWidth;
    const hgt = root.clientHeight;
    const radius = parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0;
    overlay.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    for (const r of [glow, run]) {
      r.setAttribute("width", String(Math.max(0, w - 1)));
      r.setAttribute("height", String(Math.max(0, hgt - 1)));
      r.setAttribute("rx", String(Math.max(0, radius - 0.5)));
    }
  }
  function style() {
    const len = Math.min(0.9, Math.max(0.02, props.length));
    for (const r of [glow, run]) r.setAttribute("stroke-dasharray", `${len} ${1 - len}`);
    run.setAttribute("stroke-width", String(props.width));
    glow.setAttribute("stroke-width", String(props.width * 5));
    glow.style.display = props.glow ? "" : "none";
  }
  function stop() { for (const a of animations) a.cancel(); animations = []; }
  function start() {
    stop();
    root.dataset.motion = prefersReducedMotion() ? "static" : "running";
    if (prefersReducedMotion() || typeof run.animate !== "function") return;
    const frames = [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }];
    const timing = { duration: Math.max(600, props.duration), iterations: Infinity, easing: "linear" };
    animations = [run.animate(frames, timing), glow.animate(frames, timing)];
    if (document.hidden) for (const a of animations) a.pause();
  }
  style();
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(size);
    observer.observe(root);
    disposer.add(() => observer.disconnect());
  }
  listen(disposer, document, "visibilitychange", () => { for (const a of animations) (document.hidden ? a.pause() : a.play()); });
  start();
  disposer.add(stop);
  return defineComponent(root, "border-trace", disposer, {
    content,
    /** Change duration, length, glow or width; `children` replaces the content. */
    update(patch) {
      assignOptions(props, patch);
      if ("children" in patch) content.replaceChildren(...nodes(patch.children));
      style();
      size();
      start();
    },
  });
}
