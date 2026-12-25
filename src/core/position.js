/**
 * Anchored positioning: pure geometry (`computePosition`) plus a DOM layer (`createFloating`).
 */
import { assertProp, listen } from "./events.js";
import { Disposer } from "./lifecycle.js";

const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" };

/**
 * Pure geometry. Coordinates are viewport (fixed-position) pixels.
 * @param {{left:number, top:number, right:number, bottom:number, width:number, height:number}} anchor
 * @param {{width:number, height:number}} size floating element size
 * @param {Object} [options]
 * @param {string} [options.placement="bottom"] side[-align]: top|bottom|left|right, optional start|end (default centred)
 * @param {number} [options.offset=8] @param {number} [options.padding=8] @param {boolean} [options.flip=true] @param {boolean} [options.shift=true]
 * @param {{width:number, height:number}} [options.viewport]
 * @returns {{ x: number, y: number, placement: string, maxHeight: number, maxWidth: number }}
 */
export function computePosition(anchor, size, { placement = "bottom", offset = 8, padding = 8, flip = true, shift = true, viewport = { width: window.innerWidth, height: window.innerHeight } } = {}) {
  const [preferred, align = "center"] = placement.split("-");
  assertProp(preferred in OPPOSITE && ["start", "center", "end"].includes(align), `invalid placement "${placement}"`);

  const room = {
    top: anchor.top - offset - padding,
    bottom: viewport.height - anchor.bottom - offset - padding,
    left: anchor.left - offset - padding,
    right: viewport.width - anchor.right - offset - padding,
  };
  const need = (side) => (side === "top" || side === "bottom" ? size.height : size.width);
  let side = preferred;
  if (flip && room[side] < need(side) && room[OPPOSITE[side]] > room[side]) side = OPPOSITE[side];

  let x;
  let y;
  if (side === "top" || side === "bottom") {
    y = side === "top" ? anchor.top - size.height - offset : anchor.bottom + offset;
    x = align === "start" ? anchor.left : align === "end" ? anchor.right - size.width : anchor.left + (anchor.width - size.width) / 2;
  } else {
    x = side === "left" ? anchor.left - size.width - offset : anchor.right + offset;
    y = align === "start" ? anchor.top : align === "end" ? anchor.bottom - size.height : anchor.top + (anchor.height - size.height) / 2;
  }
  if (shift) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
    x = clamp(x, padding, viewport.width - size.width - padding);
    y = clamp(y, padding, viewport.height - size.height - padding);
  }
  const horizontal = side === "left" || side === "right";
  return {
    x: Math.round(x),
    y: Math.round(y),
    placement: align === "center" ? side : `${side}-${align}`,
    maxHeight: Math.max(0, horizontal ? viewport.height - 2 * padding : room[side]),
    maxWidth: Math.max(0, horizontal ? room[side] : viewport.width - 2 * padding),
  };
}

/** Where floating UI should live: inside the nearest open <dialog> (modals render in the top layer, so anything on <body> would be hidden behind them), else <body>. */
export function getPortalRoot(anchor) {
  return (anchor instanceof Element && anchor.closest("dialog[open]")) || document.body;
}

/** Subscribe to everything that can move an anchor or resize a floating element. Rate-limited to one call per frame. @returns {() => void} */
export function autoUpdate(floating, update, disposer) {
  let frame = 0;
  const schedule = (event) => {
    // scrolling inside the floating element (a long list) cannot move its anchor: nothing to update
    if (event?.type === "scroll" && event.target instanceof Node && floating.contains(event.target)) return;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  listen(disposer, window, "scroll", schedule, { capture: true, passive: true });
  listen(disposer, window, "resize", schedule, { passive: true });
  let observer = null;
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(schedule);
    observer.observe(floating);
  }
  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    observer?.disconnect();
  };
  disposer.add(stop);
  return stop;
}

/**
 * Where the anchor really is. A pressed button is drawn a little smaller for a moment (CSS `scale`), and a panel that opens in that
 * moment would be placed against the shrunken box and stay a pixel or two off; this takes the press back out.
 */
function anchorBox(anchor) {
  const r = anchor.getBoundingClientRect();
  const scale = anchor instanceof Element ? Number.parseFloat(getComputedStyle(anchor).scale) : 1;
  if (!(scale > 0) || scale === 1) return r;
  const width = r.width / scale;
  const height = r.height / scale;
  return new DOMRect(r.left - (width - r.width) / 2, r.top - (height - r.height) / 2, width, height);
}

