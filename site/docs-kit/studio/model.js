import { contrast, ensure, fromOklch, mix, parseRgb, readableOn, toOklch } from "./colour.js";
import { BASES, TOKEN, TOKENS, validValue } from "./tokens.js";
import { getPlugin } from "../plugin.js";

const SITE = BASES.site;
const SLATE = BASES.slate;
export const baseOf = (state) => BASES[state.base] ?? SITE;

export const SCHEMES = ["light", "dark"];

export const FONTS = [
  { id: "site", label: "Instrument Sans", stack: SITE.shared["--vui-font-sans"], note: "The face of these pages. Ship the font file with your app." },
  { id: "system", label: "System", stack: SLATE.shared["--vui-font-sans"], note: "What the reader's device uses. Nothing to load." },
  { id: "inter", label: "Inter", stack: 'Inter, ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif', note: "Load the Inter files yourself; until then the system font shows." },
  { id: "grotesque", label: "Grotesque", stack: '"Helvetica Neue", Helvetica, "Nimbus Sans", Arial, sans-serif', note: "Tight and neutral, on every device." },
  { id: "humanist", label: "Humanist", stack: 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif', note: "Open, friendly letters from the device." },
  { id: "geometric", label: "Geometric", stack: 'Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif', note: "Round, even letters from the device." },
  { id: "rounded", label: "Rounded", stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT Bold", Calibri, sans-serif', note: "Soft ends where the device has such a font." },
  { id: "serif", label: "Serif", stack: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, "Liberation Serif", serif', note: "For reading and paper-like pages." },
  { id: "mono", label: "Mono", stack: SITE.shared["--vui-font-mono"], note: "Code letters everywhere, for tools." },
];
export const MONO_FONTS = [
  { id: "site", label: "IBM Plex Mono", stack: SITE.shared["--vui-font-mono"] },
  { id: "system", label: "System", stack: SLATE.shared["--vui-font-mono"] },
  { id: "jetbrains", label: "JetBrains Mono", stack: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace' },
  { id: "slab", label: "Slab", stack: '"Nimbus Mono PS", "Courier New", monospace' },
];
export const DENSITIES = [
  { id: "compact", label: "Compact", heights: [1.75, 2.25, 2.625] },
  { id: "normal", label: "Normal", heights: [2, 2.5, 3] },
  { id: "comfortable", label: "Roomy", heights: [2.25, 2.75, 3.25] },
];
export const EASINGS = [
  { id: "kit", label: "Smooth", ease: SLATE.shared["--vui-ease"], out: SLATE.shared["--vui-ease-out"], spring: SLATE.shared["--vui-ease-spring"] },
  { id: "snappy", label: "Snappy", ease: "cubic-bezier(0.3, 0, 0, 1)", out: "cubic-bezier(0.16, 1, 0.3, 1)", spring: "cubic-bezier(0.16, 1, 0.3, 1)" },
  { id: "even", label: "Even", ease: "cubic-bezier(0.4, 0, 0.2, 1)", out: "cubic-bezier(0, 0, 0.2, 1)", spring: "cubic-bezier(0.4, 0, 0.2, 1)" },
];

export const DEFAULTS = Object.freeze({
  base: "site",
  name: "My theme",
  primary: SITE.light["--vui-primary"], primaryDark: null, exact: false,
  secondary: null, accent: null,
  success: null, warning: null, danger: null, info: null,
  tint: 100, tintHue: null, tintFollows: false,
  paper: 0, depth: 0, contrast: 0,
  font: "site", mono: "site", textScale: 100, weight: 600,
  radius: 6, density: "normal",
  shadow: 100, sheen: true,
  speed: 100, easing: "kit",
  mode: "attribute", selector: ":root",
  overrides: Object.freeze({ shared: Object.freeze({}), light: Object.freeze({}), dark: Object.freeze({}) }),
  parts: Object.freeze({}),
});
export const SLATE_DEFAULTS = Object.freeze({ ...DEFAULTS, base: "slate", primary: SLATE.light["--vui-primary"], font: "system", mono: "system", radius: 9 });
export const defaultsOf = (state) => (state.base === "slate" ? SLATE_DEFAULTS : DEFAULTS);
export const RANGES = { tint: [0, 250, 5], tintHue: [0, 359, 1], paper: [0, 100, 5], depth: [-100, 100, 5], contrast: [-50, 100, 5], textScale: [85, 120, 1], weight: [500, 800, 100],
  radius: [0, 20, 1], shadow: [0, 200, 10], speed: [0, 200, 10] };
const COLOURS = ["primary", "primaryDark", "secondary", "accent", "success", "warning", "danger", "info"];
export const MODES = [
  { id: "attribute", label: "data-theme on the page" },
  { id: "system", label: "Follow the system" },
  { id: "light", label: "Light only" },
  { id: "dark", label: "Dark only" },
];
const CHOICES = { font: FONTS, mono: MONO_FONTS, density: DENSITIES, easing: EASINGS, mode: MODES };

export const PRESETS = [
  { id: "site", name: "Vemox", text: "The theme of these pages", set: {} },
  { id: "harbour", name: "Harbour", text: "Teal on warm paper", set: { base: "slate", primary: "#227670", tintHue: 85, tint: 60, paper: 55, radius: 8 } },
  { id: "indigo", name: "Indigo", text: "Indigo on cool greys", set: { base: "slate", primary: "#4f46e5" } },
  { id: "forest", name: "Forest", text: "Green with green greys", set: { base: "slate", primary: "#127e3c", tintHue: 155, tint: 85, depth: -15, radius: 10 } },
  { id: "ember", name: "Ember", text: "Burnt orange, warm greys", set: { base: "slate", primary: "#c03f08", tintHue: 55, tint: 70, paper: 30, radius: 7 } },
  { id: "rose", name: "Rose", text: "Soft corners, deep pink", set: { base: "slate", primary: "#be185d", tintHue: 350, tint: 65, radius: 14, shadow: 120 } },
  { id: "violet", name: "Nightfall", text: "Violet on near black", set: { base: "slate", primary: "#7c3aed", tintHue: 290, tint: 120, depth: -55, radius: 12 } },
  { id: "graphite", name: "Graphite", text: "No colour but yours", set: { base: "slate", primary: "#27272a", tint: 0, tintHue: 260, radius: 7, sheen: false, shadow: 60 } },
  { id: "swiss", name: "Swiss", text: "Red, square, high contrast", set: { base: "slate", primary: "#d51b1f", tint: 0, tintHue: 30, radius: 0, sheen: false, shadow: 0, contrast: 50, font: "grotesque" } },
  { id: "press", name: "Press", text: "Serif on ivory", set: { base: "slate", primary: "#854d0e", tintHue: 75, tint: 70, paper: 100, radius: 3, shadow: 40, sheen: false, font: "serif" } },
  { id: "console", name: "Console", text: "Mono, black, compact", set: { base: "slate", primary: "#127e3c", tint: 25, tintHue: 150, depth: -100, radius: 2, density: "compact", shadow: 0, sheen: false, font: "mono", speed: 60 } },
  { id: "bubble", name: "Bubble", text: "Round, roomy, bright", set: { base: "slate", primary: "#9333ea", tintHue: 310, tint: 90, radius: 18, density: "comfortable", shadow: 140, font: "rounded" } },
];
export const fromPreset = (preset, name) => sanitize({ ...preset.set, name: name ?? (["site", "library"].includes(preset.id) ? DEFAULTS.name : preset.name) });

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));
const hex = (value) => { const text = String(value ?? "").trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(text) ? text : /^#[0-9a-f]{3}$/.test(text) ? `#${[...text.slice(1)].map((c) => c + c).join("")}` : null; };

export const validSelector = (value) => typeof value === "string" && value.trim().length > 0 && value.length <= 80 && /^[\w\s.#:,>~+*()[\]="'-]+$/.test(value);

const UNSAFE = /[;{}<>\\@]|\/\*|url\s*\(|image-set|expression|javascript/i;
function cleanPart(value, depth = 0) {
  if (typeof value === "string") return value.length <= 200 && !UNSAFE.test(value) ? value : undefined;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  if (!value || typeof value !== "object" || Array.isArray(value) || depth > 3) return undefined;
  return Object.fromEntries(Object.entries(value).slice(0, 200).filter(([name]) => /^[\w-]{1,40}$/.test(name) && name !== "__proto__").map(([name, one]) => [name, cleanPart(one, depth + 1)]).filter(([, one]) => one !== undefined));
}
const cleanParts = (parts) => {
  const plugin = getPlugin();
  const clean = cleanPart(parts) ?? {};
  if (plugin?.engine?.sanitize && clean[plugin.id]) clean[plugin.id] = plugin.engine.sanitize(clean[plugin.id]);
  return clean;
};

export function sanitize(input) {
  const given = input && typeof input === "object" ? input : {};
  const state = { ...(given.base === "slate" ? SLATE_DEFAULTS : DEFAULTS), overrides: { shared: {}, light: {}, dark: {} } };
  if (typeof given.name === "string") state.name = given.name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40) || DEFAULTS.name;
  if (validSelector(given.selector)) state.selector = given.selector.trim();
  for (const key of COLOURS) if (given[key] != null) state[key] = hex(given[key]) ?? state[key];
  for (const [key, range] of Object.entries(RANGES)) if (typeof given[key] === "number" && Number.isFinite(given[key])) state[key] = clamp(given[key], range);
  for (const [key, list] of Object.entries(CHOICES)) if (list.some((item) => item.id === given[key])) state[key] = given[key];
  for (const key of ["exact", "tintFollows", "sheen"]) if (typeof given[key] === "boolean") state[key] = given[key];
  for (const scope of ["shared", "light", "dark"]) {
    const values = given.overrides?.[scope];
    if (!values || typeof values !== "object") continue;
    for (const [name, value] of Object.entries(values)) if (TOKEN.has(name) && TOKEN.get(name).scheme === (scope !== "shared") && validValue(name, value)) state.overrides[scope][name] = value.trim();
  }
  state.parts = cleanParts(given.parts);
  return state;
}

const NEUTRALS = ["background", "surface", "surface-muted", "surface-elevated", "foreground", "text-muted", "text-subtle", "text-inverse", "border", "border-muted", "border-strong", "neutral"];
const BACKS = ["background", "surface", "surface-muted", "surface-elevated"];

function neutrals(state, scheme) {
  const kit = baseOf(state)[scheme];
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
const grounds = (values, scheme, extra = 0.01) => (candidate) => [values["--vui-background"], values["--vui-surface"], values["--vui-surface-elevated"],
  mix(candidate, values["--vui-background"], SUBTLE[scheme] + extra)];

function colourFor(chosen, scheme, values, { exact = false, given = false, role = "", moved = [] } = {}) {
  let color = chosen;
  if (scheme === "dark" && !given) {
    const [L, C, H] = toOklch(chosen);
    color = fromOklch([Math.max(L, 0.7), Math.min(C * 0.82, 0.17), H]);
  }
  if (exact) return color;
  const fixed = ensure(color, grounds(values, scheme), 4.5);
  if (fixed !== color) moved.push({ role, scheme, from: color, to: fixed, min: 4.5, was: contrast(color, values["--vui-background"]), now: contrast(fixed, values["--vui-background"]) });
  return fixed;
}

function shadows(state, scheme) {
  if (state.shadow === 100) return {};
  const out = {};
  for (const short of ["sm", "md", "lg", "xl", "inset"]) {
    const name = `--vui-shadow-${short}`;
    out[name] = state.shadow === 0 ? "0 0 #0000" : baseOf(state)[scheme][name].replace(/\/ ([\d.]+)\)/g, (_, alpha) => `/ ${Number(Math.min(0.95, Number(alpha) * state.shadow / 100).toFixed(3))})`);
  }
  return out;
}

const rem = (px) => `${Number((px / 16).toFixed(4))}rem`;
const isDefault = (state, key) => state[key] === defaultsOf(state)[key];

export function build(state) {
  const result = { base: state.base, light: {}, dark: {}, shared: {}, motion: {}, moved: [] };
  const base = baseOf(state);
  const moved = result.moved;
  for (const scheme of SCHEMES) {
    const kit = baseOf(state)[scheme];
    const own = neutrals(state, scheme);
    const values = { ...kit, ...own };
    const greysMoved = Object.keys(own).length > 0;
    const set = (short, value) => { own[`--vui-${short}`] = value; values[`--vui-${short}`] = value; };
    if (!isDefault(state, "primary") || (scheme === "dark" && state.primaryDark) || state.exact || greysMoved) {
      const given = scheme === "dark" && Boolean(state.primaryDark);
      const source = given ? state.primaryDark : isDefault(state, "primary") && !given ? kit["--vui-primary"] : state.primary;
      const primary = colourFor(source, scheme, values, { exact: state.exact, given: given || source === kit["--vui-primary"], role: "primary", moved });
      set("primary", primary);
      if (primary !== kit["--vui-primary"]) {
        set("primary-foreground", readableOn(primary, { preferWhite: scheme === "light" }));
        const [L, C, H] = toOklch(primary);
        set("focus-ring", scheme === "light" ? ensure(primary, [values["--vui-background"], values["--vui-surface"]], 3) : fromOklch([Math.min(0.92, L + 0.1), C * 0.75, H]));
      }
    }
    if (state.secondary) { const color = colourFor(state.secondary, scheme, values, { role: "secondary", moved }); set("secondary", color); set("secondary-foreground", readableOn(color, { preferWhite: scheme === "light" })); }
    else if (greysMoved) {
      const [L, C, H] = toOklch(kit["--vui-secondary"]);
      const hue = state.tintFollows ? toOklch(state.primary)[2] : state.tintHue ?? H;
      set("secondary", fromOklch([L, C * state.tint / 100, hue]));
      set("secondary-foreground", readableOn(values["--vui-secondary"], { preferWhite: scheme === "light" }));
    }
    for (const key of ["accent", "success", "warning", "danger", "info"]) {
      if (!state[key] && !greysMoved) continue;
      const color = colourFor(state[key] ?? kit[`--vui-${key}`], scheme, values, { given: !state[key], role: key, moved });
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
  if (!isDefault(state, "textScale")) for (const short of ["xs", "sm", "md", "lg", "xl", "2xl"]) shared[`--vui-text-${short}`] = rem(parseFloat(base.shared[`--vui-text-${short}`]) * 16 * state.textScale / 100);
  if (!isDefault(state, "weight")) { shared["--vui-weight-semibold"] = String(state.weight); shared["--vui-weight-medium"] = String(Math.max(400, state.weight - 100)); if (state.weight > 700) shared["--vui-weight-bold"] = String(state.weight); }
  if (!isDefault(state, "radius")) {
    const r = state.radius;
    for (const [short, px] of [["sm", r * 2 / 3], ["md", r], ["lg", r + Math.min(r * 2 / 3, 6)], ["xl", r + Math.min(r * 4 / 3, 10)]]) shared[`--vui-radius-${short}`] = r === 0 ? "0" : rem(Math.round(px * 2) / 2);
  }
  if (!isDefault(state, "density")) DENSITIES.find((d) => d.id === state.density).heights.forEach((h, i) => { shared[`--vui-height-${["sm", "md", "lg"][i]}`] = `${h}rem`; });
  if (!isDefault(state, "easing")) { const e = EASINGS.find((x) => x.id === state.easing); Object.assign(shared, { "--vui-ease": e.ease, "--vui-ease-out": e.out, "--vui-ease-spring": e.spring }); }
  if (!isDefault(state, "speed")) result.motion["--vui-motion-scale"] = String(Number((state.speed / 100).toFixed(2)));
  Object.assign(shared, state.overrides.shared);
  if (shared["--vui-motion-scale"]) { result.motion["--vui-motion-scale"] = shared["--vui-motion-scale"]; delete shared["--vui-motion-scale"]; }
  for (const scheme of SCHEMES) for (const [name, value] of Object.entries(result[scheme])) if (value === base[scheme][name]) delete result[scheme][name];
  for (const [name, value] of Object.entries(shared)) if (value === base.shared[name]) delete shared[name];
  return result;
}

export function valueOf(built, name, scheme = "light") {
  const base = BASES[built.base] ?? SITE;
  if (name === "--vui-motion-scale") return built.motion[name] ?? base.shared[name];
  return TOKEN.get(name)?.scheme ? built[scheme][name] ?? base[scheme][name] ?? base.shared[name] : built.shared[name] ?? base.shared[name];
}
export function fullValues(built, scheme) {
  return { "color-scheme": scheme, "--vui-state-mix": SLATE[scheme]["--vui-state-mix"], ...Object.fromEntries(TOKENS.filter((t) => t.name !== "--vui-motion-scale").map((t) => [t.name, valueOf(built, t.name, scheme)])) };
}
export const countChanges = (built) => new Set([...Object.keys(built.light), ...Object.keys(built.dark), ...Object.keys(built.shared), ...Object.keys(built.motion)]).size;

const PAIRS = [
  ["Body text on the page", "foreground", "background", 4.5], ["Body text on cards", "foreground", "surface-elevated", 4.5],
  ["Muted text on the page", "text-muted", "background", 4.5], ["Muted text on quiet panels", "text-muted", "surface", 4.5], ["Muted text on cards", "text-muted", "surface-elevated", 4.5],
  ["Button text on the main colour", "primary-foreground", "primary", 4.5], ["Links and active tabs on the page", "primary", "background", 4.5], ["Links on cards", "primary", "surface-elevated", 4.5],
  ["Text on the secondary colour", "secondary-foreground", "secondary", 4.5],
  ["Text on the danger colour", "danger-foreground", "danger", 4.5], ["Error messages on the page", "danger", "background", 4.5],
  ["Success text on the page", "success", "background", 4.5], ["Warning text on the page", "warning", "background", 4.5], ["Info text on the page", "info", "background", 4.5],
  ["Edges of fields", "border-strong", "background", 3], ["Focus ring", "focus-ring", "background", 3],
];

export function audit(built, read = (value) => value) {
  return SCHEMES.flatMap((scheme) => PAIRS.map(([label, fg, bg, min]) => {
    const ratio = contrast(read(valueOf(built, `--vui-${fg}`, scheme)), read(valueOf(built, `--vui-${bg}`, scheme)));
    return { kind: "text", label, scheme, fg: `--vui-${fg}`, bg: `--vui-${bg}`, min, ratio, ok: ratio === null ? null : ratio >= min - 0.005 };
  }));
}

export const auditAll = (state, built, read) => [...audit(built, read), ...(getPlugin()?.engine?.audit?.(state, built, read) ?? [])];

export function repair(state, pair, read = (value) => value) {
  const built = build(state);
  if (pair.kind !== "text") return getPlugin()?.engine?.repair?.(state, pair, read, built) ?? state;
  const [fg, bg] = [read(valueOf(built, pair.fg, pair.scheme)), read(valueOf(built, pair.bg, pair.scheme))];
  if (!parseRgb(fg) || !parseRgb(bg)) return state;
  const next = pair.fg.endsWith("-foreground") ? readableOn(bg, { preferWhite: pair.scheme === "light" })
    : ensure(fg, PAIRS.filter(([, front]) => `--vui-${front}` === pair.fg).map(([, , back]) => read(valueOf(built, `--vui-${back}`, pair.scheme))), pair.min);
  return withOverride(state, pair.fg, next, pair.scheme);
}

export function repairAll(state, read) {
  let next = state;
  for (let round = 0; round < 6; round += 1) {
    const bad = auditAll(next, build(next), read).filter((row) => row.ok === false && !(state.exact && row.fg === "--vui-primary"));
    if (!bad.length) break;
    for (const pair of bad) next = repair(next, pair, read);
  }
  return next;
}

export function derive(state, read) {
  const raw = build(state);
  const fixed = repairAll(state, read);
  const built = fixed === state ? raw : build(fixed);
  const repairs = raw.moved.map(({ role, ...move }) => ({ ...move, token: `--vui-${role}` }));
  if (fixed !== state) {
    for (const scheme of SCHEMES) for (const token of TOKENS) {
      if (!token.scheme) continue;
      const [from, to] = [valueOf(raw, token.name, scheme), valueOf(built, token.name, scheme)];
      if (from === to) continue;
      const pair = PAIRS.find(([, fg]) => `--vui-${fg}` === token.name);
      const ground = valueOf(built, pair ? `--vui-${pair[2]}` : "--vui-surface-elevated", scheme);
      repairs.push({ token: token.name, scheme, from, to, min: pair?.[3] ?? 3, was: contrast(from, ground), now: contrast(to, ground) });
    }
  }
  repairs.push(...(fixed === state ? [] : getPlugin()?.engine?.repairs?.(state, fixed, raw, built) ?? []));
  const failing = state.exact ? auditAll(fixed, built, read).filter((row) => row.ok === false).length : 0;
  return { state: fixed, built, repairs, failing };
}

export function withOverride(state, name, value, scheme) {
  const scope = TOKEN.get(name).scheme ? scheme : "shared";
  const values = { ...state.overrides[scope] };
  if (value == null) delete values[name];
  else values[name] = value;
  return { ...state, overrides: { ...state.overrides, [scope]: values } };
}

export function withPart(state, id, value) {
  const parts = { ...state.parts };
  if (value) parts[id] = value;
  else delete parts[id];
  return { ...state, parts };
}

export function setToken(state, name, value, scheme) {
  if (name === "--vui-primary" && /^#[0-9a-f]{6}$/i.test(value ?? "")) {
    const next = withOverride(state, name, null, scheme);
    return scheme === "dark" ? { ...next, primaryDark: value.toLowerCase() } : { ...next, primary: value.toLowerCase() };
  }
  return withOverride(state, name, value, scheme);
}

export function surprise(from = DEFAULTS, locks = {}, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const hue = Math.floor(random() * 360);
  const near = (hue + pick([0, 0, 15, -20, 180]) + 360) % 360;
  const colour = { primary: fromOklch([0.44 + random() * 0.13, 0.11 + random() * 0.12, hue]), primaryDark: null, tintHue: Math.round(near), tint: pick([20, 50, 80, 110, 150]), paper: pick([0, 0, 25, 60]), depth: pick([-60, -25, 0, 15]) };
  const type = { font: pick(["site", "site", "system", "grotesque", "humanist", "geometric", "serif"]) };
  const shape = { radius: pick([0, 3, 6, 8, 10, 14, 18]), shadow: pick([0, 60, 100, 140]), sheen: random() > 0.5, density: pick(["compact", "normal", "normal", "comfortable"]) };
  const keep = (names) => Object.fromEntries(names.map((name) => [name, from[name]]));
  const made = {
    base: from.base,
    name: `${pick(["Quiet", "Bright", "Deep", "Clear", "Warm", "Still", "North", "Late"])} ${pick(["Harbour", "Meadow", "Signal", "Paper", "Orchard", "Studio", "Tide", "Lantern"])}`,
    ...(locks.colour ? { ...keep([...Object.keys(colour), "secondary", "accent", "success", "warning", "danger", "info", "contrast", "exact", "tintFollows"]), overrides: from.overrides } : colour),
    ...(locks.type ? keep(["font", "mono", "textScale", "weight"]) : type),
    ...(locks.shape ? keep(Object.keys(shape)) : shape),
    parts: locks.colour ? from.parts : { ...from.parts, ...(getPlugin()?.engine?.surprise ? { [getPlugin().id]: getPlugin().engine.surprise(from.parts[getPlugin().id], random) } : {}) },
    mode: from.mode, selector: from.selector, speed: from.speed, easing: from.easing,
  };
  return repairAll(sanitize(made));
}

export function slugOf(name) {
  const slug = String(name).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-theme";
  const safe = /^[a-z]/.test(slug) ? slug : `theme-${slug}`;
  return ["light", "dark", "system", "nord", "midnight", "dracula", "solarized"].includes(safe) ? `my-${safe}` : safe;
}
