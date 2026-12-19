import { afterEach, describe, expect, it, vi } from "vitest";
import { AlertDialog, Button, Drawer, Modal, confirm } from "../src/index.js";
import { isScrollLocked, layerCount, pushLayer } from "../src/core/overlay.js";
import { __resetWarningsForTests } from "../src/core/events.js";

const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  document.body.removeAttribute("style");
  expect([layerCount(), isScrollLocked()]).toEqual([0, false]);
});

describe("Modal", () => {
  const modal = (o = {}) => Modal({ title: "Invite people", description: "They get an email.", children: "Body text", footer: [Button({ label: "Send" })], ...o });
  it("is a native <dialog> wrapped in a display:contents element (the root never shadows native dialog members)", () => {
    const m = modal();
    expect([m.tagName, m.dialog.tagName, m.classList.contains("vui-contents"), typeof m.open, m.dialog.open]).toEqual(["DIV", "DIALOG", true, "function", false]); // open() is the component API; the native dialog.open stays a boolean
    expect(m.dialog.parentNode).toBe(m);
    expect(m.body.textContent).toBe("Body text");
    expect(m.footer.querySelector("button").textContent).toBe("Send");
  });
  it("is named by its title and described by its description; ariaLabel works without a title; warns with neither", () => {
    const m = modal();
    expect(document.getElementById(m.dialog.getAttribute("aria-labelledby") ?? "")).toBeNull(); // not attached yet
    document.body.append(m);
    expect(document.getElementById(m.dialog.getAttribute("aria-labelledby")).textContent).toBe("Invite people");
    expect(document.getElementById(m.dialog.getAttribute("aria-describedby")).textContent).toBe("They get an email.");
    const label = Modal({ ariaLabel: "Preview", children: "x" });
    expect([label.dialog.getAttribute("aria-label"), label.dialog.hasAttribute("aria-labelledby")]).toEqual(["Preview", false]);
    __resetWarningsForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    Modal({ children: "x" });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockRestore();
  });
  it("open() appends an unattached wrapper to <body>, shows the dialog, locks scrolling and registers an Escape layer; close() undoes all of it", () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const m = modal({ onOpen, onClose });
    m.open();
    expect([m.isConnected, m.dialog.open, m.isOpen(), isScrollLocked(), layerCount(), onOpen.mock.calls.length]).toEqual([true, true, true, true, 1, 1]);
    m.close();
    expect([m.dialog.open, isScrollLocked(), layerCount()]).toEqual([false, false, 0]);
    expect(onClose).toHaveBeenCalledWith("api");
  });
  it("restores focus to the element that had it before opening", () => {
    const trigger = document.body.appendChild(document.createElement("button"));
    trigger.focus();
    const m = modal();
    m.open();
    document.activeElement.blur?.();
    m.close();
    expect(document.activeElement).toBe(trigger);
  });
  it("Escape closes through the layer stack with reason 'escape'; closeOnEscape: false ignores it; the cancel event never closes natively", () => {
    const onClose = vi.fn();
    const m = modal({ onClose });
    m.open();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(esc);
    expect([esc.defaultPrevented, m.isOpen(), onClose.mock.calls[0][0]]).toEqual([true, false, "escape"]);
    const locked = modal({ closeOnEscape: false });
    locked.open();
    key(document, "Escape");
    const cancel = new Event("cancel", { cancelable: true });
    locked.dialog.dispatchEvent(cancel);
    expect([locked.isOpen(), cancel.defaultPrevented]).toEqual([true, true]);
    const viaCancel = modal({ onClose });
    viaCancel.open();
    viaCancel.dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect([viaCancel.isOpen(), onClose.mock.calls.at(-1)[0]]).toEqual([false, "escape"]);
  });
  it("only the TOPMOST overlay layer receives Escape (e.g. a popup open inside the dialog closes first)", () => {
    const m = modal();
    m.open();
    const popupEscape = vi.fn((event) => event.preventDefault());
    const off = pushLayer({ onEscape: popupEscape });
    key(document, "Escape");
    expect([popupEscape.mock.calls.length, m.isOpen()]).toEqual([1, true]);
    off();
    key(document, "Escape");
    expect(m.isOpen()).toBe(false);
  });
  it("backdrop click closes (reason 'backdrop') only if the press began AND ended on the backdrop; closeOnBackdrop: false ignores it", () => {
    const onClose = vi.fn();
    const m = modal({ onClose });
    m.open();
    m.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    m.dialog.dispatchEvent(new Event("click", { bubbles: true })); // drag that started inside and ended on the backdrop
    expect(m.isOpen()).toBe(true);
    m.body.click();
    expect(m.isOpen()).toBe(true);
    m.dialog.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    m.dialog.dispatchEvent(new Event("click", { bubbles: true }));
    expect([m.isOpen(), onClose.mock.calls[0][0]]).toEqual([false, "backdrop"]);
    const sticky = modal({ closeOnBackdrop: false });
    sticky.open();
    sticky.dialog.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    sticky.dialog.dispatchEvent(new Event("click", { bubbles: true }));
    expect(sticky.isOpen()).toBe(true);
  });
  it("the close button is named, closes with reason 'close-button', and can be hidden; custom reasons pass through", () => {
    const onClose = vi.fn();
    const m = modal({ onClose });
    m.open();
    const close = m.dialog.querySelector("button[aria-label='Close']");
    close.click();
    expect(onClose).toHaveBeenLastCalledWith("close-button");
    expect(modal({ showClose: false }).dialog.querySelector("button[aria-label='Close']").hidden).toBe(true);
    m.open();
    m.close("saved");
    expect(onClose).toHaveBeenLastCalledWith("saved");
  });
  it("initialFocus (selector, element or function) and [data-autofocus] decide where focus lands", () => {
    const a = Button({ label: "A" });
    const b = Button({ label: "B" });
    b.setAttribute("data-autofocus", "");
    const m = modal({ footer: [a, b] });
    m.open();
    expect(document.activeElement).toBe(b);
    m.close();
    m.update({ initialFocus: () => a });
    m.open();
    expect(document.activeElement).toBe(a);
    m.close();
    m.update({ initialFocus: "[data-part=footer] button:last-of-type" });
    m.open();
    expect(document.activeElement).toBe(b);
  });
  it("two open dialogs stack scroll locks and layers and release them independently", () => {
    const first = modal();
    const second = modal();
    first.open();
    second.open();
    expect(layerCount()).toBe(2);
    second.close();
    expect([isScrollLocked(), layerCount()]).toEqual([true, 1]);
    first.close();
  });
  it("setContent/setFooter/update patch the dialog; the footer hides when empty; sizes apply", () => {
    const m = Modal({ title: "T", children: "old" });
    expect(m.footer.hidden).toBe(true);
    m.setContent(() => "new");
    m.setFooter(Button({ label: "Go" }));
    expect([m.body.textContent, m.footer.hidden]).toEqual(["new", false]);
    m.update({ title: "Renamed", size: "lg" });
    expect([m.dialog.querySelector("h2").textContent, m.dialog.dataset.size === "lg"]).toEqual(["Renamed", true]);
  });
  it("destroy() while open releases the scroll lock and the layer without calling onClose, and removes an auto-mounted wrapper", () => {
    const onClose = vi.fn();
    const m = modal({ onClose });
    m.open();
    m.destroy();
    expect([isScrollLocked(), layerCount(), m.isConnected, onClose.mock.calls.length]).toEqual([false, 0, false, 0]);
  });
});

