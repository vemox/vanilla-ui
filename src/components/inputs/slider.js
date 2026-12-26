import { msg } from "../../core/i18n.js";
import { cx, h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { createField, createMessages } from "./field.js";

const THUMB = 1.25; // rem, must match the thumb size in tokens.css
/** CSS length of the point where a thumb's CENTRE sits for a given percentage (a thumb travels the track minus its own width). */
const at = (pct) => `calc(${pct}% + ${((0.5 - pct / 100) * THUMB).toFixed(4)}rem)`;
const percent = (value, min, max) => (max > min ? ((value - min) / (max - min)) * 100 : 0);

/**
 * Slider: a NATIVE `<input type="range">` (keyboard, touch and form semantics from the browser) restyled with tokens, with a visible, formatted value.
 * Arrow keys change by `step`, PageUp/PageDown by 10x, Home/End jump to the ends. `value` controls it, `defaultValue` leaves it uncontrolled.
 *
 * - [options]
 * - [options.label] (or `ariaLabel`) - [options.min=0] - [options.max=100] - [options.step=1]
 * - [options.value] controlled - [options.defaultValue] uncontrolled (default: min) - [options.name]
 * - [options.formatValue] display and aria-valuetext, e.g. (v) => `${v}%` - [options.showValue=true] - [options.disabled]
 * - [options.description] - [options.onInput] while dragging - [options.onChange] on release/commit
 * Returns with control, getValue(): number, setValue(n), reset(), focus(), update(patch), destroy()
 * @param {{ label?: string, ariaLabel?: string, className?: string, min?: number, max?: number, step?: number, showValue?: boolean, disabled?: boolean, description?: string, value?: number, defaultValue?: number, name?: string, formatValue?: (value: number) => string, onInput?: (value: number, event: Event) => void, onChange?: (value: number, event: Event) => void }} [options]
 */
export function Slider(options = {}) {
  const props = withDefaults({ min: 0, max: 100, step: 1, showValue: true }, options);
  warnUnless(props.label || props.ariaLabel, "Slider without `label` or `ariaLabel` has no accessible name");
  assertProp(props.max > props.min, "Slider max must be greater than min");
  const disposer = new Disposer();
  const id = props.id ?? uid("slider");
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: props.min });
  const field = createField({ id, label: props.label, description: props.description, className: cx("vui-slider", props.className) });
  const control = h("input", { type: "range", id });
  const output = h("output", { for: id, class: "vui-slider__output" });
  const top = h("div", { class: "vui-slider__head" }, field.labelEl, output);
  field.root.append(top, control, field.descEl);
  field.bind(control);

  const fmt = (v) => (props.formatValue ? props.formatValue(v) : String(v));
  function render() {
    const v = clamp(Number(state.get()), props.min, props.max);
    control.min = String(props.min);
    control.max = String(props.max);
    control.step = String(props.step);
    control.value = String(v);
    control.style.setProperty("--vui-fill", at(percent(Number(control.value), props.min, props.max)));
    const shown = Number(control.value);
    output.textContent = fmt(shown);
    output.hidden = !props.showValue;
    setAttr(control, "aria-valuetext", props.formatValue ? fmt(shown) : null);
    setAttr(control, "name", props.name);
    setAttr(control, "aria-label", props.ariaLabel);
    control.disabled = Boolean(props.disabled);
    field.setLabel(props.label);
    field.setDescription(props.description);
  }
  listen(disposer, control, "input", (event) => {
    const next = Number(control.value);
    if (!state.controlled) state.set(next);
    props.onInput?.(next, event);
    render(); // controlled: restores the app's value unless it accepted the change
  });
  listen(disposer, control, "change", (event) => props.onChange?.(Number(control.value), event));

  render();
  return defineComponent(field.root, "slider", disposer, {
    control,
    getValue: () => Number(control.value),
    setValue(next) { state.set(Number(next)); render(); },
    reset() { state.set(state.initial ?? props.min); render(); },
    focus: (opts) => control.focus(opts),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      assertProp(props.max > props.min, "Slider max must be greater than min");
      if (value !== undefined) state.set(Number(value));
      render();
    },
  });
}

/**
 * Range slider with two thumbs: two NATIVE range inputs (each keyboard accessible and named "Minimum <label>" / "Maximum <label>") that can never cross;
 * `minGap` keeps them at least that far apart. Value is `[low, high]`.
 *
 * - [options] like Slider, plus:
 * - [options.value] controlled - [options.defaultValue] uncontrolled (default: [min, max]) - [options.minGap=0]
 * - [options.names] form names for the two thumbs - [options.formatRange] display text, default "low – high"
 * - [options.onInput] - [options.onChange]
 * Returns with controls: [low, high], getValue(): [number, number], setValue([lo, hi]), reset(), focus(), update(patch), destroy()
 * @param {{ label?: string, ariaLabel?: string, className?: string, min?: number, max?: number, step?: number, showValue?: boolean, disabled?: boolean, description?: string, value?: [number, number], defaultValue?: [number, number], minGap?: number, names?: [string, string], formatValue?: (value: number) => string, formatRange?: (low: number, high: number) => string, onInput?: (range: [number, number], event: Event) => void, onChange?: (range: [number, number], event: Event) => void }} [options]
 */
