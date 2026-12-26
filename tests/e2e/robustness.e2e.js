import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

let env;
let page;
beforeAll(async () => {
  env = await start();
  page = await newPage(env.browser);
  await page.goto(`${env.url}/#/guides/install`);
  await page.waitForSelector("main h1");
});
afterAll(async () => { await env.stop(); });

const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent.trim() || document.activeElement?.tagName);

describe("dialogs that close and go in one step", () => {
  const run = (steps) => page.evaluate(async (names) => {
    const opener = document.createElement("button");
    opener.textContent = "Opener";
    document.body.append(opener);
    opener.focus();
    const closed = [];
    const dialog = window.vui.Modal({ title: "Probe", children: "Text", onClose: (reason) => closed.push(reason) });
    dialog.open();
    for (const name of names) dialog[name]();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const state = { scroll: getComputedStyle(document.body).overflow, open: dialog.isOpen(), closed, focus: document.activeElement.textContent };
    dialog.close();
    await new Promise((resolve) => setTimeout(resolve, 100));
    state.after = getComputedStyle(document.body).overflow;
    dialog.destroy();
    opener.remove();
    return state;
  }, steps);

  it("the page scrolls again and the focus is back after close() and destroy()", async () => {
    expect(await run(["close", "destroy"])).toEqual({ scroll: "visible", open: false, closed: ["api"], focus: "Opener", after: "visible" });
    expect(await run(["destroy"])).toEqual({ scroll: "visible", open: false, closed: [], focus: "Opener", after: "visible" });
  });

  it("close() and open() leave one open dialog that locks the page once", async () => {
    const state = await run(["close", "open"]);
    expect({ scroll: state.scroll, open: state.open, closed: state.closed[0], after: state.after }).toEqual({ scroll: "hidden", open: true, closed: "api", after: "visible" });
  });
});

describe("the keyboard focus survives", () => {
  const show = async (source) => {
    await page.evaluate((code) => {
      document.querySelector("#probe")?.remove();
      const mount = Object.assign(document.createElement("div"), { id: "probe" });
      mount.style.cssText = "position:fixed;inset:80px 20px auto;z-index:9;background:Canvas";
      document.body.append(mount);
      window.probe = new Function("mount", ...Object.keys(window.vui), code)(mount, ...Object.values(window.vui));
    }, source);
    await page.keyboard.press("Shift");
  };

  it("a stepper that reaches its limit", async () => {
    await show(`mount.append(NumberStepper({ label: "Guests", min: 1, max: 5, defaultValue: 2 }));`);
    await page.getByRole("button", { name: "Decrease Guests" }).focus();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement.type)).toBe("number");
  });

  it("a ranking moved to the top", async () => {
    await show(`mount.append(RankingList({ label: "Rank", items: [{ id: "a", label: "A" }, { id: "b", label: "B" }] }));`);
    await page.getByRole("button", { name: "Move B up" }).focus();
    await page.keyboard.press("Enter");
    expect(await focused()).toBe("Rank of B");
  });

  it("a retry, while it runs and when it is done", async () => {
    await show(`let go; mount.append(RetryAction({ onRetry: () => new Promise((r) => { go = r; }) })); return () => go();`);
    await page.getByRole("button", { name: "Try again" }).focus();
    await page.keyboard.press("Enter");
    expect(await focused()).toContain("Try again");
    await page.evaluate(() => window.probe());
    await expect.poll(() => page.evaluate(() => document.activeElement.classList.contains("vui-retry"))).toBe(true);
  });

  it("an app bar whose menu button changes with the menu", async () => {
    await show(`let open = false; const bar = AppBar({ title: "Inbox", sticky: false, onNavigation: () => { open = !open; bar.update({ navigationOpen: open }); } }); mount.append(bar);`);
    await page.locator("#probe button").first().focus();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.querySelector("#probe").contains(document.activeElement))).toBe(true);
    await page.evaluate(() => document.querySelector("#probe").remove());
  });
});

describe("memory", () => {
  it("rows that a redraw replaced are freed", async () => {
    await page.evaluate(() => {
      const builder = window.vui.FilterBuilder({ label: "Filter", fields: [{ key: "a", label: "A" }] });
      document.body.append(builder);
      window.dropped = [];
      for (let i = 0; i < 40; i += 1) {
        for (const el of builder.querySelectorAll("*")) window.dropped.push(new WeakRef(el));
        builder.setValue({ combinator: "and", rules: [{ field: "a", op: "contains", value: String(i) }] });
      }
      window.builder = builder;
    });
    await expect.poll(async () => {
      await page.requestGC();
      return page.evaluate(() => window.dropped.filter((ref) => ref.deref() && !ref.deref().isConnected).length);
    }).toBeLessThan(40);
    await page.evaluate(() => window.builder.destroy());
  });
});