describe("Drawer, AlertDialog and confirm()", () => {
  it("Drawer positions on the requested side", () => {
    expect(Drawer({ title: "Filters", children: "x" }).dialog.dataset.side).toBe("right");
    expect(Drawer({ title: "Filters", children: "x", side: "left" }).dialog.dataset.side).toBe("left");
    expect(Drawer({ title: "Filters", children: "x", side: "bottom" }).dialog.dataset.side).toBe("bottom");
  });
  it("AlertDialog has role=alertdialog, no close button, and the backdrop never closes it", () => {
    const a = AlertDialog({ title: "Delete?", children: "Gone forever." });
    a.open();
    expect([a.dialog.getAttribute("role"), a.dialog.querySelector("button[aria-label='Close']").hidden]).toEqual(["alertdialog", true]);
    a.dialog.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    a.dialog.dispatchEvent(new Event("click", { bubbles: true }));
    expect(a.isOpen()).toBe(true);
    key(document, "Escape"); // Escape is still allowed
    expect(a.isOpen()).toBe(false);
  });
  it("confirm() resolves true on confirm and false on cancel or Escape, focuses Cancel first, and cleans itself up", async () => {
    const run = async (act) => {
      const promise = confirm({ title: "Delete project?", description: "This cannot be undone.", confirmLabel: "Delete", destructive: true });
      const dialog = document.querySelector("dialog");
      const buttons = [...dialog.querySelectorAll("[data-part=footer] button")];
      expect(buttons.map((b) => b.textContent)).toEqual(["Cancel", "Delete"]);
      expect(document.activeElement).toBe(buttons[0]);
      expect(buttons[1].dataset.variant).toBe("destructive");
      act(buttons);
      const result = await promise;
      await Promise.resolve();
      return result;
    };
    expect(await run((b) => b[1].click())).toBe(true);
    expect(document.querySelector("dialog")).toBeNull();
    expect(await run((b) => b[0].click())).toBe(false);
    expect(await run(() => key(document, "Escape"))).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
  });
});
