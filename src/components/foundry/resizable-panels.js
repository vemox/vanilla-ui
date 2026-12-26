import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";

/** @typedef {{ content?: any, label?: string, min?: number, max?: number }} PanelDef */

const round = (n) => Math.round(n * 10) / 10;

/** Percent sizes that sum to 100: missing or bad lists split evenly; others are scaled. Rounded to 0.1, the last one takes the rest. */
export function normalizeSizes(sizes, count) {
  let list = Array.isArray(sizes) && sizes.length === count && sizes.every((n) => Number.isFinite(n) && n >= 0) ? [...sizes] : Array(count).fill(100 / count);
  const sum = list.reduce((a, b) => a + b, 0) || 1;
  list = list.map((n) => round((n / sum) * 100));
  list[count - 1] = round(100 - list.slice(0, -1).reduce((a, b) => a + b, 0));
  return list;
}

/**
 * Three or more panes side by side (or stacked) with a separator between each pair. Sizes are percents that sum to 100. Each separator
 * works like SplitPane's: arrows step, Home / End push the pane before it to its smallest / largest, pointer drag resizes. Moving a
 * separator only trades space between its two neighbours. For two panes, SplitPane is the simpler API.
 * @param {{ panels: PanelDef[], sizes?: number[], defaultSizes?: number[], orientation?: "horizontal"|"vertical", step?: number,
 *   height?: string, label?: string, className?: string, onChange?: (sizes: number[]) => void }} options
 *   Each panel's `min`/`max` are percents (default 10 / 90). `label` names the panels for the separators ("Resize Files and Editor").
 */
export function ResizablePanels(options) {
  const props = withDefaults({ orientation: "horizontal", step: 2, height: "18rem" }, options);
  const panels = props.panels ?? [];
  warnUnless(panels.length >= 2, "ResizablePanels needs at least two `panels` (use SplitPane for two)");
  const disposer = new Disposer();
  const horizontal = props.orientation !== "vertical";
  const id = uid("panels");
  const count = panels.length;
  const limits = panels.map((p) => ({ min: p.min ?? 10, max: p.max ?? 90 }));
  const state = createValueState({ value: props.sizes && normalizeSizes(props.sizes, count), defaultValue: props.defaultSizes && normalizeSizes(props.defaultSizes, count), fallback: normalizeSizes(null, count) });

  const paneEls = panels.map((panel, i) => {
    const pane = h("div", { id: `${id}-${i}`, class: "vui-panels__pane", role: "region", "aria-label": panel.label ?? null });
    for (const child of (Array.isArray(panel.content) ? panel.content : [panel.content])) {
      if (child != null && child !== false) pane.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    if (!panel.label) pane.removeAttribute("role");
    return pane;
  });
  const name = (i) => panels[i].label ?? msg("pane {n}", { n: i + 1 });
  const handles = paneEls.slice(0, -1).map((_, i) => h("div", { role: "separator", tabindex: "0", class: "vui-panels__handle", "data-index": String(i),
    "aria-orientation": horizontal ? "vertical" : "horizontal", "aria-controls": `${id}-${i} ${id}-${i + 1}`,
    "aria-label": props.label ?? msg("Resize {a} and {b}", { a: name(i), b: name(i + 1) }) }));
  const root = h("div", { class: ["vui-panels", props.className].filter(Boolean).join(" "), "data-orientation": horizontal ? "horizontal" : "vertical" });
  root.style.setProperty("--vui-panels-height", props.height);
  paneEls.forEach((pane, i) => root.append(pane, ...(handles[i] ? [handles[i]] : [])));

  /** The range the pane before separator `i` may take, given its neighbour's limits and the pair's total. */
  const range = (sizes, i) => {
    const pair = sizes[i] + sizes[i + 1];
    return { lo: round(Math.max(limits[i].min, pair - limits[i + 1].max)), hi: round(Math.min(limits[i].max, pair - limits[i + 1].min)), pair };
  };
  function paint() {
    const sizes = state.get();
    // a percentage basis of the border box: the painted share (padding included) is the size, also in a narrow container;
    // the handles' width comes off every pane in proportion, because they all shrink alike
    paneEls.forEach((pane, i) => { pane.style.flex = `0 1 ${sizes[i]}%`; });
    handles.forEach((handle, i) => {
      const { lo, hi } = range(sizes, i);
      handle.setAttribute("aria-valuenow", String(Math.round(sizes[i])));
      handle.setAttribute("aria-valuemin", String(Math.round(lo)));
      handle.setAttribute("aria-valuemax", String(Math.round(hi)));
      handle.setAttribute("aria-valuetext", msg("{a} {x}%, {b} {y}%", { a: name(i), x: Math.round(sizes[i]), b: name(i + 1), y: Math.round(sizes[i + 1]) }));
    });
  }
  /** Give the pane before separator `i` the size `next` (clamped), taking the difference from the pane after it. */
  function move(i, next) {
    const sizes = [...state.get()];
    const { lo, hi, pair } = range(sizes, i);
    const size = round(clamp(next, lo, hi));
    if (size === sizes[i]) return;
    sizes[i] = size;
    sizes[i + 1] = round(pair - size);
    if (!state.controlled) state.set(sizes);
    paint();
    props.onChange?.(sizes);
  }

  const rtl = () => horizontal && getComputedStyle(root).direction === "rtl";
  listen(disposer, root, "keydown", (event) => {
    const i = handles.indexOf(/** @type {HTMLElement} */ (event.target));
    if (i < 0) return;
    const back = horizontal ? (rtl() ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
    const forward = horizontal ? (rtl() ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    const size = state.get()[i];
    const { lo, hi } = range(state.get(), i);
    const next = event.key === back ? size - props.step : event.key === forward ? size + props.step : event.key === "Home" ? lo : event.key === "End" ? hi : null;
    if (next === null) return;
    event.preventDefault();
    move(i, next);
  });
  let drag = null;
  listen(disposer, root, "pointerdown", (event) => {
    const i = handles.indexOf(/** @type {HTMLElement} */ (event.target));
    if (i < 0 || event.button !== 0) return;
    event.preventDefault();
    const handle = handles[i];
    handle.setPointerCapture?.(event.pointerId);
    handle.focus();
    handle.dataset.dragging = "true";
    const a = paneEls[i].getBoundingClientRect();
    const b = paneEls[i + 1].getBoundingClientRect();
    // pixel span the two panes share (the handle between them excluded)
    drag = { i, pointer: event.pointerId, start: horizontal ? (rtl() ? b.left : a.left) : a.top, span: horizontal ? a.width + b.width : a.height + b.height };
  });
  listen(disposer, root, "pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { i, start, span } = drag;
    const handleSize = horizontal ? handles[i].offsetWidth : handles[i].offsetHeight;
    let offset = (horizontal ? event.clientX : event.clientY) - start - handleSize / 2;
    if (rtl()) offset = span + handleSize - offset - handleSize;
    const pair = state.get()[i] + state.get()[i + 1];
    move(i, span > 0 ? (offset / span) * pair : state.get()[i]);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    listen(disposer, root, type, (event) => {
      if (!drag || /** @type {PointerEvent} */ (event).pointerId !== drag.pointer) return;
      delete handles[drag.i].dataset.dragging;
      drag = null;
    });
  }
  paint();
  return defineComponent(root, "resizable-panels", disposer, {
    getSizes: () => [...state.get()],
    /** Set all sizes (percents; normalised to sum 100). Works in both modes; does not call onChange. */
    setSizes(next) { state.set(normalizeSizes(next, count)); paint(); },
    panes: paneEls,
  });
}
