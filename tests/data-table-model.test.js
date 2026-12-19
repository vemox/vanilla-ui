import { describe, expect, it } from "vitest";
import * as m from "../src/components/data-display/data-table-model.js";

const cols = [{ key: "name" }, { key: "age" }, { key: "joined" }, { key: "active" }, { key: "city", filter: { type: "select" } }, { key: "notes", filter: { type: "text" } }];
const people = [
  { id: 1, name: "Zoë Müller", age: 31, joined: new Date("2020-05-01"), active: true, city: "Berlin", notes: "Loves Café culture" },
  { id: 2, name: "adam smith", age: 25, joined: new Date("2019-01-15"), active: false, city: "London", notes: "" },
  { id: 3, name: "Élodie Durand", age: null, joined: new Date("2021-09-30"), active: true, city: "Paris", notes: "VIP" },
  { id: 4, name: "Bob Item10", age: 25, joined: null, active: false, city: "Berlin", notes: "x" },
  { id: 5, name: "Bob Item2", age: 40, joined: new Date("2018-03-03"), active: true, city: "London", notes: "" },
];
const ids = (rows) => rows.map((r) => r.id);

describe("compareValues", () => {
  it("compares numbers numerically (not as strings), dates by time, booleans false < true", () => {
    expect(m.compareValues(9, 10)).toBeLessThan(0);
    expect(m.compareValues(new Date("2020-01-01"), new Date("2019-01-01"))).toBeGreaterThan(0);
    expect(m.compareValues(false, true)).toBeLessThan(0);
  });
  it("orders strings naturally and ignoring case/accents at the first level", () => {
    expect(m.compareValues("item2", "item10")).toBeLessThan(0);
    expect(m.compareValues("apple", "Banana")).toBeLessThan(0);
    expect(m.compareValues("a", "B")).toBeLessThan(0);
    expect(m.compareValues("résumé", "resume")).toBeGreaterThanOrEqual(0);
  });
});

