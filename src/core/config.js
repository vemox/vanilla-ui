/**
 * Global configuration: behaviour that an application sets once instead of passing to every component.
 *
 * Precedence for a component option, highest first:
 *   1. the option passed to the component
 *   2. `components.<component-name>` (e.g. `components["data-table"]`)
 *   3. global defaults: `components.defaults`, `locale.locale`, `overlays.*` (only options the component accepts)
 *   4. the component's own default
 *
 * Theme APPEARANCE is never configured here: colours and other tokens live in CSS theme files. The `theme` section only
 * holds behaviour (default theme, persistence, transition). This module has no imports and no side effects on import.
 */

const APPEARANCE = /^(colou?rs?|tokens?|vars?|variables|palette|primary|secondary|accent|neutral|background|foreground|surface[\w-]*|text[\w-]*|border[\w-]*|shadows?[\w-]*|success|warning|danger|error|info|ring|focus[\w-]*|radius[\w-]*|font[\w-]*|css|styles?)$/i;
const UNSAFE_CSS = /[;{}<>\\]|\/\*|url\s*\(/i;
const EASINGS = { standard: "cubic-bezier(0.2, 0, 0, 1)", emphasized: "cubic-bezier(0.22, 1, 0.36, 1)", "in-out": "cubic-bezier(0.65, 0, 0.35, 1)", linear: "linear" };
const Z_LAYERS = ["dropdown", "menu", "popover", "overlay", "drawer", "modal", "toast", "notification", "tooltip"];
const TRANSITIONS = ["circle", "circle-push", "anime-cut", "wipe", "fade"];
/** Retired transition ids and what they became: an old stored or configured value keeps working. */
const RETIRED_TRANSITIONS = { pixel: "circle" };
/** Sections that only make sense for the whole document (they change the root element or the stored theme). */
const DOCUMENT_ONLY = ["motion", "theme"];

/** @returns {VuiConfig} */
const defaults = () => ({
  icons: { baseUrl: undefined, overrides: {}, namespaces: {}, aliases: {}, size: undefined, fallback: "missing", cache: true, fetch: undefined, fetchOptions: {}, currentColor: true },
  motion: { enabled: true, duration: 200, easing: "standard", reducedMotion: "system" },
  components: { defaults: {} },
  overlays: { placement: undefined, offset: undefined, closeOnEscape: undefined, closeOnBackdrop: undefined, zIndex: {} },
  locale: { locale: undefined, messages: {} },
  theme: { defaultTheme: "system", persistence: "localStorage", storageKey: "vui-theme", transition: "circle", duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", reducedMotion: "fade", direction: "right" },
});

/**
 * @typedef {object} VuiConfig
 * @property {{ baseUrl?: string, overrides: Record<string,string>, namespaces: Record<string,string>, aliases: Record<string,string>, size?: string|number,
 *   fallback: string, cache: boolean, fetch?: typeof fetch, fetchOptions: RequestInit, currentColor: boolean }} icons
 * @property {{ enabled: boolean, duration: number, easing: string, reducedMotion: "system"|"always" }} motion
 * @property {{ defaults: Record<string, unknown> } & Record<string, Record<string, unknown>>} components
 * @property {{ placement?: string, offset?: number, closeOnEscape?: boolean, closeOnBackdrop?: boolean, zIndex: Record<string, number> }} overlays
 * @property {{ locale?: string, messages: Record<string, string | ((vars: Record<string, unknown>) => string)> }} locale
 * @property {{ defaultTheme: string, persistence: "localStorage"|"none"|{ load(): string|null|undefined, save(name: string): void },
 *   storageKey: string, transition: string, duration: number, easing: string, reducedMotion: "fade"|"none",
 *   direction: "right"|"left"|"down"|"up"|"diagonal" }} theme
 */

const isPlain = (value) => value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
const fail = (message) => {
  throw new TypeError(`[vanilla-ui] configure: ${message}`);
};
/** "DataTable", "dataTable" and "data-table" all name the same component. */
export const componentKey = (name) => String(name).replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();

function merge(base, patch) {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) out[key] = isPlain(value) && isPlain(base[key]) ? merge(base[key], value) : value;
  return out;
}

function copy(value) {
  if (!isPlain(value)) return value;
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)])));
}

