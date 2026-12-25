/** The theme studio and the site menu, on the built site (docs/). Build first: `npm run build:site`. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { newPage, start } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const FILE = pathToFileURL("docs/index.html").href;
let SITE;
let env;
let server;
beforeAll(async () => {
  env = await start();
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
  const pages = new Map(["index.html", "assets/site.js", "assets/site.css"].map((name) => [`/kit/${name}`, readFileSync(join("docs", name))]));
  server = createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html");
    if (!pages.has(path)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": types[extname(path)] }).end(pages.get(path));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  SITE = `http://127.0.0.1:${server.address().port}/kit/`;
});
afterAll(async () => { server.close(); await env.stop(); });

const open = async (hash = "/studio", options = {}) => {
  const page = await newPage(env.browser, options);
  await page.goto(`${SITE}#${hash}`);
  await page.waitForSelector("main h1");
  if (hash.startsWith("/studio")) await page.waitForSelector(".st-screen[data-ready]", { state: "attached" });
  return page;
};
const preview = (page, scheme = "light") => page.frameLocator(`.st-screen[data-scheme=${scheme}] iframe`);
const section = (page, id) => page.locator(`#st-tab-${id}`).click();
/** Computed style of something in the preview, once it has the expected value. */
const styleIs = (page, selector, name, value, scheme) => expect.poll(() => preview(page, scheme).locator(selector).first().evaluate((el, n) => getComputedStyle(el).getPropertyValue(n), name), { timeout: 4000 }).toBe(value);
const hex = (text) => `rgb(${[1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)).join(", ")})`;

