import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractApi } from "../../site/extract.js";
import { META } from "../../site/meta/index.js";
import { exampleCode, variantExamples } from "../../site/app/examples.js";
import { componentUrl, newPage, setTheme, start } from "./helpers.js";

/** Rules every component keeps: states that can be seen, panels in the theme's own look, edges that line up. */
let env;
beforeAll(async () => { env = await start(); });
afterAll(async () => { await env.stop(); });

const FORM = ["AddressFields", "Cascader", "Checkbox", "CheckboxGroup", "CodeEditor", "ColorInput", "Combobox", "ConfirmField", "CountrySelect", "CreditCardInput", "DateInput", "DatePicker",
  "DateRangePicker", "FilterBuilder", "GradientPicker", "IbanInput", "Input", "MaskedInput", "MultiSelect", "NativeSelect", "NumberInput", "OtpInput", "PasswordInput",
  "PhoneInput", "RadioGroup", "RangeSlider", "Rating", "RichTextEditor", "SearchInput", "SegmentedControl", "Select", "Slider", "Switch", "SwitchGroup", "TagInput", "Textarea",
  "TimePicker", "TimezoneSelect", "TreeSelect", "UsernameInput"];

const api = new Map(extractApi().map((entry) => [entry.name.toLowerCase(), entry]));
/** The component once per size and state: { sm: code, md: code, lg: code, Disabled: code, Error: code }. */
const variantsOf = (wanted) => {
  const entry = api.get(wanted.toLowerCase());
  return Object.fromEntries(variantExamples(entry).flatMap((group) => group.each.map((options, i) => [group.labels[i], exampleCode(entry.name, META[entry.name], options)])));
};

async function openStages(name, options) {
  const page = await newPage(env.browser, options);
  await page.goto(componentUrl(env, name));
  await page.waitForSelector(".dk-stage__host [data-vui]");
  return page;
}

describe("form controls show their state", () => {
  it("disabled reaches every control and dims it; sizes differ; an error draws an edge", async () => {
    const page = await newPage(env.browser);
    await page.goto(`${env.url}/#/guides/accessibility`);
    await page.waitForSelector("main h1");
    const wrong = [];
    for (const name of FORM) {
      const found = await page.evaluate((codes) => {
        const out = [];
        document.querySelector("#probe")?.remove();
        const host = document.querySelector("main").appendChild(Object.assign(document.createElement("div"), { id: "probe" }));
        const variants = {};
        for (const [label, code] of Object.entries(codes)) {
          const mount = host.appendChild(document.createElement("div"));
          const scope = { ...window.vui, mount, sample: window.vuiSite.sample };
          new Function(...Object.keys(scope), code)(...Object.values(scope));
          variants[label] = mount;
        }
        const probe = document.createElement("i");
        probe.style.color = "var(--vui-danger)";
        host.append(probe);
        const danger = getComputedStyle(probe).color;
        probe.remove();
        const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
        const opacity = (el, top) => { let value = 1; for (let x = el; x && x !== top.parentElement; x = x.parentElement) value *= Number(getComputedStyle(x).opacity); return value; };
        if (variants.Disabled) {
          const controls = [...variants.Disabled.querySelectorAll("input:not([type=hidden]), button, select, textarea, [role=slider]")].filter(seen);
          if (!controls.length) out.push("no control");
          for (const c of controls) {
            const what = c.getAttribute("aria-label") ?? c.className;
            if (!c.matches(":disabled") && c.getAttribute("aria-disabled") !== "true") out.push(`still enabled: ${what}`);
            if (opacity(c, variants.Disabled) > 0.95) out.push(`not dimmed: ${what}`);
          }
        }
        if (variants.Error) {
          const edge = [...variants.Error.querySelectorAll("*")].some((el) => { const s = getComputedStyle(el); return (parseFloat(s.borderTopWidth) > 0 && s.borderTopColor === danger) || s.boxShadow.includes(danger); });
          if (!edge) out.push("no error edge");
        }
        if (variants.sm && variants.lg) {
          const shape = (el) => JSON.stringify([...el.querySelectorAll("*")].filter(seen).map((x) => [Math.round(x.getBoundingClientRect().height), getComputedStyle(x).fontSize]));
          if (new Set([shape(variants.sm), shape(variants.md), shape(variants.lg)]).size < 3) out.push("two sizes look the same");
        }
        return out;
      }, variantsOf(name));
      wrong.push(...found.map((text) => `${name}: ${text}`));
    }
    expect(wrong).toEqual([]);
    expect(page.problems).toEqual([]);
    await page.context().close();
  }, 120_000);
});

