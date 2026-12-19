import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); });
const key = (el, k, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }));
const type = (el, value) => { el.value = value; el.dispatchEvent(new Event("input", { bubbles: true })); };

describe("navigation", () => {
  it("Breadcrumbs marks the current page and expands collapsed levels", () => {
    const nav = mount(ui.Breadcrumbs({ maxItems: 3, items: ["a", "b", "c", "d", "e"].map((label) => ({ label, href: `#${label}` })) }));
    expect(nav.querySelectorAll("li")).toHaveLength(4);
    expect(nav.querySelector("[aria-current=page]").textContent).toBe("e");
    nav.querySelector(".vui-breadcrumbs__more").click();
    expect(nav.querySelectorAll("li")).toHaveLength(5);
  });
  it("NavigationMenu discloses one panel and Escape returns focus", () => {
    const nav = mount(ui.NavigationMenu({ items: [{ label: "Home", href: "#/" }, { label: "Docs", items: [{ label: "API", href: "#api" }] }, { label: "More", items: [{ label: "X", href: "#x" }] }] }));
    const [docs, more] = nav.querySelectorAll("button");
    docs.click();
    more.click();
    expect([docs.getAttribute("aria-expanded"), more.getAttribute("aria-expanded")]).toEqual(["false", "true"]);
    key(document.body, "Escape");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(more);
  });
  it("Stepper tracks state, clamps and lets completed steps be revisited", () => {
    const onSelect = vi.fn();
    const stepper = mount(ui.Stepper({ steps: [{ label: "A" }, { label: "B" }, { label: "C" }], current: 2, onSelect }));
    expect(stepper.querySelector("[aria-current=step]").textContent).toContain("C");
    stepper.querySelector("[data-step='0']").click();
    expect([stepper.getStep(), onSelect.mock.calls[0][0]]).toEqual([0, 0]);
    stepper.setStep(99);
    expect(stepper.getStep()).toBe(3);
  });
  it("Sidebar marks the current link, opens its group and collapses", () => {
    const bar = mount(ui.Sidebar({ current: "#b", items: [{ label: "A", href: "#a" }, { label: "G", items: [{ label: "B", href: "#b" }] }] }));
    expect(bar.querySelector("[aria-current=page]").textContent).toContain("B");
    expect(bar.querySelector("button[aria-expanded]").getAttribute("aria-expanded")).toBe("true");
    bar.querySelector(".vui-sidebar__toggle").click();
    expect(bar.isCollapsed()).toBe(true);
  });
  it("CommandPalette uses a custom filter for order and the empty query", () => {
    const commands = [{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }, { id: "c", label: "Gamma", group: "Recent" }];
    const seen = [];
    const filter = (query, all) => { seen.push(query); return query ? all.filter((c) => c.label.toLowerCase().includes(query)).reverse() : [all[2]]; };
    const palette = mount(ui.CommandPalette({ commands, filter, shortcut: false }));
    palette.open();
    const labels = () => [...document.querySelectorAll(".vui-palette [role=option]")].map((o) => o.textContent);
    expect(labels()).toEqual(["Gamma"]);
    const input = document.querySelector(".vui-palette__input");
    input.value = "a";
    input.dispatchEvent(new Event("input"));
    expect(labels()).toEqual(["Gamma", "Beta", "Alpha"]);
    expect(seen).toEqual(["", "a"]);
    palette.destroy();
  });
  it("CommandPalette opens with Ctrl+K, filters by keywords and runs with Enter", () => {
    const run = vi.fn();
    const palette = mount(ui.CommandPalette({ commands: [{ label: "New file", group: "File" }, { label: "Toggle theme", keywords: "dark light", run }, { label: "Off", disabled: true }] }));
    key(document.body, "k", { ctrlKey: true });
    expect(palette.isOpen()).toBe(true);
    const input = document.querySelector("[role=combobox]");
    type(input, "dark");
    expect(document.querySelectorAll("[role=option]")).toHaveLength(1);
    key(input, "Enter");
    expect([run.mock.calls.length, palette.isOpen()]).toEqual([1, false]);
  });

  it("CommandPalette leaves Ctrl+K alone when the focused control already used it (a link shortcut in an editor)", () => {
    const palette = mount(ui.CommandPalette({ commands: [{ label: "Home" }] }));
    const editor = mount(document.createElement("div"));
    editor.addEventListener("keydown", (event) => { if (event.key === "k" && event.ctrlKey) event.preventDefault(); });
    key(editor, "k", { ctrlKey: true });
    expect(palette.isOpen()).toBe(false);
    key(document.body, "k", { ctrlKey: true });
    expect(palette.isOpen()).toBe(true);
  });

  it("CommandPalette: with two on a page, Ctrl+K opens only the newest; once it is gone, the earlier one answers again", () => {
    const site = mount(ui.CommandPalette({ label: "Search", commands: [{ label: "Home" }] }));
    const local = mount(ui.CommandPalette({ label: "Commands", commands: [{ label: "Dark mode" }] }));
    key(document.body, "k", { ctrlKey: true });
    expect([site.isOpen(), local.isOpen()]).toEqual([false, true]);
    expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
    local.close();
    local.destroy();
    key(document.body, "k", { ctrlKey: true });
    expect(site.isOpen()).toBe(true);
  });
});

