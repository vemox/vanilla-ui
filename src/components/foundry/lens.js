import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { mediaUrl } from "../media/media-url.js";

/**
 * A round magnifier over an image. Move the pointer over it, or focus it and use the arrow keys (Shift for bigger steps); Escape hides
 * the lens. The disc holds a second copy of the same image, scaled with a transform: no canvas, nothing re-encoded. The image keeps
 * its alt text; the lens itself is decorative.
 * @param {{ src: string, alt: string, zoom?: number, size?: number, className?: string }} options `size` is the disc diameter in px (default 160).
 */
export function Lens(options) {
  const props = withDefaults({ zoom: 2.5, size: 160 }, options);
  warnUnless(typeof props.alt === "string", "Lens needs `alt` text for its image");
  const disposer = new Disposer();
  const id = uid("lens");
  const src = mediaUrl(props.src);
  const image = h("img", { class: "vui-lens__img", src, alt: props.alt ?? "", draggable: "false", decoding: "async" });
  const copy = h("img", { class: "vui-lens__copy", src, alt: "", draggable: "false", decoding: "async" });
  const disc = h("div", { class: "vui-lens__disc", "aria-hidden": "true", hidden: true }, copy);
  const hint = h("span", { id: `${id}-hint`, class: "ui:sr-only" }, msg("Arrow keys move the magnifier, Escape hides it."));
  const root = h("div", { class: ["vui-lens", props.className].filter(Boolean).join(" "), tabindex: "0", role: "group",
    "aria-label": msg("Magnifier: {alt}", { alt: props.alt ?? "" }), "aria-describedby": hint.id }, image, disc, hint);
  root.style.setProperty("--vui-lens-size", `${props.size}px`);
  let at = { x: 0.5, y: 0.5 };

  /** Put the disc centre at a point of the image, as fractions 0-1 of its size. */
  function place(fx, fy) {
    at = { x: clamp(fx, 0, 1), y: clamp(fy, 0, 1) };
    const w = image.clientWidth;
    const hgt = image.clientHeight;
    const r = props.size / 2;
    disc.hidden = false;
    root.dataset.active = "true";
    disc.style.transform = `translate(${at.x * w - r}px, ${at.y * hgt - r}px)`;
    copy.style.width = `${w}px`;
    copy.style.height = `${hgt}px`;
    copy.style.transform = `translate(${r - at.x * w * props.zoom}px, ${r - at.y * hgt * props.zoom}px) scale(${props.zoom})`;
  }
  function hide() { disc.hidden = true; root.dataset.active = "false"; }
  listen(disposer, root, "pointermove", (event) => {
    if (event.pointerType === "touch" && !event.isPrimary) return;
    const box = image.getBoundingClientRect();
    if (!box.width) return;
    place((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  });
  listen(disposer, root, "pointerleave", () => { if (document.activeElement !== root) hide(); });
  listen(disposer, root, "focus", () => place(at.x, at.y));
  listen(disposer, root, "blur", hide);
  listen(disposer, root, "keydown", (event) => {
    const step = event.shiftKey ? 0.1 : 0.03;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (event.key === "Escape") { if (!disc.hidden) { event.preventDefault(); hide(); } return; }
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    place(at.x + move[0], at.y + move[1]); // arrows follow the picture, not the reading direction
  });
  return defineComponent(root, "lens", disposer, {
    image,
    /** Show the lens at a point (fractions 0-1); hide() removes it. */
    show: (x = 0.5, y = 0.5) => place(x, y),
    hide,
    /** Change zoom or size. */
    update(patch) {
      assignOptions(props, patch);
      root.style.setProperty("--vui-lens-size", `${props.size}px`);
      if (!disc.hidden) place(at.x, at.y);
    },
  });
}
