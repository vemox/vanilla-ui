/**
 * The one icon system of the library. `AppIcon` renders every icon: built-in paths, icons the application registers,
 * and SVG files fetched from the application's own address. Components ask for an icon by name and nothing else.
 */
import { configure, peekConfig, resetConfig } from "./config.js";
import { cx, svg } from "./element.js";
import { assertProp, warnUnless } from "./events.js";
import { Disposer, defineComponent } from "./lifecycle.js";
import { CATEGORIES, PATHS } from "./icon-paths.js";
import { sanitizeSvg } from "./svg-sanitize.js";

const NAME = /^(?:[a-z0-9][a-z0-9_-]*:)?[a-z0-9][a-z0-9_-]*$/i;
const PLACEHOLDER = "{icon_name}";

/** @type {Map<string, Node & { cloneNode(deep?: boolean): any }>} */
const registered = new Map();
const aliases = new Map();
/** @type {Map<string, { promise: Promise<any>, node?: SVGElement, error?: unknown, abort?: AbortController }>} */
const cache = new Map();

/** Icon settings live in the global configuration (`configure({ icons })`), so they can also be scoped. */
const cfg = () => peekConfig("icons");
const SIZES = { sm: "var(--vui-icon-size-sm)", md: "var(--vui-icon-size-md)", lg: "var(--vui-icon-size-lg)" };
let serial = 0;

/**
 * Set where remote icons come from and how they are loaded. Settings merge with earlier calls. The same as
 * `configure({ icons: options })`, with the URLs checked first. `window.fetch_icons_url` is used when no `baseUrl` is configured.
 * @param {{ baseUrl?: string, overrides?: Record<string, string>, namespaces?: Record<string, string>, aliases?: Record<string, string>,
 *   fallback?: string, size?: "sm"|"md"|"lg"|number|string, cache?: boolean, fetch?: typeof fetch, fetchOptions?: RequestInit, currentColor?: boolean }} [options]
 *   `baseUrl` and namespace values are templates containing `{icon_name}`; `cache: false` fetches every time.
 */
export function configureIcons(options = {}) {
  for (const template of [options.baseUrl, ...Object.values(options.namespaces ?? {})]) {
    if (template != null) assertProp(isTemplate(template), `icon URL templates must be http(s) or relative and contain ${PLACEHOLDER}: ${template}`);
  }
  for (const url of Object.values(options.overrides ?? {})) assertProp(isSafeUrl(url), `icon URL must be http(s) or relative: ${url}`);
  for (const [alias, target] of Object.entries(options.aliases ?? {})) assertProp(NAME.test(alias) && NAME.test(target), `invalid icon alias "${alias}" → "${target}"`);
  configure({ icons: options });
  clearIconCache();
}

const isSafeUrl = (url) => typeof url === "string" && !!url.trim() && !/^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(url.trim()) && !/[\s\\]/.test(url.trim());
const isTemplate = (url) => isSafeUrl(url) && url.includes(PLACEHOLDER);

function urlFor(name) {
  const config = cfg();
  if (Object.hasOwn(config.overrides, name)) {
    const url = config.overrides[name];
    warnUnless(isSafeUrl(url), `ignoring the icon URL "${url}": it must be http(s) or relative`);
    return isSafeUrl(url) ? url : null;
  }
  const colon = name.indexOf(":");
  const template = colon > 0 ? config.namespaces[name.slice(0, colon)] : (config.baseUrl ?? (typeof window !== "undefined" ? /** @type {any} */ (window).fetch_icons_url : undefined));
  if (!template) return null;
  if (!isTemplate(template)) {
    warnUnless(false, `ignoring the icon URL "${template}": it must be http(s) or relative and contain ${PLACEHOLDER}`);
    return null;
  }
  return template.split(PLACEHOLDER).join(encodeURIComponent(name.slice(colon + 1)));
}

/**
 * Add local icons. A value is SVG markup (sanitized), an `<svg>` element, or path data for the 24×24 stroke grid.
 * @param {Record<string, string | SVGElement>} icons
 * @param {{ namespace?: string }} [options]
 */
export function registerIcons(icons, { namespace } = {}) {
  for (const [key, value] of Object.entries(icons)) {
    const name = namespace ? `${namespace}:${key}` : key;
    assertProp(NAME.test(name), `invalid icon name "${name}"`);
    if (typeof value === "string" && !value.trim().startsWith("<")) registered.set(name, drawing(name, value));
    else registered.set(name, sanitizeSvg(typeof value === "string" ? value : new XMLSerializer().serializeToString(value), { currentColor: cfg().currentColor }));
  }
}

