import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, gotoComponent, newPage, setTheme, start, recordAnimations } from "./helpers.js";

let env;
const stages = (page) => page.locator(".dk-example__stage[data-demo=example]");
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const TOKEN_PAIRS = [["text", "background", 4.5], ["text-muted", "surface", 4.5], ["text-muted", "background", 4.5], ["primary-fg", "primary", 4.5], ["primary", "background", 4.5],
  ["error", "background", 4.5], ["success", "background", 4.5], ["warning", "background", 4.5], ["info", "background", 4.5], ["text-inverse", "error", 4.5],
  ["neutral", "background", 3], ["border-strong", "background", 3], ["border-strong", "surface", 3],
  ["text-subtle", "background", 4.5], ["text-muted", "surface-elevated", 4.5], ["focus-ring", "background", 3], ["secondary-foreground", "secondary", 4.5], ["accent-foreground", "accent", 4.5],
  ["success-foreground", "success", 4.5], ["warning-foreground", "warning", 4.5], ["danger-foreground", "danger", 4.5], ["info-foreground", "info", 4.5]];

describe("foundation in a real browser", () => {
  it("the pages of the first examples render with zero console problems", async () => {
    const page = await newPage(env.browser);
    for (const name of ["ThemeToggle", "List"]) {
      await gotoComponent(page, env, name);
      await page.waitForTimeout(100);
    }
    expect(page.problems).toEqual([]);
  });

  it.each(["light", "dark", "nord", "midnight", "dracula", "solarized", "ocean", "sunset"])("theme %s: attributes switch and every token pair meets WCAG contrast", async (theme) => {
    const page = await newPage(env.browser, { colorScheme: "light" });
    await gotoComponent(page, env, "ThemeToggle");
    await setTheme(page, theme);
    await page.waitForTimeout(250);
    const colors = await page.evaluate((names) => {
      const probe = document.body.appendChild(document.createElement("div"));
      const out = Object.fromEntries(names.map((n) => { probe.style.color = `var(--vui-${n})`; return [n, getComputedStyle(probe).color]; }));
      probe.remove();
      return out;
    }, [...new Set(TOKEN_PAIRS.flat().filter((x) => typeof x === "string"))]);
    const failures = TOKEN_PAIRS.map(([fg, bg, min]) => [fg, bg, contrast(colors[fg], colors[bg]), min]).filter(([, , r, min]) => r < min);
    expect(failures).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme);
  });

  it("the [hidden] attribute hides elements even when they carry display utilities", async () => {
    const page = await newPage(env.browser);
    await gotoComponent(page, env, "ThemeToggle");
    const display = await page.evaluate(() => {
      const el = document.createElement("div");
      el.className = "vui-stack"; // display: flex from the components layer
      el.setAttribute("data-vui", "probe");
      el.textContent = "x";
      document.body.append(el);
      const shown = getComputedStyle(el).display;
      el.hidden = true;
      const hidden = getComputedStyle(el).display;
      el.remove();
      return { shown, hidden };
    });
    expect(display).toEqual({ shown: "flex", hidden: "none" });
  });

  it.each([["no-preference", true], ["reduce", false]])("animateChildren with reduced-motion=%s animates on add: %s", async (rm, animates) => {
    const page = await newPage(env.browser, { reducedMotion: rm });
    await gotoComponent(page, env, "List");
    const animated = await recordAnimations(page);
    await stages(page).getByRole("button", { name: "Add item" }).click();
    if (animates) await expect.poll(() => animated(".ex-list > *")).toBeGreaterThan(0);
    else { await page.waitForTimeout(150); expect(await animated(".ex-list > *")).toBe(0); }
  });

  it("the global animations switch stops animation", async () => {
    const page = await newPage(env.browser);
    await gotoComponent(page, env, "List");
    await page.evaluate(() => window.vui.setAnimationsEnabled(false)); // the library's global switch
    const animated = await recordAnimations(page);
    await stages(page).getByRole("button", { name: "Add item" }).click();
    await page.waitForTimeout(150);
    expect(await animated(".ex-list > *")).toBe(0);
  });

  it("adding and removing animated list items in rapid succession never throws (removal race)", async () => {
    // Removing an item while its enter animation is still running must be harmless.
    const page = await newPage(env.browser);
    await gotoComponent(page, env, "List");
    for (let i = 0; i < 6; i++) await stages(page).getByRole("button", { name: "Add item" }).click();
    for (let i = 0; i < 6; i++) { const remove = stages(page).getByRole("button", { name: /^Remove item/ }).first(); if (await remove.count()) await remove.click(); }
    for (let i = 0; i < 6; i++) { await stages(page).getByRole("button", { name: "Add item" }).click(); await stages(page).getByRole("button", { name: /^Remove item/ }).last().click(); }
    await page.waitForTimeout(600);
    expect(page.problems).toEqual([]);
  });
});