describe("sortRows", () => {
  it("sorts ascending and descending without mutating the input; natural order for 'Item2' vs 'Item10'", () => {
    const copy = [...people];
    expect(ids(m.sortRows(people, cols, { key: "name", direction: "asc" }))).toEqual([2, 5, 4, 3, 1]); // adam, Bob Item2, Bob Item10, Élodie, Zoë
    expect(people).toEqual(copy);
  });
  it("is stable: equal keys keep their original relative order in both directions", () => {
    expect(ids(m.sortRows(people, cols, { key: "city", direction: "asc" }))).toEqual([1, 4, 2, 5, 3]);
    expect(ids(m.sortRows(people, cols, { key: "city", direction: "desc" }))).toEqual([3, 2, 5, 1, 4]);
  });
  it("puts empty values (null, undefined, '', NaN) LAST regardless of direction", () => {
    const asc = ids(m.sortRows(people, cols, { key: "age", direction: "asc" }));
    const desc = ids(m.sortRows(people, cols, { key: "age", direction: "desc" }));
    expect([asc.at(-1), desc.at(-1)]).toEqual([3, 3]);
    expect(asc).toEqual([2, 4, 1, 5, 3]);
    expect(desc).toEqual([5, 1, 2, 4, 3]);
    const mixed = [{ v: "" }, { v: 2 }, { v: NaN }, { v: 1 }, { v: undefined }];
    expect(m.sortRows(mixed, [{ key: "v" }], { key: "v", direction: "desc" }).map((r) => r.v).slice(0, 2)).toEqual([2, 1]);
  });
  it("sorts dates and booleans; sortValue and accessor override the raw value; unknown column or null sort keeps the order", () => {
    expect(ids(m.sortRows(people, cols, { key: "joined", direction: "asc" }))).toEqual([5, 2, 1, 3, 4]);
    expect(ids(m.sortRows(people, cols, { key: "active", direction: "desc" }))).toEqual([1, 3, 5, 2, 4]);
    const byLength = [{ key: "name", sortValue: (r) => r.name.length }];
    expect(ids(m.sortRows(people, byLength, { key: "name", direction: "asc" }))[0]).toBe(5); // "Bob Item2" is the shortest name
    const accessor = [{ key: "full", accessor: (r) => r.name.toUpperCase() }];
    expect(ids(m.sortRows(people, accessor, { key: "full", direction: "asc" }))[0]).toBe(2);
    expect(ids(m.sortRows(people, cols, { key: "nope", direction: "asc" }))).toEqual([1, 2, 3, 4, 5]);
    expect(ids(m.sortRows(people, cols, null))).toEqual([1, 2, 3, 4, 5]);
  });
  it("natural ordering puts 'Bob Item2' before 'Bob Item10'", () => {
    const sorted = ids(m.sortRows(people, cols, { key: "name", direction: "asc" }));
    expect(sorted.indexOf(5)).toBeLessThan(sorted.indexOf(4));
  });
  it("sorts 20,000 rows in well under a second", () => {
    const big = Array.from({ length: 20000 }, (_, i) => ({ id: i, v: (i * 7919) % 10007, s: `item${(i * 31) % 997}` }));
    const t0 = performance.now();
    m.sortRows(big, [{ key: "v" }, { key: "s" }], { key: "v", direction: "asc" });
    m.sortRows(big, [{ key: "v" }, { key: "s" }], { key: "s", direction: "desc" });
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});

describe("normalizeText / searchRows", () => {
  it("normalizes case, accents and whitespace", () => {
    expect(m.normalizeText("  Zoë   MÜLLER ")).toBe("zoe muller");
    expect(m.normalizeText(null)).toBe("");
    expect(m.normalizeText(42)).toBe("42");
  });
  it("matches every word (AND) in any searchable column, accent- and case-insensitively", () => {
    expect(ids(m.searchRows(people, cols, "zoe berlin"))).toEqual([1]);
    expect(ids(m.searchRows(people, cols, "ELODIE"))).toEqual([3]);
    expect(ids(m.searchRows(people, cols, "cafe"))).toEqual([1]); // "Café" in notes
    expect(ids(m.searchRows(people, cols, "bob item"))).toEqual([4, 5]);
    expect(m.searchRows(people, cols, "berlin london")).toEqual([]); // no single row has both cities
  });
  it("a blank query returns every row; no match returns none; numbers and dates are searchable as text", () => {
    expect(m.searchRows(people, cols, "   ")).toHaveLength(5);
    expect(m.searchRows(people, cols, "zzz")).toEqual([]);
    expect(ids(m.searchRows(people, cols, "40"))).toEqual([5]);
    expect(ids(m.searchRows(people, cols, "2019-01"))).toEqual([2]);
  });
  it("searches RAW values unless the column defines searchValue (what the user sees is not what is searched)", () => {
    const priced = [{ id: 1, price: 1234.5 }, { id: 2, price: 99 }];
    expect(m.searchRows(priced, [{ key: "price" }], "1,234")).toEqual([]); // the rendered "$1,234.50" is NOT searched
    expect(m.searchRows(priced, [{ key: "price" }], "1234")).toHaveLength(1);
    const formatted = [{ key: "price", searchValue: (r) => `$${r.price.toLocaleString("en-US")}.00` }];
    expect(m.searchRows(priced, formatted, "1,234")).toHaveLength(1);
  });
  it("skips columns with searchable: false", () => {
    expect(m.searchRows(people, [{ key: "name" }, { key: "city", searchable: false }], "berlin")).toEqual([]);
  });
});

describe("filterRows", () => {
  it("select filters match equality, arrays mean any-of, text filters are accent/case-insensitive contains, all filters AND together", () => {
    expect(ids(m.filterRows(people, cols, { city: "Berlin" }))).toEqual([1, 4]);
    expect(ids(m.filterRows(people, cols, { city: ["Berlin", "Paris"] }))).toEqual([1, 3, 4]);
    expect(ids(m.filterRows(people, cols, { notes: "CAFE" }))).toEqual([1]);
    expect(ids(m.filterRows(people, cols, { city: "Berlin", notes: "x" }))).toEqual([4]);
  });
  it("ignores empty values, empty arrays and unknown columns; filterFn overrides; coerces numbers/booleans by string", () => {
    expect(m.filterRows(people, cols, { city: "", notes: null, age: undefined })).toHaveLength(5);
    expect(m.filterRows(people, cols, { city: [] })).toHaveLength(5);
    expect(m.filterRows(people, cols, { nope: "x" })).toHaveLength(5);
    const custom = [{ key: "age", filterFn: (row, min) => row.age >= min }];
    expect(ids(m.filterRows(people, custom, { age: 30 }))).toEqual([1, 5]);
    expect(ids(m.filterRows(people, [{ key: "active" }], { active: "true" }))).toEqual([1, 3, 5]);
  });
});

describe("paginate", () => {
  it("computes page counts and slice bounds", () => {
    expect(m.paginate(95, 1, 10)).toEqual({ page: 1, pageCount: 10, pageSize: 10, start: 0, end: 10, total: 95 });
    expect(m.paginate(95, 10, 10)).toMatchObject({ start: 90, end: 95 });
    expect(m.paginate(100, 10, 10)).toMatchObject({ pageCount: 10, start: 90, end: 100 });
  });
  it("clamps the page into range (shrinking data never strands you), handles zero rows and nonsense input", () => {
    expect(m.paginate(15, 9, 10)).toMatchObject({ page: 2, start: 10, end: 15 });
    expect(m.paginate(15, 0, 10).page).toBe(1);
    expect(m.paginate(15, -3, 10).page).toBe(1);
    expect(m.paginate(0, 5, 10)).toEqual({ page: 1, pageCount: 1, pageSize: 10, start: 0, end: 0, total: 0 });
    expect(m.paginate(15, NaN, 0)).toMatchObject({ page: 1, pageSize: 1, pageCount: 15 });
    expect(m.paginate(15, "2", "10")).toMatchObject({ page: 2 });
  });
});

describe("getVisibleRows (pipeline)", () => {
  it("filters, searches, sorts and paginates; `matching` is the full sorted result set", () => {
    const out = m.getVisibleRows(people, cols, { filters: { city: ["Berlin", "London"] }, query: "o", sort: { key: "age", direction: "desc" }, pageSize: 2, page: 1 });
    expect(ids(out.matching)).toEqual([5, 1, 2, 4]);
    expect(ids(out.rows)).toEqual([5, 1]);
    expect(out.pagination).toMatchObject({ page: 1, pageCount: 2, total: 4 });
    expect(ids(m.getVisibleRows(people, cols, { filters: { city: ["Berlin", "London"] }, query: "o", sort: { key: "age", direction: "desc" }, pageSize: 2, page: 2 }).rows)).toEqual([2, 4]);
  });
  it("clamps a stale page after the result set shrinks, and defaults to page 1 / 10 rows", () => {
    expect(m.getVisibleRows(people, cols, { page: 99, pageSize: 2 }).pagination.page).toBe(3);
    expect(m.getVisibleRows(people, cols).rows).toHaveLength(5);
    expect(m.getVisibleRows([], cols).pagination).toMatchObject({ page: 1, pageCount: 1, total: 0 });
  });
});

describe("sort state helpers", () => {
  it("cycles none -> asc -> desc -> none and restarts at asc for another column", () => {
    let s = null;
    s = m.nextSort(s, "a");
    expect(s).toEqual({ key: "a", direction: "asc" });
    s = m.nextSort(s, "a");
    expect(s).toEqual({ key: "a", direction: "desc" });
    expect(m.nextSort(s, "a")).toBeNull();
    expect(m.nextSort({ key: "a", direction: "desc" }, "b")).toEqual({ key: "b", direction: "asc" });
  });
  it("ariaSort maps the state to aria-sort values", () => {
    expect([m.ariaSort({ key: "a", direction: "asc" }, "a"), m.ariaSort({ key: "a", direction: "desc" }, "a"), m.ariaSort({ key: "a", direction: "asc" }, "b"), m.ariaSort(null, "a")]).toEqual(["ascending", "descending", "none", "none"]);
  });
});

describe("selection helpers", () => {
  it("toggleId adds/removes without mutating the original set", () => {
    const base = new Set([1, 2]);
    expect([...m.toggleId(base, 3)]).toEqual([1, 2, 3]);
    expect([...m.toggleId(base, 1)]).toEqual([2]);
    expect([...base]).toEqual([1, 2]);
  });
  it("togglePage selects the whole page unless it is already fully selected (then deselects it); other pages' selection survives", () => {
    const some = new Set([1, 99]);
    expect([...m.togglePage(some, [1, 2, 3])].sort((a, b) => a - b)).toEqual([1, 2, 3, 99]);
    expect([...m.togglePage(new Set([1, 2, 3, 99]), [1, 2, 3])]).toEqual([99]);
    expect([...m.togglePage(new Set(), [])]).toEqual([]);
  });
  it("selectionState reports none / some / all", () => {
    expect([m.selectionState(new Set(), [1, 2]), m.selectionState(new Set([1]), [1, 2]), m.selectionState(new Set([1, 2, 3]), [1, 2]), m.selectionState(new Set([1]), [])]).toEqual(["none", "some", "all", "none"]);
  });
});

describe("getPageItems", () => {
  it("lists every page when there are few, and collapses long ranges with ellipses around the current page", () => {
    expect(m.getPageItems(1, 1)).toEqual([1]);
    expect(m.getPageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(m.getPageItems(1, 20)).toEqual([1, 2, 3, 4, 5, "…", 20]);
    expect(m.getPageItems(10, 20)).toEqual([1, "…", 9, 10, 11, "…", 20]);
    expect(m.getPageItems(20, 20)).toEqual([1, "…", 16, 17, 18, 19, 20]);
  });
  it("always returns the SAME number of slots for long ranges, so the pager does not change width while paging", () => {
    for (const siblings of [1, 2]) {
      const lengths = new Set(Array.from({ length: 50 }, (_, i) => m.getPageItems(i + 1, 50, siblings).length));
      expect([...lengths]).toEqual([siblings * 2 + 5]);
    }
  });
  it("never shows an ellipsis for a single hidden page and keeps a constant number of slots away from the edges", () => {
    expect(m.getPageItems(4, 10)).toEqual([1, 2, 3, 4, 5, "…", 10]);
    expect(m.getPageItems(5, 10)).toEqual([1, "…", 4, 5, 6, "…", 10]);
    expect(m.getPageItems(6, 10)).toEqual([1, "…", 5, 6, 7, "…", 10]);
    expect(m.getPageItems(7, 10)).toEqual([1, "…", 6, 7, 8, 9, 10]);
    expect(m.getPageItems(100, 100, 2)).toEqual([1, "…", 94, 95, 96, 97, 98, 99, 100]);
    expect(m.getPageItems(50, 100, 2)).toEqual([1, "…", 48, 49, 50, 51, 52, "…", 100]);
    for (let page = 1; page <= 60; page++) { // an ellipsis never hides just one page
      const items = m.getPageItems(page, 60);
      items.forEach((item, i) => { if (item === "…") expect(Math.abs((items[i + 1] ?? 0) - (items[i - 1] ?? 0))).toBeGreaterThanOrEqual(3); });
    }
  });
  it("clamps nonsense input", () => {
    expect(m.getPageItems(0, 0)).toEqual([1]);
    expect(m.getPageItems(99, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("date search uses the local calendar date", () => {
  it("finds a local-midnight date by its own day in any time zone", async () => {
    const { searchRows } = await import("../src/components/data-display/data-table-model.js");
    const rows = [{ joined: new Date(2020, 0, 7) }];
    expect(searchRows(rows, [{ key: "joined" }], "2020-01-07")).toHaveLength(1);
    expect(searchRows(rows, [{ key: "joined" }], "2020-01-06")).toHaveLength(0);
  });
});
