import { h, withDefaults, assignOptions } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const append = (root, children) => {
  for (const child of (Array.isArray(children) ? children : [children])) if (child != null && child !== false) root.append(child instanceof Node ? child : document.createTextNode(String(child)));
};

/**
 * Typography for one subtree of ordinary HTML: headings, paragraphs, links, lists, quotes, code, tables, rules, figures. For rendered
 * markdown, docs and release notes. It styles what you put in it and parses nothing: build the nodes yourself (or pass the output of your
 * own sanitiser). Strings are added as text, never as HTML. Styles stop at nested `[data-vui]` components and at `.vui-not-prose`.
 * @param {{ children?: any, size?: "sm"|"md"|"lg", measure?: boolean, as?: string, className?: string }} [options]
 *   `measure` (default true) caps the line length at about 68 characters; `as` is the element (default "div", e.g. "article").
 */
export function Prose(options = {}) {
  const props = withDefaults({ size: "md", measure: true, as: "div" }, options);
  const disposer = new Disposer();
  const root = h(props.as, { class: ["vui-prose", props.className].filter(Boolean).join(" ") });
  const style = () => { root.dataset.size = props.size; root.dataset.measure = String(props.measure !== false); };
  style();
  append(root, props.children);
  return defineComponent(root, "prose", disposer, {
    /** Change size or measure; `children` replaces the content. */
    update(patch) {
      assignOptions(props, patch);
      style();
      if ("children" in patch) { root.replaceChildren(); append(root, patch.children); }
    },
  });
}
