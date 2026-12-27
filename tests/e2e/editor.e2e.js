import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gotoComponent, newPage, start, watch } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (options = {}) => {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, "RichTextEditor");
  return page;
};
const writing = (page) => page.locator(".dk-example__stage[data-demo=example]").nth(0);
const value = (page) => page.evaluate(() => document.querySelector('.dk-example__stage[data-demo=example] [data-vui="rich-text-editor"]').getValue());
/** An empty editor with the caret in it. */
async function blank(page) {
  await page.evaluate(() => { const e = document.querySelector('.dk-example__stage[data-demo=example] [data-vui="rich-text-editor"]'); e.setValue(""); });
  await writing(page).getByRole("textbox").click();
}
const tool = (page, name) => writing(page).getByRole("toolbar", { name: "Formatting" }).getByRole("button", { name, exact: true });

describe("typing", () => {
  it("types, splits, merges and formats with the keyboard", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("Hello world");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Control+b");
    await page.keyboard.type("bold");
    await page.keyboard.press("Control+b");
    await page.keyboard.type(" plain  twice ");
    expect(await value(page)).toBe("<p>Hello world</p><p><strong>bold</strong> plain&nbsp; twice&nbsp;</p>");
    await page.keyboard.press("Home");
    await page.keyboard.press("Backspace");
    expect(await value(page)).toBe("<p>Hello world<strong>bold</strong> plain&nbsp; twice&nbsp;</p>");
    await page.keyboard.press("Control+Backspace");
    expect(await value(page)).toBe("<p>Hello <strong>bold</strong> plain&nbsp; twice&nbsp;</p>");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("next line");
    expect(await value(page)).toBe("<p>Hello <br>next line<strong>bold</strong> plain&nbsp; twice&nbsp;</p>");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("turns Markdown shortcuts into blocks and exits lists and code with Enter", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("## Plan");
    await page.keyboard.press("Enter");
    await page.keyboard.type("- one");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("nested");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("[] check me");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("```js");
    await page.keyboard.press("Enter");
    await page.keyboard.type("let a;");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("a = 1;");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("---");
    await page.keyboard.press("Enter");
    await page.keyboard.type("> said");
    expect(await value(page)).toBe('<h2>Plan</h2><ul><li>one<ul><li>nested</li></ul></li></ul><ul data-task=""><li data-checked="false">check me</li></ul><pre data-language="js"><code>let a;\n  a = 1;</code></pre><hr><blockquote>said</blockquote>');
    await writing(page).getByRole("checkbox", { name: "Done" }).check();
    expect(await value(page)).toContain('data-checked="true"');
    await page.screenshot({ path: "/tmp/shots/editor-blocks.png" });
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("undoes and redoes as whole steps", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("first");
    await page.keyboard.press("Enter");
    await page.keyboard.type("second");
    await page.keyboard.press("Control+z");
    expect(await value(page)).toBe("<p>first</p><p><br></p>");
    await page.keyboard.press("Control+z");
    expect(await value(page)).toBe("<p>first</p>");
    await page.keyboard.press("Control+Shift+z");
    await page.keyboard.press("Control+Shift+z");
    expect(await value(page)).toBe("<p>first</p><p>second</p>");
    await page.keyboard.type("!");
    expect(await value(page)).toBe("<p>first</p><p>second!</p>");
    await page.close();
  });

  it("handles input-method composition and emoji", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("a ");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.imeSetComposition", { text: "に", selectionStart: 1, selectionEnd: 1 });
    await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
    await cdp.send("Input.insertText", { text: "日本" });
    await page.keyboard.type(" 👨‍👩‍👧");
    expect(await value(page)).toBe("<p>a 日本 👨‍👩‍👧</p>");
    await page.keyboard.press("Backspace");
    expect(await value(page)).toBe("<p>a 日本&nbsp;</p>");
    await page.close();
  });
});