export function RangeSlider(options = {}) {
  const props = withDefaults({ min: 0, max: 100, step: 1, minGap: 0, showValue: true }, options);
  warnUnless(props.label || props.ariaLabel, "RangeSlider without `label` or `ariaLabel` has no accessible name");
  assertProp(props.max > props.min, "RangeSlider max must be greater than min");
  const disposer = new Disposer();
  const id = props.id ?? uid("rangeslider");
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: [props.min, props.max] });

  const legend = h("legend", { class: "vui-choice__legend" });
  const output = h("output", { class: "vui-slider__output" });
  const top = h("div", { class: "vui-slider__head" }, legend, output);
  const track = h("div", { class: "vui-range__track" });
  const fill = h("div", { class: "vui-range__fill" });
  const low = h("input", { type: "range", "data-dual": "", id: `${id}-low` });
  const high = h("input", { type: "range", "data-dual": "", id: `${id}-high` });
  const stage = h("div", { class: "vui-range__stage" }, track, fill, low, high);
  const messages = createMessages(id, { description: props.description });
  const root = h("fieldset", { id, role: "group", class: cx("vui-choice vui-slider", props.className) }, top, stage, messages.descEl);
  messages.bind(root, { invalid: false });
  const controls = [low, high];

  function normalise(range) {
    const [a, b] = Array.isArray(range) ? range : [props.min, props.max];
    const lo = clamp(Number(a), props.min, props.max);
    const hi = clamp(Number(b), props.min, props.max);
    return lo <= hi ? [lo, hi] : [hi, lo];
  }
  function render() {
    const [lo, hi] = normalise(state.get());
    for (const input of controls) { input.min = String(props.min); input.max = String(props.max); input.step = String(props.step); input.disabled = Boolean(props.disabled); }
    low.value = String(lo);
    high.value = String(hi);
    const [pl, ph] = [percent(lo, props.min, props.max), percent(hi, props.min, props.max)];
    fill.style.left = at(pl);
    fill.style.right = `calc(100% - ${at(ph)})`;
    // When both thumbs sit at the same value, the one on top must be the one that can still move away from it.
    low.style.zIndex = lo >= props.max - (props.max - props.min) * 0.05 ? "3" : "1";
    high.style.zIndex = "2";
    const name = props.label ?? props.ariaLabel ?? "";
    low.setAttribute("aria-label", msg("Minimum {name}", { name }).trim());
    high.setAttribute("aria-label", msg("Maximum {name}", { name }).trim());
    if (props.formatValue) { low.setAttribute("aria-valuetext", props.formatValue(lo)); high.setAttribute("aria-valuetext", props.formatValue(hi)); }
    setAttr(low, "name", props.names?.[0]);
    setAttr(high, "name", props.names?.[1]);
    output.textContent = props.formatRange ? props.formatRange(lo, hi) : `${props.formatValue ? props.formatValue(lo) : lo} – ${props.formatValue ? props.formatValue(hi) : hi}`;
    output.hidden = !props.showValue;
    legend.textContent = props.label ?? "";
    legend.hidden = !props.label;
    if (props.ariaLabel) root.setAttribute("aria-label", props.ariaLabel);
    messages.setDescription(props.description);
  }
  function onInput(which, event) {
    let [lo, hi] = [Number(low.value), Number(high.value)];
    if (which === "low") lo = Math.min(lo, hi - props.minGap);
    else hi = Math.max(hi, lo + props.minGap);
    const next = normalise([lo, hi]);
    if (!state.controlled) state.set(next);
    props.onInput?.([...next], event);
    render(); // also snaps a thumb back when it tried to cross
  }
  listen(disposer, low, "input", (event) => onInput("low", event));
  listen(disposer, high, "input", (event) => onInput("high", event));
  listen(disposer, stage, "change", (event) => props.onChange?.(normalise([low.value, high.value]), event));

  render();
  return defineComponent(root, "range-slider", disposer, {
    controls,
    /** @returns {[number, number]} */
    getValue: () => normalise([low.value, high.value]),
    setValue(range) { state.set(normalise(range)); render(); },
    reset() { state.set(state.initial ?? [props.min, props.max]); render(); },
    focus: (opts) => low.focus(opts),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      assertProp(props.max > props.min, "RangeSlider max must be greater than min");
      if (value !== undefined) state.set(normalise(value));
      render();
    },
  });
}
