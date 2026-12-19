/** A waveform drawn from peaks the application supplies. The audio itself is never decoded here. */
import { h, svg } from "../../core/element.js";

/** Reduce peaks to at most `count` bars, keeping the loudest value of each bucket, scaled to 0..1. */
export function resamplePeaks(peaks, count = 160) {
  const values = Array.from(peaks ?? [], (v) => Math.abs(Number(v)) || 0);
  if (!values.length) return [];
  const size = Math.min(count, values.length);
  const bars = Array.from({ length: size }, (_, i) => {
    let max = 0;
    for (let j = Math.floor((i * values.length) / size); j < Math.floor(((i + 1) * values.length) / size); j++) max = Math.max(max, values[j]);
    return max;
  });
  const top = Math.max(...bars);
  return top > 0 ? bars.map((v) => v / top) : bars;
}

export function createWaveform(peaks) {
  const bars = resamplePeaks(peaks);
  if (!bars.length) return null;
  const path = bars.map((v, i) => {
    const height = Math.max(v * 96, 3);
    return `M${i + 0.2} ${50 - height / 2}h0.6v${height}h-0.6z`;
  }).join("");
  const layer = (name) => svg("svg", { class: `vui-wave__${name}`, viewBox: `0 0 ${bars.length} 100`, preserveAspectRatio: "none", focusable: "false" }, svg("path", { d: path, fill: "currentColor" }));
  return h("span", { class: "vui-wave", "aria-hidden": "true" }, layer("base"), layer("done"), h("span", { class: "vui-wave__head" }));
}
