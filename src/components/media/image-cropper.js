/** Crop, rotate and flip a picture in the browser, and export the result through a canvas. */
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { startDrag } from "../../core/drag.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { toolButton } from "../developer/toolkit.js";
import { mediaUrl } from "./media-url.js";

/**
 * All geometry is in pixels of the turned picture. @typedef {{ x: number, y: number, width: number, height: number }} Rect
 */

/** The largest centred rectangle of the given aspect (width / height); the whole picture without one. */
export function fitRect(width, height, aspect) {
  let w = width;
  let h_ = height;
  if (aspect) {
    if (width / height > aspect) w = height * aspect;
    else h_ = width / aspect;
  }
  return { x: (width - w) / 2, y: (height - h_) / 2, width: w, height: h_ };
}

export function moveRect(rect, dx, dy, width, height) {
  return { ...rect, x: clamp(rect.x + dx, 0, width - rect.width), y: clamp(rect.y + dy, 0, height - rect.height) };
}

/** Drag a side or corner ("n", "se", …) by (dx, dy), keeping inside the picture and, if given, the aspect. */
export function resizeRect(rect, handle, dx, dy, width, height, aspect, min = 16) {
  let { x: left, y: top } = rect;
  let right = left + rect.width;
  let bottom = top + rect.height;
  if (handle.includes("w")) left = clamp(left + dx, 0, right - min);
  if (handle.includes("e")) right = clamp(right + dx, left + min, width);
  if (handle.includes("n")) top = clamp(top + dy, 0, bottom - min);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + min, height);
  if (!aspect) return { x: left, y: top, width: right - left, height: bottom - top };
  // the dragged axis leads; the other follows, growing away from the fixed side or around the middle
  const horizontal = /[ew]/.test(handle);
  let w = horizontal ? right - left : (bottom - top) * aspect;
  let hh = w / aspect;
  const fixedX = handle.includes("w") ? rect.x + rect.width : handle.includes("e") ? rect.x : rect.x + rect.width / 2;
  const fixedY = handle.includes("n") ? rect.y + rect.height : handle.includes("s") ? rect.y : rect.y + rect.height / 2;
  const roomX = handle.includes("w") ? fixedX : handle.includes("e") ? width - fixedX : 2 * Math.min(fixedX, width - fixedX);
  const roomY = handle.includes("n") ? fixedY : handle.includes("s") ? height - fixedY : 2 * Math.min(fixedY, height - fixedY);
  const scale = Math.min(1, roomX / w, roomY / hh);
  w *= scale;
  hh *= scale;
  return {
    x: handle.includes("w") ? fixedX - w : handle.includes("e") ? fixedX : fixedX - w / 2,
    y: handle.includes("n") ? fixedY - hh : handle.includes("s") ? fixedY : fixedY - hh / 2,
    width: w,
    height: hh,
  };
}

const HANDLES = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

/**
 * @param {{ label: string, src: string|Blob, aspect?: number|null, presets?: { label: string, value: number|null }[],
 *   output?: { type?: string, quality?: number, maxSize?: number }, crossOrigin?: "anonymous"|"use-credentials",
 *   onChange?: (state: { rect: any, rotate: number, flipX: boolean, flipY: boolean }) => void,
 *   onError?: (message: string) => void, className?: string }} options
 */
