import { msg } from "../../core/i18n.js";
import { cx, h, svg, visuallyHidden } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const SIZES = ["sm", "md", "lg"];

/**
 * Circular spinner.
 * @param {{ size?: "sm"|"md"|"lg", label?: string, decorative?: boolean, className?: string }} [props]
 *   `decorative: true` hides it from assistive tech (use when nearby text already says "Loading").
 */
export function Spinner({ size = "md", label = msg("Loading"), decorative = false, className } = {}) {
  const icon = svg(
    "svg",
    { viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true", class: "vui-spinner__icon" },
    svg("circle", { cx: 12, cy: 12, r: 9, stroke: "currentColor", "stroke-width": 3, opacity: 0.25 }),
    svg("path", { d: "M21 12a9 9 0 0 0-9-9", stroke: "currentColor", "stroke-width": 3, "stroke-linecap": "round" }),
  );
  const root = h(
    "span",
    { class: cx("vui-spinner", className), "data-size": SIZES.includes(size) ? size : "md", ...(decorative ? { "aria-hidden": "true" } : { role: "status" }) },
    icon,
    decorative ? null : visuallyHidden(label),
  );
  return defineComponent(root, "spinner", new Disposer());
}
