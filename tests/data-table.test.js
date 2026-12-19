import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "../src/index.js";
import { __resetAnimationsForTests, setAnimationsEnabled } from "../src/animation/animate-children.js";

const mount = (el) => document.body.appendChild(el);
beforeEach(() => setAnimationsEnabled(false));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  __resetAnimationsForTests();
});

const CITIES = ["Berlin", "London", "Paris", "Madrid", "Rome"];
const people = (n = 25) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `Person ${String(i + 1).padStart(2, "0")}`, city: CITIES[i % 5], age: 20 + ((i * 7) % 30), joined: new Date(2020, 0, 1 + i) }));
const columns = () => [{ key: "name", header: "Name", sortable: true }, { key: "city", header: "City", sortable: true, filter: { type: "select" } }, { key: "age", header: "Age", sortable: true, align: "end" }, { key: "joined", header: "Joined", sortable: true }];
const make = (o = {}) => mount(DataTable({ label: "People", columns: columns(), rows: people(), searchDebounce: 0, ...o }));
const rows = (t) => [...t.querySelectorAll("tbody tr[data-row-id]:not([aria-hidden='true'])")];
const ids = (t) => rows(t).map((r) => Number(r.dataset.rowId));
const header = (t, key) => t.querySelector(`th[data-col="${key}"]`);
const sortBtn = (t, key) => t.querySelector(`button[data-sort="${key}"]`);
const search = (t, text) => { const input = t.querySelector("input[type=search]"); input.value = text; input.dispatchEvent(new Event("input", { bubbles: true })); };
const pageBtn = (t, n) => t.querySelector(`nav button[aria-label="Page ${n}"]`);

describe("structure and accessibility", () => {
  it("renders a captioned table with column headers, one page of rows, a range summary and a pager", () => {
    const t = make();
    expect(t.querySelector("caption").textContent).toBe("People");
    expect([...t.querySelectorAll("thead th")].map((th) => th.textContent.replace(/[↕▲▼]/g, "").trim())).toEqual(["Name", "City", "Age", "Joined"]);
    expect([...t.querySelectorAll("thead th")].every((th) => th.getAttribute("scope") === "col")).toBe(true);
    expect(rows(t)).toHaveLength(10);
    expect(t.textContent).toContain("Showing 1–10 of 25");
    expect(t.querySelectorAll("nav button[aria-label^='Page']")).toHaveLength(3);
    expect([t.scroll.getAttribute("role"), t.scroll.tabIndex, t.scroll.getAttribute("aria-label")]).toEqual(["region", 0, "People (scrollable)"]);
    expect(t.scroll.classList.contains("vui-datatable__scroll")).toBe(true);
  });
  it("sortable headers contain real buttons and carry aria-sort; non-sortable ones are plain text", () => {
    const t = make({ columns: [{ key: "name", header: "Name", sortable: true }, { key: "city", header: "City" }] });
    expect(sortBtn(t, "name").tagName).toBe("BUTTON");
    expect([header(t, "name").getAttribute("aria-sort"), header(t, "city").hasAttribute("aria-sort"), t.querySelector('button[data-sort="city"]')]).toEqual(["none", false, null]);
  });
  it("warns without a label; rejects an unknown mode", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    DataTable({ columns: columns(), rows: [] });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockRestore();
    expect(() => DataTable({ label: "x", mode: "magic" })).toThrow(/mode/);
  });
});

