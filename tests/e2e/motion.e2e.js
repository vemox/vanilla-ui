import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { componentUrl, gotoComponent, newPage, start, recordAnimations } from "./helpers.js";

let env;
/** Every moved example on the open docs page (not its live preview, variants or recipes). */
const stages = (page) => page.locator(".dk-example__stage[data-demo=example]");
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (route, options = {}) => {
  const page = await newPage(env.browser, { reducedMotion: "no-preference", ...options });
  await gotoComponent(page, env, route);
  await page.waitForSelector(".dk-example__stage[data-demo=example]");
  return page;
};
/** Wait until no finite animation or transition is running. */
const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect.getComputedTiming().iterations === Infinity));
const running = (locator) => locator.evaluate((el) => el.getAnimations().map((a) => a.transitionProperty ?? a.animationName).sort());
const hitTest = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });

describe("motion with no preference", () => {
  it("a modal animates in, settles with no transform, and a popup inside it is where it looks", async () => {
    const page = await open("Modal");
    const animated = await recordAnimations(page);
    await stages(page).getByRole("button", { name: "Open modal" }).click();
    const dialog = page.locator("dialog[open]");
    await expect.poll(() => animated("dialog")).toBeGreaterThan(0);
    await settle(page);
    expect(await dialog.evaluate((el) => [getComputedStyle(el).translate, getComputedStyle(el).scale, getComputedStyle(el).opacity])).toEqual(["none", "none", "1"]);
    await page.screenshot({ path: "/tmp/shots/open-modal.png" });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    expect(page.problems).toEqual([]);
  });

  it("menus and submenus enter, sit beside their parent item and are clickable", async () => {
    const page = await open("DropdownMenu");
    const trigger = page.getByRole("button", { name: "View options" });
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center" })); // room below, so the submenu need not move up
    await trigger.click();
    const share = page.getByRole("menuitem", { name: "Share" });
    await share.hover();
    const sub = page.getByRole("menu", { name: "Share" });
    await sub.waitFor();
    await settle(page);
    const [a, b] = [await share.boundingBox(), await sub.boundingBox()];
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 4);
    expect(Math.abs(b.y - a.y)).toBeLessThan(16);
    await page.screenshot({ path: "/tmp/shots/open-submenu.png" });
    expect(await hitTest(sub.getByRole("menuitem", { name: "Email" }))).toBe(true);
    await sub.getByRole("menuitem", { name: "Email" }).click();
    await page.getByRole("menu").first().waitFor({ state: "hidden" });
    expect(page.problems).toEqual([]);
  });

  it("a select with groups opens under its button", async () => {
    const page = await open("Select");
    await page.getByRole("combobox", { name: "Region" }).click();
    await page.getByRole("group", { name: "Asia" }).waitFor();
    await settle(page);
    await page.screenshot({ path: "/tmp/shots/open-select-groups.png" });
    await page.getByRole("listbox").getByRole("option", { name: "Japan" }).click();
    expect(await page.getByRole("combobox", { name: "Region" }).innerText()).toBe("Japan");
    expect(page.problems).toEqual([]);
  });

  it("the tab indicator travels to the new tab", async () => {
    const page = await open("Tabs");
    const list = page.getByRole("tablist").first();
    await settle(page);
    const read = () => list.evaluate((el) => el.style.getPropertyValue("--vui-ind-x"));
    const before = await read();
    await list.getByRole("tab").nth(1).click();
    await settle(page);
    expect(await read()).not.toBe(before);
    expect(page.problems).toEqual([]);
  });

  it("numbers count up to the value, and reveal content ends fully visible", async () => {
    const page = await open("AnimatedNumber");
    const shown = stages(page).locator(".vui-number [aria-hidden]").first();
    await expect.poll(() => shown.innerText()).toBe("$12,840");
    await stages(page).getByRole("button", { name: "Add a sale" }).click();
    await expect.poll(() => shown.innerText()).toBe("$14,090");
    await gotoComponent(page, env, "Reveal");
    const child = stages(page).locator(".vui-reveal > *").last();
    await child.scrollIntoViewIfNeeded();
    await expect.poll(() => child.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    expect(page.problems).toEqual([]);
  });

  it("the marquee moves until it is paused", async () => {
    const page = await open("Marquee");
    const track = stages(page).locator(".vui-marquee__track");
    const state = () => track.evaluate((el) => el.getAnimations()[0]?.playState);
    await expect.poll(state).toBe("running");
    await stages(page).getByRole("button", { name: /^Pause/ }).click();
    await page.mouse.move(0, 0);
    await expect.poll(state).toBe("paused");
    await gotoComponent(page, env, "FlipCard");
    const faces = stages(page).locator(".vui-flip__face");
    await stages(page).getByRole("button", { name: "Show details" }).click();
    await settle(page);
    expect(await faces.nth(1).evaluate((el) => el.inert)).toBe(false);
    await page.screenshot({ path: "/tmp/shots/open-flip.png", fullPage: true });
    expect(page.problems).toEqual([]);
  });

  it("async, hold and speed dial work with real input", async () => {
    const page = await open("AsyncButton");
    const save = stages(page).locator(".vui-async").first();
    const width = (await save.boundingBox()).width;
    await save.click();
    await expect.poll(() => save.getAttribute("data-state")).toBe("busy");
    expect((await save.boundingBox()).width).toBeCloseTo(width, 0);
    await expect.poll(() => save.getAttribute("data-state"), { timeout: 5000 }).toBe("done");

    await gotoComponent(page, env, "HoldButton");
    const hold = stages(page).getByRole("button", { name: "Delete project" });
    const box = await hold.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.screenshot({ path: "/tmp/shots/open-holding.png" });
    await page.mouse.up();
    expect(await stages(page).locator("output", { hasText: "Nothing deleted" }).count()).toBe(1);
    await page.mouse.down();
    await stages(page).locator("output", { hasText: "Project deleted" }).waitFor();
    await page.mouse.up();

    await gotoComponent(page, env, "SpeedDial");
    await stages(page).getByRole("button", { name: "Create" }).click();
    await settle(page);
    await page.screenshot({ path: "/tmp/shots/open-dial.png" });
    await stages(page).getByRole("button", { name: "Folder" }).click();
    expect(await stages(page).locator(".vui-dial__list").isHidden()).toBe(true);
    expect(page.problems).toEqual([]);
  });

  it("the bottom sheet can be dragged away, and the notification list opens", async () => {
    const page = await open("BottomSheet", { viewport: { width: 390, height: 780 } });
    await stages(page).getByRole("button", { name: "Open sheet" }).click();
    const sheet = page.locator("dialog[open]");
    await settle(page);
    expect(await sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom - window.innerHeight))).toBe(0);
    await page.screenshot({ path: "/tmp/shots/open-sheet.png" });
    // a short sheet is only as tall as its content
    expect((await sheet.boundingBox()).height).toBeLessThan(400);
    const handle = await stages(page).locator(".vui-sheet__handle").boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + 200, { steps: 4 });
    await page.mouse.up();
    await sheet.waitFor({ state: "hidden" });

    await gotoComponent(page, env, "NotificationCenter");
    await stages(page).getByRole("button", { name: /^Notifications/ }).click();
    await page.getByRole("button", { name: /Build passed/ }).waitFor();
    await settle(page);
    await page.screenshot({ path: "/tmp/shots/open-inbox.png" });
    expect(page.problems).toEqual([]);
  });

  it("confetti draws and removes itself", async () => {
    const page = await open("SuccessCheck");
    await page.getByRole("button", { name: "Celebrate", exact: true }).click();
    await page.locator("canvas.vui-confetti").waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: "/tmp/shots/open-confetti.png" });
    await page.locator("canvas.vui-confetti").waitFor({ state: "detached", timeout: 5000 });
    expect(page.problems).toEqual([]);
  });

  it("a Kanban card can be dragged by its grip with a finger", async () => {
    const page = await open("Kanban", { viewport: { width: 900, height: 900 }, hasTouch: true });
    const grip = stages(page).locator(".vui-kanban__grip").first();
    await grip.scrollIntoViewIfNeeded();
    expect(await grip.evaluate((el) => getComputedStyle(el).touchAction)).toBe("none");
    const card = await stages(page).locator("[data-card]").first().getAttribute("data-card");
    const from = await grip.boundingBox();
    const to = await stages(page).locator(".vui-kanban__column").nth(1).boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", from.x + from.width / 2, from.y + from.height / 2);
    for (let i = 1; i <= 8; i++) await touch("touchMove", from.x + ((to.x + to.width / 2 - from.x) * i) / 8, from.y + ((to.y + 60 - from.y) * i) / 8);
    await touch("touchEnd");
    await expect.poll(() => stages(page).locator(".vui-kanban__column").nth(1).locator(`[data-card="${card}"]`).count()).toBe(1);
    expect(page.problems).toEqual([]);
  });
});

describe("motion with reduced motion", () => {
  it("nothing loops or travels: durations are zero and the marquee stands still", async () => {
    const page = await open("Marquee", { reducedMotion: "reduce" });
    expect(await stages(page).locator(".vui-marquee__track").evaluate((el) => el.getAnimations().length)).toBe(0);
    expect(await stages(page).locator(".vui-marquee__copy").isVisible()).toBe(false);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("[data-vui]")).getPropertyValue("--vui-duration-spring").trim())).toMatch(/^0m?s$/);
    await page.goto(`${componentUrl(env, "Modal")}`);
    await stages(page).getByRole("button", { name: "Open modal" }).click();
    expect(await running(page.locator("dialog[open]"))).toEqual([]);
    expect(page.problems).toEqual([]);
  });
});
