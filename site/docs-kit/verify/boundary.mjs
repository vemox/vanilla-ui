import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const CODE = /\.(?:[cm]?[jt]sx?|css|scss|html?|hbs|json|map|svg|ya?ml|toml|webmanifest|xml)$/i;
const TEXT = /\.(?:md|mdx|txt)$/i;
const LOCKS = ["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "deno.lock"];
const FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "bundledDependencies", "bundleDependencies", "overrides", "resolutions", "imports", "exports", "workspaces", "scripts", "files", "pnpm"];
const SKIPPED = new Set(["node_modules", ".git"]);

const short = (root, path) => relative(root, path).split(sep).join("/");
function* files(root, folder, skip) {
  for (const name of readdirSync(folder).sort()) {
    const path = join(folder, name);
    if (SKIPPED.has(name) || skip.includes(short(root, path))) continue;
    if (statSync(path).isDirectory()) yield* files(root, path, skip);
    else yield path;
  }
}
const around = (text, at) => text.slice(Math.max(0, at - 50), at + 60).replace(/\s+/g, " ");

export function inspect(text, { name, fingerprints }, prose = false) {
  const found = [];
  const loads = new RegExp(`(?:(?:\\bfrom\\s*|\\bimport\\s*\\(?\\s*|\\brequire\\s*\\(\\s*)["'\`]|(?:@import\\s+(?:url\\()?\\s*|\\bsrc\\s*=\\s*|<link\\b[^>]*)["']?|!\\[[^\\]]*\\]\\()[^"'\`\\s>)]*(?:${name.source})`, "g");
  for (const match of text.matchAll(loads)) found.push(`loads the other library: ${around(text, match.index)}`);
  if (prose) return found;
  const links = new RegExp(`(\\bhref"?\\s*[:=]\\s*)(["'\`])(?:https?://[\\w.-]+/|\\.{0,2}/)[^"'\`\\s]*?(?:${name.source})(?![^"'\`\\s]*\\.(?:css|[cm]?[jt]s|json|png|jpe?g|webp|avif|gif|svg|woff2?)["'\`?#])[^"'\`\\s]*\\2`, "g");
  const rest = text.replace(/<link\b[^>]*>/g, (tag) => tag.replace(/\bhref/g, "file")).replace(links, "$1$2$2");
  for (const match of rest.matchAll(new RegExp(name.source, "g"))) found.push(`names the other library outside a link: ${around(rest, match.index)}`);
  for (const { label, pattern } of fingerprints) {
    const match = pattern.exec(text);
    if (match) found.push(`${label}: ${around(text, match.index)}`);
  }
  return found;
}

export function sourceProblems(root, other, skip = []) {
  const out = [];
  for (const path of files(root, root, skip)) {
    const file = short(root, path);
    const base = file.split("/").at(-1);
    if (LOCKS.includes(base) || base === "package.json") continue;
    if (other.name.test(file)) out.push(`${file}: the file is named after the other library`);
    if (!CODE.test(file) && !TEXT.test(file)) continue;
    for (const problem of inspect(readFileSync(path, "utf8"), other, TEXT.test(file))) out.push(`${file}: ${problem}`);
  }
  return out;
}

export function packageProblems(root, other) {
  const out = [];
  const walk = [join(root, "package.json"), join(root, "site/package.json"), join(root, "jsr.json"), join(root, "deno.json")].filter(existsSync);
  for (const path of walk) {
    const data = JSON.parse(readFileSync(path, "utf8"));
    for (const field of FIELDS) if (field in data && other.name.test(JSON.stringify(data[field]))) out.push(`${short(root, path)}: "${field}" names the other library`);
  }
  return out;
}

export function lockProblems(root, other) {
  return LOCKS.flatMap((name) => ["", "site/"].map((folder) => folder + name)).filter((name) => existsSync(join(root, name)))
    .filter((name) => other.name.test(readFileSync(join(root, name), "latin1"))).map((name) => `${name}: holds the other library`);
}

export function builtProblems(root, folders, other) {
  const out = [];
  const scripts = folders.map((folder) => join(root, folder)).filter((path) => existsSync(path) && statSync(path).isDirectory()).flatMap((path) => [...files(path, path, [])]).filter((path) => /\.m?js$/.test(path));
  if (!scripts.length) out.push(`${folders.join(", ")}: no script found. Build the site first`);
  for (const folder of folders) {
    const path = join(root, folder);
    if (!existsSync(path)) { out.push(`${folder}: not built. Build the site first`); continue; }
    if (statSync(path).isFile()) { for (const problem of inspect(readFileSync(path, "utf8"), other)) out.push(`${folder}: ${problem}`); continue; }
    out.push(...sourceProblems(path, other).map((problem) => `${folder}/${problem}`));
  }
  return out;
}
