import { h } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { prefersReducedMotion } from "../../core/motion.js";
import { clamp01 } from "./motion-shared.js";

/**
 * A short burst of confetti from an element (or the middle of the screen). Does nothing when the user prefers reduced motion.
 * @param {{ origin?: Element, count?: number, duration?: number, colors?: string[] }} [options]
 * @returns {() => void} stops and removes it early
 */
export function celebrate({ origin, count = 90, duration = 1600, colors = ["--vui-primary", "--vui-success", "--vui-warning", "--vui-danger", "--vui-info"] } = {}) {
  warnUnless(count <= 400, "celebrate(): more than 400 pieces will drop frames");
  if (prefersReducedMotion()) return () => {};
  const canvas = h("canvas", { class: "vui-confetti", "aria-hidden": "true" });
  const context = canvas.getContext?.("2d");
  if (!context) return () => {};
  const scale = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;
  // inside an open modal dialog only the dialog is in the top layer
  (origin?.closest("dialog[open]") ?? document.body).append(canvas);
  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : window.innerHeight / 2;
  const styles = getComputedStyle(origin ?? document.documentElement);
  const palette = colors.map((c) => (c.startsWith("--") ? styles.getPropertyValue(c).trim() || "#6366f1" : c));
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = 320 + Math.random() * 420;
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (Math.random() - 0.5) * 14, size: 5 + Math.random() * 5, color: palette[i % palette.length] };
  });
  let frame = 0;
  let began = null;
  const stop = () => { cancelAnimationFrame(frame); canvas.remove(); };
  const draw = (now) => {
    began ??= now;
    const t = (now - began) / 1000;
    if (t * 1000 >= duration) return stop();
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    context.globalAlpha = clamp01((duration - t * 1000) / 400);
    for (const p of pieces) {
      context.save();
      context.translate(x + p.vx * t * 0.7, y + p.vy * t * 0.7 + 450 * t * t);
      context.rotate(p.spin * t);
      context.fillStyle = p.color;
      context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      context.restore();
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return stop;
}
