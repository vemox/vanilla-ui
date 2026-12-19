/** Writes docs/MESSAGES.md: every key `setMessages()` accepts, read from the source. Run: npm run docs */
/* global process */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");

/** The source of the first argument of a call whose "(" is just before `from`. */
function firstArgument(source, from) {
  let depth = 0;
  let quote = "";
  for (let i = from; i < source.length; i++) {
    const c = source[i];
    if (quote) { if (c === "\\") i++; else if (c === quote) quote = ""; }
    else if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) { if (depth === 0) return source.slice(from, i); depth--; }
    else if (c === "," && depth === 0) return source.slice(from, i);
  }
  return source.slice(from);
}

const literals = (code) => [...code.replace(/[=!]==?\s*"[^"]*"/g, "").matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);

export function collectMessages() {
  const keys = new Set();
  const add = (list) => list.forEach((k) => k && keys.add(k));
  for (const entry of readdirSync(join(root, "src"), { recursive: true })) {
    if (!String(entry).endsWith(".js") || String(entry).endsWith("i18n.js")) continue;
    const source = readFileSync(join(root, "src", String(entry)), "utf8").replace(/^\s*(\*|\/\/|\/\*\*).*$/gm, "");
    for (const match of source.matchAll(/(?<![\w.])msg\(/g)) add(literals(firstArgument(source, match.index + match[0].length)));
    // keys that reach msg() through a variable
    for (const [, key] of source.matchAll(/\bsay\(li, "([^"]+)"\)/g)) add([key]);
    for (const [, key] of source.matchAll(/\{ command: "[^"]+",[^\n]*?label: "([^"]+)"/g)) add([key]);
    for (const [, block] of source.matchAll(/const DATE_NOUN = \{([^}]*)\}/g)) add([...block.matchAll(/: "([^"]+)"/g)].map((m) => m[1]));
  }
  return [...keys].sort((a, b) => a.localeCompare(b, "en"));
}

export function buildMessageDocs() {
  const keys = collectMessages();
  return `# Built-in text\n\nThe ${keys.length} strings the components write themselves. Pass any of them to \`setMessages()\`; \`{name}\` parts are filled in by the component.\nA value may be a function of those parts, for plurals. Text you pass in as an option is yours and needs no entry.\n\n\`\`\`js\n${keys.map((k) => `${JSON.stringify(k)}: ${JSON.stringify(k)},`).join("\n")}\n\`\`\`\n`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  writeFileSync(join(root, "docs/MESSAGES.md"), buildMessageDocs());
}
