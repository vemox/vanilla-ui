import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataTable, TreeTable } from "../src/index.js";
import * as model from "../src/components/data-display/data-table-model.js";
import { createViewState, localViewStorage, widthLimits } from "../src/components/data-display/table/view.js";
import { __resetAnimationsForTests, setAnimationsEnabled } from "../src/animation/animate-children.js";

const mount = (el) => document.body.appendChild(el);
beforeEach(() => { setAnimationsEnabled(false); localStorage.clear(); });
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  __resetAnimationsForTests();
});

const data = () => [
  { id: 1, name: "Cara", team: "Red", score: 30 },
  { id: 2, name: "Abe", team: "Blue", score: 10 },
  { id: 3, name: "Bea", team: "Red", score: 20 },
  { id: 4, name: "Dan", team: "Blue", score: 20 },
];
const cols = () => [{ key: "name", header: "Name", sortable: true }, { key: "team", header: "Team", sortable: true }, { key: "score", header: "Score", sortable: true, align: "end" }];
const make = (o = {}) => mount(DataTable({ label: "People", columns: cols(), rows: data(), searchDebounce: 0, ...o }));
const ids = (t) => [...t.querySelectorAll("tbody tr[data-row-id]")].map((r) => Number(r.dataset.rowId));
const colKeys = (t) => [...t.querySelectorAll("thead th[data-col]")].map((th) => th.dataset.col);
const press = (el, key, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
const menuItems = () => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')];

describe("model: several sort columns, operators, grouping, trees and export", () => {
  it("sorts by the second rule where the first ties", () => {
    const sorted = model.sortRows(data(), cols(), [{ key: "score", direction: "asc" }, { key: "name", direction: "desc" }]);
    expect(sorted.map((r) => r.id)).toEqual([2, 4, 3, 1]);
  });

  it("cycles a column and keeps the others when additive", () => {
    const first = model.nextSort(null, "team");
    expect(first).toEqual({ key: "team", direction: "asc" });
    const two = model.nextSort(first, "score", true);
    expect(two).toEqual([first, { key: "score", direction: "asc" }]);
    const flipped = model.nextSort(two, "score", true);
    expect(flipped[1].direction).toBe("desc");
    expect(model.nextSort(flipped, "score", true)).toEqual(first);
    expect(model.ariaSort(two, "team")).toBe("ascending");
    expect(model.ariaSort(two, "score")).toBe("none");
  });

  it.each([
    ["text", "contains", "BE", "Abe", true], ["text", "startsWith", "ab", "Abe", true], ["text", "endsWith", "ab", "Abe", false],
    ["text", "equals", "abe", "Abe", true], ["number", "gt", "9", 10, true], ["number", "lt", "9", 10, false],
    ["date", "gt", "2026-01-01", "2026-02-01", true],
  ])("%s %s %s matches %s: %s", (kind, op, value, cell, expected) => {
    expect(model.matchOperator(cell, { op, value }, kind)).toBe(expected);
  });

  it("treats between as inclusive and ignores an unfinished filter", () => {
    expect(model.matchOperator(10, { op: "between", value: "10", to: "20" }, "number")).toBe(true);
    expect(model.matchOperator(21, { op: "between", value: "10", to: "20" }, "number")).toBe(false);
    expect(model.isActiveFilter({ op: "gt", value: "" })).toBe(false);
    expect(model.isActiveFilter({ op: "gt", value: "1" })).toBe(true);
  });

  it("orders by saved ids and leaves unknown rows after them", () => {
    expect(model.applyOrder(data(), [3, 1, 99], (r) => r.id).map((r) => r.id)).toEqual([3, 1, 2, 4]);
  });

  it("groups by value, in order", () => {
    expect(model.groupRows(data(), cols()[1]).map((g) => [g.value, g.rows.length])).toEqual([["Blue", 2], ["Red", 2]]);
  });

  it("flattens a tree and keeps the ancestors of a match", () => {
    const tree = [{ id: "a", name: "src", kids: [{ id: "b", name: "drag.js" }] }, { id: "c", name: "readme" }];
    const options = { getSubRows: (r) => r.kids, getId: (r) => r.id };
    const columns = [{ key: "name" }];
    expect(model.flattenTree(tree, columns, { ...options, expanded: new Set() }).map((l) => l.row.id)).toEqual(["a", "c"]);
    const found = model.flattenTree(tree, columns, { ...options, expanded: new Set(), query: "drag" });
    expect(found.map((l) => [l.row.id, l.depth])).toEqual([["a", 0], ["b", 1]]);
  });

  it("quotes delimiters and defuses spreadsheet formulas", () => {
    const out = model.toDelimited([{ a: "=1+1", b: 'say "hi", ok', c: -5 }], [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }]);
    const [head, line] = out.split("\r\n");
    expect(head).toBe("A,B,C");
    expect(line).toContain("'=1+1");
    expect(line).toContain('"say ""hi"", ok"');
    expect(line.endsWith(",-5")).toBe(true);
  });
});

