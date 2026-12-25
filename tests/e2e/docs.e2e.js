/**
 * The built documentation site (docs/), opened from disk exactly as a user would open it, and served from a static
 * server under the GitHub Pages subpath /vanilla-ui/. Build first: `npm run build:site`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createReadStream, existsSync, statSync } from "node:fs";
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

const titleOf = (to) => {
  const [, kind, id] = to.match(/^\/?(components|guides)?\/?([\w-]*)/) ?? [];
  if (kind === "components") return humanize(names.find((n) => kebab(n) === id) ?? id);
  return null;
};
const open = async (hash = "/", options = {}) => {
  const page = await newPage(env.browser, options);
  await page.goto(`${SITE}#${hash}`);
  await page.waitForSelector("main h1");
  return page;
};
const go = async (page, to, expected) => {
  await page.evaluate((target) => { location.hash = `#${target}`; }, to);
  const title = expected ?? titleOf(to);
  if (title) await page.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, title);
  else await page.waitForTimeout(100);
};

/** A static file server that serves docs/ under /vanilla-ui/, the way GitHub Pages serves a project site. */
function pagesServer() {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".md": "text/markdown" };
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith("/vanilla-ui/")) { res.writeHead(404).end("not found"); return; }
    const rel = normalize(decodeURIComponent(url.pathname.slice("/vanilla-ui/".length)) || "index.html").replace(/^(\.\.[/\\])+/, "");
    let file = join("docs", rel);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}/vanilla-ui/`, close: () => new Promise((r) => server.close(r)) })));
}

describe("documentation site", () => {
  it("routes every public component and runs every example", { timeout: 400000 }, async () => {
    const page = await open();
    const routes = await page.evaluate(() => window.vuiSite.routes);
    expect(routes.length).toBe(names.length);
    const problems = [];
    for (const name of names) {
      page.problems.length = 0;
      await go(page, `/components/${kebab(name)}`);
      const found = await page.evaluate(() => {
        const bad = [];
        for (const alert of document.querySelectorAll(".site-example-error")) bad.push(alert.textContent.slice(0, 160));
        document.querySelectorAll(".site-demo > .site-stage").forEach((stage, i) => {
          // something must actually show: an empty list or a zero-height box is a broken example (MediaGallery once dropped its images)
          const seen = [...stage.querySelectorAll("*")].some((el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden"; });
          if (!seen) bad.push(`nothing visible in preview ${i}`);
        });
        for (const table of document.querySelectorAll('.site-table[aria-label="Options"], .site-table[aria-label="Callbacks"], .site-table[aria-label="Methods and properties"]')) {
          for (const row of table.querySelectorAll("tbody tr")) if (!row.lastElementChild.textContent.trim()) bad.push("no description: " + row.firstElementChild.textContent);
        }
        if (!document.querySelector(`.site-nav [aria-current="page"]`)) bad.push("no sidebar entry marked current");
        return bad;
      });
      if (found.length || page.problems.length) problems.push({ name, found, console: page.problems.slice(0, 3) });
    }
    expect(problems).toEqual([]);
    expect(await page.evaluate(() => window.vuiSite.failures)).toEqual([]);
    await page.context().close();
  });

  it("changes options in the playground, shows the running code and resets", async () => {
    const page = await open("/components/button");
    const preview = page.locator('[data-demo="playground"] .site-stage button');
    await page.locator('[data-option="variant"] select').selectOption("destructive");
    expect(await preview.getAttribute("data-variant")).toBe("destructive");
    expect(await page.locator('[data-demo="playground"] .site-code-slot code').textContent()).toContain('variant: "destructive"');
    await page.locator('[data-option="disabled"]').getByRole("switch").check({ force: true });
    expect(await preview.isDisabled()).toBe(true);
    await page.locator('[data-demo="playground"]').getByRole("button", { name: "Reset" }).click();
    expect(await preview.isDisabled()).toBe(false);
    expect(await page.locator('[data-demo="playground"] .site-code-slot code').textContent()).not.toContain("destructive");
    await page.locator('[data-demo="playground"] .vui-segmented').getByText("Dark").click();
    expect(await page.locator('[data-demo="playground"] .site-stage').getAttribute("data-theme")).toBe("dark");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("filters the sidebar, opens the palette with Ctrl+K and remembers picks", async () => {
    const page = await open("/components/button");
    const filter = page.locator(".site-sidebar .site-nav__search");
    await filter.fill("minimap");
    expect(await page.locator(".site-sidebar .site-nav__tree li:not([hidden])").allTextContents()).toEqual(["Code editor"]);
    await filter.press("Enter");
    await page.waitForFunction(() => document.querySelector("main h1").textContent === "Code editor");
    expect(await page.locator('.site-sidebar [aria-current="page"]').textContent()).toBe("Code editor");
    await page.locator(".site-rail a", { hasText: "Options" }).click();
    expect(page.url()).toContain("#/components/code-editor/options");
    await filter.fill("");
    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("Control+k");
    const palette = page.locator(".vui-palette");
    await palette.waitFor();
    // the sidebar pick is now recent; the featured pages follow it
    expect(await palette.locator(".vui-palette__group").allTextContents()).toEqual(["Recent", "Featured"]);
    expect(await palette.locator('[role=group]:has(.vui-palette__group:text-is("Featured")) [role=option]').first().textContent()).toContain("Button");
    await page.keyboard.type("DataTable");
    expect(await palette.locator("[role=option]").first().textContent()).toContain("Data table");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("main h1").textContent === "Data table");
    await page.keyboard.press("Control+k");
    await palette.locator("[role=option]").first().waitFor();
    expect(await palette.locator(".vui-palette__group").first().textContent()).toBe("Recent");
    expect(await palette.locator("[role=option]").first().textContent()).toContain("Data table");
    await page.keyboard.press("Escape");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("search finds every component added in the night-foundry mission (first result, by its name)", async () => {
    const NEW = ["InputGroup", "PhoneInput", "CreditCardInput", "GradientPicker", "ImagePicker", "Item", "FilterBar", "PageHeader", "FeaturedIcon",
      "Prose", "Direction", "ResizablePanels", "Message", "Bubble", "Attachment", "Marker", "MessageScroller", "Trace", "Questionnaire", "QRCode",
      "PerspectiveGrid", "BorderTrace", "TextSwap", "Lens", "PointerHighlight", "CardStack", "ScrollRail"];
    const page = await open("/components/button");
    const palette = page.locator(".vui-palette");
    const missed = [];
    for (const name of NEW) {
      await page.locator("main").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("Control+k");
      await palette.locator("[role=option]").first().waitFor();
      await page.keyboard.type(name);
      await page.waitForTimeout(30);
      await page.keyboard.press("Enter");
      const landed = await page.waitForFunction((n) => document.querySelector(".site-page")?.dataset.component === n, name, { timeout: 1500 }).then(() => true, () => false);
      if (!landed) { missed.push(name); await page.keyboard.press("Escape"); }
    }
    expect(missed).toEqual([]);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("lists 300 component routes, and search lands on every component added in the fix mission (phase 4)", async () => {
    const page = await open("/components/button");
    const routes = await page.locator(".site-sidebar a.site-nav__link[href^='#/components/']").evaluateAll((as) => new Set(as.map((a) => a.getAttribute("href"))).size);
    expect(routes).toBe(300);
    const { readFileSync } = await import("node:fs");
    const api = readFileSync("scripts/public-api.mjs", "utf8");
    const NEW = [...api.matchAll(/"components\/everyday\/[a-z-]+\.js": \[([^\]]+)\]/g)].flatMap((m) => m[1].match(/"([A-Za-z]+)"/g).map((x) => x.slice(1, -1)));
    expect(NEW.length).toBe(100);
    const palette = page.locator(".vui-palette");
    const missed = [];
    for (const name of NEW) {
      await page.locator("main").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("Control+k");
      await palette.locator("[role=option]").first().waitFor();
      await page.keyboard.type(name);
      await page.waitForTimeout(30);
      await page.keyboard.press("Enter");
      const landed = await page.waitForFunction((n) => document.querySelector(".site-page")?.dataset.component === n, name, { timeout: 1500 }).then(() => true, () => false);
      if (!landed) { missed.push(name); await page.keyboard.press("Escape"); }
    }
    expect(missed).toEqual([]);
    expect(page.problems).toEqual([]);
    await page.context().close();
  }, 300000);

  it("says why when the site's script cannot start, instead of loading forever", async () => {
    const { createServer } = await import("node:http");
    const { readFileSync } = await import("node:fs");
    const server = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
      try { res.end(readFileSync(`docs${path === "/" ? "/index.html" : path}`)); } catch { res.statusCode = 404; res.end(); }
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(env.browser);
    // a script that dies while starting, and a script that cannot be fetched at all
    await page.route("**/assets/site.js", (route) => route.fulfill({ contentType: "text/javascript", body: "throw new Error('Unexpected token in main.js');" }));
    await page.goto(`${base}/`);
    const boot = page.locator(".site-boot");
    await expect.poll(() => boot.textContent()).toContain("Unexpected token in main.js");
    expect(await boot.getAttribute("role")).toBe("alert");
    await page.unroute("**/assets/site.js");
    await page.route("**/assets/site.js", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${base}/?again`);
    await expect.poll(() => page.locator(".site-boot").textContent()).toContain("could not be loaded");
    await page.context().close();
    server.close();
  });

  it("keeps the 390px top bar on one line when the page title is long (review at 390)", async () => {
    const page = await open("/components/context-menu", { viewport: { width: 390, height: 844 } });
    for (const route of ["/components/context-menu", "/components/rich-text-editor", "/components/environment-variable-editor"]) {
      await go(page, route);
      await page.waitForTimeout(200);
      const out = await page.locator(".site-top").evaluate((top) => { const bar = top.getBoundingClientRect(); return [...top.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && (r.bottom > bar.bottom + 1 || r.top < bar.top - 1 || r.right > bar.right + 1); }).map((e) => e.className); });
      expect({ route, out }).toEqual({ route, out: [] });
      expect(await page.locator(".site-top__current").evaluate((el) => getComputedStyle(el).textOverflow)).toBe("ellipsis");
    }
    await page.context().close();
  });

  it("keeps the landing bar on top of every section that scrolls under it (bug 1)", async () => {
    // a short window, so even the last code block can be scrolled up under the bar
    const page = await open("/", { viewport: { width: 1440, height: 560 } });
    await page.waitForTimeout(400);
    const nav = page.locator(".lf-nav");
    expect(await nav.evaluate((el) => el.parentElement?.id === "app" && !el.closest(".lf, .lf-hero, .site-page")
      && [...el.parentElement.children].indexOf(el) === 1)).toBe(true); // right after the skip link
    const probe = (what) => page.evaluate((selector) => {
      // scroll so the thing sits under the bar, then hit-test the bar's centre, top edge and bottom edge
      const bar = document.querySelector(".lf-nav").getBoundingClientRect();
      const target = document.querySelector(selector);
      window.scrollTo(0, window.scrollY + target.getBoundingClientRect().top - bar.top - 4);
      const r = document.querySelector(".lf-nav").getBoundingClientRect();
      const under = document.querySelector(selector).getBoundingClientRect();
      const covered = under.top <= r.bottom && under.bottom >= r.top;
      const hit = (x, y) => Boolean(document.elementFromPoint(x, y)?.closest(".lf-nav"));
      const cx = r.left + r.width / 2;
      return { covered, top: Math.round(r.top), hits: [hit(cx, r.top + r.height / 2), hit(cx, r.top + 1), hit(cx, r.bottom - 1)] };
    }, what);
    for (const what of [".lf-plate [data-vui='data-table'] tbody", ".lf-plate thead th", ".lf-section .vui-code, .lf-section [data-vui='code-block']", ".lf-index"]) {
      const result = await probe(what);
      expect([what, result.covered, result.top, result.hits]).toEqual([what, true, 12, [true, true, true]]);
      if (what.includes("tbody")) await page.screenshot({ path: "/tmp/shots/fix-landing-table-under-bar.png" });
    }
    // what opens from the bar paints above it
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: "/tmp/shots/fix-landing-scroll0.png" });
    const small = await open("/", { viewport: { width: 390, height: 844 } });
    await small.locator(".lf-nav__menu").click();
    const item = small.locator('[role="menu"] [role^="menuitem"]').first();
    await item.waitFor();
    const box = await item.boundingBox();
    expect(await small.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('[role="menu"]')), [box.x + box.width / 2, box.y + box.height / 2])).toBe(true);
    await small.context().close();
    // leaving the landing takes the bar away
    await go(page, "/components/button");
    expect(await page.locator(".lf-nav").count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("centres the docs article in its column and keeps the landing measure centred (bug 2)", async () => {
    for (const width of [1280, 1440, 1920]) {
      for (const theme of ["light", "dark"]) {
        const page = await open("/components/button", { viewport: { width, height: 900 }, colorScheme: theme });
        await page.waitForTimeout(300);
        const g = await page.evaluate(() => {
          const content = document.querySelector(".site-content").getBoundingClientRect();
          const article = document.querySelector(".site-page").getBoundingClientRect();
          const stage = document.querySelector(".site-page .site-demo, .site-page .site-preview")?.getBoundingClientRect();
          const rail = document.querySelector(".site-rail");
          return { left: Math.round(article.left - content.left), right: Math.round(content.right - article.right), full: Math.abs(article.width - content.width) < 1,
            stage: stage ? Math.round(stage.width) : 0, article: Math.round(article.width), rail: rail ? getComputedStyle(rail).position : "none" };
        });
        expect(Math.abs(g.left - g.right), `${width} ${theme} ${JSON.stringify(g)}`).toBeLessThanOrEqual(8);
        expect(g.article).toBeLessThanOrEqual(1216);
        expect(g.stage).toBeGreaterThanOrEqual(g.article - 2);
        if (width === 1440 && theme === "light") await page.screenshot({ path: "/tmp/shots/fix-button-1440.png" });
        if (width === 1920 && theme === "dark") await page.screenshot({ path: "/tmp/shots/fix-button-1920-dark.png" });
        await page.context().close();
      }
    }
    for (const width of [1280, 1920]) {
      const page = await open("/", { viewport: { width, height: 900 } });
      const g = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const below = document.querySelector(".lf-below").getBoundingClientRect();
        const ul = document.querySelector(".lf-groups ul");
        const items = [...ul.children].map((li) => li.getBoundingClientRect());
        const left = Math.min(...items.map((r) => r.left));
        const right = Math.max(...items.map((r) => r.right));
        return { below: [Math.round(below.left), Math.round(vw - below.right)], groups: [Math.round(left), Math.round(vw - right)] };
      });
      expect(Math.abs(g.below[0] - g.below[1]), JSON.stringify(g)).toBeLessThanOrEqual(2);
      expect(Math.abs(g.groups[0] - g.groups[1]), JSON.stringify(g)).toBeLessThanOrEqual(24);
      await page.context().close();
    }
    for (const to of ["/", "/components/button", "/components/data-table"]) {
      const page = await open(to, { viewport: { width: 390, height: 844 } });
      await page.waitForTimeout(300);
      const g = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        pad: (() => { const el = document.querySelector(".site-page:not(.site-page--landing)"); return el ? Math.round(el.getBoundingClientRect().left) : 16; })() }));
      expect(g.overflow, to).toBeLessThanOrEqual(0);
      expect(g.pad, to).toBeGreaterThanOrEqual(16);
      if (to === "/") await page.screenshot({ path: "/tmp/shots/fix-landing-390.png" });
      await page.context().close();
    }
  });

  it("draws one focus ring on a focused field, in the danger colour when invalid (bug 3)", async () => {
    const page = await open("/components/input", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const field = page.locator('.site-page .vui-input[data-invalid="true"]').first();
    await field.scrollIntoViewIfNeeded();
    await field.locator("input").focus();
    await page.keyboard.press("End"); // keyboard focus: :focus-visible is on
    const ring = await field.evaluate((el) => {
      const cs = getComputedStyle(el);
      const danger = getComputedStyle(document.documentElement).getPropertyValue("--vui-danger").trim();
      const probe = document.createElement("i"); probe.style.color = danger; document.body.append(probe);
      const dangerRgb = getComputedStyle(probe).color; probe.remove();
      return { outline: cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0, border: cs.borderTopColor, danger: dangerRgb, shadowDanger: cs.boxShadow.includes("3px"), radius: cs.borderTopLeftRadius };
    });
    expect([ring.outline, ring.border, ring.shadowDanger]).toEqual([true, ring.danger, true]);
    // nothing inside or around the field draws a second edge (the site's own focus rule used to outline the inner input)
    const extra = await field.evaluate((el) => [el, ...el.querySelectorAll("*"), el.parentElement].filter((n) => { const cs = getComputedStyle(n); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0; }).map((n) => n.tagName + "." + n.className));
    expect(extra).toEqual([]);
    const fb = await field.boundingBox();
    await page.screenshot({ path: "/tmp/shots/fix-bug3-after.png", clip: { x: fb.x - 12, y: fb.y - 30, width: fb.width + 24, height: fb.height + 60 } });
    // a valid field: the focus colour, still one ring
    const ok = page.locator('.site-page .vui-input:not([data-invalid="true"]) input').first();
    await ok.focus();
    expect(await ok.evaluate((el) => { const cs = getComputedStyle(el.closest(".vui-input")); return cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0; })).toBe(true);
    await page.context().close();
  });

  it("keeps the browser's menu off an open kit menu, but not off text fields (bug 4)", async () => {
    const page = await open("/components/context-menu");
    await page.locator(".site-demo [data-vui='card']").first().click({ button: "right" });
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
    // a real right-click on an item: the kit menu stays, no second menu
    await panel.locator('[role^="menuitem"]').first().click({ button: "right" });
    expect([await page.locator('[role="menu"]:visible').count(), await panel.isVisible()]).toEqual([1, true]);
    await page.context().close();
  });

  it("lists no Pixel raster in the theme switcher (bug 5)", async () => {
    const page = await open("/components/theme-switcher");
    expect(await page.evaluate(() => [...document.querySelectorAll(".site-page option")].filter((o) => /pixel/i.test(o.textContent) || o.value === "pixel").length)).toBe(0);
    await page.context().close();
  });

  it("keeps the page after a reload and handles unknown routes", async () => {
    const page = await open("/components/date-picker/keyboard");
    expect(await page.locator("main h1").textContent()).toBe("Date picker");
    await page.reload();
    await page.waitForSelector("main h1");
    expect(await page.locator("main h1").textContent()).toBe("Date picker");
    await go(page, "/components/no-such-thing", "No page here");
    expect(await page.locator("main h1").textContent()).toBe("No page here");
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("landing: leaves the catalog shell, specimens and plate work, the shell comes back elsewhere", async () => {
    const page = await open("/");
    // full-bleed: no top bar, no sidebar; the landing is drawn in the site's theme (see the next test)
    expect(await page.locator(".site-top").isVisible()).toBe(false);
    expect(await page.locator(".site-sidebar").isVisible()).toBe(false);
    expect(await page.locator(".lf-hero canvas").count()).toBe(1);
    expect(await page.locator(".lf-title .vui-phl").textContent()).toBe("functions");
    expect(await page.locator(".lf-announce").textContent()).toMatch(/^0 runtime dependencies · \d+ components$/);
    // nothing on the page leans on blur, and none of the banned words is used
    expect(await page.evaluate(() => [...document.querySelectorAll(".lf *")].filter((el) => getComputedStyle(el).backdropFilter !== "none").length)).toBe(0);
    expect(await page.locator(".lf").textContent()).not.toMatch(/seamless|elevate|unleash|next-gen|supercharge|robust|cutting-edge|empower/i);
    // three live specimens joined by the trace: the switch drives the badge, the button raises a toast
    const specimens = page.locator(".lf-specimen");
    expect(await specimens.evaluateAll((list) => list.map((el) => el.dataset.name))).toEqual(["Badge", "Switch", "Button"]);
    expect(await page.locator(".lf-trace__base").getAttribute("d")).toMatch(/^M /);
    await page.locator('.lf-specimen[data-name="Switch"]').getByText("Publish").click();
    expect(await page.locator('.lf-specimen[data-name="Badge"]').textContent()).toContain("Live");
    await page.locator('.lf-specimen[data-name="Button"]').getByRole("button", { name: "Deploy" }).click();
    await page.locator(".vui-toast").first().waitFor();
    // the team plate still works
    const rows = () => page.locator('.site-window [aria-label="Team members (scrollable)"] tbody tr').count();
    expect(await rows()).toBe(7);
    await page.locator(".site-window .vui-select button, .site-window [role=combobox]").first().click();
    await page.getByRole("option", { name: "Admin" }).click();
    expect(await rows()).toBe(2);
    // search opens the palette; the nav routes, and the catalog shell comes back unchanged
    await page.locator(".lf-nav").getByRole("button", { name: "Search the documentation" }).click();
    await page.locator(".vui-palette").waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".lf-nav").getByRole("link", { name: "Icons" }).click();
    await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Icons");
    expect(await page.locator(".site-top").isVisible()).toBe(true);
    expect(await page.locator(".site-sidebar").isVisible()).toBe(true);
    expect(await page.evaluate(() => [document.documentElement.hasAttribute("data-landing"), document.body.hasAttribute("data-theme")])).toEqual([false, false]);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("landing: uses the theme picked in the docs, and redraws its floor when the theme changes while it is open", async () => {
    const page = await open("/components/button");
    const tokens = () => page.evaluate(() => {
      const read = (el) => ["--vui-text", "--vui-surface", "--vui-primary", "color-scheme"].map((name) => getComputedStyle(el).getPropertyValue(name).trim());
      return { site: read(document.documentElement), landing: read(document.querySelector(".lf")), nav: read(document.querySelector(".lf-nav")), body: read(document.body) };
    });
    for (const theme of ["light", "dark"]) {
      await go(page, "/components/button");
      await page.locator(`.site-top .vui-themes__option[data-value="${theme}"]`).click();
      await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme);
      await go(page, "/");
      await page.locator(".lf").waitFor();
      const t = await tokens();
      expect(t.landing, theme).toEqual(t.site);
      expect(t.nav, theme).toEqual(t.site);
      expect(t.body, theme).toEqual(t.site);
    }
    // the landing's own theme button switches the landing (and so the docs), floor included
    const floorNow = await page.locator(".lf-grid canvas").evaluate((c) => c.toDataURL());
    await page.locator('.lf-nav .lf-nav__theme [data-value="light"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.theme !== "dark");
    await page.waitForTimeout(300);
    const switched = await tokens();
    expect(switched.landing).toEqual(switched.site);
    expect(await page.locator(".lf-grid canvas").evaluate((c) => c.toDataURL())).not.toBe(floorNow);
    // without a choice the site follows the OS: it switches while the landing is open, and the floor is drawn again in the new ink
    await page.evaluate(() => localStorage.removeItem("vui-theme"));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await page.waitForSelector(".lf");
    await page.waitForTimeout(400);
    const floor = () => page.locator(".lf-grid canvas").evaluate((c) => c.toDataURL());
    const before = await floor();
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await page.waitForTimeout(300);
    const t = await tokens();
    expect(t.landing).toEqual(t.site);
    expect(await floor()).not.toBe(before);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("landing: reduced motion shows the final state, with no loop", async () => {
    const page = await open("/", { reducedMotion: "reduce" });
    await page.waitForTimeout(300);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.target?.closest?.(".lf")).length);
    expect(running).toBe(0);
    expect(await page.locator(".lf-trace__run").isVisible()).toBe(false);
    expect(await page.locator(".lf-title .vui-phl").getAttribute("data-drawn")).toBe("");
    await page.context().close();
  });

  it("landing: motion plays once, the trace dash is the only loop and pauses with the tab", async () => {
    const page = await open("/", { reducedMotion: "no-preference" });
    await page.waitForTimeout(2200);
    const loops = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).map((a) => a.effect.target.getAttribute("class")));
    expect(loops).toEqual(["lf-trace__run"]);
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    expect(await page.evaluate(() => document.getAnimations().find((a) => a.effect?.getTiming().iterations === Infinity).playState)).toBe("paused");
    await page.context().close();
  });

  it("landing: no sideways scrolling at 390, 768 and 1280", async () => {
    for (const width of [390, 768, 1280]) {
      const page = await open("/", { viewport: { width, height: 900 } });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBeLessThanOrEqual(width);
      await page.context().close();
    }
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

  it("plays every theme transition in the guide", async () => {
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
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("works on a phone: drawer with focus in and back, no sideways scrolling", async () => {
    const page = await open("/components/data-table", { viewport: { width: 390, height: 844 } });
    for (const to of ["/", "/components/data-table", "/components/scheduler", "/components/code-editor", "/components/rich-text-editor", "/icons", "/components/terminal",
      "/components/video-player", "/components/log-viewer", "/components/image-cropper", "/components/sidebar", "/guides/install", "/utilities"]) {
      await go(page, to);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), to).toBeLessThanOrEqual(390);
    }
    await go(page, "/components/data-table");
    expect(await page.locator(".site-top__current").textContent()).toBe("Data table");
    const menu = page.getByRole("button", { name: "Open navigation" });
    await menu.click();
    const drawer = page.locator("dialog[open]");
    await drawer.waitFor();
    expect(await page.evaluate(() => document.activeElement?.classList.contains("site-nav__search"))).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Open navigation");
    await menu.click();
    await drawer.getByRole("link", { name: "Card", exact: true }).click();
    await page.waitForFunction(() => document.querySelector("main h1").textContent === "Card");
    expect(await page.locator("dialog[open]").count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("works from a static server under the GitHub Pages subpath", async () => {
    const server = await pagesServer();
    try {
      const page = await newPage(env.browser);
      await page.goto(server.url);
      await page.waitForSelector("main h1");
      await page.locator(".lf-nav").getByRole("link", { name: "Components", exact: true }).click(); // the landing has no sidebar; its nav routes
      await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Button");
      for (const name of ["Button", "DataTable", "Modal", "Select", "RichTextEditor"]) {
        await page.locator(".site-sidebar .site-nav__search").fill(name);
        await page.locator(".site-sidebar .site-nav__search").press("Enter");
        await page.waitForFunction((t) => document.querySelector("main h1")?.textContent === t, humanize(name));
      }
      expect(page.url()).toBe(`${server.url}#/components/rich-text-editor`);
      await page.reload();
      await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Rich text editor");
      await page.locator('.site-top .vui-themes__option[data-value="dark"]').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.reload();
      await page.waitForSelector("main h1");
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
      expect(page.problems).toEqual([]);
      await page.context().close();
    } finally {
      await server.close();
    }
  });

  it("offers light and dark only, marks the one in use, and keeps a choice when the system changes", async () => {
    const page = await open("/components/button", { colorScheme: "dark" });
    const state = (bar) => page.locator(`${bar} .vui-themes__option`).evaluateAll((els) => els.map((el) => [el.dataset.value, el.getAttribute("aria-pressed")]));
    expect(await state(".site-top")).toEqual([["light", "false"], ["dark", "true"]]);
    expect(await page.locator(".site-top .vui-themes select:visible").count()).toBe(0);
    await page.locator('.site-top .vui-themes__option[data-value="light"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await go(page, "/");
    await page.waitForSelector(".lf-nav");
    expect(await state(".lf-nav")).toEqual([["light", "true"], ["dark", "false"]]);
    // choices of earlier versions of the site ("system", a named theme) become light or dark
    for (const old of ["system", "nord", "mine-forest"]) {
      await page.evaluate((v) => localStorage.setItem("vui-theme", v), old);
      await page.reload();
      await page.waitForSelector(".lf-nav");
      expect([old, await state(".lf-nav")]).toEqual([old, [["light", "false"], ["dark", "true"]]]);
    }
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("has no accessibility violations on a sample of pages, light and dark", { timeout: 300000 }, async () => {
    const page = await open("/components/button");
    await page.addScriptTag({ path: AXE });
    const found = {};
    for (const theme of ["light", "dark"]) {
      await go(page, "/components/button");
      await page.locator(`.site-top .vui-themes__option[data-value="${theme}"]`).click();
      await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme);
      for (const to of ["/", "/guides/install", "/components/button", "/components/input", "/components/data-table", "/components/code-editor", "/components/rich-text-editor",
        "/components/modal", "/components/select", "/utilities", "/icons", "/guides/transitions", "/components/sidebar", "/components/terminal", "/components/video-player"]) {
        await go(page, to);
        await page.waitForTimeout(150);
        // Disabled and loading examples are inactive on purpose; WCAG 1.4.3 does not ask contrast of them.
        const result = await page.evaluate(async () => (await window.axe.run({ exclude: [[".site-variant[data-inactive]"]] }, { resultTypes: ["violations"] })).violations.map((v) => `${v.id} x${v.nodes.length}: ${v.nodes[0].html.slice(0, 120)}`));
        if (result.length) found[`${theme} ${to}`] = result;
      }
    }
    expect(found).toEqual({});
    await page.context().close();
  });
});
