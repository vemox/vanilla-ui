/**
 * Theme manager. JavaScript manages theme NAMES and selection; CSS defines what a theme looks like.
 *
 * A theme is a CSS rule such as `[data-theme="nord"] { color-scheme: dark; --vui-primary: ...; }` in a stylesheet the
 * application loads. `registerTheme("nord")` only makes the name known (to setTheme, ThemeSwitcher and getThemes()).
 * Nothing here creates, stores or copies colours or CSS variables.
 *
 * The root element carries:
 *   data-theme="<resolved theme>"     the CSS theme in use ("dark" while "system" resolves to dark)
 *   data-theme-mode="<selection>"     what was chosen: "system", "light", "dark" or a registered name
 *   data-theme-base="light|dark"      the colour scheme the theme's CSS declares (for code that needs to know)
 *   data-theme-preview=""             while previewTheme() shows a theme that is not committed
 *   data-theme-pref                   older name of data-theme-mode
 */
import { peekConfig } from "../core/config.js";
import { assertProp, warnUnless } from "../core/events.js";

/** The selection modes that always exist. "system" is a mode, not a stylesheet: it resolves to light or dark. */
export const BUILTIN_THEMES = Object.freeze(["light", "dark", "system"]);
const NAME = /^[a-z][a-z0-9-]{0,63}$/;
const SYSTEM_QUERY = "(prefers-color-scheme: dark)";

/**
 * @typedef {object} ThemeInfo
 * @property {string} name
 * @property {string} label text for menus (defaults to the name with a capital letter)
 * @property {string} [category] for grouping in menus
 * @property {number} order lower first; ties keep registration order
 * @property {boolean} builtin light, dark and system
 * @property {boolean} mode true only for "system", which selects another theme
 * @property {boolean|null} installed whether a loaded stylesheet has a `[data-theme="name"]` rule; null when unknown
 */

/** @type {Map<string, { name: string, label?: string, category?: string, order: number, builtin: boolean, seq: number }>} */
const registry = new Map();
let seq = 0;
for (const name of BUILTIN_THEMES) registry.set(name, { name, order: -1, builtin: true, seq: seq++ });

const listeners = new Set();
const registryListeners = new Set();
let settings = { target: undefined, storageKey: undefined, persistence: undefined, storage: undefined };
let preference = "system";
let previewing = null;
let mql = null;
let mqlHandler = null;

const root = () => settings.target ?? document.documentElement;
const title = (name) => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, " ");

function info(entry) {
  return Object.freeze({
    name: entry.name,
    label: entry.label ?? title(entry.name),
    category: entry.category,
    order: entry.order,
    builtin: entry.builtin,
    mode: entry.name === "system",
    installed: entry.name === "system" ? true : isThemeInstalled(entry.name),
  });
}

const sorted = () => [...registry.values()].sort((a, b) => (a.builtin === b.builtin ? a.order - b.order || a.seq - b.seq : a.builtin ? -1 : 1));

function changedRegistry() {
  for (const fn of [...registryListeners]) fn(getThemes());
}

/**
 * Make a theme name available. Its look comes from CSS loaded separately; nothing is generated.
 * Registering a name again updates its label, category and order.
 * @param {string} name lower-case letters, digits and hyphens, starting with a letter
 * @param {{ label?: string, category?: string, order?: number }} [details] for menus only; never appearance
 * @returns {ThemeInfo}
 */
export function registerTheme(name, details = {}) {
  assertProp(typeof name === "string" && NAME.test(name), `invalid theme name "${name}": use lower-case letters, digits and hyphens`);
  assertProp(!BUILTIN_THEMES.includes(name), `"${name}" is built in and cannot be registered`);
  assertProp(details !== null && typeof details === "object", "registerTheme(name, details): details must be an object");
  const unknown = Object.keys(details).filter((key) => !["label", "category", "order"].includes(key));
  assertProp(!unknown.length, `registerTheme("${name}") takes only label, category and order; "${unknown[0]}" looks like appearance, which belongs in CSS: [data-theme="${name}"] { ... }`);
  assertProp(details.order === undefined || Number.isFinite(details.order), "theme order must be a number");
  const previous = registry.get(name);
  registry.set(name, { name, label: details.label ?? previous?.label, category: details.category ?? previous?.category, order: details.order ?? previous?.order ?? 0, builtin: false, seq: previous?.seq ?? seq++ });
  changedRegistry();
  if (preference === name) applyTheme();
  return info(registry.get(name));
}

