/*
 * Theme studio: every --vui-* token in one place, with a live preview, a contrast report and an export. The maths is in
 * site/studio/model.js; this file is the page. One rule keeps it simple: `commit(patch)` changes the state, and every control
 * has a `sync()` that shows it, so presets, undo, links and imports all take the same path.
 */
import { parseRgb, toHex, toOklch, fromOklch } from "../../studio/colour.js";
import { TOKENS, TOKEN, TOKEN_GROUPS, validValue } from "../../studio/tokens.js";
import { DEFAULTS, DENSITIES, EASINGS, FONTS, MONO_FONTS, PRESETS, RANGES, SCHEMES, audit, build, countChanges, decode, encode, fromPreset, fullValues, importCss, repair, repairAll, sanitize, slugOf, surprise,
  toCss, toJson, toSetup, toTailwind, valueOf, withOverride } from "../../studio/model.js";
import { SCENES } from "../../studio/scenes.js";
import { listen, send } from "../../studio/bridge.js";
import { isUsed, remove, save, saved, use } from "../../studio/site-theme.js";

const PLURAL = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Any CSS colour the browser knows -> hex, for the contrast report and the swatches. */
let probe = null;
const cache = new Map();
function readColour(value) {
  if (parseRgb(value)) return toHex(parseRgb(value));
  if (cache.has(value)) return cache.get(value);
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  let out = value;
  if (probe && CSS.supports("color", value)) {
    probe.canvas.width = probe.canvas.height = 1;
    probe.fillStyle = value;
    probe.fillRect(0, 0, 1, 1);
    out = toHex([...probe.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255));
  }
  cache.set(value, out);
  return out;
}

