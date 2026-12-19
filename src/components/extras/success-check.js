import { h, svg } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * A circle and check mark that draw themselves.
 * @param {{ label?: string, size?: number }} options
 */
export function SuccessCheck({ label = msg("Success"), size = 64 } = {}) {
  const disposer = new Disposer();
  const mark = svg("svg", { viewBox: "0 0 52 52", width: size, height: size, "aria-hidden": "true", focusable: "false" },
    svg("circle", { class: "vui-success__ring", cx: 26, cy: 26, r: 23, fill: "none", pathLength: 1 }),
    svg("path", { class: "vui-success__tick", d: "M15 27l7.5 7.5L38 19", fill: "none", pathLength: 1 }));
  const root = h("span", { class: "vui-success", role: "img", "aria-label": label }, mark);
  const replay = () => root.replaceChildren(mark.cloneNode(true));
  return defineComponent(root, "success-check", disposer, { replay });
}
