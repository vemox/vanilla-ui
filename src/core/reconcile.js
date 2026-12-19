/**
 * Keyed list reconciliation for animated containers (see animation/animate-children.js).
 *
 * `reconcile(desired)` makes the container's children equal `desired` (an ordered array of elements you built or reused) with
 * the fewest DOM moves, so the animator sees real adds, moves and removals. Focus inside a reused element that had to MOVE is
 * restored afterwards (a DOM move blurs the element).
 *
 *
 * @param {HTMLElement} parent
 * @param {{ animation?: { enable(): void, disable(): void } | null }} [options]
 *   `animation` is the controller returned by animateChildren(parent) (omit when the parent is not animated).
 * @returns {{ reconcile(desired: HTMLElement[]): void, destroy(): void }}
 */
export function createReconciler(parent, { animation = null } = {}) {
  return {
    reconcile(desired) {
      // Moving an element (insertBefore) is a remove + insert and blurs it, so remember where focus was and put it back.
      const focused = parent.contains(document.activeElement) && document.activeElement !== parent ? document.activeElement : null;
      if (animation) {
        // Interrupt running animations before the next change.
        animation.disable();
        animation.enable();
      }
      desired.forEach((el, i) => {
        if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] ?? null);
      });
      while (parent.children.length > desired.length) {
        const leaving = parent.lastElementChild;
        leaving.remove();
      }
      if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
    },
    destroy() {},
  };
}
