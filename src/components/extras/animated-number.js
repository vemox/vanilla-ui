import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";
import { clamp01 } from "./motion-shared.js";

const easeOut = (t) => 1 - (1 - t) ** 4;

/**
 * A number that counts to its new value. Screen readers get only the final value, never the frames in between.
 * @param {{ value: number, from?: number, label?: string, locale?: string, format?: Intl.NumberFormatOptions, duration?: number }} options `from` animates the first appearance
 */
export function AnimatedNumber({ value = 0, from, label, locale, format, duration = 900 } = {}) {
  assertProp(Number.isFinite(value), "AnimatedNumber needs a finite `value`");
  const disposer = new Disposer();
  const formatter = new Intl.NumberFormat(locale, format);
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 0;
  const shown = h("span", { "aria-hidden": "true" });
  const spoken = h("span", { class: "ui:sr-only" });
  const root = h("span", { class: "vui-number" }, shown, spoken);
  let current = from ?? value;
  let target = value;
  let frame = 0;
  const paint = (n) => { current = n; shown.textContent = formatter.format(Number(n.toFixed(digits))); };
  function setValue(next) {
    assertProp(Number.isFinite(next), "AnimatedNumber.setValue needs a finite number");
    cancelAnimationFrame(frame);
    target = next;
    spoken.textContent = `${label ? `${label}: ` : ""}${formatter.format(next)}`;
    const start = current;
    if (start === next || duration <= 0 || prefersReducedMotion()) return paint(next);
    let began = null;
    const step = (now) => {
      began ??= now;
      const t = clamp01((now - began) / duration);
      paint(t === 1 ? next : start + (next - start) * easeOut(t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    paint(start);
    frame = requestAnimationFrame(step);
  }
  setValue(value);
  disposer.add(() => cancelAnimationFrame(frame));
  return defineComponent(root, "animated-number", disposer, { setValue, getValue: () => target });
}
