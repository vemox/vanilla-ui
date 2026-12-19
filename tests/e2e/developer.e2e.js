import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

const picture = readFileSync(new URL("fixtures/picture.png", import.meta.url)).toString("base64");

let env;
beforeAll(async () => { env = await start(); });
afterAll(() => env.stop());

async function open(build, options = {}) {
  const page = await newPage(env.browser, options);
  await page.goto(env.url);
  await page.waitForFunction(() => window.vui);
  await page.evaluate(([data, source]) => {
    const png = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" });
    const host = document.createElement("div");
    host.style.cssText = "max-width:48rem;margin:1rem auto;padding:0 0.5rem";
    document.body.replaceChildren(host);
    window.thing = new Function("ui", "png", `return (${source})(ui, png)`)(window.vui, png);
    host.append(window.thing);
  }, [picture, build.toString()]);
  return page;
}
const narrow = { viewport: { width: 360, height: 800 }, hasTouch: true };
const fits = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
const clean = async (page) => {
  expect(page.problems).toEqual([]);
  await page.context().close();
};

describe("LogViewer in the browser", () => {
  const build = (ui) => ui.LogViewer({ label: "Server log", height: 260, entries: Array.from({ length: 5000 }, (_, i) => ({ time: 1700000000000 + i * 250, source: i % 3 ? "api" : "worker",
    level: i % 17 === 0 ? "error" : i % 7 === 0 ? "warn" : i % 5 === 0 ? "debug" : "info", message: `Request ${i} finished in ${(i * 37) % 900} ms`, data: i % 17 === 0 ? { status: 502, request: i } : undefined })) });
  it("virtualises, follows new entries until the reader scrolls up, and keyboard-selects", async () => {
    const page = await open(build);
    expect(await page.locator(".vui-log__row").count()).toBeLessThan(40);
    await page.getByText("Request 4999 finished").waitFor();
    await page.locator(".vui-virtual").hover();
    await page.mouse.wheel(0, -2000);
    await page.locator('[data-action="latest"]').waitFor();
    await page.evaluate(() => window.thing.append({ message: "newest entry" }));
    await page.waitForTimeout(100);
    expect(await page.getByText("newest entry").count()).toBe(0);
    await page.locator('[data-action="latest"]').click();
    await page.getByText("newest entry").waitFor();
    await page.locator(".vui-virtual").focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    expect(await page.locator(".vui-log__row[aria-current]").count()).toBe(1);
    await page.getByRole("searchbox").fill("status");
    await page.waitForFunction(() => window.thing.getVisibleEntries().length === 295);
    await page.locator(".vui-log__row").first().click();
    await page.screenshot({ path: "/tmp/shots/log.png", fullPage: true });
    await clean(page);
  });
  it("fits a phone", async () => {
    const page = await open(build, narrow);
    await fits(page);
    await clean(page);
  });
});

describe("EnvironmentVariableEditor and DataInspector in the browser", () => {
  const build = (ui) => {
    const stack = document.createElement("div");
    stack.style.cssText = "display:flex;flex-direction:column;gap:1.5rem";
    stack.append(
      ui.EnvironmentVariableEditor({ label: "Environment", variables: [{ key: "NODE_ENV", value: "production" }, { key: "API_TOKEN", value: "tok_live_123" }, { key: "DATABASE_URL", value: null }] }),
      ui.DataInspector({ label: "Response", editable: true, expandDepth: 2, data: { service: "api", replicas: 3, healthy: true, tags: ["edge", "eu"], limits: { cpu: "500m", memory: null } } }));
    return stack;
  };
  it("work by keyboard and keep secrets out of sight", async () => {
    const page = await open(build);
    expect(await page.getByLabel("Value of API_TOKEN").getAttribute("type")).toBe("password");
    await page.getByRole("button", { name: "Add variable" }).click();
    await page.keyboard.type("STRIPE_SECRET");
    await page.keyboard.press("Tab");
    await page.keyboard.type("abc");
    expect(await page.getByLabel("Value of STRIPE_SECRET").getAttribute("type")).toBe("password");
    expect(await page.getByLabel("Value of STRIPE_SECRET").inputValue()).toBe("abc");
    await page.getByRole("button", { name: "Edit replicas: 3" }).click();
    await page.keyboard.type("7");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Edit replicas: 7" }).waitFor();
    await page.locator(".vui-inspect__row", { hasText: "service" }).hover();
    await page.screenshot({ path: "/tmp/shots/env-inspect.png", fullPage: true });
    await clean(page);
  });
  it("fit a phone", async () => {
    const page = await open(build, narrow);
    await fits(page);
    await page.screenshot({ path: "/tmp/shots/env-phone.png", fullPage: true });
    await clean(page);
  });
});

