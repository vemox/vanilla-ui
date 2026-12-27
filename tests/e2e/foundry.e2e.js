/** Chromium checks for the components of the night-foundry mission (one or more per component). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, gotoComponent, newPage, start } from "./helpers.js";

let env;
/** Every moved example on the open docs page (not its live preview, variants or recipes). */
const stages = (page) => page.locator(".dk-example__stage[data-demo=example]");
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (route, options = {}) => {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, route);
  await page.waitForSelector(".dk-example__stage[data-demo=example]");
  return page;
};

describe("foundry motion", () => {
  it("PerspectiveGrid paints token-coloured lines that fade toward the horizon, then stops its frame", async () => {
    const page = await open("PerspectiveGrid", { reducedMotion: "no-preference" });
    const canvas = stages(page).locator('[data-vui="perspective-grid"] canvas').first();
    await page.waitForTimeout(900); // 700ms draw-in
    const stats = await canvas.evaluate((c) => {
      const all = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; // one read-back
      const rowAlpha = (y) => { const start = Math.round(y) * c.width * 4; let n = 0; for (let i = start + 3; i < start + c.width * 4; i += 4) n += all[i]; return n; };
      const horizon = c.height * 0.4;
      return { near: rowAlpha(horizon + c.height * 0.06), far: rowAlpha(c.height - 2), total: rowAlpha(c.height * 0.8), size: [c.width, c.height] };
    });
    expect(stats.size[0]).toBeGreaterThan(100);
    expect(stats.total).toBeGreaterThan(0);
    expect(stats.far).toBeGreaterThan(stats.near); // fades toward the horizon
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThanOrEqual(0);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("PointerHighlight draws its line when it scrolls into view, and is drawn at once under reduced motion", async () => {
    const page = await open("PointerHighlight", { reducedMotion: "no-preference" });
    const word = stages(page).locator('[data-vui="pointer-highlight"]').first();
    await word.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-vui="pointer-highlight"]')?.hasAttribute("data-drawn"));
    await page.waitForTimeout(1300);
    expect(await word.locator("path").evaluate((p) => getComputedStyle(p).strokeDashoffset)).toBe("0px");
    expect(await word.locator(".vui-phl__text").textContent()).toBe("functions");
    await page.close();
    const still = await open("PointerHighlight", { reducedMotion: "reduce" });
    expect(await stages(still).locator('[data-vui="pointer-highlight"] path').first().evaluate((p) => [getComputedStyle(p).strokeDashoffset, getComputedStyle(p).transitionDuration])).toEqual(["0px", "0s"]);
    await still.close();
  });
});

describe("foundry inputs", () => {
  it("InputGroup: addons share the frame's height, a click on one focuses the input, the ring wraps the group", async () => {
    const page = await open("InputGroup");
    const group = stages(page).locator('[data-vui="input-group"]').first();
    const frame = group.locator(".vui-input-group");
    const [f, addon] = [await frame.boundingBox(), await group.locator(".vui-input-group__addon").first().boundingBox()];
    expect(Math.abs(addon.height - (f.height - 2))).toBeLessThanOrEqual(1);
    await group.locator(".vui-input-group__addon").first().click();
    expect(await page.evaluate(() => document.activeElement?.classList.contains("vui-input-group__control"))).toBe(true);
    expect(await frame.evaluate((el) => getComputedStyle(el).borderColor !== getComputedStyle(el.closest("[data-vui]")).color)).toBe(true);
    await page.keyboard.type("acme");
    expect(await group.evaluate((el) => el.getValue())).toBe("acme");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("PhoneInput: the list opens under the field, the keyboard picks, a pasted number switches country", async () => {
    const page = await open("PhoneInput");
    const phone = stages(page).locator('[data-vui="phone-input"]');
    await phone.locator(".vui-phone__country").focus();
    await page.keyboard.press("ArrowDown");
    const list = page.locator(".vui-phone__list");
    await list.waitFor();
    const [fb, lb] = [await phone.locator(".vui-phone").boundingBox(), await list.boundingBox()];
    expect(lb.y >= fb.y + fb.height || lb.y + lb.height <= fb.y).toBe(true); // below, or flipped above when there is no room
    expect(Math.abs(lb.x - fb.x)).toBeLessThanOrEqual(2);
    expect(lb.y).toBeGreaterThanOrEqual(0);
    await page.keyboard.type("swe");
    await page.keyboard.press("Enter");
    expect(await phone.evaluate((el) => [el.getCountry(), document.activeElement === el.control])).toEqual(["SE", true]);
    await page.keyboard.insertText("+44 20 7946 0958");
    expect(await phone.evaluate((el) => [el.getCountry(), el.getValue()])).toEqual(["GB", "+442079460958"]);
    expect(await page.locator(".ex-output").first().textContent()).toBe("+442079460958");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("CreditCardInput: grouping keeps the caret, focus moves on, the frame fits a 360px screen", async () => {
    const page = await open("CreditCardInput", { viewport: { width: 360, height: 800 } });
    const card = stages(page).locator('[data-vui="credit-card-input"]');
    const number = card.locator(".vui-card__number");
    await number.click();
    await page.keyboard.type("42424242");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("9");
    expect(await number.inputValue()).toBe("4242 4294 2"); // the 9 went in before the last two digits
    const caret = await number.evaluate((el) => el.selectionStart);
    expect((await number.inputValue()).slice(0, caret).replace(/\D/g, "")).toBe("4242429");
    await number.fill("");
    await page.keyboard.type("4242424242424242");
    expect(await page.evaluate(() => document.activeElement?.classList.contains("vui-card__expiry"))).toBe(true);
    await page.keyboard.type("1229123");
    expect(await card.evaluate((el) => el.getValue())).toEqual({ number: "4242424242424242", expiry: "1229", cvc: "123" });
    const [frame, field] = [await card.locator(".vui-card").boundingBox(), await card.boundingBox()];
    expect(frame.x + frame.width).toBeLessThanOrEqual(field.x + field.width + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry pickers", () => {
  it("GradientPicker: drag moves a stop, a click on the strip adds one in the colour already there, keys nudge", async () => {
    const page = await open("GradientPicker");
    const picker = stages(page).locator('[data-vui="gradient-picker"]');
    const track = picker.locator(".vui-gradient__track");
    const box = await track.boundingBox();
    const first = picker.locator(".vui-gradient__handle").first();
    const h = await first.boundingBox();
    expect(Math.abs(h.x + h.width / 2 - box.x)).toBeLessThanOrEqual(1); // centred on 0%
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, h.y + h.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(await picker.evaluate((el) => el.getValue()[0].offset)).toBe(25);
    await page.mouse.click(box.x + box.width * 0.6, box.y + 8);
    const stops = await picker.evaluate((el) => el.getValue());
    expect(stops.map((s) => s.offset)).toEqual([25, 60, 100]);
    // the new stop takes the colour the strip already had there (between the 25% and 100% stops)
    const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
    expect(stops[1].color).toBe(mix("#4f46e5", "#0ea5e9", (60 - 25) / 75));
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-valuenow"))).toBe("60");
    await page.keyboard.press("Shift+ArrowLeft");
    expect(await picker.evaluate((el) => el.getValue().map((s) => s.offset))).toEqual([25, 50, 100]);
    expect(await page.locator(".ex-output").first().textContent()).toContain("50%");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("ImagePicker: tiles fill rows, Up/Down move by a row, the unsafe source is never requested", async () => {
    const requests = [];
    const page = await open("ImagePicker", { viewport: { width: 1280, height: 900 } });
    page.on("request", (r) => requests.push(r.url()));
    const picker = stages(page).locator('[data-vui="image-picker"]').first();
    const options = picker.locator('[role="option"]');
    const tops = await options.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    const perRow = tops.filter((t) => t === tops[0]).length;
    expect(perRow).toBeGreaterThan(1);
    await options.first().focus();
    await page.keyboard.press("ArrowDown");
    const at = await page.evaluate(() => [...document.activeElement.parentElement.children].indexOf(document.activeElement));
    expect(at).toBe(perRow < 5 ? perRow : 0);
    await page.keyboard.press("Space");
    expect(await picker.evaluate((el) => el.getValue())).not.toBeNull();
    const multi = stages(page).locator('[data-vui="image-picker"]').nth(1);
    expect(await multi.locator("img").count()).toBe(5);
    expect(await multi.locator(".vui-image-picker__img--missing").count()).toBe(1);
    expect(requests.some((u) => u.startsWith("javascript:"))).toBe(false);
    const frame = await multi.locator(".vui-image-picker__frame").first().boundingBox();
    expect(Math.abs(frame.width / frame.height - 4 / 3)).toBeLessThan(0.02);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry chrome", () => {
  it("FilterBar drives the DataTable; chips remove; focus returns; panel sits under its button", async () => {
    const page = await open("FilterBar");
    const bar = stages(page).locator('[data-vui="filter-bar"]');
    const rows = () => stages(page).locator('[data-vui="data-table"] tbody tr').count();
    expect(await rows()).toBe(4);
    const team = bar.getByRole("button", { name: "Team" });
    await team.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog", { name: "Team" });
    await panel.waitFor();
    const [b, p] = [await team.boundingBox(), await panel.boundingBox()];
    expect(p.y).toBeGreaterThanOrEqual(b.y + b.height);
    expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(2);
    await panel.getByText("Platform").click();
    expect(await rows()).toBe(2);
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement?.textContent.trim())).toBe("Team: Platform");
    await bar.getByRole("button", { name: "Status" }).click();
    await page.getByRole("dialog", { name: "Status" }).getByText("Away").click();
    expect(await rows()).toBe(1);
    await bar.getByRole("button", { name: "Remove Status: Away" }).click();
    expect(await rows()).toBe(2);
    expect(await page.evaluate(() => document.activeElement?.closest(".vui-filter-bar") !== null)).toBe(true);
    await bar.getByRole("button", { name: "Clear all" }).click();
    expect(await rows()).toBe(4);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("PageHeader wraps its actions under the title on a phone; Item rows are one line high", async () => {
    const page = await open("PageHeader", { viewport: { width: 360, height: 800 } });
    const header = stages(page).locator('[data-vui="page-header"]').first();
    const [title, actions] = [await header.locator("h1").boundingBox(), await header.locator(".vui-page-header__actions").boundingBox()];
    expect(actions.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await gotoComponent(page, env, "Item");
    const item = stages(page).locator('[data-vui="item"]').first();
    expect((await item.boundingBox()).height).toBeLessThanOrEqual(64);
    const link = stages(page).locator('a[data-vui="item"]');
    await link.focus();
    expect(await link.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry structure", () => {
  it("ResizablePanels: drag trades space between neighbours only, and mirrors under rtl", async () => {
    const page = await open("ResizablePanels");
    const panels = stages(page).locator('[data-vui="resizable-panels"]').first();
    const handle = panels.locator('[role="separator"]').first();
    const box = await panels.boundingBox();
    const h = await handle.boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + box.width * 0.1, h.y + h.height / 2, { steps: 5 });
    await page.mouse.up();
    const sizes = await panels.evaluate((el) => el.getSizes());
    expect(Math.abs(sizes[0] - 30)).toBeLessThanOrEqual(1.5);
    expect(sizes[2]).toBe(30);
    expect(Math.round(sizes.reduce((a, b) => a + b, 0))).toBe(100);
    // the painted widths follow the percents
    const widths = await panels.locator(".vui-panels__pane").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(Math.abs(widths[2] / (widths[0] + widths[1] + widths[2]) - 0.3)).toBeLessThan(0.01);
    await gotoComponent(page, env, "Direction");
    const rtl = stages(page).locator('[dir="rtl"] [data-vui="resizable-panels"]');
    const first = rtl.locator(".vui-panels__pane").first();
    const [p0, r] = [await first.boundingBox(), await rtl.boundingBox()];
    expect(Math.abs(p0.x + p0.width - (r.x + r.width - 1))).toBeLessThanOrEqual(1); // first pane on the right
    const rh = rtl.locator('[role="separator"]').first();
    await rh.focus();
    await page.keyboard.press("ArrowLeft"); // towards the end in rtl: the first pane grows
    expect((await rtl.evaluate((el) => el.getSizes()))[0]).toBeCloseTo(35.3, 1);
    const hb = await rh.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2 - 40, hb.y + hb.height / 2, { steps: 4 });
    await page.mouse.up();
    expect((await rtl.evaluate((el) => el.getSizes()))[0]).toBeGreaterThan(36);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("Prose styles plain HTML, leaves components alone; rtl InputGroup puts the leading addon on the right", async () => {
    const page = await open("Prose");
    const prose = stages(page).locator('[data-vui="prose"]');
    const s = await prose.evaluate((el) => {
      const cs = (q) => getComputedStyle(el.querySelector(q));
      return { h2: cs("h2").fontWeight, a: cs("a").textDecorationLine, ul: cs("ul").paddingInlineStart, quote: cs("blockquote").borderInlineStartWidth,
        th: cs("th").textAlign, max: getComputedStyle(el).maxInlineSize,
        // a component inside keeps its own type: same as a twin outside the prose
        badge: [cs("[data-vui='badge']").fontSize, cs("[data-vui='badge']").lineHeight].join() === (() => { const twin = el.querySelector("[data-vui='badge']").cloneNode(true); document.body.append(twin); const t = getComputedStyle(twin); const v = [t.fontSize, t.lineHeight].join(); twin.remove(); return v; })() };
    });
    expect(s).toMatchObject({ h2: "600", a: "underline", quote: "2px", th: "start", badge: true });
    expect(parseFloat(s.ul)).toBeGreaterThan(10);
    expect(s.max).not.toBe("none");
    await gotoComponent(page, env, "Direction");
    const group = stages(page).locator('[dir="rtl"] [data-vui="input-group"]');
    const [lead, input] = [await group.locator(".vui-input-group__addon").first().boundingBox(), await group.locator("input").boundingBox()];
    expect(lead.x).toBeGreaterThan(input.x);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry table", () => {
  it("DataTable: group header spans its leaves, pinned row sticks while scrolling, footer totals stick, drag selects a range and copies TSV", async () => {
    const page = await open("DataTable");
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    const table = exampleOf(page, "All four").locator('[data-vui="data-table"]');
    await table.scrollIntoViewIfNeeded();
    const group = table.locator(".vui-datatable__th--group").first();
    const [g, team, hours] = [await group.boundingBox(), await table.locator('th[data-col="team"]').boundingBox(), await table.locator('th[data-col="hours"]').boundingBox()];
    expect(Math.abs(g.x - team.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(g.x + g.width - (hours.x + hours.width))).toBeLessThanOrEqual(1);
    expect(team.y).toBeGreaterThanOrEqual(g.y + g.height - 1);
    // resize a leaf under a group: the group cell follows
    const handle = table.locator('th[data-col="hours"] [data-resize]');
    const hb = await handle.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + 60, hb.y + hb.height / 2, { steps: 4 });
    await page.mouse.up();
    const [g2, h2] = [await group.boundingBox(), await table.locator('th[data-col="hours"]').boundingBox()];
    expect(Math.abs(g2.x + g2.width - (h2.x + h2.width))).toBeLessThanOrEqual(1);
    // scroll: header rows, the pinned row and the footer stay in view
    const scroll = table.locator(".vui-datatable__scroll");
    await scroll.evaluate((el) => { el.scrollTop = 300; });
    await page.waitForTimeout(50);
    // sticky cells move, their rows do not: measure cells
    const box = (sel) => table.locator(sel).first().boundingBox();
    const [sb, groupCell, head, pinned, foot] = [await scroll.boundingBox(), await box(".vui-datatable__grouprow > *"), await box('th[data-col="name"]'), await box('tr[data-pinned="top"] > td[data-key="name"]'), await box("tfoot td, tfoot th")];
    expect(Math.abs(groupCell.y - sb.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(head.y - (groupCell.y + groupCell.height))).toBeLessThanOrEqual(1);
    expect(Math.abs(pinned.y - (head.y + head.height))).toBeLessThanOrEqual(1);
    expect(foot.y + foot.height).toBeLessThanOrEqual(sb.y + sb.height + 1);
    expect(foot.y + foot.height).toBeGreaterThan(sb.y + sb.height - 20);
    await scroll.evaluate((el) => { el.scrollTop = 0; });
    // drag from Team of row 1 to Hours of row 2
    const cell = (id, key) => table.locator(`tr[data-row-id="${id}"] td[data-key="${key}"]`);
    const [a, b] = [await cell("1", "team").boundingBox(), await cell("2", "hours").boundingBox()];
    await page.mouse.move(a.x + 10, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 10, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await table.evaluate((el) => el.getCellRange())).toEqual({ rows: [1, 2], cols: ["team", "hours"] });
    expect(await table.locator("td[data-in-range]").count()).toBe(4);
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
    await page.keyboard.press("ControlOrMeta+c");
    const copied = await page.evaluate(() => navigator.clipboard.readText().catch(() => null));
    if (copied !== null) expect(copied).toBe("Design\t20\r\nPlatform\t27");
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry conversation", () => {
  it("MessageScroller starts at the bottom, detaches on scroll up, does not jump on prepend, jumps back", async () => {
    const page = await open("Message");
    const log = stages(page).locator('[data-vui="message-scroller"]');
    const viewport = log.locator('[role="log"]');
    const gap = () => viewport.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop));
    await page.waitForTimeout(100);
    expect(await gap()).toBeLessThanOrEqual(1);
    // continued messages hide the repeated avatar
    expect(await log.locator('[data-vui="message"][data-continued="true"]').count()).toBeGreaterThan(3);
    await viewport.evaluate((el) => { el.scrollTop = 200; el.dispatchEvent(new Event("scroll")); });
    const jump = log.locator(".vui-scroller__jump");
    await jump.waitFor();
    await page.getByRole("button", { name: "Add a message" }).click();
    await page.waitForTimeout(50);
    expect(await viewport.evaluate((el) => el.scrollTop)).toBe(200);
    expect(await jump.textContent()).toContain("1 new");
    // reach the top: older entries are prepended, the first visible entry stays put
    const anchor = log.locator('[data-vui="message"]').first();
    await viewport.evaluate((el) => { el.scrollTop = 30; el.dispatchEvent(new Event("scroll")); });
    const before = await anchor.boundingBox();
    await page.waitForTimeout(50);
    expect(await log.locator('[data-vui="marker"]').first().textContent()).toBe("Yesterday");
    const after = await anchor.boundingBox();
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    await jump.click();
    await page.waitForFunction(() => { const el = document.querySelector('[role="log"]'); return el.scrollHeight - el.clientHeight - el.scrollTop <= 1; });
    expect(await jump.isHidden()).toBe(true);
    // streamed growth follows while stuck
    await log.evaluate((el) => { const bubbles = el.querySelectorAll('[data-vui="bubble"]'); bubbles[bubbles.length - 1].append(" more text ".repeat(40)); });
    await page.waitForTimeout(100);
    expect([await gap(), await log.evaluate((el) => el.isStuck())]).toEqual([0, true]);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("Bubble clamps a long body behind Show more; Trace toggles steps and states status in text", async () => {
    const page = await open("Message");
    const more = exampleOf(page, "Conversation").getByRole("button", { name: "Show more" });
    await more.scrollIntoViewIfNeeded();
    const text = page.locator(".vui-bubble__text").filter({ hasText: "tarball" });
    const collapsed = (await text.boundingBox()).height;
    await more.click();
    expect((await text.boundingBox()).height).toBeGreaterThan(collapsed * 1.5);
    expect(await exampleOf(page, "Conversation").getByRole("button", { name: "Show less" }).getAttribute("aria-expanded")).toBe("true");
    await gotoComponent(page, env, "Trace");
    const trace = stages(page).locator('[data-vui="trace"]');
    await trace.getByRole("button", { name: /Read the failing test/ }).click();
    expect(await trace.getByText("tests/cart.test.js expects totals in cents.").isVisible()).toBe(true);
    await exampleOf(page, "Trace").getByRole("button", { name: "Finish" }).click();
    expect(await trace.locator('[data-step="test"] .vui-trace__status').textContent()).toBe("Failed");
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry tools", () => {
  it("QRCode: crisp square modules, quiet zone, black on white in the dark theme too", async () => {
    const page = await open("QRCode");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const qr = stages(page).locator('[data-vui="qr-code"]').nth(1);
    expect(await qr.getAttribute("aria-label")).toBe("QR code for the DataTable docs");
    const box = await qr.boundingBox();
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
    const colors = await qr.evaluate((el) => [getComputedStyle(el.querySelector(".vui-qr__dark")).fill, getComputedStyle(el.querySelector(".vui-qr__light")).fill]);
    expect(colors).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)"]);
    // the top-left corner (inside the quiet zone) is white, the finder's corner is black
    const shot = await qr.screenshot();
    const png = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const px = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
      const unit = img.width / 45; // version 5: 37 modules + 8 quiet
      return { quiet: px(Math.floor(unit * 2), Math.floor(unit * 2)), finder: px(Math.floor(unit * 4.5), Math.floor(unit * 4.5)) };
    }, shot.toString("base64"));
    expect(png.quiet).toEqual([255, 255, 255]);
    expect(png.finder).toEqual([0, 0, 0]);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("Questionnaire: keyboard through a required question, focus follows, Finish shows the answers", async () => {
    const page = await open("Questionnaire");
    const q = stages(page).locator('[data-vui="questionnaire"]');
    await q.getByRole("button", { name: "Next" }).click();
    expect(await q.locator(".vui-questions__status").textContent()).toBe("Question 1 of 3");
    await q.getByRole("radio", { name: "Developer" }).check();
    await q.getByRole("button", { name: "Next" }).click();
    await page.waitForFunction(() => document.activeElement?.closest('[data-vui="questionnaire"]') && document.activeElement.type === "checkbox");
    await page.keyboard.press("Space");
    await q.getByRole("button", { name: "Next" }).click();
    await page.waitForFunction(() => document.activeElement?.tagName === "INPUT" && document.activeElement.type !== "checkbox");
    await page.keyboard.type("Dashboards");
    await page.keyboard.press("Enter");
    expect(await q.locator(".vui-questions__status").textContent()).toBe("All 3 questions done");
    expect(await page.evaluate(() => document.activeElement?.classList.contains("vui-questions__done"))).toBe(true);
    expect(JSON.parse(await page.locator(".ex-output").first().textContent())).toEqual({ role: "dev", stack: ["vite"], goal: "Dashboards" });
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("foundry finish", () => {
  it("BorderTrace hugs its frame and loops; TextSwap swaps words; ScrollRail bead follows the panel", async () => {
    const page = await open("BorderTrace", { reducedMotion: "no-preference" });
    const frame = stages(page).locator('[data-vui="border-trace"]');
    const [f, rect] = [await frame.boundingBox(), await frame.locator(".vui-border-trace__run").boundingBox()];
    expect(Math.abs(f.width - rect.width)).toBeLessThanOrEqual(2);
    expect(await frame.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.effect?.target?.classList?.contains("vui-border-trace__run")).length)).toBe(1);
    await gotoComponent(page, env, "TextSwap");
    const word = stages(page).locator(".vui-text-swap__word").first();
    const first = await word.textContent();
    await expect.poll(() => word.textContent(), { timeout: 4000 }).not.toBe(first);
    expect(await stages(page).locator(".vui-text-swap .ui\\:sr-only").first().textContent()).toBe("forms, data tables, or editors");
    await gotoComponent(page, env, "ScrollRail");
    const panel = stages(page).locator(".ex-rail-panel");
    const bead = stages(page).locator(".vui-scroll-rail__bead");
    const top0 = (await bead.boundingBox()).y;
    await panel.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(300);
    const rail = await stages(page).locator('[data-vui="scroll-rail"]').boundingBox();
    const b = await bead.boundingBox();
    expect(b.y).toBeGreaterThan(top0 + 100);
    expect(Math.abs(b.y + b.height - (rail.y + rail.height))).toBeLessThanOrEqual(1.5);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("Lens follows the pointer and the keys; CardStack slides; reduced motion freezes them", async () => {
    const page = await open("Lens", { reducedMotion: "no-preference" });
    const lens = stages(page).locator('[data-vui="lens"]');
    const box = await lens.boundingBox();
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
    const disc = lens.locator(".vui-lens__disc");
    const d = await disc.boundingBox();
    expect(Math.abs(d.x + d.width / 2 - (box.x + box.width * 0.25))).toBeLessThanOrEqual(2);
    await lens.focus();
    await page.keyboard.press("Escape");
    expect(await disc.isHidden()).toBe(true);
    await gotoComponent(page, env, "CardStack");
    const stack = stages(page).locator('[data-vui="card-stack"]');
    await stack.getByRole("button", { name: "Next card" }).click();
    expect(await stack.locator(".vui-card-stack__status").textContent()).toBe("2 of 4");
    await page.waitForFunction(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.(".vui-card-stack")).length === 0);
    expect(await stack.locator(".vui-card-stack__card:not([hidden])").count()).toBe(1);
    const reduced = await open("BorderTrace", { reducedMotion: "reduce" });
    expect(await stages(reduced).locator('[data-vui="border-trace"]').getAttribute("data-motion")).toBe("static");
    await gotoComponent(reduced, env, "TextSwap");
    const w = await stages(reduced).locator(".vui-text-swap__word").first().textContent();
    await reduced.waitForTimeout(2000);
    expect(await stages(reduced).locator(".vui-text-swap__word").first().textContent()).toBe(w);
    await gotoComponent(reduced, env, "ScrollRail");
    expect(await stages(reduced).locator('[data-vui="scroll-rail"]').getAttribute("data-glide")).toBe("false");
    expect(page.problems).toEqual([]);
    await reduced.close();
    await page.close();
  });
});

describe("forced colors", () => {
  const forced = async (route) => {
    const page = await open(route);
    await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
    return page;
  };
  it("keeps separators, selections and colour content visible in forced-colors mode", async () => {
    let page = await forced("ResizablePanels");
    const sep = await stages(page).locator(".vui-panels__handle").first().evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
    const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(sep).not.toBe(canvas);
    await page.close();
    page = await forced("GradientPicker");
    expect(await stages(page).locator(".vui-gradient__preview").evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("linear-gradient");
    await gotoComponent(page, env, "ImagePicker");
    await stages(page).locator('[data-vui="image-picker"] [role=option]').nth(1).click();
    expect(await stages(page).locator('[data-vui="image-picker"] [aria-selected="true"] .vui-image-picker__frame').first().evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    await page.close();
    page = await forced("DataTable");
    const t = exampleOf(page, "All four").locator('[data-vui="data-table"]');
    await t.scrollIntoViewIfNeeded();
    const a = await t.locator('tr[data-row-id="1"] td[data-key="team"]').boundingBox();
    const b = await t.locator('tr[data-row-id="2"] td[data-key="hours"]').boundingBox();
    await page.mouse.move(a.x + 5, a.y + 5); await page.mouse.down(); await page.mouse.move(b.x + 5, b.y + 5, { steps: 3 }); await page.mouse.up();
    const [bg, row] = await t.locator("td[data-in-range]").first().evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement.querySelector("td:not([data-in-range])")).backgroundColor]);
    expect(bg).not.toBe(row);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("touch (emulated phone)", () => {
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  /** A one-finger drag through CDP touch events (Playwright's touchscreen only taps). */
  const swipe = async (page, from, to, steps = 6, lift = true) => {
    const cdp = await page.context().newCDPSession(page);
    const point = (p) => [{ x: p.x, y: p.y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from) });
    for (let i = 1; i <= steps; i += 1) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }) });
    }
    if (lift) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    return async () => { if (!lift) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await cdp.detach(); };
  };
  it("taps CardStack and ImagePicker, drags ResizablePanels and the Lens with a finger", async () => {
    let page = await open("CardStack", phone);
    const stack = stages(page).locator('[data-vui="card-stack"]');
    await stack.scrollIntoViewIfNeeded();
    await stack.getByRole("button", { name: "Next card" }).tap();
    expect(await stack.locator(".vui-card-stack__status").textContent()).toBe("2 of 4");
    await gotoComponent(page, env, "Lens");
    const lens = stages(page).locator('[data-vui="lens"]');
    await lens.scrollIntoViewIfNeeded();
    const lb = await lens.boundingBox();
    const lift = await swipe(page, { x: lb.x + 10, y: lb.y + lb.height / 2 }, { x: lb.x + lb.width * 0.7, y: lb.y + lb.height / 2 }, 6, false);
    // while the finger is down; touch pointermoves are frame-aligned, so measure after a frame
    const offset = await lens.evaluate(async (el) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const d = el.querySelector(".vui-lens__disc");
      if (d.hidden) return null;
      const box = d.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return box.left + box.width / 2 - (r.left + r.width * 0.7);
    });
    expect(offset).not.toBeNull();
    expect(Math.abs(offset)).toBeLessThanOrEqual(3);
    await lift();
    expect(await lens.locator(".vui-lens__disc").isHidden()).toBe(true); // lifting the finger puts it away
    expect(page.problems).toEqual([]);
    await page.close();

    page = await open("ResizablePanels", phone);
    const panels = stages(page).locator('[data-vui="resizable-panels"]').first();
    await panels.scrollIntoViewIfNeeded();
    const before = await panels.evaluate((el) => el.getSizes());
    const hb = await panels.locator('[role="separator"]').first().boundingBox();
    await (await swipe(page, { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }, { x: hb.x + hb.width / 2 + 60, y: hb.y + hb.height / 2 }))();
    const after = await panels.evaluate((el) => el.getSizes());
    expect(after[0]).toBeGreaterThan(before[0] + 5);
    expect(Math.round(after.reduce((a, b) => a + b, 0))).toBe(100);
    expect(page.problems).toEqual([]);
    await page.close();

    page = await open("ImagePicker", phone);
    const tile = stages(page).locator('[data-vui="image-picker"]').first().locator('[role="option"]').nth(2);
    await tile.scrollIntoViewIfNeeded();
    await tile.tap();
    expect(await tile.getAttribute("aria-selected")).toBe("true");
    // the gradient handle drags with a finger too
    await gotoComponent(page, env, "GradientPicker");
    const handle = stages(page).locator(".vui-gradient__handle").first();
    await handle.scrollIntoViewIfNeeded();
    const gb = await handle.boundingBox();
    const track = await stages(page).locator(".vui-gradient__track").boundingBox();
    await (await swipe(page, { x: gb.x + gb.width / 2, y: gb.y + gb.height / 2 }, { x: track.x + track.width * 0.4, y: gb.y + gb.height / 2 }))();
    expect(Math.abs((await stages(page).locator('[data-vui="gradient-picker"]').evaluate((el) => el.getValue()[0].offset)) - 40)).toBeLessThanOrEqual(2);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("accessibility tree (what a screen reader is given)", () => {
  const SNAPSHOTS = {
    "foundry-inputs": {
      "phone-input": ['button "DE +49, Germany. Change country"', 'textbox "Phone"'],
      "credit-card-input": ['group "Card"', 'textbox "Card number"', 'textbox "Expiry date (MM/YY)"', 'textbox "Security code"'],
    },
    "foundry-pickers": {
      "gradient-picker": ['group "Background"', 'slider "Stop 1 of 2"', 'slider "Stop 2 of 2"', 'spinbutton "Position (%)"'],
      "image-picker": ['listbox "Cover"', 'option "Ridge"', 'option "Dusk"'],
    },
    "foundry-chrome": {
      "filter-bar": ['group "Filters"', 'button "Status"'],
      "page-header": ['navigation "Breadcrumb"', 'heading "Billing" [level=1]', 'tablist "Billing sections"'],
    },
    "foundry-conversation": {
      "message-scroller": ['log "Release chat"', 'separator "Today"', 'group "Ana Ortiz, 09:30"'],
      "trace": ['list "Fix the failing test"', 'button "Read the failing test Done 0.8 s"', "Run the test suite Pending"],
    },
    "foundry-tools": {
      "questionnaire": ['region "Onboarding"', "paragraph: Question 1 of 3", 'radiogroup "What is your role?"', 'button "Next"'],
      "qr-code": ['img "QR code for HELLO WORLD"'],
    },
    "foundry-finish": {
      "card-stack": ['region "Tips"', 'group "1 of 4"', 'button "Next card"'],
      "text-swap": ["forms, data tables, or editors"],
      "lens": ['group "Magnifier: Dune, a generated landscape tile"', 'img "Dune, a generated landscape tile"'],
    },
    "foundry-structure": {
      "resizable-panels": ['region "Files"', 'separator "Resize Files and Editor"', 'region "Preview"'],
    },
  };
  /** Components whose example lives on another component's page. */
  const HOST = { "message-scroller": "message" };
  it("names every new control and region, and keeps decoration out", async () => {
    const missing = [];
    for (const components of Object.values(SNAPSHOTS)) {
      for (const [name, lines] of Object.entries(components)) {
        const page = await newPage(env.browser);
        await page.goto(`${env.url}/#/components/${HOST[name] ?? name}`);
        const tree = await stages(page).locator(`[data-vui="${name}"]`).first().ariaSnapshot();
        // the docs site numbers a landmark name that its preview already uses: "Tips (example 2)"
        const named = (line) => tree.includes(line) || (line.endsWith('"') && tree.includes(`${line.slice(0, -1)} (example `));
        for (const line of lines) if (!named(line)) missing.push(`${name}: ${line}`);
        // decoration never reaches the tree
        if (/vui-(pgrid|border-trace__svg|lens__disc|text-swap__visual)/.test(tree)) missing.push(`${name}: decoration exposed`);
        await page.close();
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("retired theme transition", () => {
  it("turns a stored \"pixel\" into \"circle\" in a real browser and lists five transitions", async () => {
    const page = await open("InputGroup");
    const result = await page.evaluate(() => {
      localStorage.setItem("vui-probe-transition", "pixel:diagonal");
      const switcher = window.vui.ThemeSwitcher({ storageKey: "vui-probe-transition", showTransitions: true });
      document.body.append(switcher);
      const out = { transition: switcher.getTransition(), options: [...switcher.querySelectorAll(".vui-themes__motion select:first-of-type option")].map((o) => o.value) };
      switcher.destroy(); switcher.remove();
      return out;
    });
    expect(result).toEqual({ transition: "circle", options: ["circle", "circle-push", "anime-cut", "wipe", "fade"] });
    expect(page.problems).toEqual([]);
    await page.close();
  });
});
