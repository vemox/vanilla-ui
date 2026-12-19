import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, openComponent, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);

describe("Tabs in a real browser", () => {
  it("arrow keys move and select (skipping the disabled tab), the panel follows, lazy content appears, focus ring is visible", async () => {
    const page = await open("Tabs");
    const ex = example(page, "Settings tabs");
    const account = ex.getByRole("tab", { name: "Account" });
    await account.focus();
    await page.keyboard.press("ArrowRight");
    expect(await ex.getByRole("tab", { name: "Billing" }).getAttribute("aria-selected")).toBe("true");
    expect(await ex.getByRole("tabpanel").innerText()).toContain("Rendered lazily");
    await page.keyboard.press("ArrowRight"); // Team is disabled
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Audit log");
    expect(await ex.getByRole("tabpanel").innerText()).toBe("Recent activity.");
    expect(await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return [c.outlineStyle, c.outlineWidth]; })).toEqual(["solid", "2px"]);
    await page.keyboard.press("Home");
    expect(await ex.getByRole("tab", { name: "Account" }).getAttribute("aria-selected")).toBe("true");
    await page.screenshot({ path: "/tmp/shots/tabs.png" });
    expect(page.problems).toEqual([]);
  });

  it("the selected tab is the only one in the Tab order; Tab from it lands in the panel", async () => {
    const page = await open("Tabs");
    const ex = example(page, "Settings tabs");
    await ex.getByRole("tab", { name: "Audit log" }).click();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement.getAttribute("role"))).toBe("tabpanel");
  });

  it("manual activation: arrows only move focus, Space selects; vertical tabs use Up/Down", async () => {
    const page = await open("Tabs");
    const ex = example(page, "Manual activation, vertical");
    const overview = ex.getByRole("tab", { name: "Overview" });
    await overview.focus();
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("API");
    expect(await ex.getByRole("tab", { name: "API" }).getAttribute("aria-selected")).toBe("false");
    await page.keyboard.press("Space");
    expect(await ex.getByRole("tab", { name: "API" }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("Accordion in a real browser", () => {
  const height = (locator) => locator.evaluate((el) => el.getBoundingClientRect().height);
  it("opening animates the height and ends fully open; closing ends hidden; single mode closes the other item", async () => {
    const page = await open("Accordion", { reducedMotion: "no-preference" });
    const ex = example(page, "FAQ (single)");
    const ret = ex.getByRole("button", { name: "Can I return an item?" });
    const panel = ex.getByRole("region", { name: "Can I return an item?" });
    expect(await ex.getByRole("button", { name: "How long does shipping take?" }).getAttribute("aria-expanded")).toBe("true");
    await ret.click();
    await page.waitForTimeout(60);
    const midway = await height(panel);
    await page.waitForTimeout(400);
    const full = await height(panel);
    expect(full).toBeGreaterThan(20);
    expect(midway).toBeLessThan(full); // it really animated rather than jumping
    expect(await panel.evaluate((el) => el.style.overflow)).toBe("");
    await page.waitForTimeout(100);
    expect(await ex.getByRole("region", { name: "How long does shipping take?" }).isVisible()).toBe(false);
    await ret.click();
    await page.waitForTimeout(450);
    expect(await panel.isVisible()).toBe(false);
    expect(page.problems).toEqual([]);
  });

  it("the accordion and tabs fill their container instead of shrink-wrapping their content (regression: 250px-wide accordion)", async () => {
    const page = await open("Accordion");
    const [accordion, preview] = await example(page, "FAQ (single)").evaluate((el) => [el.querySelector("[data-vui=accordion]").getBoundingClientRect().width, (el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight))]);
    expect(accordion).toBeGreaterThan(preview - 60);
    const tabsPage = await open("Tabs");
    const [tabsWidth, tabsPreview] = await example(tabsPage, "Settings tabs").evaluate((el) => [el.querySelector("[data-vui=tabs]").getBoundingClientRect().width, (el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight))]);
    expect(tabsWidth).toBeGreaterThan(tabsPreview - 60);
  });

  it("reduced motion toggles instantly; the disabled header is skipped by arrows and cannot open", async () => {
    const page = await open("Accordion", { reducedMotion: "reduce" });
    const ex = example(page, "FAQ (single)");
    const ret = ex.getByRole("button", { name: "Can I return an item?" });
    await ret.click();
    expect(await ex.getByRole("region", { name: "Can I return an item?" }).isVisible()).toBe(true);
    await ret.focus();
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.textContent)).toContain("How long");
    const gift = ex.getByRole("button", { name: /Gift cards/ });
    expect(await gift.isDisabled()).toBe(true);
  });

  it("multiple mode keeps several panels open; headers keep a visible focus ring", async () => {
    const page = await open("Accordion");
    const ex = example(page, "Several open at once");
    await ex.getByRole("button", { name: "Section C" }).click();
    await page.waitForTimeout(400);
    for (const name of ["Section A", "Section B", "Section C"]) expect(await ex.getByRole("region", { name }).isVisible()).toBe(true);
    await ex.getByRole("button", { name: "Section A" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.waitForFunction(() => getComputedStyle(document.activeElement).outlineStyle === "solid");
    await page.screenshot({ path: "/tmp/shots/accordion.png" });
  });
});
