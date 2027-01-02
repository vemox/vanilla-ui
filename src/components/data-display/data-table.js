import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { animateChildren } from "../../animation/animate-children.js";
import { cx, h, uid, assignOptions, withDefaults } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createReconciler } from "../../core/reconcile.js";
import { debounce } from "../../core/utilities.js";
import { Button, IconButton } from "../actions/button.js";
import { Checkbox } from "../selection/boolean-control.js";
import { SearchInput } from "../inputs/text-field.js";
import { DropdownMenu, OverflowMenu } from "../overlays/menu.js";
import { Popover } from "../overlays/popover.js";
import { NativeSelect } from "../selection/select.js";
import { Pagination } from "../navigation/pagination.js";
import { Spinner } from "../feedback/spinner.js";
import * as model from "./data-table-model.js";
import { createViewState, localViewStorage } from "./table/view.js";
import { align, createHead } from "./table/head.js";
import { createRowReorder } from "./table/reorder.js";
import { createGridNavigation } from "./table/keyboard.js";
import { createTableMenus } from "./table/menus.js";
import { createFilterBar } from "./table/filters.js";
import { createCellRange } from "./table/range.js";

/**
 * Data table: single or multi-column sorting, search, operator filters, selection, pagination or virtual scrolling, grouping, tree rows,
 * detail rows, inline editing, row reordering (pointer, touch, keyboard), column resizing / reordering / pinning / hiding with saved
 * preferences, context menus, CSV export and copy, loading / empty / error states and screen-reader announcements.
 *
 * Two modes. "client" (default): give it all `rows`; it filters, searches, sorts and paginates them (see data-table-model.js).
 * "server": give it only the CURRENT PAGE as `rows` plus `total`; it never filters or sorts locally and reports the requested state through
 * `onStateChange({ sort, query, filters, page, pageSize })` so you can fetch; use `loading` while you do.
 *
 * Every piece of state follows the library's convention: `sort`/`query`/`filters`/`page`/`pageSize`/`selectedIds`/`expandedIds`/`rowOrder`
 * are controlled, `defaultSort`/... are uncontrolled.
 *
 * Columns can be grouped one level deep: `{ header: "Address", columns: [...] }` puts a spanning header over its columns (resize,
 * pin and hide still work per column). A column's `aggregate: "sum" | "avg" | "min" | "max" | "count"` adds a footer row with that
 * summary over every matching row, and the same summary on group rows when `groupBy` is set (empty cells are skipped).
 * `pinnedRows: { top, bottom }` (row ids) keeps rows above / below the others on every page: they are not sorted, filtered, paged,
 * selected, reordered or summarised. With cell navigation, Shift+arrows or a pointer drag select a range of cells; Ctrl/Cmd+C copies it
 * as tab-separated text, and paste writes into the focused editable cell only.
 *
 * @param {Object} options
 * @param {(TableColumn|{ header: string, id?: string, columns: TableColumn[] })[]} options.columns
 * @param {{ top?: (string|number)[], bottom?: (string|number)[] }} [options.pinnedRows]
 * @param {any[]} options.rows @param {(row: any, index: number) => string|number} [options.getRowId] default: row.id
 * @param {string} options.label accessible caption of the table
 * @param {"client"|"server"} [options.mode="client"] @param {number} [options.total] server mode: total number of rows across pages
 * @param {false|"multiple"|"single"} [options.selectable=false] @param {(row: any) => string} [options.getRowLabel] name used for a row's controls
 * @param {number[]} [options.pageSizeOptions=[10,25,50]] @param {boolean} [options.searchable=true] @param {string} [options.searchPlaceholder] @param {number} [options.searchDebounce=200]
 * @param {boolean} [options.multiSort] Shift-click (or the header menu) adds columns to the sort
 * @param {(row: any) => boolean} [options.predicate] extra client-side filter, e.g. from a FilterBuilder
 * @param {boolean} [options.reorderable] drag handles; disabled while the table is sorted, filtered or grouped
 * @param {(string|number)[]} [options.rowOrder] @param {(string|number)[]} [options.defaultRowOrder]
 * @param {(order: (string|number)[], info: { id: any, from: number, to: number }) => void} [options.onRowOrderChange] save the order here
 * @param {boolean} [options.resizableColumns] @param {boolean} [options.reorderableColumns] drag a header, or use its menu
 * @param {boolean} [options.columnToggle=true] the "Columns" popover
 * @param {string} [options.storageKey] remember column order, widths, visibility, pinning, density and page size in localStorage
 * @param {{ load(): any, save(view: any): void }} [options.storage] or keep them yourself @param {(view: object) => void} [options.onViewChange]
 * @param {boolean | { header?: false | Function, row?: false | Function, cell?: false | Function, selection?: false | Function }} [options.contextMenu]
 *   true for the built-in menus; a function receives (context, defaultItems) and returns the items
 * @param {boolean} [options.cellNavigation] arrow-key grid navigation (implied by contextMenu and editable columns)
 * @param {(row: any, key: string, value: any) => any} [options.onCellEdit] return false (or reject) to refuse an edit
 * @param {string} [options.groupBy] column key to group rows by @param {(row: any) => any[]} [options.getSubRows] makes the rows a tree
 * @param {(row: any) => any} [options.renderDetail] content of an expandable detail row
 * @param {(string|number)[]} [options.expandedIds] @param {(string|number)[]} [options.defaultExpandedIds] @param {(ids: any[]) => void} [options.onExpandedChange]
 * @param {boolean | { rowHeight?: number, overscan?: number }} [options.virtual] render only the rows in view (needs `maxHeight`; replaces pagination)
 * @param {boolean | { filename?: string }} [options.exportable] "Export" menu: CSV of the matching or selected rows
 * @param {"compact"|"normal"|"comfortable"} [options.density="normal"] @param {boolean} [options.densityToggle] @param {boolean} [options.striped] @param {boolean} [options.bordered]
 * @param {(row: any) => string} [options.rowClass] @param {(tr: HTMLTableRowElement, row: any) => void} [options.onRowRender]
 * @param {string} [options.maxHeight] scroll vertically inside the table with a sticky header
 * @param {boolean} [options.loading] @param {string|null} [options.error] @param {() => void} [options.onRetry]
 * @param {string} [options.emptyMessage] @param {string} [options.noResultsMessage] @param {Node | (() => Node)} [options.emptyContent]
 * @param {(state: object, info: { changed: string }) => void} [options.onStateChange] @param {(ids: any[]) => void} [options.onSelectionChange]
 * @param {{ label: string, variant?: import("../../types.js").ButtonVariant, onClick: (ids: any[]) => void }[]} [options.bulkActions] buttons shown while rows are selected
 * @param {(row: any) => object[]} [options.rowActions] menu items (see DropdownMenu) for each row's "more actions" button
 * Columns with `filter: { type }` get a control above the table: "select" (options from `filter.options` or the data), "text",
 * "number" and "date" (with operators), or "text" plus `operators`.
 * @returns with getState(), setState(patch), getSelectedIds(), setSelectedIds(ids), clearSelection(), getRowOrder(), setRowOrder(ids), moveRow(id, to),
 *   setReorderable(on), getView(), setView(patch), resetView(), expandAll(), collapseAll(), getCsv(scope), update(patch), refresh(), scroll, destroy()
 */
