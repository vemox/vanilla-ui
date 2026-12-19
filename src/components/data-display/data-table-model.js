/**
 * DataTable model: pure functions, no DOM. Everything the table does to its rows (filter, search, sort, paginate) lives here so it can
 * be tested exhaustively and reused by server-mode adapters.
 *
 * Column definition (the fields the model reads):
 *   key           unique string id of the column
 *   accessor      (row) => value; default: row[key]
 *   sortValue     (row) => comparable value used for sorting (default: the accessor value)
 *   searchValue   (row) => string used by the global search (default: the RAW accessor value as text, never the rendered cell)
 *   searchable    false to exclude the column from global search
 *   filter        { type: "select" | "text", options?: [{ value, label }] } or a custom (row, filterValue) => boolean via `filterFn`
 *
 * @typedef {{ key: string, accessor?: (row: any) => any, sortValue?: (row: any) => any, searchValue?: (row: any) => string,
 *   searchable?: boolean, sortable?: boolean, filter?: { type: "select" | "text" }, filterFn?: (row: any, value: any) => boolean }} ModelColumn
 */

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Value of a cell for a column. */
export const getValue = (row, column) => (column.accessor ? column.accessor(row) : row?.[column.key]);

/** null, undefined, "" and NaN count as empty: they always sort LAST, in both directions. */
export const isEmpty = (v) => v == null || v === "" || (typeof v === "number" && Number.isNaN(v));

/**
 * Compare two non-empty values: numbers numerically, dates by time, booleans false < true, numeric-looking strings naturally
 * ("item2" < "item10"), everything else locale-aware and accent/case-insensitive at the first level.
 */
export function compareValues(a, b) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return collator.compare(String(a), String(b));
}

/**
 * Stable sort. Returns a NEW array; ties keep their original order; empty values go last whatever the direction.
 * `sort` is one `{ key, direction }`, a list of them (first = highest priority) or null.
 * @param {any[]} rows @param {ModelColumn[]} columns @param {Sort} sort
 */
export function sortRows(rows, columns, sort) {
  const rules = sortList(sort)
    .map(({ key, direction }) => {
      const column = columns.find((c) => c.key === key);
      return column && { sign: direction === "desc" ? -1 : 1, read: (row) => (column.sortValue ? column.sortValue(row) : getValue(row, column)) };
    })
    .filter(Boolean);
  if (!rules.length) return rows.slice();
  return rows
    .map((row, index) => ({ row, index, values: rules.map((rule) => rule.read(row)) }))
    .sort((x, y) => {
      for (let i = 0; i < rules.length; i += 1) {
        const [a, b] = [x.values[i], y.values[i]];
        const [ea, eb] = [isEmpty(a), isEmpty(b)];
        if (ea && eb) continue;
        if (ea || eb) return ea ? 1 : -1;
        const result = rules[i].sign * compareValues(a, b);
        if (result) return result;
      }
      return x.index - y.index;
    })
    .map((entry) => entry.row);
}

/** @typedef {{ key: string, direction: "asc" | "desc" }} SortRule @typedef {SortRule | SortRule[] | null} Sort */

/** Any sort value as a list in priority order. @param {Sort} sort */
export const sortList = (sort) => (Array.isArray(sort) ? sort : sort ? [sort] : []);

