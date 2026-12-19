/** Helpers shared by the components that were split out of content.js. */
import { append, h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

export const make = (root, name, api, disposer = new Disposer()) => defineComponent(root, name, disposer, api);

/**
 * The empty, error and notice panels share this frame.
 * @param {string} kind @param {any} mark
 * @param {{ title?: any, description?: any, action?: any, headingLevel?: number, className?: string }} [options]
 */
export function state(kind, mark, { title, description, action, headingLevel = 3, className } = {}) {
  assertProp(title, `${kind} needs a \`title\``);
  const root = h("div", { class: ["vui-state", className], "data-kind": kind, role: kind === "error-state" ? "alert" : null },
    h("span", { class: "vui-state__mark", "aria-hidden": "true" }, mark), h(`h${headingLevel}`, { class: "vui-state__title" }, title),
    description ? h("p", { class: "vui-state__description" }, description) : null);
  if (action) append(root, h("div", { class: "vui-state__action" }, action));
  return make(root, kind);
}
