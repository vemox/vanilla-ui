/*
 * Colour maths for the theme studio: hex <-> OKLCH, mixing in Oklab, WCAG contrast. Pure functions, no DOM.
 * OKLCH keeps the lightness people see while hue and chroma change, so one brand colour can give an even light and dark palette.
 */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** "#abc", "#aabbcc", "#aabbccdd", "rgb(1 2 3 / 0.5)", "rgb(1, 2, 3)" -> [r, g, b] in 0..1, or null for anything else. */
export function parseRgb(text) {
  const value = String(text ?? "").trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(value)?.[1];
  if (hex) {
    if (hex.length === 3 || hex.length === 4) return [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16) / 255);
    if (hex.length === 6 || hex.length === 8) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return null;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/.exec(value);
  return rgb ? rgb.slice(1, 4).map((n) => clamp(Number(n) / 255, 0, 1)) : null;
}

export const toHex = (rgb) => `#${rgb.map((c) => Math.round(clamp(c, 0, 1) * 255).toString(16).padStart(2, "0")).join("")}`;

function rgbToLab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const inGamut = (linear) => linear.every((c) => c > -0.0005 && c < 1.0005);

/** A colour as [lightness 0..1, chroma, hue in degrees]. */
export function toOklch(color) {
  const rgb = Array.isArray(color) ? color : parseRgb(color);
  if (!rgb) return null;
  const [L, a, b] = rgbToLab(rgb);
  const C = Math.hypot(a, b);
  return [L, C, C < 0.0005 ? 0 : (Math.atan2(b, a) * 180 / Math.PI + 360) % 360];
}

/** OKLCH -> hex. A colour the screen cannot show loses chroma, not lightness or hue. */
export function fromOklch([L, C, H]) {
  const light = clamp(L, 0, 1);
  const rad = H * Math.PI / 180;
  const at = (c) => labToLinear([light, c * Math.cos(rad), c * Math.sin(rad)]);
  let chroma = Math.max(0, C);
  if (!inGamut(at(chroma))) {
    let low = 0;
    let high = chroma;
    for (let i = 0; i < 18; i += 1) { const mid = (low + high) / 2; if (inGamut(at(mid))) low = mid; else high = mid; }
    chroma = low;
  }
  return toHex(at(chroma).map((c) => toGamma(clamp(c, 0, 1))));
}

/** `color-mix(in oklab, a share, b)` for two opaque colours; `share` is the part of `a`, 0..1. */
export function mix(a, b, share) {
  const [x, y] = [rgbToLab(parseRgb(a)), rgbToLab(parseRgb(b))];
  return toHex(labToLinear(x.map((v, i) => v * share + y[i] * (1 - share))).map((c) => toGamma(clamp(c, 0, 1))));
}

const luminance = (rgb) => { const [r, g, b] = rgb.map(toLinear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** WCAG contrast ratio, 1..21; null when a colour cannot be read. */
export function contrast(a, b) {
  const [x, y] = [parseRgb(a), parseRgb(b)];
  if (!x || !y) return null;
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The nearest colour to `color` (same hue, changed lightness) that reaches `ratio` on every background.
 * `backgrounds` may be a function of the candidate, for tints that are mixed from it. Tries away from the background first.
 */
export function ensure(color, backgrounds, ratio) {
  const list = (candidate) => (typeof backgrounds === "function" ? backgrounds(candidate) : backgrounds);
  const good = (candidate) => list(candidate).every((bg) => contrast(candidate, bg) >= ratio);
  if (good(color)) return color;
  const [L, C, H] = toOklch(color);
  const away = luminance(parseRgb(list(color)[0])) > 0.18 ? -1 : 1;
  for (const direction of [away, -away]) {
    for (let step = 1; step <= 200; step += 1) {
      const next = L + direction * step * 0.005;
      if (next < 0 || next > 1) break;
      const candidate = fromOklch([next, C, H]);
      if (good(candidate)) return candidate;
    }
  }
  return color;
}

/** Text for a filled colour: white or a near-black in the same hue, whichever reads better (white when it is good enough). */
export function readableOn(fill, { preferWhite = false } = {}) {
  const [, C, H] = toOklch(fill);
  const dark = fromOklch([0.18, Math.min(C, 0.035), H]);
  const white = contrast("#ffffff", fill);
  if (preferWhite && white >= 4.5) return "#ffffff";
  return white >= contrast(dark, fill) ? "#ffffff" : dark;
}
