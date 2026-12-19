import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Toggle for "like" or "favourite": a heart that pops when switched on, with an optional count.
 * @param {{ label: string, pressed?: boolean, count?: number, onChange?: (pressed: boolean) => void }} options
 */
export function FavoriteButton({ label, pressed = false, count, onChange } = {}) {
  assertProp(label, "FavoriteButton needs a `label`");
  const disposer = new Disposer();
  let on = Boolean(pressed);
  const base = count == null ? null : count - (on ? 1 : 0);
  const countEl = h("span", { class: "vui-favorite__count" });
  // with a visible count the name comes from the content, so it contains what sighted users read
  const button = h("button", { type: "button", class: "vui-favorite", "aria-label": count == null ? label : null }, h("span", { class: "vui-favorite__icon", "aria-hidden": "true" }, AppIcon({ name: "heart" })),
    count == null ? null : h("span", { class: "ui:sr-only" }, `${label} `), count == null ? null : countEl);
  const root = h("span", { class: "vui-inline-action" }, button);
  function paint() {
    button.setAttribute("aria-pressed", String(on));
    if (base == null) return;
    countEl.textContent = String(base + (on ? 1 : 0));
  }
  listen(disposer, button, "click", () => {
    on = !on;
    button.toggleAttribute("data-pop", on);
    paint();
    onChange?.(on);
  });
  paint();
  return defineComponent(root, "favorite-button", disposer, { button, isPressed: () => on, setPressed: (next) => { on = Boolean(next); button.removeAttribute("data-pop"); paint(); } });
}
