import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contrast, exampleOf, openComponent, setTheme, start, watch } from "./helpers.js";

let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const example = exampleOf;
const open = (name, options) => openComponent(env, name, options);

describe("forms in a real browser", () => {
  it("sign-up form: an empty submit shows four errors and focuses the first; a valid submit shows loading, then FormData WITHOUT the password", async () => {
    const page = await open("Input");
    const form = page.locator("form.ex-form");
    await form.getByRole("button", { name: "Create account" }).click();
    expect(await form.locator("[aria-invalid=true]").count()).toBe(4);
    expect(await page.evaluate(() => document.activeElement.name)).toBe("name");
    await form.locator("input[name=name]").fill("Ada Lovelace");
    await form.locator("input[name=email]").fill("ada@example.com");
    await form.locator("input[name=password]").fill("correct-horse");
    await form.locator("input[name=terms]").check();
    const busy = await watch(form, "button[type=submit][aria-busy=true]");
    await form.getByRole("button", { name: "Create account" }).click();
    await expect.poll(busy).toBe(true);
    await page.waitForFunction(() => document.querySelector("form.ex-form pre").textContent.includes("ada@example.com"));
    expect(JSON.parse(await form.locator("pre").innerText())).toEqual({ name: "Ada Lovelace", email: "ada@example.com", terms: "on" });
    await page.screenshot({ path: "/tmp/shots/forms.png" });
    expect(page.problems).toEqual([]);
  });

  it("errors are announced: the error element is a persistent polite live region wired with aria-describedby, and clears as soon as the value is valid", async () => {
    const page = await open("Input");
    const email = page.locator("input[name=email]");
    await email.fill("nope");
    await email.blur();
    expect(await email.getAttribute("aria-invalid")).toBe("true");
    const err = page.locator(`#${(await email.getAttribute("aria-describedby")).split(" ").at(-1)}`);
    expect(await err.getAttribute("aria-live")).toBe("polite");
    expect(await err.innerText()).toBe("Enter a valid email address.");
    await email.fill("ada@example.com");
    expect(await email.getAttribute("aria-invalid")).toBeNull();
  });
});

