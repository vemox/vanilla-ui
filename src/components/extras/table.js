import { append, h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Plain semantic table for read-only data. For sorting, search and selection use DataTable.
 * @param {{ caption: string, columns: {key: string, header: string, align?: "start"|"center"|"end", cell?: (value: any, row: object) => any}[], rows: object[], rowHeader?: string, hideCaption?: boolean, striped?: boolean, emptyMessage?: string }} options
 */
export function Table({ caption, columns = [], rows = [], rowHeader = columns?.[0]?.key, hideCaption = false, striped = false, emptyMessage = msg("No data.") } = {}) {
  columns ??= [];
  rows ??= [];
  assertProp(caption, "Table needs a `caption`");
  assertProp(columns.length, "Table needs `columns`");
  const body = h("tbody");
  const root = h("div", { class: "vui-table", role: "region", tabindex: "0", "aria-label": `${caption} (scrollable)`, "data-striped": String(striped) },
    h("table", {}, h("caption", { class: hideCaption ? "ui:sr-only" : "vui-table__caption" }, caption),
      h("thead", {}, h("tr", {}, ...columns.map((c) => h("th", { scope: "col", "data-align": c.align ?? "start" }, c.header)))), body));
  function setRows(next) {
    body.replaceChildren(...(next.length ? next.map((row) => h("tr", {}, ...columns.map((c) => {
      const cell = h(c.key === rowHeader ? "th" : "td", { scope: c.key === rowHeader ? "row" : null, "data-align": c.align ?? "start" });
      return append(cell, c.cell ? c.cell(row[c.key], row) : row[c.key] ?? "—");
    }))) : [h("tr", {}, h("td", { colspan: String(columns.length), class: "vui-table__empty" }, emptyMessage))]));
  }
  setRows(rows);
  return defineComponent(root, "table", new Disposer(), { setRows });
}
