import process from "node:process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [first, second, out = "docs-kit-parity"] = process.argv.slice(2);
if (!first || !second) {
  console.error("node compare-sites.mjs <url of site one> <url of site two> [folder for the pictures]\nSet PLAYWRIGHT to the path of playwright-core when it is not installed here, and CHROME to a browser.");
  process.exit(2);
}
const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(resolve(process.env.PLAYWRIGHT)).href : "playwright-core");
const LIMIT = 0.001;
const NAMES = `.dk-brand, .dk-version, .dk-side { visibility: hidden !important }
.dk-foot { display: none !important }
.dk-nav .dk-link, .dk-tools > a { font-size: 0 !important; width: 5rem !important; padding: 0 !important }
.dk-nav .dk-link > * { display: none !important }`;
const DEMOS = `:is(.dk-stage__host, .dk-call__stage, .dk-gallery__stage, .dk-example__stage) > * { visibility: hidden !important }
:is(.dk-stage__box, .dk-call__stage, .dk-gallery__stage, .dk-example__stage) { background: #808080 !important }
.st-frames { background: #808080 !important }
.st-frames > *, .st-view__bar select { visibility: hidden !important }
.st-cards > * { border-block: 0 !important }
.st-nav__group[data-own], .st-cards > [data-own] { display: none !important }`;
const PAGES = [
  { id: "item", hash: "#/kit-fixture/item", ready: ".dk-title", parts: { header: ".dk-bar", sidebar: ".dk-side", title: ".dk-title", lead: ".dk-lead", button: ".dk-btn", demo: ".dk-demo", stage: ".dk-stage", field: ".dk-options__fields input", table: ".dk-table td", code: ".dk-code pre", rail: ".dk-rail a" } },
  { id: "landing", hash: "#/kit-fixture/landing", ready: ".dk-call", full: true, parts: { header: ".dk-bar", call: ".dk-call", slot: ".dk-slot", returns: ".dk-hero__returns", gallery: ".dk-gallery__grid", cell: ".dk-gallery__cell", band: ".dk-band", ruler: ".dk-ruler", primary: ".dk-btn" } },
  { id: "studio", hash: "#/studio", ready: ".st-bar", parts: { header: ".dk-bar", bar: ".st-bar", nav: ".st-nav", tab: ".st-nav button", panel: ".st-panel", field: ".st-panel input", primary: ".st-bar .dk-btn[data-primary]", view: ".st-view__bar", status: ".st-status" } },
];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, channel: process.env.CHROME ? undefined : "chrome", args: process.env.CHROME_ARGS?.split(" ") });
mkdirSync(out, { recursive: true });
let failed = false;

async function look(url, page_, width, scheme) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${url.replace(/#.*$/, "")}${page_.hash}`);
  await page.waitForSelector(page_.ready);
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: `${NAMES}\n${DEMOS}` });
  await page.waitForTimeout(700);
  const styles = await page.evaluate((parts) => Object.fromEntries(Object.entries(parts).map(([name, selector]) => {
    const el = document.querySelector(selector);
    if (!el) return [name, null];
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return [name, { ...Object.fromEntries([...style].filter((key) => !key.startsWith("--") && !/^(perspective-origin|transform-origin)$/.test(key)).map((key) => [key, style.getPropertyValue(key)])), left: box.left, top: box.top, box: `${box.width} x ${box.height}` }];
  })), page_.parts);
  const picture = await page.screenshot({ fullPage: Boolean(page_.full) });
  await context.close();
  return { styles, picture };
}

const bench = await (await browser.newContext()).newPage();
const differ = (a, b) => bench.evaluate(async ([one, two]) => {
  const read = async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const canvas = new OffscreenCanvas(image.width, image.height); const context = canvas.getContext("2d"); context.drawImage(image, 0, 0); return context.getImageData(0, 0, image.width, image.height); };
  const [x, y] = [await read(one), await read(two)];
  if (x.width !== y.width || x.height !== y.height) return 1;
  let count = 0;
  for (let i = 0; i < x.data.length; i += 4) if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 12) count += 1;
  return count / (x.data.length / 4);
}, [a.toString("base64"), b.toString("base64")]);

for (const page of PAGES) for (const width of [1440, 390]) for (const scheme of ["light", "dark"]) {
  const [one, two] = [await look(first, page, width, scheme), await look(second, page, width, scheme)];
  writeFileSync(join(out, `${page.id}-${width}-${scheme}-one.png`), one.picture);
  writeFileSync(join(out, `${page.id}-${width}-${scheme}-two.png`), two.picture);
  const share = await differ(one.picture, two.picture);
  const styles = Object.keys(page.parts).flatMap((name) => {
    const [a, b] = [one.styles[name], two.styles[name]];
    if (!a || !b) return [`${name}: not found`];
    return Object.keys(a).filter((key) => a[key] !== b[key]).map((key) => `${name}: ${key} is ${a[key]} and ${b[key]}`);
  });
  const good = share < LIMIT && !styles.length;
  failed ||= !good;
  console.log(`${good ? "same     " : "DIFFERENT"} ${page.id} ${width} ${scheme}: ${(share * 100).toFixed(3)} % of the pixels, ${styles.length} computed values`);
  for (const line of styles.slice(0, 12)) console.log(`          ${line}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
