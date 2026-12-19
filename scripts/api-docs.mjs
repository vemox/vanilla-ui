/** Writes docs/API.md from the JSDoc comment and signature of every export in src/index.js. Run: npm run docs */
/* global process */
import { generate } from "./entries.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");

/** The types live in the .d.ts files, so shorten the tags that feed them and put one option on each line. */
function tidy(lines) {
  return lines
    .join("\n")
    .replace(/import\("[^"]*types\.js"\)\./g, "")
    .replace(/ - (?=\[options)/g, "\n- ")
    .split("\n")
    .filter((line) => !/^- \[(options|props)\]$/.test(line))
    .map((line) => line.replace(/^@param \{(.*)\} (\[?\w+\]?)$/, "$2: $1"))
    .join("\n")
    .trim();
}

function entry(file, name) {
  const source = readFileSync(file, "utf8");
  const match = new RegExp(`^export (?:async )?(?:function|const|class) ${name}\\b[^\\n]*`, "m").exec(source);
  if (!match) throw new Error(`no declaration for ${name} in ${file}`);
  const before = source.slice(0, match.index).trimEnd();
  const comment = before.endsWith("*/") ? before.slice(before.lastIndexOf("/**") + 3, -2) : "";
  const text = tidy(comment.split("\n").map((line) => line.replace(/^\s*\*( |$)/, "").trimEnd()));
  const signature = match[0].replace(/^export /, "").replace(/\s*(\{|=>)\s*$/, "").replace(/\s=>\s.*$/, "");
  return `### ${name}\n\n\`\`\`js\n${signature}\n\`\`\`\n${text ? `\n\`\`\`text\n${text}\n\`\`\`\n` : ""}`;
}

export function buildApiDocs() {
  const manifest = readFileSync(join(root, "scripts/public-api.mjs"), "utf8");
  const modules = manifest.slice(manifest.indexOf("export const MODULES"), manifest.indexOf("export const HELPERS"));
  const entryOf = new Map();
  for (const [entry, { modules: list }] of generate().entries) for (const { names } of list.values()) for (const n of names) entryOf.set(n.exported, entry);
  const from = (name) => `\nImport: \`import { ${name} } from "@vemox/vanilla-ui/${entryOf.get(name)}"\` (or from \`"@vemox/vanilla-ui"\`).\n`;
  const sections = [];
  for (const [, title, block] of modules.matchAll(/^ {2}\/\/ (.+)\n((?: {2}".+\n)+)/gm)) {
    const entries = [];
    for (const [, path, list] of block.matchAll(/^ {2}"([^"]+)":\s*(\[[^\]]*\]),?$/gm)) {
      for (const raw of JSON.parse(list)) {
        if (raw.startsWith("* as ")) {
          const namespace = raw.slice(5);
          entries.push(`### ${namespace}\n\nNamespace of pure functions: see \`src/${path}\`.\n${from(namespace)}`);
          continue;
        }
        const [local, exported = local] = raw.trim().split(/\s+as\s+/);
        if (/^[A-Z_]+$/.test(local)) continue; // plain constants
        entries.push(`${entry(join(root, "src", path), local).replace(`### ${local}`, `### ${exported}`)}${from(exported)}`);
      }
    }
    if (entries.length) sections.push(`## ${title}\n\n${entries.join("\n")}`);
  }
  return `# API reference\n\nGenerated from the source by \`npm run docs\`. Do not edit by hand.\n\n${sections.join("\n")}`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) writeFileSync(join(root, "docs/API.md"), buildApiDocs());
