import { append, h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Horizontally scrolling slides with previous/next buttons and position dots. It never advances by itself.
 * @param {{ label: string, slides: any[], onChange?: (index: number) => void }} options
 */
export function Carousel({ label, slides = [], onChange } = {}) {
  slides ??= [];
  assertProp(label, "Carousel needs a `label`");
  assertProp(slides.length, "Carousel needs `slides`");
  const disposer = new Disposer();
  let at = 0;
  const items = slides.map((slide, i) => append(h("div", { class: "vui-carousel__slide", role: "group", "aria-roledescription": "slide", "aria-label": msg("{n} of {total}", { n: i + 1, total: slides.length }) }), slide));
  const viewport = h("div", { class: "vui-carousel__viewport", tabindex: "0", role: "group", "aria-label": msg("{label} slides", { label }) }, ...items);
  const arrow = (text, name) => h("button", { type: "button", class: "vui-affix", "aria-label": name }, h("span", { "aria-hidden": "true" }, text));
  const previous = arrow(AppIcon({ name: "chevron-left" }), msg("Previous slide"));
  const next = arrow(AppIcon({ name: "chevron-right" }), msg("Next slide"));
  const dots = slides.map((_, i) => h("button", { type: "button", class: "vui-carousel__dot", "aria-label": msg("Go to slide {n}", { n: i + 1 }) }));
  const status = h("p", { class: "ui:sr-only", role: "status" });
  const root = h("section", { class: "vui-carousel", "aria-roledescription": "carousel", "aria-label": label }, viewport,
    h("div", { class: "vui-carousel__controls" }, previous, h("div", { class: "vui-carousel__dots" }, ...dots), next), status);
  function mark(i) {
    previous.disabled = i === 0;
    next.disabled = i === slides.length - 1;
    dots.forEach((d, n) => (n === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
    items.forEach((el, n) => { el.inert = n !== i; });
  }
  function go(index, scroll = true) {
    const i = Math.max(0, Math.min(slides.length - 1, index));
    const changed = i !== at;
    at = i;
    mark(i);
    if (scroll) viewport.scrollTo?.({ left: i * viewport.clientWidth });
    if (changed) { status.textContent = msg("Slide {n} of {total}", { n: i + 1, total: slides.length }); onChange?.(i); }
  }
  listen(disposer, previous, "click", () => go(at - 1));
  listen(disposer, next, "click", () => go(at + 1));
  dots.forEach((d, i) => listen(disposer, d, "click", () => go(i)));
  listen(disposer, viewport, "keydown", (event) => {
    if (event.target !== viewport || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    go(at + (event.key === "ArrowRight" ? 1 : -1));
  });
  let settle = null;
  listen(disposer, viewport, "scroll", () => {
    clearTimeout(settle);
    settle = setTimeout(() => { if (viewport.clientWidth) go(Math.round(viewport.scrollLeft / viewport.clientWidth), false); }, 120);
  }, { passive: true });
  disposer.add(() => clearTimeout(settle));
  mark(0);
  return defineComponent(root, "carousel", disposer, { getIndex: () => at, goTo: (i) => go(i) });
}