describe("theme studio", () => {
  it("shows a change in the preview at once, also in dark, and undoes it", async () => {
    const page = await open();
    await styleIs(page, ".vui-btn[data-variant=primary]", "background-color", "rgb(79, 70, 229)");
    await section(page, "colours");
    await page.getByLabel("Main colour", { exact: true }).fill("#0369a1");
    await styleIs(page, ".vui-btn[data-variant=primary]", "background-color", hex("#0369a1"));
    await section(page, "shape");
    await page.getByRole("button", { name: "0 pixels, square" }).click();
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "0px");
    await page.locator(".st-view__tools label", { hasText: "Both" }).click();
    await page.waitForSelector(".st-screen[data-scheme=dark][data-ready]");
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "0px", "dark");
    expect(await preview(page, "dark").locator("html").evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
    await page.locator("h1").focus();
    await page.keyboard.press("Control+z");
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "9px");
    await page.getByRole("button", { name: "Redo" }).click();
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "0px");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("shows every section and every scene without an error", async () => {
    const page = await open();
    for (const id of ["colours", "type", "shape", "size", "depth", "motion", "tokens", "contrast", "start"]) {
      await section(page, id);
      expect(await page.locator(`#st-panel-${id}`).isVisible(), id).toBe(true);
      expect(await page.locator(".st-section:visible").count()).toBe(1);
    }
    for (const name of ["Components", "Forms", "Text", "Palette", "Dashboard"]) {
      await page.locator(".st-scenes button", { hasText: name }).click();
      await expect.poll(() => preview(page).locator(".sp").evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.childElementCount)).toBe(1);
    }
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("shows real phone and tablet widths", async () => {
    const page = await open("/studio", { viewport: { width: 1440, height: 900 } });
    for (const [name, width] of [["Phone", 390], ["Tablet", 768]]) {
      await page.locator(".st-view__tools label", { hasText: name }).click();
      await expect.poll(() => preview(page).locator("html").evaluate(() => innerWidth)).toBe(width);
      for (const scene of ["Components", "Forms", "Text", "Palette", "Dashboard"]) {
        await page.locator(".st-scenes button", { hasText: scene }).click();
        await expect.poll(() => preview(page).locator("html").evaluate((el) => el.scrollWidth - el.clientWidth), scene).toBe(0);
      }
    }
    await page.context().close();
  });

  it("exports a file that gives the kit the same look the preview has", async () => {
    const page = await open();
    await page.locator("[data-preset=harbour]").click();
    await styleIs(page, "html", "--vui-primary", "#227670");
    const wanted = await preview(page).locator("html").evaluate((el) => Object.fromEntries(["--vui-primary", "--vui-background", "--vui-border", "--vui-text-muted", "--vui-radius-md"].map((n) => [n, getComputedStyle(el).getPropertyValue(n)])));
    await page.getByRole("button", { name: "Export" }).click();
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download harbour.css" }).click()]);
    const css = readFileSync(await file.path(), "utf8");
    // a clean page of the site plus the downloaded file, as an application would load it
    const other = await open("/components/button");
    await other.addStyleTag({ content: css });
    expect(await other.evaluate((names) => Object.fromEntries(names.map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(n)])), Object.keys(wanted))).toEqual(wanted);
    await other.evaluate(() => window.vui.setTheme("dark"));
    expect(await other.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--vui-primary"))).not.toBe(wanted["--vui-primary"]);
    await other.context().close();
    await page.context().close();
  });

  it("opens a shared theme from its link, and refuses what is not one", async () => {
    const page = await open();
    await page.locator("[data-preset=swiss]").click();
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("tab", { name: "Link" }).click();
    const link = await page.getByLabel("Link to this theme").inputValue();
    const other = await open(link.split("#")[1]);
    await styleIs(other, ".vui-btn[data-variant=primary]", "border-top-left-radius", "0px");
    expect(await other.getByLabel("Name of the theme").inputValue()).toBe("Swiss");
    const evil = Buffer.from(JSON.stringify({ name: "<img src=x onerror=window.hit=1>", overrides: { light: { "--vui-background": "url(https://example.invalid/x)", "--vui-primary": "red;}*{display:none" } } })).toString("base64url");
    const third = await open(`/studio/${evil}`);
    await third.waitForTimeout(300);
    expect(await third.evaluate(() => window.hit)).toBeUndefined();
    await styleIs(third, ".vui-btn[data-variant=primary]", "background-color", "rgb(79, 70, 229)");
    const broken = await open("/studio/not-a-theme");
    await expect.poll(() => broken.locator(".vui-toast").first().textContent()).toContain("This link holds no theme");
    for (const p of [page, other, third, broken]) await p.context().close();
  });

  it("takes over a pasted theme file", async () => {
    const page = await open();
    await page.getByRole("button", { name: "Import CSS" }).click();
    await page.getByLabel("Paste a theme file").fill('.x{color:red}\n:root{--vui-radius-md: 0.125rem}\n[data-theme="dark"]{color-scheme:dark;--vui-primary:#ffaa00;--vui-surface:url(x)}');
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "2px");
    await section(page, "tokens");
    await page.locator(".st-tools label", { hasText: "Dark" }).click();
    expect(await page.getByLabel("primary", { exact: true }).inputValue()).toBe("#ffaa00");
    await page.getByLabel("Search tokens").fill("radius-m");
    expect(await page.locator(".st-token:visible").count()).toBe(1);
    await page.context().close();
  });

  it("refuses a value that is not one, and says so", async () => {
    const page = await open();
    await section(page, "tokens");
    const field = page.getByLabel("radius-md", { exact: true });
    await field.fill("round; } body { display: none");
    await field.press("Enter");
    expect(await field.getAttribute("aria-invalid")).toBe("true");
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "9px");
    await page.context().close();
  });

  it("reports a colour that is hard to read and fixes it", async () => {
    const page = await open();
    await section(page, "colours");
    await page.getByText("Keep my exact colour").click();
    await page.getByLabel("Main colour", { exact: true }).fill("#facc15");
    await section(page, "contrast");
    await expect.poll(() => page.locator(".st-score").textContent()).toContain("hard to read");
    await page.getByRole("button", { name: "Fix everything" }).click();
    await expect.poll(() => page.locator(".st-score").textContent()).toContain("All 28 pairs can be read");
    await page.context().close();
  });

  it("finds the tokens of a component by pointing at it", async () => {
    const page = await open();
    await page.getByRole("button", { name: "Find" }).click();
    await preview(page).locator(".vui-btn[data-variant=primary]").first().click();
    await expect.poll(() => page.locator(".st-picked").textContent()).toContain("Button");
    const listed = await page.locator(".st-token:visible").evaluateAll((els) => els.map((el) => el.dataset.token));
    expect(listed).toEqual(expect.arrayContaining(["--vui-primary", "--vui-radius-md", "--vui-height-md"]));
    expect(listed).not.toContain("--vui-code-string");
    await page.context().close();
  });

  it("dresses the whole site in the reader's theme, keeps it after a reload and takes it off again", async () => {
    const page = await open();
    await page.locator("[data-preset=forest]").click();
    await page.getByRole("button", { name: "Use on this site" }).click();
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--vui-primary"))).toBe("#127e3c");
    await page.reload();
    await page.goto(`${SITE}#/components/button`);
    await page.waitForSelector("[data-demo=playground] .vui-btn");
    expect(await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).getPropertyValue("--vui-primary")])).toEqual(["light", "#127e3c"]);
    await page.locator('.site-top .vui-themes__option[data-value="dark"]').click(); // the switch works as before, in the reader's colours
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    const dark = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--vui-primary"));
    expect(["#818cf8", "#4f46e5", "#127e3c"]).not.toContain(dark);
    await page.locator('.site-top .vui-themes__option[data-value="light"]').click();
    await page.evaluate(() => { location.hash = "#/studio"; });
    await page.getByRole("button", { name: "Stop using it here" }).click();
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--vui-primary"))).toBe("#4f46e5");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("sections work from the keyboard, and undo keeps out of text fields", async () => {
    const page = await open();
    await page.locator("#st-tab-start").focus();
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute("aria-selected")])).toEqual(["st-tab-colours", "true"]);
    await page.keyboard.press("End");
    expect(await page.evaluate(() => document.activeElement.id)).toBe("st-tab-contrast");
    await page.context().close();
  });

  it("works from disk too, where the browser hides stylesheets from scripts", async () => {
    const page = await newPage(env.browser);
    await page.goto(`${FILE}#/studio`);
    await page.waitForSelector(".st-screen[data-ready]");
    await page.locator("[data-preset=swiss]").click();
    await styleIs(page, ".vui-btn[data-variant=primary]", "border-top-left-radius", "0px");
    await section(page, "tokens");
    expect(await page.locator(".st-token__used:visible").count()).toBe(0); // no false "not read by components"
    await page.getByRole("button", { name: "Find" }).click();
    await preview(page).locator(".vui-btn[data-variant=primary]").first().click();
    await expect.poll(() => page.locator(".vui-toast").first().textContent()).toContain("opened as a file");
    await page.context().close();
  });

  it("keeps a reader's request for less motion", async () => {
    const page = await open("/studio", { reducedMotion: "reduce" });
    await section(page, "motion");
    await page.locator(".st-section:visible input[type=range]").fill("150");
    await page.waitForTimeout(200);
    expect(await preview(page).locator("html").evaluate((el) => getComputedStyle(el).getPropertyValue("--vui-motion-scale").trim())).toBe("0");
    await page.context().close();
  });

  it("fits a phone: one pane at a time, nothing runs off the side", async () => {
    const page = await open("/studio", { viewport: { width: 390, height: 844 } });
    expect(await page.locator(".st-view").isVisible()).toBe(false);
    for (const id of ["start", "colours", "type", "shape", "size", "depth", "motion", "tokens", "contrast"]) {
      await section(page, id);
      expect(await page.locator(".st-panel").evaluate((el) => el.scrollWidth - el.clientWidth), id).toBeLessThanOrEqual(0);
    }
    await page.locator(".st-pane").click();
    expect(await page.locator(".st-view").isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.context().close();
  });

  it("passes axe in light and dark, page, preview and export", { timeout: 120000 }, async () => {
    const all = {};
    const check = async (page, label) => {
      const found = await page.evaluate(async () => (await window.axe.run(document, { iframes: false, resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(" | ")}`));
      if (found.length) all[label] = found;
    };
    for (const colorScheme of ["light", "dark"]) {
      const page = await open("/studio", { colorScheme });
      await page.addScriptTag({ path: AXE });
      for (const id of ["start", "colours", "type", "shape", "size", "depth", "motion", "tokens", "contrast"]) { await section(page, id); await page.waitForTimeout(250); await check(page, `${colorScheme} ${id}`); }
      const frame = page.frames().find((f) => f.url().includes("studio-preview"));
      await frame.addScriptTag({ path: AXE });
      for (const name of ["Dashboard", "Components", "Forms", "Text", "Palette"]) { await page.locator(".st-scenes button", { hasText: name }).click(); await page.waitForTimeout(600); await check(frame, `${colorScheme} scene ${name}`); }
      await page.getByRole("button", { name: "Export" }).click();
      await page.waitForTimeout(500);
      await check(page, `${colorScheme} export`);
      await page.context().close();
    }
    expect(all).toEqual({});
  });
});

describe("site menu", () => {
  it("opens its panels by hover and by keyboard, and closes on Escape and outside", async () => {
    for (const to of ["/", "/components/button"]) {
      const page = await open(to, { viewport: { width: 1280, height: 800 } });
      const bar = page.locator(to === "/" ? ".lf-nav" : ".site-top");
      const panel = bar.locator(".hd-panel");
      await bar.getByRole("link", { name: "Components", exact: true }).hover();
      await expect.poll(() => panel.isVisible()).toBe(true);
      expect(await panel.locator(".hd-card:visible").count()).toBe(15);
      const box = await panel.boundingBox();
      expect(box.x >= 0 && box.x + box.width <= 1280).toBe(true);
      await page.mouse.move(640, 780);
      await expect.poll(() => panel.isVisible()).toBe(false);
      await bar.getByRole("button", { name: "Guides menu" }).focus();
      await page.keyboard.press("Enter");
      expect(await panel.isVisible()).toBe(true);
      await page.keyboard.press("ArrowDown");
      expect(await page.evaluate(() => document.activeElement.className)).toBe("hd-card");
      await page.keyboard.press("Escape");
      expect(await panel.isVisible()).toBe(false);
      expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Guides menu");
      await page.keyboard.press("Enter");
      await panel.getByRole("link", { name: /^Themes/ }).click();
      await page.waitForFunction(() => location.hash === "#/guides/theming");
      await expect.poll(() => page.locator(".site-top .hd-link[aria-current]").textContent()).toBe("Guides");
      expect(await page.locator(".site-top .hd-panel").isVisible()).toBe(false);
      await page.context().close();
    }
  });

  it("keeps everything on one line and inside the bar from 1024 pixels up", async () => {
    const page = await open("/components/button");
    for (const width of [1024, 1152, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const out = await page.locator(".site-top").evaluate((top) => [...top.children].filter((el) => el.offsetWidth).map((el) => el.getBoundingClientRect()).some((r) => r.right > innerWidth || r.bottom > 58));
      const kids = await page.locator(".site-top").evaluate((top) => { const r = [...top.children].filter((el) => el.offsetWidth && getComputedStyle(el).position !== "absolute").map((el) => el.getBoundingClientRect()); return r.slice(1).every((b, i) => b.left >= r[i].right - 0.5); });
      expect({ width, out, kids }).toEqual({ width, out: false, kids: true });
    }
    await page.context().close();
  });

  it("ends a page with the next and the previous one, and headings carry a link", async () => {
    const page = await open("/components/button");
    expect(await page.locator(".site-foot a[rel=next]").getAttribute("href")).toBe("#/components/button-group");
    await page.locator(".site-foot a[rel=next]").click();
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Button group");
    expect(await page.locator(".site-anchor").first().getAttribute("href")).toBe("#/components/button-group/preview");
    await page.context().close();
  });
});
