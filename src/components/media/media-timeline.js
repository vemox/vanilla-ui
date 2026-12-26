/** Tracks of markers and regions on a shared time axis, with a playhead, range selection and zoom. */
import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { startDrag } from "../../core/drag.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { clamp } from "../../core/utilities.js";
import { clock } from "./media-core.js";

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
/** Seconds between labelled ticks so that about `count` fit. */
export const tickStep = (duration, count = 8) => STEPS.find((step) => duration / step <= count) ?? Math.ceil(duration / count / 3600) * 3600;
const round = (n) => Math.round(n * 1000) / 1000;
/** Below one second per tick the labels need tenths, or neighbours read the same. */
const tickLabel = (at, step) => (step < 1 ? `${clock(at)}.${Math.round(at * 10) % 10}` : clock(at));

/**
 * @typedef {{ id: string, start: number, end?: number, label?: string, type?: string, locked?: boolean }} TimelineItem
 * @typedef {{ id: string, label: string, items?: TimelineItem[] }} TimelineTrack
 */

/**
 * @param {{ label: string, duration?: number, tracks?: TimelineTrack[], playhead?: number, selection?: {start:number,end:number}|null,
 *   zoom?: number, maxZoom?: number, editable?: boolean, onSeek?: (seconds: number) => void,
 *   onSelect?: (selection: {start:number,end:number}|null) => void, onItemSelect?: (trackId: string, item: TimelineItem) => void,
 *   onItemChange?: (trackId: string, item: TimelineItem) => void, className?: string }} options
 */