/** The boundary's box clipped to the viewport, or null when there is none (or it is too small to hold anything). */
function boundaryBox(boundary) {
  if (!boundary) return null;
  const r = typeof boundary === "function" ? boundary() : boundary.getBoundingClientRect();
  const left = Math.max(r.left, 0);
  const top = Math.max(r.top, 0);
  const right = Math.min(r.right, window.innerWidth);
  const bottom = Math.min(r.bottom, window.innerHeight);
  return right - left > 0 && bottom - top > 0 ? { left, top, width: right - left, height: bottom - top } : null;
}

/**
 * Show/hide a floating element anchored to an element (or any `{ getBoundingClientRect() }`, e.g. a pointer position).
 * The element is portaled (see getPortalRoot), positioned with `position: fixed`, kept in place on scroll/resize,
 * and tagged with `data-placement`. All listeners exist only while it is shown.
 *
 * @param {{ anchor: Element | { getBoundingClientRect(): DOMRect }, floating: HTMLElement, placement?: string, offset?: number, padding?: number,
 *   matchWidth?: boolean, constrainHeight?: boolean, portalContext?: Element, boundary?: Element | (() => DOMRect) }} options
 *   `portalContext`: element used to choose the portal root when `anchor` is virtual (defaults to `anchor`).
 *   `boundary`: flip and shift inside this box (intersected with the viewport) instead of the whole viewport, e.g. so a
 *   bar above a selection flips below it rather than cover a toolbar above the text.
 * @returns {{ show(): void, hide(): void, update(): void, isShown(): boolean, destroy(): void }}
 */
export function createFloating({ anchor, floating, placement = "bottom", offset = 8, padding = 8, matchWidth = false, constrainHeight = false, portalContext, boundary }) {
  let live = null;
  // A panel lives at the end of <body>, outside its component: mark it as kit content, so the scoped base styles (font,
  // box model, margins) reach it.
  if (!floating.hasAttribute("data-vui")) floating.setAttribute("data-vui", "popup");
  floating.hidden = true;
  floating.style.position = "fixed";
  floating.style.left = "0px";
  floating.style.top = "0px";

  function update() {
    if (!floating.isConnected || floating.hidden) return;
    const a = anchorBox(anchor);
    if (matchWidth) floating.style.minWidth = `${Math.round(a.width)}px`;
    // Measuring needs the height limit off for a moment, and the browser clamps every scrolled list inside to the top
    // while it is off. Keep where the reader had scrolled to and put it back after.
    const scrolled = [floating, ...floating.querySelectorAll("*")].filter((el) => el.scrollTop > 0).map((el) => [el, el.scrollTop]);
    floating.style.maxHeight = "";
    // Layout size, not the painted box: an enter transition may be scaling the element right now.
    const rect = floating.getBoundingClientRect();
    const size = { width: floating.offsetWidth || rect.width, height: floating.offsetHeight || rect.height };
    const box = boundaryBox(boundary);
    const pos = box
      ? computePosition({ top: a.top - box.top, bottom: a.bottom - box.top, left: a.left - box.left, right: a.right - box.left, width: a.width, height: a.height },
        size, { placement, offset, padding: Math.min(padding, 4), viewport: { width: box.width, height: box.height } })
      : computePosition(a, size, { placement, offset, padding });
    if (box) { pos.x += box.left; pos.y += box.top; }
    floating.style.left = `${pos.x}px`;
    floating.style.top = `${pos.y}px`;
    floating.setAttribute("data-placement", pos.placement);
    if (constrainHeight && size.height > pos.maxHeight) floating.style.maxHeight = `${pos.maxHeight}px`;
    for (const [el, top] of scrolled) el.scrollTop = top;
  }
  const api = {
    show() {
      if (live) return;
      const root = getPortalRoot(portalContext ?? anchor);
      if (floating.parentNode !== root) root.append(floating);
      floating.hidden = false;
      live = new Disposer();
      autoUpdate(floating, update, live);
      update();
    },
    hide() {
      if (!live) return;
      live.dispose();
      live = null;
      floating.hidden = true;
    },
    update,
    isShown: () => live !== null,
    destroy() {
      api.hide();
      floating.remove();
    },
  };
  return api;
}
