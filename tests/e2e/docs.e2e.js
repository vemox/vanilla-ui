/**
 * The built documentation site (docs/), opened from disk exactly as a user would open it, and served from a static
 * server under the GitHub Pages subpath /vanilla-ui/. Build first: `npm run build:site`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { extractApi } from "../../site/extract.js";
import { kebab, humanize } from "../../site/app/catalog.js";
import { newPage, start } from "./helpers.js";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const SITE = pathToFileURL("docs/index.html").href;
const names = extractApi().filter((e) => e.component).map((e) => e.name);
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const site = (options = {}) => newPage(env.browser, { look: "site", ...options });
const titleIs = (page, title) => page.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, title);
const open = async (hash = "/", options = {}) => {
  const page = await site(options);
  await page.goto(`${SITE}#${hash}`);
  await page.waitForSelector("main h1");
  return page;
};
const go = async (page, to) => {
  await page.evaluate((target) => { location.hash = `#${target}`; }, to);
  const [, id] = to.match(/^\/components\/([\w-]+)/) ?? [];
  if (id) await titleIs(page, humanize(names.find((n) => kebab(n) === id)));
  else await page.waitForTimeout(150);
};
const token = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
const scheme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const schemeChecked = (page) => page.locator(".dk-bar .dk-scheme").getAttribute("aria-checked");

/** A static file server that serves docs/ under /vanilla-ui/, the way GitHub Pages serves a project site. */
function pagesServer() {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".md": "text/markdown", ".woff2": "font/woff2" };
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith("/vanilla-ui/")) { res.writeHead(404).end("not found"); return; }
    const rel = normalize(decodeURIComponent(url.pathname.slice("/vanilla-ui/".length)) || "index.html").replace(/^(\.\.[/\\])+/, "");
    const file = join("docs", rel);
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}/vanilla-ui/`, close: () => new Promise((r) => server.close(r)) })));
}

describe("documentation site", () => {
  it("lets a demo wear a named theme as a whole and gives it back to the page", async () => {
    const page = await open("/components/accordion");
    const stage = page.locator(".dk-example__stage").first();
    const painted = () => stage.evaluate((el) => [el.hasAttribute("data-named-theme"), el.style.getPropertyValue("--vui-surface") !== ""]);
    expect(await painted()).toEqual([false, true]);
    await page.evaluate(() => window.vui.setTheme("solarized"));
    await expect.poll(painted).toEqual([true, false]);
    expect(await stage.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(253, 246, 227)");
    await page.evaluate(() => window.vui.setTheme("light"));
    await expect.poll(painted).toEqual([false, true]);
    await page.context().close();
  });

  it("routes every public component and runs every example", { timeout: 400000 }, async () => {
    const page = await open("/components/button");
    expect(new Set(await page.locator(".dk-side a[href^='#/components/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")))).size).toBe(names.length);
    const wrong = [];
    for (const name of names) {
      await go(page, `/components/${kebab(name)}`);
      const failed = await page.locator(".dk-stage__fail").allTextContents();
      const shown = await page.locator(".dk-stage__host").evaluate((host) => host.childElementCount);
      if (failed.length || !shown) wrong.push([name, shown, ...failed]);
    }
    expect(wrong).toEqual([]);
    expect(await page.evaluate(() => window.vuiSite.failures)).toEqual([]);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("changes options in the playground, shows the running code and resets", async () => {
    const page = await open("/components/button");
    const demo = page.locator(".dk-demo").first();
    const button = demo.locator(".dk-stage__host button");
    await demo.getByLabel("variant", { exact: true }).selectOption("destructive");
    expect(await button.getAttribute("data-variant")).toBe("destructive");
    expect(await demo.locator(".dk-code code").textContent()).toContain('variant: "destructive"');
    await demo.getByRole("switch", { name: "disabled" }).check();
    expect(await button.isDisabled()).toBe(true);
    await demo.getByRole("button", { name: "Reset options" }).click();
    expect(await button.isDisabled()).toBe(false);
    expect(await demo.locator(".dk-code code").textContent()).not.toContain("destructive");
    await demo.getByRole("button", { name: "Phone" }).click();
    expect(await demo.locator(".dk-stage__box").evaluate((el) => el.offsetWidth)).toBe(390);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("filters the sidebar and follows the outline", async () => {
    const page = await open("/components/button");
    await page.getByRole("searchbox", { name: "Filter components" }).fill("code ed");
    expect(await page.locator(".dk-side li:visible").allTextContents()).toEqual(["Code editor"]);
    await page.locator(".dk-side li:visible a").click();
    await titleIs(page, "Code editor");
    expect(await page.locator('.dk-side [aria-current="page"]').textContent()).toBe("Code editor");
    await page.locator(".dk-rail a", { hasText: "Options" }).click();
    expect(page.url()).toContain("#/components/code-editor/options");
    await expect.poll(() => page.locator("#options").evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(120);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("search opens with Ctrl+K and /, and finds every component first, by its title and by its name in code", { timeout: 300000 }, async () => {
    const page = await open("/guides/install");
    const palette = page.locator(".dk-palette");
    const field = palette.getByRole("combobox", { name: "Search" });
    await page.keyboard.press("/");
    await field.waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await field.waitFor();
    const missed = [];
    for (const name of names) {
      for (const text of [humanize(name), name]) {
        await field.fill(text);
        const first = await palette.locator("[role=option] span").first().textContent({ timeout: 2000 }).catch(() => "");
        if (first !== humanize(name)) missed.push(`${text}: ${first}`);
      }
    }
    expect(missed).toEqual([]);
    await field.fill("setTheme");
    await page.keyboard.press("Enter");
    await titleIs(page, "Utilities");
    await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("settheme");
    await page.keyboard.press("Control+k");
    await field.fill("qqqzzz");
    expect(await palette.getByRole("heading").textContent()).toContain("qqqzzz");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("leaves its keys to a demo that uses the same ones", async () => {
    const page = await open("/components/shortcut-hint");
    const searching = () => page.locator(".dk-palette").evaluate((el) => el.open);
    await page.locator("main h1").focus();
    await page.keyboard.press("/");
    expect([await searching(), await page.evaluate(() => Boolean(document.activeElement.closest(".dk-stage__host")))]).toEqual([false, true]);
    await go(page, "/components/rich-text-editor");
    await page.locator(".dk-stage__host [contenteditable=true]").click();
    await page.keyboard.press("Control+k");
    expect(await searching()).toBe(false);
    await page.getByRole("dialog", { name: "Link" }).waitFor();
    await go(page, "/components/list-box");
    await page.locator(".dk-stage__host [role=listbox], .dk-stage__host [role=option]").first().focus();
    await page.keyboard.press("x");
    expect(await page.locator("html[data-xray]").count()).toBe(0);
    await page.locator("main h1").focus();
    await page.keyboard.press("x");
    expect(await page.locator("html[data-xray]").count()).toBe(0);
    expect(await page.getByRole("button", { name: /X-ray/ }).count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("says why when the site's script cannot start, instead of loading forever", async () => {
    const page = await site();
    await page.route("**/assets/site.js", (route) => route.fulfill({ contentType: "text/javascript", body: "throw new Error('Unexpected token in main.js');" }));
    await page.goto(`${env.url}/`);
    const boot = page.locator(".site-boot");
    await expect.poll(() => boot.textContent()).toContain("Unexpected token in main.js");
    expect(await boot.getAttribute("role")).toBe("alert");
    await page.unroute("**/assets/site.js");
    await page.route("**/assets/site.js", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${env.url}/?again`);
    await expect.poll(() => page.locator(".site-boot").textContent()).toContain("could not be loaded");
    await page.context().close();
  });

  it("draws one focus ring on a focused field, in the danger colour when invalid (bug 3)", async () => {
    const page = await open("/components/input", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const field = page.locator('.dk-page .vui-input[data-invalid="true"]').first();
    await field.scrollIntoViewIfNeeded();
    await field.locator("input").focus();
    await page.keyboard.press("End");
    const ring = await field.evaluate((el) => {
      const cs = getComputedStyle(el);
      // Beside the field: the demo host carries the library tokens, the page root does not.
      const probe = el.parentElement.appendChild(document.createElement("i"));
      probe.style.color = "var(--vui-danger)";
      const danger = getComputedStyle(probe).color;
      probe.remove();
      return [cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0, cs.borderTopColor === danger, cs.boxShadow.includes("3px")];
    });
    expect(ring).toEqual([true, true, true]);
    const extra = await field.evaluate((el) => [el, ...el.querySelectorAll("*"), el.parentElement].filter((n) => { const cs = getComputedStyle(n); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0; }).map((n) => `${n.tagName}.${n.className}`));
    expect(extra).toEqual([]);
    const valid = page.locator('.dk-page .vui-input:not([data-invalid="true"]) input').first();
    await valid.focus();
    expect(await valid.evaluate((el) => { const cs = getComputedStyle(el.closest(".vui-input")); return cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0; })).toBe(true);
    await page.context().close();
  });

  it("keeps the browser's menu off an open kit menu, but not off text fields (bug 4)", async () => {
    const page = await open("/components/context-menu");
    await page.locator(".dk-stage__host [data-vui='card']").first().click({ button: "right" });
    const panel = page.locator('[role="menu"]').last();
    await panel.waitFor();
    const result = await panel.evaluate((el) => {
      const fire = (target) => { const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: 5, clientY: 5 }); target.dispatchEvent(ev); return ev.defaultPrevented; };
      const onItem = fire(el.querySelector('[role^="menuitem"]'));
      const onPanel = fire(el);
      const field = document.createElement("input"); el.append(field);
      const onField = fire(field); field.remove();
      return { onItem, onPanel, onField };
    });
    expect(result).toEqual({ onItem: true, onPanel: true, onField: false });
    await panel.locator('[role^="menuitem"]').first().click({ button: "right" });
    expect([await page.locator('[role="menu"]:visible').count(), await panel.isVisible()]).toEqual([1, true]);
    await page.context().close();
  });

  it("lists no Pixel raster in the theme switcher (bug 5)", async () => {
    const page = await open("/components/theme-switcher");
    expect(await page.evaluate(() => [...document.querySelectorAll(".dk-page option")].filter((o) => /pixel/i.test(o.textContent) || o.value === "pixel").length)).toBe(0);
    await page.context().close();
  });

  it("keeps every address that people may have saved, and the page after a reload", async () => {
    const page = await open("/components/date-picker/keyboard");
    await page.reload();
    await titleIs(page, "Date picker");
    expect(await page.locator("#accessibility").evaluate((el) => el.getBoundingClientRect().top < innerHeight)).toBe(true);
    const OLD = {
      "/components/DataTable": ["Data table"], "/components/button/preview": ["Button"], "/components/button/examples": ["Button", "variants"], "/components/modal/usage-notes": ["Modal", "usage"],
      "/components/modal/events-and-methods": ["Modal", "options"], "/components/modal/install": ["Modal", "install"], "/components/modal/related": ["Modal", "related"],
      "/icons": ["Icons"], "/icons/remote-icons": ["Icons", "remote-icons"], "/utilities": ["Utilities"], "/utilities/setTheme": ["Utilities", "settheme"],
      "/guides/theming/system-mode": ["Themes", "system-mode"], "/changelog/0.1.2": ["Changelog", "v0-1-2"], "/studio": ["Theme studio"],
    };
    const wrong = [];
    for (const [path, [title, id]] of Object.entries(OLD)) {
      await page.goto("about:blank");
      await page.goto(`${SITE}#${path}`);
      await titleIs(page, title).catch(() => wrong.push([path, "wrong page"]));
      if (id && !(await page.waitForFunction((target) => { const el = document.getElementById(target); const top = el?.getBoundingClientRect().top; return top >= 0 && top < innerHeight; }, id, { timeout: 4000 }).catch(() => null))) wrong.push([path, "section not in view"]);
    }
    expect(wrong).toEqual([]);
    await page.evaluate(() => { location.hash = "#/components/datatabel"; });
    await titleIs(page, "No page at this address");
    expect(await page.locator(".dk-near a").first().textContent()).toBe("Data table");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("lists exactly the registered icons and filters them", async () => {
    const page = await open("/icons");
    const total = await page.evaluate(() => window.vuiSite.iconCount);
    expect(await page.locator(".doc-icons__tile").count()).toBe(total);
    await page.getByRole("searchbox", { name: "Search icons" }).fill("arrow");
    const shown = await page.locator(".doc-icons li:not([hidden])").count();
    expect(shown).toBeGreaterThan(3);
    expect(await page.locator(".doc-icons__count").textContent()).toBe(`${shown} of ${total} icons`);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("plays every theme transition in the guide, and the switch in the bar follows", async () => {
    const page = await open("/guides/transitions", { reducedMotion: "no-preference" });
    const status = page.locator(".doc-demo [role=status]");
    await page.getByRole("spinbutton", { name: "Duration in milliseconds" }).fill("150");
    for (const [name, theme] of [["circle", "dark"], ["wipe", "light"], ["fade", "dark"]]) {
      await page.getByRole("combobox", { name: "Transition" }).selectOption(name);
      await page.getByRole("combobox", { name: "Theme", exact: true }).last().selectOption(theme);
      await page.getByRole("button", { name: "Play transition" }).click();
      await page.waitForFunction((text) => document.querySelector(".doc-demo [role=status]").textContent === text, `Played ${name} to ${theme}`);
    }
    expect(await status.textContent()).toBe("Played fade to dark");
    expect(await scheme(page)).toBe("dark");
    expect(await schemeChecked(page)).toBe("true");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("works on a phone: drawer with focus in and back, no sideways scrolling", async () => {
    for (const width of [320, 390]) {
      const page = await open("/components/data-table", { viewport: { width, height: 844 } });
      for (const to of ["/", "/components/data-table", "/components/scheduler", "/components/code-editor", "/components/rich-text-editor", "/icons", "/components/terminal",
        "/components/video-player", "/components/log-viewer", "/components/image-cropper", "/components/sidebar", "/guides/install", "/utilities", "/changelog", "/studio"]) {
        await go(page, to);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} ${to}`).toBeLessThanOrEqual(width);
      }
      await go(page, "/components/data-table");
      const menu = page.getByRole("button", { name: "Menu", exact: true });
      await menu.click();
      expect(await page.evaluate(() => document.activeElement.closest(".dk-side") !== null)).toBe(true);
      await page.keyboard.press("Escape");
      expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Menu");
      await menu.click();
      await page.getByRole("searchbox", { name: "Filter components" }).fill("Bottom nav");
      await page.locator(".dk-side").getByRole("link", { name: "Bottom navigation" }).click();
      await titleIs(page, "Bottom navigation");
      expect(await page.locator(".dk-side").isVisible()).toBe(false);
      expect(page.problems).toEqual([]);
      await page.context().close();
    }
  });

  it("works from a static server under the GitHub Pages subpath, with its own fonts", async () => {
    const server = await pagesServer();
    try {
      const page = await site();
      await page.goto(server.url);
      await page.waitForSelector("main h1");
      await page.locator(".dk-bar").getByRole("link", { name: "Components", exact: true }).click();
      await titleIs(page, "Button");
      expect(await page.evaluate(() => [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family.replace(/"/g, "")).sort())).toEqual(expect.arrayContaining(["IBM Plex Mono", "Instrument Sans"]));
      await page.locator(".dk-bar .dk-scheme").click();
      expect(await scheme(page)).toBe("dark");
      await page.waitForTimeout(250);
      await page.goto(`${server.url}#/components/rich-text-editor`);
      await page.reload();
      await titleIs(page, "Rich text editor");
      expect(await scheme(page)).toBe("dark");
      expect(page.problems).toEqual([]);
      await page.context().close();
    } finally {
      await server.close();
    }
  });

  it("offers light and dark only, keeps the reader's choice, and does not follow the system", async () => {
    const page = await open("/components/button", { colorScheme: "dark" });
    expect(await scheme(page)).toBe("dark");
    expect(await schemeChecked(page)).toBe("true");
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForTimeout(250);
    expect(await scheme(page)).toBe("dark");
    await page.locator(".dk-bar .dk-scheme").click();
    expect([await scheme(page), await page.evaluate(() => window.vui.getTheme().theme)]).toEqual(["light", "light"]);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    await go(page, "/");
    expect(await scheme(page)).toBe("light");
    expect(page.problems).toEqual([]);
    await page.context().close();
    for (const [old, expected] of [["dark", "dark"], ["light", "light"], ["system", "light"], ["nord", "light"]]) {
      const visit = await site({ colorScheme: "light" });
      await visit.addInitScript((value) => { localStorage.clear(); localStorage.setItem("vemox-docs:theme", JSON.stringify({ scheme: value })); }, old);
      await visit.goto(`${SITE}#/components/button`);
      await visit.waitForSelector("main h1");
      expect([old, await scheme(visit)]).toEqual([old, expected]);
      expect(visit.problems).toEqual([]);
      await visit.context().close();
    }
  });
});

describe("landing page", () => {
  it("runs real components in the headline", async () => {
    const page = await open("/");
    const hero = page.locator(".dk-hero__host");
    const note = hero.locator(".hero-note");
    expect(await note.textContent()).toBe("Ready to ship");
    await hero.getByText("This month", { exact: true }).click();
    await expect.poll(() => note.textContent()).toBe("A month of the same components.");
    await expect.poll(() => hero.textContent()).toContain("€48.2k");
    await hero.getByRole("button", { name: "Publish", exact: true }).click();
    await expect.poll(() => note.textContent()).toBe("Published just now");
    expect(await page.locator(".dk-hero .dk-bench__host").count()).toBe(1);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("shows 16 components, all of them on request, and keeps only those near the window alive", async () => {
    const page = await open("/");
    const cells = page.locator(".dk-gallery__cell");
    expect(await cells.count()).toBe(16);
    await page.getByRole("searchbox", { name: "Filter components" }).last().fill("slider");
    expect((await cells.locator("a").allTextContents()).join()).toContain("Range slider");
    await page.getByRole("searchbox", { name: "Filter components" }).last().fill("");
    await page.getByRole("button", { name: `Show all ${names.length}` }).click();
    expect(await cells.count()).toBe(names.length);
    for (const part of [0.2, 0.5, 0.8]) {
      await page.evaluate((at) => scrollTo(0, document.documentElement.scrollHeight * at), part);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => [...document.querySelectorAll(".dk-gallery__stage")].filter((el) => el.childElementCount).length)).toBeLessThan(40);
    }
    expect(await page.locator(".dk-gallery__fail").count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("one colour restyles the components and not the page, and Reset brings it back", async () => {
    const page = await open("/");
    expect(await token(page, "--dk-primary")).toBe("#087a71");
    await page.locator("#dk-colour").scrollIntoViewIfNeeded();
    const specimen = () => page.locator(".dk-hero__host").evaluate((el) => getComputedStyle(el).getPropertyValue("--vui-primary").trim());
    const field = page.getByRole("textbox", { name: "Main colour as hex" });
    await expect.poll(() => field.inputValue()).toBe("#087a71");
    await field.fill("#a13d63");
    await expect.poll(specimen).toBe("#a13d63");
    expect(await token(page, "--dk-primary")).toBe("#087a71");
    await page.locator(".dk-ruler").getByRole("button", { name: "Reset" }).click();
    await expect.poll(specimen).toBe("#087a71");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("states only numbers that this repository measures", async () => {
    const page = await open("/");
    const sizes = JSON.parse(readFileSync("site/meta/sizes.json", "utf8"));
    const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
    expect(await page.locator(".dk-facts strong").allTextContents()).toEqual([String(names.length), "0", kB(sizes.button), kB(sizes.stylesheet)]);
    await page.context().close();
  });
});

describe("accessibility of the site", () => {
  it("has no violations on a sample of pages, light and dark, wide and narrow", { timeout: 300000 }, async () => {
    const found = {};
    for (const colorScheme of ["light", "dark"]) {
      for (const width of [1280, 390]) {
        const page = await open("/components/button", { colorScheme, viewport: { width, height: 900 } });
        await page.addScriptTag({ path: AXE });
        for (const to of ["/", "/guides/install", "/components/button", "/components/input", "/components/data-table", "/components/code-editor", "/components/rich-text-editor",
          "/components/modal", "/components/select", "/utilities", "/icons", "/guides/transitions", "/components/sidebar", "/components/terminal", "/components/video-player", "/nothing"]) {
          await go(page, to);
          await page.waitForTimeout(150);
          // Disabled and loading demos are inactive on purpose (WCAG 1.4.3), and a demo shown several times has the same name each time.
          const result = await page.evaluate(async () => {
            const { violations } = await window.axe.run({ exclude: [["[data-disabled]"], ["[aria-busy=true]"]] }, { resultTypes: ["violations"] });
            const repeated = (v) => v.id === "landmark-unique" && v.nodes.every((n) => document.querySelector(n.target.join(" "))?.closest(".dk-stage__host, .dk-example__stage"));
            return violations.filter((v) => !repeated(v)).map((v) => `${v.id} x${v.nodes.length}: ${v.nodes[0].html.slice(0, 160)}`);
          });
          if (result.length) found[`${colorScheme} ${width} ${to}`] = result;
        }
        await page.context().close();
      }
    }
    expect(found).toEqual({});
  });
});
