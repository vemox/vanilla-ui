import { h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { OverflowMenu } from "../overlays/menu.js";

/**
 * Board of columns and cards. Cards can be dragged; every card also has a "Move" menu, which is the keyboard route.
 * @param {{ label: string, columns: {id: string, title: string, cards: {id: string, title: string, description?: string}[]}[], onMove?: (move: {cardId: string, from: string, to: string, index: number}) => void }} options
 */
export function Kanban({ label, columns = [], onMove } = {}) {
  columns ??= [];
  assertProp(label, "Kanban needs a `label`");
  assertProp(columns.length, "Kanban needs `columns`");
  const disposer = new Disposer();
  const state = columns.map((c) => ({ ...c, cards: [...c.cards] }));
  const status = h("p", { role: "status", class: "ui:sr-only" });
  const board = h("div", { class: "vui-kanban__board" });
  const root = h("div", { class: "vui-kanban", role: "region", "aria-label": label, tabindex: "0" }, board, status);
  let menus = [];
  const find = (cardId) => {
    for (const column of state) {
      const index = column.cards.findIndex((c) => c.id === cardId);
      if (index >= 0) return { column, index, card: column.cards[index] };
    }
    return null;
  };
  function move(cardId, to, index, refocus = true) {
    const at = find(cardId);
    const target = state.find((c) => c.id === to);
    if (!at || !target) return;
    at.column.cards.splice(at.index, 1);
    const position = Math.max(0, Math.min(index ?? target.cards.length, target.cards.length));
    target.cards.splice(position, 0, at.card);
    render();
    if (refocus) board.querySelector(`[data-card="${CSS.escape(cardId)}"] button`)?.focus();
    status.textContent = msg("{name} moved to {column}, position {n} of {total}.", { name: at.card.title, column: target.title, n: position + 1, total: target.cards.length });
    if (at.column !== target || at.index !== position) onMove?.({ cardId, from: at.column.id, to, index: position });
  }
  function render() {
    menus.splice(0).forEach((m) => m.destroy());
    board.replaceChildren(...state.map((column) => {
      const headingId = uid("column");
      return h("section", { class: "vui-kanban__column", "data-column": column.id, "aria-labelledby": headingId },
        h("h3", { id: headingId, class: "vui-kanban__title" }, column.title, h("span", { class: "vui-kanban__count" }, ` (${column.cards.length})`)),
        h("ul", { class: "vui-kanban__cards" }, ...column.cards.map((card, i) => {
          const items = [
            ...(i > 0 ? [{ label: msg("Move up"), onSelect: () => move(card.id, column.id, i - 1) }] : []),
            ...(i < column.cards.length - 1 ? [{ label: msg("Move down"), onSelect: () => move(card.id, column.id, i + 1) }] : []),
            ...state.filter((c) => c !== column).map((c) => ({ label: msg("Move to {column}", { column: c.title }), onSelect: () => move(card.id, c.id) })),
          ];
          const menu = OverflowMenu({ items, label: msg("Move {name}", { name: card.title }), size: "sm" });
          menus.push(menu);
          return h("li", { class: "vui-kanban__card", "data-card": card.id },
            h("span", { class: "vui-kanban__grip", "aria-hidden": "true" }, AppIcon({ name: "grip" })),
            h("div", { class: "vui-kanban__text" }, h("p", { class: "vui-kanban__name" }, card.title), card.description ? h("p", { class: "vui-kanban__desc" }, card.description) : null), menu);
        })));
    }));
  }
  let drag = null;
  listen(disposer, board, "pointerdown", (event) => {
    const card = event.target.closest("[data-card]");
    // A finger scrolls the board; only the grip (touch-action: none) starts a drag. A mouse or pen may drag the whole card.
    if (!card || event.button > 0 || (event.pointerType === "touch" && !event.target.closest(".vui-kanban__grip")) || event.target.closest("button")) return;
    event.preventDefault();
    card.setPointerCapture?.(event.pointerId);
    drag = { card, x: event.clientX, y: event.clientY, moved: false };
  });
  listen(disposer, board, "pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.moved ||= Math.hypot(dx, dy) > 4;
    if (!drag.moved) return;
    drag.card.setAttribute("data-dragging", "");
    drag.card.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (event) => {
    if (!drag) return;
    const { card, moved } = drag;
    drag = null;
    card.removeAttribute("data-dragging");
    card.style.transform = "";
    if (!moved || event.type === "pointercancel") return;
    const column = [...board.children].find((c) => { const r = c.getBoundingClientRect(); return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom; });
    if (!column) return;
    const others = [...column.querySelectorAll("[data-card]")].filter((c) => c !== card);
    const index = others.findIndex((c) => { const r = c.getBoundingClientRect(); return event.clientY < r.top + r.height / 2; });
    move(card.dataset.card, column.dataset.column, index < 0 ? others.length : index, false);
  };
  listen(disposer, board, "pointerup", end);
  listen(disposer, board, "pointercancel", end);
  disposer.add(() => menus.forEach((m) => m.destroy()));
  render();
  return defineComponent(root, "kanban", disposer, { moveCard: (cardId, to, index) => move(cardId, to, index, false), getColumns: () => state.map((c) => ({ id: c.id, cards: c.cards.map((x) => x.id) })) });
}
