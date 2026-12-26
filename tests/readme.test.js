import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as lib from "../src/index.js";
import { META } from "../site/meta/index.js";
import { extractApi } from "../site/extract.js";
import { buildCatalog } from "../site/app/catalog.js";
import { parseRoute } from "../site/app/router.js";
import { GUIDES } from "../site/guides.js";

const readme = readFileSync("README.md", "utf8");
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const catalog = buildCatalog(extractApi(), META, GUIDES);

describe("README.md", () => {
  it("names only things the package exports", () => {
    const tables = readme.split("\n").filter((line) => line.startsWith("| "));
    const names = tables.flatMap((line) => [...line.matchAll(/`([A-Z]\w+)(?:\(\))?`/g)].map(([, name]) => name));
    expect(names.length).toBeGreaterThan(100);
    expect([...new Set(names)].filter((name) => typeof lib[name] !== "function")).toEqual([]);
  });

  it("imports only what exists", () => {
    const imports = [...readme.matchAll(/import \{([^}]+)\} from "(?:@vemox\/vanilla-ui|https:\/\/cdn)[^"]*"/g)].flatMap(([, list]) => list.split(",").map((name) => name.trim()));
    expect(imports.filter((name) => !(name in lib))).toEqual([]);
  });

  it("counts the components of every group correctly", () => {
    const rows = [...readme.matchAll(/^\| ([A-Z][a-z ]+) \| (\d+) \|/gm)].map(([, group, count]) => [group, Number(count)]);
    expect(Object.fromEntries(rows)).toEqual(Object.fromEntries(catalog.groups.map((group) => [group.category, group.items.length])));
    for (const [, count] of readme.matchAll(/(\d{3}) (?:UI )?components/g)) expect(Number(count)).toBe(catalog.components.length);
  });

  it("points to the current version, to files that exist and to pages of the site", () => {
    expect([...new Set([...readme.matchAll(/vanilla-ui@(\d[^/"]*)/g)].map(([, pinned]) => pinned))]).toEqual([version]);
    const files = [...readme.matchAll(/(?:\]\(|src="|srcset=")((?!https?:|#)[^)"]+)/g)].map(([, file]) => file);
    expect(files.filter((file) => !existsSync(file))).toEqual([]);
    const routes = [...readme.matchAll(/vemox\.github\.io\/vanilla-ui\/#([^)\s]+)/g)].map(([, route]) => parseRoute(route).view);
    expect(routes).not.toContain("missing");
  });
});
