import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(() => env.stop());

async function open(options = {}) {
  const page = await newPage(env.browser, { reducedMotion: "no-preference", ...options });
  await page.goto(env.url);
  await page.waitForFunction(() => window.vui);
  await page.evaluate(() => {
    window.vui.setTheme("light");
    const switcher = window.vui.ThemeSwitcher();
    const panel = document.createElement("main");
    panel.style.cssText = "padding:2rem;height:100vh;background:var(--vui-background);color:var(--vui-text)";
    panel.append(switcher, Object.assign(document.createElement("h2"), { textContent: "Theme transition" }), window.vui.Button({ label: "Primary action" }));
    document.body.replaceChildren(panel);
    document.body.style.margin = "0";
    window.switcher = switcher;
  });
  return page;
}
const state = (page) => page.evaluate(() => ({
  theme: document.documentElement.getAttribute("data-theme"), flag: document.documentElement.hasAttribute("data-vui-transition"),
  layers: document.querySelectorAll(".vui-theme-layer").length, animations: document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith("::view-transition")).length,
}));
/** Start a change and freeze every transition animation part-way through. */
const freeze = (page, options, at) => page.evaluate(async ([options, at]) => {
  const done = window.vui.transitionTheme("dark", options);
  let found = [];
  for (let i = 0; i < 100 && !found.length; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    found = document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith("::view-transition"));
  }
  for (const a of found) { a.pause(); a.currentTime = options.duration * at; }
  window.resume = () => { found.forEach((a) => a.finish()); return done; };
  return found.length;
}, [options, at]);

describe("theme transitions", () => {
  for (const id of ["circle", "circle-push", "anime-cut", "wipe", "fade"]) {
    it(`${id}: animates, shows both themes part-way and cleans up`, async () => {
      const page = await open();
      expect(await freeze(page, { transition: id, duration: 2000, origin: { x: 200, y: 120 } }, id === "anime-cut" ? 0.55 : 0.45)).toBeGreaterThan(0);
      await page.screenshot({ path: `/tmp/shots/theme-${id}.png` });
      await page.evaluate(() => window.resume());
      expect(await state(page)).toEqual({ theme: "dark", flag: false, layers: 0, animations: 0 });
      expect(page.problems).toEqual([]);
      await page.context().close();
    });
  }
  it("ends correctly after rapid clicks and a resize mid-way", async () => {
    const page = await open();
    for (const name of ["Dark", "Light", "Dark", "Light", "Dark"]) await page.getByRole("button", { name, exact: true }).click();
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-vui-transition"));
    expect(await state(page)).toEqual({ theme: "dark", flag: false, layers: 0, animations: 0 });
    expect(await page.locator('[data-value="dark"]').getAttribute("aria-pressed")).toBe("true");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
  it("does not disturb an open dialog", async () => {
    const page = await open();
    await page.evaluate(async () => {
      const dialog = window.vui.Modal({ title: "Stays open", children: "Content" });
      document.body.append(dialog);
      dialog.open();
      await window.vui.transitionTheme("dark", { transition: "circle", duration: 200 });
    });
    expect(await page.locator("dialog[open]").count()).toBe(1);
    await page.keyboard.press("Escape");
    expect(await page.locator("dialog[open]").count()).toBe(0);
    await page.context().close();
  });
  it("uses only a short fade with reduced motion, and a plain layer without the View Transition API", async () => {
    const page = await open({ reducedMotion: "reduce" });
    await freeze(page, { transition: "anime-cut", duration: 2000 }, 0.01);
    const durations = await page.evaluate(() => document.getAnimations().map((a) => a.effect.getTiming().duration));
    expect(Math.max(...durations)).toBeLessThanOrEqual(160);
    await page.evaluate(() => window.resume());
    await page.evaluate(async () => {
      document.startViewTransition = undefined;
      const done = window.vui.transitionTheme("light", { duration: 300 });
      window.seen = document.querySelectorAll(".vui-theme-layer").length;
      await done;
    });
    expect(await page.evaluate(() => window.seen)).toBe(1);
    expect(await state(page)).toEqual({ theme: "light", flag: false, layers: 0, animations: 0 });
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
});
