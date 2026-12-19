import { h, svg } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";

/**
 * Circular progress. Leave `value` out for an indeterminate ring.
 * @param {{ label: string, value?: number|null, max?: number, size?: number, showValue?: boolean }} options
 */
export function ProgressRing({ label, value = null, max = 100, size = 64, showValue = true } = {}) {
  assertProp(label, "ProgressRing needs a `label`");
  assertProp(max > 0, "ProgressRing `max` must be positive");
  const R = 45;
  const length = 2 * Math.PI * R;
  const circle = (cls) => svg("circle", { class: cls, cx: "50", cy: "50", r: String(R), fill: "none", "stroke-width": "10" });
  const bar = circle("vui-ring__bar");
  bar.setAttribute("stroke-dasharray", String(length));
  const text = h("span", { class: "vui-ring__text", "aria-hidden": "true" });
  const root = h("div", { class: "vui-ring", role: "progressbar", "aria-label": label, "aria-valuemin": "0", "aria-valuemax": String(max), style: { width: `${size}px`, height: `${size}px` } },
    svg("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, circle("vui-ring__track"), bar), text);
  function setValue(next) {
    const known = next != null && Number.isFinite(Number(next));
    const v = known ? clamp(Number(next), 0, max) : null;
    root.dataset.indeterminate = String(!known);
    if (known) root.setAttribute("aria-valuenow", String(v)); else root.removeAttribute("aria-valuenow");
    bar.setAttribute("stroke-dashoffset", String(length * (1 - (known ? v / max : 0.25))));
    text.textContent = known && showValue ? `${Math.round((v / max) * 100)}%` : "";
  }
  setValue(value);
  return defineComponent(root, "progress-ring", new Disposer(), { setValue });
}
