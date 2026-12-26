import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { extractApi } from "./site/extract.js";
import { parseChangelog } from "./site/changelog/parse.js";

/** The documentation site reads option names and types from the source through this module. */
const apiModule = () => ({
  name: "vui-api",
  resolveId: (id) => (id === "virtual:vui-api" ? "\0vui-api" : null),
  load: (id) => (id === "\0vui-api" ? `export default ${JSON.stringify(extractApi())};` : null),
  // `vite` (dev): a changed comment or signature in src/ shows in the options tables after the reload that Vite does anyway
  handleHotUpdate({ file, server }) {
    const api = server.moduleGraph.getModuleById("\0vui-api");
    if (api && /\/src\/.*\.js$/.test(file)) server.moduleGraph.invalidateModule(api);
  },
});

/** Package facts for the landing page, computed at build time: name, version and how many runtime dependencies there are. */
const pkgModule = () => ({
  name: "vui-pkg",
  resolveId: (id) => (id === "virtual:vui-pkg" ? "\0vui-pkg" : null),
  load: (id) => {
    if (id !== "\0vui-pkg") return null;
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    return `export default ${JSON.stringify({ name: pkg.name, version: pkg.version, repository: String(pkg.repository?.url ?? pkg.repository ?? "").replace(/^git\+|\.git$/g, ""), dependencies: Object.keys(pkg.dependencies ?? {}).length })};`;
  },
});

/** The theme files as text: the theme studio reads the kit's own values from them, so its defaults are the kit. */
const themeSourceModule = () => ({
  name: "vui-theme-source",
  resolveId: (id) => (id === "virtual:vui-theme-source" ? "\0vui-theme-source" : null),
  load: (id) => (id === "\0vui-theme-source" ? `export default ${JSON.stringify(Object.fromEntries(["light", "dark", "tokens"].map((name) => [name, readFileSync(`src/themes/${name}.css`, "utf8")])))};` : null),
  handleHotUpdate({ file, server }) {
    const themes = server.moduleGraph.getModuleById("\0vui-theme-source");
    if (themes && /\/src\/themes\/.*\.css$/.test(file)) server.moduleGraph.invalidateModule(themes);
  },
});

/** CHANGELOG.md as data for the changelog page. */
const changelogModule = () => ({
  name: "vui-changelog",
  resolveId: (id) => (id === "virtual:vui-changelog" ? "\0vui-changelog" : null),
  load(id) {
    if (id !== "\0vui-changelog") return null;
    this.addWatchFile?.(resolve("CHANGELOG.md"));
    return `export default ${JSON.stringify(parseChangelog(readFileSync("CHANGELOG.md", "utf8")))};`;
  },
});

/** The root entry plus every generated component entry (scripts/entries.mjs). */
const libraryEntries = () => ({
  index: "src/index.js",
  ...Object.fromEntries(readdirSync("src/entries").filter((f) => f.endsWith(".js")).map((f) => [`entries/${f.slice(0, -3)}`, `src/entries/${f}`])),
});

/**
 * CSS is written for current engines (light-dark(), color-mix(), nesting are used as is). An older target would make the
 * minifier rewrite light-dark() into helper variables that only its own output sets, which breaks theme files written by
 * hand, so theme CSS keeps working whoever writes it.
 */
const cssTarget = ["chrome123", "edge123", "firefox120", "safari17.5"];

/** The dev server serves the documentation site (site/index.html). */
const serveRoot = (command, mode) => (command !== "serve" || mode === "test" ? undefined : "site");

// `vite`                             -> documentation site and landing page (site/)
// `vite build`                       -> distributable library in dist/ (JS + one CSS file)
// `vite build --mode site`           -> site bundle in docs/assets (one classic script, so docs/index.html opens from disk and any subpath)
export default defineConfig(({ command, mode }) => ({
  plugins: [tailwindcss(), apiModule(), pkgModule(), themeSourceModule(), changelogModule()],
  base: "./",
  root: serveRoot(command, mode),
  server: { fs: { allow: [import.meta.dirname] } },
  build:
    mode === "site"
      ? { cssTarget, outDir: "docs/assets", emptyOutDir: true, lib: { entry: "site/app/main.js", name: "vuiSiteBundle", formats: ["iife"], fileName: () => "site.js", cssFileName: "site" } }
      : {
          // one file per source module, so a component entry pulls in only the modules it imports
          cssTarget,
          sourcemap: true,
          lib: { entry: libraryEntries(), formats: ["es"], cssFileName: "vanilla-ui" },
          rollupOptions: { output: { preserveModules: true, preserveModulesRoot: "src", entryFileNames: "[name].js" } },
        },
  test: { environment: "jsdom", pool: "vmThreads", include: ["tests/**/*.test.js"], setupFiles: ["tests/setup.js"] },
}));
