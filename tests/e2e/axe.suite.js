/**
 * axe-core (WCAG 2.0-2.2 A/AA + best practices) on the examples of every documentation page that has them (site/meta/examples.js),
 * light and dark, and on the main open states. Popups that live outside the page's app root are scanned with them.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { EXAMPLES } from "../../site/meta/examples.js";
import { exampleOf, gotoComponent, newPage, setTheme, start, half } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const ids = Object.keys(EXAMPLES);
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

async function open(name) {
  const page = await newPage(env.browser, { reducedMotion: "reduce" });
  await gotoComponent(page, env, name);
  await page.addScriptTag({ path: AXE });
  return page;
}
const stages = (page) => page.locator(".dk-example__stage[data-demo=example]");

// `region` is off only for open states: menus and listboxes are portaled to <body> on purpose, outside any landmark.
const scan = (page, { portals = false } = {}) => page.evaluate(async (open) => {
  const context = { include: [[".dk-example__stage[data-demo=example]"], ...(open ? [["body > :not(#app)"]] : [])] };
  const result = await window.axe.run(context, { resultTypes: ["violations"], rules: open ? { region: { enabled: false } } : {} });
  return result.violations.map((v) => `${v.id} [${v.impact}] x${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 110)).join(" | ")}`);
}, portals);

describe("axe on every page with examples", () => {
  it.each(half(ids))("%s has no violations in light and dark", async (id) => {
    const page = await open(id);
    const found = {};
    for (const theme of ["light", "dark"]) {
      await setTheme(page, theme);
      found[theme] = await scan(page);
    }
    await page.context().close();
    expect(found).toEqual({ light: [], dark: [] });
  });
});

const STATES = [
  ["modal", "Modal", (p) => stages(p).getByRole("button", { name: "Open modal" }).first().click()],
  ["menu", "DropdownMenu", (p) => stages(p).locator("button").first().click()],
  ["popover", "Popover", (p) => stages(p).locator("button").first().click()],
  ["select list", "Select", (p) => stages(p).locator("[role=combobox]").first().click()],
  ["combobox", "Combobox", async (p) => { await exampleOf(p, "Combobox").getByRole("combobox").click(); await p.keyboard.type("an"); }],
  ["command palette", "CommandPalette", (p) => stages(p).getByRole("button", { name: /Open commands/ }).click()],
  ["navigation menu", "NavigationMenu", (p) => stages(p).getByRole("button", { name: /Products/ }).click()],
  ["lightbox", "CodeBlock", (p) => stages(p).getByRole("button", { name: /Enlarge image/ }).click()],
  ["date picker", "DatePicker", (p) => stages(p).getByRole("button", { name: /^Choose date/ }).first().click()],
  ["menu bar menu", "Menubar", (p) => stages(p).getByRole("menuitem", { name: "File" }).click()],
  ["confirm popover", "ConfirmPopover", (p) => stages(p).getByRole("button", { name: "Delete draft" }).click()],
  ["hover card", "HoverCard", (p) => exampleOf(p, "Hover card").getByRole("link").hover()],
  ["tour", "Tour", (p) => stages(p).getByRole("button", { name: "Start tour" }).click()],
  ["mention list", "MentionInput", async (p) => { await exampleOf(p, "Mentions").getByRole("textbox").click(); await p.keyboard.type("@a"); }],
  ["card move menu", "Kanban", (p) => stages(p).getByRole("button", { name: "Move Search" }).click()],
  ["wizard error", "Wizard", (p) => stages(p).getByRole("button", { name: "Next", exact: true }).click()],
  ["error summary", "ErrorSummary", (p) => stages(p).getByRole("button", { name: "Create account" }).click()],
];

describe("axe on open states", () => {
  it.each(half(STATES))("%s", async (_name, component, act) => {
    const page = await open(component);
    await act(page);
    await page.waitForTimeout(250);
    const found = await scan(page, { portals: true });
    await page.context().close();
    expect(found).toEqual([]);
  });
});

if (globalThis.e2ePart === 0) describe("axe with the code editor's panels open", () => {
  it("search, suggestions and folding", async () => {
    const page = await open("CodeEditor");
    await page.evaluate(() => { document.querySelector('.dk-example__stage[data-demo=example] [data-vui="code-editor"]').openSearch(true); });
    const found = { search: await scan(page, { portals: true }) };
    await page.keyboard.press("Escape");
    await page.evaluate(() => { const e = document.querySelector('.dk-example__stage[data-demo=example] [data-vui="code-editor"]'); e.fold(4); e.goToLine(1); });
    await page.keyboard.press("Control+Space");
    found.suggestions = await scan(page, { portals: true });
    await page.context().close();
    expect(found).toEqual({ search: [], suggestions: [] });
  });
});
