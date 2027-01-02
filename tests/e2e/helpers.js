import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";
import { humanize, kebab } from "../../site/app/catalog.js";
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
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", json: "application/json", md: "text/markdown" };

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

/** The stage of an example from site/meta/examples.js; the page also shows variants and recipes. */
const EXAMPLE = ".dk-example__stage[data-demo=example]";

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
  await page.waitForFunction(([title, selector, count]) => document.querySelector("main h1")?.textContent === title && document.querySelectorAll(selector).length === count, [humanize(name), EXAMPLE, EXAMPLES[name]?.length ?? 0]);
  if (!EXAMPLES[name]?.length) return;
  // bring the examples to the top of the window, below the sticky bar, as a reader scrolling to them would
  await page.evaluate(() => {
    const example = document.querySelector(".dk-example__stage[data-demo=example]").closest(".dk-example");
    const bar = document.querySelector(".dk-bar")?.getBoundingClientRect().bottom ?? 0;
    window.scrollTo(0, window.scrollY + example.getBoundingClientRect().top - bar - 16);
  });
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What the example titled `title` on the open page rendered: its stage, without the heading, "Run again" and the code. */
export const exampleOf = (page, title) =>
  page.locator(".dk-example", { has: page.locator("h3", { hasText: new RegExp(`^${escapeRegExp(title)}$`) }) }).locator(EXAMPLE);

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

/** The styles the package ships. The docs site puts its own colours, corners and fonts on top; component tests check what users get. */
const LIBRARY_LOOK = ["tokens", "light", "dark", "nord", "midnight", "dracula", "solarized"].map((name) => readFileSync(join(process.cwd(), `src/themes/${name}.css`), "utf8")).join("\n");

const wearLibraryLook = (css) => {
  const strip = (node) => {
    if (!node.matches?.(".dk-stage__host, .dk-call__stage, .dk-gallery__stage, .dk-example__stage, .dk-bench__host, .dk-hero__host, .dk-palette__stage, body > [data-vui]")) return;
    for (const name of [...node.style]) if (name.startsWith("--vui-")) node.style.removeProperty(name);
  };
  new MutationObserver((records) => {
    for (const record of records) strip(record.target);
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] });
  new MutationObserver((_, watch) => {
    const sheet = document.querySelector('link[href$="site.css"]');
    if (!sheet) return;
    watch.disconnect();
    sheet.after(Object.assign(document.createElement("style"), { textContent: css }));
  }).observe(document, { childList: true, subtree: true });
};

/** Examples are drawn when they come near the window. Tests look at all of them, wherever the page is scrolled to. */
const drawEveryExample = () => {
  const Observer = window.IntersectionObserver;
  window.IntersectionObserver = class extends Observer {
    constructor(run, options = {}) { super(run, options.rootMargin === "300px" ? { ...options, rootMargin: "1000000px" } : options); }
  };
};

/**
 * New page that records console errors/warnings and page errors in `page.problems`. Reduced motion unless a test asks otherwise, so that
 * geometry and colours are read in their final state; tests/e2e/motion.e2e.js covers the animations themselves. `look: "site"` keeps
 * the colours of the docs site.
 */
export async function newPage(browser, { look = "library", ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", ...options });
  const page = await context.newPage();
  await page.addInitScript(drawEveryExample);
  if (look === "library") await page.addInitScript(wearLibraryLook, LIBRARY_LOOK);
  page.setDefaultNavigationTimeout(90000);
  page.problems = [];
  const unusedFont = (text) => look === "library" && /woff2 was preloaded using link preload but not used/.test(text);
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !unusedFont(m.text())) page.problems.push(`${m.type()}: ${m.text()}`); });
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
