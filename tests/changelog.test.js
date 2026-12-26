import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { changelogProblems, parseChangelog, parseInline, releaseType } from "../site/changelog/parse.js";

const read = (file) => readFileSync(file, "utf8");
const pkg = JSON.parse(read("package.json"));

describe("CHANGELOG.md", () => {
  it("has notes and a date for the version in package.json, newest first", () => {
    expect(changelogProblems(parseChangelog(read("CHANGELOG.md")), pkg.version)).toEqual([]);
    expect(JSON.parse(read("jsr.json")).version).toBe(pkg.version);
  });

  it("keeps the releases that are already public", () => {
    const releases = parseChangelog(read("CHANGELOG.md"));
    expect(releases.filter((r) => ["0.1.0", "0.1.1"].includes(r.version)).map((r) => [r.version, r.date, r.groups.flatMap((g) => g.items).length])).toEqual([["0.1.1", "2026-12-26", 20], ["0.1.0", "2026-12-19", 15]]);
  });
});

describe("the changelog reader", () => {
  const text = "# Changelog\n\n## Unreleased\n\n### Added\n\n- One\n  more line with `code`, **bold** and a [link](https://x.dev/a).\n- Two\n\n## 1.0.0 — 2026-02-01\n\nFirst\nstable.\n\n### Fixed\n\n- Three\n";

  it("reads versions, dates, groups and inline marks", () => {
    const [next, first] = parseChangelog(text);
    expect([next.version, next.date, next.groups[0].title, next.groups[0].items.length]).toEqual(["Unreleased", null, "Added", 2]);
    expect(next.groups[0].items[0]).toEqual([{ kind: "text", text: "One more line with " }, { kind: "code", text: "code" }, { kind: "text", text: ", " }, { kind: "strong", text: "bold" }, { kind: "text", text: " and a " }, { kind: "link", text: "link", href: "https://x.dev/a" }, { kind: "text", text: "." }]);
    expect([first.version, first.date, first.intro]).toEqual(["1.0.0", "2026-02-01", parseInline("First stable.")]);
    expect(() => parseChangelog("## Version two\n")).toThrow(/Version two/);
  });

  it("names the kind of release", () => {
    expect([["Unreleased", "1.0.0"], ["2.0.0", "1.9.9"], ["1.3.0", "1.2.9"], ["1.2.4", "1.2.3"], ["0.1.0", undefined]].map(([a, b]) => releaseType(a, b))).toEqual(["next", "major", "minor", "patch", "first"]);
  });

  it("finds a missing version, a missing date, an empty group, a double and a wrong order", () => {
    const problems = (markdown, version) => changelogProblems(parseChangelog(markdown), version).join("; ");
    expect(problems(text, "1.0.0")).toBe("");
    expect(problems(text, "1.1.0")).toContain("package.json says 1.1.0");
    expect(problems("## 1.0.0\n\n### Added\n\n- x\n", "1.0.0")).toContain("no date");
    expect(problems("## 1.0.0 — 2026-01-01\n\n### Added\n", "1.0.0")).toMatch(/lists no change.*"Added" is empty/);
    expect(problems("## 1.0.0 — 2026-01-01\n\n### Added\n\n- x\n\n## 1.0.0 — 2026-01-01\n\n### Added\n\n- x\n", "1.0.0")).toContain("listed twice");
    expect(problems("## 1.0.1 — 2026-01-01\n\n### Added\n\n- x\n\n## 1.0.0 — 2026-02-01\n\n### Added\n\n- x\n", "1.0.1")).toContain("newer than");
  });
});

describe("npm run release:version", () => {
  const inCopy = (changelog, ...args) => {
    const dir = mkdtempSync(join(tmpdir(), "vui-version-"));
    try {
      mkdirSync(join(dir, "scripts"));
      cpSync("scripts/version.mjs", join(dir, "scripts/version.mjs"));
      cpSync("site/changelog", join(dir, "site/changelog"), { recursive: true });
      for (const file of ["package.json", "jsr.json"]) writeFileSync(join(dir, file), `{\n  "type": "module",\n  "version": "1.0.0",\n  "other": { "version": "9.9.9" }\n}\n`);
      writeFileSync(join(dir, "CHANGELOG.md"), changelog);
      writeFileSync(join(dir, "README.md"), "https://cdn/@vemox/vanilla-ui@1.0.0/dist/index.js");
      let error = "";
      try { execFileSync("node", [resolve(dir, "scripts/version.mjs"), ...args], { cwd: dir, stdio: "pipe" }); } catch (failure) { error = String(failure.stderr); }
      return { error, pkg: JSON.parse(read(join(dir, "package.json"))), jsr: JSON.parse(read(join(dir, "jsr.json"))), log: read(join(dir, "CHANGELOG.md")), readme: read(join(dir, "README.md")) };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const base = "## 1.0.0 — 2026-01-01\n\n### Added\n\n- x\n";

  it("moves both manifests and the notes to the new version together", () => {
    const done = inCopy(`# Changelog\n\n## Unreleased\n\n### Fixed\n\n- y\n\n${base}`, "v1.0.1");
    expect([done.error, done.pkg.version, done.jsr.version, done.pkg.other.version]).toEqual(["", "1.0.1", "1.0.1", "9.9.9"]);
    expect(done.log).toMatch(/^## 1\.0\.1 — \d{4}-\d{2}-\d{2}$/m);
    expect(done.log).toContain(base);
    expect(done.readme).toContain("vanilla-ui@1.0.1/dist");
  });

  it("changes nothing without notes or with a version that is none", () => {
    for (const result of [inCopy(base, "1.0.1"), inCopy(`## Unreleased\n\n${base}`, "1.0.1"), inCopy(base, "next")]) {
      expect(result.error).not.toBe("");
      expect([result.pkg.version, result.jsr.version]).toEqual(["1.0.0", "1.0.0"]);
    }
  });
});
