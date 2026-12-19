import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(() => env.stop());

async function open(options = {}) {
  const page = await newPage(env.browser, options);
  await page.goto(env.url);
  await page.waitForFunction(() => window.vui);
  await page.evaluate(() => {
    document.body.replaceChildren();
    const bar = window.vui.Sidebar({ label: "Project", persistKey: null, mobileQuery: "(max-width: 40rem)", header: "Acme", footer: "v2.0", items: [
      { id: "dash", label: "Dashboard", icon: "layout-dashboard", href: "#dash", description: "Overview" },
      { id: "dev", label: "Development", icon: "code", children: [
        { id: "projects", label: "Projects", icon: "folder", children: [{ id: "active", label: "Active projects", href: "#active", status: "success" }, { id: "old", label: "Archive", href: "#old", count: 7 }] },
        { id: "repos", label: "Repositories", href: "#repos", badge: "new" },
      ] },
      { id: "settings", label: "Settings", icon: "settings", href: "#settings" },
    ] });
    bar.style.height = "560px";
    const header = document.createElement("header");
    header.append(bar.trigger);
    document.body.append(header, bar);
    window.bar = bar;
  });
  return page;
}
const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));

describe("Sidebar in the browser", () => {
  it("grows and shrinks nested groups, keeping closed ones out of the Tab order", async () => {
    const page = await open();
    const bar = page.locator("nav.vui-sidebar");
    const region = page.locator('[data-id="dev"] + .vui-sidebar__region');
    expect((await region.boundingBox()).height).toBe(0);
    await bar.getByRole("button", { name: /Development/ }).click();
    await bar.getByRole("button", { name: /Projects/ }).click();
    await settle(page);
    expect((await region.boundingBox()).height).toBeGreaterThan(100);
    await page.screenshot({ path: "/tmp/shots/sidebar.png" });
    for (let i = 0; i < 6; i++) await bar.getByRole("button", { name: /Development/ }).click();
    await settle(page);
    expect((await region.boundingBox()).height).toBeGreaterThan(100);
    await bar.getByRole("button", { name: /Development/ }).click();
    await bar.getByRole("button", { name: /Development/ }).focus();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement.dataset.id)).toBe("settings");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
  it("becomes a rail with tooltips and fly-outs", async () => {
    const page = await open();
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await settle(page);
    expect((await page.locator("nav.vui-sidebar").boundingBox()).width).toBe(64);
    await page.locator('[data-id="settings"]').hover();
    await page.locator(".vui-sidebar__tip").waitFor({ state: "visible" });
    await page.locator('[data-id="dev"]').click();
    const flyout = page.locator(".vui-sidebar-flyout");
    await flyout.getByRole("button", { name: /Projects/ }).click();
    await settle(page);
    await page.screenshot({ path: "/tmp/shots/sidebar-rail.png" });
    const [rail, panel] = [await page.locator("nav.vui-sidebar").boundingBox(), await flyout.boundingBox()];
    expect(panel.x).toBeGreaterThanOrEqual(rail.x + 40);
    await page.mouse.click(700, 500);
    expect(await flyout.count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
  it("is an off-canvas dialog on a phone, with focus returned to its button", async () => {
    const page = await open({ viewport: { width: 390, height: 760 }, hasTouch: true });
    const trigger = page.getByRole("button", { name: "Open navigation" });
    expect(await page.locator("nav.vui-sidebar").isVisible()).toBe(false);
    await trigger.click();
    const drawer = page.locator("dialog.vui-sidebar-drawer");
    await drawer.waitFor({ state: "visible" });
    await settle(page);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    await page.screenshot({ path: "/tmp/shots/sidebar-phone.png" });
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    // the dialog is hidden at once, but its `close` event (which unlocks scrolling) fires in a later task
    await page.waitForFunction(() => document.body.style.overflow === "" && document.activeElement.className === "vui-sidebar-trigger");
    await trigger.click();
    await drawer.getByRole("link", { name: /Settings/ }).click();
    await drawer.waitFor({ state: "hidden" });
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.locator("nav.vui-sidebar").waitFor({ state: "visible" });
    expect(await page.locator("nav.vui-sidebar .vui-sidebar__item").count()).toBeGreaterThan(5);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
});
