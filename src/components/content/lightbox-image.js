import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { Modal } from "../overlays/modal.js";
import { make } from "./content-shared.js";

/**
 * Thumbnail that opens the full image in a modal.
 * @param {{ src: string, fullSrc?: string, alt: string, caption?: string, className?: string }} options
 */
export function LightboxImage({ src, fullSrc = src, alt, caption, className } = {}) {
  assertProp(src && alt, "LightboxImage needs `src` and `alt`");
  const disposer = new Disposer();
  const button = h("button", { type: "button", class: "vui-lightbox__trigger", "aria-label": msg("Enlarge image: {alt}", { alt }) }, h("img", { src, alt }));
  const root = h("figure", { class: ["vui-lightbox", className] }, button, caption ? h("figcaption", {}, caption) : null);
  let modal = null;
  listen(disposer, button, "click", () => {
    modal ??= Modal({ title: caption || alt, size: "xl", children: h("img", { src: fullSrc, alt, class: "vui-lightbox__full" }) });
    modal.open();
  });
  disposer.add(() => modal?.destroy());
  return make(root, "lightbox-image", { open: () => button.click(), close: () => modal?.close() }, disposer);
}
