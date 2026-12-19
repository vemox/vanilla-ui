import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env?.stop?.(); });

describe("toast layering", () => {
  it("keeps a toast usable when a dialog opens after it, and returns it afterwards", async () => {
    const page = await newPage(env.browser);
    await page.goto(env.url);
    await page.waitForFunction(() => window.vui);
    await page.evaluate(() => {
      const { toast, Modal } = window.vui;
      toast({ title: "Before the dialog", duration: 0 });
      window.dialog = Modal({ title: "Later", children: "Body" });
      document.body.append(window.dialog);
      window.dialog.open();
    });
    await page.getByRole("button", { name: "Dismiss notification" }).click({ trial: true });
    expect(await page.evaluate(() => Boolean(document.querySelector(".vui-toaster").closest("dialog")))).toBe(true);
    await page.evaluate(() => window.dialog.close());
    await page.waitForFunction(() => document.querySelector(".vui-toaster").parentElement === document.body);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});
