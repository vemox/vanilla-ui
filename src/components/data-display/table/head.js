/** The header row: sort buttons with priority numbers, resize handles, drag-to-reorder, pinned offsets. */
import { msg } from "../../../core/i18n.js";
import { h, uid } from "../../../core/element.js";
import { AppIcon } from "../../../core/icons.js";
import { clamp } from "../../../core/utilities.js";
import { startDrag } from "../../../core/drag.js";
import { ariaSort, sortList } from "../data-table-model.js";
import { widthLimits } from "./view.js";

const ALIGNMENTS = ["start", "center", "end"];
export const align = (value) => (ALIGNMENTS.includes(value) ? value : "start");

export function createHead(t) {
  const { headRow, groupRow, props, view, disposer } = t;
  let signature = "";

  const resizable = (column) => column.resizable ?? Boolean(props.resizableColumns);
  const utility = (kind, content) => h("th", { scope: "col", "data-utility": kind, class: `vui-datatable__th vui-datatable__th--${kind}` }, content);

  function headerCell(column) {
    const th = h("th", { scope: "col", "data-col": column.key, class: "vui-datatable__th", "data-align": align(column.align), "data-sortable": column.sortable ? "" : null });
    const description = column.description ? h("span", { id: uid("col-desc"), class: "ui:sr-only" }, column.description) : null;
    if (column.sortable) {
      th.append(h("button", { type: "button", "data-sort": column.key, class: "vui-datatable__sort", title: column.description, "aria-describedby": description?.id },
        h("span", {}, column.header), h("span", { "aria-hidden": "true", class: "vui-datatable__indicator", "data-part": "indicator" })));
    } else th.append(h("span", { class: "vui-datatable__heading", title: column.description }, column.header));
    if (description) th.append(description);
    if (resizable(column)) {
      const { min, max } = widthLimits(column);
      th.append(h("span", { role: "separator", tabindex: "0", "aria-orientation": "vertical", "aria-label": msg("Resize {column}", { column: column.header }),
        "aria-valuemin": String(min), "aria-valuemax": String(max), "data-resize": column.key, class: "vui-datatable__resize" }));
    }
    return th;
  }

  function build() {
    const cols = view.visible();
    const next = `${t.leading().join()}|${Boolean(props.rowActions)}|${cols.map((c) => `${c.key}:${c.sortable ? 1 : 0}:${c.header}:${c.description ?? ""}:${resizable(c) ? 1 : 0}:${t.groupOf(c.key)?.id ?? ""}:${t.groupOf(c.key)?.header ?? ""}`).join(",")}`;
    if (next === signature) return;
    signature = next;
    const cells = t.leading().map((kind) => {
      if (kind === "check") {
        const all = h("input", { type: "checkbox", "aria-label": msg("Select all rows on this page"), "data-part": "select-all", class: "vui-checkbox" });
        all.hidden = props.selectable === "single";
        return utility(kind, all);
      }
      return utility(kind, h("span", { class: "ui:sr-only" }, kind === "handle" ? msg("Reorder") : msg("Details")));
    });
    cells.push(...cols.map(headerCell));
    if (props.rowActions) cells.push(utility("actions", h("span", { class: "ui:sr-only" }, msg("Actions"))));
    headRow.replaceChildren(...cells);
    buildGroups(cols);
  }

  /** One row above the headers: consecutive columns of the same group share a spanning cell; the others get blank cells. */
  function buildGroups(cols) {
    const groups = cols.map((c) => t.groupOf(c.key) ?? null);
    if (!groups.some(Boolean)) { groupRow.replaceChildren(); groupRow.hidden = true; return; }
    const lead = t.leading().length;
    // runs of [from, to, group|null]; neighbouring blank runs (utility columns, ungrouped columns) merge into one cell
    const runs = lead ? [[0, lead - 1, null]] : [];
    cols.forEach((col, i) => {
      const last = runs.at(-1);
      if (last && last[2] === groups[i]) last[1] = lead + i;
      else runs.push([lead + i, lead + i, groups[i]]);
    });
    if (props.rowActions) {
      const last = runs.at(-1);
      if (last[2] === null) last[1] += 1;
      else runs.push([last[1] + 1, last[1] + 1, null]);
    }
    const cells = runs.map(([from, to, group]) => (group
      ? h("th", { scope: "colgroup", colspan: String(to - from + 1), class: "vui-datatable__th vui-datatable__th--group", "data-span": `${from}:${to}` }, group.header)
      : h("td", { class: "vui-datatable__th vui-datatable__th--blank", colspan: String(to - from + 1), "data-span": `${from}:${to}` })));
    groupRow.replaceChildren(...cells);
    groupRow.hidden = false;
  }

  const indicators = new WeakMap();
  function update() {
    const sort = t.slots.sort.get();
    const list = sortList(sort);
    for (const th of headRow.querySelectorAll("[data-col]")) {
      const column = t.column(th.dataset.col);
      th.toggleAttribute("data-draggable", Boolean(props.reorderableColumns));
      if (!column?.sortable) continue;
      th.setAttribute("aria-sort", ariaSort(sort, column.key));
      const index = list.findIndex((rule) => rule.key === column.key);
      const rule = list[index];
      const priority = list.length > 1 && rule ? String(index + 1) : "";
      const shown = `${rule?.direction ?? ""} ${priority}`;
      const indicator = th.querySelector("[data-part=indicator]");
      if (indicators.get(indicator) !== shown) {
        indicators.set(indicator, shown);
        indicator.replaceChildren(
          AppIcon({ name: rule ? (rule.direction === "asc" ? "sort-asc" : "sort-desc") : "sort" }),
          priority ? h("span", { class: "vui-datatable__priority" }, priority) : "");
      }
      const button = th.querySelector("[data-sort]");
      button.toggleAttribute("data-sorted", Boolean(rule));
    }
    layout();
  }

  /** Apply stored widths, then pin columns by giving each sticky cell its distance from the edge. */
  function layout() {
    const widths = view.widths();
    const sized = Object.keys(widths).length > 0;
    t.table.toggleAttribute("data-sized", sized);
    const heads = [...headRow.children];
    const handles = heads.map((th) => th.querySelector("[data-resize]"));
    const measured = sized || handles.some(Boolean) ? heads.map((th) => th.offsetWidth) : [];
    let total = 0;
    heads.forEach((th, i) => {
      const key = th.dataset.col;
      const width = key ? widths[key] ?? (sized ? measured[i] || 150 : null) : null;
      const column = key && t.column(key);
      th.style.width = width ? `${width}px` : column?.width ?? "";
      if (column?.minWidth) th.style.minWidth = `${column.minWidth}px`;
      total += width || measured[i] || 0;
      handles[i]?.setAttribute("aria-valuenow", String(Math.round(width || measured[i] || 0)));
    });
    t.table.style.width = sized && total ? `${total}px` : "";
    pin();
  }

  function pin() {
    // the header row sticks under the group row (measured here: pin also runs when the table is first laid out and on resize)
    const groupHeight = groupRow.hidden ? "0px" : `${groupRow.offsetHeight}px`;
    if (t.table.style.getPropertyValue("--vui-dt-group-height") !== groupHeight) t.table.style.setProperty("--vui-dt-group-height", groupHeight);
    const heads = [...headRow.children];
    const offsets = new Map();
    const anyStart = heads.some((th) => th.dataset.col && view.pinned(th.dataset.col) === "start");
    let start = 0;
    for (let i = 0; i < heads.length; i += 1) {
      const key = heads[i].dataset.col;
      const side = key ? view.pinned(key) : anyStart && heads[i].dataset.utility !== "actions" ? "start" : null;
      if (side !== "start") continue;
      offsets.set(i, ["start", start]);
      start += heads[i].offsetWidth;
    }
    let end = 0;
    for (let i = heads.length - 1; i >= 0; i -= 1) {
      const key = heads[i].dataset.col;
      const side = key ? view.pinned(key) : null;
      if (side !== "end" && !(heads[i].dataset.utility === "actions" && heads.some((th) => th.dataset.col && view.pinned(th.dataset.col) === "end"))) continue;
      offsets.set(i, ["end", end]);
      end += heads[i].offsetWidth;
    }
    const rows = [headRow, ...t.tbody.querySelectorAll("tr[data-row-id]"), t.footRow];
    for (const tr of rows) {
      [...tr.children].forEach((cell, i) => {
        const found = offsets.get(i);
        if (!found && !cell.hasAttribute("data-pin")) return;
        cell.style.insetInlineStart = found?.[0] === "start" ? `${found[1]}px` : "";
        cell.style.insetInlineEnd = found?.[0] === "end" ? `${found[1]}px` : "";
        if (found) cell.setAttribute("data-pin", found[0]);
        else cell.removeAttribute("data-pin");
      });
    }
    // a group cell stays put when every column under it is pinned to the same side
    for (const cell of groupRow.children) {
      const [from, to] = (cell.dataset.span ?? "").split(":").map(Number);
      const sides = [];
      for (let i = from; i <= to; i += 1) sides.push(offsets.get(i)?.[0]);
      const side = sides.length && sides.every((x) => x === "start") ? "start" : sides.length && sides.every((x) => x === "end") ? "end" : null;
      cell.style.insetInlineStart = side === "start" ? `${offsets.get(from)[1]}px` : "";
      cell.style.insetInlineEnd = side === "end" ? `${offsets.get(to)[1]}px` : "";
      if (side) cell.setAttribute("data-pin", side);
      else cell.removeAttribute("data-pin");
    }
  }

  /* ---- resizing ---- */
  /** Fix every column at its current width first, so that changing one does not reflow the others. */
  function freeze() {
    const widths = {};
    for (const th of headRow.querySelectorAll("[data-col]")) widths[th.dataset.col] = view.width(th.dataset.col) ?? (th.offsetWidth || 150);
    view.setWidths(widths, false);
    return widths;
  }
  function resize(key, width, final) {
    const { min, max } = widthLimits(t.column(key));
    view.setWidths({ [key]: Math.round(clamp(width, min, max)) }, final);
    layout();
  }
  const on = (target, type, handler) => {
    target.addEventListener(type, handler);
    disposer.add(() => target.removeEventListener(type, handler));
  };
  on(headRow, "keydown", (event) => {
    const handle = event.target.closest("[data-resize]");
    if (!handle || (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home")) return;
    event.preventDefault();
    event.stopPropagation();
    const key = handle.dataset.resize;
    if (event.key === "Home") { view.resetWidth(key); layout(); return; }
    const widths = freeze();
    resize(key, widths[key] + (event.key === "ArrowRight" ? 1 : -1) * (event.shiftKey ? 64 : 16), true);
  });
  on(headRow, "dblclick", (event) => {
    const handle = event.target.closest("[data-resize]");
    if (handle) { view.resetWidth(handle.dataset.resize); layout(); }
  });
  on(headRow, "pointerdown", (event) => {
    const handle = event.target.closest("[data-resize]");
    if (handle) {
      event.preventDefault();
      const key = handle.dataset.resize;
      const startWidth = freeze()[key];
      const x = event.clientX;
      const rtl = getComputedStyle(headRow).direction === "rtl" ? -1 : 1;
      startDrag(event, { threshold: 1, container: t.scroll, onMove: (p) => resize(key, startWidth + (p.x - x) * rtl, false),
        onDrop: (p) => resize(key, startWidth + (p.x - x) * rtl, true), onCancel: () => resize(key, startWidth, true) });
      return;
    }
    const th = event.target.closest("th[data-col]");
    if (!th || !props.reorderableColumns || event.pointerType === "touch") return; // touch uses the column menu
    dragColumn(event, th);
  });

  function dragColumn(event, th) {
    const key = th.dataset.col;
    const marker = h("div", { class: "vui-datatable__drop-column", "aria-hidden": "true" });
    let target = null;
    const locate = (x) => {
      const others = [...headRow.querySelectorAll("th[data-col]")];
      const over = others.find((cell) => { const r = cell.getBoundingClientRect(); return x >= r.left && x < r.right; });
      if (!over) return;
      const r = over.getBoundingClientRect();
      const after = x > r.left + r.width / 2;
      target = { key: over.dataset.col, after };
      const box = t.scroll.getBoundingClientRect();
      marker.style.left = `${(after ? r.right : r.left) - box.left + t.scroll.scrollLeft - 1}px`;
      marker.style.height = `${t.table.offsetHeight}px`;
    };
    startDrag(event, {
      container: t.scroll,
      onStart: () => { th.setAttribute("data-dragging", ""); t.scroll.append(marker); },
      onMove: (p) => locate(p.x),
      onDrop: () => {
        cleanup();
        if (!target || target.key === key) return;
        const keys = view.ordered().map((c) => c.key);
        const from = keys.indexOf(key);
        let to = keys.indexOf(target.key) + (target.after ? 1 : 0);
        if (to > from) to -= 1;
        t.moveColumn(key, to);
      },
      onCancel: cleanup,
    });
    function cleanup() {
      marker.remove();
      th.removeAttribute("data-dragging");
    }
  }

  return { build, update, layout, pin, invalidate: () => { signature = ""; }, freeze };
}