/** Give an icon a second name. @param {string} alias @param {string} name */
export function registerIconAlias(alias, name) {
  assertProp(NAME.test(alias) && NAME.test(name), `invalid icon alias "${alias}" → "${name}"`);
  aliases.set(alias, name);
}

const resolveName = (name) => {
  const seen = new Set();
  const configured = cfg().aliases;
  while ((aliases.has(name) || Object.hasOwn(configured, name)) && !seen.has(name)) {
    seen.add(name);
    name = aliases.get(name) ?? configured[name];
  }
  return name;
};
const isLocal = (name) => registered.has(name) || Object.hasOwn(PATHS, name);

/** True when the name is available without the network. @param {string} name */
export const hasIcon = (name) => isLocal(resolveName(name));

/** Built-in and registered icons with their category. Remote icons are unknown until requested, so they are not listed. */
export function listIcons() {
  const categoryOf = new Map(Object.entries(CATEGORIES).flatMap(([category, names]) => names.map((name) => [name, category])));
  return [...new Set([...Object.keys(PATHS), ...registered.keys()])].sort().map((name) => ({ name, category: registered.has(name) ? "Registered" : categoryOf.get(name) }));
}

/** Forget fetched icons (and cancel requests that are still running). Registered icons stay. */
export function clearIconCache() {
  for (const entry of cache.values()) entry.abort?.abort();
  cache.clear();
}

/** One request per URL, however many icons ask for it. Failures are remembered until the cache is cleared. */
function load(name) {
  const url = urlFor(name);
  if (!url) return null;
  const config = cfg();
  let entry = config.cache ? cache.get(url) : undefined;
  if (entry) return entry;
  const abort = new AbortController();
  entry = { abort, promise: null };
  const request = config.fetch ?? globalThis.fetch;
  entry.promise = Promise.resolve()
    .then(() => request(url, { credentials: "same-origin", ...config.fetchOptions, signal: abort.signal }))
    .then(async (response) => {
      if (!response.ok) throw new Error(`Icon "${name}": HTTP ${response.status}`);
      entry.node = sanitizeSvg(await response.text(), { currentColor: config.currentColor });
      return entry.node;
    })
    .catch((error) => {
      entry.error = error;
      throw error;
    });
  entry.promise.catch(() => {});
  if (config.cache) cache.set(url, entry);
  return entry;
}

/**
 * Fetch icons ahead of time. Resolves when every request has finished; `failed` lists the names that did not load.
 * @param {string[]} names
 */
export async function preloadIcons(names) {
  const failed = [];
  await Promise.all(names.map(async (raw) => {
    const name = resolveName(raw);
    if (isLocal(name)) return;
    const entry = NAME.test(name) ? load(name) : null;
    await (entry?.promise ?? Promise.reject(new Error("no source"))).catch(() => failed.push(raw));
  }));
  return { failed };
}

const BASE = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round" };
const PRESENTATION = ["viewBox", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "opacity", "preserveAspectRatio", "color", "transform"];

/** A built-in style template from path data. */
function drawing(name, d) {
  return svg("svg", { ...BASE, "stroke-width": name === "more" || name === "apps" ? 2.75 : 1.75 }, svg("path", { d }));
}

