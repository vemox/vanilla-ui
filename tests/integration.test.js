/**
 * Integration audit: catches the mistakes that only show up when pieces are wired together -
 * a stylesheet nobody imports, a custom property nobody defines, an icon name that does not
 * exist, a module nothing reaches, or a component drawing its own icons.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hasIcon } from "../src/core/icons.js";

const ROOT = resolve(import.meta.dirname, "..");
const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const noComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const sources = walk("src").filter((f) => f.endsWith(".js"));
const styles = [...walk("src/styles"), ...walk("src/themes")].filter((f) => f.endsWith(".css"));

/** Follow relative imports from the given files. */
function reach(entries, pattern) {
  const seen = new Set();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, target] of noComments(read(file)).matchAll(pattern)) queue.push(relative(ROOT, resolve(ROOT, dirname(file), target)));
  }
  return seen;
}

describe("integration audit", () => {
  it("imports every stylesheet from the entry point", () => {
    const seen = reach(["src/styles/index.css", "src/themes/index.css"], /@import\s+["'](\.[^"']+)["']/g);
    expect(styles.filter((f) => !seen.has(f))).toEqual([]);
  });

  it("reaches every module from the package entry points", () => {
    const entries = Object.values(JSON.parse(read("package.json")).exports)
      .map((target) => (typeof target === "string" ? target : target.import ?? target.default))
      .filter((target) => target?.startsWith("./src/") && target.endsWith(".js") && !target.includes("*"))
      .map((target) => target.slice(2));
    const seen = reach(["src/index.js", ...entries], /(?:from\s+|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g);
    // types.js holds JSDoc typedefs only; nothing imports it at run time
    expect(sources.filter((f) => !seen.has(f) && f !== "src/types.js")).toEqual([]);
  });

  it("defines every --vui-* custom property that is read without a fallback", () => {
    const css = styles.map((f) => noComments(read(f))).join("\n");
    const js = sources.map((f) => read(f)).join("\n");
    const defined = new Set([...css.matchAll(/(--vui-[\w-]+)\s*:/g), ...js.matchAll(/["'`](--vui-[\w-]+)["'`]/g), ...js.matchAll(/(--vui-[\w-]+)\s*:/g)].map((m) => m[1]));
    const missing = new Set([...css.matchAll(/var\(\s*(--vui-[\w-]+)\s*\)/g)].map((m) => m[1]).filter((name) => !defined.has(name)));
    expect([...missing]).toEqual([]);
  });

  it("gives every size-queried box a width of its own", () => {
    // `container-type: inline-size` makes the intrinsic width zero, so in a flex row the component collapses
    const collapsing = styles.flatMap((f) => [...noComments(read(f)).matchAll(/([^{}\n]+)\{([^{}]*container(?:-type)?:[^;]*inline-size[^{}]*)\}/g)]
      .filter(([, , body]) => !/(^|;|\s)width:|ui:w-full/.test(body)).map(([, selector]) => `${f}: ${selector.trim()}`));
    expect(collapsing).toEqual([]);
  });

  it("only names icons that exist", () => {
    const files = [...sources, ...walk("site")].filter((f) => f.endsWith(".js") && !f.endsWith("samples.js"));
    const unknown = [];
    for (const file of files) {
      for (const [, name] of noComments(read(file)).matchAll(/(?:AppIcon\(\{\s*name|\bicon|\bleading|\btrailing|\biconButton\(|\btoolButton\():?\s*"([a-z][a-z0-9-]*)"/g)) {
        if (!hasIcon(name)) unknown.push(`${file}: ${name}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("draws icons only through AppIcon", () => {
    // these build SVG that is data, not iconography
    const drawings = /(core\/icons?\.js|core\/icon-paths\.js|core\/element\.js|core\/svg-sanitize\.js|charts?\/|waveform\.js|progress|ring|gauge|sparkline|meter|rating|signature|qr|spinner)/i;
    const offenders = sources.filter((f) => !drawings.test(f) && /createElementNS\([^)]*svg|<svg[\s>]/i.test(noComments(read(f))));
    expect(offenders).toEqual([]);
  });

  it("has no circular imports", () => {
    const edges = new Map(sources.map((file) => [file, [...noComments(read(file)).matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'](\.[^"']+)["']/g)].map((m) => relative(ROOT, resolve(ROOT, dirname(file), m[1])))]));
    const cycles = [];
    const state = new Map();
    const visit = (file, path) => {
      if (state.get(file) === "done") return;
      if (state.get(file) === "open") {
        cycles.push([...path.slice(path.indexOf(file)), file].join(" -> "));
        return;
      }
      state.set(file, "open");
      for (const next of edges.get(file) ?? []) visit(next, [...path, file]);
      state.set(file, "done");
    };
    for (const file of sources) visit(file, []);
    expect(cycles).toEqual([]);
  });

  it("keeps theme appearance out of JavaScript: no colour token is ever defined or set from code", () => {
    const token = "--vui-(?:primary|secondary|accent|neutral|background|foreground|surface|text|border|success|warning|danger|error|info|rating|focus-ring|ring|overlay|shadow|selection|highlight|sheen|state-mix|code-|ansi-)[\\w-]*";
    const declaration = new RegExp(`["'\`][^"'\`]*${token}\\s*:|setProperty\\(\\s*["'\`]${token}`);
    const offenders = sources.filter((file) => declaration.test(noComments(read(file))));
    expect(offenders).toEqual([]);
  });

  it("ships the files that documentation links to", () => {
    const broken = [];
    for (const file of ["README.md", "CHANGELOG.md", "docs/API.md", "docs/MESSAGES.md"]) {
      if (!existsSync(join(ROOT, file))) continue;
      for (const [, link] of read(file).matchAll(/\]\((?!https?:|mailto:|#)([^)\s#]+)/g)) if (!existsSync(resolve(ROOT, dirname(file), link))) broken.push(`${file}: ${link}`);
    }
    expect(broken).toEqual([]);
  });
});
