import { append, cx, h } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Card container.
 * @param {{ title?: string, description?: string, headingLevel?: 2|3|4|5|6, children?: any, footer?: any, padded?: boolean,
 *   interactive?: boolean, className?: string }} [props]
 *   `children` may be a Node, string, or array of those. `card.body` is the content element.
 */
export function Card({ title, description, headingLevel = 3, children, footer, padded = true, interactive = false, className } = {}) {
  const root = h("div", {
    class: cx("vui-surface", className),
    "data-interactive": interactive ? "" : null,
  });
  const body = h("div", { class: "vui-surface__body" });
  root.toggleAttribute("data-padded", Boolean(padded));
  if (title || description) {
    append(body, h("div", { class: "vui-surface__header" },
      title ? h(`h${headingLevel}`, { class: "vui-surface__title" }, title) : null,
      description ? h("p", { class: "vui-surface__desc" }, description) : null,
    ));
  }
  append(body, children);
  root.append(body);
  if (footer != null) root.append(append(h("div", { class: "vui-surface__footer" }), footer));
  return defineComponent(root, "card", new Disposer(), { body });
}
