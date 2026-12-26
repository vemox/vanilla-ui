/** A list of things to play, with the order logic (repeat, shuffle) and reordering by pointer or keyboard. */
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { moveItem, startDrag } from "../../core/drag.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clock } from "./media-core.js";
import { mediaUrl } from "./media-url.js";

export const REPEAT_MODES = Object.freeze(["off", "all", "one"]);

/**
 * @param {{ label: string, items?: { id: string, title: string, artist?: string, duration?: number, artwork?: string }[], current?: string,
 *   repeat?: "off"|"all"|"one", shuffle?: boolean, reorderable?: boolean, removable?: boolean, random?: () => number,
 *   onSelect?: (item: any, index: number) => void, onReorder?: (items: any[]) => void, onRemove?: (item: any) => void, className?: string }} options
 */
export function MediaQueue(options) {
  const props = withDefaults({ items: [], repeat: "off", shuffle: false, reorderable: true, removable: true, random: Math.random }, options);
  warnUnless(props.label, "MediaQueue needs a `label`");
  const disposer = new Disposer();
  let items = [...props.items];
  let current = props.current ?? null;
  let repeat = props.repeat;
  let shuffle = props.shuffle;
  let order = []; // ids in playing order when shuffling
  const list = h("ol", { class: "vui-queue__list", "aria-label": props.label });
  const status = h("p", { class: "ui:sr-only", role: "status" });
  const empty = h("p", { class: "vui-queue__empty" }, msg("The queue is empty"));
  const root = h("div", { class: ["vui-queue", props.className] }, list, empty, status);

  const indexOf = (id) => items.findIndex((item) => item.id === id);
  function reshuffle() {
    const ids = items.map((item) => item.id).filter((id) => id !== current);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(props.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    order = current != null && indexOf(current) >= 0 ? [current, ...ids] : ids;
  }
  function render() {
    const focused = list.contains(document.activeElement) ? [document.activeElement.closest("li").dataset.id, document.activeElement.dataset.act] : null;
    list.replaceChildren(...items.map((item) => {
      const active = item.id === current;
      const art = item.artwork && mediaUrl(item.artwork) ? h("img", { class: "vui-queue__art", src: item.artwork, alt: "", loading: "lazy" }) : h("span", { class: "vui-queue__art" }, AppIcon({ name: active ? "activity" : "play" }));
      const small = (act, label, icon) => h("button", { type: "button", class: "vui-queue__button", "data-act": act, "aria-label": `${label}: ${item.title}`, title: label }, AppIcon({ name: icon }));
      return h("li", { class: "vui-queue__item", "data-id": item.id, "aria-current": active ? "true" : null },
        props.reorderable ? small("move", msg("Reorder"), "grip") : null,
        h("button", { type: "button", class: "vui-queue__play", "data-act": "play" }, art,
          h("span", { class: "vui-queue__text" }, h("span", { class: "vui-queue__title" }, item.title), item.artist ? h("span", { class: "vui-queue__artist" }, item.artist) : null),
          item.duration ? h("span", { class: "vui-queue__time" }, clock(item.duration)) : null),
        props.removable ? small("remove", msg("Remove"), "close") : null);
    }));
    empty.hidden = items.length > 0;
    if (focused) {
      const row = [...list.children].find((li) => li.dataset.id === focused[0]);
      row?.querySelector(`[data-act="${focused[1]}"]`)?.focus();
    }
  }
  function move(from, to) {
    const target = Math.max(0, Math.min(items.length - 1, to));
    if (from === target || from < 0) return;
    const item = items[from];
    items = moveItem(items, from, target);
    render();
    status.textContent = msg("{name} moved. Position {n} of {total}.", { name: item.title, n: target + 1, total: items.length });
    props.onReorder?.([...items]);
  }
  function remove(id) {
    const index = indexOf(id);
    if (index < 0) return;
    const [item] = items.splice(index, 1);
    order = order.filter((x) => x !== id);
    const hadFocus = list.contains(document.activeElement);
    render();
    if (hadFocus) list.children[Math.min(index, items.length - 1)]?.querySelector('[data-act="play"]').focus();
    props.onRemove?.(item);
  }
  /**
   * The item `step` places away in playing order. `auto` is true when a track finished by itself, which is the only
   * time "repeat one" repeats.
   */
  function step(direction, auto = false) {
    if (!items.length) return null;
    if (auto && repeat === "one" && current != null) return items[indexOf(current)] ?? null;
    const ids = shuffle ? order : items.map((item) => item.id);
    let at = ids.indexOf(current) + direction;
    if (ids.indexOf(current) < 0) at = direction > 0 ? 0 : ids.length - 1;
    if (at < 0 || at >= ids.length) {
      if (repeat !== "all") return null;
      at = (at + ids.length) % ids.length;
    }
    return items[indexOf(ids[at])] ?? null;
  }
  function setCurrent(id) {
    current = indexOf(id) >= 0 ? id : null;
    if (shuffle && !order.includes(current)) reshuffle();
    render();
  }

  listen(disposer, list, "click", (event) => {
    const button = /** @type {HTMLElement|null} */ (/** @type {Element} */ (event.target).closest("[data-act]"));
    if (!button) return;
    const id = button.closest("li").dataset.id;
    if (button.dataset.act === "remove") return remove(id);
    if (button.dataset.act !== "play") return;
    setCurrent(id);
    props.onSelect?.(items[indexOf(id)], indexOf(id));
  });
  listen(disposer, list, "keydown", (event) => {
    if (!props.reorderable || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    const button = /** @type {HTMLElement} */ (event.target);
    // the grip moves with plain arrows; anywhere else in the row needs Alt
    if (button.dataset.act !== "move" && !event.altKey) return;
    event.preventDefault();
    const index = indexOf(button.closest("li").dataset.id);
    move(index, index + (event.key === "ArrowUp" ? -1 : 1));
  });
  listen(disposer, list, "pointerdown", (event) => {
    const grip = /** @type {Element} */ (event.target).closest('[data-act="move"]');
    if (!grip) return;
    event.preventDefault();
    const row = grip.closest("li");
    const from = indexOf(row.dataset.id);
    let to = from;
    startDrag(event, {
      container: list,
      onStart: () => row.setAttribute("data-lifted", ""),
      onMove: ({ y }) => {
        const others = [...list.children].filter((li) => li !== row);
        const at = others.findIndex((li) => { const box = li.getBoundingClientRect(); return y < box.top + box.height / 2; });
        to = at < 0 ? others.length : at;
        if (list.children[to] !== row) list.insertBefore(row, others[to] ?? null);
      },
      onDrop: () => { row.removeAttribute("data-lifted"); if (to === from) render(); else move(from, to); },
      onCancel: () => render(),
    });
  });
  if (shuffle) reshuffle();
  render();

  return defineComponent(root, "media-queue", disposer, {
    getItems: () => [...items],
    setItems(next) {
      items = [...next];
      if (indexOf(current) < 0) current = null;
      if (shuffle) reshuffle();
      render();
    },
    add(item) {
      items.push(item);
      if (shuffle) order.push(item.id);
      render();
    },
    remove,
    move,
    getCurrent: () => (indexOf(current) >= 0 ? items[indexOf(current)] : null),
    setCurrent,
    peek: step,
    next(auto = false) {
      const item = step(1, auto);
      if (item) setCurrent(item.id);
      return item;
    },
    previous() {
      const item = step(-1);
      if (item) setCurrent(item.id);
      return item;
    },
    getRepeat: () => repeat,
    setRepeat(mode) {
      if (REPEAT_MODES.includes(mode)) repeat = mode;
    },
    getShuffle: () => shuffle,
    setShuffle(value) {
      shuffle = Boolean(value);
      if (shuffle) reshuffle();
    },
  });
}
