/** Cleanup management. Every component that registers global listeners/observers owns a Disposer. */
import { holdFocus } from "./focus.js";

export class Disposer {
  #fns = [];
  /** @type {WeakMap<Element, (() => void)[]>} */
  #byElement = new WeakMap();
  /** @type {WeakRef<Element>[]} */
  #elements = [];
  #sweepAt = 64;
  /** Register a cleanup function; returns it. @param {() => void} fn */
  add(fn) {
    this.#fns.push(fn);
    return fn;
  }
  /**
   * Register a cleanup that belongs to one element. It does not keep the element alive: parts that a redraw replaced can be freed.
   * @param {Element} element @param {() => void} fn
   */
  addFor(element, fn) {
    const known = this.#byElement.get(element);
    if (known) known.push(fn);
    else {
      this.#byElement.set(element, [fn]);
      this.#elements.push(new WeakRef(element));
      if (this.#elements.length > this.#sweepAt) {
        this.#elements = this.#elements.filter((ref) => ref.deref());
        this.#sweepAt = Math.max(64, this.#elements.length * 2);
      }
    }
    return fn;
  }
  get size() {
    return this.#fns.length + this.#elements.reduce((sum, ref) => sum + (this.#byElement.get(ref.deref())?.length ?? 0), 0);
  }
  /** Run cleanups in reverse registration order. Failures are logged, never swallowed silently. */
  dispose() {
    const own = this.#elements.splice(0).flatMap((ref) => this.#byElement.get(ref.deref()) ?? []);
    this.#byElement = new WeakMap();
    for (const fn of [...this.#fns.splice(0).reverse(), ...own]) {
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
  const members = Object.getOwnPropertyDescriptors(api);
  const update = members.update?.value;
  if (typeof update === "function") {
    members.update.value = function updateKeepingFocus(...args) {
      const restoreFocus = holdFocus(root);
      const result = update.apply(this, args);
      restoreFocus();
      return result;
    };
  }
  Object.defineProperties(root, members);
  root.destroy = function destroy() {
    if (destroyed) return;
    destroyed = true;
    disposer.dispose();
    root.remove();
  };
  Object.defineProperty(root, "destroyed", { get: () => destroyed, configurable: true });
  return /** @type {any} */ (root);
}
