import process from "node:process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { changelogProblems, parseChangelog } from "../site/changelog/parse.js";

const next = process.argv[2]?.replace(/^v/, "");
if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(next ?? "")) {
  console.error("Usage: npm run release:version -- 1.2.3");
  process.exit(1);
}
const changelog = readFileSync("CHANGELOG.md", "utf8");
if (!parseChangelog(changelog)[0]?.version.startsWith("Unreleased")) {
  console.error('CHANGELOG.md has no "## Unreleased" section. Write down what changed first.');
  process.exit(1);
}
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
const released = changelog.replace(/^## \[?Unreleased\]?.*$/m, `## ${next} — ${today}`);
const problems = changelogProblems(parseChangelog(released), next);
if (problems.length) {
  console.error(problems.map((problem) => `CHANGELOG.md: ${problem}`).join("\n"));
  process.exit(1);
}
for (const file of ["package.json", "jsr.json"]) {
  const text = readFileSync(file, "utf8");
  writeFileSync(file, text.replace(/("version":\s*")[^"]+(")/, `$1${next}$2`));
}
writeFileSync("CHANGELOG.md", released);
if (existsSync("README.md")) writeFileSync("README.md", readFileSync("README.md", "utf8").replace(/(vanilla-ui@)\d[^/"]*/g, `$1${next}`));
console.log(`package.json, jsr.json, CHANGELOG.md and README.md are at ${next} (${today}).`);