describe("sorting", () => {
  it("cycles ascending, descending, none; rows reorder; indicators and aria-sort follow; the sort button KEEPS focus", () => {
    const onStateChange = vi.fn();
    const t = make({ onStateChange });
    sortBtn(t, "age").focus();
    sortBtn(t, "age").click();
    expect(header(t, "age").getAttribute("aria-sort")).toBe("ascending");
    expect(header(t, "age").querySelector("[data-icon]").dataset.icon).toBe("sort-asc");
    expect(document.activeElement).toBe(sortBtn(t, "age"));
    const ages = () => rows(t).map((r) => Number(r.cells[2].textContent));
    expect(ages()).toEqual([...ages()].sort((a, b) => a - b));
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ sort: { key: "age", direction: "asc" }, page: 1 }), { changed: "sort" });
    sortBtn(t, "age").click();
    expect([header(t, "age").getAttribute("aria-sort"), ages()]).toEqual(["descending", [...ages()].sort((a, b) => b - a)]);
    sortBtn(t, "age").click();
    expect([header(t, "age").getAttribute("aria-sort"), ids(t)]).toEqual(["none", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]);
  });
  it("sorting another column resets the previous one and returns to page 1", () => {
    const t = make();
    pageBtn(t, 2).click();
    sortBtn(t, "name").click();
    expect([t.getState().page, header(t, "name").getAttribute("aria-sort")]).toEqual([1, "ascending"]);
    sortBtn(t, "city").click();
    expect([header(t, "name").getAttribute("aria-sort"), header(t, "city").getAttribute("aria-sort")]).toEqual(["none", "ascending"]);
  });
  it("row elements are REUSED while they stay visible (same DOM nodes after sorting, so focus and animation state survive)", () => {
    const t = make({ defaultPageSize: 25, pageSizeOptions: [25] });
    const before = new Map(rows(t).map((r) => [r.dataset.rowId, r]));
    sortBtn(t, "age").click();
    sortBtn(t, "age").click();
    expect(rows(t).every((r) => r === before.get(r.dataset.rowId))).toBe(true);
    expect(rows(t)).toHaveLength(25);
  });
  it("defaultSort applies initially; controlled sort only REPORTS until the app applies it with setState/update", () => {
    const oldest = make({ defaultSort: { key: "age", direction: "desc" } });
    expect(Number(rows(oldest)[0].cells[2].textContent)).toBe(Math.max(...people().map((p) => p.age)));
    const onStateChange = vi.fn();
    const t = make({ sort: null, onStateChange });
    sortBtn(t, "name").click();
    expect([onStateChange.mock.calls[0][0].sort, header(t, "name").getAttribute("aria-sort")]).toEqual([{ key: "name", direction: "asc" }, "none"]);
    t.setState({ sort: { key: "name", direction: "desc" } });
    expect(header(t, "name").getAttribute("aria-sort")).toBe("descending");
    expect(ids(t)[0]).toBe(25);
  });
});

describe("pagination", () => {
  it("clicking a page shows its rows and range; the page size select changes the size and hides the pager when everything fits", () => {
    const t = make();
    pageBtn(t, 3).click();
    expect([ids(t), t.textContent.includes("Showing 21–25 of 25")]).toEqual([[21, 22, 23, 24, 25], true]);
    const size = [...t.querySelectorAll("select")].at(-1);
    size.value = "25";
    size.dispatchEvent(new Event("change", { bubbles: true }));
    expect([rows(t).length, t.getState().page, t.getState().pageSize, t.querySelector("nav").hidden]).toEqual([25, 1, 25, true]);
  });
  it("a stale page (data shrank) quietly moves to the last page; update() swaps rows", () => {
    const t = make();
    pageBtn(t, 3).click();
    t.update({ rows: people(12) });
    expect([t.getState().page, ids(t)]).toEqual([2, [11, 12]]);
    t.update({ rows: [] });
    expect(t.textContent).toContain("No data to display.");
  });
});

describe("search", () => {
  it("filters rows, resets to page 1, shows a no-results row with a working 'Clear search' button", () => {
    const t = make();
    pageBtn(t, 2).click();
    search(t, "person 07");
    expect([ids(t), t.getState().page, t.getState().query]).toEqual([[7], 1, "person 07"]);
    search(t, "zzz");
    expect(t.querySelector("tbody").textContent).toContain("No results match your search.");
    t.querySelector("[data-part=clear-search]").click();
    expect([rows(t).length, t.querySelector("input[type=search]").value, t.getState().query]).toEqual([10, "", ""]);
  });
  it("is debounced by default (searchDebounce) so typing does not re-filter on every keystroke", () => {
    vi.useFakeTimers();
    const t = mount(DataTable({ label: "x", columns: columns(), rows: people(), searchDebounce: 200 }));
    search(t, "person 03");
    expect(rows(t)).toHaveLength(10);
    vi.advanceTimersByTime(250);
    expect(ids(t)).toEqual([3]);
    vi.useRealTimers();
  });
  it("matches RAW values: a column's rendered output is not what is searched unless searchValue says so", () => {
    const cols = [{ key: "price", header: "Price", cell: (v) => `$${v.toLocaleString("en-US")}.00` }];
    const t = mount(DataTable({ label: "x", columns: cols, rows: [{ id: 1, price: 1234 }, { id: 2, price: 99 }], searchDebounce: 0 }));
    search(t, "1,234");
    expect(rows(t)).toHaveLength(0);
    search(t, "1234");
    expect(rows(t)).toHaveLength(1);
  });
});

