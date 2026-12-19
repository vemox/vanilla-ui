import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { make } from "./content-shared.js";

const initials = (name) => String(name).trim().split(/\s+/).filter(Boolean).filter((_, i, all) => i === 0 || i === all.length - 1).map((w) => [...w][0]).join("").toUpperCase();

/**
 * Image with an initials fallback (also used when the image fails to load).
 * @param {{ name: string, src?: string, size?: import("../../types.js").Size, className?: string }} options
 */
export function Avatar({ name, src, size = "md", className } = {}) {
  assertProp(name, "Avatar needs a `name`");
  const disposer = new Disposer();
  const fallback = h("span", { "aria-hidden": "true" }, initials(name));
  const root = h("span", { class: ["vui-avatar", className], "data-size": size, role: "img", "aria-label": name }, fallback);
  if (src) {
    const img = h("img", { src, alt: "" });
    listen(disposer, img, "error", () => { img.remove(); fallback.hidden = false; });
    fallback.hidden = true;
    root.append(img);
  }
  return make(root, "avatar", {}, disposer);
}
