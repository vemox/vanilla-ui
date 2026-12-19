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
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const term = window.vui.Terminal({ title: "acme — deploy", height: "26rem", welcome: "Acme CLI. Type help.", commands: {
      version: { description: "Show the version", run: () => "\u001b[32m1.0.0\u001b[0m stable" },
      services: { description: "List services", run: () => [{ name: "api", status: "up", region: "eu" }, { name: "worker", status: "down", region: "us" }] },
      deploy: { description: "Deploy a service", usage: "deploy <name>", complete: () => ["api", "worker"], run: async ({ args, progress, writeLine, signal }) => {
        for (let i = 1; i <= 4 && !signal.aborted; i++) { progress(i / 4, args[0]); await sleep(30); }
        writeLine("done");
      } },
      tail: { description: "Follow the log", run: async function () {} },
      fail: () => { throw new Error("connection refused"); },
    } });
    term.register("tail", { description: "Follow the log", run: () => (async function* () { for (let i = 1; ; i++) { yield `line ${i}\n`; await sleep(20); } })() });
    term.style.margin = "1rem";
    term.style.width = "min(40rem, calc(100vw - 2rem))";
    document.body.replaceChildren(term, Object.assign(document.createElement("button"), { textContent: "after" }));
    window.term = term;
  });
  return page;
}
const run = async (page, line) => {
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
};

describe("Terminal in the browser", () => {
  it("takes commands from the keyboard, completes, streams and cancels", async () => {
    const page = await open();
    const term = page.locator(".vui-term");
    await term.locator(".vui-term__screen").click();
    await run(page, "version");
    await run(page, "services");
    await page.keyboard.type("dep");
    await page.keyboard.press("Tab");
    await page.keyboard.type("w");
    await page.keyboard.press("Tab");
    expect(await term.getByRole("textbox", { name: "Command" }).inputValue()).toBe("deploy worker ");
    await page.keyboard.press("Enter");
    await term.getByText("done", { exact: true }).waitFor();
    await run(page, "fail");
    await run(page, "tail");
    await term.getByText("line 5", { exact: true }).waitFor();
    expect(await term.getAttribute("data-running")).toBe("true");
    await page.keyboard.press("Control+c");
    const stopped = await term.locator(".vui-term__row").count();
    await page.waitForTimeout(150);
    expect(await term.locator(".vui-term__row").count()).toBe(stopped);
    await page.keyboard.type("de");
    await page.screenshot({ path: "/tmp/shots/terminal.png" });
    // the view follows the newest output
    expect(await page.evaluate(() => { const s = document.querySelector(".vui-term__screen"); return s.scrollHeight - s.scrollTop - s.clientHeight; })).toBeLessThan(4);
    await page.keyboard.press("Control+l");
    expect(await term.locator(".vui-term__row").count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
  it("places the block cursor at the caret, lets Tab leave an empty line and goes fullscreen", async () => {
    const page = await open();
    const input = page.getByRole("textbox", { name: "Command" });
    await input.focus();
    await page.keyboard.type("hello");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const gap = await page.evaluate(() => {
      const field = document.querySelector(".vui-term__input");
      const probe = document.createElement("span");
      probe.style.cssText = `font:${getComputedStyle(field).font};white-space:pre;position:absolute`;
      probe.textContent = "hel";
      document.querySelector(".vui-term").append(probe);
      const expected = field.getBoundingClientRect().left + probe.offsetWidth;
      probe.remove();
      return Math.abs(document.querySelector(".vui-term__cursor").getBoundingClientRect().left - expected);
    });
    expect(gap).toBeLessThan(2);
    await input.fill("");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("after");
    await page.getByRole("button", { name: "Fullscreen" }).click();
    await page.waitForFunction(() => document.fullscreenElement || document.querySelector(".vui-term[data-maximised]"));
    expect((await page.locator(".vui-term").boundingBox()).height).toBeGreaterThan(700);
    await page.getByRole("button", { name: "Exit fullscreen" }).click();
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.setViewportSize({ width: 360, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
});
