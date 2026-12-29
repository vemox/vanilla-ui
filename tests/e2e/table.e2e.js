import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, gotoComponent, newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (route, options = {}) => {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, route);
  await page.waitForSelector(".dk-example__stage[data-demo=example]");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector(".dk-example__stage[data-demo=example]");
  return page;
};
const example = exampleOf;
const column = (table, key) => table.locator(`tbody tr[data-row-id] td[data-key="${key}"]`).allTextContents();
const center = async (locator) => { const b = await locator.boundingBox(); return { ...b, x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const dragBetween = async (page, from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 8, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
};

describe("row ordering", () => {
  it("drags a row with the pointer, shows a preview and an insertion line, and reports the new order", async () => {
    const page = await open("DataTable", { reducedMotion: "no-preference" });
    const table = example(page, "Drag rows and columns");
    await table.scrollIntoViewIfNeeded();
    const handles = table.locator("[data-part=handle]");
    const from = await center(handles.nth(0));
    const third = await center(table.locator("tbody tr[data-row-id]").nth(2));
    await dragBetween(page, from, { x: from.x, y: third.y + third.height * 0.3 });
    expect(await page.locator(".vui-datatable__preview").count()).toBe(1);
    expect(await table.locator(".vui-datatable__drop").count()).toBe(1);
    await page.screenshot({ path: "/tmp/shots/table-drag.png" });
    await page.mouse.up();
    expect((await column(table, "task")).slice(0, 3)).toEqual(["Tag the build", "Run browser tests", "Write changelog"]);
    expect(await table.locator(".ex-output").textContent()).toBe("Order: 2, 3, 1, 4, 5");
    expect(await page.locator(".vui-datatable__preview, .vui-datatable__drop").count()).toBe(0);
    // the drag must not have selected the row it passed over
    expect(await table.locator("tbody input[data-part=select-row]:checked").count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("Escape cancels a pointer drag, and the keyboard can move and cancel", async () => {
    const page = await open("DataTable");
    const table = example(page, "Drag rows and columns");
    const handle = table.locator("[data-part=handle]").nth(0);
    await handle.scrollIntoViewIfNeeded();
    const from = await center(handle);
    await dragBetween(page, from, { x: from.x, y: from.y + 140 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect((await column(table, "task"))[0]).toBe("Write changelog");

    await handle.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect((await column(table, "task"))[2]).toBe("Write changelog");
    expect(await page.evaluate(() => document.activeElement.closest("tr").dataset.rowId)).toBe("1");
    await page.keyboard.press("Escape");
    expect((await column(table, "task"))[0]).toBe("Write changelog");
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    expect((await column(table, "task"))[1]).toBe("Write changelog");
    expect(await table.locator("[role=status]").last().textContent()).toContain("dropped at position 2");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("drags by touch, and blocks reordering while sorted", async () => {
    const page = await open("DataTable", { hasTouch: true, viewport: { width: 900, height: 900 } });
    const table = example(page, "Drag rows and columns");
    const handle = table.locator("[data-part=handle]").nth(0);
    await handle.scrollIntoViewIfNeeded();
    const from = await center(handle);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: from.x, y }] });
    await touch("touchStart", from.y);
    for (let i = 1; i <= 8; i += 1) await touch("touchMove", from.y + i * 14);
    await touch("touchEnd");
    await page.waitForFunction(() => !document.querySelector(".vui-datatable__preview"));
    await expect.poll(() => table.locator(".ex-output").textContent()).toMatch(/^Order: 2/);
    expect((await column(table, "task"))[0]).not.toBe("Write changelog");
    await table.locator('button[data-sort="task"]').click();
    expect(await table.locator("[data-part=handle]").first().getAttribute("aria-disabled")).toBe("true");
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("columns", () => {
  it("resizes with the pointer and keys, reorders by dragging a header, and remembers it after a reload", async () => {
    const page = await open("DataTable");
    const table = example(page, "Drag rows and columns");
    await table.scrollIntoViewIfNeeded();
    const owner = table.locator('th[data-col="owner"]');
    const before = (await owner.boundingBox()).width;
    const handle = await center(table.locator('[data-resize="owner"]'));
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(handle.x + 80, handle.y, { steps: 6 });
    await page.mouse.up();
    const after = (await owner.boundingBox()).width;
    expect(after - before).toBeGreaterThan(60);
    await table.locator('[data-resize="owner"]').focus();
    await page.keyboard.press("ArrowLeft");
    expect((await owner.boundingBox()).width).toBeCloseTo(after - 16, 0);

    const state = await center(table.locator('th[data-col="state"]'));
    const target = await center(owner);
    await page.mouse.move(state.x, state.y);
    await page.mouse.down();
    await page.mouse.move(target.x - target.width / 3, target.y, { steps: 10 });
    await page.mouse.up();
    const keys = () => table.locator("th[data-col]").evaluateAll((list) => list.map((th) => th.dataset.col));
    expect(await keys()).toEqual(["task", "state", "owner", "hours"]);
    await page.reload();
    await page.waitForSelector(".dk-example__stage[data-demo=example]");
    expect(await keys()).toEqual(["task", "state", "owner", "hours"]);
    await table.getByRole("button", { name: "Columns" }).click();
    await page.getByRole("button", { name: "Reset to default" }).click();
    expect(await keys()).toEqual(["task", "owner", "state", "hours"]);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("keeps a pinned column in place while the table scrolls sideways", async () => {
    const page = await open("DataTable", { viewport: { width: 420, height: 900 } });
    const table = example(page, "Drag rows and columns");
    await table.scrollIntoViewIfNeeded();
    const cell = table.locator('tbody td[data-key="task"]').first();
    const x = (await cell.boundingBox()).x;
    const scrolled = await table.locator(".vui-datatable__scroll").evaluate((el) => { el.scrollLeft = 200; return el.scrollLeft; });
    expect(scrolled).toBeGreaterThan(60);
    const next = (await cell.boundingBox()).x;
    expect(next).toBeGreaterThanOrEqual((await table.locator(".vui-datatable__scroll").boundingBox()).x);
    expect(x - next).toBeLessThan(scrolled);
    await page.screenshot({ path: "/tmp/shots/table-pinned-narrow.png" });
    await page.close();
  });
});

describe("context menus and editing", () => {
  it("opens on right click and Shift+F10, stays inside the viewport and returns focus", async () => {
    const page = await open("DataTable");
    const table = example(page, "Drag rows and columns");
    const cell = table.locator('tbody td[data-key="owner"]').nth(1);
    await cell.scrollIntoViewIfNeeded();
    await cell.click({ button: "right" });
    const menu = page.getByRole("menu", { name: "Table actions" });
    await menu.waitFor();
    const box = await menu.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
    expect(box.y + box.height).toBeLessThanOrEqual(900);
    expect(await menu.getByRole("menuitem").allTextContents()).toEqual(["Copy cell", "Copy row", "Edit cell", "Move up", "Move down", "Move to top", "Move to bottom"]);
    await page.screenshot({ path: "/tmp/shots/table-menu.png" });
    await menu.getByRole("menuitem", { name: "Move to top" }).click();
    expect((await column(table, "task"))[0]).toBe("Tag the build");

    await table.locator('tbody td[data-key="task"]').first().focus();
    await page.keyboard.press("Shift+F10");
    await menu.waitFor();
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement.dataset.key)).toBe("task");

    await table.locator('th[data-col="owner"]').click({ button: "right" });
    await menu.getByRole("menuitem", { name: "Hide column" }).click();
    expect(await table.locator('th[data-col="owner"]').count()).toBe(0);
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("navigates cells with the arrow keys and edits in place", async () => {
    const page = await open("DataTable");
    const table = example(page, "Drag rows and columns");
    await table.locator('tbody td[data-key="owner"]').first().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => [document.activeElement.dataset.key, document.activeElement.closest("tr").dataset.rowId])).toEqual(["hours", "2"]);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Control+a");
    await page.keyboard.type("42");
    await page.keyboard.press("Enter");
    expect(await table.locator('tr[data-row-id="2"] td[data-key="hours"]').textContent()).toBe("42");
    expect(await page.evaluate(() => document.activeElement.dataset.key)).toBe("hours");
    await page.keyboard.press("Enter");
    await page.keyboard.type("9");
    await page.keyboard.press("Escape");
    expect(await table.locator('tr[data-row-id="2"] td[data-key="hours"]').textContent()).toBe("42");
    expect(await table.locator('tbody td[tabindex="0"], thead th[tabindex="0"]').count()).toBe(1);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("analysis", () => {
  it("sorts by two columns, filters with operators, expands a row and clears everything", async () => {
    const page = await open("DataTable");
    const table = example(page, "Multi-sort, operators and export");
    await table.locator('button[data-sort="region"]').click();
    await table.locator('button[data-sort="amount"]').click({ modifiers: ["Shift"] });
    expect(await table.locator(".vui-datatable__priority").allTextContents()).toEqual(["1", "2"]);
    const amounts = (await column(table, "amount")).map(Number);
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
    expect(new Set(await column(table, "region"))).toEqual(new Set(["North"]));

    await table.getByLabel("Amount condition").selectOption("between");
    await table.getByLabel("Amount", { exact: true }).fill("100");
    await table.getByLabel("Amount upper bound").fill("200");
    await page.waitForFunction(() => /Showing 1–\d+ of \d$|of \d\d?$/.test(document.querySelector(".dk-example__stage[data-demo=example] .vui-datatable__range").textContent) && !document.querySelector('.dk-example__stage[data-demo=example] [data-part="filters"]').textContent.includes("zzz"));
    await page.waitForTimeout(350);
    expect((await column(table, "amount")).map(Number).every((n) => n >= 100 && n <= 200)).toBe(true);
    await table.getByRole("button", { name: "Details for Order", exact: false }).first().click();
    expect(await table.locator("tr[data-detail]").count()).toBe(1);
    await table.getByRole("button", { name: "Clear filters" }).click();
    expect(await table.locator(".vui-datatable__range").textContent()).toContain("of 60");
    await page.screenshot({ path: "/tmp/shots/table-analysis.png", fullPage: true });
    const download = page.waitForEvent("download");
    await table.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Download matching rows (CSV)" }).click();
    expect((await download).suggestedFilename()).toBe("orders.csv");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("collapses groups and tree rows", async () => {
    const page = await open("DataTable");
    const grouped = example(page, "Grouped rows");
    await grouped.getByRole("button", { name: /City: London/ }).click();
    expect(await grouped.locator("tbody tr[data-row-id]").count()).toBe(3);
    await gotoComponent(page, env, "TreeTable");
    const tree = example(page, "Tree table");
    expect(await tree.locator("tbody tr[data-row-id]").count()).toBe(4);
    await tree.getByRole("button", { name: "Expand core" }).click();
    expect(await tree.locator("tbody tr[data-row-id]").count()).toBe(5);
    expect(await tree.locator("table").getAttribute("role")).toBe("table");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("keeps only the visible rows of 100,000 in the DOM and stays usable", async () => {
    const page = await open("DataTable");
    const big = example(page, "100,000 rows, virtualised");
    await big.scrollIntoViewIfNeeded();
    expect(await big.locator("tbody tr[data-row-id]").count()).toBeLessThan(40);
    await big.locator(".vui-datatable__scroll").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForFunction(() => [...document.querySelectorAll("td[data-key=id]")].some((td) => td.textContent === "100000"));
    const took = await page.evaluate(() => {
      const table = [...document.querySelectorAll('[data-vui="data-table"]')].at(-1);
      const t0 = performance.now();
      table.setState({ sort: { key: "value", direction: "desc" } });
      return performance.now() - t0;
    });
    expect(took).toBeLessThan(2000);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});