/**
 * Forget a name registered by the application. If it is selected, the configured default theme is selected instead.
 * @param {string} name
 * @returns {boolean} whether the name was registered
 */
export function unregisterTheme(name) {
  const entry = registry.get(name);
  assertProp(!entry?.builtin, `"${name}" is built in and cannot be unregistered`);
  if (!entry) return false;
  registry.delete(name);
  if (previewing === name) cancelThemePreview();
  if (preference === name) setTheme(fallbackTheme());
  changedRegistry();
  return true;
}

/** @param {string} name */
export const hasTheme = (name) => registry.has(name);

/** Every selectable theme in menu order: built-ins first, then registered themes by `order`, then registration. @returns {ThemeInfo[]} */
export function getThemes() {
  return sorted().map(info);
}

/** Names of every selectable theme, in menu order. */
export function listThemes() {
  return sorted().map((entry) => entry.name);
}

/** @param {string} name @returns {ThemeInfo|undefined} */
export function getThemeInfo(name) {
  const entry = registry.get(name);
  return entry ? info(entry) : undefined;
}

/** Be told when themes are registered or unregistered. Returns a function that stops listening. */
export function onThemesChange(fn) {
  registryListeners.add(fn);
  return () => registryListeners.delete(fn);
}

/* ---------------------------------------------------------------- installed stylesheets ---------------------------------------------------------------- */

function selectorMentions(rules, pattern, depth = 0) {
  for (const rule of rules) {
    if (rule.selectorText && pattern.test(rule.selectorText)) return true;
    if (depth < 4 && rule.cssRules?.length && selectorMentions(rule.cssRules, pattern, depth + 1)) return true;
  }
  return false;
}

/**
 * Whether a stylesheet in the document defines the theme. Light is always available (it is the fallback in the base
 * tokens). Returns null when a stylesheet cannot be read (another origin) and none of the readable ones mentions the theme.
 * @param {string} name
 * @returns {boolean|null}
 */
export function isThemeInstalled(name) {
  if (name === "light" || name === "system") return true;
  if (typeof document === "undefined" || !document.styleSheets) return null;
  const pattern = new RegExp(`\\[data-theme=["']?${name}["']?\\]`);
  let unreadable = false;
  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      unreadable = true;
      continue;
    }
    if (rules && selectorMentions(rules, pattern)) return true;
  }
  return unreadable ? null : false;
}

/** The development check: a registered theme without CSS is reported once the page has loaded its stylesheets. */
function diagnose(name) {
  if (typeof document === "undefined" || name === "system" || name === "light") return;
  const check = () => {
    if (root().getAttribute("data-theme") !== name) return;
    warnUnless(isThemeInstalled(name) !== false, `theme "${name}" is registered but no loaded stylesheet has a [data-theme="${name}"] rule; import its CSS`);
    const scheme = getComputedStyle(root()).colorScheme;
    warnUnless(!scheme || /light|dark/.test(scheme), `theme "${name}" does not set color-scheme; add color-scheme: light or dark to its CSS`);
  };
  if (document.readyState === "complete") queueMicrotask(check);
  else window.addEventListener("load", check, { once: true });
}

/* ---------------------------------------------------------------- applying ---------------------------------------------------------------- */

const prefersDark = () => typeof window.matchMedia === "function" && window.matchMedia(SYSTEM_QUERY).matches;
const resolveName = (name) => (name === "system" ? (prefersDark() ? "dark" : "light") : name);

/** The colour scheme the theme's CSS declares; without readable CSS the name decides (dark is dark, the rest light). */
function schemeOf(name) {
  if (typeof getComputedStyle === "function" && root().getAttribute("data-theme") === name) {
    const declared = getComputedStyle(root()).colorScheme;
    if (/\bdark\b/.test(declared ?? "")) return "dark";
    if (/\blight\b/.test(declared ?? "")) return "light";
  }
  return name === "dark" ? "dark" : "light";
}

