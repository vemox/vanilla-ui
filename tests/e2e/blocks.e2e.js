import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gotoComponent, newPage, start } from "./helpers.js";

let env;
/** Every moved example on the open docs page (not its live preview, variants or recipes). */
const stages = (page) => page.locator(".dk-example__stage[data-demo=example]");
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (id, ready, options = {}) => {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, id);
  await page.waitForSelector(ready);
  return page;
};
const done = async (page) => {
  expect(page.problems).toEqual([]);
  await page.context().close();
};
const events = (page) => page.evaluate(() => document.querySelector('.dk-example__stage[data-demo=example] [data-vui="scheduler"]').getEvents());
const drag = async (page, from, dx, dy) => {
  const box = await from.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + 5 + dy, { steps: 8 });
  await page.mouse.up();
};

describe("scheduler in a browser", () => {
  it("drags an event to another day and time, and resizes it", async () => {
    const page = await open("Scheduler", ".vui-scheduler__event");
    const scheduler = stages(page).locator('[data-vui="scheduler"]').first();
    const planning = scheduler.locator('[data-id="1"]');
    const column = await scheduler.locator(".vui-scheduler__column").first().boundingBox();
    const hour = column.height / 10;
    await drag(page, planning, column.width, hour);
    expect((await events(page))[0]).toMatchObject({ start: "2026-03-03T10:00", end: "2026-03-03T11:30" });
    const handle = await planning.locator(".vui-scheduler__resize").boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + hour / 2, { steps: 5 });
    await page.mouse.up();
    expect((await events(page))[0]).toMatchObject({ start: "2026-03-03T10:00", end: "2026-03-03T12:00" });
    await planning.focus();
    await page.keyboard.press("Shift+ArrowUp");
    expect((await events(page))[0].start).toBe("2026-03-03T09:45");
    await done(page);
  });

  it("places events at their times, side by side when they overlap", async () => {
    const page = await open("Scheduler", ".vui-scheduler__event");
    const scheduler = stages(page).locator('[data-vui="scheduler"]').first();
    const column = await scheduler.locator(".vui-scheduler__column").nth(2).boundingBox();
    const [a, b] = [await scheduler.locator('[data-id="2"]').boundingBox(), await scheduler.locator('[data-id="3"]').boundingBox()];
    expect(Math.abs(a.y - (column.y + column.height * 0.3))).toBeLessThan(2);
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1);
    await scheduler.locator(".vui-scheduler__column").first().click({ position: { x: 10, y: column.height * 0.57 } });
    expect(await page.locator(".ex-output").textContent()).toBe("Selected 2026-03-02T13:30");
    await scheduler.locator('[data-view="month"]').click();
    await drag(page, scheduler.locator('[data-id="1"]'), 0, 110);
    expect((await events(page))[0].start).toBe("2026-03-09T09:00");
    await done(page);
  });

  it("fits a narrow screen by scrolling inside itself", async () => {
    const page = await open("Scheduler", ".vui-scheduler__event", { viewport: { width: 375, height: 800 } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await done(page);
  });
});

describe("media in a browser", () => {
  it("plays and seeks real audio", async () => {
    const page = await open("MediaPlayer", ".vui-player");
    await page.waitForFunction(() => document.querySelector(".dk-example__stage[data-demo=example] .vui-player audio").duration > 1.9);
    await stages(page).locator('[data-action="play"]').click();
    await page.waitForFunction(() => document.querySelector(".dk-example__stage[data-demo=example] .vui-player audio").currentTime > 0.2);
    await stages(page).locator('[data-action="play"]').click();
    expect(await page.evaluate(() => document.querySelector(".dk-example__stage[data-demo=example] .vui-player audio").paused)).toBe(true);
    await stages(page).locator(".vui-player__seek").focus();
    await page.keyboard.press("End");
    expect(await stages(page).locator(".vui-player__time").textContent()).toContain("0:02 / 0:02");
    await done(page);
  });

  it("previews files and walks through the gallery with the keyboard", async () => {
    const page = await open("FilePreview", ".vui-preview .vui-tok-keyword, .vui-preview code");
    expect(await stages(page).locator(".vui-preview").count()).toBe(2);
    await gotoComponent(page, env, "MediaGallery");
    const thumb = stages(page).locator(".vui-gallery__thumb").nth(1);
    await thumb.click();
    const image = page.locator("dialog[open] .vui-gallery__image");
    await image.waitFor();
    expect(await image.getAttribute("alt")).toBe("Green");
    await page.keyboard.press("ArrowRight");
    expect(await page.locator("dialog[open] .vui-gallery__image").getAttribute("alt")).toBe("Coral");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    expect(await page.evaluate(() => document.activeElement.getAttribute("data-index"))).toBe("1");
    await done(page);
  });
});

describe("filter and pivot in a browser", () => {
  it("filters the table while typing", async () => {
    const page = await open("FilterBuilder", ".vui-filter");
    const rows = page.locator(".dk-example__stage[data-demo=example] table tbody tr");
    expect(await rows.count()).toBe(2);
    await stages(page).locator(".vui-filter input").fill("250");
    expect(await rows.count()).toBe(1);
    await done(page);
  });
  it("collapses a pivot group", async () => {
    const page = await open("PivotTable", ".vui-pivot");
    const rows = stages(page).locator(".vui-pivot tbody tr");
    const before = await rows.count();
    await stages(page).locator(".vui-pivot__toggle").first().click();
    expect(await rows.count()).toBeLessThan(before);
    await done(page);
  });
});
