/**
 * Verifies the packed package the way an application uses it. Run after `npm run build` (npm run test:package does both).
 *   1. `npm pack`, install the tarball into an empty project
 *   2. every "exports" path resolves to a file; every JavaScript subpath imports in Node
 *   3. TypeScript resolves the types of every JavaScript subpath through the package's export map
 *   4. three application builds with Vite, analysed for what they contain:
 *        A: import { Input } from "@vemox/vanilla-ui/input" (+ its CSS)
 *        B: Input and Button from their subpaths (+ their CSS)
 *        C: Input, Button and Modal from the root (+ styles.css)
 * Writes dist/bundle-report.json and exits non-zero on any failure.
 */
/* global process */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

const work = mkdtempSync(join(tmpdir(), "vui-package-"));
const app = join(work, "app");
mkdirSync(app);
execFileSync("npm", ["pack", "--pack-destination", work, "--silent"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
const tarball = join(work, `${pkg.name.replace(/^@/, "").replace("/", "-")}-${pkg.version}.tgz`); // npm pack names @scope/name scope-name-x.y.z.tgz
writeFileSync(join(app, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
execFileSync("npm", ["install", "--no-audit", "--no-fund", "--silent", tarball], { cwd: app, stdio: ["ignore", "ignore", "inherit"] });
const installed = join(app, "node_modules", pkg.name);

// 2. every export path resolves (through the export map, as Node resolves it) and every JavaScript subpath imports without a DOM
const subpaths = Object.keys(pkg.exports).filter((k) => k !== "./package.json");
const jsPaths = subpaths.filter((k) => !k.endsWith(".css"));
const specifierOf = (key) => (key === "." ? pkg.name : `${pkg.name}/${key.slice(2)}`);
for (const key of subpaths.filter((k) => k.endsWith(".css"))) {
  try {
    check(readFileSync(join(installed, pkg.exports[key])).length > 0, `${specifierOf(key)} is empty`);
  } catch {
    failures.push(`${specifierOf(key)} points to a missing file (${pkg.exports[key]})`);
  }
}
writeFileSync(join(app, "resolve.mjs"), `const failed = [];\nfor (const s of ${JSON.stringify(jsPaths.map(specifierOf))}) {\n  try { await import(s); } catch (e) { failed.push(s + ": " + e.message.split("\\n")[0]); }\n}\nconsole.log(JSON.stringify(failed));\n`);
const failedImports = JSON.parse(execFileSync("node", ["resolve.mjs"], { cwd: app, encoding: "utf8" }).trim());
for (const message of failedImports) failures.push(`import fails in Node: ${message}`);

// 3. types through the export map
const typeFile = jsPaths.map((key, i) => `import * as m${i} from "${specifierOf(key)}";\nvoid m${i};`).join("\n");
writeFileSync(join(app, "types.ts"), `${typeFile}\nimport { Input, Button } from "${pkg.name}/input";\n`.replace(`import { Input, Button } from "${pkg.name}/input";\n`, `import { Input } from "${pkg.name}/input";\nimport { Button } from "${pkg.name}/button";\nconst field: HTMLElement = Input({ label: "Name" });\nconst press: HTMLElement = Button({ label: "Go", size: "sm" });\nvoid field; void press;\n`));
writeFileSync(join(app, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "es2022", module: "esnext", moduleResolution: "bundler", strict: true, noEmit: true, lib: ["es2022", "dom"], skipLibCheck: false, types: [] }, files: ["types.ts"] }));
try {
  execFileSync(join(ROOT, "node_modules/.bin/tsc"), ["-p", app], { cwd: app, stdio: "pipe" });
} catch (error) {
  failures.push(`TypeScript cannot use the package:\n${error.stdout}`);
}

// 4. application builds
const { build } = await import(pathToFileURL(join(ROOT, "node_modules/vite/dist/node/index.js")).href);
const CASES = {
  "A: Input (subpath)": `import { Input } from "${pkg.name}/input";\nimport "${pkg.name}/styles/base.css";\nimport "${pkg.name}/input/styles.css";\ndocument.body.append(Input({ label: "Name" }));`,
  "B: Input + Button (subpaths)": `import { Input } from "${pkg.name}/input";\nimport { Button } from "${pkg.name}/button";\nimport "${pkg.name}/styles/base.css";\nimport "${pkg.name}/input/styles.css";\nimport "${pkg.name}/button/styles.css";\ndocument.body.append(Input({ label: "Name" }), Button({ label: "Save" }));`,
  "C: Input, Button, Modal (root)": `import { Input, Button, Modal } from "${pkg.name}";\nimport "${pkg.name}/styles.css";\ndocument.body.append(Input({ label: "Name" }), Button({ label: "Save" }), Modal({ title: "Hello" }));`,
  "D: Button (subpath)": `import { Button } from "${pkg.name}/button";\nimport "${pkg.name}/styles/base.css";\nimport "${pkg.name}/button/styles.css";\ndocument.body.append(Button({ label: "Save" }));`,
};
// components that A and B must not contain: their class names in the JavaScript, or a style rule that styles only them
const UNRELATED = { DataTable: ["vui-datatable"], CodeEditor: ["vui-code-editor", "vui-ce"], RichTextEditor: ["vui-rte", "vui-editor", "vui-rich"], VideoPlayer: ["vui-video"], AudioPlayer: ["vui-audio"],
  Terminal: ["vui-term"], Sidebar: ["vui-sidebar"], Scheduler: ["vui-scheduler"], Modal: ["vui-dialog"] };
const { ownership, parse } = await import("./split-css.mjs");
const exclusiveRules = (css, blocks) => {
  let count = 0;
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.children) walk(node.children);
      else if (node.type === "block" && !node.prelude.startsWith("@")) {
        const owners = ownership(node.prelude);
        if (owners.length && owners.every(({ subject, context }) => subject.size && [...subject, ...context].every((k) => blocks.includes(k)))) count += 1;
      }
    }
  };
  walk(parse(css));
  return count;
};
const report = {};
for (const [name, code] of Object.entries(CASES)) {
  const dir = join(app, `case-${name[0]}`);
  mkdirSync(dir);
  writeFileSync(join(dir, "main.js"), code);
  writeFileSync(join(dir, "index.html"), `<!doctype html><html><head><meta charset="utf-8"><title>${name}</title></head><body><script type="module" src="./main.js"></script></body></html>`);
  const result = await build({ root: dir, logLevel: "silent", configFile: false, build: { write: false, minify: true, cssMinify: true, modulePreload: false } });
  const output = (Array.isArray(result) ? result[0] : result).output;
  const js = output.filter((o) => o.type === "chunk").map((o) => o.code).join("\n");
  const css = output.filter((o) => o.fileName.endsWith(".css")).map((o) => String(o.source)).join("\n");
  const lazy = output.filter((o) => o.type === "chunk" && !o.isEntry).map((o) => o.fileName);
  const present = Object.entries(UNRELATED).filter(([, blocks]) => blocks.some((b) => js.includes(`"${b}`) || js.includes(`'${b}`) || js.includes(`\`${b}`)) || exclusiveRules(css, blocks) > 0).map(([component]) => component);
  report[name] = { js: js.length, jsGzip: gzipSync(js).length, css: css.length, cssGzip: gzipSync(css).length, lazyChunks: lazy.length, contains: present };
  if (!name.startsWith("C")) check(!present.length, `${name} contains unrelated components: ${present.join(", ")}`);
  check(name.startsWith("D") || /vui-input/.test(css), `${name} has no Input styles`);
  check((js.match(/\[vanilla-ui\] cleanup failed/g) ?? []).length === 1, `${name}: the shared lifecycle code is not included exactly once`);
}
check(report["A: Input (subpath)"].js < report["C: Input, Button, Modal (root)"].js, "a single subpath import is not smaller than the root build");
check(report["A: Input (subpath)"].css * 5 < report["C: Input, Button, Modal (root)"].css, "Input's CSS is not much smaller than the complete stylesheet");

