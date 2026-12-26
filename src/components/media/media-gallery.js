import { msg } from "../../core/i18n.js";
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Modal } from "../overlays/modal.js";
import { MediaPlayer } from "./media-player.js";
import { mediaUrl } from "./media-url.js";

/** @typedef {{ src: string, alt: string, type?: "image"|"video", thumbnail?: string, poster?: string, caption?: string }} GalleryItem */

/**
 * Thumbnail grid that opens a viewer with previous and next, arrow keys, swipe and captions.
 * - [options] label, items [{ src, alt, type, thumbnail, poster, caption }], onOpen(index)
 * @param {{ label: string, items?: GalleryItem[], onOpen?: (index: number) => void, className?: string }} options
 */
export function MediaGallery(options) {
  const props = withDefaults({ items: [] }, options);
  warnUnless(props.label, "MediaGallery needs a `label`");
  const disposer = new Disposer();
  const grid = h("ul", { class: "vui-gallery__grid", "aria-label": props.label });
  const root = h("div", { class: ["vui-gallery", props.className] }, grid);
  let items = [];
  let index = 0;
  let player = null;

  const stage = h("div", { class: "vui-gallery__stage" });
  const caption = h("p", { class: "vui-gallery__caption" });
  const count = h("span", { class: "vui-gallery__count", role: "status" });
  const nav = (label, icon, step) => {
    const button = h("button", { type: "button", class: "vui-gallery__nav", "aria-label": label, title: label }, AppIcon({ name: icon }));
    listen(disposer, button, "click", () => show(index + step));
    return button;
  };
  const previous = nav(msg("Previous"), "chevron-left", -1);
  const next = nav(msg("Next"), "chevron-right", 1);
  const viewer = h("div", { class: "vui-gallery__viewer" }, stage, caption, h("div", { class: "vui-gallery__bar" }, previous, count, next));
  const dialog = Modal({ title: props.label, size: "xl", children: viewer, onClose: () => clear() });
  disposer.add(() => { clear(); dialog.destroy(); });

  function clear() {
    player?.destroy();
    player = null;
    stage.replaceChildren();
  }
  function show(to) {
    if (!items.length) return;
    index = (to + items.length) % items.length;
    const item = items[index];
    clear();
    if (item.type === "video") {
      player = MediaPlayer({ label: item.alt, src: item.src, kind: "video", poster: item.poster });
      stage.append(player);
    } else stage.append(h("img", { class: "vui-gallery__image", src: mediaUrl(item.src) ?? "", alt: item.alt }));
    caption.textContent = item.caption ?? "";
    caption.hidden = !item.caption;
    count.textContent = msg("{current} of {count}", { current: index + 1, count: items.length });
    previous.disabled = next.disabled = items.length < 2;
  }
  function open(at = 0) {
    if (!items[at]) return;
    dialog.open();
    show(at);
    props.onOpen?.(at);
  }
  listen(disposer, dialog, "keydown", (event) => {
    if (/** @type {Element} */ (event.target).closest(".vui-player")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  let touch = null;
  listen(disposer, stage, "pointerdown", (event) => { touch = event.pointerType === "touch" ? event.clientX : null; });
  listen(disposer, stage, "pointerup", (event) => {
    if (touch !== null && Math.abs(event.clientX - touch) > 50) show(index + (event.clientX < touch ? 1 : -1));
    touch = null;
  });

  function setItems(list) {
    items = list.filter((item) => mediaUrl(item.src));
    grid.replaceChildren(...items.map((item, i) => {
      const thumbnail = mediaUrl(item.thumbnail ?? (item.type === "video" ? item.poster : item.src));
      const button = h("button", { type: "button", class: "vui-gallery__thumb", "data-index": String(i), "aria-label": item.type === "video" ? msg("Play video: {name}", { name: item.alt }) : msg("View: {name}", { name: item.alt }) },
        thumbnail ? h("img", { src: thumbnail, alt: "", loading: "lazy" }) : AppIcon({ name: "play" }),
        item.type === "video" ? h("span", { class: "vui-gallery__badge", "aria-hidden": "true" }, AppIcon({ name: "play" })) : null);
      return h("li", {}, button);
    }));
  }
  listen(disposer, grid, "click", (event) => {
    const button = /** @type {HTMLElement} */ (event.target).closest("[data-index]");
    if (button) open(Number(button.getAttribute("data-index")));
  });
  setItems(props.items);

  return defineComponent(root, "media-gallery", disposer, { setItems, open, close: () => dialog.close(), getIndex: () => index });
}
