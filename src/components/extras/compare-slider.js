import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Before-and-after comparison with a draggable divider. The divider is a native range input, so it works with the keyboard.
 * @param {{ label: string, before: Node, after: Node, value?: number, beforeLabel?: string, afterLabel?: string }} options `value` is the divider position in percent
 */
export function CompareSlider({ label, before, after, value = 50, beforeLabel = msg("Before"), afterLabel = msg("After") } = {}) {
  assertProp(label, "CompareSlider needs a `label`");
  assertProp(before instanceof Node && after instanceof Node, "CompareSlider needs `before` and `after` nodes");
  const disposer = new Disposer();
  const layer = (side, content, text) => h("div", { class: `vui-compare__layer vui-compare__${side}` }, content, h("span", { class: "vui-compare__tag" }, text));
  const range = h("input", { type: "range", min: "0", max: "100", step: "1", class: "vui-compare__range", "aria-label": label });
  const root = h("div", { class: "vui-compare" }, layer("after", after, afterLabel), layer("before", before, beforeLabel), h("span", { class: "vui-compare__divider", "aria-hidden": "true" }, AppIcon({ name: "arrows-horizontal" })), range);
  function setValue(next) {
    const n = Math.min(100, Math.max(0, Number(next) || 0));
    range.value = String(n);
    range.setAttribute("aria-valuetext", msg("{n}% {label}", { n, label: beforeLabel }));
    root.style.setProperty("--vui-compare", `${n}%`);
  }
  listen(disposer, range, "input", () => setValue(range.value));
  setValue(value);
  return defineComponent(root, "compare-slider", disposer, { setValue, getValue: () => Number(range.value) });
}