export function studioPage(ctx, route) {
  const { lib } = ctx;
  const { h, AppIcon, Button, CodeBlock, ColorInput, CopyButton, DropdownMenu, IconButton, Modal, NativeSelect, SegmentedControl, Slider, Switch, Tabs, Textarea, toast } = lib;

  /* ---------------------------------------------------------------- state ---------------------------------------------------------------- */
  const mine = saved().state;
  let state = mine ?? sanitize({});
  let built = build(state);
  const past = [];
  const future = [];
  let lastEdit = { key: "", at: 0 };
  const syncs = [];
  const onSync = (fn) => { syncs.push(fn); fn(); return fn; };
  let usageCounts = null; // until the preview has counted; stays null when the page is opened from disk
  let saveTimer = 0;
  let frameTimer = 0;

  /** Change the state. Quick changes of one control (dragging a slider) count as one step for undo. */
  function commit(patch, key = Object.keys(patch).join()) {
    const next = sanitize({ ...state, ...patch });
    if (encode(next) === encode(state)) return;
    const now = Date.now();
    if (key !== lastEdit.key || now - lastEdit.at > 800) { past.push(state); if (past.length > 100) past.shift(); }
    lastEdit = { key, at: now };
    future.length = 0;
    show(next);
  }
  function show(next) {
    state = next;
    built = build(state);
    cancelAnimationFrame(frameTimer);
    frameTimer = requestAnimationFrame(refresh);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { save(state); if (isUsed()) use(lib, state); }, 250);
  }
  function refresh() { for (const fn of syncs) fn(); paint(); }
  const step = (from, to) => { if (!from.length) return; to.push(state); lastEdit = { key: "", at: 0 }; show(from.pop()); };
  const undo = () => step(past, future);
  const redo = () => step(future, past);

  /** Names this page gave; a name the reader typed stays when they try another starting point. */
  const given = new Set([DEFAULTS.name, ...PRESETS.map((p) => p.name)]);
  const nameFor = (name) => (given.has(state.name) ? name : state.name);
  function shuffle() { const next = surprise(); const name = nameFor(next.name); given.add(next.name); commit({ ...next, name, overrides: {} }, `surprise:${Date.now()}`); }

  /* ---------------------------------------------------------------- small controls ---------------------------------------------------------------- */
  const field = (el, ...more) => h("div", { class: "st-field" }, el, ...more);
  const note = (text) => h("p", { class: "st-note" }, text);
  const block = (title, text, ...content) => h("section", { class: "st-block" }, h("header", { class: "st-block__head" }, h("h3", {}, title), text ? h("p", {}, text) : null), content);

  /** A slider for one number of the state, with a button that brings the kit's value back once it differs. */
  function range(key, { label, description, format = String, track, shown = (v) => v }) {
    const [min, max, stepSize] = RANGES[key];
    const slider = Slider({ label, description, min, max, step: stepSize, defaultValue: shown(state[key]) ?? 0, formatValue: format, onInput: (value) => commit({ [key]: value }), className: track ? `st-track st-track--${track}` : undefined });
    const back = resetButton(label, () => commit({ [key]: DEFAULTS[key] }));
    onSync(() => { const value = shown(state[key]) ?? 0; if (slider.getValue() !== value) slider.setValue(value); back.hidden = state[key] === DEFAULTS[key]; });
    return h("div", { class: "st-range" }, slider, back);
  }
  function resetButton(label, onClick) { return IconButton({ icon: "rotate-ccw", label: `Reset ${label.toLowerCase()}`, variant: "ghost", size: "sm", className: "st-reset", onClick }); }

  function choice(key, label, list, { hint } = {}) {
    const control = SegmentedControl({ label, fullWidth: true, defaultValue: String(state[key]), options: list.map((o) => ({ value: String(o.id), label: o.label })), onChange: (value) => commit({ [key]: typeof DEFAULTS[key] === "number" ? Number(value) : value }) });
    onSync(() => { if (control.getValue() !== String(state[key])) control.setValue(String(state[key])); });
    return hint ? field(control, note(hint)) : field(control);
  }
  function toggle(key, label, description) {
    const control = Switch({ label, description, defaultChecked: state[key], onChange: (on) => commit({ [key]: on }) });
    onSync(() => { if (control.getValue() !== state[key]) control.setValue(state[key]); });
    return field(control);
  }

  /** Swatch, name, hex field. `auto` shows the colour that is worked out while nothing is chosen. */
  function colourRow({ label, text, get, set, auto, isSet }) {
    const id = lib.uid("st-colour");
    const picker = h("input", { type: "color", class: "st-colour__pick", "aria-label": `${label}, colour picker` });
    const input = h("input", { type: "text", id, class: "st-colour__hex", spellcheck: "false", autocomplete: "off", maxlength: "7" });
    const tag = h("span", { class: "st-colour__auto" }, "Auto");
    const back = resetButton(label, () => set(null));
    const row = h("div", { class: "st-colour" }, h("span", { class: "st-colour__chip" }, picker), h("div", { class: "st-colour__text" }, h("label", { for: id }, label), text ? h("span", {}, text) : null), tag, input, back);
    picker.addEventListener("input", () => set(picker.value));
    input.addEventListener("input", () => { const value = parseHex(input.value); input.toggleAttribute("data-bad", !value); if (value) set(value); });
    input.addEventListener("blur", () => { input.removeAttribute("data-bad"); input.value = get() ?? auto(); });
    onSync(() => {
      const value = readColour(get() ?? auto());
      picker.value = value;
      row.style.setProperty("--st-chip", value);
      if (document.activeElement !== input) input.value = value;
      const own = isSet ? isSet() : get() !== null;
      tag.hidden = own;
      back.hidden = !own;
    });
    return row;
  }
  const parseHex = (text) => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim()); return m ? toHex(parseRgb(`#${m[1]}`)) : null; };
  const ownColour = (key, label, text, token, scheme = "light") => colourRow({ label, text, get: () => state[key], set: (value) => commit({ [key]: value }), auto: () => valueOf(built, token, scheme) });

  /* ---------------------------------------------------------------- sections ---------------------------------------------------------------- */
  const has = (...parts) => (name) => parts.some((part) => name.startsWith(`--vui-${part}`));
  const SECTIONS = [
    { id: "start", icon: "grid", label: "Start", title: "Start", text: "Pick a starting point, then change what you like. Every control works from any of them.", make: startSection },
    { id: "colours", icon: "palette", label: "Colours", title: "Colours", text: "One main colour is enough. The rest is worked out from it and kept readable.", match: (n) => TOKEN.get(n).type === "color" && TOKEN.get(n).group !== "Code colours",
      now: () => `Main ${state.primary}`, make: coloursSection },
    { id: "type", icon: "text-larger", label: "Type", title: "Type", text: "Fonts, text size and how heavy titles are.", match: has("font", "text-xs", "text-sm", "text-md", "text-lg", "text-xl", "text-2xl", "weight", "leading"),
      now: () => `${FONTS.find((f) => f.id === state.font).label}, ${state.textScale} %`, make: typeSection },
    { id: "shape", icon: "crop", label: "Shape", title: "Shape", text: "One corner size sets the whole family, from badges to dialogs.", match: has("radius"), now: () => (state.radius ? `${state.radius} px corners` : "Square corners"), make: shapeSection },
    { id: "size", icon: "maximize", label: "Size", title: "Size", text: "How tall buttons and fields are.", match: has("height", "sidebar-width"), now: () => DENSITIES.find((d) => d.id === state.density).label, make: sizeSection },
    { id: "depth", icon: "layers", label: "Depth", title: "Depth", text: "Shadows, and the light on filled buttons.", match: has("shadow", "highlight", "sheen", "subtle"), now: () => (state.shadow ? `Shadows ${state.shadow} %` : "Flat"), make: depthSection },
    { id: "motion", icon: "activity", label: "Motion", title: "Motion", text: "How long things move, and how.", match: has("motion", "ease"), now: () => (state.speed ? `${EASINGS.find((e) => e.id === state.easing).label}, ${state.speed} %` : "Off"), make: motionSection },
    { id: "tokens", icon: "key", label: "Tokens", title: "All tokens", text: "Every value a theme can set. What you type here wins over the other sections.", now: () => `${TOKENS.length} values`, make: tokensSection },
    { id: "contrast", icon: "eye", label: "Contrast", title: "Contrast", text: "Can everyone read it? Text needs 4.5 to 1, edges and the focus ring 3 to 1 (WCAG AA).", make: contrastSection },
  ];
  const changedIn = (section) => (section.match ? [...new Set(["light", "dark", "shared", "motion"].flatMap((part) => Object.keys(built[part])))].filter((name) => TOKEN.has(name) && section.match(name)).length : 0);

  /** A small picture of a theme: its page, a card, text lines, a button and a field, in light and dark. */
  function thumb(theme) {
    const half = (scheme) => {
      const v = (name) => valueOf(theme, `--vui-${name}`, scheme);
      const el = h("span", { class: "st-thumb__half" }, h("span", { class: "st-thumb__card" }, h("i", { class: "st-thumb__title" }), h("i", { class: "st-thumb__line" }), h("span", { class: "st-thumb__row" }, h("i", { class: "st-thumb__btn" }), h("i", { class: "st-thumb__field" }))));
      for (const [prop, name] of [["bg", "background"], ["card", "surface-elevated"], ["line", "border"], ["text", "foreground"], ["muted", "text-muted"], ["main", "primary"], ["edge", "border-strong"], ["radius", "radius-md"], ["shadow", "shadow-sm"]]) el.style.setProperty(`--t-${prop}`, v(name));
      return el;
    };
    return h("span", { class: "st-thumb", "aria-hidden": "true" }, half("light"), half("dark"));
  }

  function startSection() {
    const cards = PRESETS.map((preset) => {
      const theme = fromPreset(preset);
      const card = h("button", { type: "button", class: "st-preset", "data-preset": preset.id }, thumb(build(theme)), h("span", { class: "st-preset__name" }, preset.name), h("span", { class: "st-preset__text" }, preset.text));
      card.style.fontFamily = preset.set.font ? FONTS.find((f) => f.id === preset.set.font).stack : "";
      card.addEventListener("click", () => commit({ ...fromPreset(preset), name: nameFor(fromPreset(preset).name), overrides: {} }, `preset:${preset.id}`));
      const code = encode({ ...theme, name: DEFAULTS.name });
      onSync(() => card.setAttribute("aria-pressed", String(encode({ ...state, name: DEFAULTS.name }) === code)));
      return h("li", {}, card);
    });
    const overview = SECTIONS.filter((s) => s.now).map((section) => {
      const value = h("span", { class: "st-over__now" });
      const badge = h("span", { class: "st-over__count" });
      const card = h("button", { type: "button", class: "st-over", onClick: () => open(section.id, true) }, AppIcon({ name: section.icon, size: 16 }), h("span", { class: "st-over__name" }, section.title), value, badge, AppIcon({ name: "chevron-right", size: 14, className: "st-over__go" }));
      onSync(() => { value.textContent = section.now(); const n = section.id === "tokens" ? countOverrides() : changedIn(section); badge.textContent = n ? `${n} changed` : ""; badge.hidden = !n; });
      return h("li", {}, card);
    });
    return [
      block("Starting points", null, h("ul", { class: "st-presets", role: "list" }, cards),
        h("div", { class: "st-row" }, Button({ label: "Surprise me", variant: "outline", size: "sm", iconStart: "shuffle", onClick: shuffle }), Button({ label: "Import CSS", variant: "ghost", size: "sm", iconStart: "upload", onClick: () => openExport("import") }))),
      block("What you can change", null, h("ul", { class: "st-overview", role: "list" }, overview)),
    ];
  }
  const countOverrides = () => Object.values(state.overrides).reduce((sum, values) => sum + Object.keys(values).length, 0);

  function coloursSection() {
    const main = ColorInput({ label: "Main colour", defaultValue: state.primary, presets: ["#4f46e5", "#0369a1", "#227670", "#127e3c", "#c03f08", "#d51b1f", "#be185d", "#7c3aed", "#27272a"], onInput: (value) => value && commit({ primary: value }) });
    const moved = h("p", { class: "st-note", role: "status" });
    onSync(() => {
      if (main.getValue() !== state.primary) main.setValue(state.primary);
      const [light, dark] = SCHEMES.map((s) => valueOf(built, "--vui-primary", s));
      moved.textContent = state.exact ? "Used exactly as it is, in light and dark. The contrast report tells you where it is hard to read."
        : light === state.primary ? `Used as it is in light, ${dark} in dark.` : `${light} in light and ${dark} in dark, so text and links stay readable.`;
    });
    const slope = h("div", { class: "st-ramp", "aria-hidden": "true" }, Array.from({ length: 11 }, () => h("i", {})));
    onSync(() => { const [, C, H] = toOklch(state.primary); [...slope.children].forEach((el, i) => { el.style.background = fromOklch([0.97 - i * 0.078, C * (i < 2 ? 0.25 + i * 0.3 : 1), H]); }); });
    return [
      block("Brand", null, field(main, slope, moved), ownColour("primaryDark", "In dark", "The same colour, for dark", "--vui-primary", "dark"), toggle("exact", "Keep my exact colour", "Do not move it, even where it is hard to read.")),
      block("Greys", "Page, panels, text and lines share one tint.",
        range("tint", { label: "Strength", format: (v) => (v ? `${v} %` : "Pure grey") }),
        toggle("tintFollows", "Match the main colour"),
        range("tintHue", { label: "Hue", format: (v) => `${v}°`, track: "hue", shown: (v) => v ?? Math.round(toOklch(valueOf(built, "--vui-border", "light"))[2]) }),
        range("contrast", { label: "Contrast", format: (v) => (v > 0 ? `+${v}` : String(v)), description: "Text and lines against the page." })),
      block("Page", null, range("paper", { label: "Paper, in light", format: (v) => (v ? `${v} %` : "White") }), range("depth", { label: "Depth, in dark", format: (v) => (v === -100 ? "Black" : v > 0 ? `+${v}` : String(v)) })),
      block("Other brand colours", null, ownColour("secondary", "Secondary", "Quiet filled buttons", "--vui-secondary"), ownColour("accent", "Accent", "For your own pages", "--vui-accent")),
      block("Status", "Each is made readable in light and dark.", ownColour("success", "Success", "Saved, online", "--vui-success"), ownColour("warning", "Warning", "Ending soon", "--vui-warning"), ownColour("danger", "Danger", "Delete, errors", "--vui-danger"), ownColour("info", "Info", "Neutral news", "--vui-info")),
    ];
  }

  function typeSection() {
    const name = lib.uid("st-font");
    const fonts = FONTS.map((font) => {
      const radio = h("input", { type: "radio", name, value: font.id, class: "st-font__radio" });
      const item = h("label", { class: "st-font" }, radio, h("span", { class: "st-font__sample", style: { fontFamily: font.stack }, "aria-hidden": "true" }, "Ag"), h("span", { class: "st-font__body" }, h("span", { class: "st-font__name" }, font.label), h("span", { class: "st-font__note" }, font.note)));
      radio.addEventListener("change", () => commit({ font: font.id }));
      onSync(() => { radio.checked = state.font === font.id; });
      return item;
    });
    const mono = NativeSelect({ label: "Code font", options: MONO_FONTS.map((f) => ({ value: f.id, label: f.label })), defaultValue: state.mono, onChange: (value) => commit({ mono: value }) });
    onSync(() => { if (mono.getValue?.() !== state.mono) mono.setValue?.(state.mono); });
    return [
      block("Font", "Families that are already on people's devices, so a theme loads nothing.", h("fieldset", { class: "st-fonts" }, h("legend", { class: "st-hidden" }, "Font"), fonts)),
      block("Size and weight", null, range("textScale", { label: "Text size", format: (v) => `${v} %` }), choice("weight", "Titles", [{ id: 500, label: "Medium" }, { id: 600, label: "Semi" }, { id: 700, label: "Bold" }, { id: 800, label: "Extra" }]), field(mono)),
      note("Your own font? Set font-sans under All tokens and load the font file on your page."),
    ];
  }

  function shapeSection() {
    const picks = [0, 4, 9, 14, 18].map((radius) => {
      const button = h("button", { type: "button", class: "st-corner", "aria-label": radius ? `${radius} pixels` : "0 pixels, square", onClick: () => commit({ radius }) }, h("i", { style: { borderTopLeftRadius: `${radius * 1.4}px` } }), h("span", { "aria-hidden": "true" }, String(radius)));
      onSync(() => button.setAttribute("aria-pressed", String(state.radius === radius)));
      return button;
    });
    const parts = [["radius-sm", "Badges, menu items"], ["radius-md", "Buttons, fields"], ["radius-lg", "Menus, tables"], ["radius-xl", "Cards, dialogs"]];
    const list = h("ul", { class: "st-parts", role: "list" }, parts.map(([token, text]) => {
      const value = h("code", {});
      const box = h("i", {});
      onSync(() => { const now = valueOf(built, `--vui-${token}`); value.textContent = now === "0" ? "0" : `${Math.round(parseFloat(now) * 160) / 10} px`; box.style.borderTopLeftRadius = now; });
      return h("li", {}, box, h("span", {}, text), value);
    }));
    return [block("Corners", null, h("div", { class: "st-corners", role: "group", "aria-label": "Quick picks" }, picks), range("radius", { label: "Corner size", format: (v) => (v ? `${v} px` : "Square") })), block("What it means", null, list)];
  }

  function sizeSection() {
    const bars = h("ul", { class: "st-parts", role: "list" }, [["height-sm", "Small"], ["height-md", "Normal"], ["height-lg", "Large"]].map(([token, text]) => {
      const value = h("code", {});
      const bar = h("i", { class: "st-bar" });
      onSync(() => { const now = valueOf(built, `--vui-${token}`); value.textContent = `${Math.round(parseFloat(now) * 160) / 10} px`; bar.style.height = `${parseFloat(now) * 8}px`; });
      return h("li", {}, bar, h("span", {}, `${text} button or field`), value);
    }));
    return [block("Density", null, choice("density", "Height of controls", DENSITIES), bars), note("On touch screens small targets stay at least 24 pixels. For phones, Roomy is the safer choice.")];
  }

  function depthSection() {
    const cards = h("div", { class: "st-shadows", "aria-hidden": "true" }, ["sm", "md", "lg", "xl"].map((size) => { const el = h("span", {}, size); onSync(() => { el.style.boxShadow = valueOf(built, `--vui-shadow-${size}`, "light"); }); return el; }));
    return [block("Shadows", null, range("shadow", { label: "Strength", format: (v) => (v ? `${v} %` : "Flat") }), cards), block("Filled buttons", null, toggle("sheen", "Sheen and top light", "A soft gradient and one light pixel line on top."))];
  }

  function motionSection() {
    const dot = h("i", {});
    const lane = h("div", { class: "st-lane", "aria-hidden": "true" }, dot);
    let side = false;
    let motion = null;
    const play = () => {
      const scale = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : parseFloat(valueOf(built, "--vui-motion-scale"));
      const from = side ? "calc(100% - 1.5rem)" : "0%";
      side = !side;
      const to = side ? "calc(100% - 1.5rem)" : "0%";
      dot.style.left = to;
      motion?.cancel();
      if (scale) motion = dot.animate([{ left: from }, { left: to }], { duration: 420 * scale, easing: valueOf(built, "--vui-ease-out") });
    };
    return [block("Speed and feel", null, range("speed", { label: "Length", format: (v) => (v ? `${v} %` : "No motion") }), choice("easing", "Curve", EASINGS), h("div", { class: "st-play" }, lane, Button({ label: "Play", variant: "outline", size: "sm", iconStart: "play", onClick: play }))),
      note("Readers who ask their device for less motion get none, whatever you choose here. The export keeps that rule.")];
  }

  let tokenQuery = null;
  function tokensSection() {
    let scheme = "light";
    const search = h("input", { type: "search", class: "vui-control st-search", placeholder: "Search 79 tokens", "aria-label": "Search tokens", autocomplete: "off", spellcheck: "false" });
    search.placeholder = `Search ${TOKENS.length} tokens`;
    const only = Switch({ label: "Only changed", size: "sm", onChange: () => filter() });
    const picked = h("p", { class: "st-picked", hidden: true });
    let limit = null;
    const status = h("p", { class: "st-note", role: "status" });
    const rows = TOKENS.map((token) => {
      const id = lib.uid("st-token");
      const input = h("input", { type: "text", id, class: "st-token__value", spellcheck: "false", autocomplete: "off", "aria-describedby": `${id}-d` });
      const picker = token.type === "color" ? h("input", { type: "color", class: "st-colour__pick", "aria-label": `${token.short}, colour picker` }) : null;
      const chip = picker ? h("span", { class: "st-colour__chip" }, picker) : null;
      const used = h("span", { class: "st-token__used" });
      const back = resetButton(token.short, () => setToken(null));
      const row = h("li", { class: "st-token", "data-token": token.name }, chip ?? h("span", { class: "st-token__type", "aria-hidden": "true" }, { length: "px", number: "1", percent: "%", font: "Aa", shadow: "▣", image: "◐", easing: "~" }[token.type]),
        h("div", { class: "st-token__text" }, h("label", { for: id }, token.short), h("span", { id: `${id}-d` }, token.text), used), h("div", { class: "st-token__edit" }, input, back));
      const current = () => valueOf(built, token.name, scheme);
      const own = () => state.overrides[token.scheme ? scheme : "shared"][token.name];
      const setToken = (value) => commit({ overrides: withOverride(state, token.name, value, scheme).overrides }, `token:${token.name}:${scheme}`);
      input.addEventListener("change", () => {
        const value = input.value.trim();
        if (!value) setToken(null);
        else if (validValue(token.name, value) && (token.type !== "color" || CSS.supports("color", value))) { input.removeAttribute("aria-invalid"); setToken(value); }
        else { input.setAttribute("aria-invalid", "true"); toast({ title: `Not a value for ${token.short}`, description: { color: "Use a colour such as #287a74 or oklch(0.7 0.1 200).", length: "Use a length such as 0.5rem or 8px.", number: "Use a number.", easing: "Use a curve such as cubic-bezier(0.2, 0, 0, 1)." }[token.type] ?? "Check the spelling.", variant: "error" }); }
      });
      picker?.addEventListener("input", () => setToken(picker.value));
      const sync = () => {
        const value = current();
        if (document.activeElement !== input || !input.hasAttribute("aria-invalid")) { input.value = value; input.removeAttribute("aria-invalid"); }
        if (picker) { const hex = readColour(value); picker.value = /^#[0-9a-f]{6}$/.test(hex) ? hex : "#000000"; row.style.setProperty("--st-chip", value); }
        const n = usageCounts?.[token.name] ?? 0;
        used.hidden = !usageCounts;
        used.textContent = n ? `Read by ${PLURAL(n, "style rule")}` : "Not read by components: it is there for your own pages";
        back.hidden = own() === undefined;
        row.toggleAttribute("data-changed", own() !== undefined || token.name in built.shared || token.name in built.motion || (token.scheme && token.name in built[scheme]));
      };
      return { token, row, sync };
    });
    const groups = TOKEN_GROUPS.map((group) => ({ el: h("section", { class: "st-group" }, h("h3", {}, group), h("ul", { role: "list" }, rows.filter((r) => r.token.group === group).map((r) => r.row))), rows: rows.filter((r) => r.token.group === group) }));
    const schemePick = SegmentedControl({ ariaLabel: "Values for", size: "sm", defaultValue: scheme, options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }], onChange: (value) => { scheme = value; sync(); } });
    function filter() {
      const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const { token, row } of rows) {
        const text = `${token.name} ${token.text} ${token.group}`.toLowerCase();
        row.hidden = !words.every((w) => text.includes(w)) || (only.getValue() && !row.hasAttribute("data-changed")) || Boolean(limit && !limit.includes(token.name));
        if (!row.hidden) shown += 1;
      }
      for (const group of groups) group.el.hidden = group.rows.every((r) => r.row.hidden);
      status.textContent = shown === TOKENS.length ? "" : shown ? PLURAL(shown, "token") : "No token matches.";
      status.hidden = shown === TOKENS.length;
    }
    const sync = () => { for (const r of rows) r.sync(); filter(); };
    search.addEventListener("input", filter);
    /** Show only the tokens of one component (from "Find" in the preview). */
    tokenQuery = (name, tokens) => {
      limit = tokens;
      picked.hidden = !tokens;
      if (tokens) picked.replaceChildren(h("span", {}, "Tokens of ", h("strong", {}, name)), Button({ label: "Show all", variant: "ghost", size: "sm", onClick: () => tokenQuery("", null) }));
      search.value = "";
      filter();
    };
    onSync(sync);
    return [h("div", { class: "st-tools" }, search, h("div", { class: "st-tools__row" }, schemePick, only), picked, status), groups.map((g) => g.el)];
  }

  function contrastSection() {
    const summary = h("div", { class: "st-score", role: "status" });
    const lists = SCHEMES.map((scheme) => ({ scheme, el: h("ul", { class: "st-pairs", role: "list" }) }));
    const all = Button({ label: "Fix everything", size: "sm", onClick: () => commit({ overrides: repairAll(state, readColour).overrides }, "fix-all") });
    onSync(() => {
      const pairs = audit(built, readColour);
      const bad = pairs.filter((p) => p.ok === false);
      summary.toggleAttribute("data-bad", bad.length > 0);
      summary.replaceChildren(AppIcon({ name: bad.length ? "warning" : "success", size: 20 }), h("div", {}, h("strong", {}, bad.length ? `${bad.length} of ${pairs.length} pairs are hard to read` : `All ${pairs.length} pairs can be read`), h("span", {}, bad.length ? "A fix moves only the lightness, in that theme." : "Text, edges and focus, in light and dark.")));
      all.hidden = !bad.length;
      for (const { scheme, el } of lists) {
        el.replaceChildren(...pairs.filter((p) => p.scheme === scheme).sort((a, b) => Number(a.ok) - Number(b.ok)).map((p) => {
          const sample = h("span", { class: "st-pair__sample", "aria-hidden": "true" }, p.min < 4.5 ? "" : "Ag");
          Object.assign(sample.style, { background: valueOf(built, p.bg, scheme), color: valueOf(built, p.fg, scheme) });
          if (p.min < 4.5) sample.style.boxShadow = `inset 0 0 0 2px ${valueOf(built, p.fg, scheme)}`;
          return h("li", { class: "st-pair", "data-ok": p.ok === false ? "no" : "yes" }, sample, h("span", { class: "st-pair__label" }, p.label), h("span", { class: "st-pair__ratio" }, p.ratio ? p.ratio.toFixed(1) : "?"),
            p.ok === false ? Button({ label: "Fix", ariaLabel: `Fix ${p.label.toLowerCase()} in ${scheme}`, size: "sm", variant: "outline", onClick: () => commit({ overrides: repair(state, p, readColour).overrides }, `fix:${p.fg}:${scheme}`) }) : AppIcon({ name: "check", size: 16, label: "Passes" }));
        }));
      }
    });
    return [summary, field(all), ...lists.map(({ scheme, el }) => block(scheme === "light" ? "Light" : "Dark", null, el))];
  }

  /* ---------------------------------------------------------------- rail and panels ---------------------------------------------------------------- */
  const panels = new Map();
  const railButtons = new Map();
  const rail = h("div", { class: "st-rail", role: "tablist", "aria-label": "What to change", "aria-orientation": "vertical" }, SECTIONS.map((section) => {
    const mark = h("span", { class: "st-rail__mark", hidden: true });
    const button = h("button", { type: "button", role: "tab", class: "st-rail__item", id: `st-tab-${section.id}`, "aria-controls": `st-panel-${section.id}`, "aria-selected": "false", tabindex: "-1", onClick: () => open(section.id) }, AppIcon({ name: section.icon, size: 18 }), h("span", {}, section.label), mark);
    railButtons.set(section.id, { button, mark });
    return button;
  }));
  rail.addEventListener("keydown", (event) => {
    const ids = SECTIONS.map((s) => s.id);
    const at = ids.indexOf(current);
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    open(ids[(to + ids.length) % ids.length]);
    railButtons.get(current).button.focus();
  });
  const panel = h("div", { class: "st-panel" });
  let current = "";
  /** Panels are built the first time they are opened: the token list alone is eighty rows. */
  function open(id, focus) {
    const section = SECTIONS.find((s) => s.id === id);
    if (!panels.has(id)) {
      const el = h("div", { class: "st-section", id: `st-panel-${id}`, role: "tabpanel", "aria-labelledby": `st-tab-${id}`, tabindex: "-1" }, h("header", { class: "st-section__head" }, h("h2", {}, section.title), h("p", {}, section.text)), section.make());
      panels.set(id, el);
      panel.append(el);
    }
    current = id;
    for (const [key, el] of panels) el.hidden = key !== id;
    for (const [key, { button }] of railButtons) { button.setAttribute("aria-selected", String(key === id)); button.tabIndex = key === id ? 0 : -1; }
    panel.scrollTop = 0;
    const { button } = railButtons.get(id);
    if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: button.offsetLeft - rail.clientWidth / 2 + button.offsetWidth / 2 });
    if (focus) panels.get(id).focus({ preventScroll: true });
  }
  onSync(() => {
    for (const section of SECTIONS) {
      const { mark } = railButtons.get(section.id);
      const bad = section.id === "contrast" && audit(built, readColour).some((p) => p.ok === false);
      const n = section.id === "tokens" ? countOverrides() : changedIn(section);
      mark.hidden = !(bad || n);
      mark.toggleAttribute("data-bad", bad);
      mark.textContent = bad ? "!" : String(n);
      mark.title = bad ? "Some pairs are hard to read" : `${n} changed`;
    }
  });

  /* ---------------------------------------------------------------- preview ---------------------------------------------------------------- */
  let scene = SCENES[0].id;
  let shownScheme = lib.getTheme().base;
  let device = "wide";
  let finding = false;
  const src = `${location.pathname}?preview#/studio-preview`;
  const frames = SCHEMES.map((scheme) => {
    const iframe = h("iframe", { class: "st-frame", title: `Preview in ${scheme}` });
    const box = h("div", { class: "st-screen", "data-scheme": scheme }, h("div", { class: "st-screen__bar", "aria-hidden": "true" }, h("i", {}), h("i", {}), h("i", {}), h("span", {}, scheme === "light" ? "Light" : "Dark")), iframe);
    const frame = { scheme, iframe, box, ready: false };
    frame.stop = listen(() => iframe.contentWindow, (type, data) => {
      if (type === "ready") { frame.ready = true; if (!usageCounts && data.usage) { usageCounts = Object.fromEntries(Object.entries(data.usage).filter(([k, v]) => TOKEN.has(k) && Number.isInteger(v))); if (panels.has("tokens")) refresh(); } paint(); send(iframe.contentWindow, "scene", { scene }); send(iframe.contentWindow, "find", { on: finding }); box.setAttribute("data-ready", ""); }
      else if (type === "picked" && !data.tokens) { setFinding(false); toast({ title: "The browser hides styles from pages opened as a file", description: "Serve the folder, for example with npx serve docs, and Find works.", variant: "warning" }); }
      else if (type === "picked" && Array.isArray(data.tokens)) { setFinding(false); open("tokens", true); tokenQuery(String(data.name).slice(0, 60), data.tokens.filter((t) => TOKEN.has(t))); setPane("edit"); }
      else if (type === "found") setFinding(false);
    });
    return frame;
  });
  function paint() {
    for (const frame of frames) if (frame.ready && !frame.box.hidden) send(frame.iframe.contentWindow, "theme", { scheme: frame.scheme, values: fullValues(built, frame.scheme), motion: valueOf(built, "--vui-motion-scale") });
  }
  const stage = h("div", { class: "st-stage" }, frames.map((f) => f.box));
  function layout() {
    stage.dataset.device = device;
    stage.toggleAttribute("data-both", shownScheme === "both");
    for (const frame of frames) {
      const on = shownScheme === "both" || shownScheme === frame.scheme;
      frame.box.hidden = !on;
      if (on && !frame.iframe.src) frame.iframe.src = src;
    }
    paint();
  }
  const sceneTabs = h("div", { class: "st-scenes", role: "group", "aria-label": "What to show" }, SCENES.map((s) => {
    const button = h("button", { type: "button", "aria-pressed": String(s.id === scene), onClick: () => {
      scene = s.id;
      for (const el of sceneTabs.children) el.setAttribute("aria-pressed", String(el === button));
      for (const f of frames) if (f.ready) send(f.iframe.contentWindow, "scene", { scene });
    } }, s.label);
    return button;
  }));
  const schemePick = SegmentedControl({ ariaLabel: "Light or dark", size: "sm", defaultValue: shownScheme, options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "both", label: "Both" }], onChange: (value) => { shownScheme = value; layout(); } });
  const devicePick = SegmentedControl({ ariaLabel: "Screen", size: "sm", defaultValue: device, options: [{ value: "wide", label: "Desktop" }, { value: "tablet", label: "Tablet" }, { value: "phone", label: "Phone" }], onChange: (value) => { device = value; layout(); } });
  devicePick.dataset.pick = "device";
  const findButton = Button({ label: "Find", variant: "outline", size: "sm", iconStart: "search", className: "st-find", onClick: () => setFinding(!finding) });
  findButton.title = "Point at something in the preview to see its tokens";
  function setFinding(on) {
    finding = on;
    findButton.setAttribute("aria-pressed", String(on));
    for (const f of frames) if (f.ready) send(f.iframe.contentWindow, "find", { on });
  }
  setFinding(false);

  /* ---------------------------------------------------------------- export ---------------------------------------------------------------- */
  const link = () => `${location.href.split("#")[0]}#/studio/${encode(state)}`;
  const download = (name, text, type) => { const url = URL.createObjectURL(new Blob([text], { type })); const a = h("a", { href: url, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  let dialog = null;
  function openExport(tab = "css") {
    let target = "replace";
    let complete = false;
    const slug = () => slugOf(state.name);
    const slots = { css: h("div", {}), setup: h("div", {}), json: h("div", {}), tailwind: h("div", {}) };
    const fill = () => {
      const files = { css: [toCss(state, { target, complete }), "css", `${slug()}.css`, "text/css"], setup: [toSetup(state, { target }), "javascript"], tailwind: [toTailwind(), "css", "tailwind-theme.css", "text/css"], json: [toJson(state), "json", `${slug()}.tokens.json`, "application/json"] };
      for (const [id, [text, language, name, type]] of Object.entries(files)) {
        for (const el of slots[id].querySelectorAll("[data-vui]")) el.destroy?.();
        slots[id].replaceChildren(CodeBlock({ code: text, language, label: `${id === "css" ? "Theme" : id} code`, maxHeight: "22rem" }),
          h("div", { class: "st-row" }, CopyButton({ text, label: "Copy" }), name ? Button({ label: `Download ${name}`, variant: "outline", size: "sm", iconStart: "download", onClick: () => download(name, text, type) }) : null, h("span", { class: "st-size" }, `${(new Blob([text]).size / 1024).toFixed(1)} KB`)));
      }
    };
    const targetPick = SegmentedControl({ label: "How to use it", size: "sm", defaultValue: target, options: [{ value: "replace", label: "Replace light and dark" }, { value: "named", label: "Add as new themes" }], onChange: (value) => { target = value; fill(); } });
    const completePick = Switch({ label: "Write every token", description: "Otherwise only what you changed.", size: "sm", onChange: (on) => { complete = on; fill(); } });
    const paste = Textarea({ label: "Paste a theme file", description: "Its --vui-* values are taken over as your own. Everything else in it is ignored.", rows: 9, placeholder: ':root {\n  --vui-primary: #287a74;\n}' });
    paste.classList.add("st-paste");
    const take = Button({ label: "Import", onClick: () => {
      const { state: next, taken, refused } = importCss(state, paste.getValue?.() ?? "");
      if (!taken) { paste.setError?.("There is no --vui-* value in this text that can be used."); return; }
      commit({ overrides: next.overrides }, `import:${Date.now()}`);
      dialog.close();
      toast({ title: `${PLURAL(taken, "value")} imported`, description: refused.length ? `Not understood: ${refused.slice(0, 4).join(", ")}` : "They are listed under All tokens.", variant: refused.length ? "warning" : "success" });
    } });
    const linkField = h("input", { type: "text", class: "vui-control", readonly: "", value: link(), "aria-label": "Link to this theme" });
    linkField.addEventListener("focus", () => linkField.select());
    const tabs = Tabs({ label: "Export", defaultValue: tab, tabs: [
      { id: "css", label: "CSS", content: h("div", { class: "st-export" }, h("div", { class: "st-export__set" }, targetPick, completePick), slots.css) },
      { id: "setup", label: "Setup", content: h("div", { class: "st-export" }, note("Put the CSS file next to your code, then:"), slots.setup) },
      { id: "tailwind", label: "Tailwind", content: h("div", { class: "st-export" }, note("Optional. Utilities such as bg-primary that follow this theme, in light and dark."), slots.tailwind) },
      { id: "json", label: "JSON", content: h("div", { class: "st-export" }, note("Design tokens for design tools and other platforms."), slots.json) },
      { id: "link", label: "Link", content: h("div", { class: "st-export" }, note("The whole theme is in the link. Nothing is stored anywhere else."), h("div", { class: "st-row st-row--link" }, linkField, CopyButton({ text: link(), label: "Copy link" }))) },
      { id: "import", label: "Import", content: h("div", { class: "st-export" }, paste, h("div", { class: "st-row" }, take)) },
    ] });
    fill();
    dialog = Modal({ title: "Take it with you", size: "lg", className: "st-dialog", children: tabs, onClose: () => { const old = dialog; dialog = null; setTimeout(() => old?.destroy(), 320); } });
    dialog.open();
  }

  /* ---------------------------------------------------------------- bar ---------------------------------------------------------------- */
  const nameField = h("input", { type: "text", class: "st-name", "aria-label": "Name of the theme", maxlength: "40", spellcheck: "false", autocomplete: "off" });
  nameField.addEventListener("change", () => { commit({ name: nameField.value }); nameField.value = state.name; });
  const sizer = h("span", { class: "st-name__sizer", "aria-hidden": "true" });
  nameField.addEventListener("input", () => { sizer.textContent = nameField.value || " "; });
  const changes = h("span", { class: "st-changes", role: "status" });
  const undoButton = IconButton({ icon: "undo", label: "Undo", variant: "ghost", size: "sm", onClick: undo });
  const redoButton = IconButton({ icon: "redo", label: "Redo", variant: "ghost", size: "sm", onClick: redo });
  const resetAll = IconButton({ icon: "rotate-ccw", label: "Start over", variant: "ghost", size: "sm", onClick: () => commit({ ...sanitize({}), overrides: {} }, `reset:${Date.now()}`) });
  const useButton = Button({ label: "Use on this site", variant: "outline", size: "sm", className: "st-use", onClick: () => {
    if (isUsed()) { remove(lib, state); toast({ title: "The site wears its own theme again" }); }
    else {
      const names = use(lib, state);
      lib.setTheme(lib.getTheme().base === "dark" ? names.dark : names.light);
      toast({ title: `The whole site wears ${state.name}`, description: "It follows your changes. You find it in the theme menu too.", variant: "success" });
    }
    refresh();
  } });
  const exportButton = Button({ label: "Export", size: "sm", iconStart: "download", onClick: () => openExport() });
  const more = IconButton({ icon: "more", label: "More", variant: "ghost", size: "sm", className: "st-more" });
  onSync(() => {
    if (document.activeElement !== nameField) { nameField.value = state.name; sizer.textContent = state.name; }
    const n = countChanges(built);
    changes.textContent = n ? `${PLURAL(n, "value")} changed` : "The kit as it ships";
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
    resetAll.disabled = n === 0;
    useButton.update({ label: isUsed() ? "Stop using it here" : "Use on this site" });
  });
  const paneButton = Button({ label: "Preview", variant: "outline", size: "sm", iconStart: "eye", className: "st-pane", onClick: () => setPane(page.dataset.pane === "edit" ? "preview" : "edit") });
  function setPane(pane) { page.dataset.pane = pane; paneButton.update({ label: pane === "edit" ? "Preview" : "Edit", iconStart: pane === "edit" ? "eye" : "edit" }); }

  const bar = h("header", { class: "st-bar-top" },
    h("div", { class: "st-title" }, h("h1", { tabindex: "-1" }, "Theme studio"), h("span", { class: "st-title__slash", "aria-hidden": "true" }), h("span", { class: "st-name__wrap" }, sizer, nameField), changes),
    h("div", { class: "st-actions" }, h("span", { class: "st-history" }, undoButton, redoButton, resetAll), paneButton, useButton, exportButton,
      DropdownMenu({ trigger: more, label: "More", placement: "bottom-end", items: [{ label: "Undo", icon: "undo", onSelect: undo }, { label: "Redo", icon: "redo", onSelect: redo }, { type: "separator" }, { label: "Copy link", icon: "link", onSelect: async () => { const ok = await navigator.clipboard.writeText(link()).then(() => true, () => false); toast({ title: ok ? "Link copied" : "Copy the link from the Link tab" }); if (!ok) openExport("link"); } },
        { label: "Import CSS", icon: "upload", onSelect: () => openExport("import") }, { label: "Surprise me", icon: "shuffle", onSelect: shuffle }, { type: "separator" }, { label: "Start over", icon: "rotate-ccw", onSelect: () => commit({ ...sanitize({}), overrides: {} }, `reset:${Date.now()}`) }] })));
  const page = h("article", { class: "st", "data-pane": "edit" }, bar,
    h("div", { class: "st-body" }, rail, panel, h("section", { class: "st-view", "aria-label": "Preview" }, h("div", { class: "st-view__bar" }, sceneTabs, h("div", { class: "st-view__tools" }, findButton, devicePick, schemePick)), stage)));

  const onKey = (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "z" || event.target.closest?.("input[type=text], input[type=search], textarea, dialog")) return;
    event.preventDefault();
    if (event.shiftKey) redo(); else undo();
  };
  document.addEventListener("keydown", onKey);

  /** A link with a theme in it: shown at once, one undo away from what was here before. */
  function openShared(code) {
    const shared = code ? decode(code) : null;
    if (!code) return;
    if (!shared) { toast({ title: "This link holds no theme", description: "It may have been cut off. You see your own theme instead.", variant: "warning" }); return; }
    if (encode(shared) === encode(state)) return;
    commit({ ...shared }, `link:${code.slice(0, 40)}`);
    if (mine) toast({ title: `Opened ${shared.name}`, description: "Undo brings your own theme back." });
  }

  open("start");
  layout();
  openShared(route.section);
  return {
    node: page, sections: [], title: "Theme studio", rail: false, app: true,
    route: (next) => openShared(next.section),
    destroy() {
      document.removeEventListener("keydown", onKey);
      cancelAnimationFrame(frameTimer);
      clearTimeout(saveTimer);
      save(state);
      for (const f of frames) f.stop();
      dialog?.destroy();
    },
  };
}