const known = defaults();
function validate(patch, { scoped = false } = {}) {
  if (!isPlain(patch)) fail("expects an object");
  for (const [section, value] of Object.entries(patch)) {
    if (!(section in known)) fail(`unknown section "${section}" (known: ${Object.keys(known).join(", ")})`);
    if (scoped && DOCUMENT_ONLY.includes(section)) fail(`"${section}" applies to the whole document and cannot be set in a scope`);
    if (!isPlain(value)) fail(`"${section}" must be an object`);
    if (section === "components") {
      for (const [name, options] of Object.entries(value)) if (!isPlain(options)) fail(`components.${name} must be an object of options`);
      continue;
    }
    for (const key of Object.keys(value)) {
      if (section === "theme" && APPEARANCE.test(key)) fail(`theme.${key}: theme colours and tokens belong in a CSS theme file ([data-theme="name"] { --vui-...: ... }), not in JavaScript`);
      if (!(key in known[section])) fail(`unknown option "${section}.${key}"`);
    }
  }
  const { motion, theme, overlays, icons } = patch;
  if (motion) {
    if (motion.enabled !== undefined && typeof motion.enabled !== "boolean") fail("motion.enabled must be true or false");
    if (motion.duration !== undefined && !(Number.isFinite(motion.duration) && motion.duration >= 0)) fail("motion.duration must be a number of milliseconds >= 0");
    if (motion.easing !== undefined && (typeof motion.easing !== "string" || UNSAFE_CSS.test(motion.easing))) fail("motion.easing must be a preset name or a CSS timing function");
    if (motion.reducedMotion !== undefined && !["system", "always"].includes(motion.reducedMotion)) fail('motion.reducedMotion must be "system" or "always"');
  }
  if (theme) {
    if (theme.persistence !== undefined && !["localStorage", "none"].includes(theme.persistence) && !(theme.persistence && typeof theme.persistence.load === "function" && typeof theme.persistence.save === "function")) {
      fail('theme.persistence must be "localStorage", "none" or an adapter { load(), save(name) }');
    }
    if (theme.transition !== undefined && !TRANSITIONS.includes(theme.transition) && !RETIRED_TRANSITIONS[theme.transition]) fail(`theme.transition must be one of ${TRANSITIONS.join(", ")}`);
    if (theme.duration !== undefined && !(Number.isFinite(theme.duration) && theme.duration >= 0)) fail("theme.duration must be a number of milliseconds >= 0");
    if (theme.defaultTheme !== undefined && !/^[a-z][a-z0-9-]*$/.test(theme.defaultTheme)) fail("theme.defaultTheme must be a theme name");
  }
  if (overlays?.zIndex) {
    if (!isPlain(overlays.zIndex)) fail("overlays.zIndex must be an object");
    for (const [layer, z] of Object.entries(overlays.zIndex)) {
      if (!Z_LAYERS.includes(layer)) fail(`overlays.zIndex.${layer} is not a layer (${Z_LAYERS.join(", ")})`);
      if (!Number.isInteger(z)) fail(`overlays.zIndex.${layer} must be an integer`);
    }
  }
  if (icons?.cache !== undefined && typeof icons.cache !== "boolean") fail("icons.cache must be true or false");
}

/* ---------------------------------------------------------------- global store ---------------------------------------------------------------- */

let globalConfig = defaults();
const listeners = new Set();
/** @type {ConfigScope[]} scopes entered with scope.run(), innermost last */
const stack = [];

function notify(patch, scope) {
  for (const fn of [...listeners]) {
    try {
      fn({ sections: Object.keys(patch), scope: scope ?? null });
    } catch (error) {
      console.error("[vanilla-ui] config listener failed", error);
    }
  }
}

/** The document-level parts of the configuration are reflected on the root element for the CSS to use. */
function applyToDocument() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const { motion, overlays } = globalConfig;
  if (!motion.enabled || motion.reducedMotion === "always") root.setAttribute("data-vui-motion", "off");
  else root.removeAttribute("data-vui-motion");
  if (motion.duration === 200) root.style.removeProperty("--vui-motion-scale");
  else root.style.setProperty("--vui-motion-scale", String(motion.duration / 200));
  const easing = EASINGS[motion.easing] ?? motion.easing;
  if (motion.easing === "standard") root.style.removeProperty("--vui-ease");
  else root.style.setProperty("--vui-ease", easing);
  for (const layer of Z_LAYERS) {
    if (overlays.zIndex[layer] === undefined) root.style.removeProperty(`--vui-z-${layer}`);
    else root.style.setProperty(`--vui-z-${layer}`, String(overlays.zIndex[layer]));
  }
}

/**
 * Change the global configuration. Settings merge with earlier calls; objects merge key by key.
 * @param {Partial<{ [K in keyof VuiConfig]: Partial<VuiConfig[K]> }>} patch
 * @returns {Readonly<VuiConfig>} the configuration now in effect
 */
export function configure(patch) {
  validate(patch);
  if (patch?.theme && RETIRED_TRANSITIONS[patch.theme.transition]) patch = { ...patch, theme: { ...patch.theme, transition: RETIRED_TRANSITIONS[patch.theme.transition] } };
  globalConfig = merge(globalConfig, patch);
  if (patch.motion || patch.overlays) applyToDocument();
  notify(patch);
  return getConfig();
}

/**
 * The configuration in effect: inside `scope.run()` the scope's, otherwise the global one. Returns a frozen copy.
 * @template {keyof VuiConfig} K
 * @param {K} [section]
 * @returns {any}
 */
export function getConfig(section) {
  const current = stack.length ? stack[stack.length - 1].resolve() : globalConfig;
  return copy(section ? current[section] : current);
}

/**
 * The live (unfrozen) section in effect, for the library's own hot paths. Do not modify the result.
 * @param {keyof VuiConfig} section
 */
