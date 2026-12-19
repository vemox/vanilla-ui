import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, DropdownMenu, Menubar, Select, SortableList } from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const active = () => document.activeElement;
const text = () => active().querySelector(".vui-menu__text")?.textContent;
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  expect(layerCount()).toBe(0);
});

const build = (extra = {}) => {
  const items = [
    { type: "checkbox", label: "Grid", checked: false, onChange: extra.onGrid },
    { type: "radio", group: "sort", label: "Name", checked: true },
    { type: "radio", group: "sort", label: "Date" },
    { label: "Share", items: [{ label: "Email", onSelect: extra.onEmail }, { label: "More", items: [{ label: "Print" }] }] },
  ];
  const menu = mount(DropdownMenu({ trigger: Button({ label: "View" }), items, onSelect: extra.onSelect }));
  menu.open();
  return { items, menu };
};
const menus = () => [...document.querySelectorAll("[role=menu]")].filter((m) => m.isConnected && !m.hidden);

describe("checkable menu items", () => {
  it("expose menuitemcheckbox / menuitemradio with aria-checked", () => {
    const { menu } = build();
    const boxes = [...menu.panel.querySelectorAll("[role^=menuitem]")];
    expect(boxes.map((b) => [b.getAttribute("role"), b.getAttribute("aria-checked")])).toEqual([["menuitemcheckbox", "false"], ["menuitemradio", "true"], ["menuitemradio", "false"], ["menuitem", null]]);
  });
  it("Space toggles a checkbox and keeps the menu open; Enter toggles and closes; the choice survives reopening", () => {
    const onGrid = vi.fn();
    const { menu, items } = build({ onGrid });
    key(active(), " ");
    expect([menu.isOpen(), active().getAttribute("aria-checked"), items[0].checked]).toEqual([true, "true", true]);
    key(active(), "Enter");
    expect([menu.isOpen(), items[0].checked, onGrid.mock.calls.map((c) => c[0])]).toEqual([false, false, [true, false]]);
    menu.open();
    expect(menu.panel.querySelector("[role=menuitemcheckbox]").getAttribute("aria-checked")).toBe("false");
  });
  it("a radio unchecks the rest of its group", () => {
    const { items } = build();
    key(active(), "ArrowDown");
    key(active(), "ArrowDown");
    key(active(), " ");
    expect([items[1].checked, items[2].checked]).toEqual([false, true]);
  });
});

describe("submenus", () => {
  const toShare = () => key(active(), "End");
  it("ArrowRight opens and focuses the child; ArrowLeft returns to the parent item", () => {
    build();
    toShare();
    expect([text(), active().getAttribute("aria-haspopup"), active().getAttribute("aria-expanded")]).toEqual(["Share", "menu", "false"]);
    const parent = active();
    key(parent, "ArrowRight");
    expect([text(), menus().length, parent.getAttribute("aria-expanded"), parent.getAttribute("aria-controls") === menus()[1].id]).toEqual(["Email", 2, "true", true]);
    key(active(), "ArrowLeft");
    expect([active() === parent, menus().length, parent.getAttribute("aria-expanded")]).toEqual([true, 1, "false"]);
  });
  it("Escape closes one level at a time", () => {
    const { menu } = build();
    toShare();
    key(active(), "Enter");
    key(active(), "Escape");
    expect([menu.isOpen(), menus().length]).toEqual([true, 1]);
    key(active(), "Escape");
    expect(menu.isOpen()).toBe(false);
  });
  it("choosing in a nested menu closes everything and calls the item and the menu callbacks", () => {
    const onEmail = vi.fn();
    const onSelect = vi.fn();
    const { menu } = build({ onEmail, onSelect });
    toShare();
    key(active(), "ArrowRight");
    key(active(), "Enter");
    expect([menu.isOpen(), menus().length, onEmail.mock.calls.length, onSelect.mock.calls[0][0].label, active().textContent]).toEqual([false, 0, 1, "Email", "View"]);
  });
  it("goes three deep and Tab closes all of it", () => {
    const { menu } = build();
    toShare();
    key(active(), "ArrowRight");
    key(active(), "End");
    key(active(), "ArrowRight");
    expect([text(), menus().length]).toEqual(["Print", 3]);
    key(active(), "Tab");
    expect([menu.isOpen(), menus().length]).toEqual([false, 0]);
  });
  it("in a Menubar, ArrowRight on a parent item opens its submenu and not the next menu", () => {
    const bar = mount(Menubar({ label: "App", menus: [{ label: "File", items: [{ label: "Export", items: [{ label: "PDF" }] }] }, { label: "Edit", items: [{ label: "Undo" }] }] }));
    const file = bar.querySelector("button");
    file.focus();
    key(file, "ArrowDown");
    key(active(), "ArrowRight");
    expect(text()).toBe("PDF");
  });
});

describe("Select option groups", () => {
  const options = [{ group: "Warm", options: [{ value: "r", label: "Red" }] }, { group: "Cool", options: [{ value: "b", label: "Blue" }, { value: "g", label: "Green", disabled: true }] }];
  it("renders labelled groups and keeps keyboard order across them", () => {
    const onChange = vi.fn();
    const select = mount(Select({ label: "Colour", options, onChange }));
    const button = select.querySelector("[role=combobox]");
    button.click();
    const list = document.querySelector("[role=listbox]");
    const groups = [...list.querySelectorAll("[role=group]")];
    expect(groups.map((g) => document.getElementById(g.getAttribute("aria-labelledby")).textContent)).toEqual(["Warm", "Cool"]);
    expect(list.querySelectorAll("[role=option]").length).toBe(3);
    key(button, "ArrowDown");
    key(button, "Enter");
    expect([select.getValue(), onChange.mock.calls[0][0]]).toEqual(["b", "b"]);
  });
});

describe("SortableList messages", () => {
  it("announces the position when an item is lifted and moved", () => {
    const list = mount(SortableList({ label: "Steps", items: [{ id: "1", label: "One" }, { id: "2", label: "Two" }] }));
    const handle = list.querySelector("button");
    handle.focus();
    key(handle, " ");
    expect(list.querySelector("[role=status]").textContent).toContain("One lifted");
    key(handle, "ArrowDown");
    expect(list.querySelector("[role=status]").textContent).toBe("One moved. Position 2 of 2.");
    key(handle, " ");
  });
});