function current() {
  const shown = previewing ?? preference;
  const theme = resolveName(shown);
  const base = typeof document === "undefined" ? (theme === "dark" ? "dark" : "light") : schemeOf(theme);
  return { preference, mode: preference, name: theme, theme, resolved: theme, base, scheme: base, previewing };
}

function applyTheme() {
  if (typeof document === "undefined") return;
  const el = root();
  const shown = previewing ?? preference;
  const theme = resolveName(shown);
  el.setAttribute("data-theme", theme);
  el.setAttribute("data-theme-mode", preference);
  el.setAttribute("data-theme-pref", preference);
  if (previewing) el.setAttribute("data-theme-preview", previewing);
  else el.removeAttribute("data-theme-preview");
  el.setAttribute("data-theme-base", schemeOf(theme));
  diagnose(theme);
  const state = getTheme();
  for (const fn of [...listeners]) fn(state);
}

function watchSystem() {
  if (mql && mqlHandler) mql.removeEventListener("change", mqlHandler);
  mql = mqlHandler = null;
  if ((previewing ?? preference) !== "system" || typeof window.matchMedia !== "function") return;
  mql = window.matchMedia(SYSTEM_QUERY);
  mqlHandler = () => applyTheme();
  mql.addEventListener("change", mqlHandler);
}

/* ---------------------------------------------------------------- persistence ---------------------------------------------------------------- */

const storageKey = () => settings.storageKey ?? peekConfig("theme").storageKey;

/** @returns {{ load(): string|null|undefined, save(name: string, scheme: string): void } | null} */
function store() {
  if (settings.storage === null) return null;
  if (settings.storage) return { load: () => settings.storage.getItem(storageKey()), save: (name, scheme) => { settings.storage.setItem(storageKey(), name); settings.storage.setItem(`${storageKey()}:base`, scheme); } };
  const persistence = settings.persistence ?? peekConfig("theme").persistence;
  if (persistence === "none") return null;
  if (persistence && typeof persistence === "object") return persistence;
  let local;
  try {
    local = window.localStorage;
  } catch {
    return null; // access can throw (privacy modes)
  }
  if (!local) return null;
  return { load: () => local.getItem(storageKey()), save: (name, scheme) => { local.setItem(storageKey(), name); local.setItem(`${storageKey()}:base`, scheme); } };
}

function persist() {
  const target = store();
  if (!target) return;
  try {
    target.save(preference, current().base);
  } catch (error) {
    console.warn("[vanilla-ui] could not persist theme", error);
  }
}

const fallbackTheme = () => {
  const configured = peekConfig("theme").defaultTheme;
  return registry.has(configured) ? configured : "system";
};

/* ---------------------------------------------------------------- public selection API ---------------------------------------------------------------- */

/**
 * Select a theme: "light", "dark", "system" or a registered name. Ends a preview. The selection (not the resolved theme)
 * is stored, so "system" stays "system".
 * @param {string} name
 * @param {{ persist?: boolean }} [options] `persist: false` changes the page without storing the choice
 */
export function setTheme(name, { persist: save = true } = {}) {
  assertProp(registry.has(name), `unknown theme "${name}"; register it first with registerTheme("${name}") and load its CSS`);
  preference = name;
  previewing = null;
  watchSystem();
  applyTheme();
  if (save) persist();
  return getTheme();
}

/**
 * The current selection and what it resolved to.
 * @returns {{ preference: string, mode: string, name: string, theme: string, resolved: string, base: "light"|"dark", scheme: "light"|"dark", previewing: string|null }}
 *   `mode`/`preference`: what was selected; `theme`/`name`/`resolved`: the CSS theme in use; `scheme`/`base`: its colour scheme
 */
export function getTheme() {
  return current();
}

/** Subscribe to theme changes (selection, previews and system changes). Returns an unsubscribe function. */
export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Show a theme without selecting it: nothing is stored and `getTheme().mode` stays the same.
 * Finish with commitThemePreview() or cancelThemePreview(); setTheme() also ends it.
 * @param {string} name
 */