describe("layout", () => {
  it("SplitPane is a keyboard-operable separator with limits", () => {
    const onChange = vi.fn();
    const split = mount(ui.SplitPane({ start: "a", end: "b", min: 20, max: 60, value: 30, onChange }));
    const handle = split.querySelector("[role=separator]");
    key(handle, "ArrowRight");
    expect(handle.getAttribute("aria-valuenow")).toBe("32");
    key(handle, "End");
    key(handle, "ArrowRight");
    expect(split.getValue()).toBe(60);
    key(handle, "Home");
    expect(onChange).toHaveBeenLastCalledWith(20);
  });
  it("Panel, Stack, Grid, Divider, ScrollArea, AspectRatio and Collapsible render their semantics", () => {
    const panel = mount(ui.Panel({ title: "T", children: "x" }));
    expect(panel.getAttribute("aria-labelledby")).toBe(panel.querySelector("h2").id);
    expect(ui.Stack({ gap: 2 }).style.getPropertyValue("--vui-gap")).toBe("0.5rem");
    expect(ui.Grid({ columns: 3 }).style.gridTemplateColumns).toContain("repeat(3");
    expect(ui.Divider({ label: "or" }).getAttribute("role")).toBe("separator");
    expect(ui.ScrollArea({ label: "Log" }).tabIndex).toBe(0);
    expect(ui.Container({ size: "sm" }).dataset.size).toBe("sm");
    expect(ui.AspectRatio({ ratio: "4/3" }).dataset.vui).toBe("aspect-ratio");
    const fold = ui.Collapsible({ title: "More", children: "y" });
    fold.toggle();
    expect(fold.isOpen()).toBe(true);
  });
});

