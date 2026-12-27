import { h } from "../dom.js";
import { contrast, fromOklch, parseRgb, toHex, toOklch } from "./colour.js";

const CELLS = 36;
const AXES = [
  { label: "Lightness", max: 100, of: ([L]) => L * 100, at: ([, C, H], v) => [v / 100, C, H], format: (v) => `${Math.round(v)} %` },
  { label: "Strength", max: 100, of: ([, C]) => C / 0.32 * 100, at: ([L, , H], v) => [L, v / 100 * 0.32, H], format: (v) => `${Math.round(v)} %` },
  { label: "Hue", max: 359, of: ([, , H]) => H, at: ([L, C], v) => [L, C, v], format: (v) => `${Math.round(v)}°` },
];

export function strip({ label, max, format }) {
  const cells = h("span", { class: "st-strip__cells", "aria-hidden": "true" }, Array.from({ length: CELLS }, () => h("i")));
  const range = h("input", { type: "range", min: 0, max, step: 1, "aria-label": label });
  const out = h("output", {}, "");
  const root = h("label", { class: "st-strip" }, h("span", { class: "st-strip__name" }, label, out), h("span", { class: "st-strip__track" }, cells, range));
  return {
    root, range,
    show(value, colourAt) {
      range.value = String(Math.round(value));
      range.setAttribute("aria-valuetext", format(value));
      out.textContent = format(value);
      const on = Math.round(value / max * (CELLS - 1));
      [...cells.children].forEach((cell, i) => { cell.style.background = colourAt(i / (CELLS - 1) * max); cell.toggleAttribute("data-on", i === on); });
    },
  };
}

let open = null;

export function colourField({ label, value, inherited, start, note, ground, onInput, onClear }) {
  const chip = h("span", { class: "st-colour__chip" });
  const code = h("code");
  const state = h("span", { class: "st-colour__state" });
  const button = h("button", { type: "button", class: "st-colour__open", "aria-expanded": "false" }, chip, h("span", { class: "st-colour__name" }, label, state), code);
  const clear = h("button", { type: "button", class: "dk-btn", "data-quiet": true }, "Reset");
  const body = h("div", { class: "st-colour__body", hidden: true });
  const root = h("div", { class: "st-colour" }, h("div", { class: "st-colour__row" }, button, clear), body);
  let now = value ?? inherited ?? null;
  let lch = null;
  let parts = null;

  const show = () => {
    chip.style.background = now ?? "none";
    code.textContent = now ?? "";
    clear.hidden = !onClear || value === null || value === undefined;
    state.textContent = value === null || value === undefined ? (now ? "worked out" : "library default") : note ?? "";
    button.setAttribute("aria-label", `${label}, ${now ?? "library default"}. Edit`);
    if (!parts) return;
    const from = now ?? start?.() ?? "#808080";
    if (!parseRgb(from)) return;
    lch ??= toOklch(from);
    parts.strips.forEach((one, i) => one.show(AXES[i].of(lch), (v) => fromOklch(AXES[i].at(lch, v))));
    if (document.activeElement !== parts.field) parts.field.value = now ?? "";
    parts.field.setAttribute("aria-invalid", "false");
    const back = ground?.();
    const ratio = back && now && contrast(now, back);
    parts.info.textContent = ratio ? `${ratio.toFixed(1)} : 1 on its background` : "";
  };
  const put = (next) => { now = next; value = next; onInput(next); show(); };
  const build = () => {
    const strips = AXES.map((axis) => strip(axis));
    strips.forEach((one, i) => one.range.addEventListener("input", () => { lch = AXES[i].at(lch, Number(one.range.value)); put(fromOklch(lch)); }));
    const field = h("input", { type: "text", class: "st-text", "aria-label": `${label} as text`, spellcheck: "false", autocomplete: "off" });
    field.addEventListener("input", () => {
      const rgb = parseRgb(/^[0-9a-f]{6}$/i.test(field.value.trim()) ? `#${field.value.trim()}` : field.value);
      field.setAttribute("aria-invalid", String(!rgb));
      if (rgb) { lch = null; put(toHex(rgb)); }
    });
    const info = h("span", { class: "st-note" });
    const drop = globalThis.EyeDropper ? h("button", { type: "button", class: "dk-btn", onclick: async () => { try { const { sRGBHex } = await new EyeDropper().open(); lch = null; put(toHex(parseRgb(sRGBHex))); } catch { return; } } }, "Pick from screen") : null;
    parts = { strips, field, info };
    body.replaceChildren(...strips.map((one) => one.root), h("div", { class: "st-line" }, field, drop), info);
  };
  const flip = (on) => {
    if (on && open && open !== flip) open(false);
    open = on ? flip : open === flip ? null : open;
    body.hidden = !on;
    button.setAttribute("aria-expanded", String(on));
    if (on && !parts) build();
    if (on) { lch = null; show(); }
  };
  button.addEventListener("click", () => flip(body.hidden));
  clear.addEventListener("click", () => { onClear(); button.focus(); });
  show();
  return { root, update(next) { value = next.value; now = next.value ?? next.inherited; lch = null; show(); } };
}
