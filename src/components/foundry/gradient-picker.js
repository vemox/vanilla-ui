import { h, uid, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { Button } from "../actions/button.js";
import { ColorInput, normalizeHex } from "../dates/color-input.js";
import { NumberStepper } from "../extras/number-stepper.js";
import { named } from "../extras/inputs-shared.js";
import { createMessages } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";

/** @typedef {{ offset: number, color: string }} GradientStop */

const DEFAULT_STOPS = [{ offset: 0, color: "#4f46e5" }, { offset: 100, color: "#0ea5e9" }];

/** Stops sorted by offset, offsets clamped to 0–100 and rounded to 0.1, colours as "#rrggbb". Fewer than two valid stops gives []. */
export function normalizeStops(stops) {
  const out = (Array.isArray(stops) ? stops : [])
    .map((s) => ({ offset: Math.round(clamp(Number(s?.offset), 0, 100) * 10) / 10, color: normalizeHex(s?.color ?? "") ?? "" }))
    .filter((s) => Number.isFinite(s.offset) && s.color)
    .sort((a, b) => a.offset - b.offset);
  return out.length >= 2 ? out : [];
}

/** `linear-gradient(<angle>deg, #a 0%, #b 100%)` for the stops; "" for fewer than two. */
export function gradientCss(stops, angle = 90) {
  const list = normalizeStops(stops);
  return list.length ? `linear-gradient(${Math.round(Number(angle) || 0)}deg, ${list.map((s) => `${s.color} ${s.offset}%`).join(", ")})` : "";
}

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

/** The colour the gradient has at `offset` (sRGB interpolation, as browsers draw it). */
export function colorAt(stops, offset) {
  const list = normalizeStops(stops);
  if (!list.length) return "";
  if (offset <= list[0].offset) return list[0].color;
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    if (offset <= b.offset) {
      const t = b.offset === a.offset ? 0 : (offset - a.offset) / (b.offset - a.offset);
      const [x, y] = [hexToRgb(a.color), hexToRgb(b.color)];
      return rgbToHex(x.map((n, k) => n + (y[k] - n) * t));
    }
  }
  return list.at(-1).color;
}

/**
 * Linear gradient editor: a preview strip with one handle per stop, plus the selected stop's colour (ColorInput) and position.
 * The value is the stops `[{ offset, color }]` (offset 0–100, colour "#rrggbb"), sorted by offset; `getCss()` and onChange's second
 * argument give the `linear-gradient()` string. Click the strip to add a stop there (in the colour the gradient already has), drag a
 * handle or use the keyboard to move it. At least two stops always remain.
 * @param {{ label?: string, ariaLabel?: string, description?: string, error?: string, value?: GradientStop[], defaultValue?: GradientStop[],
 *   angle?: number, maxStops?: number, disabled?: boolean, name?: string, id?: string, className?: string,
 *   onChange?: (stops: GradientStop[], css: string) => void }} [options] `name` submits the CSS string in a hidden input.
 */
