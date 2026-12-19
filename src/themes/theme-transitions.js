/**
 * One engine for animated theme changes. It uses the View Transition API (old and new page snapshots) and animates them
 * with the Web Animations API; without that API an overlay in the old background colour fades away over the new theme.
 * The theme is always applied exactly once per call, whatever happens to the animation.
 */
import { assertProp, warnUnless } from "../core/events.js";
import { configure, peekConfig } from "../core/config.js";
import { cancelThemePreview, previewTheme, setTheme } from "./theme-manager.js";

export const THEME_TRANSITIONS = Object.freeze([
  Object.freeze({ id: "circle", label: "Circular reveal" }),
  Object.freeze({ id: "circle-push", label: "Circular push" }),
  Object.freeze({ id: "anime-cut", label: "Anime cut" }),
  Object.freeze({ id: "wipe", label: "Directional wipe" }),
  Object.freeze({ id: "fade", label: "Soft fade" }),
]);
export const WIPE_DIRECTIONS = Object.freeze(["right", "left", "down", "up", "diagonal"]);
const IDS = THEME_TRANSITIONS.map((t) => t.id);
/** Ids that are gone; a stored or configured one maps to its replacement instead of failing. */
const RETIRED = Object.freeze({ pixel: "circle" });
/** The transition id to use for `id`: itself when known, the replacement of a retired one, else undefined. */
export const resolveTransitionId = (id) => (IDS.includes(id) ? id : RETIRED[id]);

/** The animation settings in effect: `configure({ theme })` holds them. */
const settingsNow = () => {
  const t = peekConfig("theme");
  return { defaultTransition: t.transition, duration: t.duration, easing: t.easing, reducedMotion: t.reducedMotion, direction: t.direction };
};

/**
 * Application-wide defaults for theme animations; the same as `configure({ theme: { transition, duration, ... } })`.
 * @param {{ defaultTransition?: string, duration?: number, easing?: string, reducedMotion?: "fade"|"none",
 *   direction?: "right"|"left"|"down"|"up"|"diagonal" }} [options]
 */
export function configureThemeTransitions(options = {}) {
  if (options.defaultTransition !== undefined) assertProp(resolveTransitionId(options.defaultTransition) !== undefined, `unknown theme transition "${options.defaultTransition}"`);
  const { ...rest } = options;
  const defaultTransition = options.defaultTransition === undefined ? undefined : resolveTransitionId(options.defaultTransition);
  delete rest.defaultTransition;
  configure({ theme: { ...rest, ...(defaultTransition !== undefined && { transition: defaultTransition }) } });
  return settingsNow();
}

const reduced = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A point in the viewport from an event, an element or `{x, y}`; the centre when there is nothing usable. */
export function originPoint(origin) {
  const centre = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (!origin) return centre;
  if (typeof origin.clientX === "number" && (origin.clientX || origin.clientY)) return { x: origin.clientX, y: origin.clientY };
  const element = origin instanceof Element ? origin : origin.currentTarget instanceof Element ? origin.currentTarget : origin.target instanceof Element ? origin.target : null;
  if (element) {
    const box = element.getBoundingClientRect();
    if (box.width || box.height) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }
  return Number.isFinite(origin.x) && Number.isFinite(origin.y) ? { x: origin.x, y: origin.y } : centre;
}

/** Radius that reaches the farthest corner from a point. */
export const coveringRadius = ({ x, y }, width, height) => Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y)));

const polygon = (points) => `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(", ")})`;

/**
 * The animations for one transition: keyframes for the outgoing and incoming snapshot.
 * @returns {{ old?: Keyframe[], new: Keyframe[], linear?: boolean }}
 */