export function ImageCropper(options) {
  const props = withDefaults({ aspect: null, presets: [{ label: msg("Free"), value: null }, { label: "1:1", value: 1 }, { label: "4:3", value: 4 / 3 }, { label: "16:9", value: 16 / 9 }], output: {} }, options);
  warnUnless(props.label, "ImageCropper needs a `label`");
  const disposer = new Disposer();
  let aspect = props.aspect;
  let rotate = 0;
  let flipX = false;
  let flipY = false;
  let rect = { x: 0, y: 0, width: 0, height: 0 };
  let zoom = 1;
  let objectUrl = null;
  let ready = false;
  const image = new Image();
  if (props.crossOrigin) image.crossOrigin = props.crossOrigin;

  const canvas = h("canvas", { class: "vui-crop__canvas", "aria-hidden": "true" });
  const box = h("div", { class: "vui-crop__box", role: "group", tabindex: "0", "aria-label": msg("Crop area. Arrow keys move it, Shift with an arrow resizes it.") },
    HANDLES.map((handle) => h("span", { class: "vui-crop__handle", "data-handle": handle, "aria-hidden": "true" })));
  const surface = h("div", { class: "vui-crop__surface" }, canvas, box);
  const stage = h("div", { class: "vui-crop__stage" }, surface);
  const preview = h("canvas", { class: "vui-crop__preview", role: "img", "aria-label": msg("Preview of the crop") });
  const size = h("p", { class: "vui-crop__size", role: "status" }, msg("Loading picture…"));
  const presetButtons = props.presets.map((preset) => {
    const button = h("button", { type: "button", class: "vui-crop__preset", "aria-pressed": String(preset.value === aspect) }, preset.label);
    listen(disposer, button, "click", () => setAspect(preset.value));
    return button;
  });
  const zoomInput = h("input", { type: "range", class: "vui-crop__zoom", min: "1", max: "4", step: "0.1", value: "1", "aria-label": msg("Zoom") });
  const tool = (action, label, icon, run) => toolButton(disposer, { action, label, icon, run });
  const root = h("div", { class: ["vui-crop", props.className], role: "group", "aria-label": props.label },
    h("div", { class: "vui-crop__bar" },
      h("div", { class: "vui-crop__presets", role: "group", "aria-label": msg("Aspect ratio") }, presetButtons),
      h("span", { class: "vui-crop__spacer" }),
      tool("rotate-left", msg("Rotate left"), "rotate-ccw", () => turn(-90)),
      tool("rotate-right", msg("Rotate right"), "rotate-cw", () => turn(90)),
      tool("flip-x", msg("Flip horizontally"), "flip-horizontal", () => flip("x")),
      tool("flip-y", msg("Flip vertically"), "flip-vertical", () => flip("y")),
      tool("reset", msg("Reset"), "refresh", () => reset())),
    h("div", { class: "vui-crop__main" }, stage, h("div", { class: "vui-crop__side" }, preview, size, h("label", { class: "vui-crop__zoomrow" }, h("span", {}, msg("Zoom")), zoomInput))));

  const turned = () => (rotate % 180 ? { width: image.naturalHeight, height: image.naturalWidth } : { width: image.naturalWidth, height: image.naturalHeight });

  /** Draw the picture, turned and flipped, onto a context of the given size. */
  function draw(context, width, height) {
    const quarter = rotate % 180 !== 0;
    context.save();
    context.translate(width / 2, height / 2);
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.rotate((rotate * Math.PI) / 180);
    const w = quarter ? height : width;
    const hh = quarter ? width : height;
    context.drawImage(image, -w / 2, -hh / 2, w, hh);
    context.restore();
  }
  function paintPicture() {
    const { width, height } = turned();
    const scale = Math.min(1, 1600 / Math.max(width, height)); // a working copy; export uses the original
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (context) draw(context, canvas.width, canvas.height);
    surface.style.aspectRatio = `${width} / ${height}`;
    surface.style.setProperty("--vui-crop-ratio", String(width / height));
  }
  function paintPreview() {
    const context = preview.getContext("2d");
    if (!context || !ready) return;
    const { width } = turned();
    const scale = canvas.width / width;
    preview.width = 240;
    preview.height = Math.max(1, Math.round((240 * rect.height) / rect.width));
    context.clearRect(0, 0, preview.width, preview.height);
    context.drawImage(canvas, rect.x * scale, rect.y * scale, rect.width * scale, rect.height * scale, 0, 0, preview.width, preview.height);
  }
  function paintBox() {
    const { width, height } = turned();
    if (!width) return;
    Object.assign(box.style, { left: `${(rect.x / width) * 100}%`, top: `${(rect.y / height) * 100}%`, width: `${(rect.width / width) * 100}%`, height: `${(rect.height / height) * 100}%` });
    const out = outputSize();
    size.textContent = msg("{width} × {height} pixels", { width: out.width, height: out.height });
    paintPreview();
  }
  const state = () => ({ rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }, rotate, flipX, flipY });
  const notify = () => { paintBox(); props.onChange?.(state()); };
  function setRect(next) {
    const { width, height } = turned();
    const w = clamp(next.width ?? rect.width, 1, width);
    const hh = clamp(next.height ?? rect.height, 1, height);
    rect = { width: w, height: hh, x: clamp(next.x ?? rect.x, 0, width - w), y: clamp(next.y ?? rect.y, 0, height - hh) };
    notify();
  }
  const fit = () => {
    const { width, height } = turned();
    rect = fitRect(width, height, aspect);
  };
  function setAspect(value) {
    aspect = value;
    presetButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(props.presets[i].value === value)));
    if (!ready) return;
    fit();
    notify();
  }
  function turn(degrees) {
    if (!ready) return;
    // after one mirror, a screen-clockwise turn is the other way round inside
    rotate = (rotate + (flipX !== flipY ? -degrees : degrees) + 360) % 360;
    paintPicture();
    fit();
    notify();
  }
  function flip(axis) {
    if (!ready) return;
    const { width, height } = turned();
    if (axis === "x") { flipX = !flipX; rect.x = width - rect.x - rect.width; }
    else { flipY = !flipY; rect.y = height - rect.y - rect.height; }
    paintPicture();
    notify();
  }
  function setZoom(value) {
    zoom = clamp(value, 1, 4);
    zoomInput.value = String(zoom);
    surface.style.setProperty("--vui-crop-zoom", String(zoom));
  }
  function reset() {
    rotate = 0;
    flipX = flipY = false;
    setZoom(1);
    if (!ready) return;
    paintPicture();
    fit();
    notify();
  }
  function outputSize() {
    const scale = props.output.maxSize ? Math.min(1, props.output.maxSize / Math.max(rect.width, rect.height)) : 1;
    return { width: Math.max(1, Math.round(rect.width * scale)), height: Math.max(1, Math.round(rect.height * scale)) };
  }
  /** The crop at full resolution. Rejects for a picture from another origin that may not be read. */
  function toBlob({ type = props.output.type ?? "image/png", quality = props.output.quality } = {}) {
    return new Promise((resolve, reject) => {
      if (!ready) return reject(new Error(msg("no picture is loaded yet")));
      const full = turned();
      const whole = h("canvas", { width: full.width, height: full.height });
      draw(whole.getContext("2d"), full.width, full.height);
      const out = outputSize();
      const target = h("canvas", { width: out.width, height: out.height });
      target.getContext("2d").drawImage(whole, rect.x, rect.y, rect.width, rect.height, 0, 0, out.width, out.height);
      target.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(msg("the browser refused")))), type, quality);
    });
  }
  function fail(message) {
    ready = false;
    size.textContent = message;
    root.setAttribute("data-error", "");
    props.onError?.(message);
  }
  function load(source) {
    ready = false;
    root.removeAttribute("data-error");
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    if (!source) return fail(msg("No picture chosen."));
    objectUrl = typeof source === "string" ? null : URL.createObjectURL(source);
    const url = objectUrl ?? (mediaUrl(source) ? source : null);
    if (!url) return fail(msg("This picture address is not allowed."));
    size.textContent = msg("Loading picture…");
    image.src = url;
  }

  listen(disposer, image, "load", () => {
    ready = true;
    rotate = 0;
    flipX = flipY = false;
    paintPicture();
    fit();
    notify();
  });
  listen(disposer, image, "error", () => fail(msg("This picture could not be loaded.")));
  listen(disposer, box, "pointerdown", (event) => {
    if (event.button > 0 || !ready) return;
    event.preventDefault();
    box.focus({ preventScroll: true });
    const handle = /** @type {Element} */ (event.target).getAttribute("data-handle");
    const start = { ...rect };
    const origin = { x: event.clientX, y: event.clientY };
    startDrag(event, {
      threshold: 1, container: stage,
      onMove: ({ x, y }) => {
        const { width, height } = turned();
        const scale = width / surface.getBoundingClientRect().width;
        const dx = (x - origin.x) * scale;
        const dy = (y - origin.y) * scale;
        rect = handle ? resizeRect(start, handle, dx, dy, width, height, aspect) : moveRect(start, dx, dy, width, height);
        paintBox();
      },
      onDrop: () => notify(),
      onCancel: () => { rect = start; paintBox(); },
    });
  });
  listen(disposer, box, "keydown", (event) => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction || !ready) return;
    event.preventDefault();
    const { width, height } = turned();
    const step = Math.max(1, Math.round(Math.max(width, height) / (event.altKey ? 1000 : 100)));
    const [dx, dy] = direction.map((d) => d * step);
    rect = event.shiftKey ? resizeRect(rect, dx ? "e" : "s", dx, dy, width, height, aspect) : moveRect(rect, dx, dy, width, height);
    notify();
  });
  listen(disposer, zoomInput, "input", () => setZoom(Number(zoomInput.value)));
  disposer.add(() => {
    image.src = "";
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  });
  load(props.src);

  return defineComponent(root, "image-cropper", disposer, {
    getState: state,
    setRect,
    setAspect,
    rotate: turn,
    flip,
    setZoom,
    reset,
    toBlob,
    setSource: load,
  });
}
