import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReconciler } from "../src/core/reconcile.js";

const el = (text) => Object.assign(document.createElement("li"), { textContent: text });
const texts = (parent) => [...parent.children].map((c) => c.textContent);
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createReconciler", () => {
  it("builds, reorders, inserts and removes with the SAME element identities (focus survives moves)", () => {
    const parent = document.body.appendChild(document.createElement("ul"));
    const [a, b, c, d] = ["a", "b", "c", "d"].map(el);
    const r = createReconciler(parent);
    r.reconcile([a, b, c]);
    expect(texts(parent)).toEqual(["a", "b", "c"]);
    const button = b.appendChild(document.createElement("button"));
    button.focus();
    r.reconcile([c, b, d, a]);
    expect(texts(parent)).toEqual(["c", "b", "d", "a"]);
    expect(document.activeElement).toBe(button);
    r.reconcile([b]);
    expect(texts(parent)).toEqual(["b"]);
    r.reconcile([]);
    expect(parent.children).toHaveLength(0);
    r.destroy();
  });
  it("restores focus when the FOCUSED element itself is moved", () => {
    const parent = document.body.appendChild(document.createElement("ul"));
    const [a, b] = ["a", "b"].map(el);
    const button = a.appendChild(document.createElement("button"));
    const r = createReconciler(parent);
    r.reconcile([a, b]);
    button.focus();
    r.reconcile([b, a]);
    expect(texts(parent)).toEqual(["b", "a"]);
    expect(document.activeElement).toBe(button);
    r.destroy();
  });
  it("with an animation controller: cycles it on every update and drops foreign children", () => {
    const parent = document.createElement("ul");
    const calls = [];
    const animation = { disable: () => calls.push("disable"), enable: () => calls.push("enable") };
    const [a, b] = ["a", "b"].map(el);
    const r = createReconciler(parent, { animation });
    r.reconcile([a]);
    expect(calls).toEqual(["disable", "enable"]);
    const ghost = el("ghost");
    ghost.setAttribute("aria-hidden", "true");
    parent.append(ghost);
    r.reconcile([a, b]);
    expect(ghost.isConnected).toBe(false);
    expect(texts(parent)).toEqual(["a", "b"]);
    expect(calls).toEqual(["disable", "enable", "disable", "enable"]);
    r.destroy();
  });
  it("does not touch aria-hidden elements that are part of the desired list", () => {
    const parent = document.body.appendChild(document.createElement("ul"));
    const deco = el("deco");
    deco.setAttribute("aria-hidden", "true");
    const r = createReconciler(parent, { animation: { disable() {}, enable() {} } });
    r.reconcile([deco]);
    r.reconcile([deco]);
    expect(deco.isConnected).toBe(true);
    r.destroy();
  });
});
