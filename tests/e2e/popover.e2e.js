import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const rect = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; });

describe("Popover in a real browser", () => {
  it("opens beside its trigger with focus inside; Escape closes it and returns focus to the trigger", async () => {
    const page = await open("Popover");
    const share = example(page, "Popover with a form").getByRole("button", { name: "Share" });
    await share.click();
    const panel = page.getByRole("dialog", { name: "Share this page" });
    await panel.waitFor();
    expect(await share.getAttribute("aria-expanded")).toBe("true");
    expect(await page.evaluate(() => document.activeElement.closest("[role=dialog]") !== null)).toBe(true);
    const [t, p] = [await rect(share), await rect(panel)];
    expect(Math.abs(p.top - (t.bottom + 8))).toBeLessThan(2); // 8px below the trigger
    expect(Math.abs(p.left - t.left)).toBeLessThan(2); // bottom-start
    await page.screenshot({ path: "/tmp/shots/popover.png" });
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Share");
    expect(page.problems).toEqual([]);
  });

  it("an outside click closes it; Tab out of the last control closes it and continues AFTER the trigger (not at the end of <body>)", async () => {
    const page = await open("Popover");
    const share = example(page, "Popover with a form").getByRole("button", { name: "Share" });
    await share.click();
    const panel = page.getByRole("dialog");
    await panel.waitFor();
    await page.mouse.click(5, 5);
    await panel.waitFor({ state: "hidden" });
    await share.click();
    await panel.waitFor();
    const expectedNext = await page.evaluate(() => {
      const tabbables = [...document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]")].filter((el) => el.tabIndex >= 0 && !el.closest("[role=dialog]") && !el.disabled && el.offsetParent !== null);
      const trigger = [...document.querySelectorAll("button")].find((b) => b.textContent === "Share");
      return tabbables[tabbables.indexOf(trigger) + 1].outerHTML.slice(0, 60);
    });
    await panel.getByRole("button", { name: "Send" }).focus();
    await page.keyboard.press("Tab");
    await panel.waitFor({ state: "hidden" });
    expect(await page.evaluate(() => document.activeElement.outerHTML.slice(0, 60))).toBe(expectedNext);
  });

  it("with no room below the trigger the panel flips above it and stays on screen", async () => {
    const page = await open("Popover");
    const share = example(page, "Popover with a form").getByRole("button", { name: "Share" });
    const bottom = await share.evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
    await page.setViewportSize({ width: 1280, height: Math.round(bottom + 40) });
    await page.evaluate(() => window.scrollTo(0, 0));
    await share.click();
    const panel = page.getByRole("dialog");
    await panel.waitFor();
    const [t, p] = [await rect(share), await rect(panel)];
    expect(p.bottom).toBeLessThanOrEqual(t.top + 1);
    expect(p.top).toBeGreaterThanOrEqual(0);
  });

  it("works INSIDE a modal: the panel lives in the dialog (top layer), is hit-testable above it, and Escape closes the popover before the modal", async () => {
    const page = await open("Tooltip");
    await page.evaluate(() => {
      const { Modal, Popover, Button } = window.vui;
      const pop = Popover({ trigger: Button({ label: "Menu" }), label: "Inner popover", content: "Inner content" });
      const modal = Modal({ title: "Outer", children: pop });
      document.querySelector("main").append(modal);
      modal.open();
    });
    const dialog = page.getByRole("dialog", { name: "Outer" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Menu" }).click();
    const inner = page.getByRole("dialog", { name: "Inner popover" });
    await inner.waitFor();
    expect(await inner.evaluate((el) => el.parentElement.closest("dialog") !== null)).toBe(true);
    expect(await inner.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(top && el.contains(top)); })).toBe(true);
    await page.keyboard.press("Escape");
    await inner.waitFor({ state: "hidden" });
    expect(await dialog.isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  });
});

describe("Tooltip in a real browser (WCAG 1.4.13)", () => {
  const ex = (page) => example(page, "Tooltips");
  it("hover shows it after the delay; the pointer can move ONTO the tooltip without it vanishing; leaving hides it", async () => {
    const page = await open("Tooltip");
    const del = ex(page).getByRole("button", { name: "Delete" });
    await del.hover();
    expect(await page.getByRole("tooltip").count()).toBe(0); // not before the delay
    const tip = page.getByRole("tooltip");
    await tip.waitFor({ timeout: 3000 });
    expect(await tip.innerText()).toBe("Delete this item");
    expect(await del.getAttribute("aria-describedby")).toBe(await tip.getAttribute("id"));
    const [t, p] = [await rect(del), await rect(tip)];
    expect(p.bottom).toBeLessThanOrEqual(t.top + 1); // placed above
    await page.screenshot({ path: "/tmp/shots/tooltip.png" });
    const box = await tip.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
    await page.waitForTimeout(500);
    expect(await tip.isVisible()).toBe(true); // hoverable
    await page.mouse.move(5, 5);
    await tip.waitFor({ state: "hidden" });
  });

  it("keyboard focus shows it immediately; Escape dismisses it WITHOUT moving focus; it is persistent otherwise", async () => {
    const page = await open("Tooltip");
    const save = ex(page).getByRole("button", { name: "Save" });
    await ex(page).getByRole("button", { name: "Delete" }).focus();
    await page.keyboard.press("Tab"); // keyboard-focus the second button
    const tip = page.getByRole("tooltip");
    await tip.waitFor({ timeout: 1000 });
    expect(await tip.innerText()).toBe("Save (Ctrl+S)");
    await page.waitForTimeout(1500);
    expect(await tip.isVisible()).toBe(true); // persistent
    await page.keyboard.press("Escape");
    await tip.waitFor({ state: "hidden" });
    expect(await save.evaluate((el) => el === document.activeElement)).toBe(true);
    expect(page.problems).toEqual([]);
  });

  it("tooltip text is readable in every theme (contrast >= 4.5)", async () => {
    const page = await open("Tooltip");
    for (const theme of ["light", "dark", "ocean", "sunset"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      await ex(page).getByRole("button", { name: "Delete" }).focus();
      await page.keyboard.press("Tab");
      const tip = page.getByRole("tooltip");
      await tip.waitFor({ timeout: 1500 });
      const [fg, bg] = await tip.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
      expect(contrast(fg, bg), theme).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press("Escape");
      await tip.waitFor({ state: "hidden" });
    }
  });
});
