/*
 * The theme studio's model: a small set of choices (one brand colour, a grey tint, corner size, ...) becomes a complete light and
 * dark theme. Pure functions: the page draws the state, the tests check the maths.
 *
 * Whatever the reader has not changed keeps the kit's exact value, so the default state IS the kit and an export can list only
 * what differs. Everything else is worked out from the kit's own palette in OKLCH and then checked for contrast.
 */
import { contrast, ensure, fromOklch, mix, parseRgb, readableOn, toOklch } from "./colour.js";
import { KIT, TOKEN, TOKENS, readBlocks, validValue } from "./tokens.js";

export const SCHEMES = ["light", "dark"];

export const FONTS = [
  { id: "system", label: "System", stack: KIT.shared["--vui-font-sans"], note: "What the reader's device uses. Nothing to load." },
  { id: "inter", label: "Inter", stack: 'Inter, ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif', note: "Load the Inter files yourself; until then the system font shows." },
  { id: "grotesque", label: "Grotesque", stack: '"Helvetica Neue", Helvetica, "Nimbus Sans", Arial, sans-serif', note: "Tight and neutral, on every device." },
  { id: "humanist", label: "Humanist", stack: 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif', note: "Open, friendly letters from the device." },
  { id: "geometric", label: "Geometric", stack: 'Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif', note: "Round, even letters from the device." },
  { id: "rounded", label: "Rounded", stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT Bold", Calibri, sans-serif', note: "Soft ends where the device has such a font." },
  { id: "serif", label: "Serif", stack: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, "Liberation Serif", serif', note: "For reading and paper-like pages." },
  { id: "mono", label: "Mono", stack: KIT.shared["--vui-font-mono"], note: "Code letters everywhere, for tools." },
];
export const MONO_FONTS = [
  { id: "system", label: "System", stack: KIT.shared["--vui-font-mono"] },
  { id: "jetbrains", label: "JetBrains Mono", stack: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace' },
  { id: "slab", label: "Slab", stack: '"Nimbus Mono PS", "Courier New", monospace' },
];
export const DENSITIES = [
  { id: "compact", label: "Compact", heights: [1.75, 2.25, 2.625] },
  { id: "normal", label: "Normal", heights: [2, 2.5, 3] },
  { id: "comfortable", label: "Roomy", heights: [2.25, 2.75, 3.25] },
];
export const EASINGS = [
  { id: "kit", label: "Smooth", ease: KIT.shared["--vui-ease"], out: KIT.shared["--vui-ease-out"], spring: KIT.shared["--vui-ease-spring"] },
  { id: "snappy", label: "Snappy", ease: "cubic-bezier(0.3, 0, 0, 1)", out: "cubic-bezier(0.16, 1, 0.3, 1)", spring: "cubic-bezier(0.16, 1, 0.3, 1)" },
  { id: "even", label: "Even", ease: "cubic-bezier(0.4, 0, 0.2, 1)", out: "cubic-bezier(0, 0, 0.2, 1)", spring: "cubic-bezier(0.4, 0, 0.2, 1)" },
];

/** The kit as it ships. `null` means "the kit's own" or "worked out for you". */
export const DEFAULTS = Object.freeze({
  name: "My theme",
  primary: KIT.light["--vui-primary"], primaryDark: null, exact: false,
  secondary: null, accent: null,
  success: null, warning: null, danger: null, info: null,
  tint: 100, tintHue: null, tintFollows: false,
  paper: 0, depth: 0, contrast: 0,
  font: "system", mono: "system", textScale: 100, weight: 600,
  radius: 9, density: "normal",
  shadow: 100, sheen: true,
  speed: 100, easing: "kit",
  overrides: Object.freeze({ shared: Object.freeze({}), light: Object.freeze({}), dark: Object.freeze({}) }),
});
/** The numbers: [min, max, step]. */
export const RANGES = { tint: [0, 250, 5], tintHue: [0, 359, 1], paper: [0, 100, 5], depth: [-100, 100, 5], contrast: [-50, 100, 5], textScale: [85, 120, 1], weight: [500, 800, 100],
  radius: [0, 20, 1], shadow: [0, 200, 10], speed: [0, 200, 10] };
const COLOURS = ["primary", "primaryDark", "secondary", "accent", "success", "warning", "danger", "info"];
const CHOICES = { font: FONTS, mono: MONO_FONTS, density: DENSITIES, easing: EASINGS };

/** Starting points. Each is a few choices on top of the kit, so every control still works from there. */
export const PRESETS = [
  { id: "kit", name: "Indigo", text: "The kit as it ships", set: {} },
  { id: "harbour", name: "Harbour", text: "Teal on warm paper", set: { primary: "#227670", tintHue: 85, tint: 60, paper: 55, radius: 8 } },
  { id: "ocean", name: "Ocean", text: "Clear blue, a little depth", set: { primary: "#0369a1", tintHue: 232, tint: 110, radius: 10 } },
  { id: "forest", name: "Forest", text: "Green with green greys", set: { primary: "#127e3c", tintHue: 155, tint: 85, depth: -15, radius: 10 } },
  { id: "ember", name: "Ember", text: "Burnt orange, warm greys", set: { primary: "#c03f08", tintHue: 55, tint: 70, paper: 30, radius: 7 } },
  { id: "rose", name: "Rose", text: "Soft corners, deep pink", set: { primary: "#be185d", tintHue: 350, tint: 65, radius: 14, shadow: 120 } },
  { id: "violet", name: "Nightfall", text: "Violet on near black", set: { primary: "#7c3aed", tintHue: 290, tint: 120, depth: -55, radius: 12 } },
  { id: "graphite", name: "Graphite", text: "No colour but yours", set: { primary: "#27272a", tint: 0, tintHue: 260, radius: 7, sheen: false, shadow: 60 } },
  { id: "swiss", name: "Swiss", text: "Red, square, high contrast", set: { primary: "#d51b1f", tint: 0, tintHue: 30, radius: 0, sheen: false, shadow: 0, contrast: 50, font: "grotesque" } },
  { id: "press", name: "Press", text: "Serif on ivory", set: { primary: "#854d0e", tintHue: 75, tint: 70, paper: 100, radius: 3, shadow: 40, sheen: false, font: "serif" } },
  { id: "console", name: "Console", text: "Mono, black, compact", set: { primary: "#127e3c", tint: 25, tintHue: 150, depth: -100, radius: 2, density: "compact", shadow: 0, sheen: false, font: "mono", speed: 60 } },
  { id: "bubble", name: "Bubble", text: "Round, roomy, bright", set: { primary: "#9333ea", tintHue: 310, tint: 90, radius: 18, density: "comfortable", shadow: 140, font: "rounded" } },
];
export const fromPreset = (preset, name) => sanitize({ ...preset.set, name: name ?? (preset.id === "kit" ? DEFAULTS.name : preset.name) });

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));
const hex = (value) => { const text = String(value ?? "").trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(text) ? text : /^#[0-9a-f]{3}$/.test(text) ? `#${[...text.slice(1)].map((c) => c + c).join("")}` : null; };

/** Any object (a link, a saved file, a preset) -> a complete, valid state. Unknown keys and bad values fall back to the kit's. */
export function sanitize(input) {
  const given = input && typeof input === "object" ? input : {};
  const state = { ...DEFAULTS, overrides: { shared: {}, light: {}, dark: {} } };
  if (typeof given.name === "string") state.name = given.name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40) || DEFAULTS.name;
  for (const key of COLOURS) if (given[key] != null) state[key] = hex(given[key]) ?? state[key];
  for (const [key, range] of Object.entries(RANGES)) if (typeof given[key] === "number" && Number.isFinite(given[key])) state[key] = clamp(given[key], range);
  for (const [key, list] of Object.entries(CHOICES)) if (list.some((item) => item.id === given[key])) state[key] = given[key];
  for (const key of ["exact", "tintFollows", "sheen"]) if (typeof given[key] === "boolean") state[key] = given[key];
  for (const scope of ["shared", "light", "dark"]) {
    const values = given.overrides?.[scope];
    if (!values || typeof values !== "object") continue;
    for (const [name, value] of Object.entries(values)) if (TOKEN.has(name) && TOKEN.get(name).scheme === (scope !== "shared") && validValue(name, value)) state.overrides[scope][name] = value.trim();
  }
  return state;
}

/* ---------------------------------------------------------------- working out the colours ---------------------------------------------------------------- */

const NEUTRALS = ["background", "surface", "surface-muted", "surface-elevated", "foreground", "text-muted", "text-subtle", "text-inverse", "border", "border-muted", "border-strong", "neutral"];
const BACKS = ["background", "surface", "surface-muted", "surface-elevated"];

/** The greys: the kit's own, with another hue and strength, a tinted page, a deeper dark and more or less contrast. */
function neutrals(state, scheme) {
  const kit = KIT[scheme];
  const same = state.tint === 100 && state.tintHue === null && !state.tintFollows && state.contrast === 0 && (scheme === "light" ? state.paper === 0 : state.depth === 0);
  if (same) return {};
  const hue = state.tintFollows ? toOklch(state.primary)[2] : state.tintHue;
  const [pageL] = toOklch(kit["--vui-background"]);
  const out = {};
  for (const short of NEUTRALS) {
    const name = `--vui-${short}`;
    let [L, C, H] = toOklch(kit[name]);
    const back = BACKS.includes(short) || short === "text-inverse";
    if (scheme === "light" && back) {
      const paper = state.paper / 100;
      C += paper * (short === "surface-elevated" ? 0.006 : 0.014);
      L -= paper * (short === "surface-elevated" ? 0.008 : 0.028);
    }
    if (scheme === "dark" && (back || short.startsWith("border"))) {
      const depth = state.depth / 100;
      const page = depth < 0 ? pageL * (1 + depth) : pageL + depth * 0.09;
      const step = short === "border-strong" ? 0.4 : 1;
      if (back) L = page + (L - pageL);
      else L += (page - pageL) * step;
    }
    const c = state.contrast / 100;
    const outward = scheme === "light" ? -1 : 1;
    if (/^(text-muted|text-subtle)$/.test(short)) L += outward * c * 0.12;
    if (/^border/.test(short)) L += outward * c * (short === "border-strong" ? 0.1 : 0.13);
    if (short === "foreground") L += outward * c * (scheme === "light" ? 0.12 : 0.03);
    // the kit's greys are blue, where colour hardly shows; the same chroma in a warm hue is brown, most of all in the dark
    const warmth = hue === null || hue === undefined ? 0 : (1 - Math.cos((hue - H) * Math.PI / 180)) / 2;
    const strength = state.tint / 100 * (1 - warmth * (scheme === "dark" ? 0.72 : 0.35));
    out[name] = fromOklch([L, C * strength, hue ?? H]);
  }
  const backs = BACKS.map((short) => out[`--vui-${short}`]);
  out["--vui-text-muted"] = ensure(out["--vui-text-muted"], backs, 4.5);
  out["--vui-text-subtle"] = ensure(out["--vui-text-subtle"], backs, 4.5);
  out["--vui-border-strong"] = ensure(out["--vui-border-strong"], [out["--vui-background"], out["--vui-surface"]], 3);
  return out;
}

const SUBTLE = { light: 0.09, dark: 0.18 };
/** Backgrounds a colour has to be readable on: the page, quiet panels and its own tint. */
const grounds = (values, scheme, extra = 0.01) => (candidate) => [values["--vui-background"], values["--vui-surface"], values["--vui-surface-elevated"],
  mix(candidate, values["--vui-background"], SUBTLE[scheme] + extra)];

/** One chosen colour for a scheme: as chosen in light, lighter and calmer in dark, then moved until it can be read. */
function colourFor(chosen, scheme, values, { exact = false, given = false } = {}) {
  let color = chosen;
  if (scheme === "dark" && !given) {
    const [L, C, H] = toOklch(chosen);
    color = fromOklch([Math.max(L, 0.7), Math.min(C * 0.82, 0.17), H]);
  }
  return exact ? color : ensure(color, grounds(values, scheme), 4.5);
}

function shadows(state, scheme) {
  if (state.shadow === 100) return {};
  const out = {};
  for (const short of ["sm", "md", "lg", "xl", "inset"]) {
    const name = `--vui-shadow-${short}`;
    out[name] = state.shadow === 0 ? "0 0 #0000" : KIT[scheme][name].replace(/\/ ([\d.]+)\)/g, (_, alpha) => `/ ${Number(Math.min(0.95, Number(alpha) * state.shadow / 100).toFixed(3))})`);
  }
  return out;
}

const rem = (px) => `${Number((px / 16).toFixed(4))}rem`;
const isDefault = (state, key) => state[key] === DEFAULTS[key];

/**
 * The whole theme: { light, dark } hold the colours and shadows of each scheme, `shared` type, shape and size, `motion` what only
 * applies when the reader has not asked for less motion. Only values that differ from the kit are in `changed`.
 */
export function build(state) {
  const result = { light: {}, dark: {}, shared: {}, motion: {} };
  for (const scheme of SCHEMES) {
    const kit = KIT[scheme];
    const own = neutrals(state, scheme);
    const values = { ...kit, ...own };
    const greysMoved = Object.keys(own).length > 0;
    const set = (short, value) => { own[`--vui-${short}`] = value; values[`--vui-${short}`] = value; };
    if (!isDefault(state, "primary") || (scheme === "dark" && state.primaryDark) || state.exact || greysMoved) {
      const given = scheme === "dark" && Boolean(state.primaryDark);
      const source = given ? state.primaryDark : isDefault(state, "primary") && !given ? kit["--vui-primary"] : state.primary;
      const primary = colourFor(source, scheme, values, { exact: state.exact, given: given || source === kit["--vui-primary"] });
      set("primary", primary);
      if (primary !== kit["--vui-primary"]) {
        set("primary-foreground", readableOn(primary, { preferWhite: scheme === "light" }));
        const [L, C, H] = toOklch(primary);
        set("focus-ring", scheme === "light" ? ensure(primary, [values["--vui-background"], values["--vui-surface"]], 3) : fromOklch([Math.min(0.92, L + 0.1), C * 0.75, H]));
      }
    }
    if (state.secondary) { const color = colourFor(state.secondary, scheme, values); set("secondary", color); set("secondary-foreground", readableOn(color, { preferWhite: scheme === "light" })); }
    else if (greysMoved) {
      const [L, C, H] = toOklch(kit["--vui-secondary"]);
      const hue = state.tintFollows ? toOklch(state.primary)[2] : state.tintHue ?? H;
      set("secondary", fromOklch([L, C * state.tint / 100, hue]));
      set("secondary-foreground", readableOn(values["--vui-secondary"], { preferWhite: scheme === "light" }));
    }
    for (const key of ["accent", "success", "warning", "danger", "info"]) {
      if (!state[key] && !greysMoved) continue;
      const color = colourFor(state[key] ?? kit[`--vui-${key}`], scheme, values, { given: !state[key] });
      if (color === kit[`--vui-${key}`]) continue;
      set(key, color);
      set(`${key}-foreground`, readableOn(color, { preferWhite: scheme === "light" }));
    }
    Object.assign(own, shadows(state, scheme));
    if (!state.sheen) { own["--vui-sheen"] = "none"; own["--vui-highlight"] = "inset 0 0 #0000"; }
    result[scheme] = { ...own, ...state.overrides[scheme] };
  }
  const shared = result.shared;
  if (!isDefault(state, "font")) shared["--vui-font-sans"] = FONTS.find((f) => f.id === state.font).stack;
  if (!isDefault(state, "mono")) shared["--vui-font-mono"] = MONO_FONTS.find((f) => f.id === state.mono).stack;
  if (!isDefault(state, "textScale")) for (const short of ["xs", "sm", "md", "lg", "xl", "2xl"]) shared[`--vui-text-${short}`] = rem(parseFloat(KIT.shared[`--vui-text-${short}`]) * 16 * state.textScale / 100);
  if (!isDefault(state, "weight")) { shared["--vui-weight-semibold"] = String(state.weight); shared["--vui-weight-medium"] = String(Math.max(400, state.weight - 100)); if (state.weight > 700) shared["--vui-weight-bold"] = String(state.weight); }
  if (!isDefault(state, "radius")) {
    // the kit's steps (6, 9, 13, 18 px); very round themes stop growing on cards, where a radius of 36 px would eat the corners
    const r = state.radius;
    for (const [short, px] of [["sm", r * 2 / 3], ["md", r], ["lg", r + Math.min(r * 4 / 9, 6)], ["xl", r + Math.min(r, 10)]]) shared[`--vui-radius-${short}`] = r === 0 ? "0" : rem(Math.round(px * 2) / 2);
  }
  if (!isDefault(state, "density")) DENSITIES.find((d) => d.id === state.density).heights.forEach((h, i) => { shared[`--vui-height-${["sm", "md", "lg"][i]}`] = `${h}rem`; });
  if (!isDefault(state, "easing")) { const e = EASINGS.find((x) => x.id === state.easing); Object.assign(shared, { "--vui-ease": e.ease, "--vui-ease-out": e.out, "--vui-ease-spring": e.spring }); }
  if (!isDefault(state, "speed")) result.motion["--vui-motion-scale"] = String(Number((state.speed / 100).toFixed(2)));
  Object.assign(shared, state.overrides.shared);
  if (shared["--vui-motion-scale"]) { result.motion["--vui-motion-scale"] = shared["--vui-motion-scale"]; delete shared["--vui-motion-scale"]; }
  for (const scheme of SCHEMES) for (const [name, value] of Object.entries(result[scheme])) if (value === KIT[scheme][name]) delete result[scheme][name];
  for (const [name, value] of Object.entries(shared)) if (value === KIT.shared[name]) delete shared[name];
  return result;
}

/** One token's value in a scheme: changed, or the kit's. */
export function valueOf(built, name, scheme = "light") {
  if (name === "--vui-motion-scale") return built.motion[name] ?? KIT.shared[name];
  return TOKEN.get(name)?.scheme ? built[scheme][name] ?? KIT[scheme][name] ?? KIT.shared[name] : built.shared[name] ?? KIT.shared[name];
}
/** Everything a page needs to show the theme in one scheme. */
export function fullValues(built, scheme) {
  return { "color-scheme": scheme, "--vui-state-mix": KIT[scheme]["--vui-state-mix"], ...Object.fromEntries(TOKENS.filter((t) => t.name !== "--vui-motion-scale").map((t) => [t.name, valueOf(built, t.name, scheme)])) };
}
export const countChanges = (built) => new Set([...Object.keys(built.light), ...Object.keys(built.dark), ...Object.keys(built.shared), ...Object.keys(built.motion)]).size;

/* ---------------------------------------------------------------- contrast report ---------------------------------------------------------------- */

const PAIRS = [
  ["Body text on the page", "foreground", "background", 4.5], ["Body text on cards", "foreground", "surface-elevated", 4.5],
  ["Muted text on the page", "text-muted", "background", 4.5], ["Muted text on quiet panels", "text-muted", "surface", 4.5],
  ["Button text on the main colour", "primary-foreground", "primary", 4.5], ["Links and active tabs on the page", "primary", "background", 4.5],
  ["Text on the secondary colour", "secondary-foreground", "secondary", 4.5],
  ["Text on the danger colour", "danger-foreground", "danger", 4.5], ["Error messages on the page", "danger", "background", 4.5],
  ["Success text on the page", "success", "background", 4.5], ["Warning text on the page", "warning", "background", 4.5], ["Info text on the page", "info", "background", 4.5],
  ["Edges of fields", "border-strong", "background", 3], ["Focus ring", "focus-ring", "background", 3],
];
/** Every pair in both schemes: { label, scheme, fg, bg, min, ratio, ok }. `read` resolves colours this file cannot (oklch() overrides). */
export function audit(built, read = (value) => value) {
  return SCHEMES.flatMap((scheme) => PAIRS.map(([label, fg, bg, min]) => {
    const ratio = contrast(read(valueOf(built, `--vui-${fg}`, scheme)), read(valueOf(built, `--vui-${bg}`, scheme)));
    return { label, scheme, fg: `--vui-${fg}`, bg: `--vui-${bg}`, min, ratio, ok: ratio === null ? null : ratio >= min - 0.005 };
  }));
}
/** The state with one failing pair repaired: the front colour is moved until it reaches the ratio, for that scheme only. */
export function repair(state, pair, read = (value) => value) {
  const built = build(state);
  const [fg, bg] = [read(valueOf(built, pair.fg, pair.scheme)), read(valueOf(built, pair.bg, pair.scheme))];
  if (!parseRgb(fg) || !parseRgb(bg)) return state;
  const next = pair.fg.endsWith("-foreground") ? readableOn(bg, { preferWhite: pair.scheme === "light" }) : ensure(fg, [bg], pair.min);
  return withOverride(state, pair.fg, next, pair.scheme);
}

/** Repair until nothing fails: a changed fill can need another text colour, so one pass is not always enough. */
export function repairAll(state, read) {
  let next = state;
  for (let round = 0; round < 6; round += 1) {
    const bad = audit(build(next), read).filter((p) => p.ok === false);
    if (!bad.length) break;
    for (const pair of bad) next = repair(next, pair, read);
  }
  return next;
}

export function withOverride(state, name, value, scheme) {
  const scope = TOKEN.get(name).scheme ? scheme : "shared";
  const values = { ...state.overrides[scope] };
  if (value == null) delete values[name];
  else values[name] = value;
  return { ...state, overrides: { ...state.overrides, [scope]: values } };
}

/* ---------------------------------------------------------------- in and out ---------------------------------------------------------------- */

/** "My brand 2" -> "my-brand-2"; never one of the kit's own names. */
export function slugOf(name) {
  const slug = String(name).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-theme";
  const safe = /^[a-z]/.test(slug) ? slug : `theme-${slug}`;
  return ["light", "dark", "system", "nord", "midnight", "dracula", "solarized"].includes(safe) ? `my-${safe}` : safe;
}

const lines = (values, pad = "  ") => Object.entries(values).map(([name, value]) => `${pad}${name}: ${value};`).join("\n");
/**
 * The stylesheet. `target: "replace"` changes the kit's own light and dark, so "system" keeps working and no JavaScript is needed;
 * `target: "named"` adds two themes next to them. `complete` writes every token instead of only the changed ones (named themes
 * always carry all their colours: nothing else defines them).
 */
export function toCss(state, { target = "replace", complete = false } = {}) {
  const built = build(state);
  const slug = slugOf(state.name);
  const named = target === "named";
  const pick = (scheme) => {
    const list = TOKENS.filter((t) => t.scheme && (named || complete || t.name in built[scheme])).filter((t) => !t.short.startsWith("code-") || t.name in built[scheme]);
    return { "color-scheme": scheme, ...(named || complete ? { "--vui-state-mix": KIT[scheme]["--vui-state-mix"] } : {}), ...Object.fromEntries(list.map((t) => [t.name, valueOf(built, t.name, scheme)])) };
  };
  const shared = complete ? Object.fromEntries(TOKENS.filter((t) => !t.scheme && t.name !== "--vui-motion-scale").map((t) => [t.name, valueOf(built, t.name)])) : built.shared;
  const selectors = named ? { shared: `[data-theme="${slug}"], [data-theme="${slug}-dark"]`, light: `[data-theme="${slug}"]`, dark: `[data-theme="${slug}-dark"]` }
    : { shared: ":root", light: ':where(:root), [data-theme="light"]', dark: '[data-theme="dark"]' };
  const parts = [`/* ${state.name}: a theme for @vemox/vanilla-ui, made with the theme studio.\n   Load it after the kit's stylesheet. */`];
  if (Object.keys(shared).length) parts.push(`/* type, shape and size */\n${selectors.shared} {\n${lines(shared)}\n}`);
  if (Object.keys(built.motion).length) parts.push(`/* only when the reader has not asked for less motion */\n@media (prefers-reduced-motion: no-preference) {\n  ${selectors.shared} {\n${lines(built.motion, "    ")}\n  }\n}`);
  for (const scheme of SCHEMES) { const values = pick(scheme); if (named || Object.keys(values).length > 1) parts.push(`/* ${scheme} */\n${selectors[scheme]} {\n${lines(values)}\n}`); }
  if (parts.length === 1) parts.push("/* Nothing is changed yet: this is the kit as it ships. */");
  return `${parts.join("\n\n")}\n`;
}

export function toSetup(state, { target = "replace" } = {}) {
  const slug = slugOf(state.name);
  const label = state.name.replace(/["\\]/g, "");
  return target === "named"
    ? `import "@vemox/vanilla-ui/styles.css";\nimport "./${slug}.css";\nimport { registerTheme, setTheme } from "@vemox/vanilla-ui/theme";\n\nregisterTheme("${slug}", { label: "${label}", category: "Brand" });\nregisterTheme("${slug}-dark", { label: "${label} dark", category: "Brand" });\nsetTheme("${slug}");`
    : `import "@vemox/vanilla-ui/styles.css";\nimport "./${slug}.css";   // after the kit\nimport { initTheme } from "@vemox/vanilla-ui/theme";\n\ninitTheme({ defaultTheme: "system" });   // light and dark follow the reader's system`;
}

/** Tailwind v4: utilities such as bg-primary, text-muted or rounded-md that follow the theme. */
export function toTailwind() {
  const colours = ["primary", "primary-foreground", "secondary", "secondary-foreground", "accent", "accent-foreground", "background", "foreground", "surface", "surface-muted", "surface-elevated", "text-muted", "border", "border-strong", "success", "warning", "danger", "info"];
  return `/* Tailwind v4: utilities that follow the theme, such as bg-primary, text-text-muted, border-border */\n@theme inline {\n${colours.map((c) => `  --color-${c}: var(--vui-${c});`).join("\n")}\n  --radius-sm: var(--vui-radius-sm);\n  --radius-md: var(--vui-radius-md);\n  --radius-lg: var(--vui-radius-lg);\n  --radius-xl: var(--vui-radius-xl);\n  --font-sans: var(--vui-font-sans);\n  --font-mono: var(--vui-font-mono);\n}\n`;
}

/** Design tokens as JSON (the W3C community group's $type / $value form), for design tools and other platforms. */
export function toJson(state) {
  const built = build(state);
  const type = { color: "color", length: "dimension", number: "number", font: "fontFamily", easing: "cubicBezier", shadow: "shadow", image: "gradient", percent: "number" };
  const entry = (t, scheme) => [t.short, { $type: type[t.type], $value: valueOf(built, t.name, scheme), $description: t.text }];
  return `${JSON.stringify({ $description: `${state.name}, for @vemox/vanilla-ui`, shared: Object.fromEntries(TOKENS.filter((t) => !t.scheme).map((t) => entry(t))),
    ...Object.fromEntries(SCHEMES.map((s) => [s, Object.fromEntries(TOKENS.filter((t) => t.scheme).map((t) => entry(t, s)))])) }, null, 2)}\n`;
}

/** The changed choices only, for links and storage. */
export function pack(state) {
  const out = {};
  for (const key of Object.keys(DEFAULTS)) if (key !== "overrides" && state[key] !== DEFAULTS[key]) out[key] = state[key];
  const overrides = Object.fromEntries(Object.entries(state.overrides).filter(([, values]) => Object.keys(values).length));
  if (Object.keys(overrides).length) out.overrides = overrides;
  return out;
}
export function encode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(state)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** A shared link's state, or null when it is not one. */
export function decode(code) {
  try {
    if (typeof code !== "string" || code.length > 12000 || !/^[\w-]+$/.test(code)) return null;
    const text = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const value = JSON.parse(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0))));
    return value && typeof value === "object" && !Array.isArray(value) ? sanitize(value) : null;
  } catch { return null; }
}

