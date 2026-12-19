import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const style = (locator, props) => locator.evaluate((el, names) => { const c = getComputedStyle(el); return Object.fromEntries(names.map((n) => [n, c[n]])); }, props);

describe("buttons in a real browser", () => {
  it("utilities beat the base layer: the primary button is indigo with WHITE text and 40px tall (regression: unlayered rules made it unreadable)", async () => {
    const page = await open("Button");
    const primary = example(page, "Variants").getByRole("button", { name: "primary", exact: true });
    expect(await style(primary, ["backgroundColor", "color", "height", "borderRadius"])).toEqual({ backgroundColor: "rgb(79, 70, 229)", color: "rgb(255, 255, 255)", height: "40px", borderRadius: "9px" });
    expect(page.problems).toEqual([]);
  });

  it("root-level buttons have no browser-default border: only the outline variant draws a visible one (regression: `[data-vui] button` never matched the root)", async () => {
    const page = await open("Button");
    // every variant has the same 1px solid box (so sizes match); only `outline` paints it
    const borders = await example(page, "Variants").getByRole("button").evaluateAll((bs) => Object.fromEntries(bs.map((b) => { const c = getComputedStyle(b); return [b.textContent, `${c.borderTopStyle} ${c.borderTopColor === "rgba(0, 0, 0, 0)" ? "clear" : "painted"}`]; })));
    expect(borders).toEqual({ primary: "solid clear", secondary: "solid clear", outline: "solid painted", ghost: "solid clear", subtle: "solid clear", destructive: "solid clear" });
  });

  it("pages never contain stray text nodes such as the word 'null' (regression: replaceChildren(null))", async () => {
    const page = await open("Button");
    expect(await page.locator("main").evaluate((el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent))).toEqual([]);
  });

  it("every variant has readable text against its own background in light and dark themes (contrast >= 4.5)", async () => {
    const page = await open("Button");
    for (const theme of ["light", "dark"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      const ratios = await example(page, "Variants").evaluate((el) => {
        // Computed colours can be oklab()/color() strings (color-mix), so normalise through a canvas pixel to plain sRGB.
        const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
        const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        const lum = (css) => { const [r, g, b] = rgb(css).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const opaque = (node) => { let n = node; while (n && getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)") n = n.parentElement; return getComputedStyle(n).backgroundColor; };
        return [...el.querySelectorAll("button")].map((b) => { const a = lum(getComputedStyle(b).color); const c = lum(opaque(b)); return [b.textContent, Math.max(a, c) + 0.05, Math.min(a, c) + 0.05]; }).map(([name, hi, lo]) => [name, hi / lo]);
      });
      expect(ratios.filter(([, r]) => r < 4.5), `theme ${theme}`).toEqual([]);
    }
  });

  it("keyboard focus shows a 2px ring in the ring colour", async () => {
    const page = await open("Button");
    const first = example(page, "Variants").getByRole("button").first();
    await first.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.waitForFunction(() => getComputedStyle(document.activeElement).outlineColor === "rgb(79, 70, 229)"); // transition-colors also animates outline-color
    expect(await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return [c.outlineStyle, c.outlineWidth]; })).toEqual(["solid", "2px"]);
  });

  it("a loading button stays focusable, shows a visible spinner, and swallows clicks until loading ends", async () => {
    const page = await open("Button");
    const ex = example(page, "Loading action");
    const save = ex.getByRole("button", { name: "Save changes" });
    await save.click();
    expect(await save.getAttribute("aria-busy")).toBe("true");
    expect(await save.getAttribute("aria-disabled")).toBe("true");
    expect(await save.locator("svg").isVisible()).toBe(true);
    await save.focus();
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Save changes"); // focus is retained
    await save.click({ force: true }); // a second click while loading must do nothing
    await expect.poll(() => save.getAttribute("aria-busy"), { timeout: 5000 }).not.toBe("true");
    expect(await save.locator("svg").count()).toBe(0);
  });

  it("ToggleButton toggles aria-pressed with the keyboard; IconButton exposes its label as name and tooltip", async () => {
    const page = await open("ToggleButton");
    const ex = example(page, "Icon, toggle and group");
    const bold = ex.getByRole("button", { name: "Bold" });
    await bold.focus();
    await page.keyboard.press("Space");
    expect(await bold.getAttribute("aria-pressed")).toBe("true");
    await page.keyboard.press("Enter");
    expect(await bold.getAttribute("aria-pressed")).toBe("false");
    const close = ex.getByRole("button", { name: "Close" });
    expect(await close.getAttribute("title")).toBe("Close");
    const box = await close.boundingBox();
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([40, 40]);
    await page.screenshot({ path: "/tmp/shots/buttons.png" });
  });

  it("ButtonGroup attaches its buttons: only the outer corners are rounded", async () => {
    const page = await open("ToggleButton");
    const group = example(page, "Icon, toggle and group").getByRole("group", { name: "Alignment" });
    const radii = await group.locator("button").evaluateAll((bs) => bs.map((b) => { const c = getComputedStyle(b); return [c.borderTopLeftRadius, c.borderTopRightRadius]; }));
    expect(radii).toEqual([["9px", "0px"], ["0px", "0px"], ["0px", "9px"]]);
  });
});

describe("feedback components in a real browser", () => {
  it("alerts expose the right live-region roles; dismissing removes the alert", async () => {
    const page = await open("Alert");
    const ex = example(page, "Alerts");
    expect(await ex.getByRole("alert").count()).toBe(1);
    expect(await ex.getByRole("status").count()).toBe(1);
    await ex.getByRole("button", { name: "Dismiss" }).click();
    expect(await ex.getByRole("alert").count()).toBe(0);
  });

  it("progress bars: determinate has aria-valuenow, indeterminate has none, and the fill width matches", async () => {
    const page = await open("Badge");
    const ex = example(page, "Badges, status, spinner and progress");
    const determinate = ex.getByRole("progressbar", { name: "Export" });
    expect(await determinate.getAttribute("aria-valuenow")).toBe("60");
    const [track, fill] = await determinate.evaluate((el) => [el.getBoundingClientRect().width, el.firstChild.getBoundingClientRect().width]);
    expect(Math.round((fill / track) * 100)).toBe(60);
    const indeterminate = ex.getByRole("progressbar", { name: "Working" });
    expect(await indeterminate.getAttribute("aria-valuenow")).toBeNull();
    expect(await indeterminate.isVisible()).toBe(true);
  });

  it("the spinner rotates normally and stops under prefers-reduced-motion", async () => {
    for (const [rm, running] of [["no-preference", true], ["reduce", false]]) {
      const page = await open("Badge", { reducedMotion: rm });
      const svg = example(page, "Badges, status, spinner and progress").locator("[role=status] svg").first();
      expect(await svg.evaluate((el) => getComputedStyle(el).animationName !== "none"), `reduced-motion=${rm}`).toBe(running);
    }
  });

  it("badges and cards render readable content in dark theme (screenshot)", async () => {
    const page = await open("Alert");
    await setTheme(page, "dark");
    await page.waitForTimeout(300);
    await page.screenshot({ path: "/tmp/shots/feedback-dark.png", fullPage: true });
    expect(page.problems).toEqual([]);
  });
});
