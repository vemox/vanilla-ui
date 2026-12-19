/** Overlay infrastructure: scroll lock and a stack so only the topmost layer reacts to Escape. */
import { listen } from "./events.js";
import { Disposer } from "./lifecycle.js";

let lockCount = 0;
let saved = null;

/** Prevent page scrolling (reference counted, compensates for the scrollbar width). Returns an idempotent unlock. */
export function lockScroll() {
  if (lockCount === 0) {
    const body = document.body;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `calc(${getComputedStyle(body).paddingRight} + ${scrollbar}px)`;
  }
  lockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount -= 1;
    if (lockCount === 0 && saved) {
      document.body.style.overflow = saved.overflow;
      document.body.style.paddingRight = saved.paddingRight;
      saved = null;
    }
  };
}
/** @returns {boolean} true while at least one lockScroll() is active */
export const isScrollLocked = () => lockCount > 0;

const stack = [];
const keyGuard = new Disposer();

/**
 * Register an open layer. `onEscape` runs only for the topmost layer. Returns a function that removes it.
 * One document listener exists only while at least one layer is registered.
 * @param {{ onEscape?: (event: KeyboardEvent) => void }} layer
 */
export function pushLayer(layer) {
  if (stack.length === 0) {
    listen(keyGuard, document, "keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      stack.at(-1)?.onEscape?.(event);
    });
  }
  stack.push(layer);
  return () => {
    const i = stack.indexOf(layer);
    if (i >= 0) stack.splice(i, 1);
    if (stack.length === 0) keyGuard.dispose();
  };
}
export const layerCount = () => stack.length;

/**
 * Call `handler` when a pointer press lands outside every element in `elements()`.
 * Uses the capture phase on `pointerdown`, so it still fires if inner code stops propagation.
 * @param {() => (Element|null|undefined)[]} elements evaluated at press time (so portaled/updated nodes are included)
 * @param {(event: PointerEvent) => void} handler
 * @param {Disposer} disposer
 */
export function onOutsidePress(elements, handler, disposer) {
  listen(disposer, document, "pointerdown", (event) => {
    const target = /** @type {Node} */ (event.target);
    if (elements().some((el) => el?.contains(target))) return;
    handler(event);
  }, true);
}
