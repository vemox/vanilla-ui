import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";
import { kebab } from "../../site/app/catalog.js";
import { EXAMPLES } from "../../site/meta/examples.js";

/** CHROMIUM_PATH wins; else the first installed full Chromium under PLAYWRIGHT_BROWSERS_PATH or /opt/pw-browsers; else Playwright's own default. */
export function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH || "/opt/pw-browsers";
  if (!existsSync(root)) return undefined;
  // Playwright's layout differs between versions: chrome-linux/chrome or chrome-linux64/chrome.
  for (const dir of readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    for (const sub of ["chrome-linux64", "chrome-linux"]) {
      const bin = join(root, dir, sub, "chrome");
      if (existsSync(bin)) return bin;
    }
  }
  return undefined;
}

const DOCS = join(process.cwd(), "docs");
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", json: "application/json", md: "text/markdown" };

/**
 * Serve the built documentation site (docs/, the GitHub Pages site) and open a browser. Build first: `npm run test:e2e` does.
 * `env.url` has no trailing slash: `${env.url}/#/components/button`.
 */
export async function start() {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const file = normalize(join(DOCS, path === "/" ? "index.html" : path));
    if (!file.startsWith(DOCS) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": TYPES[extname(file).slice(1)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: findChromium() });
  return { url, browser, async stop() { await browser.close(); await new Promise((r) => server.close(r)); } };
}

/** The documentation page of a component: "DataTable" -> `${url}/#/components/data-table`. */
export const componentUrl = (env, name) => `${env.url}/#/components/${kebab(name)}`;

/**
 * Open the documentation page of `name` and wait until its examples (site/meta/examples.js) have run.
 * @returns the page, with `page.problems` (see newPage)
 */
export async function openComponent(env, name, options) {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, name);
  return page;
}

/** Navigate an open page to the documentation page of `name`. */
export async function gotoComponent(page, env, name) {
  await page.goto(componentUrl(env, name));
  if (!EXAMPLES[name]?.length) { await page.waitForSelector("main h1"); return; }
  await page.waitForSelector(".site-stage--example");
  // bring the examples to the top of the window, below the sticky bar, as a reader scrolling to them would
  await page.evaluate(() => {
    const example = document.querySelector(".site-stage--example").closest(".site-example");
    const bar = document.querySelector(".site-top")?.getBoundingClientRect().bottom ?? 0;
    window.scrollTo(0, window.scrollY + example.getBoundingClientRect().top - bar - 16);
  });
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What the example titled `title` on the open page rendered: its stage, without the heading, "Run again" and the code. */
export const exampleOf = (page, title) =>
  page.locator(".site-example[data-demo=example]", { has: page.locator("h3", { hasText: new RegExp(`^${escapeRegExp(title)}$`) }) })
    .locator(":scope > .site-stage--example");

/** Switch the page's theme (the docs site's switcher does the same through the library); "ocean" and "sunset" are added first. */
export async function setTheme(page, theme) {
  if (TEST_THEMES.includes(theme) && !(await page.evaluate((name) => window.vui.hasTheme(name), theme))) await useTestThemes(page);
  await page.evaluate((name) => window.vui.setTheme(name), theme);
}
const TEST_THEMES = ["ocean", "sunset"];

/** Add the two themes that only the tests define (tests/fixtures/test-themes.css): "ocean" (light) and "sunset" (dark). */
export async function useTestThemes(page) {
  await page.addStyleTag({ content: readFileSync(join(process.cwd(), "tests/fixtures/test-themes.css"), "utf8") });
  await page.evaluate(() => {
    window.vui.registerTheme("ocean", { label: "Ocean", category: "Tests" });
    window.vui.registerTheme("sunset", { label: "Sunset", category: "Tests" });
  });
}

/**
 * New page that records console errors/warnings and page errors in `page.problems`. Reduced motion unless a test asks otherwise, so that
 * geometry and colours are read in their final state; tests/e2e/motion.e2e.js covers the animations themselves.
 */
export async function newPage(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", ...options });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(90000);
  page.problems = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) page.problems.push(`${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => page.problems.push(`pageerror: ${e.message}`));
  return page;
}

/** WCAG contrast ratio between two `rgb(r, g, b)` strings. */
export function contrast(a, b) {
  const lum = (c) => {
    const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Nothing of a theme change is left: no snapshot animation of the engine now, and soon no animation at all. The page's own colour
 * fades (sidebar links, buttons) start with the new theme and may outlive it for a moment on a slow machine, so those are waited for.
 */
export async function expectThemeAtRest(page) {
  const engine = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith("::view-transition") || a.effect?.target?.classList?.contains("vui-theme-layer")).length);
  if (engine) throw new Error(`${engine} animations of the theme transition are still listed after it ended`);
  await page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 5000 });
}

/**
 * Remember a state that lasts only a moment (loading, "Saving…"). Looking for it after the click is a race: on a slow machine it is
 * over before the test looks. Call this before the action; the returned function tells whether `selector` (with `text`) was there.
 * @param {import("playwright-core").Locator} root an element that stays in the page
 */
export async function watch(root, selector, text = "") {
  const seen = await root.evaluateHandle((el, [css, words]) => {
    const record = { yes: false };
    const look = () => { if ([...el.querySelectorAll(css)].some((n) => n.textContent.includes(words))) record.yes = true; };
    new MutationObserver(look).observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    look();
    return record;
  }, [selector, text]);
  return () => seen.evaluate((record) => record.yes);
}

/**
 * Remember which elements animate from now on, whether by CSS or from script: an animation of 150 ms can be over before a test on a slow
 * machine looks for it. The returned function counts the animations started on elements that match `selector`.
 */
export async function recordAnimations(page) {
  await page.evaluate(() => {
    const started = (window.__animated = []);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function record(...args) { started.push(this); return animate.apply(this, args); };
    for (const type of ["transitionrun", "animationstart"]) document.addEventListener(type, (event) => started.push(event.target), true);
  });
  return (selector) => page.evaluate((css) => window.__animated.filter((el) => el.matches(css)).length, selector);
}

/** The share of a long list that this test file runs: every second entry (part-1.js, part-2.js set which). */
export const half = (list) => list.filter((_, i) => i % 2 === globalThis.e2ePart);
