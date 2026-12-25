/**
 * Splits the compiled stylesheet (dist/vanilla-ui.css) into:
 *   dist/styles/base.css      layer order, Tailwind's registered properties, scoped base styles, shared tokens, the light fallback
 *   dist/css/<entry>.css      the component rules an entry needs (from the classes its modules use)
 *   dist/themes/<name>.css    each theme stylesheet, and dist/themes/index.css with all of them
 *
 * A rule belongs to an entry when its selector names a `vui-` class block or a `[data-vui="name"]` that appears in the
 * JavaScript the entry imports. Rules keep their original order; a rule may appear in several entry files.
 * Run after `vite build` (npm run build does).
 */
/* global process, Buffer */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LAYER_ORDER = "@layer properties, theme, base, components, utilities;";
/* Keyframes are global names: they can sit in any layer. */

/** Parse CSS into nodes: { type: "statement", text } | { type: "block", prelude, body: string, children?: node[] }. */
export function parse(css) {
  const nodes = [];
  let i = 0;
  let start = 0;
  const skipString = (quote) => {
    i += 1;
    while (i < css.length && css[i] !== quote) i += css[i] === "\\" ? 2 : 1;
  };
  while (i < css.length) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      if (start === i) start = end + 2; // drop a comment between rules
      i = end + 2;
      continue;
    }
    if (c === '"' || c === "'") skipString(c);
    else if (c === ";") {
      const text = css.slice(start, i + 1).trim();
      if (text) nodes.push({ type: "statement", text });
      start = i + 1;
    } else if (c === "{") {
      const prelude = css.slice(start, i).trim();
      let depth = 1;
      const open = i;
      i += 1;
      while (i < css.length && depth) {
        const d = css[i];
        if (d === '"' || d === "'") skipString(d);
        else if (d === "/" && css[i + 1] === "*") i = css.indexOf("*/", i + 2) + 1;
        else if (d === "{") depth += 1;
        else if (d === "}") depth -= 1;
        i += 1;
      }
      const body = css.slice(open + 1, i - 1);
      const grouping = /^@(layer|media|supports|container|starting-style)\b/.test(prelude);
      nodes.push({ type: "block", prelude, body, children: grouping ? parse(body) : undefined });
      start = i;
      continue;
    }
    i += 1;
  }
  return nodes;
}

const print = (nodes) => nodes.map((n) => (n.type === "statement" ? n.text : `${n.prelude}{${n.children ? print(n.children) : n.body}}`)).join("");

