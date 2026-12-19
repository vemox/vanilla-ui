// `npm run dev` serves every module as its own file. A browser with a content blocker (uBlock Origin, Adblock Plus)
// refuses the files named in tests/fixtures/blocked-file-names.txt; one refused module stopped the whole docs site.
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findChromium, newPage } from "./helpers.js";

const rules = readFileSync("tests/fixtures/blocked-file-names.txt", "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
const exact = new Set(rules.filter((r) => !/[-_]$/.test(r)));
const prefixes = rules.filter((r) => /[-_]$/.test(r));
const isBlocked = (file) => exact.has(file) || prefixes.some((p) => file.startsWith(p));
let server, browser, url;

beforeAll(async () => {
  server = await createServer({ server: { port: 0, host: "127.0.0.1", strictPort: false }, logLevel: "error" });
  await server.listen();
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: findChromium() });
}, 60000);
afterAll(async () => { await browser?.close(); await server?.close(); });

describe("npm run dev", () => {
  it("starts the docs site in a browser that runs a content blocker", async () => {
    const page = await newPage(browser);
    const refused = [];
    await page.route("**/*", (route) => {
      const file = new URL(route.request().url()).pathname.split("/").pop().toLowerCase();
      if (isBlocked(file)) { refused.push(file); return route.abort("blockedbyclient"); }
      return route.continue();
    });
    await page.goto(url);
    await page.waitForFunction(() => !document.querySelector(".site-boot") || document.querySelector(".site-boot[role='alert']"), null, { timeout: 45000 });
    expect(await page.locator(".site-boot").count(), await page.locator(".site-boot").textContent().catch(() => "")).toBe(0);
    expect(refused).toEqual([]);
    expect(await page.locator("main h1").first().textContent()).toBeTruthy();
    await page.context().close();
  }, 60000);
});
