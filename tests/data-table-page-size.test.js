import { afterEach, describe, expect, it } from "vitest";
import { DataTable } from "../src/index.js";

afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
});

const rows = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `Person ${i + 1}` }));
const make = (o = {}) => document.body.appendChild(DataTable({ label: "People", columns: [{ key: "name", header: "Name" }], rows, ...o }));
const size = (t) => t.querySelector(".vui-datatable__size select");
const offered = (t) => [...size(t).options].map((o) => o.value);

describe("rows per page", () => {
  it("shows a page size that is missing from pageSizeOptions, in its place among them", () => {
    const t = make({ defaultPageSize: 20 });
    expect([size(t).value, offered(t)]).toEqual(["20", ["10", "20", "25", "50"]]);
  });
  it("also shows a size set later from code, and drops it again when another is chosen", () => {
    const t = make();
    t.setState({ pageSize: 100 });
    expect([size(t).value, offered(t)]).toEqual(["100", ["10", "25", "50", "100"]]);
    size(t).value = "25";
    size(t).dispatchEvent(new Event("change", { bubbles: true }));
    expect([size(t).value, offered(t)]).toEqual(["25", ["10", "25", "50"]]);
  });
});
