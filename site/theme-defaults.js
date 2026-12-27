import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

export function readTokens(css, skip = () => false) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  const values = {};
  for (const [, selector, body] of plain.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (skip(selector.trim())) continue;
    for (const [, name, value] of body.matchAll(/(--vui-[\w-]+)\s*:\s*([^;]+);/g)) values[name] = value.trim().replace(/\s+/g, " ");
  }
  return values;
}

export function libraryDefaults() {
  const read = (name) => readFileSync(resolve(root, `src/themes/${name}.css`), "utf8");
  return {
    light: readTokens(read("light")),
    dark: readTokens(read("dark")),
    shared: readTokens(read("tokens"), (selector) => selector.includes("data-vui-motion")),
  };
}
