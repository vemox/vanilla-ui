import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const SIZES = ["sm", "md", "lg"];
const FILLS = ["primary", "success", "error", "warning"];

/**
 * Progress bar (role="progressbar"). With a numeric `value` it reports aria-valuenow; with `indeterminate: true` (or no value)
 * it omits aria-valuenow, which is how assistive technology is told that the amount is unknown: no percentage is invented.
 *
 * @param {{ value?: number|null, max?: number, label?: string, labelledby?: string, showValue?: boolean, indeterminate?: boolean, size?: "sm"|"md"|"lg",
 *   variant?: "primary"|"success"|"error"|"warning", className?: string }} [options]
 *   `label` is the accessible name (or use `labelledby`).
 * @returns with track, setValue(value | null), update(patch), destroy()
 */
export function ProgressBar(options = {}) {
  const props = withDefaults({ max: 100, size: "md", variant: "primary", showValue: false }, options);
  const id = uid("progress");
  const fill = h("div", { class: "vui-progress__fill" });
  const track = h("div", { role: "progressbar", id, class: "vui-progress__track" }, fill);
  const text = h("span", { class: "vui-progress__text", "aria-hidden": "true" });
  // w-full: as a flex item of a row container the bar would otherwise shrink to its (zero-width) content and disappear
  const root = h("div", { class: cx("vui-progress", props.className) }, track, text);

  const unknown = () => props.indeterminate || props.value === undefined || props.value === null || !Number.isFinite(props.value);
  function render() {
    track.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    const indeterminate = unknown();
    const value = indeterminate ? null : Math.min(Math.max(props.value, 0), props.max);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", String(props.max));
    if (props.label) track.setAttribute("aria-label", props.label);
    if (props.labelledby) track.setAttribute("aria-labelledby", props.labelledby);
    if (indeterminate) track.removeAttribute("aria-valuenow");
    else track.setAttribute("aria-valuenow", String(value));
    track.toggleAttribute("data-indeterminate", indeterminate);
    fill.dataset.variant = FILLS.includes(props.variant) ? props.variant : "primary";
    fill.toggleAttribute("data-indeterminate", indeterminate);
    fill.style.width = indeterminate ? "100%" : `${(value / props.max) * 100}%`;
    text.hidden = !props.showValue;
    text.textContent = indeterminate ? "" : `${Math.round((value / props.max) * 100)}%`;
  }
  render();
  return defineComponent(root, "progress", new Disposer(), {
    track,
    /** @param {number|null} value null = indeterminate */
    setValue(value) {
      props.value = value;
      props.indeterminate = false;
      render();
    },
    update(patch = {}) {
      assignOptions(props, patch);
      render();
    },
  });
}
