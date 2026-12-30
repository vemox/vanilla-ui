import { parseChangelog } from "./parse.js";

const AREAS = [["components", "Library"], ["docs", "Docs site"]];

/** One release per version, newest first, with a part for each folder that has notes for it. */
export function releasesByVersion(entries) {
  const releases = new Map();
  for (const [id, label] of AREAS) {
    for (const { name, date, body } of entries(id)) {
      const [{ intro, groups }] = parseChangelog(`## ${name}\n\n${body}`);
      const release = releases.get(name) ?? { version: name, date: null, parts: [] };
      release.date ??= date;
      release.parts.push({ id, label, intro, groups });
      releases.set(name, release);
    }
  }
  return [...releases.values()].sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
}
