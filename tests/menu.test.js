import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, ContextMenu, DropdownMenu, OverflowMenu, SplitButton } from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  expect(layerCount()).toBe(0);
});

const items = (extra = {}) => [
  { id: "edit", label: "Edit", shortcut: "E", onSelect: extra.onEdit },
  { id: "copy", label: "Copy link", disabled: true },
  { type: "separator" },
  { type: "label", label: "Danger zone" },
  { id: "dup", label: "Duplicate" },
  { id: "del", label: "Delete", destructive: true, onSelect: extra.onDelete },
];
const labelOf = (el) => el?.textContent.replace(/E$/, "").trim();

describe("DropdownMenu", () => {
  const make = (o = {}) => {
    const trigger = Button({ label: "Actions" });
    const menu = mount(DropdownMenu({ trigger, items: items(o), ...o.options }));
    return { trigger, menu };
  };
  const options = (menu) => [...menu.panel.querySelectorAll("[role=menuitem]")];
  it("wires the trigger (aria-haspopup=menu, aria-expanded, aria-controls) and names the menu after it; the panel is detached while closed", () => {
    const { trigger, menu } = make();
    expect([trigger.getAttribute("aria-haspopup"), trigger.getAttribute("aria-expanded"), trigger.getAttribute("aria-controls") === menu.panel.id]).toEqual(["menu", "false", true]);
    expect([menu.panel.getAttribute("role"), menu.panel.getAttribute("aria-label"), menu.panel.isConnected]).toEqual(["menu", "Actions", false]);
  });
  it("click opens it portaled with role=menuitem entries, separators and group labels, and focuses the FIRST ENABLED item", () => {
    const { trigger, menu } = make();
    trigger.click();
    expect([menu.isOpen(), trigger.getAttribute("aria-expanded"), menu.panel.parentNode === document.body]).toEqual([true, "true", true]);
    expect(options(menu).map((o) => o.textContent.replace(/E$/, ""))).toEqual(["Edit", "Copy link", "Duplicate", "Delete"]);
    expect([menu.panel.querySelector("[role=separator]") !== null, menu.panel.textContent.includes("Danger zone"), options(menu)[1].getAttribute("aria-disabled"), options(menu)[3].dataset.destructive]).toEqual([true, true, "true", "true"]);
    expect(labelOf(document.activeElement)).toBe("Edit");
  });
  it("arrows move focus (wrapping, skipping disabled), Home/End jump, typeahead jumps to a matching label", () => {
    vi.useFakeTimers();
    const { trigger, menu } = make();
    trigger.click();
    key(document.activeElement, "ArrowDown");
    expect(labelOf(document.activeElement)).toBe("Duplicate");
    key(document.activeElement, "ArrowDown");
    key(document.activeElement, "ArrowDown");
    expect(labelOf(document.activeElement)).toBe("Edit");
    key(document.activeElement, "ArrowUp");
    expect(labelOf(document.activeElement)).toBe("Delete");
    key(document.activeElement, "Home");
    expect(labelOf(document.activeElement)).toBe("Edit");
    key(document.activeElement, "End");
    expect(labelOf(document.activeElement)).toBe("Delete");
    key(document.activeElement, "d");
    expect(labelOf(document.activeElement)).toBe("Duplicate");
    vi.advanceTimersByTime(700);
    key(document.activeElement, "e");
    expect(labelOf(document.activeElement)).toBe("Edit");
    menu.close();
    vi.useRealTimers();
  });
  it("ArrowDown on the trigger opens on the first item and ArrowUp on the LAST item", () => {
    const { trigger, menu } = make();
    key(trigger, "ArrowUp");
    expect(labelOf(document.activeElement)).toBe("Delete");
    menu.close();
    key(trigger, "ArrowDown");
    expect(labelOf(document.activeElement)).toBe("Edit");
  });
  it("Enter, Space and click activate: the item's onSelect and the menu's onSelect run, the menu closes and focus returns to the trigger; disabled items do nothing", () => {
    const onEdit = vi.fn();
    const onSelect = vi.fn();
    const { trigger, menu } = make({ onEdit, options: { onSelect } });
    trigger.click();
    key(document.activeElement, "Enter");
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "edit" }), expect.any(Event));
    expect([onSelect.mock.calls.length, menu.isOpen(), document.activeElement === trigger]).toEqual([1, false, true]);
    trigger.click();
    options(menu)[1].click();
    expect([menu.isOpen(), onSelect.mock.calls.length]).toEqual([true, 1]);
    options(menu)[3].click();
    expect([menu.isOpen(), onSelect.mock.calls.at(-1)[0].id]).toEqual([false, "del"]);
    trigger.click();
    key(document.activeElement, " ");
    expect(onEdit).toHaveBeenCalledTimes(2);
  });
  it("Escape closes through the layer stack and returns focus to the trigger; an outside press closes without stealing focus; the pointer moves focus", () => {
    const { trigger, menu } = make();
    trigger.click();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(esc);
    expect([menu.isOpen(), esc.defaultPrevented, document.activeElement === trigger]).toEqual([false, true, true]);
    const other = mount(Button({ label: "Other" }));
    trigger.click();
    options(menu)[3].dispatchEvent(new Event("pointermove", { bubbles: true }));
    expect(labelOf(document.activeElement)).toBe("Delete");
    options(menu)[1].dispatchEvent(new Event("pointermove", { bubbles: true })); // disabled: ignored
    expect(labelOf(document.activeElement)).toBe("Delete");
    other.focus();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect([menu.isOpen(), document.activeElement === other]).toEqual([false, true]);
  });
  it("Tab closes the menu and continues from the trigger's place in the page", () => {
    const { trigger, menu } = make();
    const after = mount(Button({ label: "After" }));
    trigger.click();
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(tab);
    expect([tab.defaultPrevented, menu.isOpen(), document.activeElement === after]).toEqual([true, false, true]);
  });
  it("an empty menu still opens (focus goes to the panel); invalid items throw; destroy removes the panel", () => {
    const trigger = Button({ label: "x" });
    const empty = mount(DropdownMenu({ trigger, items: [], label: "Empty" }));
    trigger.click();
    expect(document.activeElement).toBe(empty.panel);
    empty.close();
    expect(() => { const t = Button({ label: "y" }); DropdownMenu({ trigger: t, items: "nope" }).open(); }).toThrow(/items/);
    const { menu } = make();
    menu.open();
    const panel = menu.panel;
    menu.destroy();
    expect([panel.isConnected, menu.isConnected]).toEqual([false, false]);
  });
});

