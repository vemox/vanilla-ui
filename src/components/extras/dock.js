import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { iconFrom } from "../../core/icons.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Row of large icon buttons that grow as the pointer passes over them. Arrow keys move between them.
 * @param {{ label: string, items: {id: string, label: string, icon: Node|string, onSelect?: () => void}[], current?: string, onSelect?: (id: string) => void }} options
 */
export function Dock({ label, items = [], current, onSelect } = {}) {
  items ??= [];
  assertProp(label, "Dock needs a `label`");
  assertProp(items.length, "Dock needs `items`");
  const disposer = new Disposer();
  const buttons = items.map((item) => h("button", { type: "button", class: "vui-dock__item", "data-id": item.id, "aria-label": item.label },
    h("span", { class: "vui-dock__icon", "aria-hidden": "true" }, iconFrom(item.icon)), h("span", { class: "vui-dock__tip", "aria-hidden": "true" }, item.label)));
  const root = h("div", { class: "vui-dock", role: "toolbar", "aria-label": label }, ...buttons);
  let selected = current;
  const paint = () => buttons.forEach((b) => (b.dataset.id === selected ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
  const roving = rovingTabindex(root, { selector: ".vui-dock__item" }, disposer);
  roving.setActive(buttons.find((b) => b.dataset.id === current) ?? buttons[0]);
  listen(disposer, root, "click", (event) => {
    const button = event.target.closest(".vui-dock__item");
    if (!button) return;
    selected = button.dataset.id;
    roving.setActive(button);
    paint();
    items.find((i) => i.id === selected)?.onSelect?.();
    onSelect?.(selected);
  });
  const reset = () => buttons.forEach((b) => b.style.removeProperty("--vui-mag"));
  listen(disposer, root, "pointermove", (event) => {
    if (event.pointerType === "touch") return;
    // measured from the resting positions, so growing neighbours do not feed back into the calculation
    const box = root.getBoundingClientRect();
    const step = box.width / buttons.length;
    buttons.forEach((b, i) => {
      const distance = Math.abs(event.clientX - (box.left + step * (i + 0.5)));
      b.style.setProperty("--vui-mag", Math.max(0, 1 - distance / (step * 2)).toFixed(3));
    });
  });
  listen(disposer, root, "pointerleave", reset);
  paint();
  return defineComponent(root, "dock", disposer, { setCurrent: (id) => { selected = id; paint(); }, getCurrent: () => selected });
}