const button = report["D: Button (subpath)"];
const measured = { button: button.jsGzip + button.cssGzip, stylesheet: report["C: Input, Button, Modal (root)"].cssGzip };
const sizesFile = join(ROOT, "site/meta/sizes.json");
if (process.argv.includes("--write-sizes")) writeFileSync(sizesFile, `${JSON.stringify(measured, null, 2)}\n`);
const stated = JSON.parse(readFileSync(sizesFile, "utf8"));
for (const [name, bytes] of Object.entries(measured)) check(Math.abs(stated[name] - bytes) < bytes * 0.03, `site/meta/sizes.json says ${stated[name]} bytes for ${name}, measured ${bytes}: run npm run test:package -- --write-sizes`);

writeFileSync(join(ROOT, "dist/bundle-report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.table(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, { "JS kB": (v.js / 1024).toFixed(1), "JS gzip": (v.jsGzip / 1024).toFixed(1), "CSS kB": (v.css / 1024).toFixed(1), "CSS gzip": (v.cssGzip / 1024).toFixed(1), unrelated: v.contains.join(", ") || "none" }])));
console.log(`${subpaths.length} export paths resolve, ${jsPaths.length} JavaScript subpaths import in Node and type-check.`);
rmSync(work, { recursive: true, force: true });
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
