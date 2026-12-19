import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { make } from "./content-shared.js";

/**
 * Small label; removable when `onRemove` is given.
 * @param {{ label: string, onRemove?: () => void, className?: string }} options
 */
export function Tag({ label, onRemove, className } = {}) {
  assertProp(label, "Tag needs a `label`");
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-chip", className] }, h("span", { class: "vui-chip__label" }, label));
  if (onRemove) {
    const button = h("button", { type: "button", class: "vui-chip__remove", "aria-label": msg("Remove {name}", { name: label }) }, AppIcon({ name: "close" }));
    listen(disposer, button, "click", () => onRemove(label));
    root.append(button);
  }
  return make(root, "tag", {}, disposer);
}