/** Put a template's look and shapes into `target`, giving ids a per-instance suffix so two copies never collide. */
function paint(target, template) {
  for (const attribute of PRESENTATION) target.removeAttribute(attribute);
  // SVG defaults to black fill; follow the text colour unless the file says otherwise
  target.setAttribute("fill", "currentColor");
  for (const attribute of PRESENTATION) {
    const value = template.getAttribute(attribute);
    if (value != null) target.setAttribute(attribute, value);
  }
  target.replaceChildren(...[...template.childNodes].map((node) => node.cloneNode(true)));
  const ids = target.querySelectorAll("[id]");
  if (!ids.length) return;
  const suffix = `-vui${++serial}`;
  const renamed = new Set([...ids].map((node) => node.getAttribute("id")));
  for (const node of target.querySelectorAll("*")) {
    for (const { name, value } of [...node.attributes]) {
      if (name === "id") node.setAttribute("id", value + suffix);
      else if (value.includes("url(")) node.setAttribute(name, value.replace(/url\(['"]?#([\w.-]+)['"]?\)/g, (all, id) => (renamed.has(id) ? `url(#${id}${suffix})` : all)));
    }
  }
}

/**
 * An icon that inherits the text colour and scales with the font size. Returns the `<svg>` itself (no wrapper).
 * Without a `label` it is decorative and hidden from assistive technology.
 * @param {{ name: string, size?: "sm"|"md"|"lg"|number|string, label?: string, className?: string, color?: string, rotate?: number,
 *   strokeWidth?: number, inline?: boolean, spin?: boolean, fallback?: string, onLoad?: () => void, onError?: (error: unknown) => void }} options
 * @returns {SVGSVGElement & { setName: (name: string) => void, destroy: () => void, readonly destroyed: boolean }}
 */
export function AppIcon(options) {
  const { name, size, label, className, color, rotate, strokeWidth, inline = true, spin = false, fallback, onLoad, onError } = options ?? {};
  const icon = /** @type {any} */ (svg("svg", { ...BASE, class: cx("vui-icon", !inline && "vui-icon--block", spin && "vui-icon--spin", className), focusable: "false" }));
  if (label) {
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", label);
  } else icon.setAttribute("aria-hidden", "true");
  const wanted = size ?? cfg().size;
  if (wanted != null) {
    icon.style.width = icon.style.height = typeof wanted === "number" ? `${wanted}px` : SIZES[wanted] ?? wanted;
    if (wanted in SIZES) icon.setAttribute("data-size", wanted);
  }
  if (color) icon.style.color = color;
  if (rotate) icon.style.rotate = `${rotate}deg`;
  let current;
  let destroyed = false;

  const draw = (template) => {
    paint(icon, template);
    if (strokeWidth != null) icon.setAttribute("stroke-width", String(strokeWidth));
  };
  const local = (key) => registered.get(key) ?? (Object.hasOwn(PATHS, key) ? drawing(key, PATHS[key]) : null);
  const placeholder = () => local(resolveName(fallback ?? cfg().fallback)) ?? drawing("missing", PATHS.missing);
  const failed = (error) => {
    draw(placeholder());
    icon.setAttribute("data-state", "error");
    onError?.(error);
  };

  icon.setName = (next) => {
    current = resolveName(String(next ?? ""));
    icon.setAttribute("data-icon", String(next));
    icon.removeAttribute("data-state");
    const template = local(current);
    if (template) return draw(template);
    const entry = NAME.test(current) ? load(current) : null;
    if (!entry) {
      warnUnless(false, `unknown icon "${next}": register it or configure where icons are fetched from`);
      return failed(new Error(`Unknown icon "${next}"`));
    }
    if (entry.node) return draw(entry.node);
    if (entry.error) return failed(entry.error);
    draw(placeholder());
    icon.replaceChildren();
    icon.setAttribute("data-state", "loading");
    const wanted = current;
    entry.promise.then(
      (node) => {
        if (destroyed || wanted !== current) return;
        draw(node);
        icon.removeAttribute("data-state");
        onLoad?.();
      },
      (error) => {
        if (destroyed || wanted !== current) return;
        failed(error);
      },
    );
  };
  const setName = icon.setName;
  delete icon.setName;
  const disposer = new Disposer();
  disposer.add(() => {
    destroyed = true;
  });
  setName(name);
  return defineComponent(icon, "icon", disposer, { setName });
}

/**
 * For component options typed `string | Node`: a Node is used as is, an icon name becomes an AppIcon, any other
 * string (an emoji, initials, a symbol) stays text. Names count as icons when they are known, or look like one
 * ("folder-open", "brand:logo").
 * @param {string|Node|null|undefined} value
 */
export function iconFrom(value) {
  if (typeof value !== "string") return value ?? null;
  return hasIcon(value) || (NAME.test(value) && /[a-z][-:][a-z]/.test(value)) ? AppIcon({ name: value }) : value;
}

/**
 * Compatibility wrapper around {@link AppIcon} for built-in decorative icons.
 * @param {string} name
 * @param {string} [className]
 * @returns {SVGElement}
 */
export function glyph(name, className) {
  return AppIcon({ name, className });
}

/** Test helper: back to a clean registry, cache and configuration. */
export function __resetIconsForTests() {
  clearIconCache();
  registered.clear();
  aliases.clear();
  resetConfig("icons");
}
