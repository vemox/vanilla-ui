/**
 * Native list animation (no dependency): new children fade and scale in, children that moved glide to their new place (FLIP).
 * Removed children disappear at once; their neighbours glide into the gap. Nothing is ever re-inserted into the DOM.
 *
 * - One controller per parent. setAnimationsEnabled(false) switches every parent off, including future ones.
 * - prefers-reduced-motion is read live on every mutation.
 * - Without Element.animate a no-op controller is returned and content still updates.
 *
 * Positions come from offsetLeft/offsetTop, which ignore transforms, so an interrupted animation cannot corrupt the next one.
 */
import { configure, peekConfig } from "../core/config.js";
import { prefersReducedMotion } from "../core/motion.js";

const DEFAULTS = { duration: 200, easing: "ease-out" };

const registry = new WeakMap();
const running = new Set();
let defaults = { ...DEFAULTS };

const noopController = Object.freeze({ destroy() {}, enable() {}, disable() {}, isEnabled: () => false });
const reducedMotion = () => prefersReducedMotion();
const globallyOn = () => peekConfig("motion").enabled;

function cancel(set) {
  for (const animation of set) {
    animation.cancel?.();
    running.delete(animation);
  }
  set.clear();
}

/**
 * Animate additions and moves of `parent`'s direct children. Idempotent per parent.
 * @param {HTMLElement} parent
 * @param {{ duration?: number, easing?: string, enabled?: boolean }} [options]
 * @returns {{ enable(): void, disable(): void, isEnabled(): boolean, destroy(): void }} `destroy()` stops observing the parent
 */
export function animateChildren(parent, options = {}) {
  if (!(parent instanceof Element)) throw new TypeError("[vanilla-ui] animateChildren needs an element");
  if (registry.has(parent)) return registry.get(parent);
  if (typeof parent.animate !== "function" || typeof MutationObserver === "undefined") return noopController;

  const { enabled = true, ...config } = options;
  const timing = { ...defaults, ...config };
  const positions = new WeakMap();
  const mine = new Set();
  let wanted = enabled;

  const measure = () => {
    for (const child of parent.children) positions.set(child, { x: child.offsetLeft ?? 0, y: child.offsetTop ?? 0 });
  };
  const active = () => wanted && globallyOn() && !reducedMotion();
  const play = (el, frames) => {
    const animation = el.animate(frames, timing);
    if (!animation) return;
    running.add(animation);
    mine.add(animation);
    const forget = () => { running.delete(animation); mine.delete(animation); };
    animation.finished?.then(forget, forget);
  };

  const mutations = new MutationObserver(() => {
    if (active()) {
      for (const child of parent.children) {
        const before = positions.get(child);
        if (!before) {
          play(child, [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "scale(1)" }]);
          continue;
        }
        const dx = before.x - (child.offsetLeft ?? 0);
        const dy = before.y - (child.offsetTop ?? 0);
        if (dx || dy) play(child, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }]);
      }
    }
    measure();
  });
  mutations.observe(parent, { childList: true });
  const resizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  resizes?.observe(parent);
  measure();

  const controller = {
    enable() { wanted = true; },
    disable() {
      wanted = false;
      cancel(mine);
    },
    isEnabled: () => active(),
    destroy() {
      cancel(mine);
      mutations.disconnect();
      resizes?.disconnect();
      registry.delete(parent);
    },
  };
  registry.set(parent, controller);
  return controller;
}

/** Enable or disable animation everywhere; the same as `configure({ motion: { enabled } })`. (existing and future parents). */
export function setAnimationsEnabled(enabled) {
  configure({ motion: { enabled: Boolean(enabled) } });
  if (!enabled) cancel(running);
}
/** @returns {boolean} false when switched off globally or the user prefers reduced motion */
export const areAnimationsEnabled = () => globallyOn() && !reducedMotion();

/** Change defaults used for parents registered afterwards. */
export function configureAnimations(options = {}) {
  defaults = { ...defaults, ...options };
}

/** Test helper. */
export function __resetAnimationsForTests() {
  configure({ motion: { enabled: true } });
  defaults = { ...DEFAULTS };
}