/** Class blocks (`vui-btn` for .vui-btn, .vui-btn--icon, .vui-btn__icon) and data-vui names a selector refers to. */
export function selectorKeys(prelude) {
  const keys = new Set();
  for (const [, block] of prelude.matchAll(/\.(vui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)) keys.add(block);
  for (const [, name] of prelude.matchAll(/\[data-vui=["']?([a-z0-9-]+)["']?\]/g)) keys.add(`data-vui:${name}`);
  return keys;
}

/** Split at `chars` that are outside (), [] and strings. */
function splitTop(text, test) {
  const parts = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "(" || c === "[") depth += 1;
    else if (c === ")" || c === "]") depth -= 1;
    else if (!depth && test(c)) {
      parts.push(text.slice(last, i));
      last = i + 1;
    }
  }
  parts.push(text.slice(last));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** `:is(.a, .b) > .c` is two selectors, `.a > .c` and `.b > .c`: write out every combination (`:where` too, what `:not` or `:has` holds stays). */
export function alternatives(selector) {
  for (const { index, 0: open } of selector.matchAll(/:(?:is|where)\(/g)) {
    const before = selector.slice(0, index);
    if ((before.match(/\(/g) ?? []).length !== (before.match(/\)/g) ?? []).length) continue; // inside :not() or :has()
    let end = index + open.length;
    for (let depth = 1; depth; end += 1) depth += selector[end] === "(" ? 1 : selector[end] === ")" ? -1 : 0;
    return splitTop(selector.slice(index + open.length, end - 1), (c) => c === ",").flatMap((one) => alternatives(`${before}${one}${selector.slice(end)}`));
  }
  return [selector];
}

/**
 * Who owns a style rule. For each selector in the list: when it has ancestors that name components (`.vui-card .vui-btn`),
 * the entries that contain ALL those components own it (the container styles what is put inside it); otherwise the
 * entries whose components the subject names own it.
 * @returns {{ subject: Set<string>, context: Set<string> }[]}
 */
export function ownership(prelude) {
  return splitTop(prelude, (c) => c === ",").flatMap(alternatives).map((complex) => {
    const compounds = splitTop(complex, (c) => /[\s>+~]/.test(c));
    return { subject: selectorKeys(compounds.at(-1) ?? ""), context: selectorKeys(compounds.slice(0, -1).join(" ")) };
  });
}

const has = (keys, key) => keys.has(key) || [...keys].some((k) => k.startsWith("prefix:") && key.startsWith(k.slice(7)) && !key.slice(k.length - 7).includes("__"));
const owns = (prelude, keys) => ownership(prelude).some(({ subject, context }) => (context.size ? [...context].every((k) => has(keys, k)) : [...subject].some((k) => has(keys, k))));

/** Keep the rules of `nodes` for which `keep(prelude)` is true; grouping rules keep their wrapper when anything inside survives. */
function filter(nodes, keep) {
  const out = [];
  for (const node of nodes) {
    if (node.type === "statement") continue;
    if (node.children) {
      const children = filter(node.children, keep);
      if (children.length) out.push({ ...node, children });
    } else if (!node.prelude.startsWith("@keyframes") && keep(node.prelude)) out.push(node);
  }
  return out;
}

function keyframesUsed(nodes, all) {
  const text = print(nodes);
  return all.filter((k) => new RegExp(`(^|[\\s,:])${k.prelude.slice(11).trim()}([\\s,;}]|$)`).test(text));
}

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");

/** Source files an entry loads (static imports only; lazily loaded grammars have no CSS). */
export function moduleGraph(entryFile) {
  const seen = new Set();
  const queue = [entryFile];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const source = stripComments(readFileSync(file, "utf8"));
    for (const [, target] of source.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'](\.[^"']+\.js)["']/g)) queue.push(resolve(dirname(file), target));
  }
  return seen;
}

/** The class blocks and component names that the entry's JavaScript mentions. */
export function entryKeys(entryFile, dataVuiNames) {
  const keys = new Set();
  for (const file of moduleGraph(entryFile)) {
    const source = stripComments(readFileSync(file, "utf8"));
    for (const [, block] of source.matchAll(/(?<![\w-])(vui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)) keys.add(block);
    // class names built in code (`vui-tok-${type}`) name every block that starts with the prefix
    for (const [, prefix] of source.matchAll(/(?<![\w-])(vui-[a-z0-9-]*-)\$\{/g)) keys.add(`prefix:${prefix}`);
    for (const name of dataVuiNames) if (source.includes(`"${name}"`)) keys.add(`data-vui:${name}`);
  }
  return keys;
}

/** The sub-layer order statement of src/styles/index.css (one sub-layer per component stylesheet). */
const subLayerOrder = () => readFileSync(join(ROOT, "src/styles/index.css"), "utf8").match(/^@layer components\.[^;]+;/m)?.[0] ?? "";

export function split({ css, entriesDir, themesDir }) {
  const top = parse(css);
  const base = [];
  const components = [];
  const header = `${LAYER_ORDER}${subLayerOrder()}`;
  for (const node of top) {
    if (node.type === "block" && node.prelude.startsWith("@layer components")) components.push(node);
    else if (node.type === "block" && /^\[data-theme=["']?([a-z0-9-]+)["']?\]$/.test(node.prelude) && !/light/.test(node.prelude)) continue; // shipped as a theme file
    else if (node.type === "statement" && node.text.startsWith("@layer ")) continue; // replaced by LAYER_ORDER
    else base.push(node);
  }
  const keyframes = components.flatMap((layer) => layer.children.filter((n) => n.prelude?.startsWith("@keyframes")));
  // rules that name no component at all are shared base styles
  const shared = filter(components, (prelude) => selectorKeys(prelude).size === 0);
  const dataVuiNames = [...css.matchAll(/\[data-vui=["']?([a-z0-9-]+)["']?\]/g)].map((m) => m[1]);
  const out = new Map();
  const baseRules = shared;
  out.set("styles/base.css", `${header}${print(base)}${print(baseRules)}${keyframesUsed(baseRules, keyframes).length ? `@layer components{${print(keyframesUsed(baseRules, keyframes))}}` : ""}\n`);
  for (const file of readdirSync(entriesDir).filter((f) => f.endsWith(".js")).sort()) {
    const keys = entryKeys(join(entriesDir, file), new Set(dataVuiNames));
    const rules = filter(components, (prelude) => selectorKeys(prelude).size > 0 && owns(prelude, keys));
    const used = keyframesUsed(rules, keyframes);
    const body = `${print(rules)}${used.length ? `@layer components{${print(used)}}` : ""}`;
    out.set(`css/${file.slice(0, -3)}.css`, `/* ${file.slice(0, -3)}: needs styles/base.css */${header}${body}\n`);
  }
  const themes = readdirSync(themesDir).filter((f) => f.endsWith(".css") && !["tokens.css", "index.css"].includes(f)).sort((a, b) => (a === "light.css" ? -1 : b === "light.css" ? 1 : a === "dark.css" ? -1 : b === "dark.css" ? 1 : a.localeCompare(b)));
  for (const theme of themes) out.set(`themes/${theme}`, readFileSync(join(themesDir, theme), "utf8"));
  out.set("themes/index.css", `/* Every theme that ships with the kit. */\n${themes.map((t) => readFileSync(join(themesDir, t), "utf8")).join("\n")}`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = join(ROOT, "dist");
  const files = split({ css: readFileSync(join(dist, "vanilla-ui.css"), "utf8"), entriesDir: join(ROOT, "src/entries"), themesDir: join(ROOT, "src/themes") });
  for (const [path, content] of files) {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), content);
  }
  const size = (p) => Buffer.byteLength(files.get(p));
  console.log(`split CSS: ${files.size} files; base ${(size("styles/base.css") / 1024).toFixed(1)} kB; ${relative(ROOT, dist)}/css/*.css`);
}
