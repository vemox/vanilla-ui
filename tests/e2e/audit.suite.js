/**
 * Accessibility and health audit of every documentation page that shows the examples of site/meta/examples.js: clean console,
 * no duplicate ids, ARIA references resolve, every control has a name, the examples' text contrast >= 4.5:1 (3:1 large) in
 * every theme, no horizontal overflow at 360px.
 * A focused home-grown check, not a replacement for axe or a screen-reader pass.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXAMPLES } from "../../site/meta/examples.js";
import { gotoComponent, newPage, setTheme, start, half } from "./helpers.js";

const ids = Object.keys(EXAMPLES);
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

function structure() {
  const problems = [];
  const seen = new Set();
  for (const el of document.querySelectorAll("[id]")) {
    if (seen.has(el.id)) problems.push(`duplicate id ${el.id}`);
    seen.add(el.id);
  }
  for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls", "aria-activedescendant"]) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      if (el.closest("dialog:not([open])")) continue;
      if (attr === "aria-controls" && el.getAttribute("aria-expanded") === "false") continue; // popups mount on first open
      for (const ref of el.getAttribute(attr).split(/\s+/)) if (!document.getElementById(ref)) problems.push(`${attr} -> missing ${ref}`);
    }
  }
  const controls = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=textbox], [role=separator][tabindex], [role=region][tabindex], [role=listbox]";
  for (const el of document.querySelectorAll(controls)) {
    if (el.closest("[hidden], dialog:not([open])") || !el.getClientRects().length) continue;
    const labelled = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((i) => document.getElementById(i)?.textContent ?? "").join("");
    const name = el.getAttribute("aria-label") || labelled || [...(el.labels ?? [])].map((l) => l.textContent).join("") || (/^(BUTTON|A|SUMMARY)$/.test(el.tagName) ? el.textContent || el.querySelector("img")?.alt : "") || el.title;
    if (!String(name).trim()) problems.push(`no accessible name: ${el.outerHTML.slice(0, 120)}`);
  }
  return problems;
}

function contrastProblems() {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]));
  const lum = (c) => c.slice(0, 3).map((v) => v / 255).map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const background = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const colour = rgba(getComputedStyle(node).backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] >= 0.99) break;
    }
    return layers.reverse().reduce((under, layer) => over(layer, under), rgba(getComputedStyle(document.body).backgroundColor).slice(0, 3));
  };
  const problems = [];
  const texts = [...document.querySelectorAll(".dk-example__stage[data-demo=example]")].flatMap((stage) => {
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    const out = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) out.push(node);
    return out;
  });
  for (const node of texts) {
    const el = node.parentElement;
    if (!node.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (el.closest("[aria-hidden=true], :disabled, [aria-disabled=true], option, .ui\\:sr-only, [data-disabled=true]")) continue;
    if (el.getBoundingClientRect().width <= 1) continue;
    const style = getComputedStyle(el);
    const size = parseFloat(style.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    const bg = background(el);
    const [hi, lo] = [lum(over(rgba(style.color), bg)), lum(bg)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < need - 0.05) problems.push(`${ratio.toFixed(2)} "${node.textContent.trim().slice(0, 40)}" <${el.tagName.toLowerCase()} class="${el.className}">`);
  }
  return [...new Set(problems)];
}

/** Every theme: the two built-in ones, the four that ship as optional CSS and the two that only the tests define. */
const THEMES = ["light", "dark", "nord", "midnight", "dracula", "solarized", "ocean", "sunset"];

describe("every documentation page with examples", () => {
  it.each(half(ids))("%s: clean console, names and references, contrast in every theme, fits 360px", async (id) => {
    const page = await newPage(env.browser, { reducedMotion: "reduce" });
    await gotoComponent(page, env, id);
    const found = { structure: await page.evaluate(structure) };
    for (const theme of THEMES) {
      await setTheme(page, theme);
      found[theme] = await page.evaluate(contrastProblems);
    }
    await setTheme(page, "light");
    await page.screenshot({ path: `/tmp/shots/page-${id}.png`, fullPage: true });
    await page.setViewportSize({ width: 360, height: 780 });
    found.overflow = await page.evaluate(() => (document.documentElement.scrollWidth > 361 ? [...document.querySelectorAll("main *")].filter((el) => el.getBoundingClientRect().right > 361 && !el.closest("pre, table, .dk-stage__host *:is([role=region])")).slice(0, 4).map((el) => `${el.tagName}.${el.className}`) : []));
    await page.screenshot({ path: `/tmp/shots/mobile-${id}.png`, fullPage: true });
    found.console = page.problems;
    await page.context().close();
    expect(found).toEqual({ structure: [], ...Object.fromEntries(THEMES.map((t) => [t, []])), overflow: [], console: [] });
  });
});