export function GradientPicker(options = {}) {
  const props = withDefaults({ label: msg("Gradient"), angle: 90, maxStops: 8 }, options);
  named(props, "GradientPicker");
  const disposer = new Disposer();
  const id = props.id ?? uid("gradient");
  const userChange = props.onChange;
  // stops carry a private key so selection follows a stop when the order changes
  let stops = [];
  let selected = 0;
  let nextKey = 0;
  const withKeys = (list) => list.map((s) => ({ ...s, key: nextKey++ }));
  const plain = () => stops.map(({ offset, color }) => ({ offset, color })).sort((a, b) => a.offset - b.offset);

  const preview = h("div", { class: "vui-gradient__preview", "aria-hidden": "true" });
  const handles = h("div", { class: "vui-gradient__handles", role: "group", "aria-label": msg("Stops") });
  const track = h("div", { class: "vui-gradient__track" }, preview, handles);
  const hidden = props.name ? h("input", { type: "hidden", name: props.name }) : null;
  const position = NumberStepper({ label: msg("Position (%)"), min: 0, max: 100, step: 1, disabled: props.disabled, className: "vui-gradient__position",
    onChange: (value, event) => { if (value !== null && stops[selected]) { stops[selected].offset = clamp(value, 0, 100); commit(event); } } });
  const color = ColorInput({ label: msg("Stop colour"), disabled: props.disabled, className: "vui-gradient__color",
    onInput: (value, event) => { if (value && stops[selected]) { stops[selected].color = value; commit(event, false); } },
    onChange: (value, event) => { if (value && stops[selected]) { stops[selected].color = value; commit(event); } } });
  const add = Button({ label: msg("Add stop"), variant: "secondary", size: "sm", iconStart: "plus", className: "vui-gradient__add" });
  const remove = Button({ label: msg("Remove stop"), variant: "ghost", size: "sm", iconStart: "trash", className: "vui-gradient__remove" });
  const messages0 = createMessages(id, { description: props.description });
  const root = h("fieldset", { id, class: ["vui-group vui-gradient", props.className].filter(Boolean).join(" ") },
    h("legend", { class: "vui-group__label" }, props.label ?? props.ariaLabel), track,
    h("div", { class: "vui-gradient__editor" }, color, position, h("div", { class: "vui-gradient__buttons" }, add, remove)),
    messages0.descEl, messages0.errEl, hidden);
  const messages = { setError(m) { messages0.setError(m); root.dataset.invalid = String(Boolean(m)); }, hasError: () => messages0.hasError() };

  /** @type {HTMLButtonElement[]} */
  let handleEls = [];
  function paint() {
    preview.style.backgroundImage = gradientCss(stops, 90); // the strip always runs left to right, whatever the angle
    if (hidden) hidden.value = gradientCss(stops, props.angle);
    const order = [...stops.keys()].sort((a, b) => stops[a].offset - stops[b].offset);
    handleEls = stops.map((stop, i) => {
      const rank = order.indexOf(i) + 1;
      const button = h("button", { type: "button", class: "vui-gradient__handle", role: "slider", "data-index": String(i),
        "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(stop.offset), "aria-orientation": "horizontal",
        "aria-label": msg("Stop {n} of {count}", { n: rank, count: stops.length }),
        "aria-valuetext": msg("{color} at {offset}%", { color: stop.color, offset: stop.offset }),
        "data-selected": String(i === selected), tabindex: i === selected ? "0" : "-1", disabled: props.disabled ? true : null },
      h("span", { class: "vui-gradient__swatch" }));
      button.style.insetInlineStart = `${stop.offset}%`;
      /** @type {HTMLElement} */ (button.firstChild).style.backgroundColor = stop.color;
      return button;
    });
    const focused = handles.contains(document.activeElement);
    handles.replaceChildren(...handleEls);
    if (focused) handleEls[selected]?.focus();
    const current = stops[selected];
    if (current) {
      if (color.getValue() !== current.color) color.setValue(current.color);
      if (position.getValue() !== current.offset) position.setValue(current.offset);
    }
    remove.update({ disabled: Boolean(props.disabled) || stops.length <= 2 });
    add.update({ disabled: Boolean(props.disabled) || stops.length >= props.maxStops });
  }

  const form = formControl({ props: { ...props, onChange: undefined }, name: "gradient-picker", root, control: handles, disposer, messages,
    fallback: DEFAULT_STOPS, coerce: (v) => { const list = normalizeStops(v); return list.length ? list : DEFAULT_STOPS.map((s) => ({ ...s })); },
    render: (value) => {
      const same = value.length === stops.length && plain().every((s, i) => s.offset === value[i].offset && s.color === value[i].color);
      if (!same) { stops = withKeys(value); selected = clamp(selected, 0, stops.length - 1); }
      paint();
    },
    api: {
      /** The `linear-gradient()` string for the current stops and angle. */
      getCss: () => gradientCss(plain(), props.angle),
      /** Index (in offset order) of the selected stop. */
      getSelected: () => [...stops.keys()].sort((a, b) => stops[a].offset - stops[b].offset).indexOf(selected),
      select(index) { const order = [...stops.keys()].sort((a, b) => stops[a].offset - stops[b].offset); if (order[index] !== undefined) { selected = order[index]; paint(); } },
      handles,
    } });

  /** Publish the stops; `final` false is a live update while a colour is being picked (no onChange). */
  function commit(event, final = true) {
    paint();
    const value = plain();
    form.commit(value, event);
    if (final) userChange?.(value, gradientCss(value, props.angle));
  }
  const selectRank = (delta) => {
    const order = [...stops.keys()].sort((a, b) => stops[a].offset - stops[b].offset);
    selected = order[clamp(order.indexOf(selected) + delta, 0, order.length - 1)];
    paint();
    handleEls[selected]?.focus();
  };
  const insertAt = (offset, event) => {
    if (stops.length >= props.maxStops || props.disabled) return;
    offset = Math.round(clamp(offset, 0, 100));
    stops.push({ offset, color: colorAt(stops, offset), key: nextKey++ });
    selected = stops.length - 1;
    commit(event);
    handleEls[selected]?.focus();
  };

  listen(disposer, handles, "keydown", (event) => {
    const index = Number(/** @type {HTMLElement} */ (event.target).dataset.index);
    if (Number.isNaN(index) || props.disabled) return;
    selected = index;
    const step = event.shiftKey ? 10 : 1;
    const stop = stops[index];
    let offset = stop.offset;
    if (event.key === "ArrowRight") offset += step;
    else if (event.key === "ArrowLeft") offset -= step;
    else if (event.key === "Home") offset = 0;
    else if (event.key === "End") offset = 100;
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); selectRank(event.key === "ArrowDown" ? 1 : -1); return; }
    else if ((event.key === "Delete" || event.key === "Backspace") && stops.length > 2) {
      event.preventDefault(); stops.splice(index, 1); selected = clamp(index, 0, stops.length - 1); commit(event); handleEls[selected]?.focus(); return;
    } else return;
    event.preventDefault();
    stop.offset = clamp(offset, 0, 100);
    commit(event);
  });
  listen(disposer, handles, "focusin", (event) => {
    const index = Number(/** @type {HTMLElement} */ (event.target).dataset?.index);
    if (!Number.isNaN(index) && index !== selected) { selected = index; paint(); }
  });

  // pointer: press a handle to select and drag it; press the strip to add a stop there
  const offsetOf = (clientX) => {
    const rect = track.getBoundingClientRect();
    const fraction = rect.width ? (clientX - rect.left) / rect.width : 0;
    return clamp(getComputedStyle(root).direction === "rtl" ? 1 - fraction : fraction, 0, 1) * 100;
  };
  listen(disposer, track, "pointerdown", (event) => {
    if (props.disabled || event.button !== 0) return;
    const handle = /** @type {HTMLElement} */ (event.target).closest(".vui-gradient__handle");
    if (!handle) { event.preventDefault(); insertAt(offsetOf(event.clientX), event); return; }
    event.preventDefault();
    const index = Number(/** @type {HTMLElement} */ (handle).dataset.index);
    selected = index;
    paint();
    handleEls[index].focus();
    const pointer = event.pointerId;
    track.setPointerCapture?.(pointer);
    const move = (e) => { if (e.pointerId !== pointer) return; stops[index].offset = Math.round(offsetOf(e.clientX)); paint(); form.commit(plain(), e); };
    const up = (e) => {
      if (e.pointerId !== pointer) return;
      track.removeEventListener("pointermove", move); track.removeEventListener("pointerup", up); track.removeEventListener("pointercancel", up);
      commit(e);
    };
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", up);
    track.addEventListener("pointercancel", up);
    disposer.add(() => { track.removeEventListener("pointermove", move); track.removeEventListener("pointerup", up); track.removeEventListener("pointercancel", up); });
  });
  listen(disposer, add, "click", (event) => {
    // halfway into the widest gap
    const sorted = plain();
    let best = { at: 50, width: -1 };
    for (let i = 1; i < sorted.length; i++) { const width = sorted[i].offset - sorted[i - 1].offset; if (width > best.width) best = { at: sorted[i - 1].offset + width / 2, width }; }
    insertAt(best.at, event);
  });
  listen(disposer, remove, "click", (event) => {
    if (stops.length <= 2) return;
    stops.splice(selected, 1);
    selected = clamp(selected, 0, stops.length - 1);
    commit(event);
  });
  disposer.add(() => { color.destroy?.(); position.destroy?.(); add.destroy?.(); remove.destroy?.(); });
  return form.element;
}