/**
 * A pasted theme file -> the state with its values as own values. Reads custom properties only; everything else in the file is
 * ignored. Returns how many values were taken and which were not understood.
 */
export function importCss(state, css) {
  let next = { ...state, overrides: { shared: { ...state.overrides.shared }, light: { ...state.overrides.light }, dark: { ...state.overrides.dark } } };
  let taken = 0;
  const refused = [];
  for (const block of readBlocks(String(css).slice(0, 200_000))) {
    const scheme = block.scheme ?? (/dark/i.test(block.selector) ? "dark" : "light");
    for (const [name, value] of Object.entries(block.values)) {
      if (!name.startsWith("--vui-") || !TOKEN.has(name)) continue;
      if (!validValue(name, value)) { refused.push(name); continue; }
      next = withOverride(next, name, value, scheme);
      taken += 1;
    }
  }
  return { state: next, taken, refused };
}

/** A theme nobody has seen before, from combinations that work: one hue, greys near it, a corner size, a font. */
export function surprise(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const hue = Math.floor(random() * 360);
  const primary = fromOklch([0.44 + random() * 0.13, 0.11 + random() * 0.12, hue]);
  const near = (hue + pick([0, 0, 15, -20, 180]) + 360) % 360;
  return sanitize({ name: `${pick(["Quiet", "Bright", "Deep", "Clear", "Warm", "Still", "North", "Late"])} ${pick(["Harbour", "Meadow", "Signal", "Paper", "Orchard", "Studio", "Tide", "Lantern"])}`,
    primary, tintHue: Math.round(near), tint: pick([20, 50, 80, 110, 150]), paper: pick([0, 0, 25, 60]), depth: pick([-60, -25, 0, 15]), radius: pick([0, 4, 8, 10, 14, 18]),
    shadow: pick([0, 60, 100, 140]), sheen: random() > 0.4, font: pick(["system", "system", "grotesque", "humanist", "geometric", "serif"]) });
}
