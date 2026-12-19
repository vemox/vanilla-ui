import { describe, expect, it, vi } from "vitest";
import { computePosition, createFloating, getPortalRoot } from "../src/core/position.js";
import { onOutsidePress } from "../src/core/overlay.js";
import { Disposer } from "../src/core/lifecycle.js";

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const VP = { width: 1000, height: 800 };
const SIZE = { width: 200, height: 100 };
const place = (anchor, placement, extra = {}) => computePosition(anchor, SIZE, { placement, viewport: VP, ...extra });

describe("computePosition", () => {
  const anchor = rect(400, 300, 100, 40);
  it("places on each side with centre/start/end alignment and the offset gap", () => {
    expect(place(anchor, "bottom")).toMatchObject({ x: 350, y: 348, placement: "bottom" });
    expect(place(anchor, "bottom-start")).toMatchObject({ x: 400, y: 348, placement: "bottom-start" });
    expect(place(anchor, "bottom-end")).toMatchObject({ x: 300, y: 348 });
    expect(place(anchor, "top")).toMatchObject({ x: 350, y: 192 });
    expect(place(anchor, "right")).toMatchObject({ x: 508, y: 270 });
    expect(place(anchor, "left-start")).toMatchObject({ x: 192, y: 300 });
    expect(place(anchor, "left-end")).toMatchObject({ x: 192, y: 240 });
  });
  it("flips to the opposite side when the preferred side lacks room and the other has more; keeps the alignment suffix", () => {
    expect(place(rect(400, 720, 100, 40), "bottom")).toMatchObject({ placement: "top", y: 612 });
    expect(place(rect(400, 20, 100, 40), "top")).toMatchObject({ placement: "bottom" });
    expect(place(rect(950, 300, 40, 40), "right")).toMatchObject({ placement: "left" });
    expect(place(rect(400, 720, 100, 40), "bottom-start").placement).toBe("top-start");
  });
  it("does not flip when the preferred side fits, or when flip is disabled", () => {
    expect(place(anchor, "bottom").placement).toBe("bottom");
    expect(place(rect(400, 720, 100, 40), "bottom", { flip: false }).placement).toBe("bottom");
  });
  it("shifts along the cross axis to stay inside the viewport padding (unless shift is disabled)", () => {
    expect(place(rect(0, 300, 20, 40), "bottom").x).toBe(8);
    expect(place(rect(990, 300, 10, 40), "bottom").x).toBe(1000 - 200 - 8);
    expect(place(rect(400, 0, 40, 20), "right").y).toBe(8);
    expect(place(rect(0, 300, 20, 40), "bottom", { shift: false }).x).toBe(-90);
  });
  it("reports the room available on the chosen side; clamps into the viewport when neither side has room", () => {
    expect(place(rect(400, 300, 100, 40), "bottom").maxHeight).toBe(800 - 340 - 8 - 8);
    expect(place(rect(400, 720, 100, 40), "bottom").maxHeight).toBe(720 - 8 - 8);
    const pos = computePosition(rect(10, 10, 20, 20), { width: 200, height: 780 }, { placement: "bottom", viewport: VP });
    expect(pos.y).toBeGreaterThanOrEqual(8);
    expect(pos.y + 780).toBeLessThanOrEqual(800 - 8);
  });
  it("rejects invalid placements", () => {
    expect(() => place(anchor, "diagonal")).toThrow(/placement/);
    expect(() => place(anchor, "top-middle")).toThrow(/placement/);
  });
});