describe("selection", () => {
  it("row checkboxes are named; the header checkbox selects the page, is indeterminate for partial selections, and selection SURVIVES paging", () => {
    const onSelectionChange = vi.fn();
    const t = make({ selectable: "multiple", getRowLabel: (r) => r.name, onSelectionChange });
    expect(rows(t)[0].querySelector("input").getAttribute("aria-label")).toBe("Select Person 01");
    const all = () => t.querySelector("[data-part=select-all]");
    rows(t)[0].querySelector("input").click();
    expect([all().indeterminate, all().checked, onSelectionChange.mock.calls.at(-1)[0]]).toEqual([true, false, [1]]);
    all().click();
    expect([all().checked, t.getSelectedIds()]).toEqual([true, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]);
    pageBtn(t, 2).click();
    expect([t.getSelectedIds().length, all().checked, all().indeterminate]).toEqual([10, false, false]);
    pageBtn(t, 1).click();
    expect(rows(t).every((r) => r.querySelector("input").checked && r.getAttribute("aria-selected") === "true")).toBe(true);
  });
  it("'Select all N matching rows' appears when a whole page is selected and more match; then everything is selected, and Clear selection resets", () => {
    const t = make({ selectable: "multiple" });
    t.querySelector("[data-part=select-all]").click();
    const bar = t.querySelector("[data-part=selection-bar]");
    expect(bar.textContent).toContain("10 selected");
    const selectAll = [...bar.querySelectorAll("button")].find((b) => b.textContent.startsWith("Select all 25"));
    selectAll.click();
    expect([t.getSelectedIds().length, t.textContent.includes("All 25 matching rows are selected.")]).toEqual([25, true]);
    [...t.querySelectorAll("button")].find((b) => b.textContent === "Clear selection").click();
    expect([t.getSelectedIds(), t.querySelector("[data-part=selection-bar]").hidden]).toEqual([[], true]);
  });
  it("selection can be filtered by search without losing selected rows that are not visible", () => {
    const t = make({ selectable: "multiple" });
    rows(t)[1].querySelector("input").click();
    search(t, "person 19"); // (a query like "person 20" would also match the AGE column)
    expect(ids(t)).toEqual([19]);
    rows(t)[0].querySelector("input").click();
    expect(t.getSelectedIds().sort((a, b) => a - b)).toEqual([2, 19]);
  });
  it("single selection uses radios and replaces the selection; controlled selectedIds only reports", () => {
    const t = make({ selectable: "single" });
    expect(rows(t)[0].querySelector("input").type).toBe("radio");
    rows(t)[0].querySelector("input").click();
    rows(t)[2].querySelector("input").click();
    expect(t.getSelectedIds()).toEqual([3]);
    const onSelectionChange = vi.fn();
    const c = make({ selectable: "multiple", selectedIds: [], onSelectionChange });
    rows(c)[0].querySelector("input").click();
    expect([onSelectionChange.mock.calls[0][0], c.getSelectedIds()]).toEqual([[1], []]);
    c.setSelectedIds([4]);
    expect(rows(c)[3].querySelector("input").checked).toBe(true);
  });
});

