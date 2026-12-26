const RELEASE = /^## \[?(Unreleased|\d+\.\d+\.\d+(?:-[\w.]+)?)\]?(?:\s+[—–-]\s+(\d{4}-\d{2}-\d{2}))?\s*$/;
const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** @typedef {{ kind: "text"|"code"|"strong", text: string } | { kind: "link", text: string, href: string }} Inline */
/** @typedef {{ title: string, items: Inline[][] }} ChangeGroup */
/** @typedef {{ version: string, date: string|null, intro: Inline[], groups: ChangeGroup[] }} Release */

/** @param {string} text @returns {Inline[]} */
export function parseInline(text) {
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > end) parts.push({ kind: "text", text: text.slice(end, match.index) });
    if (match[1]) parts.push({ kind: "code", text: match[1] });
    else if (match[2]) parts.push({ kind: "strong", text: match[2] });
    else parts.push({ kind: "link", text: match[3], href: match[4] });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ kind: "text", text: text.slice(end) });
  return parts;
}

/** @param {string} markdown @returns {Release[]} */
export function parseChangelog(markdown) {
  const releases = [];
  for (const block of String(markdown).split(/^(?=## )/m).filter((part) => part.startsWith("## "))) {
    const [heading, ...lines] = block.split("\n");
    const match = RELEASE.exec(heading);
    if (!match) throw new Error(`CHANGELOG.md: "${heading}" is not "## 1.2.3 — 2026-01-31" or "## Unreleased"`);
    const [intro, ...groups] = lines.join("\n").split(/^(?=### )/m);
    releases.push({
      version: match[1],
      date: match[2] ?? null,
      intro: parseInline(intro.trim().replace(/\s+/g, " ")),
      groups: groups.map((group) => {
        const [title, ...body] = group.split("\n");
        const items = body.join("\n").split(/^- /m).slice(1);
        return { title: title.slice(4).trim(), items: items.map((item) => parseInline(item.trim().replace(/\s+/g, " "))) };
      }),
    });
  }
  return releases;
}

/** @param {string} version @param {string|undefined} previous */
export function releaseType(version, previous) {
  if (version === "Unreleased") return "next";
  if (!previous) return "first";
  const [a, b] = [version, previous].map((v) => v.split("-")[0].split(".").map(Number));
  return a[0] !== b[0] ? "major" : a[1] !== b[1] ? "minor" : "patch";
}

/** @param {Release[]} releases @param {string} version @returns {string[]} */
export function changelogProblems(releases, version) {
  const problems = [];
  const published = releases.filter((r) => r.version !== "Unreleased");
  if (published[0]?.version !== version) problems.push(`the newest release is ${published[0]?.version ?? "missing"}, package.json says ${version}`);
  if (releases.findIndex((r) => r.version === "Unreleased") > 0) problems.push("Unreleased must come first");
  for (const [i, release] of releases.entries()) {
    if (release.version !== "Unreleased" && !release.date) problems.push(`${release.version} has no date`);
    if (!release.groups.some((group) => group.items.length)) problems.push(`${release.version} lists no change`);
    for (const group of release.groups) if (!group.items.length) problems.push(`${release.version}: "${group.title}" is empty`);
    if (releases.some((other, k) => k < i && other.version === release.version)) problems.push(`${release.version} is listed twice`);
  }
  for (let i = 1; i < published.length; i += 1) if (published[i].date > published[i - 1].date) problems.push(`${published[i].version} is newer than ${published[i - 1].version} above it`);
  return problems;
}
