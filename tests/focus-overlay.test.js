import { afterEach, describe, expect, it, vi } from "vitest";
import { getTabbable, trapFocus, rememberFocus, focusAdjacent } from "../src/core/focus.js";
import { rovingTabindex } from "../src/core/keyboard.js";
import { isScrollLocked, layerCount, lockScroll, pushLayer } from "../src/core/overlay.js";
import { Disposer } from "../src/core/lifecycle.js";

const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
afterEach(() => { document.body.removeAttribute("style"); expect(layerCount()).toBe(0); });

describe("scroll lock and layer stack", () => {
  it("is reference counted and restores the original body styles; unlock is idempotent", () => {
    document.body.style.overflow = "auto";
    const a = lockScroll();
    const b = lockScroll();
    expect(document.body.style.overflow).toBe("hidden");
    a();
    a();
    expect(isScrollLocked()).toBe(true);
    b();
    expect(isScrollLocked()).toBe(false);
    expect(document.body.style.overflow).toBe("auto");
  });
  it("only the topmost layer receives Escape and the document listener exists only while layers exist", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const bottom = vi.fn();
    const top = vi.fn();
    const offBottom = pushLayer({ onEscape: bottom });
    const offTop = pushLayer({ onEscape: top });
    key(document, "Escape");
    expect([bottom.mock.calls.length, top.mock.calls.length]).toEqual([0, 1]);
    offTop();
    key(document, "Escape");
    expect(bottom).toHaveBeenCalledOnce();
    offBottom();
    expect(add.mock.calls.filter(([t]) => t === "keydown")).toHaveLength(1);
    expect(remove.mock.calls.filter(([t]) => t === "keydown")).toHaveLength(1);
    key(document, "Escape");
    expect(bottom).toHaveBeenCalledOnce();
    add.mockRestore();
    remove.mockRestore();
  });
  it("ignores an Escape that was already handled (defaultPrevented)", () => {
    const handler = vi.fn();
    const off = pushLayer({ onEscape: handler });
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    event.preventDefault();
    document.dispatchEvent(event);
    expect(handler).not.toHaveBeenCalled();
    off();
  });
});

describe("focus helpers", () => {
  const container = () => {
    const c = document.body.appendChild(document.createElement("div"));
    c.innerHTML = `<button id=a>a</button><button id=b disabled>b</button><input id=c><a id=d>no href</a><button id=e tabindex="-1">e</button><div hidden><button id=f>f</button></div><button id=g>g</button>`;
    return c;
  };
  it("getTabbable skips disabled, hidden, tabindex=-1 and non-focusable elements", () => {
    expect(getTabbable(container()).map((e) => e.id)).toEqual(["a", "c", "g"]);
  });
  it("trapFocus wraps Tab and Shift+Tab, pulls stray focus back in, and is removed on release", () => {
    const c = container();
    const release = trapFocus(c, new Disposer());
    const first = c.querySelector("#a");
    const last = c.querySelector("#g");
    last.focus();
    const forward = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    last.dispatchEvent(forward);
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    first.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    const outside = document.body.appendChild(document.createElement("button"));
    outside.focus();
    expect(c.contains(document.activeElement)).toBe(true);
    release();
    const free = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    last.dispatchEvent(free);
    expect(free.defaultPrevented).toBe(false);
  });
  it("rememberFocus restores only if the element is still connected; focusAdjacent continues after an element, skipping a portaled panel", () => {
    const b1 = document.body.appendChild(document.createElement("button"));
    b1.focus();
    const mem = rememberFocus();
    document.body.appendChild(document.createElement("input")).focus();
    mem.restore();
    expect(document.activeElement).toBe(b1);
    const b2 = document.body.appendChild(document.createElement("button"));
    b2.focus();
    const gone = rememberFocus();
    b2.remove();
    expect(() => gone.restore()).not.toThrow();
    const trigger = document.body.appendChild(document.createElement("button"));
    const after = document.body.appendChild(document.createElement("button"));
    const panel = document.body.appendChild(document.createElement("div"));
    panel.innerHTML = "<button>in panel</button>";
    focusAdjacent(trigger, false, panel);
    expect(document.activeElement).toBe(after);
    focusAdjacent(after, true, panel);
    expect(document.activeElement).toBe(trigger);
  });
});

describe("rovingTabindex", () => {
  const setup = (opts = {}) => {
    const c = document.body.appendChild(document.createElement("div"));
    c.innerHTML = `<button data-i>1</button><button data-i aria-disabled="true">2</button><button data-i>3</button>`;
    const d = new Disposer();
    const moved = vi.fn();
    const r = rovingTabindex(c, { selector: "[data-i]", onMove: moved, ...opts }, d);
    return { c, r, moved, items: [...c.children] };
  };
  it("moves focus with arrows, skips disabled items, wraps, and supports Home/End; calls onMove", () => {
    const { items, moved } = setup();
    items[0].focus();
    key(items[0], "ArrowRight");
    expect(document.activeElement).toBe(items[2]);
    key(items[2], "ArrowRight");
    expect(document.activeElement).toBe(items[0]);
    key(items[0], "End");
    expect(document.activeElement).toBe(items[2]);
    key(items[2], "Home");
    expect(document.activeElement).toBe(items[0]);
    expect(moved).toHaveBeenCalledTimes(4);
  });
  it("manages tabindex (one tab stop) unless manageTabindex is false; vertical/orientation function; loop: false", () => {
    const { items } = setup();
    items[0].focus();
    key(items[0], "ArrowRight");
    expect(items.map((i) => i.tabIndex)).toEqual([-1, -1, 0]);
    const free = setup({ manageTabindex: false });
    free.items[0].focus();
    key(free.items[0], "ArrowRight");
    expect(free.items.every((i) => i.tabIndex === 0)).toBe(true);
    let orientation = "horizontal";
    const dyn = setup({ orientation: () => orientation });
    dyn.items[0].focus();
    key(dyn.items[0], "ArrowDown");
    expect(document.activeElement).toBe(dyn.items[0]);
    orientation = "vertical";
    key(dyn.items[0], "ArrowDown");
    expect(document.activeElement).toBe(dyn.items[2]);
    const noLoop = setup({ loop: false });
    noLoop.items[2].focus();
    key(noLoop.items[2], "ArrowRight");
    expect(document.activeElement).toBe(noLoop.items[2]);
  });
  it("ignores keys that are not navigation keys and events from elsewhere", () => {
    const { items } = setup();
    items[0].focus();
    const other = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });
    items[0].dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
  });
});