describe("toolbar, menus and popovers", () => {
  it("formats a selection from the toolbar, the floating bar and menus", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("make this stand out");
    await page.keyboard.press("Shift+Home");
    const bubble = page.getByRole("toolbar", { name: "Selection formatting" });
    await bubble.waitFor();
    await page.screenshot({ path: "/tmp/shots/editor-bubble.png" });
    await bubble.getByRole("button", { name: "Italic" }).click();
    expect(await value(page)).toBe("<p><em>make this stand out</em></p>");
    expect(await tool(page, "Italic").getAttribute("aria-pressed")).toBe("true");
    await tool(page, "Text colour").click();
    await page.getByRole("menuitemradio", { name: "Red" }).click();
    expect(await value(page)).toBe('<p><span data-color="red"><em>make this stand out</em></span></p>');
    await tool(page, "Text style: Paragraph").click();
    await page.getByRole("menuitemradio", { name: "Heading 2" }).click();
    await tool(page, "Alignment").click();
    await page.getByRole("menuitemradio", { name: "Align centre" }).click();
    expect(await value(page)).toBe('<h2 data-align="center"><span data-color="red"><em>make this stand out</em></span></h2>');
    await tool(page, "Clear formatting").click();
    expect(await value(page)).toBe('<h2 data-align="center">make this stand out</h2>');
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("adds, edits and removes a link, refusing unsafe addresses", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("see docs");
    await page.keyboard.press("Shift+Control+ArrowLeft");
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Link" });
    await dialog.getByLabel("Link address").fill("javascript:alert(1)");
    await page.keyboard.press("Enter");
    expect(await dialog.getByRole("alert").textContent()).toContain("Enter a web address");
    await dialog.getByLabel("Link address").fill("https://example.com/docs");
    await page.screenshot({ path: "/tmp/shots/editor-link.png" });
    await page.keyboard.press("Enter");
    expect(await value(page)).toBe('<p>see <a href="https://example.com/docs" rel="noopener noreferrer">docs</a></p>');
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Control+k");
    await dialog.getByRole("button", { name: "Remove link" }).click();
    expect(await value(page)).toBe("<p>see docs</p>");
    await page.close();
  });

  it("offers a slash menu that the keyboard drives", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("/tab");
    const list = page.getByRole("listbox", { name: "Insert" });
    await list.waitFor();
    await page.screenshot({ path: "/tmp/shots/editor-slash.png" });
    await page.keyboard.press("Enter");
    expect(await value(page)).toContain("<table>");
    expect(await value(page)).not.toContain(">/tab");
    await page.keyboard.type("A");
    await page.keyboard.press("Tab");
    await page.keyboard.type("B");
    expect(await value(page)).toContain("<tr><th>A</th><th>B</th><th></th></tr>");
    const bar = writing(page).getByRole("toolbar", { name: "Block options" });
    await bar.getByRole("button", { name: "Column right" }).click();
    await bar.getByRole("button", { name: "Delete row" }).click();
    expect((await value(page)).match(/<tr>/g)).toHaveLength(2);
    await page.screenshot({ path: "/tmp/shots/editor-table.png" });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement.closest(".vui-rich")))).toBe(false);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("clipboard, images and files", () => {
  const paste = (page, data) => page.evaluate((entries) => {
    const transfer = new DataTransfer();
    for (const [type, text] of Object.entries(entries)) transfer.setData(type, text);
    document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
  }, data);

  it("pastes sanitised HTML and plain text", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("ab");
    await page.keyboard.press("ArrowLeft");
    await paste(page, { "text/html": '<meta charset="utf-8"><p style="margin:0" onclick="x()">X <b>Y</b><img src="javascript:1" onerror="window.hacked=1"></p>', "text/plain": "X Y" });
    expect(await value(page)).toBe("<p>aX <strong>Y</strong>b</p>");
    await page.keyboard.press("End");
    await paste(page, { "text/plain": "one\ntwo" });
    expect(await value(page)).toBe("<p>aX <strong>Y</strong>bone</p><p>two</p>");
    expect(await page.evaluate(() => window.hacked)).toBeUndefined();
    await page.keyboard.press("Enter");
    await paste(page, { "text/plain": "https://example.com/a" });
    expect(await value(page)).toContain('<p><a href="https://example.com/a" rel="noopener noreferrer">https://example.com/a</a></p>');
    await page.close();
  });

  it("copies and cuts a selection as clean HTML", async () => {
    const page = await open();
    await blank(page);
    await page.keyboard.type("## Head");
    await page.keyboard.press("Enter");
    await page.keyboard.type("body");
    await page.keyboard.press("Control+a");
    const data = await page.evaluate(() => {
      const transfer = new DataTransfer();
      document.activeElement.dispatchEvent(new ClipboardEvent("cut", { clipboardData: transfer, bubbles: true, cancelable: true }));
      return [transfer.getData("text/html"), transfer.getData("text/plain")];
    });
    expect(data).toEqual(["<h2>Head</h2><p>body</p>", "Head\nbody"]);
    expect(await value(page)).toBe("");
    await page.close();
  });

  it("selects, sizes and removes an image", async () => {
    const page = await open();
    await blank(page);
    await tool(page, "Image").click();
    const dialog = page.getByRole("dialog", { name: "Image" });
    await dialog.getByLabel("Image address").fill("data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=");
    await dialog.getByLabel("Description (alt text)").fill("dot");
    await dialog.getByRole("button", { name: "Insert" }).click();
    expect(await value(page)).toContain('alt="dot"');
    await writing(page).locator("figure img").click({ force: true });
    const bar = writing(page).getByRole("toolbar", { name: "Block options" });
    await bar.getByRole("button", { name: "50%" }).click();
    await bar.getByRole("button", { name: "Centre" }).click();
    await bar.getByRole("button", { name: "Caption" }).click();
    expect(await value(page)).toContain('<figure data-width="50" data-align="center">');
    expect(await value(page)).toContain("<figcaption>Caption</figcaption>");
    await writing(page).locator("figure").click({ position: { x: 2, y: 2 }, force: true });
    await page.keyboard.press("Delete");
    expect(await value(page)).toBe("");
    expect(page.problems).toEqual([]);
    await page.close();
  });

  it("uploads through the adapter with progress, cancel, retry and drop", async () => {
    const page = await open();
    const box = page.locator(".dk-example__stage[data-demo=example]").nth(1);
    await box.getByRole("textbox").click();
    const chooser = () => box.locator("input[type=file]");
    const uploading = await watch(box, ".vui-rte__upload");
    await chooser().setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x".repeat(500)) });
    await expect.poll(uploading).toBe(true);
    await box.locator(".vui-rte__file").waitFor();
    const html = () => page.evaluate(() => document.querySelectorAll('.dk-example__stage[data-demo=example] [data-vui="rich-text-editor"]')[1].getValue());
    expect(await html()).toContain('data-attachment="" data-size="500" data-mime="text/plain"');

    // press Cancel the moment it shows: the simulated upload does not wait for a slow test machine
    await box.evaluate((el) => {
      window.cancelled = new Promise((resolve) => {
        const look = new MutationObserver(() => {
          const button = el.querySelector("[data-upload=cancel]");
          if (button) { look.disconnect(); button.click(); resolve(true); }
        });
        look.observe(el, { subtree: true, childList: true });
      });
    });
    await chooser().setInputFiles({ name: "stop.txt", mimeType: "text/plain", buffer: Buffer.from("y") });
    await page.evaluate(() => window.cancelled);
    expect(await box.locator(".vui-rte__upload").count()).toBe(0);
    expect(await html()).not.toContain("stop.txt");

    await chooser().setInputFiles({ name: "fail.txt", mimeType: "text/plain", buffer: Buffer.from("z") });
    await box.getByText("The server refused this file.").first().waitFor();
    await box.getByRole("button", { name: "Retry" }).click();
    await box.getByRole("button", { name: "Remove" }).waitFor();
    await page.screenshot({ path: "/tmp/shots/editor-upload-error.png" });
    await box.getByRole("button", { name: "Remove" }).click();

    await page.evaluate(() => {
      const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([png], "shot.png", { type: "image/png" }));
      const area = document.querySelectorAll(".dk-example__stage[data-demo=example] .vui-editor__area")[1];
      area.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }));
    });
    await box.locator("figure img").waitFor();
    expect(await html()).toContain('<img src="data:image/png;base64,');
    expect(page.problems).toEqual([]);
    await page.close();
  });
});

