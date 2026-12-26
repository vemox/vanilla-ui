import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * A strip that scrolls continuously, with a pause button (content moving for more than five seconds must be stoppable).
 * It also pauses on hover and focus, and becomes an ordinary scrolling row when the user prefers reduced motion.
 * @param {{ label: string, items: (Node|string)[], speed?: number, reverse?: boolean }} options `speed` in pixels per second
 */
export function Marquee({ label, items = [], speed = 40, reverse = false } = {}) {
  items ??= [];
  assertProp(label, "Marquee needs a `label`");
  assertProp(items.length, "Marquee needs `items`");
  const disposer = new Disposer();
  const cell = (item) => h("li", { class: "vui-marquee__item" }, item);
  const list = h("ul", { class: "vui-marquee__list" }, ...items.map(cell));
  // the loop needs a second copy on screen; it is decoration, so it is hidden from assistive technology and cannot be focused
  const copy = h("ul", { class: "vui-marquee__list vui-marquee__copy", "aria-hidden": "true", inert: true }, ...items.map((item) => cell(typeof item === "string" ? item : item.cloneNode(true))));
  const track = h("div", { class: "vui-marquee__track" }, list, copy);
  const view = h("div", { class: "vui-marquee__view", tabindex: "0", role: "group", "aria-label": label }, track);
  const toggle = h("button", { type: "button", class: "vui-marquee__toggle" });
  const root = h("div", { class: "vui-marquee", "data-reverse": String(reverse) }, view, toggle);
  let paused = false;
  const paint = () => {
    root.dataset.paused = String(paused);
    toggle.setAttribute("aria-label", msg(paused ? "Play {label}" : "Pause {label}", { label }));
    toggle.replaceChildren(AppIcon({ name: paused ? "play" : "pause" }));
  };
  const measure = () => root.style.setProperty("--vui-marquee-duration", `${Math.max(4, list.scrollWidth / Math.max(1, speed))}s`);
  listen(disposer, toggle, "click", () => { paused = !paused; paint(); });
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    disposer.add(() => observer.disconnect());
  }
  measure();
  paint();
  return defineComponent(root, "marquee", disposer, { pause: () => { paused = true; paint(); }, play: () => { paused = false; paint(); }, isPaused: () => paused });
}
