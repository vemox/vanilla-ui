import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { componentUrl, exampleOf, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const rect = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; });
// Put the trigger near the bottom edge by making the viewport end just below it (scrolling cannot: the trigger is near the top of a short page).
const squeezeViewportBelow = async (page, locator, below = 40) => {
  const bottom = await locator.evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
  await page.setViewportSize({ width: 1280, height: Math.round(bottom + below) });
  await page.evaluate(() => window.scrollTo(0, 0));
};

describe("RadioGroup in a real browser", () => {
  it("native arrow keys select and skip the disabled option; required validation shows an error and clears when chosen", async () => {
    const page = await open("RadioGroup");
    const ex = example(page, "Radio group with validation");
    await ex.getByRole("button", { name: "Validate" }).click();
    expect(await ex.locator("[role=radiogroup]").getAttribute("aria-invalid")).toBe("true");
    await ex.getByLabel("Small").click();
    expect(await ex.locator("[role=radiogroup]").getAttribute("aria-invalid")).toBeNull();
    await page.keyboard.press("ArrowDown");
    expect(await ex.getByLabel("Medium").isChecked()).toBe(true);
    await page.keyboard.press("ArrowDown"); // Large is disabled -> wraps to Small
    expect(await ex.getByLabel("Small").isChecked()).toBe(true);
    await page.screenshot({ path: "/tmp/shots/radio.png" });
    expect(page.problems).toEqual([]);
  });
});

describe("Select in a real browser", () => {
  const ex = (page) => example(page, "Native and custom");
  it("keyboard: Down opens, the active option is tracked by aria-activedescendant, disabled is skipped, Enter selects, the form value updates", async () => {
    const page = await open("NativeSelect");
    const combo = ex(page).getByRole("combobox", { name: /Colour \(custom\)/ });
    await combo.focus();
    await page.keyboard.press("ArrowDown");
    expect(await combo.getAttribute("aria-expanded")).toBe("true");
    const label = async () => page.evaluate((id) => document.getElementById(id)?.textContent.replace("✓", ""), await combo.getAttribute("aria-activedescendant"));
    expect(await label()).toBe("Red");
    await page.keyboard.press("ArrowDown");
    expect(await label()).toBe("Blue"); // Green is disabled
    await page.screenshot({ path: "/tmp/shots/select-open.png" });
    await page.keyboard.press("Enter");
    expect(await combo.innerText()).toBe("Blue");
    expect(await combo.getAttribute("aria-expanded")).toBe("false");
    expect(await page.evaluate(() => document.activeElement.getAttribute("role"))).toBe("combobox");
    expect(await ex(page).locator("input[type=hidden]").inputValue()).toBe("blue");
  });

  it("typeahead selects while closed; clicking an option selects; the list is at least as wide as the trigger", async () => {
    const page = await open("NativeSelect");
    const combo = ex(page).getByRole("combobox", { name: /Colour \(custom\)/ });
    await combo.focus();
    await page.keyboard.press("b");
    expect(await combo.innerText()).toBe("Blue");
    await combo.click();
    const list = page.getByRole("listbox");
    const [c, l] = [await rect(combo), await rect(list)];
    expect(Math.round(l.width)).toBeGreaterThanOrEqual(Math.round(c.width));
    await list.getByRole("option", { name: "Black" }).click(); // scoped: the native <select> also has an option named Black
    expect(await combo.innerText()).toBe("Black");
  });

  it("near the bottom of the viewport the list flips above the trigger and never overflows the screen", async () => {
    const page = await open("NativeSelect");
    const combo = ex(page).getByRole("combobox", { name: /Colour \(custom\)/ });
    await squeezeViewportBelow(page, combo);
    await combo.click();
    const list = page.getByRole("listbox");
    await list.waitFor();
    const [c, l] = [await rect(combo), await rect(list)];
    expect(l.bottom).toBeLessThanOrEqual(c.top + 1);
    expect(l.top).toBeGreaterThanOrEqual(0);
  });

  it("required validation shows after blur and clears after choosing; Escape closes without choosing", async () => {
    const page = await open("NativeSelect");
    const combo = ex(page).getByRole("combobox", { name: /Colour \(custom\)/ });
    await combo.focus();
    await combo.blur();
    expect(await combo.getAttribute("aria-invalid")).toBe("true");
    await combo.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    expect(await combo.getAttribute("aria-expanded")).toBe("false");
    expect(await combo.innerText()).toBe("Select…");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect(await combo.getAttribute("aria-invalid")).toBeNull();
  });

  it("NativeSelect is a real <select> without browser chrome (single border) and picking works", async () => {
    const page = await open("NativeSelect");
    const native = ex(page).locator("select");
    await native.selectOption("blue");
    expect(await native.inputValue()).toBe("blue");
    expect(await native.evaluate((e) => [getComputedStyle(e).appearance, getComputedStyle(e).borderTopWidth])).toEqual(["none", "0px"]);
    expect(page.problems).toEqual([]);
  });

  it("the open list is readable in dark theme (screenshot) and leaves no popup behind when navigating away", async () => {
    const page = await open("NativeSelect");
    await setTheme(page, "dark");
    await ex(page).getByRole("combobox", { name: /Colour \(custom\)/ }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: "/tmp/shots/select-dark.png" });
    await page.goto(`${componentUrl(env, "Button")}`);
    await page.waitForSelector("main h1");
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.querySelectorAll("body > [role=listbox]").length)).toBe(0);
  });
});
