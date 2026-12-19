/** Helpers shared by the components that were split out of actions.js. */
import { h } from "../../core/element.js";
import { defineComponent } from "../../core/lifecycle.js";

export const wrap = (name, disposer, api, ...children) => defineComponent(h("span", { class: "vui-inline-action" }, ...children), name, disposer, api);