export function peekConfig(section) {
  return (stack.length ? stack[stack.length - 1].resolve() : globalConfig)[section];
}

/**
 * Back to the defaults (also removes what configure() set on the root element).
 * @param {keyof VuiConfig} [section] reset only this section
 */
export function resetConfig(section) {
  if (section !== undefined && !(section in known)) fail(`unknown section "${section}"`);
  globalConfig = section ? { ...globalConfig, [section]: defaults()[section] } : defaults();
  applyToDocument();
  notify(section ? { [section]: {} } : known);
}

/**
 * Be told when the configuration changes. Returns a function that stops listening.
 * @param {(change: { sections: string[], scope: ConfigScope|null }) => void} fn
 */
export function onConfigChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---------------------------------------------------------------- scopes ---------------------------------------------------------------- */

/**
 * @typedef {object} ConfigScope
 * @property {(patch: object) => ConfigScope} configure change this scope only
 * @property {(section?: string) => any} getConfig the scope's effective configuration (parent settings plus its own)
 * @property {() => void} reset forget this scope's own settings
 * @property {<T>(fn: () => T) => T} run components created while `fn` runs use this scope
 * @property {(patch?: object) => ConfigScope} createScope a child scope
 * @property {() => any} resolve
 */

/**
 * A configuration for one part of an application. It inherits the global configuration (live) and overrides parts of it.
 * Components read their defaults when they are created, so create them inside `scope.run(() => ...)`.
 * `motion` and `theme` belong to the whole document and cannot be scoped.
 * @param {object} [patch]
 * @param {ConfigScope} [parent]
 * @returns {ConfigScope}
 */
export function createConfigScope(patch = {}, parent) {
  validate(patch, { scoped: true });
  let own = merge({}, patch);
  /** @type {ConfigScope} */
  const scope = {
    configure(next) {
      validate(next, { scoped: true });
      own = merge(own, next);
      notify(next, scope);
      return scope;
    },
    resolve: () => merge(parent ? parent.resolve() : globalConfig, own),
    getConfig: (section) => copy(section ? scope.resolve()[section] : scope.resolve()),
    reset() {
      own = {};
    },
    run(fn) {
      stack.push(scope);
      try {
        return fn();
      } finally {
        stack.splice(stack.lastIndexOf(scope), 1);
      }
    },
    createScope: (child = {}) => createConfigScope(child, scope),
  };
  return scope;
}

/* ---------------------------------------------------------------- components ---------------------------------------------------------------- */

const warned = new Set();
const SHARED_FROM = { locale: (c) => c.locale.locale, placement: (c) => c.overlays.placement, offset: (c) => c.overlays.offset, closeOnEscape: (c) => c.overlays.closeOnEscape, closeOnBackdrop: (c) => c.overlays.closeOnBackdrop };

/**
 * The options a component receives: global defaults it accepts, then its component section, then the instance options.
 * Instance options that are `undefined` do not hide a configured default.
 * @param {string} name component name (any case)
 * @param {Record<string, unknown>} [options]
 * @param {readonly string[]} [accepted] option names the component documents; global defaults apply only to these
 */
export function resolveOptions(name, options, accepted = []) {
  const current = stack.length ? stack[stack.length - 1].resolve() : globalConfig;
  const key = componentKey(name);
  const own = current.components[key] ?? {};
  const shared = {};
  for (const option of accepted) {
    const value = option in SHARED_FROM ? SHARED_FROM[option](current) : current.components.defaults[option];
    if (value !== undefined) shared[option] = value;
  }
  for (const option of Object.keys(own)) {
    const message = `components.${key}.${option} is not an option of ${name}`;
    if (accepted.length && !accepted.includes(option) && !warned.has(message)) {
      warned.add(message);
      console.warn(`[vanilla-ui] ${message}`);
    }
  }
  const given = {};
  if (isPlain(options)) for (const [k, v] of Object.entries(options)) if (v !== undefined) given[k] = v;
  return { ...shared, ...own, ...given };
}

/**
 * Wrap a component so it receives configured defaults. The public entry points use this; the wrapped function keeps its
 * name and static members. Calls whose first argument is not an options object (a string, a node) are passed through.
 * @template {(...args: any[]) => any} F
 * @param {string} name @param {F} component @param {readonly string[]} [accepted]
 * @returns {F}
 */
export function withConfig(name, component, accepted = []) {
  const wrapped = function (options, ...rest) {
    const usable = options === undefined || isPlain(options);
    return component(usable ? resolveOptions(name, options, accepted) : options, ...rest);
  };
  Object.defineProperty(wrapped, "name", { value: component.name });
  Object.assign(wrapped, component);
  Object.defineProperty(wrapped, "component", { value: componentKey(name) });
  return /** @type {F} */ (/** @type {unknown} */ (wrapped));
}

/** Test helper. */
export function __resetConfigForTests() {
  globalConfig = defaults();
  stack.length = 0;
  listeners.clear();
  warned.clear();
  applyToDocument();
}
