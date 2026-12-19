/** Cleanup management. Every component that registers global listeners/observers owns a Disposer. */

export class Disposer {
  #fns = [];
  /** Register a cleanup function; returns it. @param {() => void} fn */
  add(fn) {
    this.#fns.push(fn);
    return fn;
  }
  get size() {
    return this.#fns.length;
  }
  /** Run cleanups in reverse registration order. Failures are logged, never swallowed silently. */
  dispose() {
    for (const fn of this.#fns.splice(0).reverse()) {
      try {
        fn();
      } catch (error) {
        console.error("[vanilla-ui] cleanup failed", error);
      }
    }
  }
}

/**
 * Finish a component: tag the root, attach its public API and `destroy()`.
 * Public API names must not shadow native HTMLElement members except `focus`.
 * Property descriptors are copied (not values), so getters in `api` stay live.
 * @template {Element} T
 * @template {object} A
 * @param {T} root @param {string} name @param {Disposer} disposer @param {A} [api]
 * @returns {T & A & { destroy(): void, readonly destroyed: boolean }}
 */
export function defineComponent(root, name, disposer, api = {}) {
  let destroyed = false;
  root.setAttribute("data-vui", name);
  Object.defineProperties(root, Object.getOwnPropertyDescriptors(api));
  root.destroy = function destroy() {
    if (destroyed) return;
    destroyed = true;
    disposer.dispose();
    root.remove();
  };
  Object.defineProperty(root, "destroyed", { get: () => destroyed, configurable: true });
  return /** @type {any} */ (root);
}
