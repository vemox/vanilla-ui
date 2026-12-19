import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const rect = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; });
const focusedText = (page) => page.evaluate(() => document.activeElement.textContent.replace(/E$/, "").trim());

describe("DropdownMenu in a real browser", () => {
  const ex = (page) => example(page, "Dropdown menu");
  it("opens on click with the first enabled item focused; arrows skip the disabled item; Enter selects, closes, and returns focus to the trigger", async () => {
    const page = await open("DropdownMenu");
    const trigger = ex(page).getByRole("button", { name: "Actions" });
    await trigger.click();
    const menu = page.getByRole("menu", { name: "Actions" });
    await menu.waitFor();
    expect(await trigger.getAttribute("aria-expanded")).toBe("true");
    expect(await focusedText(page)).toBe("Edit");
    await page.keyboard.press("ArrowDown");
    expect(await focusedText(page)).toBe("Delete"); // "Copy link" is disabled
    await page.screenshot({ path: "/tmp/shots/menu.png" });
    await page.keyboard.press("Enter");
    await menu.waitFor({ state: "hidden" });
    expect(await ex(page).locator(".ex-output").innerText()).toBe("Selected: Delete");
    expect(await trigger.evaluate((el) => el === document.activeElement)).toBe(true);
    expect(page.problems).toEqual([]);
  });

  it("ArrowDown on the trigger opens it; typeahead jumps; Escape closes and returns focus; the pointer moves the highlight", async () => {
    const page = await open("DropdownMenu");
    const trigger = ex(page).getByRole("button", { name: "Actions" });
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu");
    await menu.waitFor();
    await page.keyboard.press("d");
    expect(await focusedText(page)).toBe("Delete");
    await menu.getByRole("menuitem", { name: "Edit" }).hover();
    expect(await focusedText(page)).toBe("Edit");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    expect(await trigger.evaluate((el) => el === document.activeElement)).toBe(true);
  });

  it("Tab closes it and continues from the trigger (the next focusable AFTER it, not the end of the page)", async () => {
    const page = await open("DropdownMenu");
    const trigger = ex(page).getByRole("button", { name: "Actions" });
    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("Tab");
    await page.getByRole("menu").waitFor({ state: "hidden" });
    // the next focusable after the trigger is in the same example (its code block), not the end of the page
    expect(await page.evaluate(() => document.activeElement.closest(".site-example") !== null)).toBe(true);
  });

  it("near the bottom edge the menu flips above the trigger and stays on screen", async () => {
    const page = await open("DropdownMenu");
    const trigger = ex(page).getByRole("button", { name: "Actions" });
    const bottom = await trigger.evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
    await page.setViewportSize({ width: 1280, height: Math.round(bottom + 40) });
    await page.evaluate(() => window.scrollTo(0, 0));
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    const [t, m] = [await rect(trigger), await rect(menu)];
    expect(m.bottom).toBeLessThanOrEqual(t.top + 1);
    expect(m.top).toBeGreaterThanOrEqual(0);
  });

  it("the destructive item's text meets contrast on the panel in light and dark themes", async () => {
    const page = await open("DropdownMenu");
    for (const theme of ["light", "dark"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      await ex(page).getByRole("button", { name: "Actions" }).click();
      const menu = page.getByRole("menu");
      await menu.waitFor();
      const [fg, bg] = await menu.getByRole("menuitem", { name: "Delete" }).evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el.parentElement).backgroundColor]);
      expect(contrast(fg, bg), theme).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "hidden" });
    }
  });

  it("inside a modal the menu is portaled into the dialog and Escape closes the menu before the modal", async () => {
    const page = await open("DropdownMenu");
    await page.evaluate(() => {
      const { Modal, DropdownMenu, Button } = window.vui;
      const menu = DropdownMenu({ trigger: Button({ label: "Inner menu" }), items: [{ id: "a", label: "Alpha" }] });
      const modal = Modal({ title: "Host", children: menu });
      document.querySelector("main").append(modal);
      modal.open();
    });
    const dialog = page.getByRole("dialog", { name: "Host" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Inner menu" }).click();
    const menu = page.getByRole("menu", { name: "Inner menu" });
    await menu.waitFor();
    expect(await menu.evaluate((el) => el.closest("dialog") !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    expect(await dialog.isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  });
});

describe("OverflowMenu, SplitButton and ContextMenu in a real browser", () => {
  it("the split button's two halves are visually joined, the main half acts, the chevron opens the menu", async () => {
    const page = await open("OverflowMenu");
    const ex = example(page, "Overflow menu and split button");
    const group = ex.getByRole("group", { name: "Save" });
    const radii = await group.locator("button").evaluateAll((bs) => bs.map((b) => { const c = getComputedStyle(b); return [c.borderTopLeftRadius, c.borderTopRightRadius]; }));
    expect(radii).toEqual([["9px", "0px"], ["0px", "9px"]]);
    await group.getByRole("button", { name: "Save", exact: true }).click();
    await group.getByRole("button", { name: "More options" }).click();
    const menu = page.getByRole("menu", { name: "More options" });
    await menu.waitFor();
    expect(await menu.getByRole("menuitem").allInnerTexts()).toEqual(["Save as draft", "Save a copy"]);
    await page.screenshot({ path: "/tmp/shots/split-button.png" });
    await page.keyboard.press("Escape");
    expect(await ex.getByRole("button", { name: "Row actions" }).getAttribute("aria-haspopup")).toBe("menu");
    expect(page.problems).toEqual([]); // the main button's example handler must not throw
  });

  it("right click opens the context menu AT the pointer and suppresses the browser's own menu; Escape closes it", async () => {
    const page = await open("ContextMenu");
    const area = example(page, "Context menu").locator(".ex-context");
    await area.scrollIntoViewIfNeeded();
    const box = await area.boundingBox();
    const [x, y] = [box.x + 60, box.y + 40];
    await page.mouse.click(x, y, { button: "right" });
    const menu = page.getByRole("menu", { name: "File actions" });
    await menu.waitFor();
    const m = await rect(menu);
    expect(Math.abs(m.left - x)).toBeLessThan(4);
    expect(Math.abs(m.top - (y + 2))).toBeLessThan(4);
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Open");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
  });

  it("keyboard users get the context menu too: the Menu key on the focused target opens it", async () => {
    const page = await open("ContextMenu");
    const area = example(page, "Context menu").locator(".ex-context");
    await area.focus();
    await page.keyboard.press("ContextMenu");
    const menu = page.getByRole("menu", { name: "File actions" });
    await menu.waitFor({ timeout: 2000 });
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Rename");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    expect(page.problems).toEqual([]);
  });
});