export function MediaTimeline(options) {
  const props = withDefaults({ duration: 0, tracks: [], playhead: 0, selection: null, zoom: 1, maxZoom: 20, editable: false }, options);
  warnUnless(props.label, "MediaTimeline needs a `label`");
  const disposer = new Disposer();
  const id = uid("mtl");
  let duration = Math.max(0, props.duration);
  let tracks = structuredClone(props.tracks);
  let playhead = 0;
  let selection = props.selection ? { ...props.selection } : null;
  let zoom = clamp(props.zoom, 1, props.maxZoom);
  let anchor = null;

  const labels = h("div", { class: "vui-mtl__labels", "aria-hidden": "true" });
  const ruler = h("div", { class: "vui-mtl__ruler", role: "slider", tabindex: "0", "aria-label": msg("Playhead"), "aria-describedby": `${id}-help`, "aria-valuemin": "0" });
  const lanes = h("div", { class: "vui-mtl__lanes" });
  const head = h("span", { class: "vui-mtl__playhead", "aria-hidden": "true" });
  const region = h("span", { class: "vui-mtl__range", "aria-hidden": "true", hidden: true });
  const content = h("div", { class: "vui-mtl__content" }, ruler, lanes, region, head);
  const scroller = h("div", { class: "vui-mtl__scroll" }, content);
  const zoomLabel = h("span", { class: "vui-mtl__zoom", "aria-live": "polite" });
  const zoomButton = (label, text, factor) => {
    const node = h("button", { type: "button", class: "vui-mtl__button", "aria-label": label, title: label }, text);
    listen(disposer, node, "click", () => setZoom(zoom * factor));
    return node;
  };
  const root = h("div", { class: ["vui-mtl", props.className], role: "group", "aria-label": props.label },
    h("div", { class: "vui-mtl__bar" }, h("span", { class: "vui-mtl__title" }, props.label), zoomButton(msg("Zoom out"), "−", 0.5), zoomLabel, zoomButton(msg("Zoom in"), "+", 2)),
    h("div", { class: "vui-mtl__body" }, labels, scroller),
    h("p", { id: `${id}-help`, class: "ui:sr-only" }, msg("Arrow keys move the playhead, Shift with an arrow selects a range, plus and minus zoom.")));

  const percent = (seconds) => `${duration ? clamp((seconds / duration) * 100, 0, 100) : 0}%`;
  const timeAt = (clientX) => {
    const box = content.getBoundingClientRect();
    return box.width ? round(clamp((clientX - box.left) / box.width, 0, 1) * duration) : 0;
  };

  function paintPlayhead(follow) {
    head.style.left = percent(playhead);
    ruler.setAttribute("aria-valuemax", String(duration));
    ruler.setAttribute("aria-valuenow", String(round(playhead)));
    ruler.setAttribute("aria-valuetext", clock(playhead));
    if (!follow || zoom === 1 || !duration) return;
    const x = (playhead / duration) * content.offsetWidth;
    if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 16) scroller.scrollLeft = x - scroller.clientWidth / 4;
  }
  function paintRange() {
    region.hidden = !selection || selection.end <= selection.start;
    if (region.hidden) return;
    region.style.left = percent(selection.start);
    region.style.width = percent(selection.end - selection.start);
  }
  function place(node, item) {
    const isRegion = item.end != null;
    node.style.left = percent(item.start);
    node.style.width = isRegion ? percent(item.end - item.start) : "";
    const when = isRegion ? `${clock(item.start)}–${clock(item.end)}` : clock(item.start);
    node.setAttribute("aria-label", `${item.label || msg("Untitled")}, ${when}`);
    node.title = node.getAttribute("aria-label");
  }
  function render() {
    // about one label per 56px of visible track, so labels never collide on a narrow screen
    const visible = scroller.clientWidth || 480;
    const step = tickStep(duration / zoom || 1, Math.max(2, Math.floor(visible / 56)));
    ruler.replaceChildren(...Array.from({ length: duration ? Math.min(Math.floor(duration / step) + 1, 600) : 0 }, (_, i) =>
      h("span", { class: "vui-mtl__tick", style: { left: percent(i * step) }, "aria-hidden": "true" }, tickLabel(i * step, step))));
    labels.replaceChildren(h("span", { class: "vui-mtl__corner" }), ...tracks.map((t) => h("span", { class: "vui-mtl__label" }, t.label)));
    lanes.replaceChildren(...tracks.map((track) => h("div", { class: "vui-mtl__lane", "data-track": track.id, role: "group", "aria-label": track.label },
      (track.items ?? []).map((item) => {
        const isRegion = item.end != null;
        const movable = props.editable && !item.locked;
        const node = h("button", { type: "button", class: "vui-mtl__item", "data-item": item.id, "data-shape": isRegion ? "region" : "marker", "data-type": item.type ?? null, "data-movable": movable ? "" : null },
          movable && isRegion ? h("span", { class: "vui-mtl__handle", "data-edge": "start" }) : null,
          h("span", { class: "vui-mtl__text" }, item.label ?? ""),
          movable && isRegion ? h("span", { class: "vui-mtl__handle", "data-edge": "end" }) : null);
        place(node, item);
        return node;
      }))));
    content.style.width = `${zoom * 100}%`;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    paintPlayhead(false);
    paintRange();
  }
  const find = (node) => {
    const trackId = node.closest("[data-track]")?.getAttribute("data-track");
    const item = tracks.find((t) => t.id === trackId)?.items?.find((i) => i.id === node.getAttribute("data-item"));
    return item ? { trackId, item } : null;
  };
  /** New position of an item, kept inside the recording. `edge` resizes one side only. */
  function shifted(item, delta, edge) {
    if (item.end == null) return { ...item, start: round(clamp(item.start + delta, 0, duration)) };
    if (edge === "start") return { ...item, start: round(clamp(item.start + delta, 0, item.end)) };
    if (edge === "end") return { ...item, end: round(clamp(item.end + delta, item.start, duration)) };
    const length = item.end - item.start;
    const start = round(clamp(item.start + delta, 0, Math.max(0, duration - length)));
    return { ...item, start, end: round(start + length) };
  }
  function seek(seconds) {
    playhead = clamp(seconds, 0, duration);
    paintPlayhead(true);
    props.onSeek?.(playhead);
  }
  function select(next) {
    selection = next && next.end > next.start ? { start: round(next.start), end: round(next.end) } : null;
    paintRange();
    props.onSelect?.(selection && { ...selection });
  }
  function setZoom(value) {
    const centre = duration ? playhead / duration : 0;
    zoom = clamp(value, 1, props.maxZoom);
    render();
    scroller.scrollLeft = centre * content.offsetWidth - scroller.clientWidth / 2;
  }

  /* ---- pointer ---- */
  listen(disposer, content, "pointerdown", (event) => {
    if (event.button > 0 || !duration) return;
    const target = /** @type {Element} */ (event.target);
    const node = /** @type {HTMLElement|null} */ (target.closest("[data-item]"));
    if (node) {
      const found = find(node);
      if (!found) return;
      props.onItemSelect?.(found.trackId, { ...found.item });
      if (!node.hasAttribute("data-movable")) return;
      const edge = target.closest("[data-edge]")?.getAttribute("data-edge") ?? undefined;
      const from = timeAt(event.clientX);
      let next = found.item;
      startDrag(event, {
        threshold: 3, container: scroller,
        onMove: ({ x }) => { next = shifted(found.item, timeAt(x) - from, edge); place(node, next); },
        onDrop: () => { Object.assign(found.item, next); props.onItemChange?.(found.trackId, { ...next }); },
        onCancel: () => place(node, found.item),
      });
      return;
    }
    const start = timeAt(event.clientX);
    const scrubbing = Boolean(target.closest(".vui-mtl__ruler"));
    const previous = selection;
    seek(start);
    startDrag(event, {
      threshold: 3, container: scroller,
      onMove: ({ x }) => {
        const now = timeAt(x);
        if (scrubbing) return seek(now);
        selection = { start: Math.min(start, now), end: Math.max(start, now) };
        paintRange();
      },
      onDrop: () => { if (!scrubbing) select(selection); },
      onCancel: () => { selection = previous; paintRange(); },
    });
  });

  /* ---- keyboard ---- */
  const stepSize = (event) => (event.shiftKey && event.ctrlKey ? 10 : duration > 600 ? 5 : 1);
  listen(disposer, root, "keydown", (event) => {
    if (event.key === "+" || event.key === "=") { event.preventDefault(); return setZoom(zoom * 2); }
    if (event.key === "-") { event.preventDefault(); return setZoom(zoom / 2); }
    const target = /** @type {Element} */ (event.target);
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (target === ruler) {
      if (event.key === "Home" || event.key === "End") { event.preventDefault(); return seek(event.key === "Home" ? 0 : duration); }
      if (event.key === "Escape" && selection) { event.preventDefault(); return select(null); }
      if (!direction) return;
      event.preventDefault();
      const from = playhead;
      if (!event.shiftKey) { anchor = null; return seek(from + direction * stepSize(event)); }
      anchor ??= from;
      seek(from + direction * stepSize(event));
      return select({ start: Math.min(anchor, playhead), end: Math.max(anchor, playhead) });
    }
    const node = /** @type {HTMLElement|null} */ (target.closest("[data-item]"));
    if (!node || !direction || !node.hasAttribute("data-movable")) return;
    event.preventDefault();
    const found = find(node);
    // Alt resizes the end of a region; without it the whole item moves
    const next = shifted(found.item, direction * stepSize(event), event.altKey && found.item.end != null ? "end" : undefined);
    Object.assign(found.item, next);
    place(node, next);
    props.onItemChange?.(found.trackId, { ...next });
  });
  listen(disposer, lanes, "click", (event) => {
    const node = /** @type {Element} */ (event.target).closest("[data-item]");
    if (!node || event.detail !== 0) return; // keyboard activation; the pointer path ran on pointerdown
    const found = find(node);
    if (!found) return;
    seek(found.item.start);
    props.onItemSelect?.(found.trackId, { ...found.item });
  });
  render();
  if (typeof ResizeObserver !== "undefined") {
    let width = 0;
    const resize = new ResizeObserver(() => {
      if (Math.abs(scroller.clientWidth - width) < 24) return;
      width = scroller.clientWidth;
      render();
    });
    resize.observe(scroller);
    disposer.add(() => resize.disconnect());
  }

  return defineComponent(root, "media-timeline", disposer, {
    setDuration(seconds) {
      const next = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
      if (next === duration) return;
      duration = next;
      render();
    },
    setTracks(next) {
      tracks = structuredClone(next);
      const focused = lanes.contains(document.activeElement) ? document.activeElement.getAttribute("data-item") : null;
      render();
      if (focused != null) [...lanes.querySelectorAll("[data-item]")].find((n) => n.getAttribute("data-item") === focused)?.focus();
    },
    getTracks: () => structuredClone(tracks),
    setPlayhead(seconds) {
      playhead = clamp(seconds || 0, 0, duration);
      paintPlayhead(true);
    },
    getPlayhead: () => playhead,
    setSelection(next) {
      selection = next && next.end > next.start ? { start: next.start, end: next.end } : null;
      paintRange();
    },
    getSelection: () => selection && { ...selection },
    setZoom,
    getZoom: () => zoom,
  });
}
