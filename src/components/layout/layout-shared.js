/** Helpers shared by the components that were split out of layout.js. */
import { append } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

export const make = (root, name, api) => defineComponent(root, name, new Disposer(), api);

export const content = (el, children) => append(el, typeof children === "function" ? children() : children);

export const length = (v) => (typeof v === "number" ? `${v * 0.25}rem` : v);
