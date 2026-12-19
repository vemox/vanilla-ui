/** Helpers shared by the components that were split out of navigation.js. */
import { h } from "../../core/element.js";

export const link = (item, extra = {}) => h("a", { href: item.href ?? "#", "aria-current": item.current ? "page" : null, ...extra }, item.label);
