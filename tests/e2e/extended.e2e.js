import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, gotoComponent, newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = async (route) => {
  const page = await newPage(env.browser, { reducedMotion: "reduce" });
  await gotoComponent(page, env, route);
  await page.waitForSelector(".dk-example__stage[data-demo=example]");
  return page;
};
const shot = (page, name) => page.screenshot({ path: `/tmp/shots/open-${name}.png` });

describe("combobox family", () => {
  it("combobox: type, arrow, Enter; the list sits under the input and on top; Escape closes", async () => {
    const page = await open("Combobox");
    const box = example(page, "Combobox").getByRole("combobox");
    await box.click();
    await box.pressSequentially("an");
    const list = page.getByRole("listbox");
    await list.waitFor();
    expect(await list.getByRole("option").allInnerTexts().then((t) => t.map((s) => s.replace(/\s*✓/, "")))).toEqual(["France", "Germany", "Switzerland"]);
    const [a, b] = [await box.boundingBox(), await list.boundingBox()];
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
    await shot(page, "combobox");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect(await box.inputValue()).toBe("Germany");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    expect(await list.isVisible()).toBe(false);
    expect(page.problems).toEqual([]);
  });
  it("async options load, multi-select adds by pointer and keeps focus, tags add by keyboard", async () => {
    const page = await open("Combobox");
    await example(page, "Async options").getByRole("combobox").pressSequentially("be");
    await page.getByRole("option", { name: "Bern" }).waitFor();
    await page.keyboard.press("Escape");
    await gotoComponent(page, env, "MultiSelect");
    const multi = example(page, "Multi-select");
    await multi.getByRole("combobox").click();
    await page.getByRole("option", { name: "HTML" }).click();
    expect(await multi.getByRole("button", { name: /^Remove/ }).count()).toBe(2);
    expect(await page.evaluate(() => document.activeElement.getAttribute("role"))).toBe("combobox");
    await shot(page, "multiselect");
    await page.keyboard.press("Tab");
    await gotoComponent(page, env, "TagInput");
    const tags = example(page, "Tag input");
    await tags.getByRole("textbox").fill("native");
    await page.keyboard.press("Enter");
    expect(await tags.locator(".vui-chip").allInnerTexts()).toHaveLength(2);
    expect(page.problems).toEqual([]);
  });
});

