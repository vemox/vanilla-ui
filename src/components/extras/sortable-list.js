import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Reorderable list. Drag the handle, or focus it and press Space, then the arrow keys; Space drops, Escape puts it back.
 * @param {{ label: string, items: {id: string, label: string}[], onReorder?: (ids: string[]) => void }} options
 */
export function SortableList({ label, items = [], onReorder } = {}) {
  items ??= [];
  assertProp(label, "SortableList needs a `label`");
  const disposer = new Disposer();
  const status = h("p", { role: "status", class: "ui:sr-only" });
  const list = h("ol", { class: "vui-sortable__list", "aria-label": label });
  const root = h("div", { class: "vui-sortable" }, list, status);
  const rows = items.map((item) => h("li", { class: "vui-sortable__row", "data-id": item.id },
    h("button", { type: "button", class: "vui-sortable__handle", "aria-label": msg("Reorder {name}", { name: item.label }), "aria-pressed": "false" }, AppIcon({ name: "grip" })),
    h("span", {}, item.label)));
  list.append(...rows);
  const order = () => [...list.children].map((li) => li.dataset.id);
  const nameOf = (li) => li.lastElementChild.textContent;
  let lifted = null;
  let before = null;
  let dragging = null;
  const say = (li, template) => { status.textContent = msg(template, { name: nameOf(li), n: [...list.children].indexOf(li) + 1, total: list.children.length }); };
  const changed = (from) => { if (from && from.join("\u0000") !== order().join("\u0000")) onReorder?.(order()); };
  function place(li, index) {
    const others = [...list.children].filter((x) => x !== li);
    const focused = document.activeElement;
    list.insertBefore(li, others[Math.max(0, index)] ?? null);
    if (li.contains(focused)) focused.focus();
  }
  function drop(cancel) {
    const li = lifted;
    if (!li) return;
    lifted = null;
    li.removeAttribute("data-lifted");
    li.firstElementChild.setAttribute("aria-pressed", "false");
    if (cancel) { before.map((id) => rows.find((r) => r.dataset.id === id)).forEach((r) => list.append(r)); li.firstElementChild.focus(); say(li, "{name} put back. Position {n} of {total}."); }
    else { say(li, "{name} dropped. Position {n} of {total}."); changed(before); }
  }
  listen(disposer, list, "keydown", (event) => {
    const handle = event.target.closest(".vui-sortable__handle");
    if (!handle) return;
    const li = handle.parentElement;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (lifted) return drop(false);
      lifted = li;
      before = order();
      li.setAttribute("data-lifted", "");
      handle.setAttribute("aria-pressed", "true");
      say(li, "{name} lifted. Use the arrow keys. Position {n} of {total}.");
    } else if (lifted && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      place(li, [...list.children].indexOf(li) + (event.key === "ArrowUp" ? -1 : 1));
      say(li, "{name} moved. Position {n} of {total}.");
    } else if (lifted && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); drop(true); }
  });
  listen(disposer, list, "focusout", (event) => { if (lifted && !dragging && event.target.closest("li") === lifted) queueMicrotask(() => { if (lifted && !lifted.contains(document.activeElement)) drop(false); }); });
  listen(disposer, list, "pointerdown", (event) => {
    const handle = event.target.closest(".vui-sortable__handle");
    if (!handle || event.button > 0) return;
    event.preventDefault();
    drop(false);
    handle.setPointerCapture?.(event.pointerId);
    dragging = { li: handle.parentElement, from: order() };
    dragging.li.setAttribute("data-lifted", "");
  });
  listen(disposer, list, "pointermove", (event) => {
    if (!dragging) return;
    const others = [...list.children].filter((x) => x !== dragging.li);
    const index = others.findIndex((x) => { const r = x.getBoundingClientRect(); return event.clientY < r.top + r.height / 2; });
    place(dragging.li, index < 0 ? others.length : index);
  });
  const release = () => {
    if (!dragging) return;
    const { li, from } = dragging;
    dragging = null;
    li.removeAttribute("data-lifted");
    say(li, "{name} dropped. Position {n} of {total}.");
    changed(from);
  };
  listen(disposer, list, "pointerup", release);
  listen(disposer, list, "pointercancel", release);
  return defineComponent(root, "sortable-list", disposer, { getOrder: order });
}