describe("column preferences", () => {
  const columns = () => [{ key: "a" }, { key: "b", pinned: "end" }, { key: "c", hidden: true }];

  it("orders, pins, hides and resets", () => {
    const changes = vi.fn();
    const view = createViewState({ columns, onChange: changes });
    expect(view.visible().map((c) => c.key)).toEqual(["a", "b"]);
    view.setHidden("c", false);
    expect(view.move("c", 0)).toBe(true);
    view.pin("a", "start");
    expect(view.visible().map((c) => c.key)).toEqual(["a", "c", "b"]);
    view.setWidths({ a: 120 });
    view.resetWidth("a");
    expect(view.width("a")).toBeUndefined();
    view.reset();
    expect(view.visible().map((c) => c.key)).toEqual(["a", "b"]);
    expect(changes).toHaveBeenCalled();
  });

  it("never hides the last column", () => {
    const view = createViewState({ columns: () => [{ key: "a" }, { key: "b" }] });
    expect(view.setHidden("a", true)).toBe(true);
    expect(view.setHidden("b", true)).toBe(false);
  });

  it("drops stored values of the wrong shape", () => {
    localStorage.setItem("v", JSON.stringify({ order: [1, "b"], widths: { a: "wide", b: -1 }, pinned: { a: "middle" }, density: "huge", pageSize: 2.5 }));
    const view = createViewState({ columns, storage: localViewStorage("v") }).get();
    expect(view).toMatchObject({ order: ["b"], widths: {}, pinned: {}, density: "normal", pageSize: null });
    localStorage.setItem("v", "not json");
    expect(createViewState({ columns, storage: localViewStorage("v") }).density()).toBe("normal");
  });

  it("has sane default width limits", () => {
    expect(widthLimits({})).toEqual({ min: 64, max: 800 });
    expect(widthLimits({ minWidth: 100, maxWidth: 200 })).toEqual({ min: 100, max: 200 });
  });
});

describe("row order", () => {
  it("moves a row, reports the order and exposes it", () => {
    const onRowOrderChange = vi.fn();
    const t = make({ reorderable: true, onRowOrderChange });
    t.moveRow(4, 0);
    expect(ids(t)).toEqual([4, 1, 2, 3]);
    expect(t.getRowOrder()).toEqual([4, 1, 2, 3]);
    expect(onRowOrderChange.mock.calls[0][0]).toEqual([4, 1, 2, 3]);
    t.setRowOrder([2, 1]);
    expect(ids(t).slice(0, 2)).toEqual([2, 1]);
  });

  it("leaves a controlled order to the owner", () => {
    const onRowOrderChange = vi.fn();
    const t = make({ reorderable: true, rowOrder: [1, 2, 3, 4], onRowOrderChange });
    t.moveRow(4, 0);
    expect(onRowOrderChange).toHaveBeenCalled();
    expect(ids(t)).toEqual([1, 2, 3, 4]);
    t.update({ rowOrder: onRowOrderChange.mock.calls[0][0] });
    expect(ids(t)).toEqual([4, 1, 2, 3]);
  });

  it("moves with the keyboard and can be switched off", () => {
    const t = make({ reorderable: true });
    const handle = () => t.querySelector('tr[data-row-id="1"] [data-part="handle"]');
    handle().focus();
    press(handle(), " ");
    press(handle(), "ArrowDown");
    press(handle(), " ");
    expect(ids(t)).toEqual([2, 1, 3, 4]);
    t.setReorderable(false);
    expect(t.querySelector('[data-part="handle"]')).toBeNull();
  });

  it("disables the handle with a reason while the rows are sorted", () => {
    const t = make({ reorderable: true, defaultSort: { key: "name", direction: "asc" } });
    const handle = t.querySelector('[data-part="handle"]');
    expect(handle.getAttribute("aria-disabled")).toBe("true");
    expect(handle.getAttribute("title")).toBeTruthy();
  });
});

describe("columns in the component", () => {
  it("applies and resets a view, remembering it under a storage key", () => {
    const t = make({ storageKey: "people" });
    t.setView({ order: ["score", "name", "team"], hidden: ["team"] });
    expect(colKeys(t)).toEqual(["score", "name"]);
    expect(colKeys(make({ storageKey: "people" }))).toEqual(["score", "name"]);
    t.resetView();
    expect(colKeys(t)).toEqual(["name", "team", "score"]);
  });

  it("resizes from the keyboard", () => {
    const t = make({ resizableColumns: true });
    const handle = t.querySelector('[data-resize="name"]');
    expect(handle.getAttribute("role")).toBe("separator");
    press(handle, "ArrowRight");
    expect(t.getView().widths.name).toBeGreaterThan(0);
    press(handle, "Home");
    expect(t.getView().widths.name).toBeUndefined();
  });

  it("sorts additively with Shift and numbers the columns", () => {
    const t = make({ multiSort: true });
    t.querySelector('button[data-sort="team"]').click();
    t.querySelector('button[data-sort="score"]').dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    expect([...t.querySelectorAll(".vui-datatable__priority")].map((e) => e.textContent)).toEqual(["1", "2"]);
    expect(ids(t)).toEqual([2, 4, 3, 1]);
  });
});

