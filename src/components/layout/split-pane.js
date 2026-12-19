import { h, uid } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { content } from "./layout-shared.js";

/**
 * Two resizable panes with a keyboard-operable separator. `value` is the first pane's share in percent.
 * Arrows step, Home/End jump to the limits, pointer drag resizes.
 * @param {{ start?: any, end?: any, orientation?: "horizontal"|"vertical", value?: number, min?: number, max?: number, step?: number, label?: string, onChange?: (value: number) => void, height?: string, className?: string }} [options]
 */
export function SplitPane({ start, end, orientation = "horizontal", value = 50, min = 15, max = 85, step = 2, label = msg("Resize panes"), onChange, height = "16rem", className } = {}) {
  const disposer = new Disposer();
  const horizontal = orientation === "horizontal";
  const id = uid("split");
  const first = content(h("div", { id, class: "vui-split__pane" }), start);
  const second = content(h("div", { class: "vui-split__pane" }), end);
  const separator = h("div", { role: "separator", tabindex: "0", class: "vui-split__handle", "aria-label": label, "aria-controls": id,
    "aria-orientation": horizontal ? "vertical" : "horizontal", "aria-valuemin": String(min), "aria-valuemax": String(max) });
  const root = h("div", { class: ["vui-split", className], "data-orientation": orientation, style: { height } }, first, separator, second);
  let size = 0;
  function setValue(next, notify = false) {
    size = clamp(Math.round(next * 10) / 10, min, max);
    root.style.setProperty("--vui-split", `${size}%`);
    separator.setAttribute("aria-valuenow", String(Math.round(size)));
    if (notify) onChange?.(size);
  }
  listen(disposer, separator, "keydown", (event) => {
    const rtl = horizontal && getComputedStyle(root).direction === "rtl";
    const back = horizontal ? (rtl ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
    const forward = horizontal ? (rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    const next = event.key === back ? size - step : event.key === forward ? size + step : event.key === "Home" ? min : event.key === "End" ? max : null;
    if (next === null) return;
    event.preventDefault();
    setValue(next, true);
  });
  listen(disposer, separator, "pointerdown", (event) => {
    event.preventDefault();
    separator.setPointerCapture?.(event.pointerId);
    separator.focus();
    separator.dataset.dragging = "true";
  });
  listen(disposer, separator, "pointermove", (event) => {
    if (separator.dataset.dragging !== "true") return;
    const box = root.getBoundingClientRect();
    let share = horizontal ? (event.clientX - box.left) / box.width : (event.clientY - box.top) / box.height;
    if (horizontal && getComputedStyle(root).direction === "rtl") share = 1 - share;
    setValue(share * 100, true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(disposer, separator, type, () => { delete separator.dataset.dragging; });
  setValue(value);
  return defineComponent(root, "split-pane", disposer, { getValue: () => size, setValue: (v) => setValue(v) });
}
