import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { parseChangelog } from "../../site/changelog/parse.js";
import { newPage, start } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const releases = parseChangelog(readFileSync("CHANGELOG.md", "utf8"));
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });
const open = async (hash, options) => {
  const page = await newPage(env.browser, options);
  await page.goto(`${env.url}/#${hash}`);
  await page.waitForSelector("main h1");
  return page;
};

describe("changelog page", () => {
  it("shows every release, newest first, with everything the file says", async () => {
    const page = await open("/changelog");
    expect(await page.locator(".site-log h2").allTextContents()).toEqual(releases.map((r) => r.version));
    expect(await page.locator(".site-log__group li").count()).toBe(releases.flatMap((r) => r.groups).flatMap((g) => g.items).length);
    expect(await page.locator(".site-log time").first().getAttribute("datetime")).toBe(releases.find((r) => r.date).date);
    expect(await page.locator(".site-log").filter({ hasText: "Latest" }).first().getAttribute("data-release")).toBe(version);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("is reached from the version badge, the sidebar and the search, and a version has its own address", async () => {
    const page = await open("/components/button", { viewport: { width: 1280, height: 800 } });
    await page.locator(".site-top .hd-version").click();
    await page.waitForFunction((v) => location.hash === `#/changelog/${v}`, version);
    await expect.poll(() => page.locator(`[data-section="${version}"]`).evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(200);
    await expect.poll(() => page.locator(".site-sidebar [aria-current=page]").textContent()).toBe("Changelog");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("version 0.1.0");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => location.hash === "#/changelog/0.1.0");
    await page.context().close();
  });

  it("filters by kind and links the components it names", async () => {
    const page = await open("/changelog");
    await page.getByRole("button", { name: /^Fixed/ }).click();
    expect(await page.locator(".site-log__group:visible").evaluateAll((els) => [...new Set(els.map((el) => el.dataset.kind))])).toEqual(["Fixed"]);
    await page.getByRole("button", { name: "Everything" }).click();
    expect(await page.locator(".site-log:visible").count()).toBe(releases.length);
    const links = await page.locator(".site-log a[href^='#/components/']").evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    expect(links.length).toBeGreaterThan(20);
    const known = await page.evaluate(() => window.vuiSite.routes);
    expect(links.filter((link) => !known.includes(link))).toEqual([]);
    await page.context().close();
  });

  it("fits a phone and passes axe in light and dark", async () => {
    for (const colorScheme of ["light", "dark"]) {
      const page = await open("/changelog", { viewport: { width: 390, height: 844 }, colorScheme });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await page.addScriptTag({ path: AXE });
      expect(await page.evaluate(async () => (await window.axe.run("main", { resultTypes: ["violations"] })).violations.map((v) => v.id))).toEqual([]);
      await page.context().close();
    }
  });
});

describe("the brand", () => {
  it("shows the logo in the bar, on the landing page and in the browser tab, from the page itself", async () => {
    const page = await open("/changelog");
    for (const [route, bar] of [["", ".lf-nav"], ["#/components/button", ".site-top"]]) {
      await page.goto(`${env.url}/${route}`);
      const home = page.locator(bar).getByRole("link", { name: "Vanilla UI, home" });
      await home.waitFor();
      expect(await home.locator("img").evaluate(async (img) => { await img.decode(); return [img.naturalWidth > 0, img.src.startsWith("data:image/svg+xml")]; })).toEqual([true, true]);
    }
    expect(await page.title()).toBe("Button · Vanilla UI");
    const html = readFileSync("docs/index.html", "utf8");
    expect(html).toMatch(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,%3Csvg/);
    expect(html).toMatch(/property="og:image" content="https:\/\//);
    await page.context().close();
  });
});
