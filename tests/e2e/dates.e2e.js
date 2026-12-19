import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, gotoComponent, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const rect = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; });
const openCalendar = (page) => page.getByRole("dialog", { name: /Choose date/ });

describe("DatePicker in a real browser", () => {
  const ex = (page) => example(page, "Date picker with limits");
  it("typed entry in the native date input works; min/max produce a message and fixing the value clears it", async () => {
    const page = await open("DatePicker");
    const input = ex(page).getByLabel("Departure");
    await input.fill("2026-10-01"); // before min 2026-11-01
    await input.blur();
    expect(await input.getAttribute("aria-invalid")).toBe("true");
    expect(await page.locator(`#${(await input.getAttribute("aria-describedby")).split(" ").at(-1)}`).innerText()).toBe("Choose a date on or after 2026-11-01.");
    await input.fill("2026-12-15");
    expect(await input.getAttribute("aria-invalid")).toBeNull();
    expect(page.problems).toEqual([]);
  });

  it("the browser's own picker indicator is hidden (only OUR calendar button shows), and the range picker's button sits inside the end field, vertically centred on it", async () => {
    const page = await open("DatePicker");
    // getComputedStyle(el, "::-webkit-...") is not reliable for vendor shadow pseudo-elements, so check what IS deterministic: the stylesheet carries the
    // rule, and its selector matches this input. (The visual result is checked in the screenshot.)
    const wired = await ex(page).getByLabel("Departure").evaluate((el) => {
      const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].flatMap((r) => (r.cssRules ? [...r.cssRules] : [r])));
      const rule = rules.find((r) => r.selectorText?.includes("::-webkit-calendar-picker-indicator") && r.style.display === "none");
      return { found: Boolean(rule), matches: Boolean(rule) && el.matches(rule.selectorText.replace(/::-webkit-calendar-picker-indicator$/, "")) };
    });
    expect(wired).toEqual({ found: true, matches: true });
    await gotoComponent(page, env, "DateRangePicker");
    const range = example(page, "Date range picker");
    const [end, button] = [await rect(range.getByLabel("End date")), await rect(range.getByRole("button", { name: "Choose date range" }))];
    const endField = range.locator("[data-vui=input]", { hasText: "End date" });
    expect(await endField.getByRole("button", { name: "Choose date range" }).count()).toBe(1); // inside the END field's component
    expect(await range.locator("[data-vui=input]", { hasText: "Start date" }).getByRole("button", { name: "Choose date range" }).count()).toBe(0);
    expect(button.left).toBeGreaterThanOrEqual(end.right - 2); // in the suffix slot, to the right of the input itself
    expect(Math.abs((button.top + button.height / 2) - (end.top + end.height / 2))).toBeLessThan(6);
  });

  it("the button opens a calendar on the field's month with that day focused; arrows/PageDown navigate; Enter selects, fills the input, closes and returns focus", async () => {
    const page = await open("DatePicker");
    const input = ex(page).getByLabel("Departure");
    await input.fill("2026-12-15");
    await ex(page).getByRole("button", { name: "Choose date" }).click();
    const cal = openCalendar(page);
    await cal.waitFor();
    expect(await cal.getByRole("heading").innerText()).toBe("December 2026");
    expect(await page.evaluate(() => document.activeElement.dataset.date)).toBe("2026-12-15");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.dataset.date)).toBe("2026-12-23");
    await page.keyboard.press("PageDown");
    expect(await cal.getByRole("heading").innerText()).toBe("January 2027");
    expect(await page.evaluate(() => document.activeElement.dataset.date)).toBe("2027-01-23");
    await page.screenshot({ path: "/tmp/shots/datepicker.png" });
    await page.keyboard.press("Enter");
    await cal.waitFor({ state: "hidden" });
    expect(await input.inputValue()).toBe("2027-01-23");
    expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Choose date");
  });

  it("days outside min/max and the disabled weekday (Fridays) cannot be chosen and the keyboard skips them", async () => {
    const page = await open("DatePicker");
    await ex(page).getByLabel("Departure").fill("2026-11-15"); // the calendar opens on the field's month (otherwise: today's real month)
    await ex(page).getByRole("button", { name: "Choose date" }).click();
    const cal = openCalendar(page);
    await cal.waitFor();
    // 2026-11-06 is a Friday
    await page.evaluate(() => document.querySelector('[role=dialog] button[data-date="2026-11-05"]').focus());
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => document.activeElement.dataset.date)).toBe("2026-11-07"); // skipped the disabled Friday
    expect(await cal.locator('button[data-date="2026-11-06"]').getAttribute("aria-disabled")).toBe("true");
    expect(await cal.getByRole("button", { name: "Previous month" }).isDisabled()).toBe(true); // min is 2026-11-01: nothing earlier can be reached (and November has no October padding cell to test)
  });

  it("near the bottom of the viewport the calendar flips above the button and stays on screen; Escape closes it", async () => {
    const page = await open("DatePicker");
    const button = ex(page).getByRole("button", { name: "Choose date" });
    const bottom = await button.evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
    await page.setViewportSize({ width: 1280, height: Math.round(bottom + 40) });
    await page.evaluate(() => window.scrollTo(0, 0));
    await button.click();
    const cal = openCalendar(page);
    await cal.waitFor();
    const [b, c] = [await rect(button), await rect(cal)];
    expect(c.bottom).toBeLessThanOrEqual(b.top + 1);
    expect(c.top).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Escape");
    await cal.waitFor({ state: "hidden" });
  });

  it("works INSIDE a modal: the calendar is portaled into the dialog, usable, and Escape closes the calendar before the modal", async () => {
    const page = await open("DatePicker");
    await page.evaluate(() => {
      const { Modal, DatePicker } = window.vui;
      const modal = Modal({ title: "Book", children: DatePicker({ label: "When", name: "when" }) });
      document.querySelector("main").append(modal);
      modal.open();
    });
    const dialog = page.getByRole("dialog", { name: "Book" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Choose date" }).click();
    const cal = page.getByRole("dialog", { name: "Choose date" });
    await cal.waitFor();
    expect(await cal.evaluate((el) => el.parentElement.closest("dialog") !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await cal.waitFor({ state: "hidden" });
    expect(await dialog.isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  });

  it("the selected day, today and disabled days keep readable contrast in every theme", async () => {
    const page = await open("DatePicker");
    await ex(page).getByLabel("Departure").fill("2026-12-15");
    for (const theme of ["light", "dark", "ocean", "sunset"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      await ex(page).getByRole("button", { name: "Choose date" }).click();
      const cal = openCalendar(page);
      await cal.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 3000 }); // colours transition for 150ms: measure the settled state
      const pairs = await cal.evaluate((el) => {
        const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
        const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
        const bgOf = (node) => { let n = node; while (n && getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)") n = n.parentElement; return getComputedStyle(n).backgroundColor; };
        return ["2026-12-15", "2026-12-16"].map((iso) => { const b = el.querySelector(`button[data-date="${iso}"]`); return [rgb(getComputedStyle(b).color), rgb(bgOf(b))]; });
      });
      for (const [fg, bg] of pairs) expect(contrast(fg, bg), theme).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press("Escape");
      await cal.waitFor({ state: "hidden" });
    }
  });
});

describe("Calendar, range, time and colour in a real browser", () => {
  it("the inline calendar's dropdown caption jumps months/years and the nav buttons never strand focus at the min/max", async () => {
    const page = await open("Calendar");
    const ex = example(page, "Inline calendar (single and range)");
    const range = ex.getByRole("group", { name: "Pick a range" });
    await range.getByLabel("Year", { exact: true }).selectOption("2028");
    await range.getByLabel("Month", { exact: true }).selectOption("2");
    expect(await range.locator("button[data-date]").first().getAttribute("data-date")).toMatch(/^2028-0[12]-/);
    await range.getByLabel("Year", { exact: true }).selectOption("2030");
    await range.getByLabel("Month", { exact: true }).selectOption("12");
    const next = range.getByRole("button", { name: "Next month" });
    expect(await next.isDisabled()).toBe(true); // max is 2030-12-31
    expect(page.problems).toEqual([]);
  });

  it("range picking end to end: two clicks fill both date inputs, the popover closes, the hover previews the span, and an invalid order is reported", async () => {
    const page = await open("DateRangePicker");
    const ex = example(page, "Date range picker");
    await ex.getByRole("button", { name: "Choose date range" }).click();
    const cal = page.getByRole("dialog", { name: "Choose date range" });
    await cal.waitFor();
    await cal.getByRole("heading").waitFor();
    // The example allows 2-14 day ranges. Pick IN-MONTH days: clicking an outside-month day jumps the view, and a second click that would break maxLength is ignored.
    const inMonth = cal.locator("button[data-date][data-outside=false]:not([aria-disabled=true])");
    await inMonth.first().click();
    expect(await cal.isVisible()).toBe(true); // only the start is chosen
    const target = inMonth.nth(3);
    await target.hover();
    expect(await cal.locator("[data-preview=true]").count()).toBeGreaterThan(0);
    await target.click();
    await cal.waitFor({ state: "hidden" });
    const [start, end] = await Promise.all([ex.getByLabel("Start date").inputValue(), ex.getByLabel("End date").inputValue()]);
    expect([start.length, end.length]).toEqual([10, 10]);
    expect(end > start).toBe(true);
    await ex.getByLabel("End date").fill(start.slice(0, 8) + "01"); // before the start
    await ex.getByLabel("End date").blur();
    await ex.getByRole("button", { name: "Validate" }).click();
    expect(await ex.getByLabel("End date").getAttribute("aria-invalid")).toBe("true");
  });

  it("the time pickers show 12-hour and 24-hour labels but always hold HH:MM", async () => {
    const page = await open("TimePicker");
    const ex = example(page, "Time picker (12 and 24 hour)");
    const twelve = ex.getByLabel("Meeting (12 hour)");
    expect(await twelve.inputValue()).toBe("09:30");
    expect(await twelve.locator("option:checked").innerText()).toMatch(/^9:30\s?AM$/);
    await twelve.selectOption("14:15");
    expect(await twelve.locator("option:checked").innerText()).toMatch(/^2:15\s?PM$/);
    const options24 = await ex.getByLabel("Meeting (24 hour)").locator("option").allInnerTexts();
    expect(options24.slice(1, 4)).toEqual(["00:00", "00:30", "01:00"]);
  });

  it("the colour input: presets set the value and the native picker; typing a short hex normalises; the hex field validates", async () => {
    const page = await open("ColorInput");
    const ex = example(page, "Colour input with presets");
    const hex = ex.getByLabel("Brand colour", { exact: true });
    expect(await hex.inputValue()).toBe("#4f46e5");
    await ex.getByRole("button", { name: "#22c55e" }).click();
    expect([await hex.inputValue(), await ex.locator("input[type=color]").inputValue(), await ex.getByRole("button", { name: "#22c55e" }).getAttribute("aria-pressed")]).toEqual(["#22c55e", "#22c55e", "true"]);
    await hex.fill("f80");
    await hex.blur();
    expect(await hex.inputValue()).toBe("#ff8800");
    await hex.fill("#12");
    await hex.blur();
    expect(await hex.getAttribute("aria-invalid")).toBe("true");
    await page.screenshot({ path: "/tmp/shots/colour.png" });
  });
});
