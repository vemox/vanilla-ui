import { append, h, uid } from "../../core/element.js";
import { content, make } from "./layout-shared.js";

/**
 * Titled section with optional header actions.
 * @param {{ title?: string, description?: string, actions?: any, children?: any, headingLevel?: number, className?: string }} [options]
 */
export function Panel({ title, description, actions, children, headingLevel = 2, className } = {}) {
  const id = uid("panel");
  const header = title || actions ? h("header", { class: "vui-panel__header" },
    h("div", {}, title ? h(`h${headingLevel}`, { id, class: "vui-panel__title" }, title) : null, description ? h("p", { class: "vui-panel__description" }, description) : null),
    actions ? content(h("div", { class: "vui-panel__actions" }), actions) : null) : null;
  const body = content(h("div", { class: "vui-panel__body" }), children);
  const root = h("section", { class: ["vui-panel", className], "aria-labelledby": title ? id : null });
  append(root, header, body);
  return make(root, "panel", { body });
}
