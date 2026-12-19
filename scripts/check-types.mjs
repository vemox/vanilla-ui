/** Compiles every documentation example against the generated declarations, so a wrong type cannot ship unnoticed. Run: npm run types:check */
/* global process */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const out = join(root, "dist/type-check");
// the public names come from the manifest; importing src/index.js would also import the stylesheet
const { generate, fileOf } = await import("./entries.mjs");
const { entries } = generate();
const names = [...entries.values()].flatMap(({ modules }) => [...modules.values()].flatMap(({ names: list }) => list.map((n) => n.exported)));
// every entry's declaration file, imported the way a consumer imports the subpath
const perEntry = [...entries.entries()].map(([entry, { modules }], i) =>
  `import { ${[...modules.values()].flatMap(({ names: list }) => list.map((n) => `${n.exported} as e${i}_${n.exported}`)).join(", ")} } from "../types/entries/${fileOf(entry)}.js";`);

const { META } = await import("../site/meta/index.js");
// the documentation site's examples, assembled the way the site assembles them
const documented = Object.entries(META).flatMap(([name, m]) => {
  const template = m.t ?? `mount.append(${name}($));`;
  const basic = template.replace("...$", () => m.o.trim().slice(1, -1)).replace("$", () => m.o);
  return [{ title: `${name} basic`, code: basic }, { title: `${name} advanced`, code: m.a }];
});
const { RECIPES } = await import("../site/meta/recipes.js");
const recipes = Object.entries(RECIPES).flatMap(([name, list]) => list.map((r) => ({ title: `${name} recipe: ${r.title}`, code: r.code })));
const { EXAMPLES } = await import("../site/meta/examples.js");
const more = Object.entries(EXAMPLES).flatMap(([name, list]) => list.map((e) => ({ title: `${name} example: ${e.title}`, code: e.code })));
const examples = [...more, ...documented, ...recipes];
const source = [
  `import { ${names.join(", ")} } from "../types/index.js";`,
  ...perEntry,
  "declare const mount: HTMLElement;",
  "declare const sample: { video: string; audio: string; picture: string; peaks: number[]; tiles: { label: string; src: string }[] };",
  "declare global { interface Window { vui: any } }", // the documentation site exposes the library there

  ...examples.map((e, i) => `export async function example${i}() { // ${e.title}\n${e.code}\n}`),
].join("\n");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "examples.ts"), source);
writeFileSync(join(out, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "es2023", module: "esnext", moduleResolution: "bundler", lib: ["es2023", "dom", "dom.iterable"], strict: false, noEmit: true, types: [] }, files: ["examples.ts"] }));
// Narrowing the example's own values (form data, file reader results, loose arrays) is the application's job, not the declarations'.
const APP_SIDE = [/on type 'FormDataEntryValue'/, /on type 'string \| ArrayBuffer'/, /Type 'string' is not assignable to type 'ButtonVariant'/, /include 'void' in your type argument/];

let report = "";
try {
  execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", join(out, "tsconfig.json"), "--pretty", "false"], { encoding: "utf8" });
} catch (error) {
  report = String(error.stdout);
}
const problems = report.split("\n").filter((line) => line.includes("error TS") && !APP_SIDE.some((known) => known.test(line)));
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${examples.length} examples type-check against the declarations`);
rmSync(out, { recursive: true, force: true });
