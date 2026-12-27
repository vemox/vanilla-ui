import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, gotoComponent, newPage, openComponent, setTheme, start, watch } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const visibleRows = (ex) => ex.locator("tbody tr[data-row-id]:not([aria-hidden=true])");
const names = (ex) => visibleRows(ex).evaluateAll((rs) => rs.map((r) => r.cells[1]?.textContent ?? ""));
const settled = (page) => page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 4000 });

describe("DataTable in a real browser (client mode)", () => {
  const ex = (page) => example(page, "Client-side table with selection");
  it("renders ten rows with a range summary; clicking a header sorts, the button KEEPS focus, and Enter/Space sort from the keyboard", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    expect(await visibleRows(t).count()).toBe(10);
    expect(await t.getByText("Showing 1–10 of 87").count()).toBe(1);
    const age = t.getByRole("button", { name: /^Age/ });
    await age.click();
    await settled(page);
    expect(await t.locator("th[data-col=age]").getAttribute("aria-sort")).toBe("ascending");
    expect(await page.evaluate(() => document.activeElement.dataset.sort)).toBe("age");
    await page.keyboard.press("Enter");
    await settled(page);
    expect(await t.locator("th[data-col=age]").getAttribute("aria-sort")).toBe("descending");
    await page.keyboard.press("Space");
    expect(await t.locator("th[data-col=age]").getAttribute("aria-sort")).toBe("none");
    expect(page.problems).toEqual([]);
  });

  it("search filters instantly (debounced), accents/case ignored, resets to page 1, and 'Clear search' restores everything", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    await t.getByRole("button", { name: "Next page" }).click();
    await t.getByRole("searchbox").fill("PERSON 87"); // (a query like "07" would also match joined dates such as 2021-01-07)
    await page.waitForFunction(() => document.querySelectorAll(".dk-example__stage[data-demo=example]")[0].querySelectorAll("tbody tr[data-row-id]:not([aria-hidden=true])").length === 1);
    expect(await names(t)).toEqual(["Person 87"]);
    await t.getByRole("searchbox").fill("zzz");
    await t.getByText("No results match your search.").waitFor();
    await t.getByRole("button", { name: "Clear search" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".dk-example__stage[data-demo=example]")[0].querySelectorAll("tbody tr[data-row-id]:not([aria-hidden=true])").length === 10);
    expect(await t.getByRole("searchbox").inputValue()).toBe("");
  });

  it("selection persists across pages, the header checkbox is indeterminate for partial selections, and 'Select all 87 matching rows' works", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    await t.getByLabel("Select Person 03").check();
    expect(await t.getByLabel("Select all rows on this page").evaluate((el) => el.indeterminate)).toBe(true);
    await t.getByLabel("Select all rows on this page").check();
    expect(await t.getByText("10 selected").count()).toBe(1);
    await t.getByRole("button", { name: "Next page" }).click();
    await settled(page);
    expect(await t.getByText("10 selected").count()).toBe(1); // selection survived the page change
    await t.getByRole("button", { name: "Previous page" }).click();
    await settled(page);
    expect(await t.getByLabel("Select Person 03").isChecked()).toBe(true);
    await t.getByRole("button", { name: "Select all 87 matching rows" }).click();
    expect(await t.getByText("All 87 matching rows are selected.").count()).toBe(1);
    await t.getByRole("button", { name: "Clear selection" }).click();
    expect(await t.getByLabel("Select Person 03").isChecked()).toBe(false);
    await page.screenshot({ path: "/tmp/shots/datatable.png" });
  });

  it("header labels line up with their column's cell text, and 'Rows per page' stays on one line (regressions: 12px indent, 3-line label)", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    await settled(page); // rows scale in on first render: measuring mid-animation shows the cells inset by ~17px
    const left = (locator) => locator.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().left; });
    const [nameHeader, nameCell] = [await left(t.locator("th[data-col=name] button span").first()), await left(t.locator("tbody tr").first().locator("td").nth(1))];
    expect(Math.abs(nameHeader - nameCell)).toBeLessThan(2);
    const [ageHeader, ageCell] = await Promise.all([t.locator("th[data-col=age] button span").first().evaluate((el) => el.getBoundingClientRect().right), t.locator("tbody tr").first().locator("td").nth(3).evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; })]);
    expect(Math.abs((ageHeader + 6 + 12) - (ageCell + 12))).toBeLessThan(30); // right-aligned: the sort arrow sits after the label inside the same padding
    expect(await t.getByText("Rows per page").evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(26);
  });

  it("the pager keeps a constant width while paging, and the page-size select changes the row count", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    const widths = new Set();
    for (let i = 0; i < 6; i++) {
      widths.add(Math.round(await t.locator("nav").evaluate((el) => el.getBoundingClientRect().width)));
      await t.getByRole("button", { name: "Next page" }).click();
      await settled(page);
    }
    expect([...widths].length).toBeLessThanOrEqual(2); // 87 rows = 9 pages: edge layouts may differ by one digit but never by a slot
    await t.getByLabel("Rows per page").selectOption("25");
    await settled(page);
    expect(await visibleRows(t).count()).toBe(25);
  });

  it("rapid sorting, paging and searching never throws (animateChildren removal-race stress) and never leaves stray rows behind", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    for (let i = 0; i < 12; i++) { // a sort resets to page 1, where "Previous page" is disabled: only click what is enabled
      await t.getByRole("button", { name: /^Name/ }).click();
      await t.getByRole("button", { name: "Next page" }).click();
      await t.getByRole("button", { name: "Next page" }).click();
      await t.getByRole("button", { name: "Previous page" }).click();
      await t.getByRole("button", { name: /^City/ }).click();
    }
    await page.waitForTimeout(700);
    expect(await visibleRows(t).count()).toBe(10);
    expect(await t.locator("tbody tr").count()).toBe(10); // no ghost rows left in the DOM after the animations
    expect(page.problems).toEqual([]);
  });

  it("the Columns menu hides a column with the keyboard and focus stays on the checkbox you toggled", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    await t.getByRole("button", { name: "Columns" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose columns" });
    const joined = dialog.getByLabel("Joined");
    await joined.focus();
    await page.keyboard.press("Space");
    expect(await t.locator("th[data-col=joined]").count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement.name)).toBe("joined");
    await page.keyboard.press("Space");
    expect(await t.locator("th[data-col=joined]").count()).toBe(1);
  });

  it("the scroll region is keyboard focusable and named; a 375px phone gets horizontal scrolling INSIDE the table, not on the page", async () => {
    const page = await open("DataTable", { viewport: { width: 375, height: 800 } });
    const t = ex(page);
    const region = t.getByRole("region", { name: /People \(scrollable\)/ });
    expect(await region.getAttribute("tabindex")).toBe("0");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await region.scrollIntoViewIfNeeded();
    await page.screenshot({ path: "/tmp/shots/datatable-mobile.png" });
  });

  it("table text, headers and selected rows are readable in every theme (contrast >= 4.5)", async () => {
    const page = await open("DataTable");
    const t = ex(page);
    await t.getByLabel("Select Person 02").check();
    for (const theme of ["light", "dark", "ocean", "sunset"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      const pairs = await t.evaluate((el) => {
        const bgOf = (node) => { let n = node; while (n && getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)") n = n.parentElement; return getComputedStyle(n).backgroundColor; };
        const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
        const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
        return [el.querySelector("thead th"), el.querySelector("tbody tr:not([aria-selected=true]) td:nth-child(2)"), el.querySelector("tbody tr[aria-selected=true] td:nth-child(2)")].map((node) => [rgb(getComputedStyle(node).color), rgb(bgOf(node))]);
      });
      for (const [fg, bg] of pairs) expect(contrast(fg, bg), theme).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("DataTable in a real browser (server mode and states)", () => {
  it("server mode shows loading first, then data; sort/search/page requests go to the 'server' and the table shows what it returns", async () => {
    const page = await newPage(env.browser);
    // the first load starts with the page, so the watching has to start before it
    await page.addInitScript(() => new MutationObserver(() => {
      const table = document.querySelectorAll(".dk-example__stage[data-demo=example]")[1];
      if (table?.querySelector("[aria-busy=true]") && table.textContent.includes("Loading…")) window.sawLoading = true;
    }).observe(document, { subtree: true, childList: true, attributes: true }));
    await gotoComponent(page, env, "DataTable");
    const t = example(page, "Server-side table (simulated)");
    await page.waitForFunction(() => window.sawLoading);
    await visibleRows(t).first().waitFor({ timeout: 4000 });
    expect(await t.getByText("Showing 1–10 of 240").count()).toBe(1);
    const busy = await watch(t, "[aria-busy=true]");
    await t.getByRole("button", { name: /^Title/ }).click(); // ascending by title: "Ticket 1", "Ticket 10", ...
    await expect.poll(busy).toBe(true);
    await page.waitForFunction(() => document.querySelectorAll(".dk-example__stage[data-demo=example]")[1].querySelector("[aria-busy=true]") === null, null, { timeout: 4000 });
    expect(await visibleRows(t).first().locator("td").first().innerText()).toBe("Ticket 1");
    await t.getByRole("searchbox").fill("ticket 24");
    // Wait for the RESULT, not for "idle": the search is debounced, so "nothing is loading" is already true before it has been applied.
    await t.getByText("Showing 1–2 of 2").waitFor({ timeout: 4000 }); // the example's server uses a plain substring filter: "Ticket 24" and "Ticket 240"
    expect(page.problems).toEqual([]);
  });

  it("empty, loading and error states: the message, aria-busy with the old rows kept, and a Retry that recovers", async () => {
    const page = await open("DataTable");
    const t = example(page, "Empty, loading and error states");
    expect(await t.locator("tbody").getByText("No orders yet.").count()).toBe(1); // scoped: the example's code block repeats the message
    await t.getByRole("button", { name: "Show error" }).click();
    const alert = t.getByRole("alert");
    await alert.waitFor();
    expect(await alert.innerText()).toContain("Could not load orders.");
    await alert.getByRole("button", { name: "Retry" }).click();
    await t.locator("tbody").getByText("A-1001").waitFor();
    expect(await t.getByRole("alert").isVisible()).toBe(false);
    await t.getByRole("button", { name: "Show loading" }).click();
    expect(await t.locator("[aria-busy=true]").count()).toBe(1);
    expect(await t.locator("tbody").getByText("A-1001").count()).toBe(1); // previous rows stay visible while loading (scoped to the table: the example's code block repeats the id)
    expect(page.problems).toEqual([]);
  });

  it("a 10,000-row table sorts and searches without a noticeable freeze (< 600 ms each) and only renders one page of DOM rows", async () => {
    const page = await open("DataTable");
    const timings = await page.evaluate(async () => {
      const { DataTable } = window.vui;
      const rows = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: `Person ${i}`, score: (i * 7919) % 10007 }));
      const table = DataTable({ label: "Big", rows, searchDebounce: 0, columns: [{ key: "name", header: "Name", sortable: true }, { key: "score", header: "Score", sortable: true }] });
      document.querySelector("main").append(table);
      const time = (fn) => { const t0 = performance.now(); fn(); return performance.now() - t0; };
      const sort = time(() => table.querySelector("button[data-sort=score]").click());
      const search = time(() => { const input = table.querySelector("input[type=search]"); input.value = "Person 99"; input.dispatchEvent(new Event("input", { bubbles: true })); });
      return { sort, search, domRows: table.querySelectorAll("tbody tr").length };
    });
    expect(timings.sort).toBeLessThan(600);
    expect(timings.search).toBeLessThan(600);
    expect(timings.domRows).toBeLessThanOrEqual(30);
  });
});
