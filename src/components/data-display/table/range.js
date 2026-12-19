/** Cell ranges: Shift+arrows or a pointer drag select a rectangle of data cells; Ctrl/Cmd+C copies it as TSV; paste goes into one editable cell. */
import { msg } from "../../../core/i18n.js";
import { firstPastedCell } from "../data-table-model.js";

const ROWS = "tr[data-row-id]:not([data-detail])";
const CONTROL = "button, a[href], input, select, textarea, label, [contenteditable]";

export function createCellRange(t) {
  const { table, tbody, disposer } = t;
  let anchor = null; // { row: string, col: string }
  let head = null;
  let dragging = null;

  const dataRows = () => [...tbody.querySelectorAll(ROWS)];
  const keys = () => t.view.visible().map((c) => c.key);
  const isDataCell = (el) => el?.matches?.("td[data-key]") && el.parentElement?.matches(ROWS) && tbody.contains(el);
  const where = (td) => ({ row: td.parentElement.dataset.rowId, col: td.dataset.key });
  const cellAt = (row, col) => tbody.querySelector(`${ROWS}[data-row-id="${CSS.escape(row)}"] > td[data-key="${CSS.escape(col)}"]`);

  /** The rectangle as row ids and column keys, in screen order; null when there is no range or it is a single cell. */
  function rect() {
    if (!anchor || !head) return null;
    const rows = dataRows().map((tr) => tr.dataset.rowId);
    const cols = keys();
    const [r1, r2] = [rows.indexOf(anchor.row), rows.indexOf(head.row)].sort((a, b) => a - b);
    const [c1, c2] = [cols.indexOf(anchor.col), cols.indexOf(head.col)].sort((a, b) => a - b);
    if (r1 < 0 || c1 < 0) return null;
    if (r1 === r2 && c1 === c2) return null;
    return { rows: rows.slice(r1, r2 + 1), cols: cols.slice(c1, c2 + 1) };
  }
  function paint() {
    for (const td of table.querySelectorAll("td[data-in-range]")) td.removeAttribute("data-in-range");
    const area = rect();
    table.toggleAttribute("data-ranging", Boolean(area));
    if (!area) return;
    for (const row of area.rows) for (const col of area.cols) cellAt(row, col)?.setAttribute("data-in-range", "");
  }
  function clear() {
    if (!anchor) return;
    anchor = head = null;
    paint();
  }
  function extendTo(td, announce = true) {
    head = where(td);
    paint();
    const area = rect();
    if (announce && area) t.announce(msg("{n} cells selected", { n: area.rows.length * area.cols.length }));
  }
  const on = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    disposer.add(() => target.removeEventListener(type, handler, options));
  };

  on(table, "keydown", (event) => {
    const td = event.target;
    if (!t.grid() || !isDataCell(td)) return;
    const arrow = event.key.startsWith("Arrow");
    if (arrow && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (!anchor) anchor = where(td);
      const rows = dataRows();
      const cols = keys();
      const rtl = getComputedStyle(table).direction === "rtl";
      let r = rows.indexOf(td.parentElement);
      let c = cols.indexOf(td.dataset.key);
      if (event.key === "ArrowUp") r -= 1;
      else if (event.key === "ArrowDown") r += 1;
      else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) c -= 1;
      else c += 1;
      r = Math.max(0, Math.min(r, rows.length - 1));
      c = Math.max(0, Math.min(c, cols.length - 1));
      const next = rows[r].querySelector(`td[data-key="${CSS.escape(cols[c])}"]`);
      if (!next) return;
      t.focusCell(next);
      extendTo(next);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c" && !String(getSelection())) {
      const area = rect();
      if (!area) return;
      event.preventDefault();
      const columns = area.cols.map((key) => t.column(key)).filter(Boolean);
      t.copy(t.rowsById(area.rows.map((id) => t.shownIds().find((x) => String(x) === id))), columns, false);
      return;
    }
    if (arrow || event.key === "Escape" || event.key === "Home" || event.key === "End" || event.key === "PageUp" || event.key === "PageDown") clear();
  });

  on(table, "pointerdown", (event) => {
    const td = event.target.closest?.("td");
    if (!t.grid()) return;
    if (event.button !== 0 || !isDataCell(td) || event.target.closest(CONTROL)) { if (!event.shiftKey) clear(); return; }
    const focused = document.activeElement;
    if (event.shiftKey && isDataCell(focused)) {
      event.preventDefault();
      anchor ??= where(focused);
      t.focusCell(td);
      extendTo(td);
      return;
    }
    anchor = where(td);
    head = anchor;
    paint();
    dragging = event.pointerId;
  });
  on(table, "pointermove", (event) => {
    if (dragging !== event.pointerId) return;
    const td = document.elementFromPoint(event.clientX, event.clientY)?.closest("td");
    if (!isDataCell(td)) return;
    const at = where(td);
    if (at.row === head?.row && at.col === head?.col) return;
    event.preventDefault();
    getSelection()?.removeAllRanges();
    t.focusCell(td);
    extendTo(td, false);
  });
  const stop = (event) => {
    if (dragging !== event.pointerId) return;
    dragging = null;
    const area = rect();
    if (area) t.announce(msg("{n} cells selected", { n: area.rows.length * area.cols.length }));
  };
  on(document, "pointerup", stop);
  on(document, "pointercancel", stop);

  on(table, "paste", (event) => {
    const td = event.target;
    if (!t.grid() || !isDataCell(td) || !td.hasAttribute("data-editable") || document.activeElement !== td) return;
    const text = event.clipboardData?.getData("text/plain") ?? "";
    event.preventDefault();
    const value = firstPastedCell(text);
    const id = t.shownIds().find((x) => String(x) === td.parentElement.dataset.rowId);
    if (id !== undefined) t.writeCell(id, td.dataset.key, value, td);
  });

  return {
    paint,
    clear,
    /** The selected rectangle ({ rows: ids, cols: keys }) or null. */
    get: () => {
      const area = rect();
      return area && { rows: area.rows.map((id) => t.shownIds().find((x) => String(x) === id)), cols: area.cols };
    },
  };
}
