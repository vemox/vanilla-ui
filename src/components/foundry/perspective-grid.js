import { h, withDefaults, assignOptions } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";
import { onThemeChange } from "../../themes/theme-manager.js";

const easeOut = (t) => 1 - (1 - t) ** 3;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * A one-point perspective floor drawn on a canvas: rows that crowd toward a horizon and rails that meet at a vanishing
 * point. Decorative (aria-hidden). The line colour is the element's `color` (set it with a token; the default is the
 * foreground token at low strength). It repaints when the theme changes through setTheme() or the system scheme; after
 * changing data-theme on an ancestor yourself, call redraw(). It draws in once from the horizon, 700ms, and is
 * static under reduced motion. It fills its container: give the container a size.
 * @param {{ density?: number, horizon?: number, fade?: number, vanishX?: number, strength?: number, animate?: boolean, className?: string }} [options]
 *   `density` rails across the visible width (4-64, default 18). `horizon` height of the horizon as a fraction of the box (0.05-0.95, default 0.42).
 *   `fade` how much the lines fade toward the horizon (0-1, default 0.85). `vanishX` the vanishing point across the box (0-1, default 0.5).
 *   `strength` line opacity (0-1, default 0.1). `animate` false draws the final frame at once.
 */
export function PerspectiveGrid(options = {}) {
  const props = withDefaults({ density: 18, horizon: 0.42, fade: 0.85, vanishX: 0.5, strength: 0.1, animate: true }, options);
  const disposer = new Disposer();
  const canvas = h("canvas", { class: "vui-pgrid__canvas" });
  const root = h("div", { class: ["vui-pgrid", props.className].filter(Boolean).join(" "), "aria-hidden": "true" }, canvas);
  let frame = 0;
  let progress = props.animate && !prefersReducedMotion() ? 0 : 1;
  let size = { width: 0, height: 0, ratio: 1 };

  function draw() {
    const ctx = canvas.getContext?.("2d");
    if (!ctx || !size.width || !size.height) return;
    const { width: W, height: H, ratio } = size;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const horizon = H * clamp(props.horizon, 0.05, 0.95);
    const vx = W * clamp(props.vanishX, 0, 1);
    const depth = H - horizon;
    const p = easeOut(clamp(progress, 0, 1));
    const reach = horizon + depth * p;
    ctx.strokeStyle = getComputedStyle(root).color; // a token, read back from CSS
    ctx.lineWidth = 1;
    ctx.globalAlpha = clamp(props.strength, 0, 1);
    ctx.beginPath();
    // rails: evenly spaced where they leave the bottom edge, two widths wide so the sides are covered too. They start at
    // the farthest row, not at the vanishing point, so the far floor does not turn into a bright wedge of converging lines.
    const rails = clamp(Math.round(props.density), 4, 64);
    const span = W * 2;
    const far = 0.1; // depth fraction of the farthest row (z = 10)
    const t = (reach - horizon) / depth;
    if (t > far) {
      for (let i = 0; i <= rails * 2; i++) {
        const bx = vx - span / 2 + (span * i) / (rails * 2);
        ctx.moveTo(vx + (bx - vx) * far, horizon + depth * far);
        ctx.lineTo(vx + (bx - vx) * t, reach);
      }
    }
    // rows: equal steps in depth, so they crowd toward the horizon (screen y = horizon + depth / z)
    const rows = Math.max(6, Math.round(rails * 0.75));
    for (let k = 1; k <= rows; k++) {
      const z = 1 + ((rows - k) * 9) / rows; // 1 (nearest, bottom) ... 10 (farthest)
      const y = horizon + depth / z;
      if (y > reach) continue;
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(W, Math.round(y) + 0.5);
    }
    ctx.moveTo(0, Math.round(horizon) + 0.5);
    ctx.lineTo(W * p + (W - W * p) / 2, Math.round(horizon) + 0.5);
    ctx.stroke();
    // fade toward the horizon: keep the drawn pixels, scaled by a vertical alpha ramp (a mask, not a colour)
    const fade = clamp(props.fade, 0, 1);
    if (fade > 0) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-in";
      const ramp = ctx.createLinearGradient(0, horizon, 0, H);
      ramp.addColorStop(0, `rgb(0 0 0 / ${1 - fade})`);
      ramp.addColorStop(0.25, `rgb(0 0 0 / ${1 - fade * 0.55})`);
      ramp.addColorStop(0.7, "rgb(0 0 0 / 1)");
      ctx.fillStyle = ramp;
      ctx.fillRect(0, horizon - 1, W, H - horizon + 1);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function measure() {
    const box = root.getBoundingClientRect();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    size = { width: box.width, height: box.height, ratio };
    canvas.width = Math.max(1, Math.round(box.width * ratio));
    canvas.height = Math.max(1, Math.round(box.height * ratio));
    draw();
  }

  function play() {
    cancelAnimationFrame(frame);
    if (prefersReducedMotion() || !props.animate) { progress = 1; draw(); return; }
    progress = 0;
    const start = performance.now();
    const step = (now) => {
      progress = (now - start) / 700;
      draw();
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    disposer.add(() => observer.disconnect());
  }
  disposer.add(() => cancelAnimationFrame(frame));
  // the line colour is read back from CSS at draw time: draw again once the new theme's tokens apply
  let repaint = 0;
  disposer.add(onThemeChange(() => { cancelAnimationFrame(repaint); repaint = requestAnimationFrame(() => { if (root.isConnected) draw(); }); }));
  disposer.add(() => cancelAnimationFrame(repaint));
  if (progress < 1) requestAnimationFrame(() => { if (root.isConnected) play(); });

  return defineComponent(root, "perspective-grid", disposer, {
    canvas,
    /** Draw the grid in again (instant under reduced motion). */
    replay: play,
    /** Change options and repaint. @param {Partial<typeof props>} patch */
    update(patch = {}) { assignOptions(props, patch); measure(); },
    /** Repaint, e.g. after the theme changed the line colour. */
    redraw: draw,
  });
}