/** Lower-case, strip diacritics, collapse whitespace: "Zoë  Müller" -> "zoe muller". */
export function normalizeText(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The text a column contributes to the global search for a row. */
function searchText(row, column) {
  if (column.searchValue) return String(column.searchValue(row) ?? "");
  const value = getValue(row, column);
  if (isEmpty(value)) return "";
  // Local calendar date: toISOString() is UTC and shifts local midnight to the previous day east of Greenwich.
  if (value instanceof Date) return [value.getFullYear(), value.getMonth() + 1, value.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  return String(value);
}

/**
 * Global search: every whitespace-separated word of the query must appear (accent- and case-insensitive) in at least one searchable column.
 * A blank query returns all rows.
 */
export function searchRows(rows, columns, query) {
  const words = normalizeText(query).split(" ").filter(Boolean);
  if (!words.length) return rows.slice();
  const searchable = columns.filter((c) => c.searchable !== false);
  return rows.filter((row) => {
    const haystack = normalizeText(searchable.map((c) => searchText(row, c)).join(" \n "));
    return words.every((w) => haystack.includes(w));
  });
}

/** Operators by kind of column, in the order a picker should list them. */
export const OPERATORS = {
  text: ["contains", "notContains", "equals", "notEquals", "startsWith", "endsWith", "empty", "notEmpty"],
  number: ["equals", "notEquals", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty"],
  date: ["equals", "gt", "lt", "between", "empty", "notEmpty"],
};
const UNARY = new Set(["empty", "notEmpty"]);

/** A Date as its LOCAL calendar day; anything else as text. */
const isoDay = (value) => (value instanceof Date ? [value.getFullYear(), value.getMonth() + 1, value.getDate()].map((n) => String(n).padStart(2, "0")).join("-") : String(value));

/** Does a filter value restrict anything? Incomplete operator filters ("greater than …nothing") do not. */
export function isActiveFilter(filter) {
  if (Array.isArray(filter)) return filter.length > 0;
  if (filter && typeof filter === "object" && "op" in filter) {
    if (UNARY.has(filter.op)) return true;
    return !isEmpty(filter.value) || (filter.op === "between" && !isEmpty(filter.to));
  }
  return !isEmpty(filter);
}

/**
 * Test one cell against `{ op, value, to }`.
 * @param {unknown} cell @param {{ op: string, value?: any, to?: any }} filter @param {"text"|"number"|"date"} [kind]
 */
export function matchOperator(cell, filter, kind = "text") {
  const { op, value, to } = filter;
  if (op === "empty") return isEmpty(cell);
  if (op === "notEmpty") return !isEmpty(cell);
  if (isEmpty(cell)) return op === "notEquals" || op === "notContains";
  if (kind === "text") {
    const [a, b] = [normalizeText(cell), normalizeText(value)];
    if (op === "contains") return a.includes(b);
    if (op === "notContains") return !a.includes(b);
    if (op === "startsWith") return a.startsWith(b);
    if (op === "endsWith") return a.endsWith(b);
    if (op === "equals") return a === b;
    if (op === "notEquals") return a !== b;
  }
  const read = kind === "number" ? (v) => (isEmpty(v) ? NaN : Number(v)) : isoDay;
  const [a, b, c] = [read(cell), isEmpty(value) ? null : read(value), isEmpty(to) ? null : read(to)];
  if (op === "equals") return a === b;
  if (op === "notEquals") return a !== b;
  if (op === "gt") return a > b;
  if (op === "gte") return a >= b;
  if (op === "lt") return a < b;
  if (op === "lte") return a <= b;
  if (op === "between") return (b === null || a >= b) && (c === null || a <= c);
  return true;
}

/**
 * Per-column filters. `filters` is `{ [columnKey]: value }`; empty values are ignored.
 * select: equals (an array means "any of"); text: case/accent-insensitive contains; `filterFn(row, value)` overrides both.
 */
export function filterRows(rows, columns, filters = {}) {
  const active = Object.entries(filters).filter(([, v]) => isActiveFilter(v));
  if (!active.length) return rows.slice();
  return rows.filter((row) => active.every(([key, value]) => {
    const column = columns.find((c) => c.key === key);
    if (!column) return true;
    if (column.filterFn) return column.filterFn(row, value);
    const cell = getValue(row, column);
    if (value && typeof value === "object" && "op" in value) return matchOperator(cell, value, column.filter?.type === "number" || column.filter?.type === "date" ? column.filter.type : "text");
    if (column.filter?.type === "text") return normalizeText(cell).includes(normalizeText(value));
    const wanted = Array.isArray(value) ? value : [value];
    return wanted.some((w) => String(cell) === String(w));
  }));
}

/**
 * Page arithmetic. The page is clamped into [1, pageCount], so shrinking the data never leaves you on a page that no longer exists.
 * @returns {{ page: number, pageCount: number, pageSize: number, start: number, end: number, total: number }} start/end are 0-based slice bounds
 */
export function paginate(total, page, pageSize) {
  const size = Math.max(1, Math.trunc(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
  const start = (current - 1) * size;
  return { page: current, pageCount, pageSize: size, start, end: Math.min(start + size, total), total };
}

/**
 * The whole client-side pipeline: filter -> search -> sort -> paginate.
 * @param {any[]} rows @param {ModelColumn[]} columns
 * @param {{ sort?: Sort, query?: string, filters?: object, page?: number, pageSize?: number, predicate?: (row: any) => boolean }} state
 * @returns {{ rows: any[], matching: any[], pagination: ReturnType<typeof paginate> }} `rows` is the current page, `matching` every row that passed filter+search (sorted)
 */
export function getVisibleRows(rows, columns, { sort = null, query = "", filters = {}, page = 1, pageSize = 10, predicate } = {}) {
  const base = predicate ? rows.filter(predicate) : rows;
  const matching = sortRows(searchRows(filterRows(base, columns, filters), columns, query), columns, sort);
  const pagination = paginate(matching.length, page, pageSize);
  return { rows: matching.slice(pagination.start, pagination.end), matching, pagination };
}

/**
 * Next sort state when a header is activated: none -> asc -> desc -> none (a different column starts at asc).
 * With `additive` the column joins (or changes, or leaves) the existing priority list instead of replacing it.
 * @param {Sort} current @param {string} key @param {boolean} [additive]
 */
export function nextSort(current, key, additive = false) {
  const list = sortList(current);
  const found = list.find((rule) => rule.key === key);
  if (!additive) {
    if (!found || list.length > 1) return { key, direction: "asc" };
    return found.direction === "asc" ? { key, direction: "desc" } : null;
  }
  let next;
  if (!found) next = [...list, { key, direction: "asc" }];
  else if (found.direction === "asc") next = list.map((rule) => (rule === found ? { key, direction: "desc" } : rule));
  else next = list.filter((rule) => rule !== found);
  return next.length > 1 ? next : next[0] ?? null;
}

/** aria-sort value for a column header. Only the highest-priority column carries it, as ARIA asks. */
export const ariaSort = (sort, key) => {
  const [first] = sortList(sort);
  return first?.key === key ? (first.direction === "asc" ? "ascending" : "descending") : "none";
};

/* ------------------------------------------------------------ order, groups, trees */

/** Arrange rows by a list of ids. Rows the list does not know keep their relative order at the end. */
export function applyOrder(rows, order, getId) {
  if (!order?.length) return rows.slice();
  const position = new Map(order.map((id, i) => [id, i]));
  return rows
    .map((row, index) => ({ row, index, at: position.get(getId(row, index)) ?? order.length + index }))
    .sort((a, b) => a.at - b.at)
    .map((entry) => entry.row);
}

/** Split rows into groups by a column's value. Group order follows the value; rows keep their order inside a group. */
export function groupRows(rows, column) {
  const groups = new Map();
  for (const row of rows) {
    const value = getValue(row, column);
    const key = isEmpty(value) ? "" : isoDay(value);
    if (!groups.has(key)) groups.set(key, { key, value, rows: [] });
    groups.get(key).rows.push(row);
  }
  return [...groups.values()].sort((a, b) => (a.key === "" ? 1 : b.key === "" ? -1 : compareValues(a.value, b.value)));
}

/**
 * Flatten a hierarchy into visible lines. Sorting applies between siblings; filtering and search keep the ancestors of every
 * match (and open them), so a result is never shown without its place in the tree.
 * @returns {{ row: any, depth: number, hasChildren: boolean, open: boolean, parent: any }[]}
 */
export function flattenTree(rows, columns, { getSubRows, getId, expanded = new Set(), sort = null, query = "", filters = {}, predicate }) {
  const narrowing = Boolean(query.trim()) || Object.values(filters).some(isActiveFilter) || Boolean(predicate);
  const matches = (row) => searchRows(filterRows(predicate ? [row].filter(predicate) : [row], columns, filters), columns, query).length > 0;
  function walk(list, depth, parent) {
    const out = [];
    for (const row of sortRows(list, columns, sort)) {
      const children = getSubRows(row) ?? [];
      const below = narrowing || expanded.has(getId(row)) ? walk(children, depth + 1, row) : [];
      if (narrowing && !below.length && !matches(row)) continue;
      const open = narrowing ? below.length > 0 : expanded.has(getId(row));
      out.push({ row, depth, hasChildren: children.length > 0, open, parent }, ...(open ? below : []));
    }
    return out;
  }
  return walk(rows, 0, null);
}

/* ------------------------------------------------------------ export */

/**
 * CSV or TSV text. Values a spreadsheet would run as a formula are prefixed with an apostrophe.
 * @param {any[]} rows @param {(ModelColumn & { header?: string, exportValue?: (row: any) => unknown })[]} columns
 * @param {{ delimiter?: "," | ";" | "\t", header?: boolean }} [options]
 */
export function toDelimited(rows, columns, { delimiter = ",", header = true } = {}) {
  const cell = (value) => {
    let text = isEmpty(value) ? "" : value instanceof Date ? isoDay(value) : String(value);
    if (typeof value !== "number" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    if (delimiter === "\t") return text.replace(/[\t\r\n]+/g, " ");
    return text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = rows.map((row) => columns.map((c) => cell(c.exportValue ? c.exportValue(row) : c.searchValue ? c.searchValue(row) : getValue(row, c))).join(delimiter));
  if (header) lines.unshift(columns.map((c) => cell(c.header ?? c.key)).join(delimiter));
  return lines.join("\r\n");
}

/**
 * Selection helpers (selection is a Set of row ids and survives paging, sorting and searching).
 * `togglePage` selects every id of the page unless all are already selected, in which case it deselects them.
 */
export function toggleId(selected, id) {
  const next = new Set(selected);
  next.has(id) ? next.delete(id) : next.add(id);
  return next;
}
export function togglePage(selected, pageIds) {
  const all = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const next = new Set(selected);
  for (const id of pageIds) all ? next.delete(id) : next.add(id);
  return next;
}
/** "none" | "some" | "all" for a set of ids against the selection. */
export function selectionState(selected, ids) {
  const count = ids.filter((id) => selected.has(id)).length;
  return count === 0 ? "none" : count === ids.length ? "all" : "some";
}

/**
 * Page buttons for a pager, with a CONSTANT number of slots (2 * siblings + 5) so the pager never changes width while you page through:
 *   near the start  [1, 2, 3, 4, 5, "…", 20]
 *   in the middle   [1, "…", 9, 10, 11, "…", 20]
 *   near the end    [1, "…", 16, 17, 18, 19, 20]
 * An ellipsis never stands for fewer than two pages. With few pages every page is listed.
 * @param {number} page current page @param {number} pageCount @param {number} [siblings=1] pages shown on each side of the current one
 */
export function getPageItems(page, pageCount, siblings = 1) {
  const total = Math.max(1, Math.trunc(pageCount) || 1);
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), total);
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const block = siblings * 2 + 3; // contiguous pages shown at either edge
  if (total <= siblings * 2 + 5) return range(1, total);
  if (current <= siblings + 3) return [...range(1, block), "…", total];
  if (current >= total - siblings - 2) return [1, "…", ...range(total - block + 1, total)];
  return [1, "…", ...range(current - siblings, current + siblings), "…", total];
}

export const AGGREGATES = ["sum", "avg", "min", "max", "count"];
/**
 * One summary value of a column over rows: "sum" | "avg" | "min" | "max" | "count". Empty cells are skipped (count counts the others);
 * sum/avg/min/max use the cells that are numbers (or numeric strings), min/max also compare dates. null when nothing is left.
 */
export function aggregate(rows, column, kind) {
  const values = rows.map((row) => getValue(row, column)).filter((v) => !isEmpty(v));
  if (kind === "count") return values.length;
  if (kind === "min" || kind === "max") {
    const dates = values.filter((v) => v instanceof Date);
    if (dates.length === values.length && dates.length) return new Date((kind === "min" ? Math.min : Math.max)(...dates.map((d) => d.getTime())));
  }
  const numbers = values.map((v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN)).filter((n) => Number.isFinite(n));
  if (!numbers.length) return null;
  if (kind === "sum") return numbers.reduce((a, b) => a + b, 0);
  if (kind === "avg") return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  if (kind === "min") return Math.min(...numbers);
  if (kind === "max") return Math.max(...numbers);
  return null;
}

/**
 * Split columns that may contain one level of groups `{ header, columns }` into leaf columns and a map from leaf key to its group.
 * @returns {{ leaves: any[], groupOf: Map<string, { id: string, header: string }> }}
 */
export function flattenColumns(columns = []) {
  const groupOf = new Map();
  const leaves = [];
  columns.forEach((column, i) => {
    if (Array.isArray(column?.columns)) {
      const group = { id: column.id ?? `group-${i}`, header: column.header ?? "" };
      for (const leaf of column.columns) { groupOf.set(leaf.key, group); leaves.push(leaf); }
    } else leaves.push(column);
  });
  return { leaves, groupOf };
}

/**
 * The first cell of clipboard text from a spreadsheet: tab-separated, rows ending in CRLF or LF, a cell with a tab, a line break or a
 * quote wrapped in double quotes with inner quotes doubled (Excel, Google Sheets, LibreOffice, Numbers).
 */
export function firstPastedCell(text) {
  const source = String(text ?? "");
  if (source.startsWith('"')) {
    let out = "";
    for (let i = 1; i < source.length; i += 1) {
      if (source[i] === '"') {
        if (source[i + 1] === '"') { out += '"'; i += 1; continue; }
        return out; // the closing quote
      }
      out += source[i];
    }
    return source; // no closing quote: not quoted after all
  }
  return source.split(/\t|\r?\n|\r/)[0];
}

/**
 * A number typed or pasted the way people write them: "1,234.5", "1.234,5", "1 234,5", "-12", "12.5 %" (the % is dropped).
 * With both separators the later one is the decimal point; a lone separator followed by exactly three digits in groups is grouping
 * ("1,234" and "1.234.567"), anything else is the decimal point. Returns NaN when it is not a number.
 */
export function parseNumberText(text) {
  let s = String(text ?? "").replace(/[\s\u00a0\u202f%]/g, "").replace(/^\+/, "");
  if (!s) return NaN;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    s = s.split(decimal === "," ? "." : ",").join("").replace(decimal, ".");
  } else {
    const sep = comma >= 0 ? "," : dot >= 0 ? "." : "";
    if (sep) {
      const grouped = new RegExp(`^-?\\d{1,3}(\\${sep}\\d{3})+$`).test(s) && (sep === "," || s.split(sep).length > 2);
      s = grouped ? s.split(sep).join("") : s.replace(sep, ".");
    }
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
