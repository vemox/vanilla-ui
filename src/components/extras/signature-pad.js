import { h, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { formControl } from "../inputs/form-control.js";
import { groupFor, named } from "./inputs-shared.js";

/**
 * Signature field. Draw with a pointer, or type a name instead (the keyboard route). The value is a PNG data URL, or "".
 * @param {{ label: string, name?: string, required?: boolean, height?: number, onChange?: (dataUrl: string) => void }} options
 */
export function SignaturePad(options = {}) {
  const props = withDefaults({ height: 160 }, options);
  named(props, "SignaturePad");
  const disposer = new Disposer();
  const canvas = h("canvas", { class: "vui-signature__canvas", role: "img", "aria-label": `${props.label ?? props.ariaLabel}: drawing area, empty` });
  canvas.width = 600;
  canvas.height = props.height;
  canvas.style.height = `${props.height}px`;
  const typed = h("input", { type: "text", class: "vui-control vui-control--text", "aria-label": msg("Or type your name"), placeholder: msg("Or type your name") });
  const clear = h("button", { type: "button", class: "vui-textbutton" }, msg("Clear"));
  const hidden = h("input", { type: "hidden", name: props.name });
  const { root, messages } = groupFor(props, "signature", "vui-signature", canvas, h("div", { class: "vui-row" }, typed, clear), hidden);
  const context = () => canvas.getContext("2d");
  const ink = () => getComputedStyle(canvas).color || "#000";
  let drawing = null;
  let data = "";
  /** Match the bitmap to the size on screen (times the pixel density), so strokes stay sharp. Only while empty: resizing clears it. */
  function fit() {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 3);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round((canvas.clientHeight || props.height) * ratio);
    if (!data && width && (canvas.width !== width || canvas.height !== height)) { canvas.width = width; canvas.height = height; }
    return canvas.clientWidth ? canvas.width / canvas.clientWidth : 1;
  }
  const form = formControl({ props, name: "signature-pad", root, control: typed, disposer, messages, fallback: "",
    render: (value) => {
      hidden.value = value;
      canvas.setAttribute("aria-label", `${props.label ?? props.ariaLabel}: drawing area, ${value ? "signed" : "empty"}`);
      if (value === data) return;
      data = value;
      context()?.clearRect(0, 0, canvas.width, canvas.height);
      if (!value) { typed.value = ""; return; }
      const image = new Image();
      image.onload = () => { if (data === value) { const scale = Math.min(canvas.width / image.width, canvas.height / image.height, 1); context()?.drawImage(image, 0, 0, image.width * scale, image.height * scale); } };
      image.src = value;
    } });
  const publish = (event, empty = false) => { data = empty ? "" : canvas.toDataURL("image/png"); form.commit(data, event); };
  const point = (event) => {
    const r = canvas.getBoundingClientRect();
    return [(event.clientX - r.left) * (canvas.width / (r.width || 1)), (event.clientY - r.top) * (canvas.height / (r.height || 1))];
  };
  listen(disposer, canvas, "pointerdown", (event) => {
    const ctx = context();
    if (!ctx || event.button > 0 || props.disabled) return;
    canvas.setPointerCapture?.(event.pointerId);
    drawing = event.pointerId;
    Object.assign(ctx, { lineWidth: 2 * fit(), lineCap: "round", lineJoin: "round", strokeStyle: ink() });
    ctx.beginPath();
    ctx.moveTo(...point(event));
    ctx.lineTo(...point(event));
    ctx.stroke();
  });
  listen(disposer, canvas, "pointermove", (event) => {
    if (drawing !== event.pointerId) return;
    const ctx = context();
    ctx.lineTo(...point(event));
    ctx.stroke();
  });
  const end = (event) => { if (drawing !== event.pointerId) return; drawing = null; publish(event); };
  listen(disposer, canvas, "pointerup", end);
  listen(disposer, canvas, "pointercancel", end);
  listen(disposer, typed, "input", (event) => {
    const ctx = context();
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = fit();
    Object.assign(ctx, { fillStyle: ink(), font: `italic ${Math.round(40 * scale)}px cursive`, textBaseline: "middle" });
    ctx.fillText(typed.value, 16 * scale, canvas.height / 2, canvas.width - 32 * scale);
    publish(event, !typed.value.trim());
  });
  listen(disposer, clear, "click", (event) => { context()?.clearRect(0, 0, canvas.width, canvas.height); typed.value = ""; publish(event, true); });
  return form.element;
}
