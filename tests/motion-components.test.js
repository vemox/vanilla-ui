import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AnimatedNumber, AsyncButton, BottomSheet, ChipGroup, CompareSlider, Dock, FavoriteButton, FlipCard, HoldButton, Marquee, NotificationCenter, PricingCard, Reveal,
  ScrollProgress, SelectionBar, SpeedDial, SpotlightCard, SuccessCheck, TypingIndicator, celebrate,
} from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k, type = "keydown", opts = {}) => el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...opts }));
const pointer = (el, type, props = {}) => el.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...props }), { pointerId: 1 }));
const reducedMotion = (matches) => { window.matchMedia = vi.fn(() => ({ matches, addEventListener() {}, removeEventListener() {} })); };
const originalMatchMedia = window.matchMedia;

beforeEach(() => reducedMotion(true));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
  expect(layerCount()).toBe(0);
});

describe("AnimatedNumber", () => {
  it("formats the value for sight and for screen readers", () => {
    const n = mount(AnimatedNumber({ value: 1234.5, label: "Total", locale: "en-US", format: { maximumFractionDigits: 1 } }));
    expect(n.querySelector("[aria-hidden]").textContent).toBe("1,234.5");
    expect(n.querySelector(".ui\\:sr-only").textContent).toBe("Total: 1,234.5");
    n.setValue(10);
    expect(n.getValue()).toBe(10);
    expect(n.querySelector("[aria-hidden]").textContent).toBe("10");
  });
  it("starts at `from` when motion is allowed, and rejects a non-number", () => {
    reducedMotion(false);
    const n = mount(AnimatedNumber({ value: 100, from: 0, locale: "en-US" }));
    expect(n.querySelector("[aria-hidden]").textContent).toBe("0");
    expect(n.querySelector(".ui\\:sr-only").textContent).toBe("100");
    expect(() => n.setValue(Number.NaN)).toThrow(/finite/);
  });
});

describe("Reveal, SpotlightCard, SuccessCheck, TypingIndicator, ScrollProgress, celebrate", () => {
  it("Reveal shows its content without IntersectionObserver and on focus", () => {
    const r = mount(Reveal({ stagger: true, delay: 40, children: [document.createElement("p"), document.createElement("p")] }));
    r.dispatchEvent(new FocusEvent("focusin"));
    expect(r.dataset.shown).toBe("true");
    expect(r.children[1].style.getPropertyValue("--vui-index")).toBe("1");
  });
  it("SpotlightCard follows the pointer", () => {
    const card = mount(SpotlightCard({ children: "x" }));
    pointer(card, "pointermove", { clientX: 12, clientY: 8 });
    expect(card.style.getPropertyValue("--vui-spot-x")).toBe("12px");
    expect(card.body.textContent).toBe("x");
  });
  it("SuccessCheck is a named image that can replay; TypingIndicator announces its label", () => {
    const check = mount(SuccessCheck({ label: "Saved" }));
    expect([check.getAttribute("role"), check.getAttribute("aria-label")]).toEqual(["img", "Saved"]);
    check.replay();
    expect(check.querySelectorAll("svg").length).toBe(1);
    const typing = mount(TypingIndicator({ label: "Ada is typing" }));
    expect([typing.getAttribute("role"), typing.textContent]).toEqual(["status", "Ada is typing"]);
    typing.setLabel("Alan is typing");
    expect(typing.textContent).toBe("Alan is typing");
  });
  it("ScrollProgress reports the scrolled share of its target", () => {
    const box = document.createElement("div");
    Object.defineProperties(box, { scrollHeight: { value: 300 }, clientHeight: { value: 100 }, scrollTop: { writable: true, value: 0 } });
    const bar = mount(ScrollProgress({ target: box, fixed: false }));
    box.scrollTop = 50;
    box.dispatchEvent(new Event("scroll"));
    expect(bar.getAttribute("aria-valuenow")).toBe("25");
  });
  it("celebrate does nothing under reduced motion", () => {
    celebrate();
    expect(document.querySelector("canvas")).toBeNull();
  });
});

describe("Marquee and FlipCard", () => {
  it("Marquee hides its duplicate from assistive technology and can be paused", () => {
    const m = mount(Marquee({ label: "News", items: ["a", "b"] }));
    const copy = m.querySelector(".vui-marquee__copy");
    expect([copy.getAttribute("aria-hidden"), copy.hasAttribute("inert")]).toEqual(["true", true]);
    const toggle = m.querySelector("button");
    expect(toggle.getAttribute("aria-label")).toBe("Pause News");
    toggle.click();
    expect([m.isPaused(), m.dataset.paused, toggle.getAttribute("aria-label")]).toEqual([true, "true", "Play News"]);
    m.play();
    expect(m.isPaused()).toBe(false);
  });
  it("FlipCard keeps the hidden face inert and reports each flip", () => {
    const onFlip = vi.fn();
    const card = mount(FlipCard({ label: "Key", front: "front", back: "back", onFlip }));
    const [front, back] = card.querySelectorAll(".vui-flip__face");
    expect([Boolean(front.inert), back.inert]).toEqual([false, true]);
    card.querySelector("button").click();
    expect([front.inert, back.inert, card.isFlipped(), onFlip.mock.calls]).toEqual([true, false, true, [[true]]]);
    expect(card.querySelector("button").textContent).toBe("Show front");
  });
});

