/**
 * Stages the JSR package in build/jsr/ from the npm build (run `npm run build` first):
 *   build/jsr/deno.json  name and version from package.json, one export per JavaScript entry of package.json
 *   build/jsr/dist/      the built ES modules and their declaration files
 *   README.md, LICENSE, CHANGELOG.md
 * JSR publishes JavaScript and TypeScript modules only, so the stylesheets stay on npm (and the CDNs that mirror it).
 * Every module gets a `// @ts-self-types` comment that points JSR, Deno and TypeScript at its declaration file beside it.
 *
 *   node scripts/jsr.mjs            stage
 *   cd build/jsr && npx jsr publish  publish (the release workflow does this)
 */
/* global process */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "build/jsr");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

if (!existsSync(join(ROOT, "dist/index.js")) || !existsSync(join(ROOT, "dist/types/index.d.ts"))) {
  console.error("dist/ is missing: run `npm run build` first.");
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, "dist"), join(OUT, "dist"), {
  recursive: true,
  // only modules and their types: no stylesheets, no source maps (their sources point outside the package)
  filter: (src) => !/[\\/]type-check([\\/]|$)/.test(src) && !/\.(css|map)$/.test(src),
});
for (const file of ["README.md", "LICENSE", "COMMERCIAL.md", "LICENSING.md", "CHANGELOG.md", "licenses"]) {
  if (existsSync(join(ROOT, file))) cpSync(join(ROOT, file), join(OUT, file), { recursive: true });
}

// Declarations sit next to their modules (dist/components/x.js beside x.d.ts), and every module names its own with
// `// @ts-self-types`: a declaration's `import "./y.js"` then resolves to y.js and from there to y.d.ts, as Deno and JSR expect.
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
const typesRoot = join(OUT, "dist/types");
for (const dts of walk(typesRoot).filter((f) => f.endsWith(".d.ts"))) {
  const target = join(OUT, "dist", relative(typesRoot, dts));
  mkdirSync(dirname(target), { recursive: true });
  renameSync(dts, target);
}
rmSync(typesRoot, { recursive: true, force: true });
// a declaration with no module beside it (src/types.js holds only types, so the build drops it): give it an empty one
for (const dts of walk(join(OUT, "dist")).filter((f) => f.endsWith(".d.ts"))) {
  const js = dts.replace(/\.d\.ts$/, ".js");
  if (!existsSync(js)) writeFileSync(js, "export {};\n");
}
let typed = 0;
for (const file of walk(join(OUT, "dist")).filter((f) => f.endsWith(".js"))) {
  const types = file.replace(/\.js$/, ".d.ts");
  if (!existsSync(types)) continue;
  const source = readFileSync(file, "utf8");
  if (!source.startsWith("// @ts-self-types")) writeFileSync(file, `// @ts-self-types="./${basename(types)}"\n${source}`);
  typed += 1;
}

const exports = {};
for (const [key, target] of Object.entries(pkg.exports)) {
  const js = typeof target === "string" ? target : target.import;
  if (!js || !js.endsWith(".js")) continue; // stylesheets and package.json
  if (!existsSync(join(OUT, js)) || !existsSync(join(OUT, js.replace(/\.js$/, ".d.ts")))) throw new Error(`missing ${js} or its declaration file`);
  exports[key] = js;
}

// deno.json rather than jsr.json: the only difference is compilerOptions, and a browser library's declarations need the DOM
// types, which Deno leaves out unless asked (JSR does not allow `/// <reference lib="dom" />` in a published file).
const jsr = {
  name: pkg.name,
  version: pkg.version,
  license: pkg.license,
  exports,
  compilerOptions: { lib: ["dom", "dom.iterable", "esnext"] },
  publish: {
    include: ["dist/**/*.js", "dist/**/*.d.ts", "README.md", "LICENSE", "COMMERCIAL.md", "LICENSING.md", "licenses/*.txt", "CHANGELOG.md"],
    // build/ and dist/ are in the repository's .gitignore, which publishing honours: take them back in
    exclude: ["!dist", "!."],
  },
};
writeFileSync(join(OUT, "deno.json"), `${JSON.stringify(jsr, null, 2)}\n`);
console.log(`build/jsr: ${pkg.name}@${pkg.version}, ${Object.keys(exports).length} exports, ${typed} typed modules`);
