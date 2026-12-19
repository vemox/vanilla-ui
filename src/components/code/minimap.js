/** A canvas overview of the whole file, drawn from the tokens. Decorative: the scroll bar and keyboard do the same. */
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";

export function createMinimap(scroller, disposer) {
  const canvas = h("canvas", { class: "vui-ce__minimap", "aria-hidden": "true", width: "0", height: "0", hidden: true });
  const view = h("div", { class: "vui-ce__minimapview" });
  const element = h("div", { class: "vui-ce__overview", "aria-hidden": "true", hidden: true }, canvas, view);
  const probe = h("span", {});
  let enabled = false;
  let last = null;
  let frame = 0;
  let scale = 2;

  function paint() {
    frame = 0;
    if (!enabled || !element.isConnected) return;
    const [visible, lines, entries] = last;
    const width = element.clientWidth;
    const height = element.clientHeight;
    const context = canvas.getContext?.("2d");
    if (!context || !width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.hidden = false;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.scale(ratio, ratio);
    scale = Math.min(2.5, height / Math.max(1, visible.length));
    const colors = new Map();
    element.append(probe);
    const color = (type) => {
      if (!colors.has(type)) {
        probe.className = type ? `vui-tok-${type}` : "";
        colors.set(type, getComputedStyle(probe).color);
      }
      return colors.get(type);
    };
    context.globalAlpha = 0.75;
    // very long files are sampled: one row per pixel is all that can be seen
    const stride = Math.max(1, Math.floor(1 / scale));
    for (let r = 0; r < visible.length; r += stride) {
      const line = lines[visible[r]];
      const tokens = entries[visible[r]]?.tokens ?? [[0, null]];
      for (let t = 0; t < tokens.length; t += 1) {
        const from = tokens[t][0];
        if (from > width) break;
        const piece = line.slice(from, tokens[t + 1]?.[0] ?? line.length);
        const lead = piece.length - piece.trimStart().length;
        const length = piece.trim().length;
        if (!length) continue;
        context.fillStyle = color(tokens[t][1]);
        context.fillRect(4 + from + lead, r * scale, length, Math.max(1, scale - 0.8));
      }
    }
    probe.remove();
    viewport();
  }

  function viewport() {
    if (!enabled || !last) return;
    const total = scroller.scrollHeight || 1;
    const drawn = Math.min(element.clientHeight, last[0].length * scale);
    view.style.top = `${(scroller.scrollTop / total) * drawn}px`;
    view.style.height = `${Math.min(drawn, (scroller.clientHeight / total) * drawn)}px`;
  }

  listen(disposer, element, "pointerdown", (event) => {
    event.preventDefault();
    const move = (at) => {
      const drawn = Math.min(element.clientHeight, last[0].length * scale) || 1;
      const y = at.clientY - element.getBoundingClientRect().top;
      scroller.scrollTop = (y / drawn) * scroller.scrollHeight - scroller.clientHeight / 2;
    };
    element.setPointerCapture?.(event.pointerId);
    element.onpointermove = move;
    element.onpointerup = element.onpointercancel = () => { element.onpointermove = null; };
    move(event);
  });
  disposer.add(() => cancelAnimationFrame(frame));

  return {
    element,
    get enabled() { return enabled; },
    set enabled(on) { enabled = on; element.hidden = !on; },
    draw(visible, lines, entries) {
      last = [visible, lines, entries];
      if (enabled && !frame) frame = requestAnimationFrame(paint);
    },
    viewport,
  };
}
