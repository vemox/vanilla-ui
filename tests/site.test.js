/** The documentation site must keep up with the library. Run `npm run docs` to rebuild it. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractApi } from "../site/extract.js";
import { META } from "../site/meta/index.js";
import { OPTIONS } from "../site/meta/options.js";
import { members, readMember, withMembers } from "../site/source.js";
import { GUIDES } from "../site/guides.js";
import { GROUP_ORDER, buildCatalog, humanize, kebab } from "../site/app/catalog.js";
import { currentAddress } from "../site/app/addresses.js";
import { utilitySections } from "../site/app/utilities.js";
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
  it("hold no leftovers of the source comments", () => {
    const leftovers = extractApi().flatMap((c) => (c.options ?? []).filter((o) => /@\w+ \{|\[options\./.test(`${o.desc} ${o.def}`)).map((o) => `${c.name}.${o.name}: ${o.desc}`));
    expect(leftovers).toEqual([]);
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
      expect(c.href).toBe(`#/components/${c.id}`);
      expect(catalog.byId.get(c.id)).toBe(c);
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
  it("lead from every old address to the page that has its content now", () => {
    const moved = {
      "/": "/", "/landing": "/", "/components/DataTable": "/components/data-table", "/components/data-table/options": "/components/data-table/options",
      "/components/button/examples": "/components/button/variants", "/components/button/preview": "/components/button", "/components/modal/keyboard": "/components/modal/accessibility",
      "/components/modal/events-and-methods": "/components/modal/options", "/icons": "/guides/icons", "/icons/remote-icons": "/guides/icons/remote-icons",
      "/utilities/setTheme": "/guides/utilities/settheme", "/guides/install/use": "/guides/install/use", "/changelog/0.1.2": "/changelog/0.1.2", "/nothing/here": "/nothing/here",
    };
    for (const [old, now] of Object.entries(moved)) expect(currentAddress(old, catalog), old).toBe(now);
  });
  it("list every utility once", () => {
    const utilities = extractApi().filter((entry) => !entry.component);
    const listed = utilitySections(utilities).flatMap((group) => group.entries.map((entry) => entry.name));
    expect(listed.sort()).toEqual(utilities.map((entry) => entry.name).sort());
  });
  it("have the guides the prompt names", () => {
    expect(catalog.guides.map((g) => g.href)).toEqual(expect.arrayContaining(["#/guides/install", "#/guides/theming", "#/guides/forms"]));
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
    expect(out).toContain("vemox-docs:theme"); // the stored theme is applied before the first paint
    expect(out).toContain("instrument-sans");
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
