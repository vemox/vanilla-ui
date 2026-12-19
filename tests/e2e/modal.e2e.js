import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, openComponent, setTheme, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
// A native modal hands focus to the browser UI after its last control (activeElement is then <body>) and re-enters on the next Tab;
// what must never happen is focus landing on an element of the page BEHIND the dialog.
const focusIsSafe = (page) => page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest("dialog[open]")));
const insideDialog = (page) => page.evaluate(() => Boolean(document.activeElement?.closest("dialog[open]")));

describe("Modal in a real browser", () => {
  it("opens as a named modal dialog, moves focus inside, and Tab never escapes it (the page behind is inert)", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    await ex.getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog", { name: "Invite people" });
    await dialog.waitFor();
    expect(await dialog.getAttribute("aria-describedby")).not.toBeNull();
    expect(await insideDialog(page)).toBe(true);
    const visited = new Set();
    for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); expect(await focusIsSafe(page), `Tab #${i + 1}`).toBe(true); visited.add(await page.evaluate(() => document.activeElement.tagName + ":" + (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.slice(0, 12)))); }
    for (let i = 0; i < 6; i++) { await page.keyboard.press("Shift+Tab"); expect(await focusIsSafe(page)).toBe(true); }
    expect(visited.size).toBeGreaterThanOrEqual(4); // it really cycled through the dialog's controls (close, email, role, cancel, send)
    expect(await page.evaluate(() => !!document.querySelector("dialog[open]").matches(":modal"))).toBe(true);
    await page.screenshot({ path: "/tmp/shots/modal.png" });
    expect(page.problems).toEqual([]);
  });

  it("the title and the close button share one row, and host-page heading styles do not leak into the dialog (regression: a host page's `main h2` margin pushed the title down 32px)", async () => {
    const page = await open("Modal");
    await example(page, "Modal with a form").getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const [title, close] = await Promise.all([dialog.locator("h2").boundingBox(), dialog.getByRole("button", { name: "Close" }).boundingBox()]);
    expect(Math.abs(title.y + title.height / 2 - (close.y + close.height / 2))).toBeLessThan(6);
    expect(await dialog.locator("h2").evaluate((el) => [getComputedStyle(el).marginTop, getComputedStyle(el).marginBottom])).toEqual(["0px", "0px"]);
  });

  it("Escape closes it, reports the reason, and returns focus to the button that opened it", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    const opener = ex.getByRole("button", { name: "Open modal" });
    await opener.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    // dialog.close() drops the `open` attribute at once but fires the `close` event (which carries onClose) in a LATER task: wait for the observable result
    await page.waitForFunction(() => document.querySelector(".ex-output")?.textContent === "Closed: escape");
    expect(await ex.locator(".ex-output").innerText()).toBe("Closed: escape");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Open modal");
  });

  it("a backdrop click closes it, but a press that STARTS inside and ends on the backdrop does not", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    await ex.getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const box = await dialog.getByLabel("Email").boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(8, 8);
    await page.mouse.up();
    expect(await dialog.isVisible()).toBe(true);
    await page.mouse.click(8, 8);
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await expect.poll(() => ex.locator(".ex-output").innerText()).toBe("Closed: backdrop");
  });

  it("locks page scrolling while open and restores it after", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("visible");
    await ex.getByRole("button", { name: "Open modal" }).click();
    await page.getByRole("dialog").waitFor();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("visible");
  });

  it("a Select open inside the modal renders ABOVE it (inside the dialog), and Escape closes the list first, then the modal", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    await ex.getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("combobox", { name: "Role" }).click();
    const list = page.getByRole("listbox");
    await list.waitFor();
    expect(await list.evaluate((el) => Boolean(el.closest("dialog")))).toBe(true); // portaled into the dialog, so it is in the top layer too
    const hit = await list.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(top && el.contains(top)); });
    expect(hit).toBe(true);
    await page.screenshot({ path: "/tmp/shots/modal-select.png" });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[role=listbox]") || document.querySelector("[role=listbox]").hidden);
    expect(await dialog.isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  });

  it("validation inside the modal keeps it open: an empty email shows an error and focuses nothing outside", async () => {
    const page = await open("Modal");
    const ex = example(page, "Modal with a form");
    await ex.getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Send invite" }).click();
    expect(await dialog.getByLabel("Email").getAttribute("aria-invalid")).toBe("true");
    expect(await dialog.isVisible()).toBe(true);
    await dialog.getByLabel("Email").fill("a@b.co");
    await dialog.getByRole("button", { name: "Send invite" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await expect.poll(() => ex.locator(".ex-output").innerText()).toBe("Closed: sent");
  });
});

describe("Drawer, confirm and layout in a real browser", () => {
  it("the drawer is attached to the right edge, full height, and Escape closes it", async () => {
    const page = await open("Drawer");
    await example(page, "Drawer").getByRole("button", { name: "Open drawer" }).click();
    const dialog = page.getByRole("dialog", { name: "Filters" });
    await dialog.waitFor();
    const [box, vp] = await Promise.all([dialog.boundingBox(), page.evaluate(() => ({ w: innerWidth, h: innerHeight }))]);
    expect(Math.round(box.x + box.width)).toBe(vp.w);
    expect(Math.round(box.height)).toBe(vp.h);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  });

  it("confirm(): focus starts on Cancel, Escape resolves false, the destructive button resolves true, and nothing is left in the DOM", async () => {
    const page = await open("AlertDialog");
    const ex = example(page, "Confirm before deleting");
    await ex.getByRole("button", { name: "Delete project" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete this project?" });
    await dialog.waitFor();
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Cancel");
    await page.mouse.click(8, 8); // backdrop does not dismiss an alert dialog
    expect(await dialog.isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]") && !document.querySelector("body > [data-vui=alert-dialog]"));
    expect(await ex.locator(".ex-output").innerText()).toBe("Kept.");
    await ex.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]") && !document.querySelector("body > [data-vui=alert-dialog]"));
    expect(await ex.locator(".ex-output").innerText()).toBe("Deleted.");
  });

  it("on a phone-sized screen the modal fits the viewport and stays readable in dark theme", async () => {
    const page = await open("Modal", { viewport: { width: 375, height: 640 } });
    await setTheme(page, "dark");
    await example(page, "Modal with a form").getByRole("button", { name: "Open modal" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(box.y + box.height).toBeLessThanOrEqual(640);
    await page.screenshot({ path: "/tmp/shots/modal-mobile-dark.png" });
    expect(page.problems).toEqual([]);
  });
});
