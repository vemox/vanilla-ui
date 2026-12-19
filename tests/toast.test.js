import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster, toast } from "../src/index.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  toast.toaster()?.destroy();
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  vi.useRealTimers();
});

const toasts = (t) => [...t.querySelectorAll("[data-toast]")];
const make = (o = {}) => Toaster(o);

describe("Toaster", () => {
  it("is a named region mounted in <body>; errors and warnings are role=alert, info and success role=status", () => {
    const t = make();
    expect([t.getAttribute("role"), t.getAttribute("aria-label"), t.parentNode === document.body]).toEqual(["region", "Notifications", true]);
    for (const variant of ["info", "success", "warning", "error"]) t.show({ title: variant, variant, duration: 0 });
    expect(toasts(t).map((e) => e.getAttribute("role"))).toEqual(["status", "status", "alert", "alert"]);
    expect(toasts(t).every((e) => e.getAttribute("aria-atomic") === "true")).toBe(true);
  });
  it("renders title, description and a decorative icon; needs a title or a description; returns the id; replaces a toast with the same id", () => {
    const t = make();
    const id = t.show({ title: "Saved", description: "All changes stored", duration: 0 });
    expect(toasts(t)[0].textContent).toContain("Saved");
    expect(toasts(t)[0].textContent).toContain("All changes stored");
    expect(toasts(t)[0].querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    expect(typeof id).toBe("string");
    expect(() => t.show({})).toThrow(/title/);
    t.show({ id, title: "Replaced", duration: 0 });
    expect([toasts(t).length, toasts(t)[0].textContent.includes("Replaced")]).toEqual([1, true]);
    expect(() => Toaster({ position: "middle" })).toThrow(/position/);
  });
  it("auto-dismisses after its duration; duration 0 stays; onDismiss fires", () => {
    const onDismiss = vi.fn();
    const t = make({ duration: 3000 });
    t.show({ title: "Temp", onDismiss });
    t.show({ title: "Sticky", duration: 0 });
    vi.advanceTimersByTime(2999);
    expect(toasts(t)).toHaveLength(2);
    vi.advanceTimersByTime(2);
    expect([toasts(t).length, onDismiss.mock.calls.length, toasts(t)[0].textContent]).toEqual([1, 1, "Sticky"]);
    vi.advanceTimersByTime(60000);
    expect(toasts(t)).toHaveLength(1);
  });
  it("PAUSES while hovered and continues with the REMAINING time on leave (not a fresh full duration)", () => {
    const t = make({ duration: 4000 });
    t.show({ title: "Hover me" });
    const el = toasts(t)[0];
    vi.advanceTimersByTime(3000); // 1000ms left
    el.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(60000);
    expect(toasts(t)).toHaveLength(1);
    el.dispatchEvent(new Event("pointerleave"));
    vi.advanceTimersByTime(999);
    expect(toasts(t)).toHaveLength(1);
    vi.advanceTimersByTime(2);
    expect(toasts(t)).toHaveLength(0);
  });
  it("pauses while focus is INSIDE the toast, resumes only when focus leaves it and the pointer is away", () => {
    const t = make({ duration: 2000 });
    t.show({ title: "Focus me", action: { label: "Undo" } });
    const el = toasts(t)[0];
    el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    el.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(30000);
    expect(toasts(t)).toHaveLength(1);
    el.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
    vi.advanceTimersByTime(30000);
    expect(toasts(t)).toHaveLength(1); // still hovered
    el.dispatchEvent(new Event("pointerleave"));
    vi.advanceTimersByTime(2001);
    expect(toasts(t)).toHaveLength(0);
  });
  it("the dismiss button is named and removes the toast; the action button runs onClick then dismisses; dismissible: false has no button", () => {
    const onClick = vi.fn();
    const t = make();
    t.show({ title: "A", duration: 0, action: { label: "Undo", onClick } });
    t.show({ title: "B", duration: 0, dismissible: false });
    expect(toasts(t)[1].querySelector("[data-part=dismiss]")).toBeNull();
    toasts(t)[0].querySelector("[data-part=action]").click();
    expect([onClick.mock.calls.length, toasts(t).length]).toEqual([1, 1]);
    t.show({ title: "C", duration: 0 });
    const dismiss = toasts(t)[1].querySelector("button[aria-label='Dismiss notification']");
    dismiss.click();
    expect(toasts(t).map((e) => e.textContent)).toEqual(["B"]);
  });
  it("dismissing the toast that has focus moves focus to the region instead of dropping it to <body>", () => {
    const t = make();
    t.show({ title: "A", duration: 0 });
    toasts(t)[0].querySelector("[data-part=dismiss]").focus();
    t.dismiss(toasts(t)[0].dataset.toast);
    expect(document.activeElement).toBe(t);
  });
  it("shows at most `max` toasts; the rest queue and appear as room frees up; clear() removes visible and queued", () => {
    const t = make({ max: 2, duration: 0 });
    const ids = ["1", "2", "3", "4"].map((n) => t.show({ title: `T${n}` }));
    expect([toasts(t).length, t.queued]).toEqual([2, 2]);
    t.dismiss(ids[0]);
    expect([toasts(t).map((e) => e.textContent.replace("✕", "")), t.queued]).toEqual([["T2", "T3"], 1]);
    t.dismiss(ids[3]); // a queued toast can be cancelled before it ever shows
    expect(t.queued).toBe(0);
    t.clear();
    expect([toasts(t).length, t.getToasts().length]).toEqual([0, 0]);
  });
  it("update() swaps content and variant of a visible toast and restarts its timer (Saving… -> Saved)", () => {
    const t = make({ duration: 3000 });
    const id = t.show({ title: "Saving…", variant: "info", duration: 0 });
    expect(t.update(id, { title: "Saved", variant: "success", duration: 3000 })).toBe(true);
    expect([toasts(t).length, toasts(t)[0].textContent.includes("Saved"), toasts(t)[0].dataset.variant]).toEqual([1, true, "success"]);
    vi.advanceTimersByTime(3001);
    expect(toasts(t)).toHaveLength(0);
    expect(t.update("missing", { title: "x" })).toBe(false);
  });
  it("positions the stack by corner (bottom stacks grow upward); destroy clears timers and removes the region", () => {
    const topLeft = make({ position: "top-left" });
    expect([topLeft.style.top, topLeft.style.left]).toEqual(["1rem", "1rem"]);
    const bottomCenter = make({ position: "bottom-center" });
    expect([bottomCenter.dataset.stack === "up", bottomCenter.style.bottom, bottomCenter.style.left]).toEqual([true, "1rem", "50%"]);
    const onDismiss = vi.fn();
    const t = make({ duration: 5000 });
    t.show({ title: "x", onDismiss });
    t.destroy();
    vi.advanceTimersByTime(10000); // the pending auto-dismiss must have been cancelled with the toaster
    expect([t.isConnected, onDismiss.mock.calls.length, t.getToasts().length]).toEqual([false, 0, 0]);
  });
});

describe("toast()", () => {
  it("lazily creates one shared toaster in <body> and reuses it; variant helpers set the variant", () => {
    const id = toast({ title: "Hello", duration: 0 });
    toast.error("Oops", { duration: 0 });
    toast.success("Done", { duration: 0 });
    const shared = toast.toaster();
    expect(document.querySelectorAll("[data-vui=toaster]")).toHaveLength(1);
    expect(toasts(shared).map((e) => e.dataset.variant)).toEqual(["info", "error", "success"]);
    expect(toasts(shared)[1].getAttribute("role")).toBe("alert");
    toast.dismiss(id);
    expect(toasts(shared)).toHaveLength(2);
    toast.clear();
    expect(toasts(shared)).toHaveLength(0);
  });
  it("recreates the shared toaster if it was removed from the document", () => {
    toast({ title: "one", duration: 0 });
    toast.toaster().destroy();
    toast({ title: "two", duration: 0 });
    expect(document.querySelectorAll("[data-vui=toaster]")).toHaveLength(1);
    expect(toasts(toast.toaster())[0].textContent).toContain("two");
  });
});