describe("ImageCropper in the browser", () => {
  const build = (ui, png) => ui.ImageCropper({ label: "Avatar", src: png });
  const ready = (page) => page.waitForFunction(() => window.thing.getState().rect.width > 0);
  const size = (page) => page.evaluate(async () => {
    const bitmap = await createImageBitmap(await window.thing.toBlob());
    return [bitmap.width, bitmap.height];
  });

  it("drags, resizes, rotates and exports real pixels", async () => {
    const page = await open(build);
    await ready(page);
    expect(await size(page)).toEqual([640, 360]);
    await page.getByRole("button", { name: "1:1" }).click();
    expect(await size(page)).toEqual([360, 360]);
    const corner = await page.locator('[data-handle="se"]').boundingBox();
    await page.mouse.move(corner.x + 4, corner.y + 4);
    await page.mouse.down();
    await page.mouse.move(corner.x - 100, corner.y - 100, { steps: 6 });
    await page.mouse.up();
    const [w, h] = await size(page);
    expect(w).toBeLessThan(300);
    expect(Math.abs(w - h)).toBeLessThanOrEqual(1);
    const before = await page.evaluate(() => window.thing.getState().rect.x);
    await page.locator(".vui-crop__box").focus();
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => window.thing.getState().rect.x)).toBeGreaterThan(before);
    await page.getByRole("button", { name: "Free" }).click();
    await page.getByRole("button", { name: "Rotate right" }).click();
    expect(await size(page)).toEqual([360, 640]);
    await page.getByRole("button", { name: "Flip horizontally" }).click();
    await page.getByRole("button", { name: "1:1" }).click();
    await page.getByRole("slider", { name: "Zoom" }).fill("1.5");
    await page.screenshot({ path: "/tmp/shots/crop.png", fullPage: true });
    await clean(page);
  });
  it("turns the picture the way the button says, also after mirroring", async () => {
    const page = await open(build);
    await ready(page);
    // colour of one corner of the exported picture
    const corner = (fx, fy) => page.evaluate(async ([x, y]) => {
      const bitmap = await createImageBitmap(await window.thing.toBlob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context.drawImage(bitmap, 0, 0);
      return [...context.getImageData(Math.floor(x * (bitmap.width - 1)), Math.floor(y * (bitmap.height - 1)), 1, 1).data];
    }, [fx, fy]);
    await page.getByRole("button", { name: "Flip horizontally" }).click();
    const bottomLeft = await corner(0.02, 0.98);
    await page.getByRole("button", { name: "Rotate right" }).click();
    const topLeft = await corner(0.02, 0.02);
    expect(topLeft).toEqual(bottomLeft); // clockwise: bottom-left goes to top-left
    await clean(page);
  });
  it("fits a phone", async () => {
    const page = await open(build, narrow);
    await ready(page);
    await fits(page);
    await page.screenshot({ path: "/tmp/shots/crop-phone.png", fullPage: true });
    await clean(page);
  });
});

describe("components inside a flex row", () => {
  it("keep a usable width instead of collapsing", async () => {
    const page = await newPage(env.browser);
    await page.goto(env.url);
    await page.waitForFunction(() => window.vui);
    const widths = await page.evaluate((data) => {
      const ui = window.vui;
      const src = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" });
      const made = {
        LogViewer: () => ui.LogViewer({ label: "l" }), EnvironmentVariableEditor: () => ui.EnvironmentVariableEditor({ label: "e", variables: [{ name: "A", value: "1" }] }),
        MediaTimeline: () => ui.MediaTimeline({ label: "m", duration: 3, tracks: [{ id: "v", label: "V", items: [] }] }), Terminal: () => ui.Terminal({ label: "t" }), ImageCropper: () => ui.ImageCropper({ label: "i", src }), AudioPlayer: () => ui.AudioPlayer({ label: "a" }), VideoPlayer: () => ui.VideoPlayer({ label: "v" }),
      };
      return Object.fromEntries(Object.entries(made).map(([name, make]) => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:flex-start;width:700px";
        const node = make();
        row.append(node);
        document.body.replaceChildren(row);
        return [name, Math.round(node.getBoundingClientRect().width)];
      }));
    }, picture);
    for (const [name, width] of Object.entries(widths)) expect(width, name).toBeGreaterThan(600);
    await clean(page);
  });
});
