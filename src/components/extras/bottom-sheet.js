import { cx, h } from "../../core/element.js";
import { Drawer } from "../overlays/modal.js";

/**
 * Panel that slides up from the bottom. Drag the handle down to dismiss it; Escape, the close button and the backdrop work too.
 * Takes the options of `Drawer`.
 * @param {Object} [options]
 */
export function BottomSheet(options = {}) {
  const sheet = Drawer({ ...options, side: "bottom", className: cx("vui-sheet", options.className) });
  const panel = sheet.dialog.querySelector(".vui-dialog__panel");
  const handle = h("div", { class: "vui-sheet__handle", "aria-hidden": "true" });
  panel.prepend(handle);
  // listeners sit on the sheet's own handle, so they go when the sheet is destroyed
  let drag = null;
  handle.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    handle.setPointerCapture?.(event.pointerId);
    drag = { y: event.clientY, at: event.timeStamp, distance: 0 };
    sheet.dialog.setAttribute("data-dragging", "");
  });
  handle.addEventListener("pointermove", (event) => {
    if (!drag) return;
    drag.distance = Math.max(0, event.clientY - drag.y);
    sheet.dialog.style.translate = `0 ${drag.distance}px`;
  });
  const end = (event) => {
    if (!drag) return;
    const { distance, at } = drag;
    drag = null;
    sheet.dialog.removeAttribute("data-dragging");
    sheet.dialog.style.translate = "";
    const flick = distance > 40 && distance / Math.max(1, event.timeStamp - at) > 0.5;
    if (event.type === "pointerup" && (flick || distance > sheet.dialog.offsetHeight * 0.35)) sheet.close("swipe");
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  sheet.setAttribute("data-vui", "bottom-sheet");
  return sheet;
}