export function DataTable(options = /** @type {any} */ ({})) {
  const props = withDefaults({ mode: "client", selectable: false, pageSizeOptions: [10, 25, 50], searchable: true, searchPlaceholder: msg("Search"), searchDebounce: 200, columnToggle: true,
    emptyMessage: msg("No data to display."), noResultsMessage: msg("No results match your search."), getRowId: (row) => row.id, rows: [], columns: [] }, options);
  assertProp(props.mode === "client" || props.mode === "server", `mode must be "client" or "server"`);
  warnUnless(props.label, "DataTable without `label` has no accessible name");
  const virtual = props.virtual ? { rowHeight: 44, overscan: 8, ...(typeof props.virtual === "object" ? props.virtual : {}) } : null;
  warnUnless(!virtual || props.maxHeight, "DataTable `virtual` needs `maxHeight` to have something to scroll");
  const disposer = new Disposer();
  const id = props.id ?? uid("table");
  // one level of column groups: { header, columns } entries become their leaf columns plus a map leaf key -> group
  let groupOf = new Map();
  const takeColumns = (list) => { const flat = model.flattenColumns(list ?? []); groupOf = flat.groupOf; return flat.leaves; };
  props.columns = takeColumns(props.columns);
  const column = (key) => props.columns.find((c) => c.key === key);
  const view = createViewState({ columns: () => props.columns, density: props.density, storage: props.storage ?? (props.storageKey ? localViewStorage(props.storageKey) : undefined),
    onChange: (next) => props.onViewChange?.(next) });
  const grid = () => Boolean(props.cellNavigation || props.contextMenu || props.columns.some((c) => c.editable));

  /* ---- state (each slot is controlled when its prop is given, uncontrolled otherwise) ---- */
  const slot = (value, defaultValue, fallback) => createValueState({ value, defaultValue, fallback });
  const slots = {
    sort: slot(props.sort, props.defaultSort, null),
    query: slot(props.query, props.defaultQuery, ""),
    filters: slot(props.filters, props.defaultFilters, {}),
    page: slot(props.page, props.defaultPage, 1),
    pageSize: slot(props.pageSize, props.defaultPageSize ?? view.pageSize() ?? undefined, props.pageSizeOptions[0] ?? 10),
    selected: slot(props.selectedIds, props.defaultSelectedIds, []),
    expanded: slot(props.expandedIds, props.defaultExpandedIds, []),
    order: slot(props.rowOrder, props.defaultRowOrder, []),
  };
  const collapsedGroups = new Set();
  const getState = () => ({ sort: slots.sort.get(), query: slots.query.get(), filters: slots.filters.get(), page: slots.page.get(), pageSize: slots.pageSize.get() });
  const selection = () => new Set(slots.selected.get());

  /* ---- row identity: ids come from the position in the data, never from the position on screen ---- */
  let ids = new Map();
  let byId = new Map();
  function index() {
    ids = new Map();
    byId = new Map();
    const walk = (rows, prefix) => rows.forEach((row, i) => {
      const key = props.getRowId(row, i) ?? `${prefix}${i}`;
      ids.set(row, key);
      byId.set(key, row);
      const children = props.getSubRows?.(row);
      if (children?.length) walk(children, `${key}.`);
    });
    walk(props.rows, "");
  }
  const rowId = (row) => ids.get(row);
  const rowName = (key) => {
    const row = byId.get(key);
    if (!row) return String(key);
    const first = view.visible()[0];
    return props.getRowLabel?.(row) ?? String((first && model.getValue(row, first)) ?? key);
  };

  /* ---- structure ---- */
  const live = h("div", { class: "ui:sr-only", role: "status", "aria-live": "polite" });
  const search = props.searchable ? SearchInput({ label: msg("Search"), hideLabel: true, placeholder: props.searchPlaceholder, defaultValue: slots.query.get(), className: "vui-datatable__search",
    onInput: (value) => pushQuery(value) }) : null;
  const clearFilters = Button({ label: msg("Clear filters"), variant: "ghost", size: "sm", iconStart: AppIcon({ name: "close" }), onClick: () => resetFilters() });
  clearFilters.hidden = true;
  const columnsPanel = h("div", { class: "vui-datatable__columns", role: "group", "aria-label": msg("Visible columns") });
  const columnsMenu = props.columnToggle ? Popover({ trigger: Button({ label: msg("Columns"), variant: "outline", iconStart: AppIcon({ name: "columns" }) }), label: msg("Choose columns"), placement: "bottom-end", content: columnsPanel }) : null;
  const exportMenu = props.exportable ? DropdownMenu({ trigger: Button({ label: msg("Export"), variant: "outline", size: "sm", iconStart: AppIcon({ name: "download" }) }), label: msg("Export"), placement: "bottom-end",
    items: [
      { label: msg("Download matching rows (CSV)"), onSelect: () => exportCsv("matching") },
      { label: msg("Download selected rows (CSV)"), onSelect: () => exportCsv("selected") },
      { label: msg("Copy matching rows"), onSelect: () => copy(scopeRows("matching"), view.visible()) },
    ] }) : null;
  const loadingIndicator = h("span", { class: "vui-datatable__loading", hidden: true }, Spinner({ size: "sm", decorative: true }), msg("Loading…"));
  const toolbar = h("div", { class: "vui-datatable__toolbar" }, search, clearFilters, h("div", { class: "vui-spacer" }), loadingIndicator, exportMenu, columnsMenu);
  const selectionBar = h("div", { "data-part": "selection-bar", class: "vui-datatable__selection", "aria-live": "polite", hidden: true });
  const errorBar = h("div", { role: "alert", class: "vui-datatable__error", hidden: true });
  const caption = h("caption", { class: "ui:sr-only" });
  const groupRow = h("tr", { class: "vui-datatable__grouprow", hidden: true });
  const headRow = h("tr", {});
  const tbody = h("tbody", {});
  const footRow = h("tr", { class: "vui-datatable__aggregates" });
  const tfoot = h("tfoot", { hidden: true }, footRow);
  const table = h("table", { id, class: "vui-datatable__table" }, caption, h("thead", {}, groupRow, headRow), tbody, tfoot);
  // `position: relative` matters: the scroll region contains sr-only (absolutely positioned) text, which would otherwise escape its clipping.
  const scroll = h("div", { role: "region", class: "vui-datatable__scroll" }, table);
  const rangeText = h("span", { class: "vui-datatable__range" });
  const sizeChoices = (size) => {
    const sizes = [...props.pageSizeOptions];
    if (!sizes.includes(size)) {
      const after = sizes.findIndex((n) => n > size);
      sizes.splice(after < 0 ? sizes.length : after, 0, size);
    }
    return sizes.map((n) => ({ value: String(n), label: String(n) }));
  };
  let offeredSizes = sizeChoices(slots.pageSize.get());
  const pageSizeSelect = NativeSelect({ label: msg("Rows per page"), options: offeredSizes, defaultValue: String(slots.pageSize.get()), size: "sm", className: "vui-datatable__size",
    onChange: (value) => { view.setPageSize(Number(value)); change("pageSize", Number(value), true); } });
  const pager = Pagination({ pageCount: 1, label: msg("{label} pages", { label: props.label ?? msg("Table") }), onChange: (page) => change("page", page) });
  const footer = h("div", { class: "vui-datatable__footer" }, rangeText, h("div", { class: "vui-spacer" }), pageSizeSelect, pager);

  const animation = virtual ? null : animateChildren(tbody);
  if (animation) disposer.add(() => animation.destroy());
  const reconciler = createReconciler(tbody, animation ? { animation } : {});
  const rowCache = new Map();
  const extraCache = new Map(); // detail, group and spacer rows
  const rowMenus = new Map();
  let result = { rows: [], matching: null, pinned: { top: [], bottom: [] }, pagination: model.paginate(0, 1, 10) };
  let lines = [];
  let announced = false;
  let editing = null;

  const announce = (text) => { live.textContent = text; };
  /** Utility columns before the data columns. */
  const leading = () => [props.reorderable && "handle", props.renderDetail && "expand", props.selectable && "check"].filter(Boolean);
  const columnCount = () => leading().length + view.visible().length + (props.rowActions ? 1 : 0);

  /* ---- state changes ---- */
  function change(name, value, resetPage = false) {
    const next = { ...getState(), [name]: value, ...(resetPage ? { page: 1 } : {}) };
    if (!slots[name].controlled) slots[name].set(value);
    if (resetPage && !slots.page.controlled) slots.page.set(1);
    announced = true;
    props.onStateChange?.(next, { changed: name });
    render();
  }
  const pushQuery = debounce((value) => change("query", value, true), props.searchDebounce);
  disposer.add(() => pushQuery.cancel());

  function resetFilters() {
    pushQuery.cancel();
    search?.setValue("");
    if (!slots.query.controlled) slots.query.set("");
    if (!slots.filters.controlled) slots.filters.set({});
    if (!slots.page.controlled) slots.page.set(1);
    announced = true;
    props.onStateChange?.({ ...getState(), query: "", filters: {}, page: 1 }, { changed: "filters" });
    render();
    search?.focus();
  }
  function setSelection(set) {
    const next = [...set];
    if (!slots.selected.controlled) slots.selected.set(next);
    props.onSelectionChange?.(next);
    render();
  }
  function setExpanded(next) {
    const list = [...next];
    if (!slots.expanded.controlled) slots.expanded.set(list);
    props.onExpandedChange?.(list);
    render();
  }
  const toggleExpanded = (key) => setExpanded(model.toggleId(new Set(slots.expanded.get()), key));

  /* ---- order ---- */
  const orderedRows = () => (slots.order.get().length ? model.applyOrder(props.rows, slots.order.get(), rowId) : props.rows);
  const fullOrder = () => orderedRows().map(rowId);
  const filtering = () => Boolean(slots.query.get().trim()) || Object.values(slots.filters.get()).some(model.isActiveFilter) || Boolean(props.predicate);
  function reorderBlocked() {
    if (props.getSubRows || props.groupBy) return msg("Rows cannot be reordered while grouped or nested.");
    if (model.sortList(slots.sort.get()).length) return msg("Clear sorting to reorder rows.");
    if (filtering()) return msg("Clear search and filters to reorder rows.");
    return "";
  }
  function setOrder(order, info) {
    if (!slots.order.controlled) slots.order.set(order);
    props.onRowOrderChange?.(order, info);
    render();
    return true;
  }

  /* ---- computing what is visible ---- */
  /** Pinned rows by id: taken out before sorting, filtering and paging, shown above / below the rows of every page. */
  function pinnedLines() {
    const lines_ = (list, side) => (Array.isArray(list) ? list : []).map((key) => byId.get(key)).filter(Boolean).map((row) => ({ row, pinned: side }));
    const top = lines_(props.pinnedRows?.top, "top");
    const bottom = lines_(props.pinnedRows?.bottom, "bottom").filter((l) => !top.some((t) => t.row === l.row));
    return { top, bottom, rows: new Set([...top, ...bottom].map((l) => l.row)) };
  }
  function compute() {
    const pins = pinnedLines();
    const unpinned = (rows) => (pins.rows.size ? rows.filter((row) => !pins.rows.has(row)) : rows);
    const pinned = { top: pins.top, bottom: pins.bottom };
    return { ...computeRows(unpinned), pinned };
  }
  function computeRows(unpinned) {
    const state = { ...getState(), ...(virtual ? { page: 1, pageSize: Number.MAX_SAFE_INTEGER } : {}), predicate: props.predicate };
    if (props.mode === "server") {
      const rows = unpinned(orderedRows());
      const total = props.total ?? rows.length;
      const pagination = model.paginate(total, state.page, state.pageSize);
      const start = (pagination.page - 1) * pagination.pageSize;
      return { rows, matching: null, lines: rows.map((row) => ({ row })), pagination: { ...pagination, start, end: start + rows.length } };
    }
    if (props.getSubRows) {
      const flat = model.flattenTree(unpinned(props.rows), props.columns, { getSubRows: props.getSubRows, getId: rowId, expanded: new Set(slots.expanded.get()),
        sort: state.sort, query: state.query, filters: state.filters, predicate: props.predicate });
      const pagination = model.paginate(flat.length, state.page, state.pageSize);
      const page = flat.slice(pagination.start, pagination.end);
      return { rows: page.map((l) => l.row), matching: flat.map((l) => l.row), lines: page, pagination };
    }
    const visible = model.getVisibleRows(unpinned(orderedRows()), props.columns, state);
    const group = props.groupBy && column(props.groupBy);
    if (!group) return { ...visible, lines: visible.rows.map((row) => ({ row })) };
    const groups = model.groupRows(visible.matching, group);
    const matching = groups.flatMap((g) => g.rows);
    const pagination = model.paginate(matching.length, state.page, state.pageSize);
    const rows = matching.slice(pagination.start, pagination.end);
    const shown = new Set(rows);
    const grouped = [];
    for (const g of groups) {
      const inPage = g.rows.filter((row) => shown.has(row));
      if (!inPage.length) continue;
      grouped.push({ group: g, column: group });
      if (!collapsedGroups.has(g.key)) grouped.push(...inPage.map((row) => ({ row })));
    }
    return { rows, matching, lines: grouped, pagination };
  }

  /* ---- aggregates (footer and group rows) ---- */
  const AGGREGATE_LABELS = { sum: msg("Sum"), avg: msg("Average"), min: msg("Min"), max: msg("Max"), count: msg("Count") };
  const aggregated = () => view.visible().filter((c) => model.AGGREGATES.includes(c.aggregate));
  function aggregateCell(col, rows, tag = "td") {
    const value = model.aggregate(rows, col, col.aggregate);
    const text = value === null ? "" : col.aggregateFormat ? String(col.aggregateFormat(value, col.aggregate))
      : value instanceof Date ? value.toLocaleDateString() : typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value);
    return h(tag, { class: "vui-datatable__td vui-datatable__td--aggregate", "data-align": align(col.align ?? "end"), "data-key": col.key, "data-aggregate": col.aggregate },
      h("span", { class: "vui-datatable__agglabel" }, AGGREGATE_LABELS[col.aggregate]), " ", h("span", { class: "vui-datatable__aggvalue" }, text));
  }
  /** The footer row: one summary per column that asks for one, over every matching row (not only this page). Pinned rows are not counted. */
  function renderAggregates() {
    const cols = view.visible();
    const rows = result.matching ?? result.rows;
    if (!aggregated().length || !rows.length) { tfoot.hidden = true; footRow.replaceChildren(); return; }
    tfoot.hidden = false;
    const cells = leading().map((kind) => h("td", { class: `vui-datatable__td vui-datatable__td--${kind}` }));
    cols.forEach((col, i) => {
      if (model.AGGREGATES.includes(col.aggregate)) cells.push(aggregateCell(col, rows));
      else if (i === 0) cells.push(h("th", { scope: "row", class: "vui-datatable__td vui-datatable__td--total" }, msg("Total")));
      else cells.push(h("td", { class: "vui-datatable__td" }));
    });
    if (!cells.some((c) => c.tagName === "TH")) cells[0].append(h("span", { class: "ui:sr-only" }, msg("Total")));
    if (props.rowActions) cells.push(h("td", { class: "vui-datatable__td vui-datatable__td--actions" }));
    footRow.replaceChildren(...cells);
  }
  /** A group row: the toggle spans up to the first summarised column, then that group's summaries line up under their columns. */
  function groupRowCells(group, by, collapsed) {
    const text = group.value === undefined || group.key === "" ? msg("No value") : String(group.key);
    const toggle = h("button", { type: "button", "data-part": "group", class: "vui-datatable__groupbutton", "aria-expanded": String(!collapsed) }, AppIcon({ name: "chevron-right" }),
      h("span", {}, `${by.header}: ${text}`), h("span", { class: "vui-datatable__count" }, String(group.rows.length)));
    const cols = view.visible();
    const first = cols.findIndex((c) => model.AGGREGATES.includes(c.aggregate));
    if (first < 0) return [h("td", { colspan: String(Math.max(1, columnCount())), class: "vui-datatable__td" }, toggle)];
    const span = Math.max(1, leading().length + first);
    const cells = [h("td", { colspan: String(span), class: "vui-datatable__td" }, toggle)];
    for (const col of cols.slice(span - leading().length)) cells.push(model.AGGREGATES.includes(col.aggregate) ? aggregateCell(col, group.rows) : h("td", { class: "vui-datatable__td" }));
    if (props.rowActions) cells.push(h("td", { class: "vui-datatable__td vui-datatable__td--actions" }));
    return cells;
  }

  /* ---- cells and rows ---- */
  function cellContent(col, row) {
    const value = model.getValue(row, col);
    const content = col.cell ? col.cell(value, row) : value;
    if (content instanceof Node) return content;
    if (model.isEmpty(content)) return "";
    return content instanceof Date ? content.toLocaleDateString() : String(content);
  }
  function dataCell(col, row, line, first) {
    const td = h("td", { class: "vui-datatable__td", "data-align": align(col.align), "data-key": col.key, "data-editable": isEditable(col, row) ? "" : null });
    const content = cellContent(col, row);
    if (first && props.getSubRows) {
      const key = rowId(row);
      const toggle = line.hasChildren
        ? h("button", { type: "button", "data-part": "toggle", class: "vui-datatable__toggle", "aria-expanded": String(line.open),
          "aria-label": msg(line.open ? "Collapse {name}" : "Expand {name}", { name: rowName(key) }) }, AppIcon({ name: "chevron-right" }))
        : h("span", { class: "vui-datatable__leaf" });
      const tree = h("span", { class: "vui-datatable__tree" }, toggle, h("span", {}, content));
      tree.style.paddingInlineStart = `${line.depth * 1.25}rem`;
      td.append(tree);
    } else td.append(content);
    return td;
  }
  function fillRow(entry, line, position) {
    const { row } = line;
    const key = rowId(row);
    const cols = view.visible();
    const pinned = line.pinned ?? null;
    const selected = !pinned && selection().has(key);
    const open = new Set(slots.expanded.get()).has(key);
    const tr = entry.tr;
    if (props.selectable && !pinned) tr.setAttribute("aria-selected", String(selected));
    else tr.removeAttribute("aria-selected");
    if (pinned) tr.dataset.pinned = pinned;
    else delete tr.dataset.pinned;
    tr.className = cx("vui-datatable__row", props.rowClass?.(row));
    tr.toggleAttribute("data-selected", selected);
    tr.setAttribute("aria-rowindex", String(position + 1 + headerRows()));
    // aria-level is only allowed on rows of a treegrid, which is what the table becomes once cells are navigable
    if (props.getSubRows && grid()) tr.setAttribute("aria-level", String(line.depth + 1));
    else tr.removeAttribute("aria-level");
    if (position % 2) tr.setAttribute("data-odd", "");
    else tr.removeAttribute("data-odd");
    const signature = [leading().join(), Boolean(props.rowActions), cols.map((c) => c.key).join(), line.depth, line.open, line.hasChildren, open && Boolean(props.renderDetail), props.reorderable ? reorderBlocked() : "", pinned].join("|");
    if (entry.row !== row || entry.signature !== signature) {
      if (editing && editing.key === key) editing = null;
      entry.row = row;
      entry.signature = signature;
      const cells = [];
      for (const kind of leading()) {
        // pinned rows take no part in reordering or selection
        if (pinned && (kind === "handle" || kind === "check")) cells.push(h("td", { class: `vui-datatable__td vui-datatable__td--${kind}` }));
        else if (kind === "handle") cells.push(reorder.cell(key));
        else if (kind === "expand") {
          cells.push(h("td", { class: "vui-datatable__td vui-datatable__td--expand" }, h("button", { type: "button", "data-part": "expand", class: "vui-datatable__toggle", "aria-expanded": String(open),
            "aria-label": msg("Details for {name}", { name: rowName(key) }) }, AppIcon({ name: "chevron-right" }))));
        } else {
          cells.push(h("td", { class: "vui-datatable__td vui-datatable__td--check" }, h("input", { type: props.selectable === "single" ? "radio" : "checkbox", name: `${id}-select`,
            "aria-label": msg("Select {name}", { name: rowName(key) }), "data-part": "select-row", class: props.selectable === "single" ? "vui-radio" : "vui-checkbox" })));
        }
      }
      cols.forEach((col, i) => cells.push(dataCell(col, row, line, i === 0)));
      rowMenus.get(key)?.destroy();
      rowMenus.delete(key);
      if (props.rowActions) {
        const menu = OverflowMenu({ items: props.rowActions(row), label: msg("Actions for {name}", { name: rowName(key) }), size: "sm" });
        rowMenus.set(key, menu);
        cells.push(h("td", { class: "vui-datatable__td vui-datatable__td--actions" }, menu));
      }
      tr.replaceChildren(...cells);
      props.onRowRender?.(tr, row);
    }
    const box = tr.querySelector("[data-part=select-row]");
    if (box) box.checked = selected;
  }
  const fullWidthRow = (attrs, content) => h("tr", attrs, h("td", { colspan: String(Math.max(1, columnCount())), class: "vui-datatable__td" }, content));

  function extraRow(key, signature, make) {
    let entry = extraCache.get(key);
    if (!entry || entry.signature !== signature) {
      entry = { signature, tr: make() };
      extraCache.set(key, entry);
    }
    return entry.tr;
  }

  function windowed() {
    const height = virtual.rowHeight;
    const viewport = scroll.clientHeight || parseFloat(props.maxHeight) * (props.maxHeight?.endsWith("rem") ? 16 : 1) || 600;
    const from = Math.max(0, Math.floor(scroll.scrollTop / height) - virtual.overscan);
    const to = Math.min(lines.length, Math.ceil((scroll.scrollTop + viewport) / height) + virtual.overscan);
    return { from, to, before: from * height, after: (lines.length - to) * height };
  }
  function spacer(key, size) {
    const tr = extraRow(key, `${columnCount()}`, () => fullWidthRow({ "data-spacer": "", "aria-hidden": "true" }, ""));
    tr.firstElementChild.style.height = `${size}px`;
    return tr;
  }

  function body() {
    const offset = result.pagination.start;
    const range = virtual ? windowed() : { from: 0, to: lines.length };
    const desired = [];
    const used = new Set();
    const { top, bottom } = result.pinned;
    let position = 0;
    const place = (line) => {
      const key = rowId(line.row);
      used.add(key);
      let entry = rowCache.get(key);
      if (!entry) {
        entry = { tr: h("tr", { "data-row-id": String(key) }), row: null, signature: "" };
        rowCache.set(key, entry);
      }
      fillRow(entry, line, position);
      position += 1;
      desired.push(entry.tr);
      if (props.renderDetail && new Set(slots.expanded.get()).has(key)) {
        desired.push(extraRow(`detail:${key}`, `${columnCount()}|${entry.signature}`, () => fullWidthRow({ class: "vui-datatable__detail", "data-detail": "", "data-row-id": String(key) }, props.renderDetail(line.row))));
      }
    };
    top.forEach(place);
    const mainStart = desired.length;
    position = top.length + offset + range.from;
    for (let i = range.from; i < range.to; i += 1) {
      const line = lines[i];
      if (line.group) {
        const { group, column: by } = line;
        const collapsed = collapsedGroups.has(group.key);
        const sums = aggregated().map((c) => `${c.key}:${c.aggregate}:${model.aggregate(group.rows, c, c.aggregate)}`).join();
        desired.push(extraRow(`group:${group.key}`, `${columnCount()}|${collapsed}|${group.rows.length}|${view.visible().map((c) => c.key).join()}|${sums}`,
          () => h("tr", { class: "vui-datatable__group", "data-group": group.key }, ...groupRowCells(group, by, collapsed))));
        continue;
      }
      place(line);
    }
    const main = desired.splice(mainStart);
    position = top.length + result.pagination.total;
    const tail = [];
    bottom.forEach((line) => { const before = desired.length; place(line); tail.push(...desired.splice(before)); });
    for (const key of [...rowCache.keys()]) if (!used.has(key)) rowCache.delete(key);
    for (const [key, menu] of rowMenus) if (!used.has(key)) { menu.destroy(); rowMenus.delete(key); }
    if (virtual && lines.length) {
      main.unshift(spacer("before", range.before));
      main.push(spacer("after", range.after));
    }
    if (!main.length) {
      if (props.loading) {
        for (let i = 0; i < 5; i += 1) {
          main.push(extraRow(`skeleton:${i}`, `${columnCount()}`, () => h("tr", { "data-skeleton": "", "aria-hidden": "true" },
            ...Array.from({ length: columnCount() }, () => h("td", { class: "vui-datatable__td" }, h("span", { class: "vui-datatable__skeleton" }))))));
        }
      } else if (!props.error) {
        // with an error and no rows the error bar is the message; "No data to display." under it would contradict it
        const custom = typeof props.emptyContent === "function" ? props.emptyContent() : props.emptyContent;
        const content = filtering() ? [props.noResultsMessage, " ", h("button", { type: "button", "data-part": "clear-search", class: "vui-link" }, msg("Clear search"))] : custom ?? props.emptyMessage;
        const tr = fullWidthRow({ "data-message": "" }, content);
        tr.firstElementChild.classList.add("vui-datatable__td--message");
        main.push(tr);
      }
    }
    reconciler.reconcile([...desired, ...main, ...tail]);
  }

  /** In a scrolling table, pinned rows stack under the header (top) or above the footer (bottom). */
  function stickPinned() {
    const sticky = Boolean(props.maxHeight);
    let top = sticky ? table.tHead?.offsetHeight ?? 0 : 0;
    for (const tr of tbody.querySelectorAll('tr[data-pinned="top"]')) {
      for (const cell of tr.children) cell.style.top = sticky ? `${top}px` : "";
      top += tr.offsetHeight;
    }
    let bottom = sticky && !tfoot.hidden ? footRow.offsetHeight : 0;
    for (const tr of [...tbody.querySelectorAll('tr[data-pinned="bottom"]')].reverse()) {
      for (const cell of tr.children) cell.style.bottom = sticky ? `${bottom}px` : "";
      bottom += tr.offsetHeight;
    }
  }

  const pageIds = () => lines.filter((l) => l.row).map((l) => rowId(l.row));
  /** Ids of every row on screen, pinned ones included (pageIds leaves them out: they are not selected, reordered or counted). */
  const shownIds = () => [...result.pinned.top, ...lines, ...result.pinned.bottom].filter((l) => l.row).map((l) => rowId(l.row));
  const headerRows = () => (groupRow.hidden ? 1 : 2);

  function render() {
    index();
    const focused = scroll.contains(document.activeElement) ? document.activeElement : null;
    const hadCell = focused && /^(TD|TH)$/.test(focused.tagName);
    head.build();
    caption.textContent = props.label ?? "";
    result = compute();
    lines = result.lines;
    const { pagination } = result;
    // Stale page (the data shrank): quietly move to the last page.
    if (props.mode === "client" && !virtual && pagination.page !== slots.page.get() && !slots.page.controlled) slots.page.set(pagination.page);
    body();
    renderAggregates();
    filterBar.render();

    head.update();
    stickPinned();
    const all = headRow.querySelector("[data-part=select-all]");
    const onPage = pageIds();
    if (all) {
      const state = model.selectionState(selection(), onPage);
      all.checked = state === "all";
      all.indeterminate = state === "some";
      all.disabled = onPage.length === 0;
    }
    table.setAttribute("role", grid() ? (props.getSubRows ? "treegrid" : "grid") : "table");
    table.setAttribute("aria-rowcount", String(pagination.total + result.pinned.top.length + result.pinned.bottom.length + headerRows() + (tfoot.hidden ? 0 : 1)));
    if (grid()) scroll.removeAttribute("tabindex");
    else scroll.setAttribute("tabindex", "0");
    scroll.setAttribute("aria-label", msg("{label} (scrollable)", { label: props.label ?? msg("Table") }));
    scroll.setAttribute("aria-busy", String(Boolean(props.loading)));
    loadingIndicator.hidden = !props.loading;
    scroll.style.maxHeight = props.maxHeight || "";
    scroll.toggleAttribute("data-sticky", Boolean(props.maxHeight));
    scroll.toggleAttribute("data-virtual", Boolean(virtual));
    if (virtual) root.style.setProperty("--vui-row-height", `${virtual.rowHeight}px`);
    root.dataset.density = view.density();
    root.toggleAttribute("data-striped", Boolean(props.striped));
    root.toggleAttribute("data-bordered", Boolean(props.bordered));
    errorBar.hidden = !props.error;
    if (props.error) {
      errorBar.replaceChildren(h("span", { class: "vui-spacer" }, String(props.error)), props.onRetry ? Button({ label: msg("Retry"), size: "sm", variant: "outline", onClick: () => props.onRetry() }) : "");
    }
    clearFilters.hidden = !(Boolean(slots.query.get().trim()) || Object.values(slots.filters.get()).some(model.isActiveFilter));
    renderSelectionBar(onPage);
    renderColumnsPanel();
    const total = pagination.total;
    rangeText.textContent = total === 0 ? msg("No results") : virtual ? msg("{total} rows", { total }) : msg("Showing {from}–{to} of {total}", { from: pagination.start + 1, to: pagination.end, total });
    pager.update({ pageCount: pagination.pageCount, page: pagination.page });
    const sizes = sizeChoices(slots.pageSize.get());
    if (String(sizes.map((o) => o.value)) !== String(offeredSizes.map((o) => o.value))) pageSizeSelect.update({ options: (offeredSizes = sizes) });
    pageSizeSelect.setValue(String(slots.pageSize.get()));
    pageSizeSelect.hidden = Boolean(virtual);
    footer.hidden = total === 0; // nothing to page through, also while the first rows load ("No results" under skeletons was wrong)
    pager.hidden = Boolean(virtual) || pagination.pageCount <= 1;
    if (grid()) {
      navigation.sync();
      if (hadCell) navigation.restore();
      range.paint();
    }
    if (focused && focused.isConnected && document.activeElement !== focused && !hadCell) focused.focus({ preventScroll: true });
    reorder.restore();
    if (announced) announceResults(pagination);
  }

  function renderSelectionBar(onPage) {
    const picked = selection();
    if (!props.selectable || picked.size === 0) { selectionBar.hidden = true; selectionBar.replaceChildren(); return; }
    selectionBar.hidden = false;
    const clear = Button({ label: msg("Clear selection"), size: "sm", variant: "ghost", onClick: () => setSelection(new Set()) });
    const parts = [h("span", {}, msg("{n} selected", { n: picked.size }))];
    const matching = result.matching;
    if (props.selectable === "multiple" && matching && matching.length > onPage.length) {
      const matchingIds = matching.map(rowId);
      if (matchingIds.every((x) => picked.has(x))) parts.push(h("span", {}, msg("All {n} matching rows are selected.", { n: matching.length })));
      else if (model.selectionState(picked, onPage) === "all") parts.push(Button({ label: msg("Select all {n} matching rows", { n: matching.length }), size: "sm", variant: "subtle", onClick: () => setSelection(new Set([...picked, ...matchingIds])) }));
    }
    const bulk = (props.bulkActions ?? []).map((action) => Button({ label: action.label, size: "sm", variant: action.variant ?? "outline", onClick: () => action.onClick([...selection()]) }));
    selectionBar.replaceChildren(...parts, ...bulk, clear);
  }

  /* ---- column preferences ---- */
  const columnBoxes = new Map();
  let densitySelect = null;
  /** Rebuilt ONLY when the set or order of columns changes: rebuilding on every toggle would replace the checkbox being operated (focus loss). */
  function renderColumnsPanel() {
    const ordered = view.ordered();
    const signature = ordered.map((c) => `${c.key}:${c.header}`).join(",");
    if (columnsPanel.dataset.sig !== signature) {
      columnsPanel.dataset.sig = signature;
      columnBoxes.clear();
      const rows = ordered.map((col, i) => {
        const box = Checkbox({ label: col.header, defaultChecked: !view.isHidden(col.key), name: col.key,
          onChange: (checked) => {
            if (!view.setHidden(col.key, !checked)) { box.setValue(true); return; } // keep at least one column visible
            refreshColumns();
          } });
        columnBoxes.set(col.key, box);
        if (!props.reorderableColumns) return box;
        return h("div", { class: "vui-datatable__columnrow" }, box,
          IconButton({ icon: AppIcon({ name: "arrow-up" }), label: msg("Move {column} left", { column: col.header }), size: "sm", disabled: i === 0, onClick: () => moveColumn(col.key, i - 1) }),
          IconButton({ icon: AppIcon({ name: "arrow-down" }), label: msg("Move {column} right", { column: col.header }), size: "sm", disabled: i === ordered.length - 1, onClick: () => moveColumn(col.key, i + 1) }));
      });
      if (props.densityToggle) {
        densitySelect ??= NativeSelect({ label: msg("Density"), size: "sm", defaultValue: view.density(), onChange: (value) => { view.setDensity(value); render(); },
          options: [{ value: "compact", label: msg("Compact") }, { value: "normal", label: msg("Normal") }, { value: "comfortable", label: msg("Comfortable") }] });
        rows.push(densitySelect);
      }
      rows.push(Button({ label: msg("Reset to default"), size: "sm", variant: "ghost", onClick: () => resetView() }));
      columnsPanel.replaceChildren(...rows);
    }
    for (const [key, box] of columnBoxes) if (box.getValue() === view.isHidden(key)) box.setValue(!view.isHidden(key));
    densitySelect?.setValue(view.density());
  }
  function refreshColumns() {
    head.invalidate();
    render();
  }
  function moveColumn(key, to) {
    const label = column(key)?.header;
    if (!view.move(key, to)) return false;
    const inPanel = columnsPanel.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
    refreshColumns();
    if (inPanel) columnsPanel.querySelector(`[aria-label="${CSS.escape(inPanel)}"]:not(:disabled)`)?.focus();
    announce(msg("{name} moved to position {n} of {total}.", { name: label, n: to + 1, total: props.columns.length }));
    return true;
  }
  function pin(key, side) { view.pin(key, side); refreshColumns(); }
  function hideColumn(key) { if (view.setHidden(key, true)) refreshColumns(); }
  function resetView() {
    view.reset();
    columnsPanel.dataset.sig = "";
    refreshColumns();
    announce(msg("Columns reset."));
  }

  function announceResults({ total, page, pageCount }) {
    const list = model.sortList(slots.sort.get());
    const sorted = list.map((rule) => `${column(rule.key)?.header ?? rule.key}, ${rule.direction === "asc" ? msg("ascending") : msg("descending")}`).join("; ");
    announce(`${total} ${total === 1 ? msg("result") : msg("results")}. ${msg("Page {page} of {count}.", { page, count: pageCount })}${sorted ? ` ${msg("Sorted by {columns}.", { columns: sorted })}` : ""}`);
  }

  /* ---- export and copy ---- */
  const scopeRows = (scope) => {
    if (scope === "selected") return [...selection()].map((key) => byId.get(key)).filter(Boolean);
    if (scope === "page") return result.rows;
    return result.matching ?? result.rows;
  };
  const exportColumns = (cols) => cols.filter((c) => c.exportable !== false);
  const getCsv = (scope = "matching") => model.toDelimited(scopeRows(scope), exportColumns(view.visible()));
  function exportCsv(scope) {
    const rows = scopeRows(scope);
    if (!rows.length) return announce(msg("There is nothing to export."));
    const blob = new Blob(["﻿", getCsv(scope)], { type: "text/csv;charset=utf-8" });
    const link = h("a", { href: URL.createObjectURL(blob), download: props.exportable?.filename ?? `${(props.label ?? "table").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    announce(msg("{n} rows exported.", { n: rows.length }));
  }
  async function copy(rows, cols, header = cols.length > 1) {
    if (!rows.length) return;
    try {
      await navigator.clipboard.writeText(model.toDelimited(rows, exportColumns(cols), { delimiter: "\t", header }));
      announce(msg("Copied"));
    } catch {
      announce(msg("Copy failed. Select the text and copy it."));
    }
  }
  function copyFrom(cell) {
    const tr = cell.parentElement;
    const key = shownIds().find((x) => String(x) === tr.dataset.rowId);
    if (selection().size) return copy(scopeRows("selected"), view.visible());
    const col = column(cell.dataset.key);
    if (key !== undefined && col) copy([byId.get(key)], [col], false);
  }

  /* ---- inline editing ---- */
  const isEditable = (col, row) => Boolean(typeof col.editable === "function" ? col.editable(row) : col.editable);
  function edit(key, columnKey) {
    const col = column(columnKey);
    const row = byId.get(key);
    const td = rowCache.get(key)?.tr.querySelector(`td[data-key="${CSS.escape(columnKey)}"]`);
    if (!col || !row || !td || !isEditable(col, row) || editing) return false;
    const before = model.getValue(row, col);
    const label = msg("Edit {column} of {name}", { column: col.header, name: rowName(key) });
    const control = col.editor === "select"
      ? h("select", { class: "vui-control vui-datatable__editor", "aria-label": label }, ...(col.options ?? []).map((o) => h("option", { value: o.value }, o.label)))
      : h("input", { class: "vui-control vui-datatable__editor", type: col.editor ?? "text", "aria-label": label });
    control.value = before == null ? "" : String(before);
    const original = [...td.childNodes];
    editing = { key, columnKey };
    td.replaceChildren(control);
    control.focus();
    control.select?.();
    let finished = false;
    async function finish(save, refocus) {
      if (finished) return;
      finished = true;
      const raw = control.value;
      const value = col.editor === "number" ? (raw === "" ? null : Number(raw)) : raw;
      let accepted = false;
      if (save && String(value ?? "") !== String(before ?? "")) {
        td.setAttribute("aria-busy", "true");
        try {
          accepted = (await props.onCellEdit?.(row, columnKey, value)) !== false;
        } catch (error) {
          announce(error?.message || msg("The change was not saved."));
        }
        td.removeAttribute("aria-busy");
      }
      editing = null;
      if (accepted && !col.accessor) row[columnKey] = value;
      td.replaceChildren(...original);
      if (accepted) {
        const entry = rowCache.get(key);
        if (entry) entry.signature = "";
        render();
        announce(msg("Saved"));
      }
      if (refocus) {
        const target = rowCache.get(key)?.tr.querySelector(`td[data-key="${CSS.escape(columnKey)}"]`);
        target?.focus();
      }
    }
    control.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(event.key === "Enter", true);
      } else event.stopPropagation();
    });
    control.addEventListener("blur", () => finish(true, false));
    return true;
  }

  /** Write one value into a cell without the editor (paste). Same rules as an edit: onCellEdit may refuse it. */
  async function writeCell(key, columnKey, raw, td) {
    const col = column(columnKey);
    const row = byId.get(key);
    if (!col || !row || !isEditable(col, row) || editing) return false;
    let value = raw;
    if (col.editor === "number") {
      value = raw.trim() === "" ? null : model.parseNumberText(raw);
      if (Number.isNaN(value)) { announce(msg("{text} is not a number.", { text: raw })); return false; }
    } else if (col.editor === "select" && !(col.options ?? []).some((o) => String(o.value) === raw)) {
      announce(msg("{text} is not one of the choices.", { text: raw }));
      return false;
    }
    let accepted = false;
    td?.setAttribute("aria-busy", "true");
    try {
      accepted = (await props.onCellEdit?.(row, columnKey, value)) !== false;
    } catch (error) {
      announce(error?.message || msg("The change was not saved."));
    }
    td?.removeAttribute("aria-busy");
    if (!accepted) return false;
    if (!col.accessor) row[columnKey] = value;
    const entry = rowCache.get(key);
    if (entry) entry.signature = "";
    render();
    rowCache.get(key)?.tr.querySelector(`td[data-key="${CSS.escape(columnKey)}"]`)?.focus();
    announce(msg("Saved"));
    return true;
  }

  /* ---- parts ---- */
  const context = {
    props, root: null, table, scroll, tbody, headRow, groupRow, footRow, view, slots, disposer, column, leading, change, announce, rowName, pageIds, selection,
    groupOf: (key) => groupOf.get(key),
    fullOrder, setOrder, reorderBlocked, reorderable: () => Boolean(props.reorderable), moveColumn, pin, hideColumn, resetView, isEditable, edit, copy, exportCsv,
    value: model.getValue,
    rowById: (key) => byId.get(key),
    rowsById: (list) => list.map((key) => byId.get(key)).filter(Boolean),
    clearSelection: () => setSelection(new Set()),
    setSort: (sort) => change("sort", sort, true),
    editCell: (cell) => {
      const key = shownIds().find((x) => String(x) === cell.parentElement.dataset.rowId);
      return cell.dataset.key && key !== undefined ? edit(key, cell.dataset.key) : false;
    },
    copyFrom,
    writeCell,
    shownIds,
    grid,
    focusCell: (cell) => navigation.focusCell(cell),
    stepRow: (key, delta) => reorder.step(key, delta),
    moveToEdge: (key, end) => reorder.moveToEdge(key, end),
    moveRowFrom: (tr, delta) => {
      const key = pageIds().find((x) => String(x) === tr.dataset.rowId);
      if (!props.reorderable || key === undefined || reorderBlocked()) return false;
      reorder.step(key, delta);
      return true;
    },
  };
  const filterBar = createFilterBar(context);
  const root = h("div", { class: cx("vui-datatable", props.className) }, toolbar, filterBar.bar, errorBar, selectionBar, scroll, footer, live);
  context.root = root;
  const head = createHead(context);
  const reorder = createRowReorder(context);
  // registered before the grid navigation: Shift+arrows and range copy must see the keys first
  const range = createCellRange(context);
  const navigation = createGridNavigation(context);
  const menus = createTableMenus(context);

  /* ---- events ---- */
  listen(disposer, headRow, "click", (event) => {
    const button = event.target.closest("button[data-sort]");
    if (button) change("sort", model.nextSort(slots.sort.get(), button.dataset.sort, Boolean(props.multiSort) && event.shiftKey), true);
  });
  listen(disposer, headRow, "change", (event) => {
    if (event.target.matches("[data-part=select-all]")) setSelection(model.togglePage(selection(), pageIds()));
  });
  const keyOf = (element) => {
    const value = element.closest("tr").dataset.rowId;
    return shownIds().find((k) => String(k) === value);
  };
  listen(disposer, tbody, "change", (event) => {
    const box = event.target.closest("[data-part=select-row]");
    if (!box) return;
    const key = keyOf(box);
    setSelection(props.selectable === "single" ? new Set(box.checked ? [key] : []) : model.toggleId(selection(), key));
  });
  listen(disposer, tbody, "click", (event) => {
    if (event.target.closest("[data-part=clear-search]")) return resetFilters();
    const expand = event.target.closest("[data-part=expand], [data-part=toggle]");
    if (expand) {
      const key = keyOf(expand);
      const part = expand.dataset.part;
      toggleExpanded(key);
      return rowCache.get(key)?.tr.querySelector(`[data-part=${part}]`)?.focus({ preventScroll: true });
    }
    const group = event.target.closest("[data-part=group]");
    if (group) {
      const value = group.closest("tr").dataset.group;
      if (!collapsedGroups.delete(value)) collapsedGroups.add(value);
      render();
      tbody.querySelector(`tr[data-group="${CSS.escape(value)}"] button`)?.focus({ preventScroll: true });
    }
  });
  listen(disposer, tbody, "dblclick", (event) => {
    const td = event.target.closest("td[data-editable]");
    if (td) edit(keyOf(td), td.dataset.key);
  });
  if (virtual) {
    let frame = 0;
    listen(disposer, scroll, "scroll", () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        body();
        head.pin();
        if (grid()) navigation.sync();
      });
    });
    disposer.add(() => cancelAnimationFrame(frame));
  }
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => { head.pin(); stickPinned(); });
    observer.observe(table);
    disposer.add(() => observer.disconnect());
  }

  disposer.add(() => { for (const menu of rowMenus.values()) menu.destroy(); });
  disposer.add(() => { reconciler.destroy(); search?.destroy(); clearFilters.destroy(); columnsMenu?.destroy(); exportMenu?.destroy(); densitySelect?.destroy(); pageSizeSelect.destroy(); pager.destroy(); });
  render();
  announced = true;

  return defineComponent(root, "data-table", disposer, {
    scroll,
    table,
    getState,
    /** Programmatic state change; no callbacks. Keys: sort, query, filters, page, pageSize. */
    setState(patch = {}) {
      for (const [name, value] of Object.entries(patch)) {
        assertProp(["sort", "query", "filters", "page", "pageSize"].includes(name), `unknown table state "${name}"`);
        slots[name].set(value);
        if (name === "query") search?.setValue(value);
      }
      render();
    },
    getSelectedIds: () => [...slots.selected.get()],
    setSelectedIds(next) {
      slots.selected.set([...next]);
      render();
    },
    clearSelection: () => setSelection(new Set()),
    getRowOrder: () => fullOrder(),
    setRowOrder(order) {
      slots.order.set([...order]);
      render();
    },
    /** Move one row to a position in the whole list, as a user would (fires onRowOrderChange). */
    moveRow(key, to) {
      const order = fullOrder();
      const from = order.indexOf(key);
      if (from < 0 || to < 0 || to >= order.length || from === to) return false;
      order.splice(from, 1);
      order.splice(to, 0, key);
      return setOrder(order, { id: key, from, to });
    },
    setReorderable(on) {
      props.reorderable = Boolean(on);
      refreshColumns();
    },
    getView: () => view.get(),
    setView(patch) {
      view.set(patch);
      columnsPanel.dataset.sig = "";
      refreshColumns();
    },
    resetView,
    expandAll() {
      const keys = [...byId].filter(([, row]) => props.renderDetail || props.getSubRows?.(row)?.length).map(([key]) => key);
      collapsedGroups.clear();
      setExpanded(keys);
    },
    collapseAll() {
      const column_ = props.groupBy && column(props.groupBy);
      if (column_) for (const group of model.groupRows(props.rows, column_)) collapsedGroups.add(group.key);
      setExpanded([]);
    },
    getCsv,
    /** The selected cell range as { rows: ids, cols: keys }, or null. */
    getCellRange: () => range.get(),
    clearCellRange: () => range.clear(),
    openContextMenu: (element) => menus.openBeside(element),
    /** Patch rows, columns, loading, error, total, messages... and re-render. */
    update(patch = {}) {
      if ("columns" in patch) patch = { ...patch, columns: takeColumns(patch.columns) };
      assignOptions(props, patch);
      // like any other render input, a controlled order or expansion can be handed back through update()
      if (patch.rowOrder !== undefined) slots.order.set([...patch.rowOrder]);
      if (patch.expandedIds !== undefined) slots.expanded.set([...patch.expandedIds]);
      if ("columns" in patch) columnsPanel.dataset.sig = "";
      if ("columns" in patch || "resizableColumns" in patch || "reorderableColumns" in patch || "renderDetail" in patch) head.invalidate();
      if ("renderDetail" in patch) extraCache.clear();
      if ("density" in patch) view.setDensity(patch.density);
      render();
    },
    refresh() { for (const entry of rowCache.values()) entry.signature = ""; extraCache.clear(); render(); },
  });
}

/**
 * @typedef {Object} TableColumn
 * @property {string} key @property {string} header @property {(value: any, row: any) => any} [cell] @property {(row: any) => any} [accessor]
 * @property {"sum"|"avg"|"min"|"max"|"count"} [aggregate] @property {(value: any, kind: string) => string} [aggregateFormat]
 * @property {boolean} [sortable] @property {(row: any) => any} [sortValue] @property {(row: any) => string} [searchValue] @property {boolean} [searchable]
 * @property {"start"|"center"|"end"} [align] @property {string} [width] @property {number} [minWidth] @property {number} [maxWidth] @property {boolean} [resizable]
 * @property {boolean} [hidden] @property {"start"|"end"} [pinned] @property {string} [description]
 * @property {{ type: "text"|"select"|"number"|"date", operators?: string[], options?: {value: string, label: string}[] }} [filter] @property {(row: any, value: any) => boolean} [filterFn]
 * @property {boolean | ((row: any) => boolean)} [editable] @property {"text"|"number"|"date"|"select"} [editor] @property {{value: string, label: string}[]} [options]
 * @property {boolean} [exportable] @property {(row: any) => unknown} [exportValue]
 */
