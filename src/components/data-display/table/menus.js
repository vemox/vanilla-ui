/** Context menus for headers, rows, cells and selections. Defaults first; the application can add to or replace them. */
import { msg } from "../../../core/i18n.js";
import { AppIcon } from "../../../core/icons.js";
import { createPointMenu } from "../../overlays/menu.js";
import { sortList } from "../data-table-model.js";

const SEPARATOR = { type: "separator" };
/** Drop separators that would start, end or double up. */
const tidy = (items) => items.filter((item, i, all) => item.type !== "separator" || (i > 0 && i < all.length - 1 && all[i - 1].type !== "separator"));
const item = (label, icon, onSelect, extra = {}) => ({ label, icon: AppIcon({ name: icon }), onSelect, ...extra });

export function createTableMenus(t) {
  const { props, view, disposer, table } = t;
  const menu = createPointMenu({ label: msg("Table actions") });
  disposer.add(() => menu.destroy());

  function headerItems(column) {
    const sort = sortList(t.slots.sort.get());
    const keys = view.ordered().map((c) => c.key);
    const at = keys.indexOf(column.key);
    const sorting = column.sortable ? [
      item(msg("Sort ascending"), "sort-asc", () => t.setSort({ key: column.key, direction: "asc" })),
      item(msg("Sort descending"), "sort-desc", () => t.setSort({ key: column.key, direction: "desc" })),
      props.multiSort && sort.length && !sort.some((r) => r.key === column.key) ? item(msg("Add to sort"), "plus", () => t.setSort([...sort, { key: column.key, direction: "asc" }])) : null,
      sort.length ? item(msg("Clear sorting"), "close", () => t.setSort(null)) : null,
      SEPARATOR,
    ].filter(Boolean) : [];
    const pinned = view.pinned(column.key);
    return tidy([
      ...sorting,
      pinned !== "start" ? item(msg("Pin to start"), "pin", () => t.pin(column.key, "start")) : null,
      pinned !== "end" ? item(msg("Pin to end"), "pin", () => t.pin(column.key, "end")) : null,
      pinned ? item(msg("Unpin"), "close", () => t.pin(column.key, null)) : null,
      SEPARATOR,
      item(msg("Move left"), "arrow-left", () => t.moveColumn(column.key, at - 1), { disabled: at <= 0 }),
      item(msg("Move right"), "arrow-right", () => t.moveColumn(column.key, at + 1), { disabled: at >= keys.length - 1 }),
      item(msg("Hide column"), "eye-off", () => t.hideColumn(column.key), { disabled: view.visible().length <= 1 }),
      SEPARATOR,
      item(msg("Reset columns"), "columns", () => t.resetView()),
    ].filter(Boolean));
  }

  function rowItems({ row, id, column }) {
    const editable = column && t.isEditable(column, row);
    return tidy([
      column ? item(msg("Copy cell"), "copy", () => t.copy([row], [column], false)) : null,
      item(msg("Copy row"), "copy", () => t.copy([row], view.visible())),
      editable ? item(msg("Edit cell"), "edit", () => t.edit(id, column.key)) : null,
      SEPARATOR,
      ...(props.rowActions?.(row) ?? []),
      SEPARATOR,
      ...(t.reorderable() && !t.reorderBlocked() ? [
        item(msg("Move up"), "arrow-up", () => t.stepRow(id, -1)),
        item(msg("Move down"), "arrow-down", () => t.stepRow(id, 1)),
        item(msg("Move to top"), "arrow-up", () => t.moveToEdge(id, false)),
        item(msg("Move to bottom"), "arrow-down", () => t.moveToEdge(id, true)),
      ] : []),
    ].filter(Boolean));
  }

  function selectionItems({ ids, rows }) {
    return tidy([
      item(msg("Copy {n} rows", { n: rows.length }), "copy", () => t.copy(rows, view.visible())),
      props.exportable ? item(msg("Export selected"), "download", () => t.exportCsv("selected")) : null,
      SEPARATOR,
      ...(props.bulkActions ?? []).map((action) => ({ label: action.label, destructive: action.variant === "destructive", onSelect: () => action.onClick([...ids]) })),
      SEPARATOR,
      item(msg("Clear selection"), "close", () => t.clearSelection()),
    ].filter(Boolean));
  }

  /** The items for whatever is at `element`; an application function receives the defaults and returns its own list. */
  function itemsFor(element) {
    const custom = props.contextMenu === true ? {} : props.contextMenu || {};
    const use = (kind, context, defaults) => (custom[kind] === false ? [] : typeof custom[kind] === "function" ? custom[kind](context, defaults) : defaults);
    const th = element.closest("th[data-col]");
    if (th) {
      const column = t.column(th.dataset.col);
      return use("header", { column }, headerItems(column));
    }
    const tr = element.closest("tr[data-row-id]");
    if (!tr) return [];
    const id = t.pageIds().find((x) => String(x) === tr.dataset.rowId);
    const row = t.rowById(id);
    const selected = t.selection();
    if (selected.has(id) && selected.size > 1) {
      const ids = [...selected];
      const rows = t.rowsById(ids);
      return use("selection", { ids, rows }, selectionItems({ ids, rows }));
    }
    const key = element.closest("td[data-key]")?.dataset.key;
    const column = key ? t.column(key) : null;
    const context = { row, id, column, value: column ? t.value(row, column) : undefined };
    const kind = column && custom.cell !== undefined ? "cell" : "row";
    return use(kind, context, rowItems(context));
  }

  function open(element, x, y) {
    const items = itemsFor(element);
    return items.length ? menu.openAt(x, y, items, t.root) : false;
  }
  function openBeside(element) {
    const box = element.getBoundingClientRect();
    return open(element, box.left + Math.min(24, box.width / 2), box.top + box.height / 2);
  }
  const on = (type, handler) => {
    table.addEventListener(type, handler);
    disposer.add(() => table.removeEventListener(type, handler));
  };
  on("contextmenu", (event) => {
    if (!props.contextMenu || event.target.closest("input[type=text], textarea")) return;
    const keyboard = event.clientX === 0 && event.clientY === 0;
    if (keyboard ? openBeside(event.target) : open(event.target, event.clientX, event.clientY)) event.preventDefault();
  });
  on("keydown", (event) => {
    if (!props.contextMenu || !(event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) return;
    if (openBeside(event.target)) event.preventDefault();
  });
  return { open, openBeside, close: () => menu.close(), isOpen: () => menu.isOpen() };
}