describe("createFloating", () => {
  const setup = (opts = {}) => {
    const anchor = document.body.appendChild(document.createElement("button"));
    anchor.getBoundingClientRect = () => rect(400, 300, 100, 40);
    const floating = document.createElement("div");
    floating.getBoundingClientRect = () => rect(0, 0, 200, 100);
    return { anchor, floating, f: createFloating({ anchor, floating, ...opts }) };
  };
  it("is hidden and fixed-positioned until shown, then portals to body and positions", () => {
    const { floating, f } = setup({ placement: "bottom-start" });
    expect(floating.hidden).toBe(true);
    expect(floating.isConnected).toBe(false);
    f.show();
    expect(floating.parentNode).toBe(document.body);
    expect([floating.style.position, floating.style.left, floating.style.top]).toEqual(["fixed", "400px", "348px"]);
    expect(floating.getAttribute("data-placement")).toBe("bottom-start");
    expect(f.isShown()).toBe(true);
  });
  it("portals into the nearest open <dialog> (top layer) and supports portalContext for virtual anchors", () => {
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    const anchor = dialog.appendChild(document.createElement("button"));
    anchor.getBoundingClientRect = () => rect(10, 10, 50, 20);
    const floating = document.createElement("div");
    floating.getBoundingClientRect = () => rect(0, 0, 100, 50);
    createFloating({ anchor, floating }).show();
    expect(floating.parentNode).toBe(dialog);
    expect(getPortalRoot(document.body)).toBe(document.body);
    const virtual = document.createElement("div");
    virtual.getBoundingClientRect = () => rect(0, 0, 100, 50);
    const f = createFloating({ anchor: { getBoundingClientRect: () => rect(300, 200, 0, 0) }, portalContext: anchor, floating: virtual, placement: "bottom-start", offset: 0 });
    f.show();
    expect(virtual.parentNode).toBe(dialog);
    expect([virtual.style.left, virtual.style.top]).toEqual(["300px", "200px"]);
    f.destroy();
    expect(virtual.isConnected).toBe(false);
  });
  it("flips inside a boundary box instead of the whole viewport", () => {
    // jsdom's viewport is 1024 x 768; the anchor sits 20px below the top of a box that starts at y = 280
    const { floating, f } = setup({ placement: "top", boundary: () => rect(300, 280, 400, 300) });
    f.show();
    expect(floating.getAttribute("data-placement")).toBe("bottom");
    expect(floating.style.top).toBe("348px");
    const plain = setup({ placement: "top" });
    plain.f.show();
    expect(plain.floating.getAttribute("data-placement")).toBe("top");
  });
  it("matchWidth copies the anchor width; constrainHeight caps tall content", () => {
    const { anchor, floating, f } = setup({ matchWidth: true, constrainHeight: true });
    anchor.getBoundingClientRect = () => rect(400, 700, 120, 40);
    floating.getBoundingClientRect = () => rect(0, 0, 100, 900);
    f.show();
    expect(floating.style.minWidth).toBe("120px");
    expect(parseInt(floating.style.maxHeight)).toBeLessThan(900);
  });
  it("repositions on resize/scroll while shown (one rAF-throttled update) and stops listening after hide", async () => {
    const { anchor, floating, f } = setup();
    f.show();
    anchor.getBoundingClientRect = () => rect(100, 100, 100, 40);
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("resize"));
    await new Promise((r) => requestAnimationFrame(() => r()));
    expect(floating.style.top).toBe("148px");
    f.hide();
    anchor.getBoundingClientRect = () => rect(0, 0, 10, 10);
    const top = floating.style.top;
    window.dispatchEvent(new Event("resize"));
    await new Promise((r) => requestAnimationFrame(() => r()));
    expect(floating.style.top).toBe(top);
    expect(floating.hidden).toBe(true);
  });
});

describe("onOutsidePress", () => {
  it("fires only for presses outside all listed elements (evaluated at press time) and stops on dispose", () => {
    const inside = document.body.appendChild(document.createElement("div"));
    const other = document.body.appendChild(document.createElement("div"));
    const outside = document.body.appendChild(document.createElement("div"));
    const d = new Disposer();
    const handler = vi.fn();
    onOutsidePress(() => [inside, other], handler, d);
    inside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    other.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(handler).not.toHaveBeenCalled();
    outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(handler).toHaveBeenCalledOnce();
    d.dispose();
    outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(handler).toHaveBeenCalledOnce();
  });
});
