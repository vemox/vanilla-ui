/**
 * The changelog lives in this folder, one file per package version:
 *   changelog/components/<version>.md   the library; CHANGELOG.md is generated from these
 *   changelog/docs/<version>.md         the documentation site
 * A file without a date is the coming version. See changelog/README.md.
 *
 *   node changelog/sync.mjs            write CHANGELOG.md
 *   node changelog/sync.mjs --check    report problems and change nothing
 */
import process from "node:process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(root + path, "utf8");

/** "0.1.10" comes after "0.1.9". */
const newestFirst = (a, b) => b.version.localeCompare(a.version, "en", { numeric: true });

export function entries(area) {
  return readdirSync(`${root}changelog/${area}`)
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const text = read(`changelog/${area}/${file}`).replace(/\r\n/g, "\n");
      const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
      const field = (name) => new RegExp(`^${name}: *(\\S+) *$`, "m").exec(head)?.[1] ?? null;
      return { file: `changelog/${area}/${file}`, name: file.slice(0, -3), version: field("version"), date: field("date"), body: body.trim() };
    })
    .sort(newestFirst);
}

/** The two ways the repositories write a release heading. */
const heading = (changelog, version, date) => (/^## \S+ \(\d{4}-/m.test(changelog) ? `## ${version} (${date})` : `## ${version} — ${date}`);

export function build(changelog, components = entries("components")) {
  const intro = changelog.slice(0, changelog.search(/^## /m)).trimEnd();
  // Only a changelog that already speaks of "Unreleased" releases keeps the coming version in CHANGELOG.md.
  const keepsUpcoming = existsSync(`${root}scripts/version.mjs`);
  const blocks = components
    .filter((entry) => entry.date || keepsUpcoming)
    .map((entry) => `${entry.date ? heading(changelog, entry.version, entry.date) : "## Unreleased"}\n\n${entry.body}`);
  return `${[intro, ...blocks].join("\n\n")}\n`;
}

/** `npm run release:version` dates the section in CHANGELOG.md: carry that date back into the file. */
function adoptReleaseDates(changelog) {
  for (const entry of entries("components").filter((e) => !e.date)) {
    const date = new RegExp(`^## ${entry.version.replace(/\./g, "\\.")} (?:— |\\()(\\d{4}-\\d{2}-\\d{2})`, "m").exec(changelog)?.[1];
    if (date) writeFileSync(root + entry.file, read(entry.file).replace(/^(version: .*)$/m, `$1\ndate: ${date}`));
  }
}

export function problems() {
  const found = [];
  const { version } = JSON.parse(read("package.json"));
  for (const area of ["components", "docs"]) {
    const list = entries(area);
    for (const entry of list) {
      if (entry.version !== entry.name) found.push(`${entry.file}: "version" must be ${entry.name}`);
      if (!/^### /m.test(entry.body) || !/^- /m.test(entry.body)) found.push(`${entry.file}: needs a "### Added|Changed|Fixed" heading with a list`);
      if (entry.date && newestFirst(entry, { version }) < 0) found.push(`${entry.file}: has a date but is ahead of package.json (${version})`);
    }
    const coming = list.filter((e) => !e.date);
    if (coming.length > 1) found.push(`changelog/${area}: only one file may be without a date`);
    if (coming[0] && list[0] !== coming[0]) found.push(`${coming[0].file}: the file without a date must be the newest`);
  }
  const changelog = read("CHANGELOG.md").replace(/\r\n/g, "\n");
  if (build(changelog) !== changelog) found.push("CHANGELOG.md differs from changelog/components: run `node changelog/sync.mjs`");
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (!process.argv.includes("--check")) {
    const changelog = read("CHANGELOG.md").replace(/\r\n/g, "\n");
    adoptReleaseDates(changelog);
    writeFileSync(`${root}CHANGELOG.md`, build(changelog));
  }
  const found = problems();
  if (found.length) { console.error(found.join("\n")); process.exit(1); }
  console.log("Changelog is in order.");
}