describe("content", () => {
  it("Avatar shows initials and falls back when the image fails; AvatarGroup names the overflow", () => {
    const avatar = mount(ui.Avatar({ name: "Ada Lovelace", src: "/missing.png" }));
    avatar.querySelector("img").dispatchEvent(new Event("error"));
    expect([avatar.textContent, avatar.querySelector("img")]).toEqual(["AL", null]);
    const group = ui.AvatarGroup({ people: ["A B", "C D", "E F"].map((name) => ({ name })), max: 2 });
    expect(group.lastChild.getAttribute("aria-label")).toBe("1 more: E F");
  });
  it("states, skeleton, key-value, list and tag", () => {
    expect(ui.ErrorState({ title: "Broken" }).getAttribute("role")).toBe("alert");
    expect(ui.EmptyState({ title: "None" }).textContent).toContain("None");
    expect(ui.SuccessState({ title: "Done" }).dataset.kind).toBe("success-state");
    expect(ui.Skeleton({ lines: 2 }).querySelectorAll(".vui-skeleton__bar")).toHaveLength(2);
    expect(ui.KeyValue({ items: [{ label: "a" }] }).querySelector("dd").textContent).toBe("—");
    const onClick = vi.fn();
    const list = mount(ui.List({ items: [{ title: "Go", onClick }, { title: "Link", href: "#x" }] }));
    list.querySelector("button").click();
    expect([onClick.mock.calls.length, list.querySelectorAll("a").length]).toEqual([1, 1]);
    const onRemove = vi.fn();
    mount(ui.Tag({ label: "js", onRemove })).querySelector("button").click();
    expect(onRemove).toHaveBeenCalledWith("js");
  });
  it("CodeBlock never parses markup and reports copy success or failure", async () => {
    const block = mount(ui.CodeBlock({ code: "<img src=x>" }));
    expect(block.querySelector("img")).toBeNull();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue() } });
    const copy = block.querySelector("button");
    copy.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(block.textContent).toContain("Copy failed");
    copy.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(block.textContent).toContain("Copied");
  });
  it("NotificationItem marks read on click and dismisses; LightboxImage opens a modal", () => {
    const onRead = vi.fn();
    const onDismiss = vi.fn();
    const item = mount(ui.NotificationItem({ title: "Hi", unread: true, time: "2026-01-02T03:04:00Z", onRead, onDismiss }));
    item.querySelector(".vui-notice__body").click();
    expect([onRead.mock.calls.length, item.dataset.unread]).toEqual([1, "false"]);
    expect(item.querySelector("time").getAttribute("datetime")).toBe("2026-01-02T03:04:00.000Z");
    item.querySelector('[aria-label="Dismiss: Hi"]').click();
    expect([onDismiss.mock.calls.length, item.isConnected]).toEqual([1, false]);
    const image = mount(ui.LightboxImage({ src: "a.png", alt: "Chart" }));
    image.open();
    expect(document.querySelector("dialog").open).toBe(true);
  });
});

describe("DataTable filters and actions", () => {
  const rows = [{ id: 1, name: "Ann", city: "Berlin" }, { id: 2, name: "Bob", city: "Rome" }, { id: 3, name: "Cem", city: "Berlin" }];
  const columns = [{ key: "name", header: "Name", filter: { type: "text" } }, { key: "city", header: "City", filter: { type: "select" } }];
  const visible = (t) => [...t.querySelectorAll("tbody tr[data-row-id]")].map((tr) => Number(tr.dataset.rowId));
  it("derives select options, filters rows and clears again", () => {
    const table = mount(ui.DataTable({ label: "People", rows, columns, searchDebounce: 0 }));
    const select = table.querySelector("[data-part=filters] select");
    expect([...select.options].map((o) => o.value)).toEqual(["", "Berlin", "Rome"]);
    select.value = "Berlin";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(visible(table)).toEqual([1, 3]);
    type(table.querySelector("[data-part=filters] input"), "ce");
    expect(visible(table)).toEqual([3]);
    table.setState({ filters: {} });
    expect(visible(table)).toEqual([1, 2, 3]);
    expect(select.value).toBe("");
  });
  it("runs bulk actions with the selected ids and offers a menu per row", () => {
    const onClick = vi.fn();
    const table = mount(ui.DataTable({ label: "People", rows, columns, selectable: "multiple", bulkActions: [{ label: "Archive", onClick }], rowActions: () => [{ label: "Edit" }] }));
    table.setSelectedIds([2]);
    [...table.querySelectorAll("[data-part=selection-bar] button")].find((b) => b.textContent === "Archive").click();
    expect(onClick).toHaveBeenCalledWith([2]);
    expect(table.querySelector('[aria-label="Actions for Bob"]')).not.toBeNull();
    expect(table.querySelectorAll("thead th")).toHaveLength(4);
    table.destroy();
    expect(document.querySelectorAll("[role=menu]")).toHaveLength(0);
  });
});
