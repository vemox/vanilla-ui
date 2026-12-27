import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, openComponent, setTheme, start, watch } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);
const region = (page) => page.getByRole("region", { name: "Notifications" });
// Geometry must be measured once the enter animation has finished (animateChildren moves the toast while it runs).
const settled = (page) => page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 3000 });

describe("Toast in a real browser", () => {
  it("a success toast appears in the bottom-right corner as a polite status and disappears on its own", async () => {
    const page = await open("Toaster");
    await example(page, "Variants").getByRole("button", { name: "Success" }).click();
    const toast = region(page).getByRole("status");
    await toast.waitFor();
    expect(await toast.innerText()).toContain("Changes saved");
    await settled(page);
    const [box, vp] = await Promise.all([toast.boundingBox(), page.evaluate(() => ({ w: document.body.getBoundingClientRect().width, h: innerHeight }))]);
    expect(Math.round(vp.w - (box.x + box.width))).toBeLessThanOrEqual(20);
    expect(Math.round(vp.h - (box.y + box.height))).toBeLessThanOrEqual(20);
    await page.screenshot({ path: "/tmp/shots/toast.png" });
    await toast.waitFor({ state: "hidden", timeout: 6000 });
    expect(page.problems).toEqual([]);
  });

  it("an error toast is an assertive alert that stays until dismissed with the keyboard, and focus is not lost", async () => {
    const page = await open("Toaster");
    await example(page, "Variants").getByRole("button", { name: "Error" }).click();
    const alert = region(page).getByRole("alert");
    await alert.waitFor();
    await page.waitForTimeout(800);
    expect(await alert.isVisible()).toBe(true); // duration 0: persistent
    await alert.getByRole("button", { name: "Dismiss notification" }).focus();
    await page.keyboard.press("Enter");
    await alert.waitFor({ state: "hidden" });
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Notifications"); // focus moved to the region, not <body>
  });

  it("hovering pauses the timer: a 2.5s toast is still there after 4s of hover, and goes shortly after the pointer leaves", async () => {
    const page = await open("Toaster");
    await example(page, "Variants").getByRole("button", { name: "Warning" }).click();
    const toast = region(page).getByRole("alert");
    await toast.waitFor();
    await toast.hover();
    await page.waitForTimeout(4000);
    expect(await toast.isVisible()).toBe(true);
    await page.mouse.move(5, 5);
    await toast.waitFor({ state: "hidden", timeout: 4000 });
  });

  it("the Undo action runs its handler and dismisses the toast; update() turns 'Saving…' into 'Saved'", async () => {
    const page = await open("Toaster");
    const ex = example(page, "Undo action and progress update");
    await ex.getByRole("button", { name: "Delete item" }).click();
    const toast = region(page).getByRole("status").filter({ hasText: "Item deleted" });
    await toast.waitFor();
    await toast.getByRole("button", { name: "Undo" }).click();
    await toast.waitFor({ state: "hidden" });
    expect(await ex.locator(".ex-output").innerText()).toBe("Restored.");
    const saving = await watch(page.locator("body"), "[role=status]", "Saving…");
    await ex.getByRole("button", { name: "Save with progress" }).click();
    await expect.poll(saving).toBe(true);
    await region(page).getByText("Saved").waitFor({ timeout: 3000 });
    expect(await region(page).locator("[data-variant=success]").count()).toBe(1);
  });

  it("at most four toasts are visible; extra ones queue and appear as room frees up", async () => {
    const page = await open("Kbd") /* a page with no toaster of its own */;
    for (let i = 0; i < 6; i++) await page.evaluate((n) => window.vui.toast({ title: `Toast ${n}`, duration: 0 }), i);
    await page.waitForTimeout(300);
    expect(await region(page).locator("[data-toast]:not([aria-hidden=true])").count()).toBe(4);
    await region(page).getByRole("button", { name: "Dismiss notification" }).first().click();
    await page.waitForFunction(() => document.querySelector("[data-toast]:last-child")?.textContent.includes("Toast 4") || [...document.querySelectorAll("[data-toast]")].some((e) => e.textContent.includes("Toast 4")));
  });

  it("a toast shown while a MODAL is open is visible above it (top layer), not hidden behind the backdrop", async () => {
    const page = await open("Kbd") /* a page with no toaster of its own */;
    await page.evaluate(() => {
      const { Modal, Button, toast } = window.vui;
      const modal = Modal({ title: "Form", children: "Submit to see a toast.", footer: Button({ label: "Submit", onClick: () => toast({ title: "Saved from inside the modal", variant: "success", duration: 0 }) }) });
      document.querySelector("main").append(modal);
      modal.open();
    });
    await page.getByRole("dialog", { name: "Form" }).waitFor();
    await page.getByRole("button", { name: "Submit" }).click();
    const toast = region(page).getByRole("status");
    await toast.waitFor();
    const visibleOnTop = await toast.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(top && el.contains(top)); });
    expect(visibleOnTop).toBe(true); // hit-testable: a modal makes everything outside it inert, so the region lives INSIDE the dialog meanwhile
    expect(await region(page).evaluate((el) => el.closest("dialog") !== null)).toBe(true);
    await toast.getByRole("button", { name: "Dismiss notification" }).click(); // and it is operable
    await toast.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Submit" }).click();
    await region(page).getByRole("status").waitFor();
    await settled(page);
    await page.screenshot({ path: "/tmp/shots/toast-over-modal.png" });
    // the toast does not trap focus or block the modal: Escape still closes the dialog
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    // after the modal closes the region moves back out of it, so later toasts are still visible
    await page.evaluate(() => window.vui.toast({ title: "After the modal", duration: 0 }));
    const after = region(page).getByRole("status").filter({ hasText: "After the modal" });
    await after.waitFor();
    expect(await region(page).evaluate((el) => el.closest("dialog") === null && el.parentElement === document.body)).toBe(true);
    expect(await after.isVisible()).toBe(true);
    expect(page.problems).toEqual([]);
  });

  it("toast text is readable in every theme (contrast >= 4.5) and the stack stays inside a phone viewport", async () => {
    const page = await open("Kbd") /* a page with no toaster of its own */;
    for (const theme of ["light", "dark", "ocean", "sunset"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(200);
      await page.evaluate(() => window.vui.toast.success("Contrast check", { description: "Muted description text", duration: 0 }));
      const toast = region(page).getByRole("status").last();
      await toast.waitFor();
      const [title, desc, bg] = await toast.evaluate((el) => [getComputedStyle(el.querySelector("p")).color, getComputedStyle(el.querySelectorAll("p")[1]).color, getComputedStyle(el).backgroundColor]);
      expect(contrast(title, bg), `${theme} title`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(desc, bg), `${theme} description`).toBeGreaterThanOrEqual(4.5);
      await page.evaluate(() => window.vui.toast.clear());
    }
    await page.setViewportSize({ width: 375, height: 640 });
    await page.evaluate(() => window.vui.toast({ title: "A fairly long title that should wrap instead of overflowing the screen on phones", duration: 0 }));
    await region(page).getByRole("status").first().waitFor();
    await settled(page);
    const box = await region(page).getByRole("status").first().boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  });
});