export function transitionKeyframes(id, { point, width, height, direction }) {
  const at = `${Math.round(point.x)}px ${Math.round(point.y)}px`;
  const radius = coveringRadius(point, width, height);
  const reveal = [{ clipPath: `circle(0px at ${at})` }, { clipPath: `circle(${radius}px at ${at})` }];
  if (id === "circle") return { new: reveal };
  if (id === "circle-push") {
    const dx = ((width / 2 - point.x) / width) * 48;
    const dy = ((height / 2 - point.y) / height) * 48;
    return {
      old: [{ transform: "none", filter: "brightness(1)" }, { transform: `translate(${dx}px, ${dy}px) scale(0.94)`, filter: "brightness(0.72)" }],
      new: [{ ...reveal[0], transform: "scale(1.06)", transformOrigin: at }, { ...reveal[1], transform: "scale(1)", transformOrigin: at }],
    };
  }
  if (id === "anime-cut") {
    return {
      old: [{ transform: "none", filter: "none" }, { offset: 0.35, transform: "translate(-1.2%, 0.4%)", filter: "brightness(1.12) contrast(1.08)" }, { transform: "translate(-3%, 1%) scale(1.02)", filter: "brightness(0.85)" }],
      // a thin slash flashes across, holds for a beat, then tears open
      new: [
        { offset: 0, clipPath: polygon([[72, -10], [72, -10], [28, 110], [28, 110]]) },
        { offset: 0.28, clipPath: polygon([[73, -10], [74.5, -10], [30.5, 110], [29, 110]]), easing: "cubic-bezier(0.7, 0, 0.2, 1)" },
        { offset: 0.42, clipPath: polygon([[72, -10], [77, -10], [33, 110], [28, 110]]), easing: "cubic-bezier(0.8, 0, 0.1, 1)" },
        { offset: 1, clipPath: polygon([[-60, -10], [210, -10], [160, 110], [-110, 110]]) },
      ],
      linear: true,
    };
  }
  if (id === "wipe") {
    if (direction === "diagonal") return { new: [{ clipPath: polygon([[0, 0], [0, 0], [0, 0]]) }, { clipPath: polygon([[0, 0], [200, 0], [0, 200]]) }] };
    const from = { right: "inset(0 100% 0 0)", left: "inset(0 0 0 100%)", down: "inset(0 0 100% 0)", up: "inset(100% 0 0 0)" }[direction] ?? "inset(0 100% 0 0)";
    return { new: [{ clipPath: from }, { clipPath: "inset(0 0 0 0)" }] };
  }
  return {
    old: [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(6px)" }],
    new: [{ opacity: 0, transform: "scale(1.015)", filter: "blur(4px)" }, { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }],
  };
}

let running = null;

/** Stop a running theme animation at once; the theme it was animating to stays applied. */
export function cancelThemeTransition() {
  running?.cancel();
  running = null;
}

/**
 * Run `update` (which changes how the page looks) behind an animation.
 * @param {() => void} update
 * @param {{ transition?: string, duration?: number, easing?: string, direction?: string,
 *   origin?: Event|Element|{x: number, y: number} }} [options]
 * @returns {Promise<void>} resolves when the animation has finished or was cancelled
 */
export function runThemeTransition(update, options = {}) {
  const config = settingsNow();
  const settings = { ...config, transition: config.defaultTransition, ...options };
  cancelThemeTransition();
  let applied = false;
  const apply = () => {
    if (applied) return;
    applied = true;
    update();
  };
  let { transition: id, duration } = settings;
  if (resolveTransitionId(id) !== undefined) id = resolveTransitionId(id);
  warnUnless(IDS.includes(id), `unknown theme transition "${id}", using "fade"`);
  if (!IDS.includes(id)) id = "fade";
  let { easing } = settings;
  if (reduced()) {
    if (config.reducedMotion === "none") duration = 0;
    else [id, duration, easing] = ["fade", Math.min(duration, 160), "linear"];
  }
  const root = document.documentElement;
  if (!(duration > 0) || typeof root.animate !== "function") {
    apply();
    return Promise.resolve();
  }
  return typeof (/** @type {any} */ (document).startViewTransition) === "function"
    ? snapshotTransition(apply, { ...settings, transition: id, duration, easing })
    : overlayTransition(apply, { duration, easing });
}

function snapshotTransition(apply, { transition: id, duration, easing, direction, origin }) {
  const root = document.documentElement;
  const point = originPoint(origin);
  root.setAttribute("data-vui-transition", id);
  const view = /** @type {any} */ (document).startViewTransition(apply);
  const animations = [];
  let done = false;
  const handle = {
    cancel() {
      done = true;
      for (const animation of animations) animation.cancel();
      view.skipTransition();
    },
  };
  running = handle;
  view.ready.then(() => {
    if (done) return;
    const frames = transitionKeyframes(id, { point, width: window.innerWidth, height: window.innerHeight, direction });
    if (reduced()) for (const side of ["old", "new"]) frames[side] = side === "old" ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }];
    for (const side of ["old", "new"]) {
      if (frames[side]) animations.push(root.animate(frames[side], { duration, easing: frames.linear ? "linear" : easing, fill: "both", pseudoElement: `::view-transition-${side}(root)` }));
    }
  }).catch(() => {}); // skipped: hidden tab, resize or a newer transition
  // if the browser never ran the callback, the theme still has to change
  view.updateCallbackDone.catch(() => apply());
  return view.finished.catch(() => {}).then(() => {
    apply();
    done = true;
    for (const animation of animations) animation.cancel(); // a filled animation would otherwise stay listed
    if (running === handle) {
      running = null;
      root.removeAttribute("data-vui-transition");
    }
  });
}

function overlayTransition(apply, { duration, easing }) {
  const layer = document.createElement("div");
  layer.className = "vui-theme-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.style.background = getComputedStyle(document.documentElement).getPropertyValue("--vui-background") || getComputedStyle(document.body).backgroundColor;
  document.body.append(layer);
  apply();
  const animation = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(duration, 400), easing });
  const handle = { cancel: () => { animation.cancel(); layer.remove(); } };
  running = handle;
  return animation.finished.catch(() => {}).then(() => {
    layer.remove();
    if (running === handle) running = null;
  });
}

/**
 * Change the theme with an animation. Choosing a theme that looks the same as the current one is applied without one.
 * With `preview: true` the theme is only previewed (see previewTheme); `transitionTheme(null, { preview: true })` animates
 * back from a preview.
 * @param {string|null} name "light" | "dark" | "system" | a registered theme; null ends a preview
 * @param {{ transition?: string, duration?: number, easing?: string, direction?: string, force?: boolean, preview?: boolean,
 *   origin?: Event|Element|{x: number, y: number} }} [options] `force` animates even without a visible change
 */
export function transitionTheme(name, options = {}) {
  const { preview = false, ...rest } = options;
  const change = name === null ? () => cancelThemePreview() : preview ? () => previewTheme(name) : () => setTheme(name);
  const root = document.documentElement;
  const before = root.getAttribute("data-theme");
  const target = name ?? root.getAttribute("data-theme-mode") ?? "system";
  const resolved = target === "system" ? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light") : target;
  if (!rest.force && before === resolved) {
    cancelThemeTransition();
    change();
    return Promise.resolve();
  }
  return runThemeTransition(change, rest);
}

/** Test helper: default settings and nothing running. */
export function __resetThemeTransitionsForTests() {
  cancelThemeTransition();
  document.documentElement.removeAttribute("data-vui-transition");
}