describe("specialised inputs and editor", () => {
  it("mask keeps the caret while editing in the middle; OTP advances; inline edit saves and reports failure", async () => {
    const page = await open("MaskedInput");
    const date = example(page, "Masked input").getByLabel("Date (DD.MM.YYYY)");
    await date.pressSequentially("01022026");
    expect(await date.inputValue()).toBe("01.02.2026");
    await date.evaluate((el) => el.setSelectionRange(0, 1));
    await page.keyboard.type("3");
    expect([await date.inputValue(), await date.evaluate((el) => el.selectionStart)]).toEqual(["31.02.2026", 1]);
    await gotoComponent(page, env, "OTPInput");
    await example(page, "One-time code").getByLabel("Digit 1 of 6").click();
    await page.keyboard.type("123456");
    expect(await example(page, "One-time code").locator(".ex-output").innerText()).toBe("Entered 123456");
    await gotoComponent(page, env, "InlineEdit");
    const inline = example(page, "Inline edit");
    await inline.getByRole("button", { name: /Edit Project name/ }).click();
    await page.keyboard.type("fail");
    await page.keyboard.press("Enter");
    await inline.locator("p", { hasText: "The server rejected that name." }).waitFor();
    await shot(page, "inline-error");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Edit Project name: Apollo");
    expect(page.problems).toEqual([]);
  });
  it("rich text: Ctrl+B and toolbar buttons format the real selection; links are vetted; hostile paste is stripped", async () => {
    const page = await open("RichTextEditor");
    const example = exampleOf(page, "Writing");
    const area = example.getByRole("textbox", { name: "Release notes" });
    const output = example.locator(".ex-output");
    await area.locator("> p").first().click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("hello world");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.press("Control+b");
    const tools = example.getByRole("toolbar", { name: "Formatting" });
    expect(await output.innerText()).toMatch(/<strong>hello world<\/strong>/);
    expect(await tools.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed")).toBe("true");
    await tools.getByRole("button", { name: "Bulleted list" }).click();
    expect(await output.innerText()).toContain("<ul><li><strong>hello world");
    await area.press("Control+a");
    await tools.getByRole("button", { name: "Link" }).click();
    await page.getByLabel("Link address").fill("javascript:alert(1)");
    await page.keyboard.press("Enter");
    expect(await output.innerText()).not.toContain("javascript:");
    await page.getByLabel("Link address").fill("https://example.com/");
    await page.keyboard.press("Enter");
    expect(await output.innerText()).toContain('href="https://example.com/"');
    await area.press("Control+End");
    await area.evaluate((el) => {
      const data = new DataTransfer();
      data.setData("text/html", '<img src="javascript:1" onerror="window.pwned=1"><p onclick="x">safe</p><script>window.pwned=1</script>');
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    });
    expect(await output.innerText()).toContain("safe");
    expect(await output.innerText()).not.toMatch(/onclick|onerror|<img|<script/);
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
    await shot(page, "editor");
    expect(page.problems).toEqual([]);
  });
});

describe("navigation and layout", () => {
  it("navigation menu panel is visible on top; Escape returns focus", async () => {
    const page = await open("NavigationMenu");
    const toggle = example(page, "Navigation menu").getByRole("button", { name: /Products/ });
    await toggle.click();
    const link = page.getByRole("link", { name: "Tables", exact: true });
    expect(await link.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
    await shot(page, "navmenu");
    await page.keyboard.press("Escape");
    expect(await toggle.evaluate((el) => el === document.activeElement)).toBe(true);
    await gotoComponent(page, env, "Sidebar");
    const sidebar = example(page, "Sidebar").getByRole("navigation", { name: "Sidebar" });
    await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
    expect((await sidebar.boundingBox()).width).toBeLessThan(80);
    await shot(page, "sidebar-collapsed");
    expect(page.problems).toEqual([]);
  });
  it("command palette: Ctrl+K, filter, Enter runs, focus returns", async () => {
    const page = await open("CommandPalette");
    const opener = example(page, "Palette").getByRole("button", { name: /Open commands/ });
    await opener.click();
    await page.getByRole("dialog", { name: "Command palette" }).waitFor();
    await shot(page, "palette");
    await page.keyboard.type("night");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await expect.poll(() => example(page, "Palette").locator(".ex-output").innerText()).toBe("Ran: Dark mode");
    await expect.poll(() => opener.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog", { name: "Command palette" }).waitFor();
    expect(await page.locator("dialog[open]").count()).toBe(1); // the docs search (also Ctrl+K) stays closed
    expect(page.problems).toEqual([]);
  });
  it("split panes resize by keyboard and by dragging, in both orientations", async () => {
    const page = await open("SplitPane");
    const splits = example(page, "Split pane").locator("[data-vui=split-pane]");
    for (const [index, axis, key] of [[0, "x", "ArrowRight"], [1, "y", "ArrowDown"]]) {
      const split = splits.nth(index);
      const handle = split.getByRole("separator");
      const before = Number(await handle.getAttribute("aria-valuenow"));
      await handle.focus();
      await page.keyboard.press(key);
      expect(Number(await handle.getAttribute("aria-valuenow"))).toBe(before + 2);
      await handle.scrollIntoViewIfNeeded();
      const box = await handle.boundingBox();
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.mouse.move(at.x + (axis === "x" ? 100 : 0), at.y + (axis === "y" ? 30 : 0), { steps: 4 });
      await page.mouse.up();
      expect(Number(await handle.getAttribute("aria-valuenow"))).toBeGreaterThan(before + 2);
    }
    expect(page.problems).toEqual([]);
  });
  it("lightbox opens a modal and Escape closes it; copy puts the code on the clipboard", async () => {
    const page = await open("CodeBlock");
    const ex = example(page, "Code, image and notification");
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await ex.getByRole("button", { name: /Enlarge image/ }).click();
    await page.getByRole("dialog").waitFor();
    await shot(page, "lightbox");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await ex.getByRole("button", { name: "Copy" }).click();
    await ex.getByText("Copied").waitFor();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("@vemox/vanilla-ui");
    expect(page.problems).toEqual([]);
  });
});

describe("the five earlier controls", () => {
  it("segmented arrows, checkbox limit, range thumbs cannot cross, rating hover and clear", async () => {
    const page = await open("SegmentedControl");
    const segmented = example(page, "Segmented control");
    await segmented.getByRole("radio", { name: "List" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await segmented.locator(".ex-output").innerText()).toBe("View: board");
    await gotoComponent(page, env, "CheckboxGroup");
    const group = example(page, "Checkbox group");
    await group.getByLabel("Email").check();
    await group.getByLabel("SMS").check();
    expect(await group.getByLabel("Push").isDisabled()).toBe(true);
    await gotoComponent(page, env, "RangeSlider");
    const low = example(page, "Range slider").getByRole("slider", { name: "Minimum Price" });
    await low.focus();
    await page.keyboard.press("End");
    expect(await low.inputValue()).toBe("300");
    await gotoComponent(page, env, "Rating");
    const rating = example(page, "Rating");
    await rating.locator("[data-star='4']").hover();
    await shot(page, "rating-hover");
    await rating.locator("[data-star='4']").click();
    expect(await rating.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true);
    await rating.locator("[data-star='4']").click();
    expect(await rating.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(false);
    expect(page.problems).toEqual([]);
  });
});

describe("DataTable filters, actions and sticky header", () => {
  it("filters, bulk and row actions work and the header stays in place while the body scrolls", async () => {
    const page = await open("DataTable");
    const ex = example(page, "Filters, bulk and row actions");
    const region = ex.getByRole("region", { name: /Order actions/ });
    const head = ex.locator("thead th").nth(1);
    const before = (await head.boundingBox()).y;
    await region.evaluate((el) => { el.scrollTop = 200; });
    expect(Math.abs((await head.boundingBox()).y - before)).toBeLessThan(2);
    await ex.scrollIntoViewIfNeeded();
    await shot(page, "datatable-sticky");
    await ex.getByLabel("Status").selectOption("Paid");
    await expect.poll(() => ex.getByText(/of 8/).count()).toBeGreaterThan(0);
    await ex.getByRole("checkbox", { name: /Select A-101/ }).check();
    await ex.getByRole("button", { name: "Archive" }).click();
    expect(await ex.locator(".ex-output").innerText()).toBe("Archive 2");
    await ex.getByRole("button", { name: "Actions for A-101" }).click();
    await shot(page, "datatable-rowmenu");
    await page.getByRole("menuitem", { name: "Open A-101" }).click();
    expect(await ex.locator(".ex-output").innerText()).toBe("Opened A-101");
    expect(page.problems).toEqual([]);
  });
});
