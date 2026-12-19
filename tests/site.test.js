/** The documentation site must keep up with the library. Run `npm run docs` to rebuild it. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractApi } from "../site/extract.js";
import { META } from "../site/meta/index.js";
import { OPTIONS } from "../site/meta/options.js";
import { members, readMember, withMembers } from "../site/source.js";
import { GUIDES } from "../site/guides.js";
import { FEATURED, GROUP_ORDER, buildCatalog, humanize, kebab } from "../site/app/catalog.js";
import { href, parseRoute } from "../site/app/router.js";
import { buildIndex, createRecent, emptyResults, search } from "../site/app/search.js";
import { variantExamples } from "../site/app/examples.js";
import { siteHtml } from "../scripts/site-html.mjs";
import { RECIPES } from "../site/meta/recipes.js";

const components = extractApi().filter((entry) => entry.component);

describe("documentation entries", () => {
  it("cover every exported component and nothing else", () => {
    expect(Object.keys(META).sort()).toEqual(components.map((c) => c.name).sort());
  });
  it("are complete", () => {
    const incomplete = Object.entries(META).filter(([, m]) => !(m.d && m.o && m.a && m.x && m.r?.length)).map(([name]) => name);
    expect(incomplete).toEqual([]);
  });
  it("only relate to things that exist", () => {
    const known = new Set(extractApi().map((e) => e.name).concat(["validators", "calendarModel", "tableModel"]));
    expect(Object.values(META).flatMap((m) => m.r).filter((name) => !known.has(name))).toEqual([]);
  });
  it("describe every option", () => {
    const missing = components.flatMap((c) => c.options.filter((o) => !o.desc && !OPTIONS[`${c.name}.${o.name}`] && !OPTIONS[o.name]).map((o) => `${c.name}.${o.name}`));
    expect(missing).toEqual([]);
  });
});

describe("playground source edits", () => {
  it("reads, replaces and adds options without breaking nested code", () => {
    const literal = `{ label: "a, b", items: [{ x: 1 }], onClick: () => go(1, 2) }`;
    expect(members(literal)).toHaveLength(3);
    expect(readMember(literal, "label")).toBe("a, b");
    expect(readMember(literal, "onClick")).toBeUndefined();
    const next = withMembers(literal, { label: "c", size: "sm" });
    expect(members(next)).toEqual(['label: "c"', "items: [{ x: 1 }]", "onClick: () => go(1, 2)", 'size: "sm"']);
    expect(withMembers("{}", {})).toBe("{}");
  });
});

describe("site routes and sidebar", () => {
  const catalog = buildCatalog(extractApi(), META, GUIDES);
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));

  it("give every public component a route and a sidebar entry", () => {
    const sidebar = catalog.groups.flatMap((g) => g.items.map((c) => c.name));
    expect(sidebar.sort()).toEqual(components.map((c) => c.name).sort());
    for (const c of catalog.components) {
      expect(parseRoute(c.href)).toMatchObject({ view: "component", id: c.id });
      expect(catalog.byId.get(parseRoute(c.href).id)).toBe(c);
    }
  });
  it("group components in the documented order, every group known", () => {
    expect(catalog.groups.map((g) => g.category)).toEqual(GROUP_ORDER.filter((c) => catalog.groups.some((g) => g.category === c)));
    expect(catalog.components.filter((c) => !GROUP_ORDER.includes(c.category))).toEqual([]);
  });
  it("use the same entry names as the package, so the install snippet is right", () => {
    for (const c of catalog.components) {
      expect(pkg.exports[`./${c.id}`], c.name).toBeTruthy();
      expect(pkg.exports[`./${c.id}/styles.css`], c.name).toBeTruthy();
    }
  });
  it("humanize names", () => {
    expect(humanize("RichTextEditor")).toBe("Rich text editor");
    expect(humanize("OTPInput")).toBe("OTP input");
    expect(humanize("JsonViewer")).toBe("JSON viewer");
    expect(kebab("DataTable")).toBe("data-table");
  });
  it("parse and build hash routes", () => {
    expect(parseRoute("")).toMatchObject({ view: "landing" });
    expect(parseRoute("#/")).toMatchObject({ view: "landing" });
    expect(parseRoute("#/components/data-table/options")).toMatchObject({ view: "component", id: "data-table", section: "options" });
    expect(parseRoute("#/guides/install")).toMatchObject({ view: "guide", id: "install" });
    expect(parseRoute("#/icons")).toMatchObject({ view: "icons" });
    expect(parseRoute("#/utilities/setTheme")).toMatchObject({ view: "utilities", section: "setTheme" });
    expect(parseRoute("#/nothing/here")).toMatchObject({ view: "missing" });
    expect(parseRoute("#/components/%E0%A4%A")).toMatchObject({ view: "component" });
    expect(href("component", "button", "options")).toBe("#/components/button/options");
    expect(href("landing")).toBe("#/");
    expect(href("utilities", "setTheme")).toBe("#/utilities/setTheme");
  });
  it("have the guides the prompt names", () => {
    expect(catalog.guides.map((g) => g.href)).toEqual(expect.arrayContaining(["#/guides/install", "#/guides/theming", "#/guides/forms"]));
  });
});

describe("site search", () => {
  const catalog = buildCatalog(extractApi(), META, GUIDES);
  const index = buildIndex(catalog);
  it("finds every public component first by its exact export name", () => {
    const misses = components.filter((c) => search(index, c.name)[0]?.name !== c.name).map((c) => c.name);
    expect(misses).toEqual([]);
  });
  it("finds components by their humanized name and kebab id", () => {
    expect(search(index, "rich text editor")[0].name).toBe("RichTextEditor");
    expect(search(index, "data-table")[0].name).toBe("DataTable");
  });
  it("ranks prefixes before matches inside the text", () => {
    const names = search(index, "date").slice(0, 3).map((e) => e.name);
    expect(names.every((n) => /^Date/.test(n))).toBe(true);
  });
  it("finds by description and option name, and returns nothing for nonsense", () => {
    expect(search(index, "markdown").map((e) => e.name)).toContain("RichTextEditor");
    expect(search(index, "qqqzzz")).toEqual([]);
  });
  it("shows recent picks, then featured pages, on an empty query", () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const recent = createRecent(storage);
    recent.push("component:Modal");
    recent.push("component:Tabs");
    recent.push("component:Modal");
    expect(recent.list()).toEqual(["component:Modal", "component:Tabs"]);
    const { recent: picks, featured } = emptyResults(index, createRecent(storage).list());
    expect(picks.map((e) => e.name)).toEqual(["Modal", "Tabs"]);
    expect(featured.map((e) => e.name)).toEqual(FEATURED.filter((n) => n !== "Modal"));
  });
  it("keeps working when storage throws", () => {
    const recent = createRecent({ getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } });
    recent.push("component:Button");
    expect(recent.list()).toEqual(["component:Button"]);
  });
});

describe("site examples and build", () => {
  it("only make variant examples from options that exist", () => {
    const button = extractApi().find((e) => e.name === "Button");
    const groups = variantExamples(button);
    expect(groups.map((g) => g.title)).toEqual(["Variants", "Sizes", "States"]);
    const kbd = extractApi().find((e) => e.name === "Kbd");
    expect(variantExamples(kbd)).toEqual([]);
  });
  it("write a page that loads a classic script with relative URLs", () => {
    const out = siteHtml(readFileSync("site/index.html", "utf8"));
    expect(out).toContain('<script src="./assets/site.js"></script>');
    expect(out).toContain('href="./assets/site.css"');
    expect(out).not.toMatch(/type="module"|src="\//);
  });
});

describe("site recipes", () => {
  const CRAFT = ["Button", "Input", "Select", "Combobox", "Modal", "DataTable", "Calendar", "Sidebar", "CommandPalette", "RichTextEditor", "CodeEditor", "Terminal", "VideoPlayer", "ThemeSwitcher", "AppShell"];
  const COMPOSED = ["Message"]; // night-foundry mission: one recipe composes Message, Bubble, Attachment, Marker and MessageScroller
  it("cover every extra-craft page, for public components only, each with a title, a sentence and code that mounts", () => {
    expect(Object.keys(RECIPES).sort()).toEqual([...CRAFT, ...COMPOSED].sort());
    for (const [name, list] of Object.entries(RECIPES)) {
      expect(components.some((c) => c.name === name), name).toBe(true);
      for (const r of list) {
        expect(r.title && r.text && r.code, `${name}: ${r.title}`).toBeTruthy();
        expect(r.code, `${name}: ${r.title}`).toMatch(/mount\.append\(/);
        expect(r.code, `${name}: ${r.title}`).not.toMatch(/\b(eval|Function|fetch|import)\s*\(/);
      }
    }
  });
});
