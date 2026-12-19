import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button, Popover, Tooltip } from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  expect(layerCount()).toBe(0);
});

describe("Popover", () => {
  const make = (o = {}) => {
    const trigger = Button({ label: "Open" });
    const pop = mount(Popover({ trigger, label: "Details", content: () => h2("Panel body"), ...o }));
    return { trigger, pop };
  };
  const h2 = (text) => { const d = document.createElement("div"); d.innerHTML = `<input aria-label="First"><button>Last</button>`; d.prepend(text); return d; };
  it("wraps the trigger and wires aria-haspopup/aria-expanded/aria-controls; the panel is a named dialog, hidden and detached until opened", () => {
    const { trigger, pop } = make();
    expect(trigger.parentElement).toBe(pop);
    expect([trigger.getAttribute("aria-haspopup"), trigger.getAttribute("aria-expanded")]).toEqual(["dialog", "false"]);
    expect([pop.panel.getAttribute("role"), pop.panel.getAttribute("aria-label"), trigger.getAttribute("aria-controls") === pop.panel.id, pop.panel.isConnected]).toEqual(["dialog", "Details", true, false]);
  });
  it("click opens (portaled to <body>), moves focus to the first tabbable in the panel, and toggles closed on the next click", () => {
    const onOpenChange = vi.fn();
    const { trigger, pop } = make({ onOpenChange });
    trigger.click();
    expect([pop.isOpen(), trigger.getAttribute("aria-expanded"), pop.panel.parentNode === document.body, document.activeElement.getAttribute("aria-label")]).toEqual([true, "true", true, "First"]);
    expect(onOpenChange).toHaveBeenLastCalledWith(true, "trigger");
    trigger.click();
    expect([pop.isOpen(), pop.panel.hidden, onOpenChange.mock.calls.at(-1)]).toEqual([false, true, [false, "trigger"]]);
  });
  it("Escape closes through the layer stack and returns focus to the trigger; closeOnEscape: false ignores it", () => {
    const onOpenChange = vi.fn();
    const { trigger, pop } = make({ onOpenChange });
    trigger.click();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(esc);
    expect([pop.isOpen(), esc.defaultPrevented, document.activeElement === trigger, onOpenChange.mock.calls.at(-1)]).toEqual([false, true, true, [false, "escape"]]);
    const locked = make({ closeOnEscape: false });
    locked.trigger.click();
    key(document, "Escape");
    expect(locked.pop.isOpen()).toBe(true);
  });
  it("an outside press closes it (reason 'outside'); presses inside the panel or on the trigger do not", () => {
    const onOpenChange = vi.fn();
    const { trigger, pop } = make({ onOpenChange });
    trigger.click();
    pop.panel.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    trigger.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(pop.isOpen()).toBe(true);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect([pop.isOpen(), onOpenChange.mock.calls.at(-1)]).toEqual([false, [false, "outside"]]);
    const sticky = make({ closeOnOutsidePress: false });
    sticky.trigger.click();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(sticky.pop.isOpen()).toBe(true);
  });
  it("Tab from the last control closes it and continues from the trigger's place in the page (the panel is portaled)", () => {
    const { trigger, pop } = make();
    const after = mount(Button({ label: "After" }));
    trigger.click();
    const last = pop.panel.querySelector("button");
    last.focus();
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    last.dispatchEvent(tab);
    expect([tab.defaultPrevented, pop.isOpen(), document.activeElement === after]).toEqual([true, false, true]);
    trigger.click();
    pop.panel.querySelector("input").focus();
    const shiftTab = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
    pop.panel.querySelector("input").dispatchEvent(shiftTab);
    expect([pop.isOpen(), document.activeElement === trigger]).toEqual([false, true]);
  });
  it("controlled: clicks only report until the app applies the decision with setOpen; defaultOpen starts open", () => {
    const onOpenChange = vi.fn();
    const { trigger, pop } = make({ open: false, onOpenChange });
    trigger.click();
    expect([onOpenChange.mock.calls[0], pop.isOpen()]).toEqual([[true, "trigger"], false]);
    pop.setOpen(true);
    expect(pop.isOpen()).toBe(true);
    pop.setOpen(false);
    expect(pop.isOpen()).toBe(false);
    expect(make({ defaultOpen: true }).pop.isOpen()).toBe(true);
  });
  it("open()/close()/toggle() work programmatically with reason 'api'; padded: false drops the padding; setContent replaces content", () => {
    const onOpenChange = vi.fn();
    const { pop } = make({ onOpenChange, padded: false });
    pop.open();
    expect([pop.isOpen(), onOpenChange.mock.calls[0], pop.panel.hasAttribute("data-padded")]).toEqual([true, [true, "api"], false]);
    pop.setContent("replaced");
    expect(pop.panel.textContent).toBe("replaced");
    pop.toggle();
    expect(pop.isOpen()).toBe(false);
  });
  it("renders inside an open <dialog> that contains the trigger (modals live in the top layer)", () => {
    const dialog = mount(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    const trigger = Button({ label: "Open" });
    const pop = Popover({ trigger, label: "x", content: "y" });
    dialog.append(pop);
    trigger.click();
    expect(pop.panel.parentNode).toBe(dialog);
  });
  it("destroy() closes it, removes the panel and listeners", () => {
    const { trigger, pop } = make();
    trigger.click();
    pop.destroy();
    expect([pop.isConnected, pop.panel.isConnected, layerCount()]).toEqual([false, false, 0]);
  });
});

describe("Tooltip", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const make = (o = {}) => {
    const trigger = Button({ label: "Save" });
    const tip = mount(Tooltip({ trigger, content: "Save your work", ...o }));
    return { trigger, tip };
  };
  const hover = (el, type) => el.dispatchEvent(new Event(type, { bubbles: false }));
  it("is a role=tooltip linked to the trigger with aria-describedby (existing descriptions are kept)", () => {
    const trigger = Button({ label: "Save" });
    trigger.setAttribute("aria-describedby", "existing");
    const tip = mount(Tooltip({ trigger, content: "Hi" }));
    expect(tip.tip.getAttribute("role")).toBe("tooltip");
    expect(trigger.getAttribute("aria-describedby")).toBe(`existing ${tip.tip.id}`);
  });
  it("hover shows after the delay and hides after the grace period; leaving before the delay never shows it", () => {
    const { trigger, tip } = make({ delay: 400, hideDelay: 120 });
    hover(trigger, "pointerenter");
    vi.advanceTimersByTime(399);
    expect(tip.isOpen()).toBe(false);
    vi.advanceTimersByTime(2);
    expect([tip.isOpen(), tip.tip.parentNode === document.body, tip.tip.textContent]).toEqual([true, true, "Save your work"]);
    hover(trigger, "pointerleave");
    vi.advanceTimersByTime(119);
    expect(tip.isOpen()).toBe(true);
    vi.advanceTimersByTime(2);
    expect(tip.isOpen()).toBe(false);
    hover(trigger, "pointerenter");
    vi.advanceTimersByTime(200);
    hover(trigger, "pointerleave");
    vi.advanceTimersByTime(1000);
    expect(tip.isOpen()).toBe(false);
  });
  it("is HOVERABLE: moving the pointer from the trigger onto the tooltip keeps it open, leaving the tooltip closes it (WCAG 1.4.13)", () => {
    const { trigger, tip } = make();
    hover(trigger, "pointerenter");
    vi.advanceTimersByTime(500);
    hover(trigger, "pointerleave");
    vi.advanceTimersByTime(60);
    hover(tip.tip, "pointerenter");
    vi.advanceTimersByTime(1000);
    expect(tip.isOpen()).toBe(true);
    hover(tip.tip, "pointerleave");
    vi.advanceTimersByTime(200);
    expect(tip.isOpen()).toBe(false);
  });
  // jsdom never reports script-focused elements as :focus-visible, so model keyboard vs mouse focus explicitly (real behaviour is checked in Chromium).
  const focusVisible = (trigger, visible) => { const original = trigger.matches.bind(trigger); trigger.matches = (selector) => (selector === ":focus-visible" ? visible : original(selector)); };
  it("mouse focus does NOT show the tooltip (only keyboard focus does)", () => {
    const { trigger, tip } = make();
    focusVisible(trigger, false);
    trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(tip.isOpen()).toBe(false);
  });
  it("is DISMISSIBLE: Escape hides it without moving focus; it stays open while the trigger is hovered/focused otherwise (persistent)", () => {
    const { trigger, tip } = make();
    focusVisible(trigger, true);
    trigger.focus();
    trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(tip.isOpen()).toBe(true); // keyboard focus shows it immediately
    vi.advanceTimersByTime(60000);
    expect(tip.isOpen()).toBe(true);
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(esc);
    expect([tip.isOpen(), esc.defaultPrevented, document.activeElement === trigger]).toEqual([false, true, true]);
  });
  it("blur hides it (after the grace period); clicking the trigger hides a hover tooltip; touch pointers never show it", () => {
    const { trigger, tip } = make();
    focusVisible(trigger, true);
    trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    trigger.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    vi.advanceTimersByTime(200);
    expect(tip.isOpen()).toBe(false);
    hover(trigger, "pointerenter");
    vi.advanceTimersByTime(500);
    trigger.click();
    expect(tip.isOpen()).toBe(false);
    const touch = new Event("pointerenter");
    touch.pointerType = "touch";
    trigger.dispatchEvent(touch);
    vi.advanceTimersByTime(1000);
    expect(tip.isOpen()).toBe(false);
  });
  it("only ONE tooltip is visible at a time: showing another dismisses the first immediately", () => {
    const a = make();
    const b = make();
    a.tip.show();
    expect(a.tip.isOpen()).toBe(true);
    b.tip.show();
    expect([a.tip.isOpen(), b.tip.isOpen()]).toEqual([false, true]);
    b.tip.hide();
    a.tip.show();
    expect([a.tip.isOpen(), b.tip.isOpen()]).toEqual([true, false]);
  });
  it("setContent accepts text or nodes; destroy restores the trigger's aria-describedby and removes everything", () => {
    const trigger = Button({ label: "Save" });
    const tip = mount(Tooltip({ trigger, content: "a" }));
    tip.setContent(Object.assign(document.createElement("b"), { textContent: "bold" }));
    expect(tip.tip.querySelector("b").textContent).toBe("bold");
    tip.show();
    tip.destroy();
    expect([trigger.hasAttribute("aria-describedby"), tip.tip.isConnected, layerCount()]).toEqual([false, false, 0]);
  });
});