describe("OverflowMenu, SplitButton, ContextMenu", () => {
  it("OverflowMenu is an icon button with an accessible name that opens a right-aligned menu", () => {
    const menu = mount(OverflowMenu({ items: items(), label: "Row actions" }));
    const trigger = menu.querySelector("button");
    expect([trigger.getAttribute("aria-label"), trigger.getAttribute("aria-haspopup"), menu.panel.getAttribute("aria-label")]).toEqual(["Row actions", "menu", "Row actions"]);
    trigger.click();
    expect(menu.isOpen()).toBe(true);
    expect(mount(OverflowMenu({ items: [] })).querySelector("button").getAttribute("aria-label")).toBe("More actions");
  });
  it("SplitButton: the main button runs its action, the chevron opens the menu; destroy tears down the portaled menu", () => {
    const onClick = vi.fn();
    const onSelect = vi.fn();
    const split = mount(SplitButton({ label: "Save", onClick, items: [{ id: "draft", label: "Save as draft" }], onSelect }));
    expect(split.getAttribute("role")).toBe("group");
    split.main.click();
    expect([onClick.mock.calls.length, split.menu.isOpen()]).toEqual([1, false]);
    split.chevron.click();
    expect([split.menu.isOpen(), split.chevron.getAttribute("aria-label")]).toEqual([true, "More options"]);
    document.activeElement.click();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "draft" }), expect.any(Event));
    split.chevron.click();
    const panel = split.menu.panel;
    split.destroy();
    expect([panel.isConnected, split.isConnected]).toEqual([false, false]);
  });
  it("ContextMenu opens at the pointer on right click (suppressing the native menu only on the target), anchored by a virtual point", () => {
    const target = document.createElement("div");
    target.textContent = "File.txt";
    const onSelect = vi.fn();
    const ctx = mount(ContextMenu({ target, items: items(), onSelect }));
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 120, clientY: 80, button: 2 });
    target.dispatchEvent(event);
    expect([event.defaultPrevented, ctx.isOpen(), ctx.panel.getAttribute("role"), labelOf(document.activeElement)]).toEqual([true, true, "menu", "Edit"]);
    key(document.activeElement, "ArrowDown");
    key(document.activeElement, "Enter");
    expect([ctx.isOpen(), onSelect.mock.calls[0][0].id]).toEqual([false, "dup"]);
    const outside = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
    ctx.openAt(10, 10);
    expect(ctx.isOpen()).toBe(true);
    ctx.close();
    expect(ctx.isOpen()).toBe(false);
  });
});
