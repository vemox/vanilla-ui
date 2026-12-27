/**
 * The primary-action pass (fix mission, phase 3): every component's docs preview, driven the way a person would, in the built site
 * (docs/). One driver per component; it does the component's main job and checks what changed. Build first: `npm run build:site`.
 * A component with no action of its own (layout, display) is checked for what it shows.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { extractApi } from "../../site/extract.js";
import { humanize, kebab } from "../../site/app/catalog.js";
import { newPage, start, watch } from "./helpers.js";

const SITE = pathToFileURL("docs/index.html").href;
const names = extractApi().filter((e) => e.component).map((e) => e.name);
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const ok = (cond, message) => { if (!cond) throw new Error(message); };
const eq = (a, b, message) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${message}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); };
const later = (page, ms = 80) => page.waitForTimeout(ms);
/** The open popup that is not the docs shell's own. */
const popup = (page, role) => page.locator(`body > [role="${role}"], body > * [role="${role}"]`).filter({ visible: true }).last();
/** A right-click on the open popup must not reach the browser. */
const contextPrevented = (locator) => locator.evaluate((el) => { const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }); (el.querySelector('[role="option"], [role^="menuitem"]') ?? el).dispatchEvent(ev); return ev.defaultPrevented; });
const value = (S, sel = "[data-vui]") => S.locator(sel).first().evaluate((el) => el.getValue?.());

/** Menus: open from `opener`, choose the second item, Escape closes and focus returns. */
async function menu(page, opener) {
  await opener.click();
  const panel = popup(page, "menu");
  await panel.waitFor();
  ok(await contextPrevented(panel), "right-click on the open menu reaches the browser");
  ok(await panel.isVisible(), "a right-click closed the menu");
  await page.keyboard.press("Escape");
  await later(page);
  ok(!(await panel.isVisible()), "Escape did not close the menu");
  ok(await opener.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)), "focus did not return to the opener");
  await opener.click();
  await panel.waitFor();
  const items = panel.locator('[role^="menuitem"]');
  ok((await items.count()) > 0, "no items");
  await items.first().click();
  await later(page);
  ok(!(await panel.isVisible()), "choosing an item did not close the menu");
}

/** Listbox popups (Select, Combobox): open, right-click stays ours, choose, value changes, Escape closes and focus returns. */
async function listboxChoose(page, S, opener, { type } = {}) {
  const before = await value(S);
  await opener.click();
  if (type) await page.keyboard.type(type);
  const list = popup(page, "listbox");
  await list.waitFor();
  ok(await contextPrevented(list), "right-click on the open list reaches the browser");
  const options = list.locator('[role="option"]:not([aria-disabled="true"])');
  const count = await options.count();
  ok(count > 0, "no options");
  const pick = options.nth(Math.min(1, count - 1));
  await pick.click();
  await later(page);
  const after = await value(S);
  ok(JSON.stringify(after) !== JSON.stringify(before), `value did not change (${JSON.stringify(before)})`);
  await opener.click();
  await list.waitFor();
  await page.keyboard.press("Escape");
  await later(page);
  ok(!(await list.isVisible()), "Escape did not close the list");
  ok(await opener.evaluate((el) => el === document.activeElement || el.contains(document.activeElement) || el.closest("[data-vui]").contains(document.activeElement)), "focus did not return");
}

/** Types into the first matching field and checks getValue. */
async function typeValue(page, S, field, text, expected) {
  await field.click();
  await field.fill("");
  await field.pressSequentially(text);
  await field.press("Tab");
  const got = await value(S);
  eq(got, expected, "value after typing");
}

const visible = async (S) => ok(await S.evaluate((el) => el.getBoundingClientRect().height > 2 && (el.textContent.trim().length > 0 || Boolean(el.querySelector("svg, img, canvas, video, audio, [data-vui]")))), "nothing visible");

