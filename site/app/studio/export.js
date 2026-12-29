import { build, SCHEMES, slugOf, valueOf } from "../../docs-kit/studio/model.js";
import { difference } from "../../docs-kit/studio/codec.js";
import { TOKENS } from "../../docs-kit/studio/tokens.js";
import LIBRARY from "virtual:vui-defaults";

const lines = (values, pad = "  ") => Object.entries(values).map(([name, value]) => `${pad}${name}: ${value};`).join("\n");
const rule = (selector, values, pad = "") => (Object.keys(values).length ? `${pad}${selector} {\n${lines(values, `${pad}  `)}\n${pad}}` : "");

export function toCss(state, { complete = false, named = false } = {}) {
  const built = build(state);
  const changed = difference(built, LIBRARY);
  const all = complete || named;
  const shared = all ? Object.fromEntries(TOKENS.filter((token) => !token.scheme && token.name !== "--vui-motion-scale").map((token) => [token.name, valueOf(built, token.name)])) : changed.shared;
  const coloured = (id) => ({
    "color-scheme": id, ...(all ? { "--vui-state-mix": LIBRARY[id]["--vui-state-mix"] } : {}),
    ...Object.fromEntries(TOKENS.filter((token) => token.scheme && (token.name in changed[id] || (all && !token.short.startsWith("code-")))).map((token) => [token.name, valueOf(built, token.name, id)])),
  });
  const where = state.selector;
  const each = (prefix) => where.split(",").map((one) => (one.trim() === ":root" ? prefix.trim() : `${prefix}${one.trim()}`)).join(", ");
  const calm = (selector) => Object.keys(built.motion).length && `@media (prefers-reduced-motion: no-preference) {\n${rule(selector, built.motion, "  ")}\n}`;
  const parts = [`/* ${state.name}, a theme for @vemox/vanilla-ui. Load it after the library styles. */`];
  if (named) {
    const slug = slugOf(state.name);
    const both = `[data-theme="${slug}"], [data-theme="${slug}-dark"]`;
    parts.push(rule(both, shared), calm(both), rule(`[data-theme="${slug}"]`, coloured("light")), rule(`[data-theme="${slug}-dark"]`, coloured("dark")));
  } else if (state.mode === "light" || state.mode === "dark") {
    parts.push(rule(where, { ...shared, ...coloured(state.mode) }), calm(where));
  } else if (state.mode === "system") {
    parts.push(rule(where, { ...shared, ...coloured("light") }), calm(where), `@media (prefers-color-scheme: dark) {\n${rule(where, coloured("dark"), "  ")}\n}`);
  } else {
    parts.push(rule(where, shared), calm(where), rule(where === ":root" ? ':root, [data-theme="light"]' : each('[data-theme="light"] '), coloured("light")), rule(each('[data-theme="dark"] '), coloured("dark")));
  }
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

export function toSetup(state, { named = false } = {}) {
  const slug = slugOf(state.name);
  const label = state.name.replace(/["\\]/g, "");
  const head = `import "@vemox/vanilla-ui/styles.css";\nimport "./${slug}.css";`;
  return named
    ? `${head}\nimport { registerTheme, setTheme } from "@vemox/vanilla-ui/theme";\n\nregisterTheme("${slug}", { label: "${label}", category: "Brand" });\nregisterTheme("${slug}-dark", { label: "${label} dark", category: "Brand" });\nsetTheme("${slug}");\n`
    : `${head}\nimport { initTheme } from "@vemox/vanilla-ui/theme";\n\ninitTheme({ defaultTheme: "${state.mode === "light" || state.mode === "dark" ? state.mode : "system"}" });\n`;
}

export function toTailwind() {
  const colours = ["primary", "primary-foreground", "secondary", "secondary-foreground", "accent", "accent-foreground", "background", "foreground", "surface", "surface-muted", "surface-elevated", "text-muted", "border", "border-strong", "success", "warning", "danger", "info"];
  return `@theme inline {\n${colours.map((name) => `  --color-${name}: var(--vui-${name});`).join("\n")}\n${["sm", "md", "lg", "xl"].map((name) => `  --radius-${name}: var(--vui-radius-${name});`).join("\n")}\n  --font-sans: var(--vui-font-sans);\n  --font-mono: var(--vui-font-mono);\n}\n`;
}

const TYPES = { color: "color", length: "dimension", number: "number", font: "fontFamily", easing: "cubicBezier", shadow: "shadow", image: "gradient", percent: "number" };
export function toJson(state) {
  const built = build(state);
  const tokens = (scheme) => Object.fromEntries(TOKENS.filter((token) => token.scheme === Boolean(scheme)).map((token) => [token.short, { $type: TYPES[token.type], $value: valueOf(built, token.name, scheme), $description: token.text }]));
  return `${JSON.stringify({ $description: `${state.name}, for Vanilla UI`, shared: tokens(), ...Object.fromEntries(SCHEMES.map((scheme) => [scheme, tokens(scheme)])) }, null, 2)}\n`;
}
