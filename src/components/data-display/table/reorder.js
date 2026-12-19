/** Row reordering by pointer, keyboard and code. Changes the logical order; the DOM follows from the next render. */
import { msg } from "../../../core/i18n.js";
import { h } from "../../../core/element.js";
import { AppIcon } from "../../../core/icons.js";
import { moveItem, startDrag } from "../../../core/drag.js";
import { getPortalRoot } from "../../../core/position.js";

export function createRowReorder(t) {
  const { tbody, disposer } = t;
  let lifted = null; // { id, order } while a row is being moved with the keyboard

  const pageRows = () => [...tbody.querySelectorAll("tr[data-row-id]:not([data-detail])")];
  const name = (id) => t.rowName(id);
  const position = (id) => t.pageIds().findIndex((x) => String(x) === String(id));

  /** Move row `id` to where the row at page index `to` is now. */
  function moveWithinPage(id, to) {
    const ids = t.pageIds();
    const from = ids.indexOf(id);
    if (from < 0 || to < 0 || to >= ids.length || to === from) return false;
    const order = t.fullOrder();
    const next = moveItem(order, order.indexOf(id), order.indexOf(ids[to]));
    return t.setOrder(next, { id, from: order.indexOf(id), to: order.indexOf(ids[to]) });
  }

  const handleFor = (id) => tbody.querySelector(`tr[data-row-id="${CSS.escape(String(id))}"] [data-part=handle]`);

  function lift(id) {
    lifted = { id, order: t.fullOrder() };
    handleFor(id)?.setAttribute("aria-pressed", "true");
    handleFor(id)?.closest("tr").setAttribute("data-lifted", "");
    t.announce(msg("{name} picked up. Arrow keys move it, Space drops it, Escape puts it back.", { name: name(id) }));
  }
  function release(cancel) {
    if (!lifted) return;
    const { id, order } = lifted;
    lifted = null;
    if (cancel) t.setOrder(order, { id, from: -1, to: order.indexOf(id), cancelled: true });
    const handle = handleFor(id);
    handle?.setAttribute("aria-pressed", "false");
    handle?.closest("tr").removeAttribute("data-lifted");
    handle?.focus({ preventScroll: true });
    t.announce(cancel ? msg("Move cancelled.") : msg("{name} dropped at position {n}.", { name: name(id), n: position(id) + 1 }));
  }
  function step(id, delta) {
    if (!moveWithinPage(id, position(id) + delta)) return;
    const handle = handleFor(id);
    if (lifted) { handle?.setAttribute("aria-pressed", "true"); handle?.closest("tr").setAttribute("data-lifted", ""); }
    t.announce(msg("{name} moved to position {n} of {total}.", { name: name(id), n: position(id) + 1, total: t.pageIds().length }));
  }

  /* ---- pointer ---- */
  function preview(tr) {
    const clone = tr.cloneNode(true);
    [...tr.children].forEach((cell, i) => {
      clone.children[i].style.width = `${cell.offsetWidth}px`;
      clone.children[i].removeAttribute("data-pin");
    });
    for (const el of clone.querySelectorAll("[id], input, [data-vui]")) el.removeAttribute("id");
    const box = h("div", { class: "vui-datatable__preview", "aria-hidden": "true", inert: true, "data-density": t.view.density() },
      h("table", { class: "vui-datatable__table" }, h("tbody", {}, clone)));
    box.style.width = `${tr.offsetWidth}px`;
    return box;
  }

  function drag(event, tr, id) {
    const line = h("div", { class: "vui-datatable__drop", "aria-hidden": "true" });
    let ghost = null;
    let offset = null;
    let target = null;
    const place = (point) => {
      ghost.style.transform = `translate(${point.x - offset.x}px, ${point.y - offset.y}px)`;
      const rows = pageRows();
      let index = rows.findIndex((row) => { const r = row.getBoundingClientRect(); return point.y < r.top + r.height / 2; });
      if (index < 0) index = rows.length;
      target = index;
      const box = t.scroll.getBoundingClientRect();
      const edge = index < rows.length ? rows[index].getBoundingClientRect().top : rows.at(-1).getBoundingClientRect().bottom;
      line.style.top = `${edge - box.top + t.scroll.scrollTop - 1}px`;
      line.style.width = `${t.table.offsetWidth}px`;
    };
    startDrag(event, {
      container: t.scroll,
      onStart: (point) => {
        const rect = tr.getBoundingClientRect();
        offset = { x: point.x - rect.left, y: point.y - rect.top };
        ghost = preview(tr);
        getPortalRoot(t.root).append(ghost);
        t.scroll.append(line);
        tr.setAttribute("data-dragging", "");
      },
      onMove: place,
      onDrop: () => {
        cleanup();
        const from = position(id);
        if (target === null || from < 0) return;
        const to = target > from ? target - 1 : target;
        if (moveWithinPage(id, to)) t.announce(msg("{name} moved to position {n} of {total}.", { name: name(id), n: to + 1, total: t.pageIds().length }));
      },
      onCancel: cleanup,
    });
    function cleanup() {
      ghost?.remove();
      line.remove();
      tr.removeAttribute("data-dragging");
    }
  }

  const on = (type, handler) => {
    tbody.addEventListener(type, handler);
    disposer.add(() => tbody.removeEventListener(type, handler));
  };
  const idOf = (tr) => t.pageIds().find((id) => String(id) === tr.dataset.rowId);
  on("pointerdown", (event) => {
    const handle = event.target.closest("[data-part=handle]");
    if (!handle || handle.getAttribute("aria-disabled") === "true") return;
    const tr = handle.closest("tr");
    drag(event, tr, idOf(tr));
  });
  on("keydown", (event) => {
    const handle = event.target.closest("[data-part=handle]");
    if (!handle || handle.getAttribute("aria-disabled") === "true") return;
    const id = idOf(handle.closest("tr"));
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      lifted ? release(false) : lift(id);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      if (lifted) step(id, event.key === "ArrowUp" ? -1 : 1);
    } else if (event.key === "Escape" && lifted) {
      event.preventDefault();
      event.stopPropagation();
      release(true);
    } else if (event.key === "Tab" && lifted) release(false);
  });
  on("focusout", () => {
    // re-rendering moves the focused row, which blurs it for a moment: only a real departure drops the row
    if (lifted) queueMicrotask(() => { if (lifted && !tbody.contains(document.activeElement)) release(false); });
  });

  return {
    /** The drag handle cell for a row. */
    cell(id) {
      const blocked = t.reorderBlocked();
      return h("td", { class: "vui-datatable__td vui-datatable__td--handle" },
        h("button", { type: "button", "data-part": "handle", class: "vui-datatable__handle", "aria-pressed": "false", "aria-disabled": blocked ? "true" : null,
          title: blocked || msg("Drag to reorder"), "aria-label": blocked ? `${msg("Reorder {name}", { name: name(id) })}. ${blocked}` : msg("Reorder {name}", { name: name(id) }) }, AppIcon({ name: "grip" })));
    },
    step,
    /** Move to the very start or end of the whole list, across pages. */
    moveToEdge(id, end) {
      const order = t.fullOrder();
      const from = order.indexOf(id);
      const to = end ? order.length - 1 : 0;
      if (from >= 0 && from !== to) t.setOrder(moveItem(order, from, to), { id, from, to });
    },
    restore() {
      if (!lifted) return;
      const handle = handleFor(lifted.id);
      if (handle) { handle.setAttribute("aria-pressed", "true"); handle.closest("tr").setAttribute("data-lifted", ""); handle.focus({ preventScroll: true }); }
    },
  };
}
