import { DataTable } from "./data-table.js";
import { assertProp } from "../../core/events.js";

/**
 * A DataTable over hierarchical rows: rows open and close, sorting applies between siblings and search keeps each match's ancestors.
 * Takes every DataTable option except `groupBy`, `reorderable` and server mode.
 * @param {Parameters<typeof DataTable>[0] & { getSubRows?: (row: any) => any[] }} options
 */
export function TreeTable(options) {
  const getSubRows = options.getSubRows ?? ((row) => row.children);
  assertProp(options.mode !== "server", "TreeTable works on client-side rows");
  const table = DataTable({ ...options, getSubRows, groupBy: undefined, reorderable: false });
  table.setAttribute("data-vui-tree", "");
  return table;
}
