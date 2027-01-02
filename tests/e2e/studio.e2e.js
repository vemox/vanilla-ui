/** The theme studio, on the built site (docs/). Build first: `npm run build:site`. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { newPage, start } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const TEAL = "#087a71";
const LIBRARY_BLUE = "#1f52e6";
const PRIMARY = ".vui-btn[data-variant=primary]";

const visit = async (hash = "/studio", { base = env.url, ...options } = {}) => {
  const page = await newPage(env.browser, { look: "site", viewport: { width: 1440, height: 900 }, colorScheme: "light", ...options });
  await page.goto(`${base}/#${hash}`);
  await page.waitForSelector("main h1", { state: "attached" });
  if (hash.startsWith("/studio")) await preview(page).locator("[data-vui]").first().waitFor();
  return page;
};
const preview = (page, title = "Preview") => page.frameLocator(`iframe[title="${title}"]`);
const tab = (page, name) => page.getByRole("tab", { name, exact: true }).click();
const hex = (text) => `rgb(${[1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)).join(", ")})`;
/** Computed style of something in the preview, once it has the expected value. */
const styleIs = (page, selector, name, value, title) => expect.poll(() => preview(page, title).locator(selector).first().evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name), { timeout: 5000 }).toBe(value);
const token = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
const onStage = (page, name) => page.locator(".dk-stage__host").first().evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name);
const setMainColour = async (page, value) => {
  await tab(page, "Colour");
  const field = page.locator("#st-panel .st-colour").first();
  await field.locator(".st-colour__open").click();
  await field.locator("input[type=text]").first().fill(value);
};
const undo = (page) => page.getByRole("button", { name: "Undo", exact: true }).click();
const pack = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("theme studio", () => {
  it("starts with the theme of the site, which passes its own check", async () => {
    const page = await visit();
    expect(await page.locator(".st-status").textContent()).toContain("This is the default theme");
    await styleIs(page, PRIMARY, "background-color", hex(TEAL));
    await tab(page, "Check");
    expect(await page.locator("#st-panel").textContent()).toMatch(/pass/i);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("shows a change in the preview at once, also in dark, and undoes it", async () => {
    const page = await visit();
    await setMainColour(page, "#0369a1");
    await styleIs(page, PRIMARY, "background-color", hex("#0369a1"));
    await tab(page, "Shape");
    await page.getByRole("slider", { name: "Corners" }).fill("0");
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px");
    await page.getByRole("button", { name: "Light and dark" }).click();
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px", "Preview, dark");
    expect(await preview(page, "Preview, dark").locator("html").evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
    await undo(page);
    await styleIs(page, PRIMARY, "border-top-left-radius", "6px");
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("shows every section and every scene without an error, also at phone width", async () => {
    const page = await visit();
    for (const name of ["Colour", "Type", "Shape", "Motion", "Every token", "Check", "Start"]) {
      await tab(page, name);
      expect(await page.locator("#st-panel").evaluate((el) => el.childElementCount), name).toBeGreaterThan(0);
    }
    const scenes = page.getByLabel("Scene", { exact: true });
    for (const phone of [false, true]) {
      if (phone) await page.getByRole("button", { name: "Phone" }).click();
      for (const label of await scenes.locator("option").allTextContents()) {
        await scenes.selectOption({ label });
        await expect.poll(() => preview(page).locator("html").evaluate((el) => Math.max(0, el.scrollWidth - el.clientWidth)), `${label} ${phone}`).toBe(0);
      }
    }
    expect(Math.abs((await preview(page).locator("html").evaluate(() => innerWidth)) - 390)).toBeLessThanOrEqual(2);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("exports a file that gives an application the look of the preview, from the untouched theme and from a changed one", async () => {
    const NAMES = ["--vui-primary", "--vui-background", "--vui-foreground", "--vui-border", "--vui-text-muted", "--vui-focus-ring", "--vui-radius-md", "--vui-shadow-md", "--vui-font-sans"];
    const read = (locator) => locator.evaluate((el, names) => Object.fromEntries(names.map((n) => [n, getComputedStyle(el).getPropertyValue(n).trim().replace(/\s+/g, " ")])), NAMES);
    for (const preset of [null, "Harbour"]) {
      const page = await visit();
      if (preset) {
        await page.getByRole("button", { name: /^Harbour/ }).click();
        await styleIs(page, "html", "--vui-primary", "#227670");
      }
      const wanted = { light: await read(preview(page).locator("html")) };
      await page.locator(".st-view").getByRole("radio", { name: "Dark", exact: true }).check({ force: true });
      await expect.poll(() => preview(page).locator("html").getAttribute("data-theme")).toBe("dark");
      wanted.dark = await read(preview(page).locator("html"));
      await page.getByRole("button", { name: "Export", exact: true }).click();
      const [file] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open]").getByRole("button", { name: /^Download/ }).click()]);
      const css = readFileSync(await file.path(), "utf8");
      expect(css).not.toMatch(/chart/i);
      const app = await newPage(env.browser, { colorScheme: "light" });
      await app.goto(`${env.url}/#/guides/install`);
      await app.waitForSelector("main h1");
      expect(await token(app, "--vui-primary")).toBe(LIBRARY_BLUE);
      await app.addStyleTag({ content: css });
      for (const scheme of ["light", "dark"]) {
        await app.evaluate((name) => window.vui.setTheme(name), scheme);
        expect([preset, scheme, await read(app.locator("html"))]).toEqual([preset, scheme, wanted[scheme]]);
      }
      await app.context().close();
      await page.context().close();
    }
  });

  it("opens a shared theme from its link, and refuses what is not one", async () => {
    const page = await visit();
    await page.getByRole("button", { name: /^Swiss/ }).click();
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await page.locator("dialog[open]").getByText("Link", { exact: true }).click();
    const link = await page.locator("dialog[open]").evaluate((el) => [...el.querySelectorAll("input, textarea, code")].map((one) => one.value ?? one.textContent).find((text) => /#\/studio\//.test(text)).trim());
    const other = await visit(link.split("#")[1]);
    await styleIs(other, PRIMARY, "border-top-left-radius", "0px");
    expect(await other.getByLabel("Name", { exact: true }).inputValue()).toBe("Swiss");
    const evil = await visit(`/studio/${pack({ name: "<img src=x onerror=window.hit=1>", overrides: { light: { "--vui-background": "url(https://example.invalid/x)", "--vui-primary": "red;}*{display:none" } } })}`);
    await styleIs(evil, PRIMARY, "background-color", hex(LIBRARY_BLUE));
    expect(await evil.evaluate(() => window.hit)).toBeUndefined();
    const broken = await visit("/studio/not-a-theme");
    await expect.poll(() => broken.locator(".dk-toast").textContent()).toContain("no readable theme");
    for (const one of [page, other, evil, broken]) await one.context().close();
  });

  // Values read from the studio of version 0.1.3 for the same links.
  it.each([
    ["Berry", { name: "Berry", primary: "#a13d63", radius: 0, tint: 120, tintHue: 340 }, { "--vui-primary": "#a13d63", "--vui-radius-md": "0rem", "--vui-font-sans": /system-ui/ }],
    ["Own", { name: "Own", primary: "#7c3aed", overrides: { light: { "--vui-background": "#fffaf0" }, shared: { "--vui-radius-lg": "1.5rem" } } }, { "--vui-primary": "#7c3aed", "--vui-background": "#fffaf0", "--vui-radius-lg": "1.5rem", "--vui-radius-md": /^0\.5625rem$/ }],
    ["Plain", { name: "Plain" }, { "--vui-primary": LIBRARY_BLUE, "--vui-background": "#ffffff", "--vui-border": "#cbd5e1" }],
  ])("opens links made before the redesign with the same values: %s", async (name, state, expected) => {
    const page = await visit(`/studio/${pack(state)}`);
    await styleIs(page, "html", "--vui-primary", expected["--vui-primary"]);
    for (const [key, value] of Object.entries(expected)) {
      const now = await preview(page).locator("html").evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), key);
      if (value instanceof RegExp) expect(now, key).toMatch(value);
      else expect(now.replace(/^0(rem|px)?$/, "0rem"), key).toBe(value);
    }
    expect(await page.getByLabel("Name", { exact: true }).inputValue()).toBe(name);
    await page.context().close();
  });

  it("takes over the draft, the theme in use and the scheme that the old site stored", async () => {
    const page = await visit("/guides/install");
    await page.evaluate((code) => {
      localStorage.clear();
      localStorage.setItem("vui-docs:studio", JSON.stringify({ code, used: true }));
      localStorage.setItem("vui-theme", "dark");
    }, pack({ name: "Berry", primary: "#a13d63", radius: 0 }));
    await page.reload();
    await page.waitForSelector("main h1");
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("vemox-docs:theme")).code ?? null)).not.toBeNull();
    expect(await token(page, "--dk-radius-md")).toBe(".375rem");
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
    await page.evaluate(() => { location.hash = "#/studio"; });
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px");
    expect(await page.getByLabel("Name", { exact: true }).inputValue()).toBe("Berry");
    expect(await page.evaluate(() => localStorage.getItem("vui-docs:studio"))).not.toBeNull();
    await page.context().close();
  });

  it("takes over a pasted theme file and names what it refuses", async () => {
    const page = await visit();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    const dialog = page.locator("dialog[open]");
    await dialog.locator("textarea").fill(":root { --vui-radius-md: 3px; --vui-shadow-sm: url(//x); }\n[data-theme=\"dark\"] { --vui-primary: #ff00aa; }");
    await dialog.getByRole("button", { name: /^(Import|Use|Take|Apply|Read)/ }).last().click();
    await styleIs(page, PRIMARY, "border-top-left-radius", "3px");
    expect(await page.locator("body").textContent()).toContain("--vui-shadow-sm");
    await page.context().close();
  });

  it("repairs a colour that is hard to read and says so", async () => {
    const page = await visit();
    await setMainColour(page, "#ffe600");
    await expect.poll(() => page.locator(".st-status").textContent()).toMatch(/repaired: primary in light, #ffe600 to #/);
    await page.context().close();
  });

  it("finds the tokens of a component by pointing at it", async () => {
    const page = await visit();
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await preview(page).locator(PRIMARY).first().click();
    await expect.poll(() => page.getByRole("tab", { name: "Every token" }).getAttribute("aria-selected")).toBe("true");
    expect(await page.locator("#st-panel [data-token='--vui-primary']").count()).toBe(1);
    expect(await page.locator("#st-panel [data-token='--vui-rating']").count()).toBe(0);
    await page.context().close();
  });

  it("dresses the components in the reader's theme and nothing else, also in other tabs and after a reload", async () => {
    const page = await visit(`/studio/${pack({ name: "Berry", primary: "#a13d63", radius: 0 })}`);
    const other = await page.context().newPage();
    await other.goto(`${env.url}/#/components/button`);
    await other.waitForSelector("main h1");
    expect(await onStage(other, "--vui-primary")).toBe(TEAL);
    const shell = () => other.evaluate(() => [...document.querySelectorAll("body, .dk-bar, .dk-side, .dk-title, .dk-stage")].map((el) => { const style = getComputedStyle(el); return [style.color, style.backgroundColor, style.borderTopColor, style.borderTopLeftRadius, style.fontFamily, style.fontSize].join("|"); }));
    const before = await shell();
    await page.getByRole("button", { name: "Use on components" }).click();
    await expect.poll(() => onStage(other, "--vui-primary")).toBe("#a13d63");
    await other.reload();
    await other.waitForSelector("main h1");
    expect(await onStage(other, "--vui-primary")).toBe("#a13d63");
    expect(await other.locator(".dk-stage__host button").evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("0px");
    expect(await shell()).toEqual(before);
    await page.getByRole("button", { name: "Stop using it on components" }).click();
    await expect.poll(() => onStage(other, "--vui-primary")).toBe(TEAL);
    await page.context().close();
  });

  it("saves, duplicates and deletes themes", async () => {
    const page = await visit(`/studio/${pack({ name: "Berry", primary: "#a13d63" })}`);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Duplicate Berry" }).click();
    expect(await page.getByRole("button", { name: /^Delete Berry/ }).count()).toBe(2);
    await page.reload();
    await preview(page).locator("[data-vui]").first().waitFor();
    await page.getByRole("button", { name: "Delete Berry", exact: true }).click();
    expect(await page.getByRole("button", { name: /^Delete Berry/ }).count()).toBe(1);
    await page.context().close();
  });

  it("sections work from the keyboard, and undo keeps out of text fields", async () => {
    const page = await visit();
    await page.getByRole("tab", { name: "Start" }).focus();
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Colour");
    await tab(page, "Shape");
    await page.getByRole("slider", { name: "Corners" }).fill("0");
    await tab(page, "Start");
    await page.getByLabel("Name", { exact: true }).focus();
    await page.keyboard.press("Control+z");
    await styleIs(page, PRIMARY, "border-top-left-radius", "0px");
    await page.getByRole("tab", { name: "Start" }).focus();
    await page.keyboard.press("Control+z");
    await styleIs(page, PRIMARY, "border-top-left-radius", "6px");
    await page.context().close();
  });

  it("works from disk too", async () => {
    const page = await visit("/studio", { base: pathToFileURL("docs/index.html").href.replace(/\/index\.html$/, "/index.html") + "?" });
    await page.getByRole("button", { name: /^Harbour/ }).click();
    await styleIs(page, PRIMARY, "background-color", hex("#227670"));
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("fits a phone, nothing runs off the side", async () => {
    const page = await visit("/studio", { viewport: { width: 390, height: 844 } });
    for (const name of ["Colour", "Type", "Shape", "Motion", "Every token", "Check", "Start"]) {
      await tab(page, name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(390);
    }
    await page.context().close();
  });

  it("passes axe in light and dark, page and export", { timeout: 120000 }, async () => {
    const found = {};
    for (const colorScheme of ["light", "dark"]) {
      const page = await visit("/studio", { colorScheme });
      await page.addScriptTag({ path: AXE });
      // Known in the kit: the name of a colour button says more than its visible text.
      const rules = { "label-content-name-mismatch": { enabled: false } };
      const check = async (label) => {
        const result = await page.evaluate(async (own) => (await window.axe.run({ exclude: [["iframe"]] }, { rules: own, resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 140)}`), rules);
        if (result.length) found[`${colorScheme} ${label}`] = result;
      };
      for (const name of ["Start", "Colour", "Type", "Shape", "Motion", "Every token", "Check"]) { await tab(page, name); await check(name); }
      await page.getByRole("button", { name: "Export", exact: true }).click();
      await check("export");
      await page.context().close();
    }
    expect(found).toEqual({});
  });
});