describe("groups, details, trees and editing", () => {
  it("collapses a group", () => {
    const t = make({ groupBy: "team" });
    const toggle = t.querySelector(".vui-datatable__groupbutton");
    toggle.click();
    expect(ids(t)).toEqual([1, 3]);
    t.expandAll();
    expect(ids(t)).toHaveLength(4);
  });

  it("opens a detail row and reports it", () => {
    const onExpandedChange = vi.fn();
    const t = make({ renderDetail: (row) => `About ${row.name}`, onExpandedChange });
    t.querySelector('tr[data-row-id="1"] [data-part="expand"]').click();
    expect(t.querySelector("tr[data-detail]").textContent).toBe("About Cara");
    expect(onExpandedChange.mock.calls[0][0]).toEqual([1]);
    t.collapseAll();
    expect(t.querySelector("tr[data-detail]")).toBeNull();
  });

  it("renders detail text as text, never as markup", () => {
    const t = make({ renderDetail: () => "<img src=x onerror=alert(1)>", defaultExpandedIds: [1] });
    expect(t.querySelector("tr[data-detail] img")).toBeNull();
  });

  it("shows a tree with toggles", () => {
    const t = mount(TreeTable({ label: "Files", columns: [{ key: "name", header: "Name" }], rows: [{ id: "a", name: "src", children: [{ id: "b", name: "x.js" }] }] }));
    expect(t.querySelectorAll("tbody tr[data-row-id]")).toHaveLength(1);
    t.querySelector('[data-part="toggle"]').click();
    expect(t.querySelectorAll("tbody tr[data-row-id]")).toHaveLength(2);
    expect(t.querySelector('[data-part="toggle"]').getAttribute("aria-expanded")).toBe("true");
    expect(t.hasAttribute("data-tree")).toBe(false);
    expect(t.hasAttribute("data-vui-tree")).toBe(true);
  });

  it("commits an edit with Enter and drops it with Escape", async () => {
    const onCellEdit = vi.fn();
    const t = make({ columns: [{ key: "name", header: "Name", editable: true }], onCellEdit, cellNavigation: true });
    const cell = () => t.querySelector('tr[data-row-id="1"] td[data-key="name"]');
    cell().focus();
    press(cell(), "Enter");
    let editor = cell().querySelector("input");
    editor.value = "Zed";
    press(editor, "Enter");
    await vi.waitFor(() => expect(cell().textContent).toBe("Zed"));
    expect(onCellEdit).toHaveBeenCalledTimes(1);
    expect(cell().textContent).toBe("Zed");
    press(cell(), "F2");
    editor = cell().querySelector("input");
    editor.value = "No";
    press(editor, "Escape");
    expect(onCellEdit).toHaveBeenCalledTimes(1);
    expect(cell().textContent).toBe("Zed");
  });
});

describe("context menu, export and virtual rows", () => {
  it("opens from the keyboard with custom items", () => {
    const onSelect = vi.fn();
    const t = make({ cellNavigation: true, contextMenu: { cell: (context, defaults) => [...defaults, { label: "Inspect", onSelect: () => onSelect(context.row.id) }] } });
    const cell = t.querySelector('tr[data-row-id="2"] td[data-key="name"]');
    cell.focus();
    press(cell, "F10", { shiftKey: true });
    menuItems().find((i) => i.textContent === "Inspect").click();
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("leaves the browser menu alone when a menu is switched off", () => {
    const t = make({ contextMenu: { cell: false, row: false } });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    t.querySelector("tbody td").dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("exports the matching rows in view order", () => {
    const t = make({ exportable: true, defaultSort: { key: "score", direction: "asc" }, pageSizeOptions: [2] });
    const lines = t.getCsv().trim().split("\r\n");
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe("Name,Team,Score");
    expect(lines[1]).toBe("Abe,Blue,10");
    expect(t.getCsv("page").trim().split("\r\n")).toHaveLength(3);
  });

  it("renders a window of a long list", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: `N${i}`, team: "x", score: i }));
    const t = make({ rows, virtual: { rowHeight: 40 } });
    expect(t.querySelectorAll("tbody tr[data-row-id]").length).toBeLessThan(60);
    expect(t.querySelector("table").getAttribute("aria-rowcount")).toBe("5001");
  });

  it("removes its menu and listeners when destroyed", () => {
    const t = make({ contextMenu: true, reorderable: true, cellNavigation: true });
    const cell = t.querySelector("tbody td[data-key]");
    cell.focus();
    press(cell, "F10", { shiftKey: true });
    expect(menuItems().length).toBeGreaterThan(0);
    t.destroy();
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
});
