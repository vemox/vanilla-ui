/**
 * The per-component stylesheets are enough on their own: the examples of every component (site/meta/examples.js) are drawn
 * twice on a bare page, once with the complete stylesheet and once with only the base styles plus the stylesheets of the
 * entries the example code imports (in reverse order, so nothing depends on import order); the two pictures must match.
 * The documentation site's own styles are not on that page. Needs the library build (dist/); `npm run test:e2e` builds it.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXAMPLES } from "../../site/meta/examples.js";
import { newPage, start, half } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env?.stop(); });

const read = (path) => readFileSync(path, "utf8");
const entries = readdirSync("src/entries").map((f) => f.slice(0, -3));
const exportsOf = new Map(entries.map((entry) => [entry, [...read(`src/entries/${entry}.js`).matchAll(/export (?:const (\w+)|\{([^}]+)\}|\* as (\w+))/g)]
  .flatMap(([, c, list, ns]) => (c ? [c] : ns ? [ns] : list.split(",").map((n) => n.trim().split(/\s+as\s+/).pop())))]));
/** The page around the examples: the theme files, the examples' own helpers and a plain stage. */
const HARNESS = `body { margin: 0; background: var(--vui-background); color: var(--vui-text); font-family: var(--vui-font-sans); line-height: 1.5; }
main { display: block; width: 900px; padding: 16px; }
.site-stage--example { display: flex; flex-wrap: wrap; gap: 0.75rem; padding: 1rem; margin-bottom: 1rem; }`;
const app = [read("dist/themes/index.css"), read("site/app/examples.css"), HARNESS];
const complete = [read("dist/vanilla-ui.css"), ...app];
/** Entries whose exports the example code names. */
const usedBy = (name) => {
  const code = EXAMPLES[name].map((e) => e.code).join("\n");
  return entries.filter((entry) => exportsOf.get(entry).some((n) => new RegExp(`\\b${n}\\b`).test(code)));
};

async function draw(page, sheets) {
  await page.evaluate((list) => {
    for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) node.remove();
    for (const text of list) document.head.append(Object.assign(document.createElement("style"), { textContent: text }));
  }, sheets);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(60);
  // components that measure themselves (sticky offsets from a ResizeObserver) settle a frame after a stylesheet swap
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return page.locator("main").screenshot({ animations: "disabled" });
}

/**
 * The largest difference of one colour channel between two screenshots (0-255), or 255 when their sizes differ. Identical
 * computed styles can still paint a channel 1/255 apart when the page has a different number of stylesheets (Chromium
 * layers it differently), so up to 2 counts as the same picture; a missing rule changes far more.
 */
const largestDifference = (page, a, b) => page.evaluate(async ([x, y]) => {
  const load = async (data) => { const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode(); return img; };
  const [one, two] = [await load(x), await load(y)];
  if (one.width !== two.width || one.height !== two.height) return 255;
  const pixels = (img) => { const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d"); c.drawImage(img, 0, 0); return c.getImageData(0, 0, img.width, img.height).data; };
  const [p, q] = [pixels(one), pixels(two)];
  let most = 0;
  for (let i = 0; i < p.length; i += 1) most = Math.max(most, Math.abs(p[i] - q[i]));
  return most;
}, [a.toString("base64"), b.toString("base64")]);

/** A bare page with the library (the docs site's bundle provides window.vui; its own page is taken away). */
async function bare(page, sheets) {
  await page.goto(`${env.url}/#/guides/install`);
  await page.waitForFunction(() => window.vui && document.querySelector("main h1"));
  await page.evaluate((list) => {
    document.querySelector("#app").remove();
    for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) node.remove();
    for (const text of list) document.head.append(Object.assign(document.createElement("style"), { textContent: text }));
    document.body.append(document.createElement("main"));
  }, sheets);
}

describe("per-component stylesheets", () => {
  if (globalThis.e2ePart === 0) it("every entry has its stylesheet and none carries theme colours", () => {
    for (const entry of entries) {
      const css = read(`dist/css/${entry}.css`);
      expect(css.startsWith(`/* ${entry}`)).toBe(true);
      expect(css).not.toMatch(/\[data-theme=["']?dark/);
    }
    expect(read("dist/styles/base.css")).toMatch(/--vui-primary:/);
    expect(read("dist/styles/base.css")).not.toMatch(/\[data-theme=["']?dark/);
  });

  it.each(half(Object.keys(EXAMPLES)))("%s: its examples look the same with only the stylesheets they need, in light and dark", async (name) => {
    const page = await newPage(env.browser, { reducedMotion: "reduce" });
    // clocks and "time ago" labels must not change between the two screenshots: this test compares stylesheets, not time
    await page.clock.setFixedTime(new Date("2026-12-19T09:30:00Z"));
    await bare(page, complete);
    await page.evaluate((codes) => {
      for (const code of codes) {
        const mount = Object.assign(document.createElement("div"), { className: "site-stage--example" });
        document.querySelector("main").append(mount);
        const scope = { ...window.vui, mount, sample: window.vuiSite.sample };
        new Function(...Object.keys(scope), `"use strict";\n${code}`)(...Object.values(scope));
      }
    }, EXAMPLES[name].map((e) => e.code));
    // examples that fetch from a simulated server show "Loading…" first; compare the settled page, not a moment of the request
    await page.waitForFunction(() => !document.querySelector("main [aria-busy='true']"), null, { timeout: 5000 }).catch(() => {});
    // pictures decode in the background: wait for every one, so both screenshots show them whole
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
    const needed = usedBy(name);
    const partial = [read("dist/styles/base.css"), ...needed.reverse().map((entry) => read(`dist/css/${entry}.css`)), ...app];
    const differences = [];
    for (const theme of ["light", "dark"]) {
      await page.evaluate((name) => window.vui.setTheme(name), theme);
      const a = await draw(page, complete);
      const b = await draw(page, partial);
      if (!a.equals(b) && (await largestDifference(page, a, b)) > 2) {
        differences.push(theme);
        writeFileSync(`/tmp/shots/modular-${name}-${theme}-complete.png`, a);
        writeFileSync(`/tmp/shots/modular-${name}-${theme}-partial.png`, b);
      }
    }
    expect(page.problems).toEqual([]);
    expect({ name, needed: needed.length > 0, differences }).toEqual({ name, needed: true, differences: [] });
    await page.context().close();
  });
});
