/**
 * The everyday components (fix mission, phase 4), one Chromium test each, on their docs preview (the built site, docs/).
 * Build first: `npm run build:site`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { humanize, kebab } from "../../site/app/catalog.js";
import { newPage, start, watch } from "./helpers.js";

const SITE = pathToFileURL("docs/index.html").href;
let env;
let page;
beforeAll(async () => {
  env = await start();
  page = await newPage(env.browser, { viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
});
afterAll(async () => { await page?.context().close(); await env.stop(); });

/** Open a component page and return its live preview stage. */
async function open(name, viewport = { width: 1280, height: 900 }) {
  await page.setViewportSize(viewport);
  page.problems.length = 0;
  const url = `${SITE}#/components/${kebab(name)}`;
  // the same address again would only be a hash "change" that does nothing: reload, so the page starts fresh
  if (page.url() === url) await page.reload(); else await page.goto(url);
  await page.waitForSelector(".dk-demo");
  const S = page.locator(`.dk-stage[aria-label="${humanize(name)}, live"] .dk-stage__host`).first();
  await S.waitFor();
  expect(await page.locator(".dk-stage__fail").count()).toBe(0);
  return S;
}
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; });
const clean = () => expect(page.problems.filter((p) => !/favicon|ERR_FILE_NOT_FOUND/.test(p))).toEqual([]);

describe("everyday components in Chromium", () => {
  it("VisuallyHidden: read by the accessibility tree, one pixel on screen", async () => {
    const S = await open("VisuallyHidden");
    const vh = S.locator("[data-vui=visually-hidden]");
    expect((await box(vh)).w).toBeLessThanOrEqual(1);
    expect(await S.ariaSnapshot()).toContain("Opens in a new tab");
    clean();
  });

  it("Heading: an h2 named without its eyebrow, bigger than body text", async () => {
    const S = await open("Heading");
    const heading = S.getByRole("heading", { level: 2, name: "Billing", exact: true });
    await heading.waitFor();
    const [big, body] = await heading.evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(document.body).fontSize)]);
    expect(big).toBeGreaterThan(body);
    clean();
  });

  it("Text: the muted tone is a different colour from body text", async () => {
    const S = await open("Text");
    const [muted, body] = await S.locator("[data-vui=text]").evaluate((el) => [getComputedStyle(el).color, getComputedStyle(document.querySelector(".dk-page") ?? document.body).color]);
    expect(muted).not.toBe(body);
    clean();
  });

  it("Link: an external link opens a new tab safely and says so", async () => {
    const S = await open("Link");
    const link = S.getByRole("link", { name: /Read the docs/ });
    expect([await link.getAttribute("target"), await link.getAttribute("rel")]).toEqual(["_blank", "noopener noreferrer"]);
    expect(await link.textContent()).toContain("opens in a new tab");
    await link.focus();
    expect(await link.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    clean();
  });

  it("Blockquote: the quote and its attribution are separate", async () => {
    const S = await open("Blockquote");
    expect(await S.locator("blockquote").textContent()).toBe("Ship the smallest thing that is still whole.");
    expect(await S.locator("figcaption").textContent()).toBe("Ana Ortiz, Release notes");
    clean();
  });

  it("Figure: the image loads at the given ratio with its caption", async () => {
    const S = await open("Figure");
    const img = S.locator("img");
    await page.waitForFunction((el) => el.complete && el.naturalWidth > 0, await img.elementHandle());
    const media = await box(S.locator(".vui-figure__media"));
    expect(Math.abs(media.w / media.h - 16 / 9)).toBeLessThan(0.05);
    expect(await S.locator("figcaption").textContent()).toBe("Tile 1 of the sample set.");
    clean();
  });

  it("Truncate: Show more appears for long text, expands it, and folds it again", async () => {
    const S = await open("Truncate");
    const text = S.locator(".vui-truncate__text");
    const more = S.getByRole("button", { name: "Show more" });
    await more.waitFor();
    const short = (await box(text)).h;
    await more.click();
    const less = S.getByRole("button", { name: "Show less" });
    expect([await less.getAttribute("aria-expanded"), (await box(text)).h > short * 1.5]).toEqual(["true", true]);
    await page.keyboard.press("Enter");
    expect([(await box(text)).h, await S.getByRole("button", { name: "Show more" }).evaluate((el) => el === document.activeElement)]).toEqual([short, true]);
    clean();
  });

  it("Mark: a mark element with a visible highlight", async () => {
    const S = await open("Mark");
    const bg = await S.locator("mark").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(await S.locator("mark").textContent()).toBe("Changed: within 3 days");
    clean();
  });

  it("Spacer: grow pushes the button to the end of the row", async () => {
    const S = await open("Spacer");
    const row = await box(S.locator("div").first());
    const button = await box(S.getByRole("button", { name: "New" }));
    expect(Math.abs(row.r - button.r)).toBeLessThan(1.5);
    clean();
  });

  it("Center: the content sits in the middle of the box", async () => {
    const S = await open("Center");
    const center = await box(S.locator("[data-vui=center]"));
    const icon = await box(S.locator("[data-vui=featured-icon]"));
    expect(Math.abs((icon.x + icon.w / 2) - (center.x + center.w / 2))).toBeLessThan(1.5);
    expect(center.h).toBeGreaterThanOrEqual(127);
    clean();
  });

  it("Wrap: at phone width the overflow hides behind +N more, which shows every tag", async () => {
    const S = await open("Wrap", { width: 390, height: 844 });
    const more = S.locator(".vui-wrap__more");
    await expect.poll(() => more.isVisible()).toBe(true);
    const label = await more.textContent();
    const hidden = Number(label.match(/\d+/)[0]);
    expect(hidden).toBeGreaterThan(0);
    const tops = () => S.locator(".vui-wrap__item:not([hidden])").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(await tops()).toBe(1);
    await more.click();
    expect(await S.locator(".vui-wrap__item[hidden]").count()).toBe(0);
    expect(await tops()).toBeGreaterThan(1);
    expect(await more.getAttribute("aria-expanded")).toBe("true");
    clean();
  });

  it("Sticky: the bar stays at the top of its scroller and reports that it is stuck", async () => {
    const S = await open("Sticky");
    const scroller = S.getByRole("region", { name: "Scrolling text" });
    const bar = S.locator(".vui-sticky");
    const top = (await box(scroller)).y;
    await scroller.evaluate((el) => { el.scrollTop = 120; });
    await expect.poll(() => bar.evaluate((el) => el.hasAttribute("data-stuck"))).toBe(true);
    expect(Math.abs((await box(bar)).y - top - 1)).toBeLessThan(1.5);
    expect(await scroller.getAttribute("data-stuck")).toBe("true");
    await scroller.evaluate((el) => { el.scrollTop = 0; });
    await expect.poll(() => bar.evaluate((el) => el.hasAttribute("data-stuck"))).toBe(false);
    clean();
  });

  it("ScrollShadow: the edges follow the scroll position, and the keyboard scrolls it", async () => {
    const S = await open("ScrollShadow");
    const root = S.locator("[data-vui=scroll-shadow]");
    await expect.poll(() => root.evaluate((el) => [el.hasAttribute("data-start"), el.hasAttribute("data-end")])).toEqual([false, true]);
    await S.getByRole("region", { name: "Changelog" }).focus();
    await page.keyboard.press("End");
    await expect.poll(() => root.evaluate((el) => [el.hasAttribute("data-start"), el.hasAttribute("data-end")])).toEqual([true, false]);
    clean();
  });

  it("Bleed: the figure reaches past the padding on both sides", async () => {
    const S = await open("Bleed");
    const padded = await box(S.locator("div").first());
    const bleed = await box(S.locator("[data-vui=bleed]"));
    expect(Math.abs(bleed.x - padded.x - 1)).toBeLessThan(1.5);
    expect(Math.abs(bleed.w - (padded.w - 2))).toBeLessThan(1.5);
    clean();
  });

  it("FooterBar: a named region with the status first and actions at the end", async () => {
    const S = await open("FooterBar");
    const bar = S.getByRole("region", { name: "Form actions" });
    const publish = await box(bar.getByRole("button", { name: "Publish" }));
    expect(Math.abs((await box(bar)).r - publish.r)).toBeLessThan(20);
    expect(await bar.locator(".vui-footer-bar__start").textContent()).toBe("Saved 2 minutes ago");
    clean();
  });
});