describe("panels at the end of <body>", () => {
  it("use the theme's font and box model, and no browser margins", async () => {
    const page = await newPage(env.browser);
    const wrong = [];
    for (const [name, trigger] of [["DropdownMenu", "button"], ["AssigneePicker", "button"], ["ConfirmPopover", "button"], ["NotificationCenter", "button"], ["SortMenu", "button"], ["Tour", "button:has-text('Start tour')"]]) {
      await page.goto(componentUrl(env, name));
      const stage = page.locator(".dk-stage__host").first();
      await stage.locator(trigger).first().click();
      await page.waitForSelector(".vui-popup:not([hidden])");
      const found = await page.evaluate(() => {
        const panel = [...document.querySelectorAll(".vui-popup:not([hidden])")].at(-1);
        const font = getComputedStyle(document.querySelector(".dk-stage__host [data-vui]")).fontFamily;
        const out = [];
        for (const el of [panel, ...panel.querySelectorAll("button, input, p, h2")]) {
          const s = getComputedStyle(el);
          if (s.fontFamily !== font) out.push(`${el.className}: ${s.fontFamily}`);
          if (s.boxSizing !== "border-box") out.push(`${el.className}: ${s.boxSizing}`);
          if (el.matches("p, h2") && parseFloat(s.marginTop) > 0) out.push(`${el.className}: margin ${s.marginTop}`);
          if (el.getBoundingClientRect().right > panel.getBoundingClientRect().right + 0.5) out.push(`${el.className}: runs out of the panel`);
        }
        return out;
      });
      wrong.push(...found.map((text) => `${name}: ${text}`));
    }
    expect(wrong).toEqual([]);
    await page.context().close();
  });

  it("line up with the field they belong to, to the pixel", async () => {
    for (const [name, trigger] of [["Select", "button"], ["TreeSelect", "button"], ["Combobox", "input"]]) {
      const page = await openStages(name);
      await page.locator(".dk-stage__host").first().locator(trigger).first().click();
      await page.waitForSelector(".vui-popup:not([hidden])");
      const [field, panel] = await page.evaluate(() => {
        const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; };
        return [box(document.querySelector(".dk-stage__host :is(.vui-input, .vui-control)")), box([...document.querySelectorAll(".vui-popup:not([hidden])")].at(-1))];
      });
      expect([name, ...panel]).toEqual([name, ...field]);
      await page.context().close();
    }
    const page = await openStages("DatePicker");
    await page.locator(".dk-stage__host").first().locator(".vui-input__action").click();
    await page.waitForSelector(".vui-popup:not([hidden])");
    const right = (sel) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().right);
    expect(Math.abs(await right(".vui-popup:not([hidden])") - await right(".dk-stage__host .vui-input"))).toBeLessThan(0.5);
    await page.context().close();
  });

  it("the chosen option stands out from the panel in every dark theme", async () => {
    const page = await openStages("Select");
    for (const theme of ["dark", "nord", "midnight", "dracula"]) {
      await setTheme(page, theme);
      await page.locator(".dk-stage__host").first().locator("button").first().click();
      await page.waitForSelector(".vui-popup [aria-selected=true]");
      const difference = await page.evaluate(() => {
        const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const rgb = (el) => { paint.fillStyle = getComputedStyle(el).backgroundColor; paint.fillRect(0, 0, 1, 1); return [...paint.getImageData(0, 0, 1, 1).data]; };
        const panel = [...document.querySelectorAll(".vui-popup:not([hidden])")].at(-1);
        const [a, b] = [rgb(panel), rgb(panel.querySelector("[aria-selected=true]"))];
        return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      });
      expect(difference, theme).toBeGreaterThan(12);
      await page.keyboard.press("Escape");
    }
    await page.context().close();
  });
});

describe("details", () => {
  it("SignaturePad draws at the resolution of the screen", async () => {
    const page = await openStages("SignaturePad", { deviceScaleFactor: 2 });
    const canvas = page.locator(".dk-stage__host canvas").first();
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 60);
    await page.mouse.up();
    expect(await canvas.evaluate((el) => [el.width / el.clientWidth, el.height / el.clientHeight])).toEqual([2, 2]);
    await page.context().close();
  });

  it("on a phone the Pagination stays on one row, and a ConfirmField puts its button right below the field", async () => {
    const page = await openStages("Pagination", { viewport: { width: 390, height: 800 } });
    expect(await page.locator(".dk-stage__host").first().evaluate((el) => new Set([...el.querySelectorAll(".vui-pagination__list > li")].map((li) => Math.round(li.getBoundingClientRect().top))).size)).toBe(1);
    await page.goto(componentUrl(env, "ConfirmField"));
    const gap = await page.locator(".dk-stage__host .vui-confirm-field").first().evaluate((el) => el.querySelector(".vui-btn").getBoundingClientRect().top - el.querySelector(".vui-input").getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThan(4);
    expect(gap).toBeLessThan(20);
    await page.context().close();
  });

  it("a highlighted word does not push the lines of its heading apart", async () => {
    const page = await newPage(env.browser);
    await page.goto(`${env.url}/#/guides/install`);
    await page.waitForSelector("main h1");
    await page.evaluate(() => document.querySelector("main h1").replaceChildren("Components are ", window.vui.PointerHighlight({ text: "functions" })));
    const [word, heading] = await page.evaluate(() => ["h1 .vui-phl", "h1"].map((sel) => getComputedStyle(document.querySelector(sel)).lineHeight));
    expect(word).toBe(heading);
    await page.context().close();
  });
});