describe("server mode, states and columns", () => {
  it("server mode shows exactly the rows it is given, paginates by `total`, never sorts or filters locally, and only REPORTS requested state", () => {
    const onStateChange = vi.fn();
    const t = make({ mode: "server", rows: people(10).reverse(), total: 95, onStateChange });
    expect([ids(t)[0], t.textContent.includes("Showing 1–10 of 95"), t.querySelectorAll("nav button[aria-label^='Page']").length]).toEqual([10, true, 6]);
    sortBtn(t, "name").click();
    expect(ids(t)[0]).toBe(10); // rows untouched: the server owns the order
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ sort: { key: "name", direction: "asc" }, page: 1 }), { changed: "sort" });
    search(t, "anything");
    expect([rows(t).length, onStateChange.mock.calls.at(-1)[0].query]).toEqual([10, "anything"]);
    pageBtn(t, 4).click();
    expect(onStateChange.mock.calls.at(-1)[0].page).toBe(4);
  });
  it("loading sets aria-busy and shows an indicator but keeps the old rows; error shows an alert with a working Retry", () => {
    const onRetry = vi.fn();
    const t = make();
    t.update({ loading: true });
    expect([t.scroll.getAttribute("aria-busy"), rows(t).length, t.textContent.includes("Loading…")]).toEqual(["true", 10, true]);
    t.update({ loading: false, error: "Could not load data.", onRetry });
    const alert = t.querySelector("[role=alert]");
    expect([alert.hidden, alert.textContent.includes("Could not load data.")]).toEqual([false, true]);
    [...alert.querySelectorAll("button")].find((b) => b.textContent === "Retry").click();
    expect(onRetry).toHaveBeenCalledOnce();
  });
  it("custom cell renderers may return nodes; empty values render blank; dates render as dates", () => {
    const cols = [{ key: "name", header: "Name", cell: (v) => Object.assign(document.createElement("strong"), { textContent: v }) }, { key: "note", header: "Note" }, { key: "joined", header: "Joined" }];
    const t = mount(DataTable({ label: "x", columns: cols, rows: [{ id: 1, name: "Ada", note: null, joined: new Date(2020, 5, 15) }] }));
    expect([rows(t)[0].cells[0].querySelector("strong").textContent, rows(t)[0].cells[1].textContent, rows(t)[0].cells[2].textContent.length > 0]).toEqual(["Ada", "", true]);
  });
  it("the Columns menu hides and shows columns (but never the last one); search still covers hidden columns", () => {
    const t = make();
    t.querySelector("button[aria-haspopup=dialog]").click();
    const boxes = [...document.querySelectorAll("[role=dialog] input[type=checkbox]")];
    expect(boxes).toHaveLength(4);
    boxes.find((b) => b.name === "age").click();
    expect([[...t.querySelectorAll("thead th")].length, rows(t)[0].cells.length]).toEqual([3, 3]);
    boxes.find((b) => b.name === "age").click();
    expect(t.querySelectorAll("thead th")).toHaveLength(4);
    for (const key of ["name", "city", "age"]) boxes.find((b) => b.name === key).click();
    boxes.find((b) => b.name === "joined").click();
    expect(t.querySelectorAll("thead th")).toHaveLength(1); // the last visible column cannot be hidden
  });
  it("announces results, page and sort through a polite live region (not on first render)", () => {
    const t = make();
    const live = t.querySelector("[role=status][aria-live=polite].ui\\:sr-only");
    expect(live.textContent).toBe("");
    sortBtn(t, "name").click();
    expect(live.textContent).toBe("25 results. Page 1 of 3. Sorted by Name, ascending.");
    search(t, "person 07");
    expect(live.textContent).toBe("1 result. Page 1 of 1. Sorted by Name, ascending.");
  });
  it("setState applies without callbacks; unknown keys throw; destroy detaches everything", () => {
    const onStateChange = vi.fn();
    const t = make({ onStateChange });
    t.setState({ page: 2, query: "person" });
    expect([t.getState().page, t.querySelector("input[type=search]").value, onStateChange.mock.calls.length]).toEqual([2, "person", 0]);
    expect(() => t.setState({ nope: 1 })).toThrow(/unknown table state/);
    t.destroy();
    expect(t.isConnected).toBe(false);
  });
});

describe("states without rows", () => {
  const columns = [{ key: "name", header: "Name" }];
  it("shows only the error, not an empty message under it", () => {
    const t = mount(DataTable({ label: "Failed", columns, rows: [], error: "Could not load." }));
    expect(t.textContent).toContain("Could not load.");
    expect(t.textContent).not.toContain("No data to display.");
    t.destroy();
  });
  it("hides the footer (no 'No results', no page size) while the first rows load", () => {
    const t = mount(DataTable({ label: "Loading", columns, rows: [], loading: true }));
    expect(t.querySelectorAll("tr[data-skeleton]").length).toBeGreaterThan(0);
    expect([...t.querySelectorAll("*")].some((el) => el.hidden === false && el.textContent === "No results" && el.closest("[hidden]") === null)).toBe(false);
    t.destroy();
  });
});
