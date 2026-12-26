/** Event helpers. */

/**
 * Add a listener and register its removal with a Disposer.
 * @param {import("./lifecycle.js").Disposer} disposer
 * @param {EventTarget} target @param {string} type @param {EventListener} handler
 * @param {AddEventListenerOptions|boolean} [options]
 */
export function listen(disposer, target, type, handler, options) {
  target.addEventListener(type, handler, options);
  const remove = () => target.removeEventListener(type, handler, options);
  if (target instanceof Element && disposer.addFor) disposer.addFor(target, remove);
  else disposer.add(remove);
}

/**
 * Keep the browser's own context menu off an open list or menu: a right-click there would cover it with a menu that has
 * nothing to do with the choice. Text fields inside keep theirs, for paste and spelling.
 */
export function keepNativeMenuOff(disposer, panel) {
  listen(disposer, panel, "contextmenu", (event) => {
    if (/** @type {Element} */ (event.target).closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    event.preventDefault();
    event.stopPropagation();
  });
}

/** Dispatch a bubbling CustomEvent named `vui:<name>`. */
export function emit(el, name, detail) {
  const event = new CustomEvent(`vui:${name}`, { detail, bubbles: true });
  el.dispatchEvent(event);
  return event;
}

/** Throw early for programmer errors (missing required props). */
export function assertProp(condition, message) {
  if (!condition) throw new TypeError(`[vanilla-ui] ${message}`);
}

const warned = new Set();
/** Console warning shown once per message when `condition` is false (e.g. missing accessible name). */
export function warnUnless(condition, message) {
  if (condition || warned.has(message)) return;
  warned.add(message);
  console.warn(`[vanilla-ui] ${message}`);
}

/** Test helper: forget which warnings were already shown. */
export function __resetWarningsForTests() {
  warned.clear();
}
