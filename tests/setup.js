import { afterEach, vi } from "vitest";

// jsdom has no matchMedia; provide a controllable stub.
export function installMatchMedia(initial = {}) {
  const state = { ...initial };
  const listeners = new Map();
  window.matchMedia = vi.fn((query) => {
    const mql = {
      get matches() { return Boolean(state[query]); },
      media: query,
      addEventListener: (_t, fn) => { (listeners.get(query) ?? listeners.set(query, new Set()).get(query)).add(fn); },
      removeEventListener: (_t, fn) => listeners.get(query)?.delete(fn),
    };
    return mql;
  });
  return {
    set(query, value) {
      state[query] = value;
      for (const fn of listeners.get(query) ?? []) fn({ matches: value, media: query });
    },
    listenerCount: (query) => listeners.get(query)?.size ?? 0,
  };
}

// jsdom lacks ResizeObserver and Element.animate, which animateChildren needs.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
window.ResizeObserver = globalThis.ResizeObserver;
Element.prototype.animate ??= vi.fn(() => ({ finished: Promise.resolve(), cancel() {}, play() {}, onfinish: null, addEventListener() {}, removeEventListener() {} }));

// jsdom has no <dialog> methods. Minimal stub for unit tests only; focus trapping, Escape, inertness and
// top-layer stacking are native behaviours verified in the real browser (tests/e2e).
HTMLDialogElement.prototype.showModal ??= function showModal() { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close ??= function close() {
  if (!this.hasAttribute("open")) return;
  this.removeAttribute("open");
  this.dispatchEvent(new Event("close"));
};
Object.defineProperty(HTMLDialogElement.prototype, "open", { configurable: true, get() { return this.hasAttribute("open"); } });

installMatchMedia();
afterEach(() => { document.body.replaceChildren(); });
