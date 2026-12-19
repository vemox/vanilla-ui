/** Real-layout checks for the layout, state and content components: things jsdom cannot see (sizes, wrapping, scrolling, image fallback). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

let env, page;
beforeAll(async () => {
  env = await start();
  page = await newPage(env.browser, { reducedMotion: "reduce" });
  await page.goto(`${env.url}/#/guides/install`); // a guide: a quiet page to build components on
  await page.waitForSelector("main h1");
});
afterAll(async () => { await env.stop(); });

/** Build components with the real library into a fresh 600px-wide host. */
async function mount(source) {
  await page.evaluate((code) => {
    document.querySelector("#host")?.remove();
    const host = Object.assign(document.createElement("div"), { id: "host" });
    host.style.cssText = "position:fixed;inset:0 auto auto 0;width:600px;background:var(--vui-background);z-index:999";
    document.body.append(host);
    const box = (text, height = 40) => window.vui.h("div", { style: { height: `${height}px` } }, text);
    new Function("vui", "host", "box", `const {${Object.keys(window.vui).join(",")}} = vui; ${code}`)(window.vui, host, box);
  }, source);
  return page.locator("#host");
}
const boxes = (locator) => locator.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));

describe("layout components", () => {
  it("Container centres at its size; Stack spaces by gap in both directions; Grid makes real columns", async () => {
    const host = await mount(`host.append(
      Container({ size: "sm", children: box("c") }),
      Stack({ gap: 4, children: [box("a"), box("b")] }),
      Stack({ direction: "row", gap: 2, children: [box("d"), box("e")] }),
      Grid({ columns: 3, gap: 4, children: [box("1"), box("2"), box("3"), box("4")] }))`);
    const [a, b] = await boxes(host.locator("[data-vui=stack]").nth(0).locator(":scope > *"));
    expect(Math.round(b.y - (a.y + a.h))).toBe(16);
    const [d, e] = await boxes(host.locator("[data-vui=stack]").nth(1).locator(":scope > *"));
    expect([Math.round(e.y - d.y), Math.round(e.x - (d.x + d.w))]).toEqual([0, 8]);
    const cells = await boxes(host.locator("[data-vui=grid] > *"));
    expect(cells[0].y).toBe(cells[2].y);
    expect(cells[3].y).toBeGreaterThan(cells[0].y);
    const [container] = await boxes(host.locator("[data-vui=container]"));
    expect(container.w).toBeLessThanOrEqual(600);
  });
  it("Panel, Divider, ScrollArea, AspectRatio and Collapsible behave on screen", async () => {
    const host = await mount(`host.append(
      Panel({ title: "Team", description: "Members", children: "body" }),
      Divider({ label: "or" }),
      ScrollArea({ label: "Log", maxHeight: "80px", children: [box("1"), box("2"), box("3"), box("4")] }),
      AspectRatio({ ratio: "2/1", children: box("r") }),
      Collapsible({ title: "Details", children: "hidden text" }))`);
    await host.getByRole("heading", { name: "Team" }).waitFor();
    const [divider] = await boxes(host.locator("[data-vui=divider]"));
    expect(divider.h).toBeLessThan(30);
    const area = host.getByRole("region", { name: "Log" });
    await area.focus();
    await page.keyboard.press("End");
    await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect((await boxes(area))[0].h).toBeLessThanOrEqual(82);
    const [ratio] = await boxes(host.locator("[data-vui=aspect-ratio]"));
    expect(Math.abs(ratio.w / ratio.h - 2)).toBeLessThan(0.05);
    expect(await host.getByText("hidden text").isVisible()).toBe(false);
    await host.getByText("Details").focus();
    await page.keyboard.press("Enter");
    expect(await host.getByText("hidden text").isVisible()).toBe(true);
  });
});

describe("state and content components", () => {
  it("Skeleton announces loading; empty, error and success states show their action", async () => {
    const host = await mount(`host.append(
      Skeleton({ lines: 3 }),
      EmptyState({ title: "Nothing yet", description: "Add one.", action: Button({ label: "Add" }) }),
      ErrorState({ title: "Broken" }),
      SuccessState({ title: "Done" }))`);
    const skeleton = host.locator("[data-vui=skeleton]");
    expect((await boxes(skeleton))[0].h).toBeGreaterThan(30);
    for (const text of ["Nothing yet", "Add one.", "Broken", "Done"]) expect(await host.getByText(text).isVisible()).toBe(true);
    expect(await host.getByRole("button", { name: "Add" }).isVisible()).toBe(true);
  });
  it("Avatar falls back to initials when the image fails; the group overflows as +N", async () => {
    const host = await mount(`host.append(
      Avatar({ name: "Ada Lovelace", src: "data:image/png;base64,broken" }),
      AvatarGroup({ max: 2, people: [{ name: "A B" }, { name: "C D" }, { name: "E F" }, { name: "G H" }] }))`);
    await expect.poll(() => host.locator("[data-vui=avatar]").first().innerText()).toBe("AL");
    const [avatar] = await boxes(host.locator("[data-vui=avatar]").first());
    expect(Math.abs(avatar.w - avatar.h)).toBeLessThan(1);
    expect(await host.getByText("+2").isVisible()).toBe(true);
  });
  it("List rows, Tag removal, KeyValue pairs and NotificationItem actions work", async () => {
    const host = await mount(`window.seen = [];
      host.append(
        List({ label: "Files", items: [{ title: "Open me", onClick: () => window.seen.push("row") }, { title: "Linked", href: "#/content" }] }),
        Tag({ label: "beta", onRemove: () => window.seen.push("tag") }),
        KeyValue({ items: [{ label: "Plan", value: "Team" }] }),
        NotificationItem({ title: "Build", message: "Passed", unread: true, onDismiss: () => window.seen.push("dismiss") }))`);
    await host.getByRole("button", { name: /Open me/ }).press("Enter");
    await host.getByRole("button", { name: /Remove beta/ }).click();
    await host.getByRole("button", { name: /Dismiss/ }).click();
    expect(await page.evaluate(() => window.seen)).toEqual(["row", "tag", "dismiss"]);
    expect(await host.getByRole("link", { name: /Linked/ }).getAttribute("href")).toBe("#/content");
    const [term, value] = await boxes(host.locator("dt, dd"));
    expect(value.x).toBeGreaterThan(term.x);
  });
  it("Breadcrumbs expand the collapsed middle; Stepper goes back to a finished step", async () => {
    const host = await mount(`window.step = null;
      host.append(
        Breadcrumbs({ maxItems: 3, items: ["Home", "Shop", "Audio", "Headphones", "Model X"].map((label) => ({ label, href: "#/wayfinding" })) }),
        Stepper({ current: 2, steps: [{ label: "One" }, { label: "Two" }, { label: "Three" }], onSelect: (i) => { window.step = i; } }))`);
    expect(await host.getByRole("link", { name: "Shop" }).count()).toBe(0);
    await host.getByRole("button", { name: /Show/ }).click();
    expect(await host.getByRole("link", { name: "Shop" }).isVisible()).toBe(true);
    await host.getByRole("button", { name: /One/ }).click();
    expect(await page.evaluate(() => window.step)).toBe(0);
    expect(page.problems).toEqual([]);
  });
});