describe("views", () => {
  it("goes fullscreen and back with Escape, and fits a narrow screen", async () => {
    const page = await open({ viewport: { width: 360, height: 740 } });
    const editor = writing(page).locator(".vui-editor");
    await page.screenshot({ path: "/tmp/shots/editor-narrow.png" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await tool(page, "Fullscreen").click();
    const box = await editor.boundingBox();
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([360, 740]);
    await page.keyboard.press("Escape");
    expect(await editor.getAttribute("data-fullscreen")).toBeNull();
    await page.close();
  });

  it("keeps the toolbar on one row, names tools in a tooltip and keeps the floating bar off the toolbar", async () => {
    const page = await open({ viewport: { width: 390, height: 844 } });
    const bar = writing(page).getByRole("toolbar", { name: "Formatting" });
    const tops = await bar.locator("button").evaluateAll((buttons) => [...new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)))]);
    expect(tops).toHaveLength(1); // one row, scrolled sideways
    expect(await bar.evaluate((el) => el.scrollWidth > el.clientWidth && el.hasAttribute("data-more-end"))).toBe(true);
    // keyboard focus shows the name and shortcut, tied to the button
    await bar.locator('[data-command="b"]').focus();
    await page.keyboard.press("ArrowRight");
    const tip = page.getByRole("tooltip");
    await tip.waitFor();
    expect(await tip.textContent()).toMatch(/^Italic(Ctrl\+|⌘)I$/);
    expect(await bar.locator('[data-command="i"]').getAttribute("aria-describedby")).toBe(await tip.getAttribute("id"));
    // a selection on the first line: the bar must not cover the toolbar
    await blank(page);
    await page.keyboard.type("first line");
    await page.keyboard.press("Shift+Home");
    const bubble = page.getByRole("toolbar", { name: "Selection formatting" });
    await bubble.waitFor();
    const [b, t] = [await bubble.boundingBox(), await bar.boundingBox()];
    expect(b.y >= t.y + t.height || b.y + b.height <= t.y).toBe(true);
    // the word count stays on one line inside the frame
    const footer = writing(page).locator(".vui-rte__footer");
    expect(await footer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().height < 40)).toBe(true);
    expect(page.problems).toEqual([]);
    await page.close();
  });
});