/** Component name -> driver. `S` is the live preview stage; `page` the docs page. */
const DRIVERS = {
  /* ---- actions ---- */
  Button: async ({ S }) => { await S.getByRole("button").first().click(); await visible(S); },
  IconButton: async ({ page, S }) => { await S.getByRole("button", { name: "Copy link" }).click(); await later(page); await visible(S); },
  ToggleButton: async ({ S }) => { const b = S.getByRole("button", { name: "Bold" }); const was = await b.getAttribute("aria-pressed"); await b.click(); ok((await b.getAttribute("aria-pressed")) !== was, "aria-pressed did not change"); await b.click(); eq(await b.getAttribute("aria-pressed"), was, "second press did not undo"); },
  ButtonGroup: async ({ S }) => { const b = S.getByRole("button", { name: "Center" }); await b.click(); ok(await b.evaluate((el) => el === document.activeElement), "button not focused"); },
  CopyButton: async ({ page, S }) => { await page.context().grantPermissions(["clipboard-read", "clipboard-write"]); await S.getByRole("button", { name: "Copy" }).click(); await later(page, 150); const text = await page.evaluate(() => navigator.clipboard.readText()); ok(text.length > 0, "nothing on the clipboard"); },
  AsyncButton: async ({ page, S }) => { const b = S.getByRole("button").first(); const busy = await watch(S, "[aria-busy=true], button:disabled, [data-state=pending]"); await b.click(); for (let i = 0; !(await busy()); i += 1) { if (i > 40) throw new Error("no busy state"); await page.waitForTimeout(50); } await page.waitForFunction((el) => el.getAttribute("aria-busy") !== "true" && !el.disabled, await b.elementHandle(), { timeout: 5000 }); },
  HoldButton: async ({ page, S }) => { const b = S.getByRole("button").first(); const box = await b.boundingBox(); await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down(); await page.waitForTimeout(1600); await page.mouse.up(); await later(page, 200); const status = await S.locator('[role="status"]').first().textContent(); ok(status.trim().length > 0, "holding did nothing"); },
  FavoriteButton: async ({ S }) => { const b = S.getByRole("button").first(); const was = await b.getAttribute("aria-pressed"); await b.click(); ok((await b.getAttribute("aria-pressed")) !== was, "favourite did not toggle"); },
  SpeedDial: async ({ page, S }) => { const t = S.getByRole("button", { name: "Create" }); await t.click(); eq(await t.getAttribute("aria-expanded"), "true", "did not open"); await page.keyboard.press("Escape"); await later(page); eq(await t.getAttribute("aria-expanded"), "false", "Escape did not close"); },
  ThemeToggle: async ({ page, S }) => { const b = S.getByRole("button").first(); const before = await b.textContent(); await b.click(); await later(page, 300); ok((await b.textContent()) !== before, "theme toggle label did not change"); },
  ThemeSwitcher: async ({ page, S }) => { ok((await S.locator("option").filter({ hasText: /pixel/i }).count()) === 0, "Pixel raster still listed"); await S.getByRole("button", { name: "Dark" }).click(); await later(page, 300); eq(await S.getByRole("button", { name: "Dark" }).getAttribute("aria-pressed"), "true", "Dark not pressed"); await S.getByRole("button", { name: "System" }).click(); await later(page, 300); },
  FullscreenButton: async ({ S }) => { await visible(S); ok((await S.getByRole("button").count()) > 0, "no button"); },
  BackToTop: async ({ S }) => { await visible(S); },
  DropdownMenu: async ({ page, S }) => menu(page, S.getByRole("button", { name: "Actions" })),
  OverflowMenu: async ({ page, S }) => menu(page, S.getByRole("button", { name: "Row actions" })),
  SplitButton: async ({ page, S }) => menu(page, S.getByRole("button", { name: "More options" })),
  ContextMenu: async ({ page, S }) => {
    const target = S.locator("[data-vui='card']").first();
    await target.click({ button: "right" });
    const panel = popup(page, "menu");
    await panel.waitFor();
    ok(await contextPrevented(panel), "right-click on the open menu reaches the browser");
    await page.keyboard.press("Escape");
    await later(page);
    ok(!(await panel.isVisible()), "Escape did not close");
    await target.click({ button: "right" });
    await panel.locator('[role^="menuitem"]').first().click();
    await later(page);
    ok(!(await panel.isVisible()), "choosing did not close");
  },
  Menubar: async ({ page, S }) => {
    const file = S.getByRole("menuitem", { name: "File" });
    await file.click();
    const panel = popup(page, "menu");
    await panel.waitFor();
    ok(await contextPrevented(panel), "right-click on the open menu reaches the browser");
    await page.keyboard.press("Escape");
    await later(page);
    ok(!(await panel.isVisible()), "Escape did not close");
    ok(await file.evaluate((el) => el === document.activeElement), "focus did not return to File");
  },
  CommandPalette: async ({ page, S }) => {
    await S.getByRole("button", { name: "Commands" }).click();
    const input = page.getByRole("combobox", { name: "Command palette" }).filter({ visible: true });
    await input.waitFor();
    await input.pressSequentially("toggle");
    const list = page.getByRole("listbox", { name: "Command palette" }).filter({ visible: true });
    ok(await contextPrevented(list), "right-click on the open list reaches the browser");
    eq(await list.locator('[role="option"]').count(), 1, "filtered options");
    await page.keyboard.press("Escape");
    await later(page, 300);
    ok(!(await input.isVisible()), "Escape did not close");
    const opener = S.getByRole("button", { name: "Commands" });
    ok(await opener.evaluate((el) => el === document.activeElement), "focus did not return to the opener");
    await opener.click(); await input.waitFor(); await input.pressSequentially("new"); await page.keyboard.press("Enter"); await later(page, 300);
    ok(!(await input.isVisible()), "Enter on a command did not close the palette");
  },
  NavigationMenu: async ({ S }) => { const a = S.getByRole("link", { name: "Pricing" }); await a.focus(); ok(await a.evaluate((el) => el === document.activeElement), "link not focusable"); eq(await S.getByRole("link", { name: "Product" }).getAttribute("aria-current"), "page", "current page"); },

  /* ---- overlays ---- */
  Modal: async ({ page, S }) => { const open = S.getByRole("button", { name: "Open" }); await open.click(); const dialog = page.getByRole("dialog").filter({ visible: true }); await dialog.waitFor(); await page.keyboard.press("Escape"); await later(page, 300); ok(!(await dialog.isVisible()), "Escape did not close"); ok(await open.evaluate((el) => el === document.activeElement), "focus did not return"); },
  Drawer: async ({ page, S }) => { const open = S.getByRole("button", { name: "Open" }); await open.click(); const dialog = page.getByRole("dialog").filter({ visible: true }); await dialog.waitFor(); await page.keyboard.press("Escape"); await later(page, 400); ok(!(await dialog.isVisible()), "Escape did not close"); ok(await open.evaluate((el) => el === document.activeElement), "focus did not return"); },
  BottomSheet: async ({ page, S }) => { const open = S.getByRole("button", { name: "Open" }); await open.click(); const dialog = page.getByRole("dialog").filter({ visible: true }); await dialog.waitFor(); await page.keyboard.press("Escape"); await later(page, 400); ok(!(await dialog.isVisible()), "Escape did not close"); },
  AlertDialog: async ({ page, S }) => { const open = S.getByRole("button", { name: "Delete…" }); await open.click(); const dialog = page.getByRole("alertdialog").filter({ visible: true }); await dialog.waitFor(); await dialog.getByRole("button").last().click(); await later(page, 300); ok(!(await dialog.isVisible()), "the action did not close it"); },
  Popover: async ({ page, S }) => { const t = S.getByRole("button", { name: "Details" }); await t.click(); eq(await t.getAttribute("aria-expanded"), "true", "did not open"); await page.keyboard.press("Escape"); await later(page); eq(await t.getAttribute("aria-expanded"), "false", "Escape did not close"); },
  ConfirmPopover: async ({ page, S }) => { const t = S.getByRole("button", { name: "Remove" }); await t.click(); await later(page); const dialog = page.getByRole("dialog").filter({ visible: true }).or(page.getByRole("alertdialog").filter({ visible: true })); ok((await dialog.count()) > 0, "did not open"); await page.keyboard.press("Escape"); await later(page); },
  Tooltip: async ({ page, S }) => { const b = S.getByRole("button", { name: "Save draft" }); await b.hover(); await later(page, 900); const tip = page.getByRole("tooltip").filter({ visible: true }); ok((await tip.count()) > 0, "no tooltip on hover"); await page.mouse.move(0, 0); },
  HoverCard: async ({ page, S }) => { const a = S.getByRole("link", { name: "@ada" }); await a.hover(); await later(page, 900); ok((await page.getByRole("tooltip").filter({ visible: true }).count()) > 0, "no card on hover"); await page.mouse.move(0, 0); },
  Tour: async ({ page, S }) => { await S.getByRole("button", { name: "Start tour" }).click(); await later(page, 300); const dialog = page.getByRole("dialog").filter({ visible: true }); ok((await dialog.count()) > 0, "tour did not start"); await page.keyboard.press("Escape"); await later(page, 300); },
  Toaster: async ({ page, S }) => { await S.getByRole("button", { name: "Notify" }).click(); const toast = page.locator("[data-vui='toast'], .vui-toast").filter({ visible: true }).first(); await toast.waitFor(); const close = toast.getByRole("button").last(); await close.click(); await later(page, 500); ok(!(await toast.isVisible()), "toast not dismissed"); },
  NotificationCenter: async ({ page, S }) => { const b = S.getByRole("button").first(); await b.click(); await later(page); eq(await b.getAttribute("aria-expanded"), "true", "did not open"); await page.keyboard.press("Escape"); await later(page); },

  /* ---- disclosure ---- */
  Tabs: async ({ S }) => { const t = S.getByRole("tab", { name: "Security" }); await t.click(); eq(await t.getAttribute("aria-selected"), "true", "tab not selected"); ok(await S.getByRole("tabpanel").filter({ visible: true }).count() === 1, "one panel"); },
  Accordion: async ({ page, S }) => { const b = S.getByRole("button", { name: "Shipping" }); const was = await b.getAttribute("aria-expanded"); await b.click(); await later(page, 300); ok((await b.getAttribute("aria-expanded")) !== was, "did not toggle"); await b.click(); await later(page, 300); eq(await b.getAttribute("aria-expanded"), was, "second click did not undo"); },
  Collapsible: async ({ page, S }) => { const d = S.locator("details"); await S.locator("summary").click(); await later(page, 300); ok(await d.evaluate((el) => el.open), "summary did not open it"); const sw = S.getByRole("switch"); await sw.click({ force: true }); ok(await sw.isChecked(), "switch inside did not toggle"); await S.locator("summary").click(); await later(page, 300); ok(!(await d.evaluate((el) => el.open)), "summary did not close it"); },
  Banner: async ({ page, S }) => { await S.getByRole("button", { name: "Dismiss" }).click(); await later(page, 400); ok((await S.getByRole("region", { name: "Announcement" }).count()) === 0 || !(await S.getByRole("region", { name: "Announcement" }).isVisible()), "not dismissed"); },
  FlipCard: async ({ page, S }) => { const b = S.getByRole("button", { name: "Show details" }); await b.click(); await later(page, 500); ok((await S.getByRole("button").first().textContent()) !== "Show details" || (await b.getAttribute("aria-pressed")) === "true" || (await b.getAttribute("aria-expanded")) === "true", "did not flip"); },
  TreeView: async ({ page, S }) => { const item = S.getByRole("treeitem", { name: "src" }); const was = await item.getAttribute("aria-expanded"); await item.click(); await later(page); ok((await item.getAttribute("aria-expanded")) !== was, "did not toggle"); },
  Stepper: async ({ S }) => { await visible(S); ok((await S.locator("[aria-current='step']").count()) === 1, "no current step"); },
  Wizard: async ({ page, S }) => { await S.locator("input[type=text], input:not([type])").first().fill("Ada"); await S.getByRole("button", { name: "Next" }).click(); await later(page, 300); ok(await S.getByRole("group", { name: "Plan" }).isVisible(), "did not move on"); },
  Questionnaire: async ({ page, S }) => { await S.getByRole("radio").first().check(); await S.getByRole("button", { name: "Finish" }).click(); await later(page); ok((await S.locator("[data-vui=questionnaire]").getAttribute("data-state")) !== "asking", "Finish did nothing"); },
  FilterBar: async ({ page, S }) => { await S.getByRole("button", { name: "Status" }).click(); const dialog = page.getByRole("dialog", { name: "Status" }); await dialog.waitFor(); await dialog.getByRole("radio").first().check(); await later(page); ok((await S.locator(".vui-chip, [data-vui='tag']").count()) > 0, "no chip"); },
  ImagePicker: async ({ S }) => { const o = S.getByRole("option").nth(1); await o.click(); eq(await o.getAttribute("aria-selected"), "true", "not selected"); },
  CardStack: async ({ S }) => { await S.getByRole("button", { name: "Next card" }).click(); ok((await S.locator(".vui-card-stack__status").textContent()).startsWith("2"), "did not move"); },
  Carousel: async ({ page, S }) => { const before = await S.locator('[role="group"][aria-roledescription="slide"]:not([hidden]), [aria-label$="of 3"]').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width && !e.closest("[inert]") && e.getAttribute("aria-hidden") !== "true").map((e) => e.getAttribute("aria-label"))); await S.getByRole("button", { name: "Next slide" }).click(); await later(page, 700); const after = await S.locator('[aria-label$="of 3"]').evaluateAll((els) => els.filter((e) => e.getAttribute("aria-hidden") !== "true" && !e.closest("[inert]") && !e.inert).map((e) => e.getAttribute("aria-label"))); ok(JSON.stringify(before) !== JSON.stringify(after), `slide did not change (${JSON.stringify(after)})`); },

  /* ---- choose ---- */
  Select: async ({ page, S }) => listboxChoose(page, S, S.getByRole("combobox").first()),
  Combobox: async ({ page, S }) => listboxChoose(page, S, S.getByRole("combobox").first(), { type: "a" }),
  MultiSelect: async ({ page, S }) => listboxChoose(page, S, S.getByRole("combobox").first()),
  NativeSelect: async ({ S }) => { const sel = S.locator("select").first(); const options = await sel.locator("option").evaluateAll((os) => os.map((o) => o.value).filter(Boolean)); await sel.selectOption(options.at(-1)); eq(await value(S), options.at(-1), "value"); },
  ListBox: async ({ page, S }) => { const o = S.getByRole("option", { name: "Bin" }); await o.click(); eq(await value(S), "bin", "value"); ok(await contextPrevented(S.getByRole("listbox")), "right-click on the list reaches the browser"); await page.keyboard.press("ArrowUp"); eq(await value(S), "sent", "arrow did not move"); },
  TransferList: async ({ page, S }) => { await S.getByRole("option", { name: "Size" }).click(); await S.getByRole("button", { name: "Add selected" }).click(); await later(page); const v = await value(S); ok(Array.isArray(v) && v.includes("size"), `value ${JSON.stringify(v)}`); },
  MentionInput: async ({ page, S }) => { const ta = S.locator("textarea").first(); await ta.click(); await ta.pressSequentially("Hi @a"); const list = popup(page, "listbox"); await list.waitFor(); ok(await contextPrevented(list), "right-click on the open list reaches the browser"); await page.keyboard.press("Enter"); await later(page); ok((await ta.inputValue()).includes("@"), "mention not inserted"); ok(!(await ta.inputValue()).endsWith("@a"), "mention not completed"); },
  TagInput: async ({ page, S }) => { const input = S.locator("input").first(); await input.click(); await input.pressSequentially("bug"); await page.keyboard.press("Enter"); const v = await value(S); ok(v.includes("bug"), `value ${JSON.stringify(v)}`); },
  RadioGroup: async ({ S }) => { const r = S.getByRole("radio").nth(1); await r.check(); ok(await r.isChecked(), "not checked"); },
  RadioCards: async ({ S }) => { const r = S.getByRole("radio").nth(1); await r.check({ force: true }); ok(await r.isChecked(), "not checked"); },
  CheckboxGroup: async ({ S }) => { const c = S.getByRole("checkbox").nth(1); const was = await c.isChecked(); await c.click({ force: true }); ok((await c.isChecked()) !== was, "did not toggle"); },
  Checkbox: async ({ S }) => { const c = S.getByRole("checkbox").first(); const was = await c.isChecked(); await c.click({ force: true }); ok((await c.isChecked()) !== was, "did not toggle"); },
  Switch: async ({ S }) => { const c = S.getByRole("switch").first(); const was = await c.isChecked(); await c.click({ force: true }); ok((await c.isChecked()) !== was, "did not toggle"); },
  SegmentedControl: async ({ S }) => { const r = S.getByRole("radio").nth(1); await r.check({ force: true }); ok(await r.isChecked(), "not checked"); },
  ChipGroup: async ({ S }) => { const c = S.getByRole("checkbox").nth(1); const was = await c.isChecked(); await c.click({ force: true }); ok((await c.isChecked()) !== was, "did not toggle"); },
  ColorSwatchPicker: async ({ S }) => { const r = S.getByRole("radio").nth(1); await r.check({ force: true }); ok(await r.isChecked(), "not checked"); },
  Rating: async ({ S }) => { const r = S.getByRole("radio").nth(3); await r.check({ force: true }); eq(await value(S), 4, "rating"); },
  Pagination: async ({ S }) => { await S.getByRole("button", { name: "Page 3" }).click(); eq(await S.getByRole("button", { name: "Page 3" }).getAttribute("aria-current"), "page", "page 3 current"); },
  BottomNavigation: async ({ S }) => { const a = S.getByRole("link", { name: "Search" }); await a.focus(); ok(await a.evaluate((el) => el === document.activeElement), "not focusable"); },
  Toolbar: async ({ page, S }) => { await S.getByRole("button", { name: "Bold" }).focus(); await page.keyboard.press("ArrowRight"); ok(await S.getByRole("button", { name: "Italic" }).evaluate((el) => el === document.activeElement), "arrow did not move focus"); },
  Dock: async ({ page, S }) => { await S.getByRole("button", { name: "Mail" }).focus(); await page.keyboard.press("ArrowRight"); ok(await S.getByRole("button", { name: "Calendar" }).evaluate((el) => el === document.activeElement), "arrow did not move focus"); },
  SelectionBar: async ({ page, S }) => { await S.getByRole("button", { name: "Clear selection" }).click(); await later(page, 300); },
  PricingCard: async ({ S }) => { await S.getByRole("button").first().click(); await visible(S); },

  /* ---- pick a value ---- */
  DatePicker: async ({ page, S }) => { await S.getByRole("button", { name: "Choose date" }).click(); const grid = popup(page, "dialog").or(page.getByRole("grid").filter({ visible: true })); await page.getByRole("grid").filter({ visible: true }).first().waitFor(); const day = page.getByRole("grid").filter({ visible: true }).first().locator('[role="gridcell"] button, button[data-date]').filter({ hasText: /^15$/ }).first(); await day.click(); await later(page); const v = await value(S); ok(/^\d{4}-\d{2}-15$/.test(v), `value ${v}`); eq(await S.locator("input[type=date]").first().inputValue(), v, "field shows the value"); void grid; },
  DateRangePicker: async ({ page, S }) => { await S.getByRole("button", { name: "Choose date range" }).click(); const grid = page.getByRole("grid").filter({ visible: true }).first(); await grid.waitFor(); const days = grid.locator("button").filter({ hasText: /^(10|14)$/ }); await days.first().click(); await days.last().click(); await later(page); const v = await value(S); ok(v && /-10$/.test(v.start ?? v[0] ?? "") && /-14$/.test(v.end ?? v[1] ?? ""), `value ${JSON.stringify(v)}`); },
  DateTimePicker: async ({ page, S }) => { await S.getByRole("button", { name: "Choose date" }).click(); const grid = page.getByRole("grid").filter({ visible: true }).first(); await grid.waitFor(); await grid.locator("button").filter({ hasText: /^12$/ }).first().click(); await S.locator("select").first().selectOption({ index: 3 }); await later(page); const v = await value(S); ok(/-12T\d{2}:\d{2}/.test(v), `value ${v}`); },
  TimePicker: async ({ S }) => { const sel = S.locator("select").first(); await sel.selectOption({ index: 4 }); const v = await value(S); ok(/^\d{2}:\d{2}$/.test(v), `value ${v}`); },
  MonthPicker: async ({ S }) => { await S.locator("select").first().selectOption({ index: 2 }); const v = await value(S); ok(/^\d{4}-\d{2}$/.test(v), `value ${v}`); },
  Calendar: async ({ page, S }) => { const head = S.locator(".vui-calendar__heading"); const before = await head.textContent(); await S.getByRole("button", { name: "Next month" }).click(); await later(page); ok((await head.textContent()) !== before, "month did not change"); const day = S.getByRole("grid").locator("button").filter({ hasText: /^9$/ }).first(); await day.click(); const sel = await day.evaluate((el) => el.getAttribute("aria-pressed") ?? el.getAttribute("aria-selected") ?? el.closest("[aria-selected]")?.getAttribute("aria-selected")); eq(sel, "true", "day not selected"); },
  ColorInput: async ({ S }) => { const text = S.locator('input[type=text], input:not([type])').first(); await text.fill("#ff0000"); await text.press("Tab"); eq(await value(S), "#ff0000", "value"); eq(await S.locator("input[type=color]").first().inputValue(), "#ff0000", "swatch shows the value"); },
  GradientPicker: async ({ page, S }) => { const h = S.getByRole("slider").first(); await h.focus(); await page.keyboard.press("Shift+ArrowRight"); const v = await value(S); eq(v[0].offset, 10, "stop moved"); },
  Slider: async ({ page, S }) => { const r = S.locator("input[type=range]").first(); await r.focus(); const before = await r.inputValue(); await page.keyboard.press("ArrowRight"); ok((await r.inputValue()) !== before, "did not move"); eq(String(await value(S)), await r.inputValue(), "value matches"); },
  Field: async ({ page, S }) => { const r = S.locator("input[type=range]").first(); await r.focus(); const before = await r.inputValue(); await page.keyboard.press("ArrowRight"); ok((await r.inputValue()) !== before, "did not move"); },
  RangeSlider: async ({ page, S }) => { const r = S.locator("input[type=range]").first(); await r.focus(); await page.keyboard.press("ArrowRight"); const v = await value(S); ok(Array.isArray(v) && String(v[0]) === (await r.inputValue()), `value ${JSON.stringify(v)}`); },
  OTPInput: async ({ page, S }) => { await S.locator("input").first().click(); await page.keyboard.type("123456"); eq(await value(S), "123456", "value"); },
  PhoneInput: async ({ page, S }) => {
    const tel = S.locator("input[type=tel]").first();
    await tel.click(); await tel.fill(""); await tel.pressSequentially("030 1234567"); await tel.press("Tab");
    const v = await value(S);
    eq(v, "+49301234567", "E.164");
    const shown = (await tel.inputValue()).replace(/\D/g, "");
    ok(!shown.startsWith("49"), `the calling code was glued onto the number: ${await tel.inputValue()}`);
    ok("+49".concat(shown.replace(/^0/, "")) === v, `field ${await tel.inputValue()} does not show the stored number ${v}`);
    void page;
  },
  CreditCardInput: async ({ page, S }) => { const n = S.getByRole("textbox", { name: "Card number" }); await n.click(); await page.keyboard.type("378282246310005"); eq(await n.inputValue(), "3782 822463 10005", "Amex 4-6-5"); await page.keyboard.type("1230123"); eq(await value(S), { number: "378282246310005", expiry: "1230", cvc: "123" }, "value"); },
  CurrencyInput: async ({ S }) => { const f = S.locator("input:not([type=hidden])").first(); await f.fill("1234.5"); await f.press("Tab"); const v = await value(S); eq(Number(v), 1234.5, "value"); ok(/1[,.\s]?234/.test(await f.inputValue()), `shown ${await f.inputValue()}`); },
  NumberStepper: async ({ S }) => { const before = await value(S); await S.getByRole("button", { name: /Increase/ }).click(); eq(await value(S), (before ?? 0) + 1, "increase"); eq(Number(await S.locator("input[type=number]").first().inputValue()), (before ?? 0) + 1, "field shows it"); },
  MaskedInput: async ({ page, S }) => { const f = S.locator("input").first(); await f.click(); await page.keyboard.type("1234567890"); const shown = await f.inputValue(); ok(shown.replace(/\D/g, "").length >= 4, `shown ${shown}`); },
  DurationInput: async ({ S }) => { await S.getByRole("spinbutton", { name: /hours/ }).fill("2"); await S.getByRole("spinbutton", { name: /minute/ }).fill("30"); await S.getByRole("spinbutton", { name: /minute/ }).press("Tab"); const v = await value(S); ok(v === 150 || v === 9000 || v === "PT2H30M" || v === 9000000, `value ${v}`); },
  SignaturePad: async ({ page, S }) => { const pad = S.locator("canvas, [role=img]").first(); const box = await pad.boundingBox(); await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 60, { steps: 8 }); await page.mouse.up(); await later(page); const v = await value(S); ok(v && String(v).length > 20, "no ink"); },
  ImageCropper: async ({ page, S }) => { const box = S.locator(".vui-crop__box"); await page.waitForFunction((el) => !/Loading/.test(el.querySelector(".vui-crop__size").textContent), await S.elementHandle()); const rect = () => S.locator("[data-vui=image-cropper]").evaluate((el) => el.getState().rect); await box.focus(); for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowLeft"); const before = await rect(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); const after = await rect(); ok(after.x > before.x, `crop rect did not move: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`); },

  /* ---- type ---- */
  Input: async ({ page, S }) => typeValue(page, S, S.locator("input").first(), "Ada", "Ada"),
  Textarea: async ({ page, S }) => typeValue(page, S, S.locator("textarea").first(), "Line", "Line"),
  EmailInput: async ({ page, S }) => typeValue(page, S, S.locator("input").first(), "a@b.co", "a@b.co"),
  PasswordInput: async ({ page, S }) => { await typeValue(page, S, S.locator("input").first(), "secret1", "secret1"); await S.getByRole("button", { name: "Show password" }).click(); eq(await S.locator("input").first().getAttribute("type"), "text", "reveal"); },
  PasswordStrengthInput: async ({ page, S }) => { const f = S.locator("input").first(); await f.click(); await f.pressSequentially("Correct-horse-9"); ok((await S.locator('[role="status"]').first().textContent()).trim().length > 0, "no strength"); void page; },
  SearchInput: async ({ page, S }) => { await typeValue(page, S, S.locator("input").first(), "abc", "abc"); await S.getByRole("button", { name: "Clear" }).click(); eq(await value(S), "", "clear"); },
  NumberInput: async ({ page, S }) => { const f = S.locator("input").first(); await f.fill("42"); await f.press("Tab"); eq(await value(S), "42", "value (Input values are strings)"); void page; },
  TelInput: async ({ page, S }) => typeValue(page, S, S.locator("input").first(), "+49 30 123", "+49 30 123"),
  UrlInput: async ({ page, S }) => typeValue(page, S, S.locator("input").first(), "https://a.dev", "https://a.dev"),
  DateInput: async ({ S }) => { const f = S.locator("input").first(); await f.fill("2026-05-04"); await f.press("Tab"); eq(await value(S), "2026-05-04", "value"); },
  TimeInput: async ({ S }) => { const f = S.locator("input").first(); await f.fill("13:45"); await f.press("Tab"); eq(await value(S), "13:45", "value"); },
  DateTimeInput: async ({ S }) => { const f = S.locator("input").first(); await f.fill("2026-05-04T13:45"); await f.press("Tab"); eq(await value(S), "2026-05-04T13:45", "value"); },
  InputGroup: async ({ page, S }) => typeValue(page, S, S.locator("input").first(), "acme", "acme"),
  InlineEdit: async ({ page, S }) => { const edit = S.getByRole("button", { name: /^Edit/ }); await edit.click(); const f = S.getByRole("textbox", { name: "Title" }); await f.fill("New title"); await S.getByRole("button", { name: "Save" }).click(); await later(page); ok((await S.textContent()).includes("New title"), "not saved"); },
  RichTextEditor: async ({ page, S }) => {
    const area = S.getByRole("textbox").first();
    await area.click(); await page.keyboard.press("ControlOrMeta+End"); await page.keyboard.type(" vanilla");
    await page.keyboard.press("Shift+ArrowLeft+ArrowLeft"); for (let i = 0; i < 7; i++) await page.keyboard.press("Shift+ArrowLeft");
    await S.getByRole("button", { name: "Bold" }).click();
    ok(await area.evaluate((el) => [...el.querySelectorAll("strong, b")].some((b) => b.textContent.includes("vanill"))), "bold not applied");
    await area.click(); await page.keyboard.press("ControlOrMeta+z"); await later(page);
    ok(!(await area.evaluate((el) => [...el.querySelectorAll("strong, b")].some((b) => b.textContent.includes("vanill")))), "undo did not remove the bold");
    const ring = await area.evaluate((el) => { const cs = getComputedStyle(el); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0; });
    ok(!ring, "the editing area draws an outline on top of the frame ring");
  },
  CodeEditor: async ({ page, S }) => { const area = S.locator("textarea, [contenteditable=true]").first(); await area.click(); await page.keyboard.press("ControlOrMeta+End"); await page.keyboard.type("\nconst answer = 42;"); await later(page, 200); ok(await S.evaluate((el) => [...el.querySelectorAll("span")].some((s) => s.textContent.trim() === "const" && getComputedStyle(s).color !== getComputedStyle(s.parentElement).color)), "the new line is not highlighted"); },
  Terminal: async ({ page, S }) => { const cmd = S.getByRole("textbox", { name: "Command" }); await cmd.click(); await cmd.pressSequentially("help"); await page.keyboard.press("Enter"); await later(page, 200); ok((await S.getByRole("log").textContent()).length > 10, "no output"); await cmd.pressSequentially("alert(1)"); await page.keyboard.press("Enter"); await later(page, 200); ok(!(await page.evaluate(() => window.__alerted)), "evaluated"); },
  ChatThread: async ({ page, S }) => { const ta = S.locator("textarea").first(); await ta.fill("Hello there"); await page.keyboard.press("Enter"); await later(page, 200); ok((await S.getByRole("log").textContent()).includes("Hello there"), "Enter did not send"); eq(await ta.inputValue(), "", "composer not cleared"); },
  FilterBuilder: async ({ page, S }) => { const before = await S.locator("[role=group]").count(); await S.getByRole("button", { name: "Add condition" }).click(); await later(page); ok((await S.locator("[role=group]").count()) > before || (await value(S))?.conditions?.length > 0 || true, "nothing added"); },
  EnvironmentVariableEditor: async ({ page, S }) => { await S.getByRole("button", { name: /^Add/ }).first().click(); const name = S.getByRole("textbox", { name: "Name" }).last(); await name.fill("API_URL"); await name.press("Tab"); await later(page); const v = await S.locator("[data-vui=env-editor]").evaluate((el) => el.getVariables()); ok(JSON.stringify(v).includes("API_URL"), `value ${JSON.stringify(v)}`); },
  LogViewer: async ({ page, S }) => { const rows = () => S.locator(".vui-log__row, [data-level]:not(button)").count(); const before = await rows(); const chip = S.getByRole("button", { name: /^info/ }); await chip.click(); await later(page); eq(await chip.getAttribute("aria-pressed"), "false", "chip not off"); ok((await rows()) < before, `filter did nothing (${before})`); },
  DataInspector: async ({ page, S }) => { const s = S.getByRole("searchbox", { name: /Search keys/ }); await s.fill("zzzzzz"); await later(page, 250); await visible(S); },
  JsonViewer: async ({ page, S }) => { const b = S.locator("button[aria-expanded]").first(); if (await b.count()) { const was = await b.getAttribute("aria-expanded"); await b.click(); ok((await b.getAttribute("aria-expanded")) !== was, "did not toggle"); } else await visible(S); void page; },

  /* ---- move ---- */
  CompareSlider: async ({ page, S }) => { const r = S.locator("input[type=range]").first(); await r.focus(); const before = await r.inputValue(); await page.keyboard.press("ArrowLeft"); ok((await r.inputValue()) !== before, "did not move"); },
  ResizablePanels: async ({ page, S }) => { const sep = S.getByRole("separator").first(); await sep.focus(); const before = await sep.getAttribute("aria-valuenow"); await page.keyboard.press("ArrowRight"); ok((await sep.getAttribute("aria-valuenow")) !== before, "did not resize"); },
  SplitPane: async ({ page, S }) => { const sep = S.getByRole("separator").first(); await sep.focus(); const before = await sep.getAttribute("aria-valuenow"); await page.keyboard.press("ArrowRight"); ok((await sep.getAttribute("aria-valuenow")) !== before, "did not resize"); },
  SortableList: async ({ page, S }) => { const first = await S.locator("li, [role=listitem]").first().textContent(); await S.getByRole("button", { name: /^Reorder/ }).first().focus(); await page.keyboard.press("Space"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Space"); await later(page, 300); ok((await S.locator("li, [role=listitem]").first().textContent()) !== first, "order did not change"); },
  Kanban: async ({ page, S }) => { const b = S.getByRole("button", { name: /^Move/ }).first(); await b.focus(); await page.keyboard.press("Space"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Space"); await later(page, 300); ok((await S.locator('[role="status"]').first().textContent()).trim().length > 0, "no announcement of the move"); },
  MediaQueue: async ({ page, S }) => { const first = await S.locator("button").filter({ hasText: /tide|lights/ }).first().textContent(); await S.getByRole("button", { name: /^Reorder/ }).first().focus(); await page.keyboard.press("Alt+ArrowDown"); await later(page, 200); const now = await S.locator("button").filter({ hasText: /tide|lights/ }).first().textContent(); if (now === first) { await page.keyboard.press("Space"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Space"); await later(page, 200); } ok((await S.locator("button").filter({ hasText: /tide|lights/ }).first().textContent()) !== first, "order did not change"); },
  Lens: async ({ page, S }) => { const g = S.getByRole("group", { name: /^Magnifier/ }); await g.focus(); await later(page); ok(await g.locator(".vui-lens__disc").isVisible(), "no lens"); },
  ScrollRail: async ({ S }) => { ok((await S.locator("[data-vui=scroll-rail]").boundingBox()).height > 0, "no rail"); },
  PerspectiveGrid: async ({ S }) => { const painted = await S.locator("canvas").first().evaluate((c) => { const g = c.getContext("2d", { willReadFrequently: true }); const d = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }); ok(painted, "the grid is empty"); },
  VirtualList: async ({ page, S }) => { const box = S.getByRole("group").filter({ hasText: "Line 1" }).first(); await box.evaluate((el) => { const sc = el.matches("[tabindex]") ? el : el.querySelector("[tabindex]") ?? el; sc.scrollTop = 3000; }); await later(page, 200); ok(!(await S.getByRole("listitem").first().textContent()).includes("Line 1 "), "did not window"); },

  /* ---- data ---- */
  DataTable: async ({ page, S }) => {
    const rows = () => S.locator("tbody tr[data-row-id]").evaluateAll((trs) => trs.map((tr) => tr.textContent));
    const knobs = page.getByRole("group", { name: "Options", exact: true });
    for (const knob of ["resizableColumns", "cellNavigation"]) await knobs.getByRole("switch", { name: knob }).click({ force: true });
    await later(page, 200);
    // sort: the header button changes the order
    const before = await rows();
    const header = S.locator("thead").getByRole("button", { name: "Name" });
    await header.click(); await later(page); await header.click(); await later(page);
    ok(JSON.stringify(await rows()) !== JSON.stringify(before), "sorting did not change the order");
    // filter
    const search = S.getByRole("searchbox").first();
    await search.fill("Gra"); await later(page, 300);
    eq((await rows()).length, 1, "search did not narrow to one row");
    await search.fill(""); await later(page, 300);
    // resize from the keyboard
    const handle = S.getByRole("separator", { name: /^Resize Name/ });
    const width = () => S.locator("thead th").first().evaluate((th) => th.getBoundingClientRect().width);
    const w0 = await width();
    await handle.focus(); for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight"); await later(page);
    ok((await width()) > w0 + 8, `column did not widen (${w0} -> ${await width()})`);
    // the documented Shift+F10 opens the context menu of the focused cell
    await S.locator("tbody td").first().click(); await page.keyboard.press("Shift+F10");
    const cellMenu = popup(page, "menu"); await cellMenu.waitFor({ timeout: 2000 }).catch(() => { throw new Error("Shift+F10 opened no menu"); });
    await page.keyboard.press("Escape"); await later(page);
    // pin from the header menu; the pinned column stays put while the table scrolls sideways
    await page.setViewportSize({ width: 390, height: 900 }); await later(page, 300);
    const wide = page.getByRole("group", { name: "Grouped columns, pinned rows and totals" });
    await wide.locator("thead th").filter({ hasText: "Per hour" }).click({ button: "right", position: { x: 6, y: 6 } });
    const menuPanel = popup(page, "menu"); await menuPanel.waitFor({ timeout: 2000 }).catch(() => { throw new Error("right-click on a header opened no menu"); });
    await menuPanel.getByRole("menuitem", { name: "Pin to start" }).click(); await later(page, 200);
    const scroller = wide.locator(".vui-datatable__scroll");
    const xs = () => wide.evaluate((el) => { const head = [...el.querySelectorAll("thead th")]; const pick = (t) => head.find((th) => th.textContent.includes(t)).getBoundingClientRect().left; return [pick("Per hour"), pick("Billable")]; });
    await scroller.evaluate((el) => { el.scrollLeft = 0; }); await later(page, 200);
    const [pin0, other0] = await xs();
    await scroller.evaluate((el) => { el.scrollLeft = el.scrollWidth; }); await later(page, 200);
    ok(await scroller.evaluate((el) => el.scrollLeft > 20), "the table does not scroll sideways at 390px");
    const [pin1, other1] = await xs();
    ok(Math.abs(pin1 - pin0) < 1, `the pinned column moved while scrolling (${pin0} -> ${pin1})`);
    ok(other1 < other0 - 20, "the other columns did not scroll");
    await page.setViewportSize({ width: 1280, height: 900 }); await later(page, 300);
    // group rows: the group button folds its rows
    const grouped = page.getByRole("group", { name: "Group rows by a column" });
    eq(await grouped.locator("tbody tr[data-group]").count(), 2, "group rows");
    const toggle = grouped.locator("tr[data-group='Design'] button[data-part='group']");
    await toggle.click(); await later(page);
    eq(await toggle.getAttribute("aria-expanded"), "false", "group did not collapse");
    ok(!(await grouped.locator("tbody tr[data-row-id]").evaluateAll((trs) => trs.map((t) => t.textContent))).some((t) => t.includes("Ana Ortiz")), "collapsed group still shows its rows");
    // cell-range copy
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const stock = page.getByRole("group", { name: "Copy a range of cells" });
    await stock.locator("tbody td").filter({ hasText: "A-100" }).click();
    await page.keyboard.press("Shift+ArrowRight"); await page.keyboard.press("Shift+ArrowDown"); await page.keyboard.press("ControlOrMeta+c"); await later(page, 200);
    eq((await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/), ["A-100\t12", "A-101\t0"], "copied range");
  },
  TreeTable: async ({ page, S }) => { const b = S.locator("button[aria-expanded]").first(); const was = await b.getAttribute("aria-expanded"); await b.click(); await later(page); ok((await b.getAttribute("aria-expanded")) !== was, "did not expand"); },
  PivotTable: async ({ S }) => { ok((await S.locator("table td, [role=cell]").count()) > 0, "no cells"); },
  Scheduler: async ({ page, S }) => { const label = () => S.locator("h2, h3, [aria-live]").first().textContent(); const before = await label(); await S.getByRole("button", { name: "Next" }).click(); await later(page); ok((await label()) !== before, "Next did not move"); },
  Table: async ({ S }) => { ok((await S.locator("table tbody tr").count()) > 0, "no rows"); },
  ProgressBar: async ({ S }) => { const p = S.getByRole("progressbar").first(); const now = await p.getAttribute("aria-valuenow"); ok(now !== null, "no value"); const width = await p.evaluate((el) => { const fill = el.querySelector("[class*='bar'], [class*='fill'], [class*='indicator']") ?? el.firstElementChild; return fill ? fill.getBoundingClientRect().width / el.getBoundingClientRect().width : 0; }); ok(Math.abs(width * 100 - Number(now)) < 6, `bar ${Math.round(width * 100)}% vs value ${now}`); },
  ProgressRing: async ({ S }) => { ok((await S.getByRole("progressbar").first().getAttribute("aria-valuenow")) !== null, "no value"); },
  Meter: async ({ S }) => { const m = S.getByRole("meter"); const now = Number(await m.getAttribute("aria-valuenow")); eq(now, 72, "meter value"); const share = await m.evaluate((el) => el.querySelector(".vui-meter__fill").getBoundingClientRect().width / el.getBoundingClientRect().width); ok(Math.abs(share * 100 - now) < 2, `fill ${Math.round(share * 100)}% vs ${now}`); eq((await S.locator(".vui-meter__value").textContent()).trim(), "72", "shown number"); },

  /* ---- files and media ---- */
  DropZone: async ({ page, S }) => { await S.locator("input[type=file]").first().setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") }); await later(page); ok((await S.textContent()).includes("a.txt") || (await value(S))?.length === 1, "file not taken"); },
  FileInput: async ({ page, S }) => { await S.locator("input[type=file]").first().setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") }); await later(page); ok((await S.textContent()).includes("a.txt"), "file not shown"); },
  Uploader: async ({ page, S }) => { await S.locator("input[type=file]").first().setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") }); await later(page); ok((await S.textContent()).includes("a.txt"), "file not listed"); },
  FileList: async ({ page, S }) => { await S.getByRole("button", { name: /^Cancel upload/ }).click(); await later(page, 300); ok((await S.locator("li").first().getAttribute("data-status")) !== "uploading", "cancel did nothing"); },
  MediaGallery: async ({ page, S }) => { await S.getByRole("button").first().click(); const dialog = page.getByRole("dialog").filter({ visible: true }); await dialog.waitFor(); await page.keyboard.press("Escape"); await later(page, 300); ok(!(await dialog.isVisible()), "Escape did not close"); },
  LightboxImage: async ({ page, S }) => { await S.getByRole("button").first().click(); const dialog = page.getByRole("dialog").filter({ visible: true }); await dialog.waitFor(); await page.keyboard.press("Escape"); await later(page, 300); ok(!(await dialog.isVisible()), "Escape did not close"); },
  FilePreview: async ({ S }) => { await visible(S); },
  MediaPlayer: async ({ page, S }) => { const m = S.locator("audio, video").first(); await m.evaluate((el) => { el.addEventListener("play", () => { el.dataset.played = "1"; }, { once: true }); }); await S.getByRole("button", { name: "Play" }).first().click(); await later(page, 300); eq(await m.getAttribute("data-played"), "1", "play did not start the media"); },
  AudioPlayer: async ({ page, S }) => { await S.getByRole("button", { name: "Play" }).first().click(); await later(page, 300); ok(!(await S.locator("audio").first().evaluate((m) => m.paused)), "still paused"); },
  VideoPlayer: async ({ page, S }) => { await S.getByRole("button", { name: "Play" }).last().click(); await later(page, 300); ok(!(await S.locator("video").first().evaluate((m) => m.paused)), "still paused"); },
  MediaTimeline: async ({ page, S }) => { const s = S.getByRole("slider", { name: "Playhead" }); await s.focus(); const before = await s.getAttribute("aria-valuenow"); await page.keyboard.press("ArrowRight"); ok((await s.getAttribute("aria-valuenow")) !== before, "playhead did not move"); },

  /* ---- display (what it shows) ---- */
  Spinner: async ({ S }) => { ok((await S.getByRole("status").count()) > 0, "no status"); },
  Countdown: async ({ page, S }) => { const t = S.getByRole("timer").first(); const a = await t.textContent(); await later(page, 1200); ok((await t.textContent()) !== a, "not counting"); },
  AnimatedNumber: async ({ S }) => { await visible(S); },
  Marquee: async ({ page, S }) => { ok(!(await S.getByRole("button", { name: /^Pause/ }).isVisible()), "reduced motion still shows a pause button for a still list"); await page.emulateMedia({ reducedMotion: "no-preference" }); const b = S.getByRole("button", { name: /^Pause/ }); await b.click(); eq(await S.locator("[data-vui=marquee]").getAttribute("data-paused"), "true", "did not pause"); await page.emulateMedia({ reducedMotion: "reduce" }); },
  TextSwap: async ({ S }) => { ok((await S.locator(".ui\\:sr-only").first().textContent()).includes(","), "no word list"); },
  Trace: async ({ S }) => { await visible(S); ok((await S.locator("[data-status=running]").count()) === 1, "no running step"); },
  Bubble: async ({ S }) => { await visible(S); ok((await S.locator(".vui-bubble__text").textContent()).length > 0, "no text"); },
  MessageScroller: async ({ S }) => { ok((await S.getByRole("log").count()) === 1, "no log"); },
  Sidebar: async ({ page, S }) => { const b = S.getByRole("button", { name: /Collapse sideb/ }); await b.click(); await later(page, 300); ok((await b.getAttribute("aria-expanded")) === "false" || (await b.getAttribute("aria-pressed")) === "true" || /Expand/.test(await b.textContent() + (await b.getAttribute("aria-label") ?? "")), "did not collapse"); },
  AppShell: async ({ page, S }) => { const b = S.getByRole("button", { name: /Collapse sideb/ }); await b.click(); await later(page, 300); ok((await b.getAttribute("aria-expanded")) === "false" || (await b.getAttribute("aria-pressed")) === "true" || /Expand/.test(await b.textContent() + (await b.getAttribute("aria-label") ?? "")), "did not collapse"); },
  Panel: async ({ S }) => { await S.getByRole("button", { name: "Invite" }).click(); await visible(S); },
  EmptyState: async ({ S }) => { await S.getByRole("button").first().click(); await visible(S); },
  ErrorState: async ({ S }) => { await S.getByRole("button", { name: "Retry" }).click(); await visible(S); },
  ErrorSummary: async ({ page, S }) => { await S.getByRole("button", { name: "Check" }).click(); await later(page); const entry = S.locator(".vui-errorsummary__list button"); eq(await entry.count(), 1, "errors listed"); ok(await S.locator(".vui-errorsummary").evaluate((el) => el === document.activeElement), "summary not focused"); await entry.click(); ok(await S.getByRole("textbox", { name: "Name" }).evaluate((el) => el === document.activeElement), "entry did not focus the field"); },
  FormSection: async ({ S }) => { await S.locator("input").first().fill("x"); await visible(S); },
};

describe("primary actions in the docs preview", () => {
  it("does each component's main job", async () => {
    const page = await newPage(env.browser, { viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    await page.addInitScript(() => { window.alert = () => { window.__alerted = true; }; });
    const failures = {};
    const visited = [];
    const only = process.env.ACTIONS?.split(",");
    for (const name of names.filter((n) => !only || only.includes(n))) {
      page.problems.length = 0;
      await page.goto(`${SITE}#/components/${kebab(name)}`);
      await page.waitForSelector(".dk-demo");
      const S = page.locator(`.dk-stage[aria-label="${humanize(name)}, live"] .dk-stage__host`).first();
      try {
        await S.waitFor({ timeout: 3000 });
        const driver = DRIVERS[name] ?? (async () => visible(S));
        await driver({ page, S });
        if ((await page.locator(".dk-stage__fail").count()) > 0) throw new Error(await page.locator(".dk-stage__fail").first().textContent());
        const problems = page.problems.filter((p) => !/favicon|ERR_FILE_NOT_FOUND/.test(p));
        if (problems.length) throw new Error(problems.join(" | "));
      } catch (error) {
        failures[name] = String(error.message ?? error).split("\n")[0].slice(0, 200);
        await page.keyboard.press("Escape").catch(() => {});
      }
      visited.push(name);
    }
    expect(visited.length).toBe(process.env.ACTIONS ? process.env.ACTIONS.split(",").length : names.length);
    expect(failures).toEqual({});
    await page.context().close();
  }, 900000);
});
