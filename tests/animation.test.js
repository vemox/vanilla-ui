import { afterEach, describe, expect, it, vi } from "vitest";
import { installMatchMedia } from "./setup.js";
import { __resetAnimationsForTests, animateChildren, areAnimationsEnabled, setAnimationsEnabled } from "../src/animation/animate-children.js";

const REDUCED = "(prefers-reduced-motion: reduce)";
const tick = () => new Promise((r) => setTimeout(r, 30));
afterEach(() => { __resetAnimationsForTests(); installMatchMedia(); });

describe("animateChildren", () => {
  it("is idempotent per parent (same controller, no duplicate observers); rejects non-elements", () => {
    const parent = document.body.appendChild(document.createElement("ul"));
    const a = animateChildren(parent);
    expect(animateChildren(parent)).toBe(a);
    expect(a.isEnabled()).toBe(true);
    expect(() => animateChildren(null)).toThrow(TypeError);
  });
  it("`enabled: false` registers a disabled controller that can be enabled later", () => {
    const c = animateChildren(document.createElement("ul"), { enabled: false });
    expect(c.isEnabled()).toBe(false);
    c.enable();
    expect(c.isEnabled()).toBe(true);
  });
  it("global switch disables existing and future parents and re-enables them", () => {
    const first = animateChildren(document.createElement("ul"));
    setAnimationsEnabled(false);
    const later = animateChildren(document.createElement("ul"));
    expect([first.isEnabled(), later.isEnabled(), areAnimationsEnabled()]).toEqual([false, false, false]);
    setAnimationsEnabled(true);
    expect([first.isEnabled(), later.isEnabled()]).toEqual([true, true]);
  });
  it("starts disabled under prefers-reduced-motion and reacts to the preference changing later", () => {
    const media = installMatchMedia({ [REDUCED]: true });
    const c = animateChildren(document.createElement("ul"));
    expect(c.isEnabled()).toBe(false);
    media.set(REDUCED, false);
    expect(c.isEnabled()).toBe(true);
    media.set(REDUCED, true);
    expect(c.isEnabled()).toBe(false);
  });
  it("animations run again after reduced motion is switched off", async () => {
    const media = installMatchMedia({ [REDUCED]: true });
    const parent = document.body.appendChild(document.createElement("ul"));
    animateChildren(parent);
    parent.append(document.createElement("li"));
    await tick();
    const spy = vi.spyOn(Element.prototype, "animate");
    media.set(REDUCED, false);
    parent.append(document.createElement("li"));
    await tick();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
  it("no animation runs while reduced motion is on; an explicit per-component disable survives the preference turning off", async () => {
    installMatchMedia({ [REDUCED]: true });
    const parent = document.body.appendChild(document.createElement("ul"));
    animateChildren(parent);
    const spy = vi.spyOn(Element.prototype, "animate");
    parent.append(document.createElement("li"));
    await tick();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    const media = installMatchMedia({ [REDUCED]: true });
    const c = animateChildren(document.createElement("ul"), { enabled: false });
    media.set(REDUCED, false);
    expect(c.isEnabled()).toBe(false);
  });
  it("falls back to a no-op controller where Element.animate is missing, and content still updates", () => {
    const parent = document.createElement("ul");
    parent.animate = undefined;
    const c = animateChildren(parent);
    expect(c.isEnabled()).toBe(false);
    expect(() => { c.enable(); c.disable(); }).not.toThrow();
    parent.append(document.createElement("li"));
    expect(parent.children).toHaveLength(1);
  });
});

describe("removal", () => {
  it("never re-inserts a removed child, even while it is still animating", async () => {
    const parent = document.body.appendChild(document.createElement("ul"));
    animateChildren(parent);
    const item = parent.appendChild(document.createElement("li"));
    await tick();
    item.remove();
    await tick();
    expect(parent.children).toHaveLength(0);
  });
});
