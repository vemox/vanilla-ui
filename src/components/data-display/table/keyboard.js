/** Grid navigation: one tab stop, arrows move between cells, Enter goes into a cell, Escape comes back. */

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]:not(td):not(th)";

export function createGridNavigation(t) {
  const { table, disposer } = t;
  let at = { row: 1, col: 0 };

  const rows = () => [...table.querySelectorAll("tr")].filter((tr) => !tr.hasAttribute("data-spacer"));
  const cellAt = (row, col) => {
    const tr = rows()[row];
    return tr?.children[Math.min(col, tr.children.length - 1)] ?? null;
  };
  const locate = (cell) => ({ row: rows().indexOf(cell.parentElement), col: [...cell.parentElement.children].indexOf(cell) });

  /** Keep exactly one cell in the tab order and take the controls inside cells out of it. */
  function sync() {
    const all = rows();
    at.row = Math.max(0, Math.min(at.row, all.length - 1));
    for (const tr of all) {
      for (const cell of tr.children) {
        cell.tabIndex = -1;
        for (const control of cell.querySelectorAll(FOCUSABLE)) control.tabIndex = -1;
      }
    }
    const current = cellAt(at.row, at.col);
    if (current) current.tabIndex = 0;
  }
  function focus(row, col) {
    const all = rows();
    const r = Math.max(0, Math.min(row, all.length - 1));
    const c = Math.max(0, Math.min(col, all[r].children.length - 1));
    const previous = cellAt(at.row, at.col);
    if (previous) previous.tabIndex = -1;
    at = { row: r, col: c };
    const cell = all[r].children[c];
    cell.tabIndex = 0;
    cell.focus();
  }
  function enter(cell) {
    const control = cell.querySelector(FOCUSABLE);
    if (!control) return false;
    control.focus();
    if (cell.querySelectorAll(FOCUSABLE).length === 1 && control.matches("button, input[type=checkbox], input[type=radio], a")) control.click();
    return true;
  }
  const on = (type, handler) => {
    table.addEventListener(type, handler);
    disposer.add(() => table.removeEventListener(type, handler));
  };
  on("focusin", (event) => {
    const cell = event.target.closest("td, th");
    if (cell) at = locate(cell);
  });
  on("keydown", (event) => {
    if (event.defaultPrevented) return;
    const cell = event.target.closest("td, th");
    if (!cell) return;
    if (event.target !== cell) {
      // inside a cell's control: Escape returns to the cell, everything else belongs to the control
      if (event.key === "Escape") { event.preventDefault(); cell.focus(); }
      return;
    }
    const { row, col } = locate(cell);
    const last = rows().length - 1;
    const width = cell.parentElement.children.length - 1;
    const mod = event.ctrlKey || event.metaKey;
    const moves = {
      ArrowUp: [row - 1, col], ArrowDown: [row + 1, col], ArrowLeft: [row, col - 1], ArrowRight: [row, col + 1],
      Home: [mod ? 0 : row, 0], End: [mod ? last : row, width], PageUp: [row - 10, col], PageDown: [row + 10, col],
    };
    if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      if (t.moveRowFrom(cell.parentElement, event.key === "ArrowUp" ? -1 : 1)) event.preventDefault();
      return;
    }
    if (moves[event.key] && !event.altKey) { event.preventDefault(); focus(...moves[event.key]); }
    else if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      if (!t.editCell(cell)) enter(cell);
    } else if (event.key === " ") {
      event.preventDefault();
      cell.parentElement.querySelector("[data-part=select-row]")?.click();
    } else if (mod && event.key.toLowerCase() === "c" && !String(getSelection())) {
      event.preventDefault();
      t.copyFrom(cell);
    }
  });

  return { sync, focus, focusCell: (cell) => { const p = locate(cell); focus(p.row, p.col); }, position: () => ({ ...at }), restore: () => cellAt(at.row, at.col)?.focus({ preventScroll: true }) };
}