describe("everyday chrome and identity in Chromium", () => {
  it("Navbar: links fold into Menu at phone width; Escape closes and focus returns", async () => {
    const S = await open("Navbar", { width: 390, height: 844 });
    const nav = S.getByRole("navigation", { name: "Main" });
    const menu = nav.getByRole("button", { name: "Menu" });
    await menu.waitFor();
    expect(await nav.getByRole("link", { name: "Pricing" }).isVisible()).toBe(false);
    await menu.click();
    expect(await menu.getAttribute("aria-expanded")).toBe("true");
    await nav.getByRole("link", { name: "Pricing" }).focus();
    await page.keyboard.press("Escape");
    expect([await menu.getAttribute("aria-expanded"), await menu.evaluate((el) => el === document.activeElement)]).toEqual(["false", true]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect.poll(() => menu.isVisible()).toBe(false);
    expect(await nav.getByRole("link", { name: "Product" }).getAttribute("aria-current")).toBe("page");
    clean();
  });

  it("AppBar: all actions fit at phone width; a narrower bar moves some into More actions, which still runs them", async () => {
    const S = await open("AppBar", { width: 390, height: 844 });
    const bar = S.locator("[data-vui=app-bar]");
    expect(await bar.evaluate((el) => el.visibleActions())).toBe(4);
    const nav = S.getByRole("button", { name: "Open navigation" });
    await nav.click();
    expect(await nav.getAttribute("aria-expanded")).toBe("true");
    await nav.click();
    expect(await nav.getAttribute("aria-expanded")).toBe("false");
    await bar.evaluate((el) => { el.style.flex = "0 0 200px"; el.style.width = "200px"; });
    const more = S.getByRole("button", { name: "More actions" });
    await more.waitFor();
    expect(await bar.evaluate((el) => el.visibleActions())).toBeLessThan(4);
    expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await more.click();
    const menu = page.getByRole("menu").filter({ visible: true });
    expect(await menu.getByRole("menuitem", { name: "Settings" }).count()).toBe(1);
    await page.keyboard.press("Escape");
    clean();
  });

  it("Note: a note named by its title", async () => {
    const S = await open("Note");
    expect(await S.getByRole("note", { name: "Good to know" }).isVisible()).toBe(true);
    clean();
  });

  it("InlineMessage: the live message changes to an alert when it fails", async () => {
    const S = await open("InlineMessage");
    expect(await S.getByRole("status").textContent()).toBe("Saved");
    await S.getByRole("button", { name: "Fail" }).click();
    expect(await S.getByRole("alert").textContent()).toBe("Could not connect");
    clean();
  });

  it("FileButton: a picked file is checked and reported; a wrong type is refused", async () => {
    const S = await open("FileButton");
    const chooser = page.waitForEvent("filechooser");
    await S.getByRole("button", { name: "Import CSV" }).click();
    await (await chooser).setFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2") });
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toBe("people.csv");
    await S.locator("input[type=file]").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toContain("not an accepted file type");
    clean();
  });

  it("ActionBar: one tab stop, arrows move, and narrow widths put the rest in More actions", async () => {
    const S = await open("ActionBar", { width: 390, height: 844 });
    const bar = S.getByRole("toolbar", { name: "Document" });
    await bar.getByRole("button").first().focus();
    await page.keyboard.press("ArrowRight");
    expect(await bar.getByRole("button").nth(1).evaluate((el) => el === document.activeElement)).toBe(true);
    expect(await bar.getByRole("button", { name: "More actions" }).isVisible()).toBe(true);
    expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    clean();
  });

  it("Presence: choosing Do not disturb changes the button's name", async () => {
    const S = await open("Presence");
    await S.getByRole("button", { name: "Status: Online" }).click();
    await page.getByRole("menuitemradio", { name: "Do not disturb" }).click();
    await S.getByRole("button", { name: "Status: Do not disturb" }).waitFor();
    clean();
  });

  it("AvatarBadge: each badge is in the avatar's name", async () => {
    const S = await open("AvatarBadge");
    for (const name of ["Ana Ortiz, Online", "Ben Okafor, 3 unread", "Chen Wei, 120 unread"]) expect(await S.getByRole("img", { name }).isVisible()).toBe(true);
    expect(await S.locator(".vui-avatar-badge__count").last().textContent()).toBe("99+");
    clean();
  });

  it("UserCard: an article with a heading and a mailto link", async () => {
    const S = await open("UserCard");
    const card = S.getByRole("article", { name: "Ana Ortiz" });
    expect(await card.getByRole("heading", { name: "Ana Ortiz" }).isVisible()).toBe(true);
    expect(await card.getByRole("link", { name: "ana@example.com" }).getAttribute("href")).toBe("mailto:ana@example.com");
    clean();
  });

  it("MemberRow: change a role, remove a member, and your own row cannot be removed", async () => {
    const S = await open("MemberRow");
    await S.getByRole("combobox", { name: "Role for Ana Ortiz" }).selectOption("viewer");
    expect(await S.getByRole("button", { name: "Remove Ben Okafor" }).isDisabled()).toBe(true);
    await S.getByRole("button", { name: "Remove Ana Ortiz" }).click();
    await expect.poll(() => S.getByRole("group", { name: "Ana Ortiz" }).count()).toBe(0);
    clean();
  });

  it("InviteForm: a bad address is refused, a good one is invited", async () => {
    const S = await open("InviteForm");
    const field = S.getByRole("textbox", { name: "Email addresses" }).or(S.getByRole("combobox", { name: "Email addresses" })).first();
    await field.fill("ana@example.com");
    await page.keyboard.press("Enter");
    expect(await S.textContent()).toContain("already a member");
    await field.fill("ben@example.com");
    await page.keyboard.press("Enter");
    await S.getByRole("button", { name: "Send invites" }).click();
    await expect.poll(() => S.getByRole("status").last().textContent()).toBe("Invited ben@example.com.");
    clean();
  });

  it("TimezoneSelect: typing an offset finds Tokyo and the value is the IANA name", async () => {
    const S = await open("TimezoneSelect");
    const input = S.getByRole("combobox", { name: "Time zone" });
    await input.fill("Tokyo");
    await page.getByRole("option", { name: /Tokyo, Asia/ }).click();
    expect(await S.locator("[data-vui=timezone-select]").evaluate((el) => el.getValue())).toBe("Asia/Tokyo");
    expect(await input.inputValue()).toBe("UTC+09:00 Tokyo, Asia");
    clean();
  });
});

describe("everyday forms in Chromium", () => {
  it("Form: an empty submit counts the problems and focuses the first field; a full one submits the values", async () => {
    const S = await open("Form");
    await S.getByRole("button", { name: "Save profile" }).click();
    expect(await S.getByRole("status").first().textContent()).toBe("2 fields need your attention.");
    expect(await S.getByRole("textbox", { name: "Name" }).evaluate((el) => el === document.activeElement)).toBe(true);
    await S.getByRole("textbox", { name: "Name" }).fill("Ada");
    await S.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
    await page.keyboard.press("Enter");
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toBe('{"name":"Ada","email":"ada@example.com"}');
    clean();
  });

  it("SwitchGroup: a fieldset whose switches change the value", async () => {
    const S = await open("SwitchGroup");
    const group = S.getByRole("group", { name: "Email me about" });
    await group.getByRole("switch", { name: /Comments/ }).click({ force: true });
    expect(await S.locator("[data-vui=switch-group]").evaluate((el) => el.getValue())).toEqual(["mentions", "comments"]);
    clean();
  });

  it("CheckboxCard: clicking anywhere on the card checks it; Space unchecks it", async () => {
    const S = await open("CheckboxCard");
    await S.getByText("Answers within 4 hours").click();
    const box = S.getByRole("checkbox", { name: "Priority support" });
    expect(await box.isChecked()).toBe(true);
    await box.focus();
    await page.keyboard.press("Space");
    expect(await box.isChecked()).toBe(false);
    expect(await S.locator(".vui-check-card__label").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    clean();
  });

  it("ToggleGroup: one Tab stop, arrows move, Enter presses", async () => {
    const S = await open("ToggleGroup");
    const start = S.getByRole("button", { name: "Align start" });
    await start.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    expect(await S.getByRole("button", { name: "Align center" }).getAttribute("aria-pressed")).toBe("true");
    expect(await start.getAttribute("aria-pressed")).toBe("false");
    expect(await start.getAttribute("tabindex")).toBe("-1");
    clean();
  });

  it("IBANInput: groups while typing, names the country, and flags a typo on leaving the field", async () => {
    const S = await open("IBANInput");
    const field = S.getByRole("textbox", { name: "IBAN" });
    expect(await field.inputValue()).toBe("DE89 3704 0044 0532 0130 00");
    expect(await S.textContent()).toContain("Germany");
    await field.fill("");
    await field.pressSequentially("de88370400440532013000");
    await page.keyboard.press("Tab");
    expect(await field.getAttribute("aria-invalid")).toBe("true");
    expect(await S.textContent()).toContain("check digits do not match");
    clean();
  });

  it("PostalCodeInput: a UK postcode gets its space and capitals", async () => {
    const S = await open("PostalCodeInput");
    const field = S.getByRole("textbox", { name: "Postcode" });
    await field.pressSequentially("sw1a1aa");
    expect(await field.inputValue()).toBe("SW1A 1AA");
    await page.keyboard.press("Tab");
    expect(await field.getAttribute("aria-invalid")).not.toBe("true");
    clean();
  });

  it("SlugInput: follows the title, stops when edited, follows again on request", async () => {
    const S = await open("SlugInput");
    const slug = S.getByRole("textbox", { name: "URL" });
    expect(await slug.inputValue()).toBe("cafe-creme-menu-2026");
    await slug.fill("");
    await slug.pressSequentially("Custom Path");
    expect(await slug.inputValue()).toBe("custom-path");
    await S.getByRole("textbox", { name: "Title" }).fill("New title");
    expect(await slug.inputValue()).toBe("custom-path");
    await S.getByRole("button", { name: "Follow the title" }).click();
    expect(await slug.inputValue()).toBe("new-title");
    clean();
  });

  it("UsernameInput: a taken name is reported, a free one is available", async () => {
    const S = await open("UsernameInput");
    const field = S.getByRole("textbox", { name: "Username" });
    await field.pressSequentially("ada");
    await expect.poll(() => S.getByRole("status").last().textContent(), { timeout: 3000 }).toBe("ada is taken");
    await field.pressSequentially("lovelace");
    await expect.poll(() => S.getByRole("status").last().textContent(), { timeout: 3000 }).toBe("adalovelace is available");
    clean();
  });

  it("ConfirmField: the delete button unlocks only on the exact phrase and then runs", async () => {
    const S = await open("ConfirmField");
    const button = S.getByRole("button", { name: "Delete project" });
    expect(await button.isDisabled()).toBe(true);
    await S.getByRole("textbox", { name: "Type delete acme to confirm" }).fill("delete acme");
    expect(await button.isDisabled()).toBe(false);
    await button.click();
    await expect.poll(() => S.getByRole("status").last().textContent()).toBe("Deleted");
    clean();
  });

  it("CountrySelect: typing finds a country and keeps its code", async () => {
    const S = await open("CountrySelect");
    const field = S.getByRole("combobox", { name: "Country" });
    expect(await field.inputValue()).toBe("Germany");
    await field.fill("Swit");
    await page.getByRole("option", { name: "Switzerland" }).click();
    expect(await S.locator("[data-vui=country-select]").evaluate((el) => el.getValue())).toBe("CH");
    clean();
  });

  it("AddressFields: Germany puts the postal code first; switching to the US adds State", async () => {
    const S = await open("AddressFields");
    expect(await S.locator("[data-vui=address-fields]").evaluate((el) => el.order())).toEqual(["country", "line1", "line2", "postal", "city"]);
    const country = S.getByRole("combobox", { name: "Country" });
    await country.fill("United States");
    await page.getByRole("option", { name: "United States", exact: true }).click();
    await S.getByRole("textbox", { name: "State" }).waitFor();
    expect(await S.locator("[data-vui=address-fields]").evaluate((el) => el.order())).toEqual(["country", "line1", "line2", "city", "region", "postal"]);
    expect(await S.getByRole("textbox", { name: "Street and number" }).getAttribute("autocomplete")).toBe("address-line1");
    clean();
  });
});

describe("everyday pickers and states in Chromium", () => {
  it("TreeSelect: open with the keyboard, open a branch, choose, and right-click stays ours", async () => {
    const S = await open("TreeSelect");
    const box = S.getByRole("combobox", { name: "Team" });
    await box.focus();
    await page.keyboard.press("ArrowDown");
    const tree = page.getByRole("tree").filter({ visible: true });
    await tree.waitFor();
    expect(await page.getByRole("treeitem", { name: /^Web/ }).evaluate((el) => el === document.activeElement)).toBe(true);
    const prevented = await page.getByRole("treeitem", { name: /^Web/ }).evaluate((el) => { const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; });
    expect(prevented).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect(await S.locator("[data-vui=tree-select]").evaluate((el) => el.getValue())).toBe("db");
    expect([await box.textContent(), await box.evaluate((el) => el === document.activeElement), await tree.isVisible()]).toEqual(["Databases", true, false]);
    clean();
  });

  it("Cascader: click through Europe / Germany / Berlin", async () => {
    const S = await open("Cascader");
    await S.getByRole("combobox", { name: "Location" }).click();
    await page.getByRole("option", { name: "Europe" }).click();
    await page.getByRole("option", { name: "Germany" }).click();
    await page.getByRole("option", { name: "Berlin" }).click();
    expect(await S.getByRole("combobox", { name: "Location" }).textContent()).toBe("Europe / Germany / Berlin");
    clean();
  });

  it("EmojiPicker: search, arrow into the grid and pick", async () => {
    await open("EmojiPicker");
    await page.evaluate(() => localStorage.removeItem("docs-emoji-recent"));
    const S = await open("EmojiPicker");
    await S.getByRole("searchbox", { name: "Search emoji" }).fill("heart");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("😍 heart eyes");
    clean();
  });

  it("SortMenu: choosing Name changes the button's words", async () => {
    const S = await open("SortMenu");
    await S.getByRole("button", { name: "Sort: Updated, newest first" }).click();
    await page.getByRole("menuitemradio", { name: "Name" }).click();
    await S.getByRole("button", { name: "Sort: Name, Z to A" }).waitFor();
    clean();
  });

  it("ViewSwitcher: arrows choose, and a new switcher (the preview's Reset) starts on the stored view", async () => {
    const S = await open("ViewSwitcher");
    await S.getByRole("radio", { name: "List" }).check({ force: true });
    await S.getByRole("radio", { name: "List" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await S.getByRole("radio", { name: "Board" }).isChecked()).toBe(true);
    await page.locator(".dk-demo").getByRole("button", { name: "Reset options" }).first().click();
    await expect.poll(() => S.getByRole("radio", { name: "Board" }).isChecked()).toBe(true);
    clean();
  });

  it("DensityControl: compact makes the table rows shorter", async () => {
    await open("DensityControl");
    await page.evaluate(() => localStorage.removeItem("docs-density"));
    const S = await open("DensityControl");
    const table = S.locator("table").first();
    const row = () => table.locator("tbody tr").first().evaluate((tr) => tr.getBoundingClientRect().height);
    const before = await row();
    await S.getByRole("radio", { name: "Compact" }).click({ force: true });
    expect(await S.locator("[data-vui=table], table").first().evaluate((el) => el.closest("[data-density]")?.dataset.density)).toBe("compact");
    expect(await row()).toBeLessThan(before);
    clean();
  });

  it("SavedViewMenu: save a new view through the dialog and apply it", async () => {
    const S = await open("SavedViewMenu");
    await S.getByRole("button", { name: "Views: My open issues" }).click();
    await page.getByRole("menuitem", { name: "Save as new view…" }).click();
    const dialog = page.getByRole("dialog", { name: "Save view" });
    await dialog.getByRole("textbox", { name: "Name" }).fill("Blocked");
    await dialog.getByRole("button", { name: "Save" }).click();
    await S.getByRole("button", { name: "Views: Blocked" }).waitFor();
    await S.getByRole("button", { name: "Views: Blocked" }).click();
    await page.getByRole("menuitemradio", { name: "Due this week" }).click();
    expect(await S.locator("[data-vui=text]").textContent()).toBe("Applied Due this week");
    clean();
  });

  it("Hotkey: Shift+K triggers on the page but not while typing", async () => {
    const S = await open("Hotkey");
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("Shift+K");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("Triggered 1×");
    await page.getByRole("searchbox").first().focus().catch(() => {});
    await page.keyboard.press("Shift+K");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("Triggered 1×");
    clean();
  });

  it("CookieNotice: OK hides it and it stays hidden", async () => {
    const S = await open("CookieNotice");
    const region = S.getByRole("region", { name: "Cookie notice" });
    await region.getByRole("button", { name: "OK" }).click();
    expect(await region.isVisible()).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem("docs-cookie-notice"))).toBe("accepted");
    clean();
  });

  it("OfflineBanner: the browser going offline shows the banner, and back online says so", async () => {
    const S = await open("OfflineBanner");
    const banner = S.locator("[data-vui=offline-banner]");
    expect(await banner.isVisible()).toBe(false);
    await page.context().setOffline(true);
    await expect.poll(() => banner.isVisible()).toBe(true);
    expect(await banner.textContent()).toContain("You're offline");
    await page.context().setOffline(false);
    await expect.poll(() => banner.textContent()).toContain("Back online.");
    await expect.poll(() => banner.isVisible(), { timeout: 4000 }).toBe(false);
    clean();
  });

  it("SaveStatus: Save says Saving… then Saved just now", async () => {
    const S = await open("SaveStatus");
    expect(await S.getByRole("status").textContent()).toBe("Saved 2 minutes ago");
    const saving = await watch(S, "[role=status]", "Saving…");
    await S.getByRole("button", { name: "Save" }).click();
    await expect.poll(saving).toBe(true);
    await expect.poll(() => S.getByRole("status").textContent()).toBe("Saved just now");
    clean();
  });

  it("MaintenanceState: a section named by its heading with a running countdown", async () => {
    const S = await open("MaintenanceState");
    const timer = S.getByRole("timer");
    const first = await timer.textContent();
    await page.waitForTimeout(1100);
    expect(await timer.textContent()).not.toBe(first);
    expect(await S.getByRole("region", { name: "Down for maintenance" }).count()).toBe(1);
    clean();
  });

  it("NotFoundState: the search form searches", async () => {
    const S = await open("NotFoundState");
    await S.getByRole("searchbox", { name: "Search this site" }).fill("button");
    await page.keyboard.press("Enter");
    await page.getByText("Search: button").first().waitFor();
    expect(await S.locator("code").textContent()).toBe("/docs/componets");
    clean();
  });

  it("ForbiddenState: Request access becomes Request sent", async () => {
    const S = await open("ForbiddenState");
    await S.getByRole("button", { name: "Request access" }).click();
    await S.getByRole("button", { name: "Request sent" }).waitFor();
    expect(await S.getByRole("button", { name: "Request sent" }).isDisabled()).toBe(true);
    clean();
  });

  it("Announcement: Got it hides the card and puts focus on the main area", async () => {
    const S = await open("Announcement");
    const card = S.getByRole("region", { name: "Saved views are here" });
    await card.getByRole("button", { name: "Got it" }).click();
    expect(await card.isVisible()).toBe(false);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("MAIN");
    clean();
  });
});

describe("everyday conversation and navigation in Chromium", () => {
  it("Composer: Enter sends, Shift+Enter adds a line, the count appears near the limit", async () => {
    const S = await open("Composer");
    const area = S.getByRole("textbox", { name: "Message" });
    await area.pressSequentially("line one");
    await page.keyboard.press("Shift+Enter");
    await area.pressSequentially("line two");
    expect(await area.inputValue()).toBe("line one\nline two");
    await page.keyboard.press("Enter");
    await expect.poll(() => S.locator("ol li").count()).toBe(1);
    expect(await area.inputValue()).toBe("");
    await area.fill("x".repeat(265));
    await area.pressSequentially("y");
    expect(await S.locator(".vui-composer__count").textContent()).toBe("14 characters left");
    clean();
  });

  it("Comment: Edit then Escape cancels; Delete asks first", async () => {
    const S = await open("Comment");
    await S.getByRole("button", { name: "Edit" }).click();
    const field = S.getByRole("textbox", { name: "Edit comment" });
    await expect.poll(() => field.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Escape");
    expect(await field.count()).toBe(0);
    await S.getByRole("button", { name: "Delete" }).click();
    await S.getByRole("group", { name: "Delete this comment?" }).waitFor();
    await S.getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => S.getByRole("article").isVisible()).toBe(false);
    clean();
  });

  it("CommentThread: Reply opens a box with focus, sending adds the reply", async () => {
    const S = await open("CommentThread");
    await S.getByRole("button", { name: "Reply" }).first().click();
    const box = S.getByRole("textbox", { name: "Reply to Ana Ortiz" });
    await expect.poll(() => box.evaluate((el) => el === document.activeElement)).toBe(true);
    await box.pressSequentially("Thanks!");
    await page.keyboard.press("Enter");
    await S.getByText("Thanks!").waitFor();
    expect(await S.getByRole("heading", { level: 2 }).textContent()).toBe("Discussion (3)");
    clean();
  });

  it("ReactionBar: toggling changes the count; Add reaction picks from the emoji picker", async () => {
    const S = await open("ReactionBar");
    await S.getByRole("button", { name: "thumbs up: 3, you reacted" }).click();
    await S.getByRole("button", { name: "thumbs up: 2" }).waitFor();
    await S.getByRole("button", { name: "Add reaction" }).click();
    await page.getByRole("searchbox", { name: "Search emoji" }).fill("rocket");
    await page.getByRole("button", { name: "rocket launch" }).click();
    await S.getByRole("button", { name: "rocket launch: 1, you reacted" }).waitFor();
    clean();
  });

  it("ReadReceipt: names who read it; Fail shows Retry", async () => {
    const S = await open("ReadReceipt");
    expect(await S.getByRole("status").textContent()).toBe("Seen by Ana and 2 others");
    await S.getByRole("button", { name: "Fail" }).click();
    await S.getByRole("button", { name: "Retry" }).click();
    expect(await S.getByRole("status").textContent()).toBe("Sending…");
    clean();
  });

  it("InboxRow: select, star and open are three separate controls; opening marks it read", async () => {
    const S = await open("InboxRow");
    const row = S.getByRole("group", { name: "Unread, Ana Ortiz: Release 4.2" });
    await row.getByRole("checkbox", { name: "Select message from Ana Ortiz" }).check();
    await row.getByRole("button", { name: "Star" }).click();
    expect(await row.getByRole("button", { name: "Star" }).getAttribute("aria-pressed")).toBe("true");
    await row.locator(".vui-inbox-row__open").click();
    await S.getByRole("group", { name: "Ana Ortiz: Release 4.2" }).waitFor();
    clean();
  });

  it("ActivityItem: Show details reveals the change", async () => {
    const S = await open("ActivityItem");
    await S.getByRole("button", { name: "Show details" }).click();
    expect(await S.getByText("Status: In progress → Done").isVisible()).toBe(true);
    clean();
  });

  it("Feed: Load more appends articles, Page Down moves to the next one", async () => {
    const S = await open("Feed");
    const feed = S.getByRole("feed", { name: "Updates" });
    await feed.getByRole("article").first().focus();
    await page.keyboard.press("PageDown");
    expect(await feed.getByRole("article").nth(1).evaluate((el) => el === document.activeElement)).toBe(true);
    await S.getByRole("button", { name: "Load more" }).click();
    await expect.poll(() => feed.getByRole("article").count()).toBe(6);
    expect(await feed.getByRole("article").last().getAttribute("aria-posinset")).toBe("6");
    clean();
  });

  it("AnchorLinks: a click scrolls to the section, focuses it and marks the link", async () => {
    const S = await open("AnchorLinks");
    await S.getByRole("link", { name: "FAQ" }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("anchors-c");
    await expect.poll(() => S.getByRole("link", { name: "FAQ" }).getAttribute("aria-current")).toBe("location");
    clean();
  });

  it("Coachmark: the beacon opens the hint; Got it hides it for good", async () => {
    const S = await open("Coachmark");
    await S.getByRole("button", { name: "Tip: Export is here" }).click();
    await page.getByRole("button", { name: "Got it" }).click();
    expect(await S.getByRole("button", { name: "Tip: Export is here" }).isVisible()).toBe(false);
    expect(await S.getByRole("button", { name: "Export" }).evaluate((el) => el === document.activeElement)).toBe(true);
    clean();
  });

  it("Hotspot: a point opens its note, arrows move between points", async () => {
    const S = await open("Hotspot");
    await S.getByRole("button", { name: "1. Ridge" }).click();
    await page.locator(".vui-hotspot__panel").filter({ hasText: "The highest point." }).waitFor();
    await page.keyboard.press("Escape");
    await S.getByRole("button", { name: "1. Ridge" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await S.getByRole("button", { name: "2. Valley" }).evaluate((el) => el === document.activeElement)).toBe(true);
    clean();
  });

  it("PromptDialog: OK returns the text, Escape returns null", async () => {
    const S = await open("PromptDialog");
    await S.getByRole("button", { name: "New folder" }).click();
    const field = page.getByRole("dialog", { name: "New folder" }).getByRole("textbox", { name: "Folder name" });
    await field.fill("Photos");
    await page.keyboard.press("Enter");
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toBe("Created Photos");
    await S.getByRole("button", { name: "New folder" }).click();
    await page.getByRole("dialog", { name: "New folder" }).waitFor();
    await page.keyboard.press("Escape");
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toBe("Cancelled");
    clean();
  });

  it("FormDialog: an empty submit stays open; a valid one returns the values", async () => {
    const S = await open("FormDialog");
    await S.getByRole("button", { name: "Invite" }).click();
    const dialog = page.getByRole("dialog", { name: "Invite" });
    await dialog.getByRole("button", { name: "Send invite" }).click();
    expect(await dialog.isVisible()).toBe(true);
    await dialog.getByRole("textbox", { name: "Email" }).fill("ana@example.com");
    await dialog.getByRole("button", { name: "Send invite" }).click();
    await expect.poll(() => S.locator("[data-vui=text]").textContent()).toBe('{"email":"ana@example.com","role":"member"}');
    clean();
  });
});

describe("everyday data and account in Chromium", () => {
  it("InfiniteScroll: scrolling to the end of the box loads more until there is no more", async () => {
    const S = await open("InfiniteScroll");
    const box = S.getByRole("region", { name: "Scrolling list" });
    for (let i = 0; i < 6; i++) { await box.evaluate((el) => { el.scrollTop = el.scrollHeight; }); await page.waitForTimeout(300); }
    await expect.poll(() => S.locator("[role=status]").textContent()).toBe("No more items");
    expect(await S.locator(".vui-infinite__content p").count()).toBe(24);
    clean();
  });

  it("LoadMore: focus lands on the first new result and the count is announced", async () => {
    const S = await open("LoadMore");
    await S.getByRole("button", { name: "Show 3 more" }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe("Result 4");
    expect(await S.locator(".vui-load-more__status").textContent()).toBe("Showing 6 of 9");
    clean();
  });

  it("SkeletonTable: one status, bars hidden, no shimmer under reduced motion", async () => {
    const S = await open("SkeletonTable");
    expect(await S.getByRole("status").textContent()).toBe("Loading people…");
    expect(await S.locator(".vui-skeleton-table__bar").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    clean();
  });

  it("ColumnVisibility: Space toggles a column and keeps the menu open", async () => {
    const S = await open("ColumnVisibility");
    await S.getByRole("button", { name: "Columns" }).click();
    const email = page.getByRole("menuitemcheckbox", { name: "Email" });
    await email.focus();
    await page.keyboard.press("Space");
    expect(await email.getAttribute("aria-checked")).toBe("false");
    expect(await page.getByRole("menuitemcheckbox", { name: "Name" }).getAttribute("aria-disabled")).toBe("true");
    await page.keyboard.press("Escape");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("name, role");
    clean();
  });

  it("DisplayMenu: changing Grouping and a property reports the new display", async () => {
    const S = await open("DisplayMenu");
    await S.getByRole("button", { name: "Display" }).click();
    await page.getByRole("combobox", { name: "Grouping" }).selectOption("assignee");
    await page.getByRole("switch", { name: "Labels" }).click({ force: true });
    expect(JSON.parse(await S.locator("[data-vui=text]").textContent())).toEqual({ group: "assignee", order: "priority", properties: ["id", "due"] });
    clean();
  });

  it("PropertyTable: Enter edits Points, Enter saves, focus returns to the value", async () => {
    const S = await open("PropertyTable");
    await S.getByRole("button", { name: "Points: 3. Edit" }).focus();
    await page.keyboard.press("Enter");
    const field = S.getByRole("spinbutton", { name: "Points" });
    await expect.poll(() => field.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.type("8");
    await page.keyboard.press("Enter");
    await expect.poll(() => S.getByRole("button", { name: "Points: 8. Edit" }).evaluate((el) => el === document.activeElement)).toBe(true);
    expect(JSON.parse(await S.locator("[data-vui=text]").textContent()).points).toBe(8);
    clean();
  });

  it("PlaybackRate: choosing 1.5× changes the audio element's speed", async () => {
    const S = await open("PlaybackRate");
    await S.getByRole("button", { name: "Playback speed: 1×" }).click();
    await page.getByRole("menuitemradio", { name: "1.5×" }).click();
    expect(await S.locator("audio").evaluate((a) => a.playbackRate)).toBe(1.5);
    clean();
  });

  it("VolumeControl: the slider sets the audio volume; Mute mutes it", async () => {
    const S = await open("VolumeControl");
    const slider = S.getByRole("slider", { name: "Volume" });
    expect(await slider.getAttribute("aria-valuetext")).toBe("60%");
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    expect(await S.locator("audio").evaluate((a) => a.volume)).toBeCloseTo(0.65);
    await S.getByRole("button", { name: "Mute" }).click();
    expect(await S.locator("audio").evaluate((a) => a.muted)).toBe(true);
    clean();
  });

  it("CoverImage: arrows move the focus point and the picture follows", async () => {
    const S = await open("CoverImage");
    const cover = S.getByRole("slider", { name: "Picture focus point" });
    await cover.focus();
    await page.keyboard.press("ArrowRight");
    expect(await S.locator("img").evaluate((el) => getComputedStyle(el).objectPosition)).toBe("35% 60%");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("Focus 35% / 60%");
    clean();
  });

  it("SeatCounter: minus stops at the seats in use; the total follows", async () => {
    const S = await open("SeatCounter");
    const minus = S.getByRole("button", { name: "Remove a seat" });
    await minus.click();
    await minus.click();
    expect(await minus.isDisabled()).toBe(true);
    expect(await S.getByRole("spinbutton", { name: "Seats" }).inputValue()).toBe("3");
    expect(await S.getByRole("status").textContent()).toMatch(/^3 × .*12.* = .*36.* \/ month$/);
    clean();
  });

  it("LicenseBadge: the badge opens what MIT lets you do", async () => {
    const S = await open("LicenseBadge");
    await S.getByRole("button", { name: "Licence: MIT License" }).click();
    await page.locator(".vui-license__panel").filter({ hasText: "Commercial use" }).first().waitFor();
    clean();
  });

  it("UsageBar: a meter at the warning level with the parts listed", async () => {
    const S = await open("UsageBar");
    const meter = S.getByRole("meter", { name: "Storage" });
    expect(await meter.getAttribute("aria-valuetext")).toBe("12.6 GB of 15 GB used, 2.4 GB left");
    expect(await S.locator(".vui-usage__legend li").count()).toBe(3);
    const share = await meter.evaluate((el) => [...el.children].reduce((w, c) => w + c.getBoundingClientRect().width, 0) / el.getBoundingClientRect().width);
    expect(Math.abs(share - 12.6 / 15)).toBeLessThan(0.02);
    clean();
  });

  it("Price: the old price is read in words, the screen shows it struck through", async () => {
    const S = await open("Price");
    const first = S.locator("[data-vui=price]").first();
    expect(await first.locator(".ui\\:sr-only").textContent()).toBe("was €20, now €16 / month");
    expect(await first.locator("s").evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain("line-through");
    expect(await S.locator("[data-vui=price]").nth(1).textContent()).toBe("Free");
    clean();
  });

  it("PlanPicker: Yearly changes the card prices and the value", async () => {
    const S = await open("PlanPicker");
    await S.getByRole("radio", { name: /Yearly/ }).check({ force: true });
    const pro = S.locator(".vui-plans__card").filter({ has: page.locator(".vui-plans__name", { hasText: /^Pro$/ }) });
    expect(await pro.locator(".vui-price__now").textContent()).toBe("€10");
    expect(JSON.parse(await S.locator("[data-vui=text]").textContent())).toEqual({ plan: "pro", period: "yearly" });
    clean();
  });

  it("CouponInput: an expired code says so, SAVE20 becomes a removable chip", async () => {
    const S = await open("CouponInput");
    const field = S.getByRole("textbox", { name: "Discount code" });
    await field.fill("old");
    await page.keyboard.press("Enter");
    await expect.poll(() => S.getByRole("status").textContent()).toBe("This code has expired.");
    await field.fill("save20");
    await page.keyboard.press("Enter");
    await S.getByRole("button", { name: "Remove code SAVE20" }).waitFor();
    await S.getByRole("button", { name: "Remove code SAVE20" }).click();
    await S.getByRole("textbox", { name: "Discount code" }).waitFor();
    clean();
  });

  it("KbdChord: G then I triggers on the page", async () => {
    const S = await open("KbdChord");
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("g");
    await page.keyboard.press("i");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("Went to the inbox");
    clean();
  });
});

describe("everyday reserve components in Chromium", () => {
  it("LiveRegion: each press is announced in the status", async () => {
    const S = await open("LiveRegion");
    await S.getByRole("button", { name: "Filter" }).click();
    await expect.poll(() => S.getByRole("status").textContent()).toBe("1 results");
    await S.getByRole("button", { name: "Filter" }).click();
    await expect.poll(() => S.getByRole("status").textContent()).toBe("2 results");
    clean();
  });

  it("RetryAction: fails once, retries by itself after the countdown and then loads", async () => {
    const S = await open("RetryAction");
    await S.getByRole("button", { name: "Try again" }).click();
    await expect.poll(() => S.getByRole("status").textContent()).toMatch(/Retrying in \d s…/);
    await expect.poll(() => S.locator("[data-vui=retry-action]").getAttribute("data-state"), { timeout: 6000 }).toBe("done");
    clean();
  });

  it("UnsavedGuard: typing marks changes; leaving asks and Stay keeps you", async () => {
    const S = await open("UnsavedGuard");
    await S.getByRole("textbox", { name: "Title" }).fill("x");
    expect(await S.getByRole("status").first().textContent()).toBe("Unsaved changes");
    await S.getByRole("button", { name: "Go elsewhere" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
    await page.getByText("Stayed").first().waitFor();
    clean();
  });

  it("LocaleSelect: choosing Japanese changes the format preview", async () => {
    const S = await open("LocaleSelect");
    await S.getByRole("combobox", { name: "Language and region" }).selectOption("ja-JP");
    expect(await S.locator(".vui-locale__sample").textContent()).toContain("2026/12/24");
    clean();
  });

  it("Stopwatch: start, lap, pause", async () => {
    const S = await open("Stopwatch");
    await S.getByRole("button", { name: "Start" }).click();
    await page.waitForTimeout(250);
    await S.getByRole("button", { name: "Lap" }).click();
    await S.getByRole("button", { name: "Pause" }).click();
    expect(await S.locator(".vui-stopwatch__lap").count()).toBe(1);
    expect(await S.getByRole("timer").textContent()).toMatch(/^0:00\.[2-9]\d$/);
    clean();
  });

  it("Clock: Tokyo shows a time and its offset", async () => {
    const S = await open("Clock");
    const tokyo = S.locator("[data-vui=clock]").first();
    expect(await tokyo.locator("time").textContent()).toMatch(/\d{1,2}:\d{2}/);
    expect(await tokyo.locator(".vui-clock__place").textContent()).toBe("Tokyo");
    clean();
  });

  it("SearchHighlight: both query words are marked, accents ignored", async () => {
    const S = await open("SearchHighlight");
    expect(await S.locator("mark").allTextContents()).toEqual(["Café", "hours", "café"]);
    expect(await S.locator("[data-vui=text]").textContent()).toBe("3 matches");
    clean();
  });

  it("Beacon: a labelled image that does not pulse under reduced motion", async () => {
    const S = await open("Beacon");
    const b = S.getByRole("img", { name: "New" });
    expect(await b.getAttribute("data-pulse")).toBe("false");
    clean();
  });

  it("ConsentBanner: Choose, turn on Analytics, save", async () => {
    const S = await open("ConsentBanner");
    const region = S.getByRole("region", { name: "Privacy choices" });
    await region.getByRole("button", { name: "Choose" }).click();
    expect(await region.getByRole("switch", { name: /Necessary/ }).isDisabled()).toBe(true);
    await region.getByRole("switch", { name: /Analytics/ }).click({ force: true });
    await region.getByRole("button", { name: "Save choices" }).click();
    expect(JSON.parse(await S.locator("[data-vui=text]").textContent())).toEqual({ necessary: true, analytics: true, marketing: false });
    expect(await region.isVisible()).toBe(false);
    clean();
  });

  it("ChangelogList: the Fixed filter leaves only fixes", async () => {
    const S = await open("ChangelogList");
    await S.getByRole("button", { name: "Fixed" }).click();
    expect(await S.locator(".vui-changelog__item").allTextContents()).toEqual(["FixedRight-click on open lists"]);
    clean();
  });

  it("VersionBadge: behind, latest and pre-release", async () => {
    const S = await open("VersionBadge");
    expect(await S.locator("[data-vui=version-badge]").evaluateAll((els) => els.map((e) => e.dataset.state))).toEqual(["behind", "latest", "pre"]);
    clean();
  });

  it("AssigneePicker: type, arrow, Enter assigns Chen", async () => {
    const S = await open("AssigneePicker");
    await S.getByRole("button", { name: "Ben Okafor, Assignees" }).click();
    const search = page.getByRole("combobox", { name: "Search people" });
    await search.fill("ch");
    await page.keyboard.press("Enter");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("ben, chen");
    await page.keyboard.press("Escape");
    clean();
  });

  it("Poll: vote and see the results as meters", async () => {
    const S = await open("Poll");
    await S.getByRole("radio", { name: "Tabs" }).check();
    await S.getByRole("button", { name: "Vote" }).click();
    await S.getByRole("meter", { name: "Tabs" }).waitFor();
    expect(await S.getByRole("meter", { name: "Tabs" }).getAttribute("aria-valuetext")).toBe("31%, 31 votes");
    clean();
  });

  it("Likert: arrows choose; Submit asks for the missing answer", async () => {
    const S = await open("Likert");
    const first = S.getByRole("radiogroup", { name: "The setup was easy." });
    await first.getByRole("radio", { name: "Agree", exact: true }).check();
    await page.keyboard.press("ArrowRight");
    expect(await first.getByRole("radio", { name: "Strongly agree" }).isChecked()).toBe(true);
    await S.getByRole("button", { name: "Submit" }).click();
    expect(await S.locator(".vui-field__error").textContent()).toBe("Answer every statement (1 left).");
    clean();
  });

  it("RankingList: Move up and Alt+Down reorder and keep focus", async () => {
    const S = await open("RankingList");
    await S.getByRole("button", { name: "Move Design up" }).click();
    expect(await S.locator("[data-vui=text]").textContent()).toBe("speed, design, price, support");
    await S.getByRole("combobox", { name: "Rank of Speed" }).focus();
    await page.keyboard.press("Alt+ArrowDown");
    expect(await S.locator("[data-vui=text]").textContent()).toBe("design, speed, price, support");
    expect(await S.getByRole("combobox", { name: "Rank of Speed" }).evaluate((el) => el === document.activeElement)).toBe(true);
    clean();
  });

  it("LegalLinks: copyright range and a Legal navigation", async () => {
    const S = await open("LegalLinks");
    expect(await S.locator(".vui-legal__copy").textContent()).toMatch(/^© 2019–20\d\d Acme GmbH$/);
    expect(await S.getByRole("navigation", { name: "Legal" }).getByRole("link").count()).toBe(3);
    clean();
  });

  it("ShortcutHint: / focuses the search field and counts", async () => {
    const S = await open("ShortcutHint");
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("/");
    expect(await S.getByRole("textbox", { name: "Search" }).evaluate((el) => el === document.activeElement)).toBe(true);
    expect(await S.locator("[data-vui=shortcut-hint]").evaluate((el) => el.getUses())).toBe(1);
    clean();
  });

  it("EmptySearch: the suggestion runs a search", async () => {
    const S = await open("EmptySearch");
    expect(await S.getByRole("heading", { level: 2 }).textContent()).toBe("No results for “invioce”");
    await S.getByRole("button", { name: "invoice", exact: true }).click();
    await page.getByText("Search invoice").first().waitFor();
    clean();
  });

  // A pop-up list that kept snapping back to the top: every scroll inside it re-measured the panel with its height
  // limit removed, and the browser clamped the list to 0. Reported on CountrySelect; Select, Combobox and the rest share it.
  it.each(["CountrySelect", "TimezoneSelect", "PhoneInput", "Select", "Combobox"])("%s: the open list scrolls with the mouse wheel and stays where it was scrolled", async (name) => {
    const S = await open(name);
    const trigger = S.locator("[role=combobox], button[aria-haspopup]").first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    const list = page.locator("[role=listbox]:visible").last();
    await list.waitFor();
    const { scrollable } = await list.evaluate((el) => ({ scrollable: el.scrollHeight > el.clientHeight + 4 }));
    if (!scrollable) return; // a short list has nothing to scroll
    const r = await box(list);
    await page.mouse.move(r.x + r.w / 2, r.y + Math.min(r.h / 2, 120));
    // on a slow machine the first turn of the wheel can come before the open list takes it: turn again while nothing has moved
    for (let i = 0; i < 5 && (await list.evaluate((el) => el.scrollTop)) === 0; i += 1) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(400); // and it stays there
    const after = await list.evaluate((el) => el.scrollTop);
    expect(after).toBeGreaterThan(100);
    // at the end of the list the wheel stops there: it does not go on to scroll the page underneath
    const pageBefore = await page.evaluate(() => window.scrollY);
    await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(150);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageBefore);
    await list.evaluate((el, top) => { el.scrollTop = top; }, after);
    await page.waitForTimeout(150);
    // the page scrolling underneath re-positions the panel; the list keeps its place
    await page.evaluate(() => window.scrollBy(0, 40));
    await page.waitForTimeout(200);
    if (await list.isVisible()) expect(await list.evaluate((el) => el.scrollTop)).toBe(after);
  });
});
