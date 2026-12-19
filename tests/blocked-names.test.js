// Content blockers (uBlock Origin, Adblock Plus) refuse any URL that ends in certain file names, whatever the site.
// A module with such a name never loads: in `npm run dev` the docs site stopped at "Loading the components…" in Firefox
// with uBlock Origin, because src/entries/beacon.js is on EasyPrivacy ("/beacon.js").
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generate } from "../scripts/entries.mjs";

const rules = readFileSync("tests/fixtures/blocked-file-names.txt", "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
const exact = new Set(rules.filter((r) => !/[-_]$/.test(r)));
const prefixes = rules.filter((r) => /[-_]$/.test(r));
const isBlocked = (file) => exact.has(file) || prefixes.some((p) => file.startsWith(p));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
const name = (path) => path.split("/").pop().toLowerCase();

describe("file names that content blockers refuse", () => {
  it("no source file the dev server serves has one", () => {
    const hits = ["src", "site"].flatMap(walk).filter((path) => isBlocked(name(path)));
    expect(hits).toEqual([]);
  });

  it("no published file has one (package exports keep their plain subpath names)", () => {
    const { exports, files } = generate();
    const targets = Object.values(exports).flatMap((t) => (typeof t === "string" ? [t] : Object.values(t)));
    const hits = [...targets, ...files.keys()].filter((path) => isBlocked(name(path).replace(/\.d\.ts$/, ".js")));
    expect(hits).toEqual([]);
    expect(exports["./beacon"]).toBeTruthy();
    expect(exports["./cookie-notice"]).toBeTruthy();
    expect(exports["./beacon/styles.css"]).toBeTruthy();
  });
});
