import { h, uid } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";

/**
 * A level within a known range (disk space, quota). For task progress use ProgressBar.
 * @param {{ label: string, value: number, min?: number, max?: number, low?: number, high?: number, optimum?: "low"|"high", formatValue?: (value: number) => string }} options
 */
export function Meter({ label, value = 0, min = 0, max = 100, low, high, optimum = "low", formatValue = (v) => `${v}` } = {}) {
  assertProp(label, "Meter needs a `label`");
  assertProp(max > min, "Meter `max` must be greater than `min`");
  const id = uid("meter");
  const output = h("span", { class: "vui-meter__value" });
  const fill = h("span", { class: "vui-meter__fill" });
  const track = h("div", { class: "vui-meter__track", role: "meter", "aria-labelledby": id, "aria-valuemin": String(min), "aria-valuemax": String(max) }, fill);
  const root = h("div", { class: "vui-meter" }, h("div", { class: "vui-meter__head" }, h("span", { id }, label), output), track);
  function setValue(next) {
    const v = clamp(Number(next) || 0, min, max);
    const poor = optimum === "low" ? high != null && v >= high : low != null && v <= low;
    const middle = !poor && (optimum === "low" ? low != null && v > low : high != null && v < high);
    const tone = poor ? "bad" : middle ? "warn" : "good";
    const text = `${formatValue(v)}${poor ? (optimum === "low" ? " (high)" : " (low)") : ""}`;
    track.setAttribute("aria-valuenow", String(v));
    track.setAttribute("aria-valuetext", text);
    track.dataset.tone = tone;
    fill.style.width = `${((v - min) / (max - min)) * 100}%`;
    output.textContent = text;
  }
  setValue(value);
  return defineComponent(root, "meter", new Disposer(), { setValue, getValue: () => Number(track.getAttribute("aria-valuenow")) });
}
