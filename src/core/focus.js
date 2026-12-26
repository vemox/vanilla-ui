/** Focus management helpers. */
import { listen } from "./events.js";

const TABBABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable=""], [contenteditable="true"], [tabindex]';

function isTabbable(el) {
  if (el.matches(":disabled") || el.closest("[hidden], [inert]")) return false;
  const tabindex = el.getAttribute("tabindex");
  if (tabindex !== null && Number(tabindex) < 0) return false;
  const style = getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden";
}

/** Elements inside `root` that Tab can reach, in DOM order. @param {Element} root @returns {HTMLElement[]} */
export function getTabbable(root) {
  return [...root.querySelectorAll(TABBABLE)].filter(isTabbable);
}

/**
 * Keep Tab/Shift+Tab inside `container` and pull stray focus back in.
 * (Native <dialog>.showModal() already does this; use it for non-dialog surfaces.)
 * @param {HTMLElement} container @param {import("./lifecycle.js").Disposer} disposer
 * @returns {() => void} release
 */
export function trapFocus(container, disposer) {
  const onKeydown = (event) => {
    if (event.key !== "Tab") return;
    const items = getTabbable(container);
    if (!items.length) {
      event.preventDefault();
      container.focus();
      return;
    }
    const [first, last] = [items[0], items.at(-1)];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !container.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !container.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };
  const onFocusin = (event) => {
    if (!container.contains(event.target)) (getTabbable(container)[0] ?? container).focus();
  };
  listen(disposer, document, "keydown", onKeydown, true);
  listen(disposer, document, "focusin", onFocusin);
  return () => {
    document.removeEventListener("keydown", onKeydown, true);
    document.removeEventListener("focusin", onFocusin);
  };
}

/** Remember the focused element now; `restore()` returns focus to it if it is still in the document. */
export function rememberFocus() {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  return {
    restore() {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    },
  };
}

/**
 * Move focus to the next (or previous) tabbable element after `from` in document order, ignoring anything inside `skip`.
 * Used when a portaled popup closes on Tab: focus should continue from the trigger's place in the page, not from the end of <body>.
 * @param {Element} from @param {boolean} [backwards] @param {Element} [skip]
 */
export function focusAdjacent(from, backwards = false, skip) {
  const all = getTabbable(document.body).filter((el) => !skip?.contains(el));
  const index = all.indexOf(/** @type {HTMLElement} */ (from));
  const next = index >= 0 ? all[index + (backwards ? -1 : 1)] : undefined;
  (next ?? from).focus?.();
}

/**
 * Before `from` is disabled, hidden or removed: hand its focus on, or a keyboard user is thrown back to the top of the page.
 * After a click or tap nothing moves, so no on-screen keyboard opens.
 * @param {Element} from @param {HTMLElement|null|undefined} to
 */
export function handOnFocus(from, to) {
  const active = document.activeElement;
  if (active && from.contains(active) && active.matches(":focus-visible")) to?.focus({ preventScroll: true });
}

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";
const nameOf = (el) => el.getAttribute("aria-label") ?? el.getAttribute("name") ?? el.textContent;

/**
 * Remember where the focus is inside `root`; the returned function brings it back to the same control after a redraw replaced it.
 * @param {Element} root @returns {() => void}
 */
export function holdFocus(root) {
  const active = /** @type {HTMLElement|null} */ (document.activeElement);
  if (!active || active === root || !root.contains(active)) return () => {};
  const alike = () => /** @type {HTMLElement[]} */ ([...root.querySelectorAll(FOCUSABLE)].filter((el) => el.tagName === active.tagName));
  const index = Math.max(0, alike().indexOf(active));
  const name = nameOf(active);
  return () => {
    if (document.activeElement !== document.body) return;
    if (root.contains(active)) { active.focus({ preventScroll: true }); return; }
    const now = alike();
    const same = now[index] && nameOf(now[index]) === name ? now[index] : now.find((el) => nameOf(el) === name);
    (same ?? now[index])?.focus({ preventScroll: true });
  };
}
