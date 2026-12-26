import { h, withDefaults, assignOptions } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Sets the writing direction for a subtree: `dir="rtl"` or `"ltr"` on a wrapper, children appended inside. Components made in this
 * release use logical CSS (inline-start / inline-end) and mirror; most older components are not certified for right-to-left yet.
 * @param {{ dir?: "ltr"|"rtl", lang?: string, children?: any, className?: string }} [options] `lang` sets the language of the subtree too.
 */
export function Direction(options = {}) {
  const props = withDefaults({ dir: "ltr" }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-direction", props.className].filter(Boolean).join(" ") });
  const apply = () => {
    root.setAttribute("dir", props.dir === "rtl" ? "rtl" : "ltr");
    if (props.lang) root.setAttribute("lang", props.lang); else root.removeAttribute("lang");
  };
  apply();
  for (const child of (Array.isArray(props.children) ? props.children : [props.children])) {
    if (child != null && child !== false) root.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  warnUnless(props.dir === "ltr" || props.dir === "rtl", "Direction: `dir` must be \"ltr\" or \"rtl\"");
  return defineComponent(root, "direction", disposer, {
    getDir: () => root.getAttribute("dir"),
    /** Change dir or lang. */
    update(patch) { assignOptions(props, patch); apply(); },
  });
}
