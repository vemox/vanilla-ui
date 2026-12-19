/** Real-browser behaviour of the components in src/components/extras. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { componentUrl, exampleOf, gotoComponent, newPage, start } from "./helpers.js";

let env;
const errors = [];
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

async function open(route, options = {}) {
  const page = await newPage(env.browser, { reducedMotion: "reduce", ...options });
  page.on("pageerror", (error) => errors.push(`${route}: ${error.message}`));
  page.on("console", (message) => { if (message.type() === "error") errors.push(`${route}: ${message.text()}`); });
  await gotoComponent(page, env, route);
  await page.waitForSelector("main h1");
  return page;
}
const example = exampleOf;
const focused = (page) => page.evaluate(() => document.activeElement?.textContent || document.activeElement?.getAttribute("aria-label") || "");
const done = async (page) => { await page.context().close(); expect(errors).toEqual([]); };
const centre = async (locator) => { const b = await locator.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
async function drag(page, from, to, dy = 0) {
  await from.scrollIntoViewIfNeeded();
  const [x, y] = await centre(from);
  const [tx, ty] = await centre(to);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(tx, ty + dy, { steps: 8 });
  await page.mouse.up();
}

describe("actions and inputs", () => {
  it("copies to the real clipboard and scrolls back to the top", async () => {
    const page = await open("CopyButton");
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await example(page, "Copy button").getByRole("button").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npm run build");
    await gotoComponent(page, env, "BackToTop");
    const box = example(page, "Back to top").locator(".ex-scroll");
    await box.evaluate((el) => { el.scrollTop = 400; });
    await example(page, "Back to top").getByRole("button", { name: /top/i }).click();
    await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBe(0);
    await done(page);
  });
  it("draws, keeps and clears a signature", async () => {
    const page = await open("SignaturePad");
    const pad = example(page, "Signature");
    const canvas = pad.locator("canvas");
    await canvas.scrollIntoViewIfNeeded();
    const b = await canvas.boundingBox();
    await page.mouse.move(b.x + 20, b.y + 30);
    await page.mouse.down();
    await page.mouse.move(b.x + 160, b.y + 60, { steps: 10 });
    await page.mouse.up();
    expect(await canvas.getAttribute("aria-label")).toContain("signed");
    const inked = () => canvas.evaluate((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0));
    expect(await inked()).toBe(true);
    await pad.getByRole("button", { name: "Clear" }).click();
    expect(await inked()).toBe(false);
    await done(page);
  });
  it("picks swatches with the arrow keys and formats money", async () => {
    const page = await open("ColorSwatchPicker");
    const swatches = example(page, "Colour swatches");
    await swatches.getByRole("radio", { name: "Blue" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await swatches.getByRole("radio", { name: "Green" }).isChecked()).toBe(true);
    await page.goto(`${componentUrl(env, "CurrencyInput")}`);
    const money = example(page, "Currency").locator("input:not([type=hidden])");
    await money.fill("99,9");
    await money.blur();
    expect(await money.inputValue()).toMatch(/^99,90/);
    await done(page);
  });
  it("types a mention and picks it with the keyboard", async () => {
    const page = await open("MentionInput");
    const area = example(page, "Mentions").locator("textarea");
    await area.click();
    await page.keyboard.type("hello @gr");
    await page.keyboard.press("Enter");
    expect(await area.inputValue()).toBe("hello @Grace ");
    await done(page);
  });
});

describe("navigation", () => {
  it("moves through the menu bar with the keyboard and runs an item", async () => {
    const page = await open("Menubar");
    const bar = example(page, "Menu bar");
    await bar.getByRole("menuitem", { name: "File" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => focused(page)).toBe("New");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => focused(page)).toBe("Undo");
    await page.keyboard.press("Enter");
    await expect.poll(() => bar.locator(".ex-output").textContent()).toBe("Chose Undo");
    await expect.poll(() => focused(page)).toBe("Edit");
    await done(page);
  });
  it("marks the section being read and keeps the route", async () => {
    const page = await open("TableOfContents");
    const toc = example(page, "Table of contents");
    await toc.getByRole("link", { name: "Deploy" }).click();
    expect(await focused(page)).toBe("Deploy");
    await expect.poll(() => toc.locator("[aria-current=location]").textContent()).toBe("Deploy");
    expect(page.url()).toContain("#/components/table-of-contents");
    await gotoComponent(page, env, "SkipLink");
    const skip = example(page, "Skip link").getByRole("link");
    await skip.focus();
    expect((await skip.boundingBox()).width).toBeGreaterThan(40);
    await done(page);
  });
  it("runs a wizard to the end", async () => {
    const page = await open("Wizard");
    const wizard = example(page, "Three steps");
    await wizard.getByRole("button", { name: "Next" }).click();
    expect(await wizard.getByLabel(/Work email/).evaluate((el) => el === document.activeElement)).toBe(true);
    await wizard.getByLabel(/Work email/).fill("a@b.co");
    await wizard.getByRole("button", { name: "Next" }).click();
    await wizard.getByLabel(/Display name/).fill("Ada");
    await wizard.getByRole("button", { name: "Next" }).click();
    await wizard.getByRole("button", { name: "Finish" }).click();
    await expect.poll(() => wizard.locator(".ex-output").textContent()).toBe("Signed up.");
    await done(page);
  });
});

describe("data", () => {
  it("navigates the tree", async () => {
    const page = await open("TreeView");
    const tree = example(page, "Tree view");
    await tree.getByRole("treeitem", { name: "src" }).focus();
    for (const key of ["ArrowDown", "ArrowRight", "ArrowDown"]) await page.keyboard.press(key);
    expect(await focused(page)).toBe("button.js");
    await done(page);
  });
  it("scrolls a virtual list of 10,000 rows", async () => {
    const page = await open("VirtualList");
    const list = example(page, "Virtual list");
    await list.locator(".vui-virtual").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect.poll(() => list.getByText("Log line 10000", { exact: true }).count()).toBe(1);
    expect(await list.getByRole("listitem").count()).toBeLessThan(30);
    await done(page);
  });
  it("reorders by dragging and by keyboard", async () => {
    const page = await open("SortableList");
    const list = example(page, "Sortable list");
    const order = () => list.locator("li").evaluateAll((els) => els.map((el) => el.dataset.id));
    await drag(page, list.getByRole("button", { name: "Reorder Fix sign-in" }), list.locator("li").nth(2), 4);
    expect(await order()).toEqual(["b", "c", "a"]);
    await list.getByRole("button", { name: "Reorder Fix sign-in" }).focus();
    for (const key of ["Space", "ArrowUp", "ArrowUp", "Space"]) await page.keyboard.press(key);
    expect(await order()).toEqual(["a", "b", "c"]);
    await done(page);
  });
  it("moves board cards by dragging and from the card menu", async () => {
    const page = await open("Kanban");
    const board = example(page, "Board");
    const cards = (id) => board.locator(`[data-column=${id}] [data-card]`).evaluateAll((els) => els.map((el) => el.dataset.card));
    await drag(page, board.locator("[data-card='1'] .vui-kanban__text"), board.locator("[data-column=done] ul"));
    expect([await cards("todo"), await cards("done")]).toEqual([["2"], ["1"]]);
    await board.getByRole("button", { name: "Move Search" }).click();
    await page.getByRole("menuitem", { name: "Move to Doing" }).click();
    expect(await cards("doing")).toEqual(["3", "2"]);
    await done(page);
  });
  it("moves the carousel and sends a chat message", async () => {
    const page = await open("Carousel");
    const carousel = example(page, "Carousel");
    await carousel.getByRole("button", { name: "Next slide" }).click();
    await carousel.getByRole("button", { name: "Next slide" }).click();
    await expect.poll(() => carousel.locator("[aria-current=true]").getAttribute("aria-label")).toBe("Go to slide 3");
    const viewport = carousel.locator(".vui-carousel__viewport");
    await expect.poll(() => viewport.evaluate((el) => Math.round(el.scrollLeft / el.clientWidth))).toBe(2);
    await gotoComponent(page, env, "ChatThread");
    const chat = example(page, "Chat");
    await chat.getByRole("textbox").fill("Hello");
    await page.keyboard.press("Enter");
    expect(await chat.locator(".vui-chat__message").count()).toBe(2);
    await done(page);
  });
});

describe("feedback, overlays, layout", () => {
  it("shows the hover card on hover and hides it with Escape", async () => {
    const page = await open("HoverCard");
    await example(page, "Hover card").getByRole("link").hover();
    await page.getByRole("tooltip").waitFor();
    await page.keyboard.press("Escape");
    await expect.poll(() => page.getByRole("tooltip").count()).toBe(0);
    await done(page);
  });
  it("confirms with focus starting on Cancel", async () => {
    const page = await open("ConfirmPopover");
    const confirm = example(page, "Confirm popover");
    await confirm.getByRole("button", { name: "Delete draft" }).click();
    await expect.poll(() => focused(page)).toBe("Cancel");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    expect(await confirm.locator(".ex-output").textContent()).toBe("Deleted.");
    await done(page);
  });
  it("walks the tour, keeps it on screen and restores focus", async () => {
    const page = await open("Tour", { viewport: { width: 360, height: 640 } });
    const start = example(page, "Tour").getByRole("button", { name: "Start tour" });
    await start.click();
    const dialog = page.getByRole("dialog");
    const box = await dialog.boundingBox();
    expect(box.x >= 0 && box.x + box.width <= 360 && box.y >= 0 && box.y + box.height <= 640).toBe(true);
    await dialog.getByRole("button", { name: "Next" }).click();
    await page.keyboard.press("Escape");
    await expect.poll(() => page.getByRole("dialog").count()).toBe(0);
    expect(await focused(page)).toBe("Start tour");
    await done(page);
  });
  it("blocks input while busy", async () => {
    const page = await open("LoadingOverlay");
    const busy = example(page, "Loading overlay");
    await busy.getByRole("button", { name: "Save" }).click();
    expect(await busy.locator("input").evaluate((el) => { el.focus(); return el === document.activeElement; })).toBe(false);
    await done(page);
  });
  it("collapses the app shell sidebar on a narrow screen", async () => {
    const page = await open("AppShell", { viewport: { width: 360, height: 700 } });
    const shell = example(page, "App shell");
    const link = shell.getByRole("link", { name: "Overview" });
    expect(await link.isVisible()).toBe(false);
    await shell.getByRole("button", { name: "Menu" }).click();
    expect(await link.isVisible()).toBe(true);
    await done(page);
  });
});

describe("the remaining interactive components", () => {
  it("theme toggle changes the theme; fullscreen enters and leaves", async () => {
    const page = await open("ThemeToggle");
    const area = example(page, "Theme and fullscreen");
    const theme = area.getByRole("button", { name: /Theme/ });
    const before = await page.evaluate(() => window.vui.getTheme().preference);
    await theme.click();
    expect(await page.evaluate(() => window.vui.getTheme().preference)).not.toBe(before);
    await area.getByRole("button", { name: "Enter fullscreen" }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await page.evaluate(() => document.exitFullscreen());
    await area.getByRole("button", { name: "Enter fullscreen" }).waitFor();
    await done(page);
  });
  it("password, number stepper and duration respond to typing and clicks", async () => {
    const page = await open("PasswordStrengthInput");
    const password = example(page, "Password strength");
    await password.locator("input").fill("Abcdefghijklmn1!");
    expect(await password.locator(".vui-strength").getAttribute("data-score")).toBe("4");
    await password.getByRole("button", { name: /Show/ }).click();
    expect(await password.locator("input").getAttribute("type")).toBe("text");
    await gotoComponent(page, env, "NumberStepper");
    const stepper = example(page, "Number stepper");
    await stepper.getByRole("button", { name: "Increase Quantity" }).click();
    expect(await stepper.locator("input:not([type=hidden])").inputValue()).toBe("2");
    await gotoComponent(page, env, "DurationInput");
    const duration = example(page, "Duration");
    await duration.getByLabel("Meeting length: hours").fill("2");
    expect(await duration.locator("input[type=hidden]").inputValue()).toBe("150");
    await done(page);
  });
  it("radio cards, month and date-time take real input", async () => {
    const page = await open("RadioCards");
    const cards = example(page, "Radio cards");
    await cards.getByText("One person, one project").click();
    expect(await cards.getByRole("radio", { name: /Solo/ }).isChecked()).toBe(true);
    await page.goto(`${componentUrl(env, "MonthPicker")}`);
    const month = example(page, "Month");
    await month.locator("select").nth(0).selectOption("03");
    await month.locator("select").nth(1).selectOption("2027");
    expect(await month.locator("input[type=hidden]").inputValue()).toBe("2027-03");
    await gotoComponent(page, env, "DateTimePicker");
    const when = example(page, "Date and time");
    const date = when.locator("input[type=date]");
    await date.fill("2026-07-08");
    await expect.poll(() => when.locator(".vui-datetime > input[type=hidden]").inputValue()).toBe("2026-07-08T09:30");
    await done(page);
  });
  it("listbox and transfer list work by keyboard and click", async () => {
    const page = await open("ListBox");
    const list = example(page, "Listbox");
    await list.getByRole("listbox").focus();
    for (const key of ["Space", "End", "Space"]) await page.keyboard.press(key);
    expect(await list.locator("[aria-selected=true]").allTextContents()).toEqual([expect.stringContaining("Basil"), expect.stringContaining("Onion")]);
    await gotoComponent(page, env, "TransferList");
    const transfer = example(page, "Transfer list");
    await transfer.getByRole("option", { name: "Role" }).click();
    await transfer.getByRole("button", { name: "Add selected" }).click();
    expect(await transfer.getByRole("listbox").nth(1).getByRole("option").count()).toBe(2);
    await done(page);
  });
  it("error summary takes focus, lists fields and jumps to them", async () => {
    const page = await open("ErrorSummary");
    const area = example(page, "Sections with summary");
    await area.getByRole("button", { name: "Create account" }).click();
    const summary = area.locator(".vui-errorsummary");
    expect(await summary.evaluate((el) => el === document.activeElement)).toBe(true);
    await summary.getByRole("button", { name: /^Email/ }).click();
    expect(await area.getByLabel(/Email/).evaluate((el) => el === document.activeElement)).toBe(true);
    expect(await area.getByRole("group", { name: "Account" }).count()).toBe(1);
    await done(page);
  });
  it("toolbar arrows and bottom navigation", async () => {
    const page = await open("Toolbar");
    const toolbar = example(page, "Toolbar");
    await toolbar.getByRole("button", { name: "Cut" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await focused(page)).toBe("Copy");
    await page.goto(`${componentUrl(env, "BottomNavigation")}`);
    const bottom = example(page, "Bottom navigation");
    await bottom.getByRole("link", { name: /Profile/ }).click();
    expect(await bottom.locator("[aria-current=page]").getAttribute("data-id")).toBe("me");
    expect(page.url()).toContain("#/components/bottom-navigation");
    await done(page);
  });
  it("JSON branches open, the countdown ticks and restarts, a banner dismisses", async () => {
    const page = await open("JsonViewer");
    const json = example(page, "JSON viewer");
    await json.locator("summary", { hasText: "tags" }).click();
    expect(await json.getByText('"vanilla"').isVisible()).toBe(false);
    await json.locator("summary", { hasText: "tags" }).click();
    expect(await json.getByText('"vanilla"').isVisible()).toBe(true);
    await page.goto(`${componentUrl(env, "Countdown")}`);
    const clock = example(page, "Countdown");
    await expect.poll(() => clock.locator("[role=timer]").textContent(), { timeout: 5000 }).toBe("00:01:28");
    await clock.getByRole("button", { name: "Restart" }).click();
    expect(await clock.locator("[role=timer]").textContent()).toBe("00:01:30");
    await page.goto(`${componentUrl(env, "Banner")}`);
    const banner = example(page, "Banners").getByRole("region", { name: "Trial notice" });
    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect.poll(() => banner.count()).toBe(0);
    await done(page);
  });
});