describe("AsyncButton", () => {
  it("goes busy, then done, then idle, and ignores clicks while busy", async () => {
    vi.useFakeTimers();
    let finish;
    const action = vi.fn(() => new Promise((r) => { finish = r; }));
    const a = mount(AsyncButton({ label: "Save", action, resetAfter: 100 }));
    a.button.click();
    a.button.click();
    expect([action.mock.calls.length, a.getState(), a.button.getAttribute("aria-busy")]).toEqual([1, "busy", "true"]);
    expect(a.querySelector('[data-face="idle"]').getAttribute("aria-hidden")).toBe("true");
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect([a.getState(), a.querySelector("[role=status]").textContent]).toEqual(["done", "Done"]);
    await vi.advanceTimersByTimeAsync(100);
    expect(a.getState()).toBe("idle");
  });
  it("shows failure and passes the error on", async () => {
    const onError = vi.fn();
    const a = mount(AsyncButton({ label: "Save", action: () => Promise.reject(new Error("no")), onError }));
    a.button.click();
    await new Promise((r) => setTimeout(r, 0));
    expect([a.getState(), onError.mock.calls[0][0].message]).toEqual(["failed", "no"]);
  });
});

describe("HoldButton", () => {
  const make = () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    const hold = mount(HoldButton({ label: "Delete", onConfirm, duration: 500 }));
    return { hold, onConfirm };
  };
  it("confirms only when held long enough with the pointer", () => {
    const { hold, onConfirm } = make();
    pointer(hold.button, "pointerdown");
    vi.advanceTimersByTime(400);
    pointer(hold.button, "pointerup");
    vi.advanceTimersByTime(400);
    expect(onConfirm).not.toHaveBeenCalled();
    pointer(hold.button, "pointerdown");
    vi.advanceTimersByTime(500);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it("works with a held key, and a key repeat does not restart the timer", () => {
    const { hold, onConfirm } = make();
    key(hold.button, "Enter");
    vi.advanceTimersByTime(300);
    key(hold.button, "Enter", "keydown", { repeat: true });
    vi.advanceTimersByTime(200);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it("asks a bare click (assistive technology) to activate twice", () => {
    const { hold, onConfirm } = make();
    hold.button.click();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(hold.button.textContent).toBe("Activate again to confirm");
    hold.button.click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(hold.button.textContent).toBe("Delete");
  });
});

describe("FavoriteButton, SpeedDial, Dock", () => {
  it("FavoriteButton toggles aria-pressed and the count", () => {
    const onChange = vi.fn();
    const f = mount(FavoriteButton({ label: "Like", count: 4, onChange }));
    f.button.click();
    expect([f.isPressed(), f.button.getAttribute("aria-pressed"), f.button.textContent]).toEqual([true, "true", "Like 5"]);
    f.setPressed(false);
    expect(f.button.textContent).toBe("Like 4");
    expect(onChange.mock.calls).toEqual([[true]]);
  });
  it("SpeedDial opens its actions, runs one, and closes on Escape", () => {
    const onSelect = vi.fn();
    const dial = mount(SpeedDial({ label: "Create", actions: [{ label: "File", onSelect }, { label: "Folder" }] }));
    const trigger = dial.querySelector(".vui-dial__trigger");
    trigger.click();
    expect([dial.isOpen(), trigger.getAttribute("aria-expanded"), document.activeElement.textContent.includes("File")]).toEqual([true, "true", true]);
    document.activeElement.click();
    expect([onSelect.mock.calls.length, dial.isOpen(), document.activeElement === trigger]).toEqual([1, false, true]);
    trigger.click();
    key(document.activeElement, "Escape");
    expect(dial.isOpen()).toBe(false);
  });
  it("Dock is a toolbar with one tab stop, arrow keys and a current item", () => {
    const onSelect = vi.fn();
    const dock = mount(Dock({ label: "Apps", current: "b", onSelect, items: [{ id: "a", label: "A", icon: "a" }, { id: "b", label: "B", icon: "b" }] }));
    const [a, b] = dock.querySelectorAll("button");
    expect([dock.getAttribute("role"), a.tabIndex, b.tabIndex, b.getAttribute("aria-current")]).toEqual(["toolbar", -1, 0, "true"]);
    b.focus();
    key(b, "ArrowRight");
    expect(document.activeElement).toBe(a);
    a.click();
    expect([dock.getCurrent(), onSelect.mock.calls, b.hasAttribute("aria-current")]).toEqual(["a", [["a"]], false]);
  });
});

describe("NotificationCenter and SelectionBar", () => {
  it("counts unread items, marks them read and announces new ones", () => {
    const onSelect = vi.fn();
    const center = mount(NotificationCenter({ onSelect, items: [{ id: "1", title: "One", unread: true }, { id: "2", title: "Two" }] }));
    const bell = center.querySelector(".vui-bell");
    expect(bell.getAttribute("aria-label")).toBe("Notifications, 1 unread");
    center.add({ id: "3", title: "Three" });
    expect([center.unreadCount(), center.querySelector("[role=status]").textContent]).toEqual([2, "New notification: Three"]);
    bell.click();
    document.querySelector('.vui-inbox__item[data-id="3"]').click();
    expect([center.unreadCount(), onSelect.mock.calls]).toEqual([1, [["3"]]]);
    document.querySelector(".vui-inbox__header button").click();
    expect([center.unreadCount(), bell.getAttribute("aria-label")]).toEqual([0, "Notifications"]);
  });
  it("SelectionBar appears with a count and clears", () => {
    const onClear = vi.fn();
    const bar = mount(SelectionBar({ onClear, actions: [{ label: "Archive", onSelect() {} }] }));
    const toolbar = bar.querySelector("[role=toolbar]");
    expect(toolbar.hidden).toBe(true);
    bar.setCount(2);
    expect([toolbar.hidden, bar.querySelector("[role=status]").textContent]).toEqual([false, "2 selected"]);
    bar.querySelector(".vui-dismiss").click();
    expect([toolbar.hidden, onClear.mock.calls.length]).toEqual([true, 1]);
  });
});

describe("ChipGroup, CompareSlider, PricingCard, BottomSheet", () => {
  const options = [{ value: "a", label: "A" }, { value: "b", label: "B" }];
  it("ChipGroup is a form field: value, FormData, required and reset", () => {
    const onChange = vi.fn();
    const form = mount(document.createElement("form"));
    const chips = form.appendChild(ChipGroup({ label: "Tags", name: "tag", required: true, onChange, options }));
    expect(chips.validate()).toBe(false);
    expect(chips.querySelector(".vui-field__error").textContent).not.toBe("");
    chips.querySelectorAll("input")[1].click();
    expect([chips.getValue(), [...new FormData(form).getAll("tag")], chips.isValid()]).toEqual([["b"], ["b"], true]);
    expect(onChange.mock.calls[0][0]).toEqual(["b"]);
    chips.reset();
    expect(chips.getValue()).toEqual([]);
  });
  it("ChipGroup with multiple: false behaves like radios", () => {
    const chips = mount(ChipGroup({ label: "One", multiple: false, defaultValue: "a", options }));
    chips.querySelectorAll("input")[1].click();
    expect(chips.getValue()).toBe("b");
  });
  it("CompareSlider clamps and reflects its position", () => {
    const c = mount(CompareSlider({ label: "Designs", before: document.createElement("div"), after: document.createElement("div"), value: 30 }));
    expect([c.getValue(), c.style.getPropertyValue("--vui-compare")]).toEqual([30, "30%"]);
    c.setValue(140);
    expect(c.querySelector("input").getAttribute("aria-valuetext")).toBe("100% Before");
  });
  it("PricingCard is a named article whose button runs the action", () => {
    const onSelect = vi.fn();
    const card = mount(PricingCard({ name: "Team", price: "€24", features: ["x"], featured: true, action: { label: "Choose", onSelect } }));
    expect(document.getElementById(card.getAttribute("aria-labelledby")).textContent).toBe("Team");
    card.querySelector("button").click();
    expect(onSelect).toHaveBeenCalled();
  });
  it("BottomSheet is a bottom drawer that closes when its handle is dragged far enough", () => {
    const onClose = vi.fn();
    const sheet = mount(BottomSheet({ title: "Share", onClose, children: "x" }));
    expect([sheet.getAttribute("data-vui"), sheet.dialog.dataset.side]).toEqual(["bottom-sheet", "bottom"]);
    sheet.open();
    Object.defineProperty(sheet.dialog, "offsetHeight", { value: 200 });
    const handle = sheet.querySelector(".vui-sheet__handle");
    pointer(handle, "pointerdown", { clientY: 0 });
    pointer(handle, "pointermove", { clientY: 150 });
    expect(sheet.dialog.style.translate).toBe("0 150px");
    pointer(handle, "pointerup", { clientY: 150 });
    expect([sheet.isOpen(), onClose.mock.calls, sheet.dialog.style.translate]).toEqual([false, [["swipe"]], ""]);
  });
});
