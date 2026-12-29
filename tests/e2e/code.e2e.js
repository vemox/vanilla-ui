import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gotoComponent, newPage, start } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const open = async (options = {}) => {
  const context = { permissions: ["clipboard-read", "clipboard-write"], ...options };
  const page = await newPage(env.browser, context);
  await gotoComponent(page, env, "CodeEditor");
  await page.waitForSelector(".dk-example__stage[data-demo=example] .vui-tok-keyword");
  return page;
};
const example = (page, n = 0) => page.locator(".dk-example__stage[data-demo=example]").nth(n);
const value = (page, n = 0) => page.evaluate((i) => document.querySelectorAll('.dk-example__stage[data-demo=example] [data-vui="code-editor"]')[i].getValue(), n);
async function write(page, code, language) {
  await page.evaluate(async ([text, lang]) => {
    const editor = document.querySelector('.dk-example__stage[data-demo=example] [data-vui="code-editor"]');
    if (lang) await editor.setLanguage(lang);
    editor.setValue(text);
    editor.setSelection(text.length);
  }, [code, language]);
  await example(page).locator("textarea").focus();
}

describe("CodeEditor in a browser", () => {
  it("auto-closes pairs, indents after a brace and undoes", async () => {
    const page = await open();
    await write(page, "", "javascript");
    await page.keyboard.type("function f() {");
    await page.keyboard.press("Enter");
    await page.keyboard.type('log("a")');
    expect(await value(page)).toBe('function f() {\n  log("a")\n}');
    await page.keyboard.press("Control+z");
    expect(await value(page)).not.toBe('function f() {\n  log("a")\n}');
    await page.keyboard.press("Control+Shift+z");
    expect(await value(page)).toBe('function f() {\n  log("a")\n}');
    await page.keyboard.press("Control+/");
    expect(await value(page)).toBe('function f() {\n  // log("a")\n}');
    expect(page.problems).toEqual([]);
    await page.context().close();
  });

  it("the highlight layer lines up with the text area, also when wrapping", async () => {
    const page = await open();
    await write(page, `const long = "${"word ".repeat(60)}";\n\tconst tabbed = 1;`, "javascript");
    const check = () => page.evaluate(() => {
      const editor = document.querySelector('.dk-example__stage[data-demo=example] [data-vui="code-editor"]');
      const code = editor.querySelectorAll(".vui-ce__code")[1];
      const input = editor.querySelector("textarea");
      const a = getComputedStyle(code);
      const b = getComputedStyle(input);
      return {
        same: ["fontFamily", "fontSize", "lineHeight", "letterSpacing", "tabSize", "paddingLeft", "whiteSpace"].filter((k) => a[k] !== b[k]),
        left: Math.abs(code.getBoundingClientRect().left - input.getBoundingClientRect().left),
        height: input.scrollHeight - input.clientHeight,
        inner: input.scrollWidth - input.clientWidth,
        top: Math.abs(code.parentElement.parentElement.firstElementChild.getBoundingClientRect().top - (input.getBoundingClientRect().top + parseFloat(b.paddingTop))),
      };
    });
    expect(await check()).toEqual({ same: [], left: 0, height: 0, inner: 0, top: 0 });
    // enough lines to be taller than the box, with and without wrapping
    await write(page, Array.from({ length: 40 }, () => `const long = "${"word ".repeat(40)}";`).join("\n"), "javascript");
    expect(await check()).toEqual({ same: [], left: 0, height: 0, inner: 0, top: 0 });
    await example(page).getByRole("button", { name: "Wrap lines" }).click();
    const wrapped = await check();
    expect(wrapped.same).toEqual([]);
    expect(wrapped.height).toBeLessThanOrEqual(1);
    expect(wrapped.top).toBeLessThanOrEqual(1);
    await page.context().close();
  });

  it("clicking in the text puts the caret where the glyph is", async () => {
    const page = await open();
    const spot = await page.evaluate(() => {
      const span = [...document.querySelectorAll('.dk-example__stage[data-demo=example] [data-vui="code-editor"] .vui-tok-function')].find((n) => n.textContent === "count");
      const r = span.getBoundingClientRect();
      return { x: r.left + 1, y: r.top + r.height / 2 };
    });
    await page.mouse.click(spot.x, spot.y);
    await page.keyboard.type("re");
    expect(await value(page)).toContain("pub fn recount(");
    await page.context().close();
  });

  it("folds from the gutter and keyboard, copies hidden lines and selects lines by number", async () => {
    const page = await open();
    const area = example(page).locator("textarea");
    const original = await value(page);
    await example(page).getByRole("button", { name: "Fold line 4", includeHidden: true }).click();
    expect((await area.inputValue()).split("\n").length).toBeLessThan(original.split("\n").length);
    expect(await value(page)).toBe(original);
    await area.focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+c");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(original);
    await area.evaluate((el) => el.setSelectionRange(0, 0));
    await example(page).getByRole("button", { name: "Unfold line 4", includeHidden: true }).click();
    expect(await area.inputValue()).toBe(original);
    await area.focus();
    await page.keyboard.press("Control+Shift+[");
    await example(page).locator(".vui-ce__number").first().click();
    expect(await page.evaluate(() => document.querySelector('.dk-example__stage[data-demo=example] [data-vui="code-editor"]').getSelection().text)).toBe("use std::collections::HashMap;\n");
    await page.context().close();
  });

  it("searches, steps and replaces from the keyboard", async () => {
    const page = await open();
    await write(page, "aa bb aa bb aa", "text");
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("Control+h");
    const find = example(page).getByRole("textbox", { name: "Find", exact: true });
    await find.fill("aa");
    const count = example(page).locator(".vui-ce__count");
    expect(await count.innerText()).toBe("1 of 3");
    await page.keyboard.press("Enter");
    expect(await count.innerText()).toBe("2 of 3");
    await page.keyboard.press("Shift+Enter");
    expect(await count.innerText()).toBe("1 of 3");
    await example(page).getByRole("textbox", { name: "Replace with" }).fill("c");
    await example(page).getByRole("button", { name: "Replace", exact: true }).click();
    expect(await value(page)).toBe("c bb aa bb aa");
    await example(page).getByRole("button", { name: "Replace all" }).click();
    expect(await value(page)).toBe("c bb c bb c");
    // nothing is left to replace, so the button is disabled now; a reader needs a moment before the next key, and focus must not be lost
    await page.waitForTimeout(150);
    expect(await find.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Escape");
    expect(await example(page).locator("textarea").evaluate((el) => el === document.activeElement)).toBe(true);
    await page.context().close();
  });

  it("suggests words and accepts one with the keyboard", async () => {
    const page = await open();
    await write(page, "const alphabet = 1;\nalp", "javascript");
    await page.keyboard.press("Control+Space");
    const list = page.getByRole("listbox", { name: "Suggestions" });
    await list.waitFor();
    const caret = await list.boundingBox();
    const box = await example(page).locator("textarea").boundingBox();
    expect(caret.x).toBeGreaterThan(box.x);
    await page.keyboard.press("Enter");
    expect(await value(page)).toBe("const alphabet = 1;\nalphabet");
    expect(await list.isHidden()).toBe(true);
    await page.context().close();
  });

  it("handles composed input, emoji and pasted text", async () => {
    const page = await open();
    await write(page, "", "text");
    const session = await page.context().newCDPSession(page);
    await session.send("Input.imeSetComposition", { text: "にほ", selectionStart: 2, selectionEnd: 2 });
    await session.send("Input.insertText", { text: "日本" });
    await page.keyboard.insertText("👍");
    await page.evaluate(() => navigator.clipboard.writeText("\r\n<img src=x onerror=alert(1)>"));
    await page.keyboard.press("Control+v");
    expect(await value(page)).toBe("日本👍\n<img src=x onerror=alert(1)>");
    expect(await example(page).locator(".vui-ce__lines img").count()).toBe(0);
    await page.context().close();
  });

  it("Tab indents, Escape then Tab leaves, and fullscreen closes with Escape", async () => {
    const page = await open();
    await write(page, "x", "text");
    await page.keyboard.press("Home");
    await page.keyboard.press("Tab");
    expect(await value(page)).toBe("  x");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    expect(await example(page).locator("textarea").evaluate((el) => el === document.activeElement)).toBe(false);
    await example(page).getByRole("button", { name: "Fullscreen" }).click();
    const box = await example(page).locator(".vui-code-editor").boundingBox();
    expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 1280, 900]);
    await page.keyboard.press("Escape");
    expect((await example(page).locator(".vui-code-editor").boundingBox()).height).toBeLessThan(600);
    await page.context().close();
  });

  it("stays quick with 5000 lines: only the visible ones are drawn and typing is responsive", async () => {
    const page = await open();
    const large = example(page, 1);
    const drawn = () => large.locator(".vui-ce__line").count();
    expect(await drawn()).toBeLessThan(200);
    await large.locator("textarea").evaluate((el) => { el.focus(); el.setSelectionRange(0, 0); });
    await page.keyboard.press("Control+End");
    await large.locator(".vui-ce__number", { hasText: /^5000$/ }).waitFor({ timeout: 5000 });
    const spent = await page.evaluate(() => {
      const editor = document.querySelectorAll('.dk-example__stage[data-demo=example] [data-vui="code-editor"]')[1];
      const started = performance.now();
      for (let i = 0; i < 10; i += 1) editor.insert("x");
      editor.refresh();
      return (performance.now() - started) / 11;
    });
    expect(spent).toBeLessThan(150);
    expect(await value(page, 1)).toContain("xxxxxxxxxx");
    await page.context().close();
  });

  it("edits only the changed part of the text area, so a large file is not laid out again on every key", async () => {
    const page = await open();
    const large = example(page, 1);
    await large.locator("textarea").evaluate((el) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
    const result = await page.evaluate(() => {
      const editor = document.querySelectorAll('.dk-example__stage[data-demo=example] [data-vui="code-editor"]')[1];
      const area = editor.querySelector("textarea");
      // count whole-value assignments: they make the browser lay out and shape all 5000 lines again
      const own = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
      let assigned = 0;
      Object.defineProperty(area, "value", { configurable: true, get() { return own.get.call(this); }, set(v) { assigned += 1; own.set.call(this, v); } });
      editor.insert("(");
      editor.insert("x");
      const value = editor.getValue();
      delete area.value;
      return { assigned, tail: value.slice(-3), same: area.value === value };
    });
    // "(" written by the editor is not auto-closed again ("0(x", not "0()x"). Chromium fires no beforeinput for
    // execCommand, so here this only checks the result; the `writing` guard covers engines that do fire it.
    expect(result).toEqual({ assigned: 0, tail: "0(x", same: true });
    await page.keyboard.press("Control+z");
    expect((await value(page, 1)).slice(-2)).not.toBe("(x");
    await page.context().close();
  });

  it("follows the caret itself when it moves to a line that is not drawn yet", async () => {
    const page = await open();
    const large = example(page, 1);
    // setSelectionRange moves the caret without the browser scrolling anything, like some browsers do for Ctrl+End
    await large.locator("textarea").evaluate((el) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
    await large.locator(".vui-ce__number", { hasText: /^5000$/ }).waitFor({ timeout: 2000 });
    expect(await large.locator(".vui-ce__scroll").evaluate((el) => el.scrollTop)).toBeGreaterThan(50_000);
    await large.locator("textarea").evaluate((el) => el.setSelectionRange(0, 0));
    await large.locator(".vui-ce__number", { hasText: /^1$/ }).waitFor({ timeout: 2000 });
    expect(await large.locator(".vui-ce__scroll").evaluate((el) => el.scrollTop)).toBe(0);
    await page.context().close();
  });

  it("the minimap scrolls the file, and nothing overflows at 360px", async () => {
    const page = await open();
    const large = example(page, 1);
    const map = large.locator(".vui-ce__overview");
    await map.scrollIntoViewIfNeeded();
    const box = await map.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 4);
    expect(await large.locator(".vui-ce__scroll").evaluate((el) => el.scrollTop)).toBeGreaterThan(50_000);
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(page.problems).toEqual([]);
    await page.context().close();
  });
});