describe("inputs in a real browser", () => {
  it("focus shows one ring on the field shell (border + soft shadow, no outline); password reveal toggles the type", async () => {
    const page = await open("Input");
    const ex = example(page, "Password, search and affixes");
    const field = ex.getByLabel("Password", { exact: true });
    await field.focus();
    // one ring: the border turns the ring colour and a soft 3px shadow follows the radius; no outline on top (fix mission, bug 3)
    await page.waitForFunction(() => getComputedStyle(document.activeElement.closest(".vui-input")).borderTopColor === "rgb(79, 70, 229)");
    expect(await field.evaluate((el) => { const cs = getComputedStyle(el.closest(".vui-input")); return [cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0, cs.boxShadow.includes("3px")]; })).toEqual([true, true]);
    await ex.getByRole("button", { name: "Show password" }).click();
    expect(await field.getAttribute("type")).toBe("text");
  });

  it("the controlled input rewrites what you type (slug)", async () => {
    const page = await open("Input");
    const slug = example(page, "Controlled input").getByLabel("URL slug");
    await slug.pressSequentially("Hello World!");
    expect(await slug.inputValue()).toBe("hello-world-");
  });

  it("native date input: typed value, min/max validation message, and recovery", async () => {
    const page = await open("DateInput");
    const birthday = example(page, "Date and time").getByLabel("Birthday");
    await birthday.fill("2026-12-31");
    await birthday.blur();
    expect(await birthday.getAttribute("aria-invalid")).toBe("true");
    expect(await page.locator(`#${(await birthday.getAttribute("aria-describedby")).split(" ").at(-1)}`).innerText()).toBe("Choose a date on or before 2026-10-29.");
    await birthday.fill("2026-01-15");
    expect(await birthday.getAttribute("aria-invalid")).toBeNull();
    await page.screenshot({ path: "/tmp/shots/input-dates.png" });
  });

  it("number, URL, textarea and date-time inputs: native types, range and format messages, live counter, auto-growing textarea", async () => {
    const page = await open("NumberInput");
    const ex = example(page, "More input types");
    expect(await ex.getByLabel("Appointment").getAttribute("type")).toBe("datetime-local");
    expect(await ex.getByLabel("Phone").getAttribute("type")).toBe("tel");
    const qty = ex.getByLabel("Quantity");
    await qty.fill("11");
    await qty.blur();
    expect(await page.locator(`#${(await qty.getAttribute("aria-describedby")).split(" ").at(-1)}`).innerText()).toBe("Enter a value of at most 10.");
    await qty.fill("7");
    expect(await qty.getAttribute("aria-invalid")).toBeNull();
    const site = ex.getByLabel("Website");
    await site.fill("not a url");
    await site.blur();
    expect(await site.getAttribute("aria-invalid")).toBe("true");
    await site.fill("https://example.com");
    expect(await site.getAttribute("aria-invalid")).toBeNull();
    const notes = ex.getByLabel("Notes");
    const before = await notes.evaluate((el) => el.getBoundingClientRect().height);
    await notes.fill("line\n".repeat(8) + "end");
    expect(await ex.getByText("/120", { exact: false }).first().innerText()).toMatch(/^\d+\/120$/);
    expect(await notes.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(before);
    await page.screenshot({ path: "/tmp/shots/input-more.png" });
  });

  it("input borders and placeholders meet contrast in every theme", async () => {
    const page = await open("Input");
    for (const theme of ["light", "dark", "ocean", "sunset"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      const [border, bg, muted] = await example(page, "Basic with validation").evaluate((el) => {
        const shell = el.querySelector(".vui-input");
        const cs = getComputedStyle(shell);
        const probe = (v) => { const d = document.body.appendChild(document.createElement("div")); d.style.color = `var(${v})`; const c = getComputedStyle(d).color; d.remove(); return c; };
        return [cs.borderTopColor, probe("--vui-background"), probe("--vui-text-muted")];
      });
      expect(contrast(border, bg), `${theme}: field border vs background`).toBeGreaterThanOrEqual(3);
      expect(contrast(muted, bg), `${theme}: muted text vs background`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("checkbox and switch in a real browser", () => {
  it("keyboard: Space toggles both; the switch exposes role=switch and its state", async () => {
    const page = await open("Checkbox");
    const ex = example(page, "Checkbox and Switch");
    const sw = ex.getByRole("switch", { name: "Enable notifications" });
    expect(await sw.isChecked()).toBe(true);
    await sw.focus();
    await page.keyboard.press("Space");
    expect(await sw.isChecked()).toBe(false);
    const cb = ex.getByRole("checkbox", { name: "Subscribe to updates" });
    await cb.focus();
    await page.keyboard.press("Space");
    expect(await cb.isChecked()).toBe(true);
  });

  it("the switch's OFF track meets 3:1 non-text contrast against the page in light and dark themes, and focus draws a visible ring", async () => {
    const page = await open("Checkbox");
    const sw = example(page, "Checkbox and Switch").getByRole("switch", { name: "Enable notifications" });
    await sw.uncheck({ force: true });
    for (const theme of ["light", "dark"]) {
      await setTheme(page, theme);
      await page.waitForTimeout(250);
      const [track, bg] = await sw.evaluate((el) => [getComputedStyle(el.parentElement.querySelector("[data-part=track]")).backgroundColor, getComputedStyle(document.body).backgroundColor]);
      expect(contrast(track, bg), theme).toBeGreaterThanOrEqual(3);
    }
    await sw.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => getComputedStyle(document.activeElement.parentElement.querySelector("[data-part=track]")).outlineStyle === "solid");
    await page.screenshot({ path: "/tmp/shots/switch.png" });
  });

  it("the controlled dark-mode switch really switches the theme", async () => {
    const page = await open("Switch");
    await example(page, "Controlled switch").getByRole("switch", { name: "Dark mode" }).check({ force: true });
    await page.waitForFunction(() => document.documentElement.dataset.themeBase === "dark");
    expect(page.problems).toEqual([]);
  });

  it("an auto-resizing textarea keeps its rows as the minimum and grows with the text", async () => {
    const page = await open("Input");
    const heights = await page.evaluate(async () => {
      const t = window.vui.Textarea({ label: "Notes", rows: 3, autoResize: true });
      document.body.append(t);
      const area = t.querySelector("textarea");
      const empty = area.getBoundingClientRect().height;
      t.setValue("one\ntwo\nthree\nfour\nfive\nsix\nseven");
      area.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(requestAnimationFrame);
      const full = area.getBoundingClientRect().height;
      const scrolls = area.scrollHeight > area.clientHeight + 1;
      const plain = window.vui.Textarea({ label: "Plain", rows: 3 });
      document.body.append(plain);
      const reference = plain.querySelector("textarea").getBoundingClientRect().height;
      t.destroy(); plain.destroy();
      return { empty, full, scrolls, reference };
    });
    expect(Math.round(heights.empty)).toBe(Math.round(heights.reference));
    expect(heights.full).toBeGreaterThan(heights.empty * 1.5);
    expect(heights.scrolls).toBe(false);
    expect(page.problems).toEqual([]);
  });

  it("transfer list panes share a top edge and a height", async () => {
    const page = await open("Input");
    const boxes = await page.evaluate(() => {
      const t = window.vui.TransferList({ label: "Columns", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }, { value: "c", label: "C" }], defaultValue: ["a"] });
      document.body.append(t);
      const lists = [...t.querySelectorAll(".vui-transfer__row [role=listbox]")].map((l) => l.getBoundingClientRect());
      t.destroy();
      return lists.map((r) => ({ top: Math.round(r.top), height: Math.round(r.height) }));
    });
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toEqual(boxes[1]);
    expect(page.problems).toEqual([]);
  });
});
