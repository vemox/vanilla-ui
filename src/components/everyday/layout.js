import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { nodes } from "./shared.js";

const length = (value, fallback) => (value == null ? fallback : typeof value === "number" ? `${value * 0.25}rem` : String(value));

/**
 * Empty space. In a flex row or column, `grow` pushes the items after it to the far end (the usual "title … actions" split); otherwise
 * it is a fixed gap of `size` (0.25rem steps or a CSS length). Hidden from assistive technology.
 * @param {{ size?: number|string, axis?: "block"|"inline", grow?: boolean, className?: string }} [options]
 */
export function Spacer(options = {}) {
  const props = withDefaults({ axis: "block" }, options);
  const root = h("span", { class: ["vui-spacer-x", props.className].filter(Boolean).join(" "), "aria-hidden": "true" });
  const render = () => {
    root.dataset.grow = String(Boolean(props.grow));
    root.dataset.axis = props.axis;
    root.style.setProperty("--vui-spacer-size", length(props.size, "1rem"));
  };
  render();
  return defineComponent(root, "spacer", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * Centres its children on one or both axes inside the space it gets (`minHeight` gives it room). `inline` makes it an inline-flex box
 * for centring an icon on a line of text. The reading order stays the DOM order.
 * @param {{ children?: any, axis?: "both"|"inline"|"block", minHeight?: string, inline?: boolean, gap?: number|string, className?: string }} [options]
 */
export function Center(options = {}) {
  const props = withDefaults({ axis: "both" }, options);
  const root = h("div", { class: ["vui-center", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.axis = props.axis;
    root.dataset.inline = String(Boolean(props.inline));
    root.style.minBlockSize = props.minHeight ?? "";
    root.style.setProperty("--vui-center-gap", length(props.gap, "0.5rem"));
    root.replaceChildren(...nodes(props.children));
  };
  render();
  return defineComponent(root, "center", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * A row of items (tags, filters, people) that wraps to at most `maxLines` lines; whatever does not fit is hidden behind a "+N more"
 * button, which shows everything, and "Show less" folds it again. Measured, so it adapts when the width changes. Items stay in the DOM
 * order; hidden ones get `hidden`, so they are not read or tabbed to until shown.
 * @param {{ children?: any, maxLines?: number, gap?: number|string, label?: string, moreLabel?: (count: number) => string, lessLabel?: string,
 *   onToggle?: (open: boolean) => void, className?: string }} [options]
 */
export function Wrap(options = {}) {
  const props = withDefaults({ maxLines: 1 }, options);
  const disposer = new Disposer();
  const listId = uid("wrap");
  const list = h("div", { id: listId, class: "vui-wrap__items", role: props.label ? "group" : undefined, "aria-label": props.label });
  const more = h("button", { type: "button", class: "vui-wrap__more", "aria-controls": listId, "aria-expanded": "false", hidden: true });
  const root = h("div", { class: ["vui-wrap", props.className].filter(Boolean).join(" ") }, list);
  let open = false;
  let items = [];
  let frame = 0;
  /** Line position inside the list (the list itself can move while lines come and go, so never compare page offsets). */
  const lineOf = (el) => Math.round(el.getBoundingClientRect().top - list.getBoundingClientRect().top);
  function layout() {
    cancelAnimationFrame(frame);
    for (const item of items) item.hidden = false;
    more.hidden = true;
    if (more.parentNode !== list) list.append(more);
    if (open || !items.length) { more.hidden = open ? items.length === 0 : true; paint(0); return; }
    const lines = [...new Set(items.map(lineOf))].sort((a, b) => a - b);
    if (lines.length <= props.maxLines) { paint(0); return; }
    const limit = lines[props.maxLines - 1];
    let hidden = items.filter((item) => lineOf(item) > limit);
    for (const item of hidden) item.hidden = true;
    more.hidden = false;
    paint(hidden.length);
    // the button itself takes room: hide items from the end until it sits on the last allowed line
    let guard = items.length;
    while (lineOf(more) > limit && guard-- > 0) {
      const last = items.filter((item) => !item.hidden).pop();
      if (!last) break;
      last.hidden = true;
      hidden = [last, ...hidden];
      paint(hidden.length);
    }
  }
  function paint(count) {
    root.dataset.open = String(open);
    more.setAttribute("aria-expanded", String(open));
    more.textContent = open ? (props.lessLabel ?? msg("Show less")) : (props.moreLabel?.(count) ?? msg("+{count} more", { count }));
  }
  function render() {
    root.style.setProperty("--vui-wrap-gap", length(props.gap, "0.5rem"));
    items = nodes(props.children).map((node) => (node instanceof HTMLElement ? node : h("span", {}, node)));
    for (const item of items) item.classList.add("vui-wrap__item");
    list.replaceChildren(...items, more);
    frame = requestAnimationFrame(layout);
  }
  listen(disposer, more, "click", () => { open = !open; layout(); props.onToggle?.(open); more.focus(); });
  if (typeof ResizeObserver === "function") {
    let width = 0;
    const ro = new ResizeObserver(([entry]) => { if (Math.abs(entry.contentRect.width - width) > 0.5) { width = entry.contentRect.width; layout(); } });
    ro.observe(root);
    disposer.add(() => ro.disconnect());
  }
  disposer.add(() => cancelAnimationFrame(frame));
  render();
  return defineComponent(root, "wrap", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** How many items are hidden right now. */
    hiddenCount: () => items.filter((item) => item.hidden).length,
    setOpen(next) { open = Boolean(next); layout(); },
    layout,
  });
}

/**
 * Keeps its content in view while the page (or the scrolling box it is in) scrolls past: `position: sticky` at `top` (or `bottom`).
 * The wrapper has no box of its own (display: contents), so the content sticks within the wrapper's parent, as people expect. It knows
 * when it is stuck (a sentinel watched by an IntersectionObserver), then sets `data-stuck` (a hairline edge appears) and calls `onStuck`.
 * @param {{ children?: any, top?: string, bottom?: string, zIndex?: number, label?: string, onStuck?: (stuck: boolean) => void, className?: string }} [options]
 */
export function Sticky(options = {}) {
  const props = { ...options };
  const disposer = new Disposer();
  const sentinel = h("span", { class: "vui-sticky__sentinel", "aria-hidden": "true" });
  const box = h("div", { class: ["vui-sticky", props.className].filter(Boolean).join(" "), role: props.label ? "region" : undefined, "aria-label": props.label });
  const root = h("div", { class: "vui-contents" });
  let stuck = false;
  const edge = () => (props.bottom != null ? "bottom" : "top");
  const setStuck = (next) => {
    if (next === stuck) return;
    stuck = next;
    box.toggleAttribute("data-stuck", stuck);
    props.onStuck?.(stuck);
  };
  function check(entry) {
    const shift = parseFloat(getComputedStyle(sentinel).top) || 0;
    const mark = entry?.boundingClientRect ?? sentinel.getBoundingClientRect();
    const held = box.getBoundingClientRect();
    if (entry?.isIntersecting) return setStuck(false);
    setStuck(edge() === "top" ? mark.top < held.top + shift - 1 : mark.top > held.bottom + shift + 1);
  }
  const render = () => {
    const side = edge();
    const offset = props[side] ?? "0px";
    box.dataset.edge = side;
    box.style.setProperty("--vui-sticky-offset", offset);
    box.style.zIndex = props.zIndex != null ? String(props.zIndex) : "";
    sentinel.dataset.edge = side;
    sentinel.style.setProperty("--vui-sticky-offset", offset);
    box.replaceChildren(...nodes(props.children));
    root.replaceChildren(...(side === "top" ? [sentinel, box] : [box, sentinel]));
  };
  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver((entries) => check(entries.at(-1)));
    io.observe(sentinel);
    disposer.add(() => io.disconnect());
  }
  render();
  return defineComponent(root, "sticky", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    isStuck: () => stuck,
    /** The element that sticks. */
    box,
  });
}

/**
 * A scrolling box that shows a soft edge where more content is hidden, so people see there is more. The edges follow the scroll
 * position (start, end, both, none) in either axis. It is a keyboard-scrollable region, named by `label`.
 * @param {{ children?: any, label: string, maxHeight?: string, maxWidth?: string, orientation?: "vertical"|"horizontal", className?: string }} options
 */
export function ScrollShadow(options) {
  const props = withDefaults({ orientation: "vertical" }, options);
  const disposer = new Disposer();
  const view = h("div", { class: "vui-scroll-shadow__view", tabindex: "0", role: "region" });
  const root = h("div", { class: ["vui-scroll-shadow", props.className].filter(Boolean).join(" ") }, view);
  function edges() {
    const vertical = props.orientation !== "horizontal";
    const pos = vertical ? view.scrollTop : Math.abs(view.scrollLeft);
    const max = vertical ? view.scrollHeight - view.clientHeight : view.scrollWidth - view.clientWidth;
    root.toggleAttribute("data-start", pos > 1);
    root.toggleAttribute("data-end", max - pos > 1);
  }
  const render = () => {
    root.dataset.orientation = props.orientation;
    view.setAttribute("aria-label", props.label ?? msg("Scrollable content"));
    view.style.maxBlockSize = props.maxHeight ?? "";
    view.style.maxInlineSize = props.maxWidth ?? "";
    view.replaceChildren(...nodes(props.children));
    requestAnimationFrame(edges);
  };
  listen(disposer, view, "scroll", edges, { passive: true });
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(edges);
    ro.observe(view);
    disposer.add(() => ro.disconnect());
  }
  render();
  return defineComponent(root, "scroll-shadow", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** The element that scrolls. */
    viewport: view,
    refresh: edges,
  });
}

/**
 * Lets content reach past its container's padding: a wide image or table inside an article. `inline` is how far it reaches on each
 * side (the container's padding); `full` reaches the edges of the viewport instead.
 * @param {{ children?: any, inline?: string, full?: boolean, className?: string }} [options]
 */
export function Bleed(options = {}) {
  const props = withDefaults({ inline: "1rem" }, options);
  const root = h("div", { class: ["vui-bleed", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.full = String(Boolean(props.full));
    root.style.setProperty("--vui-bleed", props.inline);
    root.replaceChildren(...nodes(props.children));
  };
  render();
  return defineComponent(root, "bleed", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * A bar along the bottom of a page or panel: status on the start side, actions on the end side. `sticky` keeps it at the bottom of
 * the scroller while content scrolls under it, with room for the phone's home indicator. A named region, so it can be found by landmark.
 * @param {{ start?: any, end?: any, children?: any, label: string, sticky?: boolean, className?: string }} options
 */
export function FooterBar(options) {
  const props = withDefaults({ sticky: true }, options);
  const root = h("div", { class: ["vui-footer-bar", props.className].filter(Boolean).join(" "), role: "region" });
  const render = () => {
    root.setAttribute("aria-label", props.label ?? msg("Page actions"));
    root.dataset.sticky = String(Boolean(props.sticky));
    const start = nodes(props.start ?? props.children);
    const end = nodes(props.end);
    root.replaceChildren(h("div", { class: "vui-footer-bar__start" }, ...start), h("div", { class: "vui-footer-bar__end" }, ...end));
  };
  render();
  return defineComponent(root, "footer-bar", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}
