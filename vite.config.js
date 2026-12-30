import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { extractApi } from "./site/extract.js";
import { releasesByVersion } from "./site/changelog/releases.js";
import { entries } from "./changelog/sync.mjs";
import { libraryDefaults } from "./site/theme-defaults.js";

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

/** The values the library ships, read from src/themes: the theme studio exports only what differs from them. */
const defaultsModule = () => ({
  name: "vui-defaults",
  resolveId: (id) => (id === "virtual:vui-defaults" ? "\0vui-defaults" : null),
  load: (id) => (id === "\0vui-defaults" ? `export default ${JSON.stringify(libraryDefaults())};` : null),
  handleHotUpdate({ file, server }) {
    const defaults = server.moduleGraph.getModuleById("\0vui-defaults");
    if (defaults && /\/src\/themes\/.*\.css$/.test(file)) server.moduleGraph.invalidateModule(defaults);
  },
});

/** package.json calls every script side-effect free, which is true for the library only: the kit registers its icon element on import. */
const keepSiteModules = () => ({
  name: "vui-keep-site-modules",
  transform: (_, id) => (/\/site\/.*\.js$/.test(id) ? { moduleSideEffects: true } : null),
});

/** changelog/components and changelog/docs as data for the changelog page. */
const changelogModule = () => ({
  name: "vui-changelog",
  resolveId: (id) => (id === "virtual:vui-changelog" ? "\0vui-changelog" : null),
  load(id) {
    if (id !== "\0vui-changelog") return null;
    for (const area of ["components", "docs"]) for (const { file } of entries(area)) this.addWatchFile?.(resolve(file));
    return `export default ${JSON.stringify(releasesByVersion(entries))};`;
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
  plugins: [tailwindcss(), keepSiteModules(), apiModule(), pkgModule(), defaultsModule(), changelogModule()],
  base: "./",
  root: serveRoot(command, mode),
  server: { fs: { allow: [import.meta.dirname] } },
  build:
    mode === "site"
      ? {
          cssTarget, outDir: "docs/assets", emptyOutDir: true, cssCodeSplit: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 2500,
          rollupOptions: { input: "site/app/main.js", checks: { emptyImportMeta: false }, output: { format: "iife", codeSplitting: false, entryFileNames: "site.js", assetFileNames: ({ names }) => (names[0]?.endsWith(".css") ? "site.css" : "[name][extname]") } },
        }
      : {
          // one file per source module, so a component entry pulls in only the modules it imports
          cssTarget,
          sourcemap: true,
          lib: { entry: libraryEntries(), formats: ["es"], cssFileName: "vanilla-ui" },
          rollupOptions: { output: { preserveModules: true, preserveModulesRoot: "src", entryFileNames: "[name].js" } },
        },
  test: { environment: "jsdom", pool: "vmThreads", include: ["tests/**/*.test.js"], setupFiles: ["tests/setup.js"] },
}));