export function previewTheme(name) {
  assertProp(registry.has(name), `unknown theme "${name}"`);
  previewing = name;
  watchSystem();
  applyTheme();
  return getTheme();
}

/** Go back to the selected theme; removes every preview attribute. */
export function cancelThemePreview() {
  if (previewing === null) return getTheme();
  previewing = null;
  watchSystem();
  applyTheme();
  return getTheme();
}

/** Select the previewed theme (and store it). Without a preview nothing changes. */
export function commitThemePreview() {
  return previewing === null ? getTheme() : setTheme(previewing);
}

/** @returns {string|null} the theme being previewed */
export const getThemePreview = () => previewing;

/**
 * Initialise theming: read the stored selection, apply it and follow the system setting while "system" is selected.
 * Options not given come from `configure({ theme })`.
 * @param {{ defaultTheme?: string, persistence?: "localStorage"|"none"|{ load(): string|null|undefined, save(name: string): void },
 *   storageKey?: string, target?: HTMLElement, storage?: Storage|null|{ getItem(k: string): string|null, setItem(k: string, v: string): void } }} [options]
 *   `storage` is the older way to choose a store (`null` = do not store).
 */
export function initTheme({ defaultTheme, persistence, storageKey: key, target, storage } = {}) {
  settings = { target, storageKey: key, persistence, storage };
  let initial = defaultTheme ?? fallbackTheme();
  const source = store();
  if (source) {
    try {
      const saved = source.load();
      if (saved && registry.has(saved)) initial = saved;
    } catch (error) {
      console.warn("[vanilla-ui] could not read stored theme", error);
    }
  }
  assertProp(registry.has(initial), `unknown default theme "${initial}"; register it before initTheme()`);
  return setTheme(initial);
}

/**
 * Inline-script source that applies the stored selection before first paint (prevents a flash of the wrong theme).
 * Put `<script>${getThemeInitScript()}</script>` in <head>. It only sets attributes; the look comes from your CSS.
 */
export function getThemeInitScript({ defaultTheme = "system", storageKey: key = "vui-theme" } = {}) {
  const k = JSON.stringify(key);
  const d = JSON.stringify(defaultTheme);
  return `(function(){try{var e=document.documentElement,p=null,b=null;try{p=localStorage.getItem(${k});b=localStorage.getItem(${k}+":base")}catch(_){}p=p||${d};var s=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var t=p==="system"?s:p;var base=p==="system"?s:p==="light"||p==="dark"?p:(b==="dark"?"dark":"light");e.setAttribute("data-theme",t);e.setAttribute("data-theme-mode",p);e.setAttribute("data-theme-pref",p);e.setAttribute("data-theme-base",base)}catch(_){}})();`;
}

/**
 * Removed: themes are no longer defined in JavaScript. Write the theme in CSS and call `registerTheme(name)`.
 * Kept so old calls fail with instructions; a call with only `label` still works.
 * @deprecated
 * @param {string} name @param {{ label?: string, base?: string, colors?: object, vars?: object }} [definition]
 */
export function createTheme(name, { label, colors, vars } = {}) {
  assertProp(!colors && !vars, `createTheme("${name}", { colors/vars }) was removed: write [data-theme="${name}"] { --vui-...: ... } in CSS and call registerTheme("${name}")`);
  return registerTheme(name, label === undefined ? {} : { label });
}

/** Pick black/white text for a #rgb/#rrggbb background (WCAG relative luminance). Returns null for other formats. */
export function contrastingColor(color) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0b1120" : "#ffffff";
}

/** Test helper: forget registered themes, listeners and settings. */
export function __resetThemesForTests() {
  for (const [name, entry] of registry) if (!entry.builtin) registry.delete(name);
  listeners.clear();
  registryListeners.clear();
  if (mql && mqlHandler) mql.removeEventListener("change", mqlHandler);
  mql = mqlHandler = null;
  preference = "system";
  previewing = null;
  settings = { target: undefined, storageKey: undefined, persistence: undefined, storage: undefined };
}
