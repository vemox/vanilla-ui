/* Components of the night-foundry mission (phases 3-11). One describe per component. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { h } from "../src/core/element.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";
import * as models from "../src/components/data-display/data-table-model.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); vi.useRealTimers(); document.body.replaceChildren(); });

describe("PerspectiveGrid", () => {
  it("is a decorative canvas that cleans up its frame", () => {
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    const grid = mount(ui.PerspectiveGrid({ horizon: 0.3, density: 12 }));
    expect(grid.dataset.vui).toBe("perspective-grid");
    expect(grid.getAttribute("aria-hidden")).toBe("true");
    expect(grid.querySelector("canvas")).not.toBeNull();
    expect(() => { grid.update({ horizon: 0.5 }); grid.replay(); grid.redraw(); }).not.toThrow();
    grid.destroy();
    expect(cancel).toHaveBeenCalled();
    expect(grid.isConnected).toBe(false);
  });
});

describe("PointerHighlight", () => {
  it("keeps the word as text and hides the line from assistive technology", () => {
    const el = mount(ui.PointerHighlight({ text: "<b>functions</b>" }));
    expect(el.textContent).toBe("<b>functions</b>");
    expect(el.querySelector("b")).toBeNull();
    expect(el.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    // jsdom has no IntersectionObserver: the line is drawn at once
    expect(el.hasAttribute("data-drawn")).toBe(true);
    el.update({ text: "parts" });
    expect(el.textContent).toBe("parts");
  });
  it("draws when it enters the viewport, once", () => {
    let callback;
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class { constructor(cb) { callback = cb; } observe() {} disconnect() { disconnect(); } });
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const el = mount(ui.PointerHighlight({ text: "now" }));
    expect(el.hasAttribute("data-drawn")).toBe(false);
    callback([{ isIntersecting: true }]);
    expect(el.hasAttribute("data-drawn")).toBe(true);
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("ThemeToggle iconOnly", () => {
  it("shows the icon and names the mode in aria-label", () => {
    const toggle = mount(ui.ThemeToggle({ iconOnly: true }));
    const button = toggle.querySelector("button") ?? toggle;
    expect(button.textContent.trim()).toBe("");
    expect(button.getAttribute("aria-label")).toMatch(/^Theme: /);
  });
});

const type = (el, value, inputType = "insertText") => { el.value = value; el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType })); };
const key = (el, k, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }));

describe("InputGroup", () => {
  it("wraps the input with addons, an icon and a button; addons focus the input", () => {
    const onChange = vi.fn();
    const group = mount(ui.InputGroup({ label: "Site", leading: "https://", trailing: ".com", icon: "globe", action: ui.Button({ label: "Go" }), onChange }));
    const input = group.control;
    expect(group.dataset.vui).toBe("input-group");
    expect([...group.querySelectorAll(".vui-input-group__addon")].map((a) => a.textContent)).toEqual(["https://", ".com"]);
    expect(group.querySelector("label").htmlFor).toBe(input.id);
    group.querySelector(".vui-input-group__addon").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(input);
    type(input, "acme");
    expect([group.getValue(), onChange.mock.calls.at(-1)[0]]).toEqual(["acme", "acme"]);
    group.setValue("<b>x</b>");
    expect(input.value).toBe("<b>x</b>");
  });
  it("paints the whole group when invalid or disabled", () => {
    const group = mount(ui.InputGroup({ label: "Email", trailing: "@acme.dev", required: true }));
    expect(group.validate()).toBe(false);
    expect(group.group.dataset.invalid).toBe("true");
    expect(group.control.getAttribute("aria-invalid")).toBe("true");
    const off = mount(ui.InputGroup({ label: "Key", disabled: true, action: ui.Button({ label: "Copy" }) }));
    expect([off.group.dataset.disabled, off.control.disabled, off.querySelector(".vui-input-group__action button").disabled]).toEqual(["true", true, true]);
  });
});

describe("PhoneInput", () => {
  it("parses international numbers to a country and E.164", () => {
    expect(ui.parsePhone("+49 151 2345678").country.code).toBe("DE");
    expect(ui.parsePhone("0044 20 7946 0958")).toMatchObject({ country: { code: "GB" }, national: "2079460958" });
    expect(ui.parsePhone("+1 416 555 0100", ui.PHONE_COUNTRIES, "CA").country.code).toBe("CA");
    expect(ui.parsePhone("+1 212 555 0100").country.code).toBe("US");
    const de = ui.PHONE_COUNTRIES.find((c) => c.code === "DE");
    const it = ui.PHONE_COUNTRIES.find((c) => c.code === "IT");
    expect([ui.toE164(de, "0151 2345678"), ui.toE164(it, "06 1234 5678"), ui.toE164(de, "")]).toEqual(["+491512345678", "+390612345678", ""]);
  });
  it("builds the value from the country and the national number; a pasted + number switches country", () => {
    const onChange = vi.fn();
    const onCountryChange = vi.fn();
    const phone = mount(ui.PhoneInput({ label: "Phone", defaultCountry: "DE", name: "tel", onChange, onCountryChange }));
    type(phone.control, "0151 2345678");
    expect(phone.getValue()).toBe("+491512345678");
    expect(phone.querySelector('input[type="hidden"]').value).toBe("+491512345678");
    type(phone.control, "+44 20 7946 0958");
    expect([phone.getCountry(), phone.getValue(), phone.control.value]).toEqual(["GB", "+442079460958", "2079460958"]);
    expect(onCountryChange).toHaveBeenCalledWith("GB");
    type(phone.control, "");
    expect(phone.getValue()).toBe("");
    phone.setValue("+33 1 23 45 67 89");
    expect([phone.getCountry(), phone.control.value]).toEqual(["FR", "123456789"]);
  });
  it("opens the country list from the keyboard, moves, types ahead and picks", () => {
    const phone = mount(ui.PhoneInput({ label: "Phone", defaultCountry: "US" }));
    const trigger = phone.trigger;
    key(trigger, "ArrowDown");
    const list = document.querySelector(".vui-phone__list");
    expect([list.hidden, trigger.getAttribute("aria-expanded"), document.activeElement]).toEqual([false, "true", list]);
    key(list, "End");
    expect(list.getAttribute("aria-activedescendant")).toMatch(/-PA$/);
    key(list, "Home");
    expect(list.getAttribute("aria-activedescendant")).toMatch(/-US$/);
    key(list, "j");
    expect(list.getAttribute("aria-activedescendant")).toMatch(/-JP$/);
    key(list, "Enter");
    expect([phone.getCountry(), list.hidden, document.activeElement]).toEqual(["JP", true, phone.control]);
    key(trigger, "ArrowDown");
    key(list, "Escape");
    expect([list.hidden, document.activeElement]).toEqual([true, trigger]);
  });
  it("needs a complete number when one is typed", () => {
    const phone = mount(ui.PhoneInput({ label: "Phone", defaultCountry: "DE" }));
    type(phone.control, "12");
    expect(phone.validate()).toBe(false);
    type(phone.control, "030 1234567");
    expect(phone.validate()).toBe(true);
  });
});

describe("CreditCardInput", () => {
  const now = () => new Date(2026, 11, 18);
  it("reads the brand and checks Luhn", () => {
    expect(["4242424242424242", "5555555555554444", "2221000000000009", "378282246310005", "6011111111111117"].map(ui.cardBrand)).toEqual(["visa", "mastercard", "mastercard", "amex", "unknown"]);
    expect([ui.luhnValid("4242 4242 4242 4242"), ui.luhnValid("4242424242424241"), ui.luhnValid("378282246310005")]).toEqual([true, false, true]);
    expect([ui.formatCardNumber("4242424242424242"), ui.formatCardNumber("378282246310005")]).toEqual(["4242 4242 4242 4242", "3782 822463 10005"]);
  });
  it("groups as you type, moves focus on, and gives digits only", () => {
    const onChange = vi.fn();
    const card = mount(ui.CreditCardInput({ label: "Card", now, onChange }));
    const { number, expiry, cvc } = card.inputs;
    number.focus();
    type(number, "37828224631000");
    expect([number.value, card.getBrand(), cvc.maxLength]).toEqual(["3782 822463 1000", "amex", 4]);
    type(number, "378282246310005");
    expect(document.activeElement).toBe(expiry);
    type(expiry, "4");
    expect(expiry.value).toBe("04/"); // "4" means April; the slash comes by itself
    type(expiry, "0428");
    expect([expiry.value, document.activeElement]).toEqual(["04/28", cvc]);
    type(cvc, "12a34");
    expect(card.getValue()).toEqual({ number: "378282246310005", expiry: "0428", cvc: "1234" });
    expect(card.validate()).toBe(true);
    expect(onChange.mock.calls.at(-1)[0]).toEqual({ number: "378282246310005", expiry: "0428", cvc: "1234" });
  });
  it("rejects a bad number, an old date and a short code", () => {
    const card = mount(ui.CreditCardInput({ label: "Card", now }));
    card.setValue({ number: "4242424242424241", expiry: "1229", cvc: "123" });
    expect(card.validate()).toBe(false);
    expect(card.textContent).toContain("not valid");
    card.setValue({ number: "4242424242424242", expiry: "1125", cvc: "123" });
    expect(card.validate()).toBe(false);
    expect(card.textContent).toContain("expired");
    card.setValue({ number: "4242424242424242", expiry: "1226", cvc: "12" });
    expect(card.validate()).toBe(false);
    card.setValue({ number: "4242424242424242", expiry: "1226", cvc: "123" });
    expect(card.validate()).toBe(true);
    expect(card.inputs.number.value).toBe("4242 4242 4242 4242");
  });
  it("never writes the card to the console", () => {
    const spies = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const card = mount(ui.CreditCardInput({ label: "Card", now }));
    type(card.inputs.number, "4242424242424242");
    card.validate();
    card.destroy();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe("GradientPicker", () => {
  it("normalises stops, writes the CSS and interpolates colours", () => {
    expect(ui.normalizeStops([{ offset: 120, color: "FFF" }, { offset: -5, color: "#000000" }, { offset: 50, color: "nope" }])).toEqual([{ offset: 0, color: "#000000" }, { offset: 100, color: "#ffffff" }]);
    expect(ui.normalizeStops([{ offset: 10, color: "#000" }])).toEqual([]);
    expect(ui.gradientCss([{ offset: 0, color: "#000" }, { offset: 100, color: "#fff" }], 45)).toBe("linear-gradient(45deg, #000000 0%, #ffffff 100%)");
    expect(ui.colorAt([{ offset: 0, color: "#000000" }, { offset: 100, color: "#ffffff" }], 50)).toBe("#808080");
  });
  it("moves, selects, adds and removes stops from the keyboard", () => {
    const onChange = vi.fn();
    const picker = mount(ui.GradientPicker({ label: "Fill", defaultValue: [{ offset: 0, color: "#000000" }, { offset: 100, color: "#ffffff" }], angle: 180, name: "fill", onChange }));
    const handles = () => [...picker.querySelectorAll(".vui-gradient__handle")];
    expect(handles().map((b) => [b.getAttribute("role"), b.getAttribute("aria-valuenow"), b.tabIndex])).toEqual([["slider", "0", 0], ["slider", "100", -1]]);
    handles()[0].focus();
    key(handles()[0], "ArrowRight");
    key(document.activeElement, "ArrowRight");
    expect(picker.getValue()[0]).toEqual({ offset: 2, color: "#000000" });
    expect(onChange).toHaveBeenLastCalledWith([{ offset: 2, color: "#000000" }, { offset: 100, color: "#ffffff" }], "linear-gradient(180deg, #000000 2%, #ffffff 100%)");
    expect(picker.querySelector('input[type="hidden"]').value).toBe("linear-gradient(180deg, #000000 2%, #ffffff 100%)");
    key(document.activeElement, "ArrowDown");
    expect([picker.getSelected(), document.activeElement.getAttribute("aria-valuenow")]).toEqual([1, "100"]);
    picker.querySelector(".vui-gradient__add").click();
    expect(picker.getValue().map((s) => s.offset)).toEqual([2, 51, 100]);
    expect(picker.getValue()[1].color).toBe("#808080"); // halfway between 2% and 100%
    key(document.activeElement, "Delete");
    expect(picker.getValue()).toHaveLength(2);
    key(document.activeElement, "Delete");
    expect(picker.getValue()).toHaveLength(2); // two stops always remain
    expect(picker.querySelector(".vui-gradient__remove").disabled).toBe(true);
  });
  it("edits the selected stop through its colour and position fields; controlled mode reverts", () => {
    const picker = mount(ui.GradientPicker({ label: "Fill" }));
    picker.select(1);
    const hex = picker.querySelector(".vui-gradient__color input[type=text], .vui-gradient__color .vui-input__control");
    hex.value = "#ff0000";
    hex.dispatchEvent(new Event("input", { bubbles: true }));
    hex.dispatchEvent(new Event("change", { bubbles: true }));
    expect(picker.getValue()[1].color).toBe("#ff0000");
    const onChange = vi.fn();
    const fixed = mount(ui.GradientPicker({ label: "Fixed", value: [{ offset: 0, color: "#000000" }, { offset: 100, color: "#ffffff" }], onChange }));
    const first = fixed.querySelector(".vui-gradient__handle");
    first.focus();
    key(first, "End");
    expect(onChange).toHaveBeenCalledWith([{ offset: 100, color: "#000000" }, { offset: 100, color: "#ffffff" }], expect.any(String));
    expect(fixed.getValue()[0].offset).toBe(0);
  });
});

describe("ImagePicker", () => {
  const items = [
    { src: "https://example.com/a.jpg", label: "Alpine", value: "alpine" },
    { src: "javascript:alert(1)", label: "Bad scheme", value: "bad" },
    { src: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", label: "Svg data", value: "svg" },
    { src: "data:image/png;base64,iVBORw0KGgo=", label: "Png data", value: "png", disabled: true },
    { src: "/img/beach.jpg", label: "Beach", value: "beach" },
  ];
  it("loads only safe sources and is a single-select listbox", () => {
    const onChange = vi.fn();
    const picker = mount(ui.ImagePicker({ label: "Cover", items, name: "cover", onChange }));
    const list = picker.querySelector('[role="listbox"]');
    expect([list.getAttribute("aria-multiselectable"), list.getAttribute("aria-labelledby")]).toEqual([null, picker.querySelector(".vui-label").id]);
    expect([...picker.querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual(["https://example.com/a.jpg", "data:image/png;base64,iVBORw0KGgo=", "/img/beach.jpg"]);
    const options = picker.options();
    expect(options.map((o) => o.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    options[0].focus();
    key(options[0], "ArrowRight");
    expect(document.activeElement).toBe(options[1]);
    key(document.activeElement, "End");
    expect(document.activeElement).toBe(options[4]);
    key(document.activeElement, "ArrowLeft");
    expect(document.activeElement).toBe(options[2]); // skips the disabled one
    key(document.activeElement, " ");
    expect([picker.getValue(), onChange.mock.calls.at(-1)[0], options[2].getAttribute("aria-selected")]).toEqual(["svg", "svg", "true"]);
    options[4].click();
    expect([picker.getValue(), options[2].getAttribute("aria-selected"), picker.querySelector('input[type="hidden"]').value]).toEqual(["beach", "false", "beach"]);
    options[3].click();
    expect(picker.getValue()).toBe("beach");
  });
  it("toggles with Space in multiple mode, types ahead and validates required", () => {
    const picker = mount(ui.ImagePicker({ label: "Gallery", items, multiple: true, required: true, defaultValue: ["beach", "nope"] }));
    const options = picker.options();
    expect([picker.getValue(), options.map((o) => o.tabIndex).indexOf(0)]).toEqual([["beach"], 4]);
    options[4].focus();
    key(options[4], "a");
    expect(document.activeElement).toBe(options[0]);
    key(options[0], " ");
    key(options[0], "Enter");
    key(options[0], " ");
    expect(picker.getValue()).toEqual(["beach", "alpine"]);
    picker.setValue([]);
    expect(picker.validate()).toBe(false);
    expect(picker.querySelector('[role="listbox"]').getAttribute("aria-invalid")).toBe("true");
    picker.update({ items: items.slice(0, 2) });
    expect(picker.options()).toHaveLength(2);
  });
});

describe("Item", () => {
  it("renders the slots, becomes a link or a button, refuses unsafe links", () => {
    const link = mount(ui.Item({ title: "Invoices", description: "<b>12</b> open", overline: "Billing", href: "#/invoices", trailing: "12", selected: true }));
    expect([link.tagName, link.getAttribute("href"), link.getAttribute("aria-current"), link.dataset.vui]).toEqual(["A", "#/invoices", "page", "item"]);
    expect([link.querySelector(".vui-item__overline").textContent, link.querySelector(".vui-item__description").textContent, link.querySelector("b")]).toEqual(["Billing", "<b>12</b> open", null]);
    const onClick = vi.fn();
    const button = mount(ui.Item({ title: "Archive", onClick, media: ui.FeaturedIcon({ name: "folder" }) }));
    expect([button.tagName, button.type, button.querySelector(".vui-item__media .vui-featured-icon") !== null]).toEqual(["BUTTON", "button", true]);
    button.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    button.update({ disabled: true });
    expect(button.disabled).toBe(true);
    const bad = mount(ui.Item({ title: "Bad", href: "javascript:alert(1)" }));
    expect([bad.tagName, bad.getAttribute("href")]).toEqual(["DIV", null]);
    const row = mount(ui.Item({ title: "Plain", tabIndex: -1 }));
    expect([row.tagName, row.tabIndex, row.querySelector(".vui-item__trailing")]).toEqual(["DIV", -1, null]);
    row.update({ title: "Renamed", trailing: ui.Badge({ label: "New" }) });
    expect([row.querySelector(".vui-item__title").textContent, row.querySelector(".vui-item__trailing [data-vui]") !== null]).toEqual(["Renamed", true]);
  });
});

describe("FeaturedIcon", () => {
  it("is decorative by default and named when labelled", () => {
    const icon = mount(ui.FeaturedIcon({ name: "mail", tone: "primary", size: "lg" }));
    expect([icon.getAttribute("aria-hidden"), icon.getAttribute("role"), icon.dataset.tone, icon.dataset.size, icon.querySelector("[data-vui='app-icon'], svg") !== null]).toEqual(["true", null, "primary", "lg", true]);
    icon.update({ label: "Unread mail", tone: "danger" });
    expect([icon.getAttribute("aria-hidden"), icon.getAttribute("role"), icon.getAttribute("aria-label"), icon.dataset.tone]).toEqual([null, "img", "Unread mail", "danger"]);
  });
});

describe("PageHeader", () => {
  it("uses h1 for a page and h2 for a section, and lays out the slots", () => {
    const page = mount(ui.PageHeader({ title: "Projects", description: "All projects in the workspace.", breadcrumbs: ui.Breadcrumbs({ items: [{ label: "Home", href: "#/" }, { label: "Projects" }] }),
      actions: [ui.Button({ label: "New project" })], tabs: ui.Tabs({ label: "Project views", tabs: [{ id: "a", label: "Active", content: "A" }, { id: "b", label: "Archived", content: "B" }] }), meta: ui.Badge({ label: "12" }) }));
    expect([page.tagName, page.querySelector("h1").textContent, page.dataset.size]).toEqual(["HEADER", "Projects", "page"]);
    expect([".vui-page-header__breadcrumbs nav", ".vui-page-header__actions button", ".vui-page-header__tabs [role=tablist]", ".vui-page-header__meta"].map((s) => page.querySelector(s) !== null)).toEqual([true, true, true, true]);
    const section = mount(ui.PageHeader({ title: "Members", size: "section" }));
    expect([section.querySelector("h2")?.textContent, section.querySelector(".vui-page-header__description")]).toEqual(["Members", null]);
    section.update({ level: 3, description: "Who can see this project." });
    expect([section.querySelector("h3")?.textContent, section.querySelector("p").textContent]).toEqual(["Members", "Who can see this project."]);
  });
});

describe("FilterBar", () => {
  const filters = [
    { id: "status", label: "Status", options: [{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }] },
    { id: "owner", label: "Owner", type: "multiselect", options: [{ value: "ana", label: "Ana" }, { value: "ben", label: "Ben" }] },
    { id: "q", label: "Title", type: "text", placeholder: "Contains" },
  ];
  it("opens a panel per filter, emits { id, value }[], shows chips and clears", () => {
    const onChange = vi.fn();
    const bar = mount(ui.FilterBar({ filters, onChange }));
    const buttons = [...bar.querySelectorAll(".vui-filter-bar__button")];
    expect(buttons.map((b) => b.textContent.trim())).toEqual(["Status", "Owner", "Title"]);
    expect(bar.querySelector(".vui-filter-bar__chips").hidden).toBe(true);
    buttons[0].click();
    const panel = document.querySelector('[aria-label="Status"].vui-popover, [role="dialog"][aria-label="Status"]') ?? document.querySelector('[aria-label="Status"]:not(button)');
    expect(buttons[0].getAttribute("aria-expanded")).toBe("true");
    const closed = [...document.querySelectorAll('input[type="radio"]')].find((r) => r.value === "closed");
    closed.click();
    expect(onChange).toHaveBeenLastCalledWith([{ id: "status", value: "closed" }]);
    expect([buttons[0].getAttribute("aria-expanded"), buttons[0].textContent.trim(), buttons[0].dataset.active]).toEqual(["false", "Status: Closed", "true"]);
    expect(panel).not.toBeNull();
    bar.setValue([{ id: "owner", value: ["ana", "ben"] }, { id: "q", value: "api" }, { id: "nope", value: "x" }]);
    expect(bar.getValue()).toEqual([{ id: "owner", value: ["ana", "ben"] }, { id: "q", value: "api" }]);
    expect([...bar.querySelectorAll(".vui-chip__label")].map((c) => c.textContent)).toEqual(["Owner: 2 selected", "Title: api"]);
    bar.querySelector(".vui-chip__remove").click();
    expect(onChange).toHaveBeenLastCalledWith([{ id: "q", value: "api" }]);
    bar.querySelector(".vui-filter-bar__clear").click();
    expect([onChange.mock.calls.at(-1)[0], bar.querySelector(".vui-filter-bar__chips").hidden]).toEqual([[], true]);
    bar.destroy();
  });
  it("is controlled when given value", () => {
    const onChange = vi.fn();
    const bar = mount(ui.FilterBar({ filters, value: [{ id: "status", value: "open" }], onChange }));
    bar.querySelector(".vui-chip__remove").click();
    expect([onChange.mock.calls[0][0], bar.getValue()]).toEqual([[], [{ id: "status", value: "open" }]]);
  });
});

describe("Prose", () => {
  it("wraps nodes, adds strings as text, updates", () => {
    const prose = mount(ui.Prose({ as: "article", size: "sm", children: [h("h2", {}, "Notes"), "<b>raw</b>", h("p", {}, "Body")] }));
    expect([prose.tagName, prose.dataset.size, prose.dataset.measure, prose.querySelector("b"), prose.textContent]).toEqual(["ARTICLE", "sm", "true", null, "Notes<b>raw</b>Body"]);
    prose.update({ measure: false, children: h("p", {}, "New") });
    expect([prose.dataset.measure, prose.textContent]).toEqual(["false", "New"]);
  });
});

describe("Direction", () => {
  it("sets dir and lang on its subtree", () => {
    const dir = mount(ui.Direction({ dir: "rtl", lang: "ar", children: [h("p", {}, "مرحبا")] }));
    expect([dir.getAttribute("dir"), dir.getAttribute("lang"), dir.getDir(), dir.textContent]).toEqual(["rtl", "ar", "rtl", "مرحبا"]);
    dir.update({ dir: "ltr", lang: undefined });
    expect([dir.getAttribute("dir"), dir.hasAttribute("lang")]).toEqual(["ltr", false]);
  });
});

describe("ResizablePanels", () => {
  it("normalises sizes to 100", () => {
    expect(ui.normalizeSizes(null, 3)).toEqual([33.3, 33.3, 33.4]);
    expect(ui.normalizeSizes([1, 1, 2], 3)).toEqual([25, 25, 50]);
    expect(ui.normalizeSizes([50, 50], 3)).toEqual([33.3, 33.3, 33.4]);
  });
  it("moves one separator with the keyboard, trading only between neighbours, within limits", () => {
    const onChange = vi.fn();
    const panels = mount(ui.ResizablePanels({ panels: [{ label: "Files", content: "a", min: 15 }, { label: "Editor", content: "b" }, { label: "Preview", content: "c", min: 20 }], defaultSizes: [20, 50, 30], onChange }));
    const handles = [...panels.querySelectorAll('[role="separator"]')];
    expect(handles.map((s) => [s.getAttribute("aria-label"), s.getAttribute("aria-valuenow"), s.tabIndex])).toEqual([["Resize Files and Editor", "20", 0], ["Resize Editor and Preview", "50", 0]]);
    expect(panels.panes.map((p) => p.style.flexBasis)).toEqual(["20%", "50%", "30%"]);
    key(handles[0], "ArrowRight");
    expect(onChange).toHaveBeenLastCalledWith([22, 48, 30]);
    key(handles[0], "Home");
    expect(panels.getSizes()).toEqual([15, 55, 30]);
    key(handles[1], "End");
    expect(panels.getSizes()).toEqual([15, 65, 20]); // Preview stops at its min
    expect(handles[1].getAttribute("aria-valuetext")).toBe("Editor 65%, Preview 20%");
    key(handles[1], "End");
    expect(onChange).toHaveBeenCalledTimes(3); // no change, no call
    expect(panels.getSizes().reduce((a, b) => a + b, 0)).toBe(100);
  });
  it("keeps controlled sizes and works vertically", () => {
    const onChange = vi.fn();
    const panels = mount(ui.ResizablePanels({ orientation: "vertical", panels: [{ content: "a" }, { content: "b" }, { content: "c" }, { content: "d" }], sizes: [25, 25, 25, 25], onChange }));
    const handle = panels.querySelectorAll('[role="separator"]')[2];
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    key(handle, "ArrowDown");
    expect([onChange.mock.calls[0][0], panels.getSizes()]).toEqual([[25, 25, 27, 23], [25, 25, 25, 25]]);
    panels.setSizes([10, 20, 30, 40]);
    expect(panels.getSizes()).toEqual([10, 20, 30, 40]);
  });
});

describe("DataTable: column groups, pinned rows, aggregates, cell ranges", () => {
  const people = [
    { id: "a", name: "Ana", team: "Design", city: "Lisbon", hours: 30, rate: 80 },
    { id: "b", name: "Ben", team: "Platform", city: "Lagos", hours: 42, rate: 95 },
    { id: "c", name: "Chen", team: "Platform", city: "Taipei", hours: null, rate: 90 },
    { id: "d", name: "Dana", team: "Sales", city: "Austin", hours: 18, rate: "" },
    { id: "e", name: "Eli", team: "Design", city: "Leeds", hours: 25, rate: 70 },
  ];
  const columns = [
    { key: "name", header: "Name", sortable: true },
    { header: "Work", columns: [{ key: "team", header: "Team" }, { key: "hours", header: "Hours", aggregate: "sum" }] },
    { key: "rate", header: "Rate", aggregate: "avg", editable: true, editor: "number" },
    { key: "city", header: "City" },
  ];
  it("aggregates and flattens in the model", () => {
    const col = { key: "hours" };
    const { aggregate, flattenColumns } = models;
    expect(["sum", "avg", "min", "max", "count"].map((k) => aggregate(people, col, k))).toEqual([115, 28.75, 18, 42, 4]);
    expect(aggregate([{ x: "" }, { x: null }], { key: "x" }, "sum")).toBeNull();
    const flat = flattenColumns(columns);
    expect([flat.leaves.map((c) => c.key), flat.groupOf.get("hours").header, flat.groupOf.has("name")]).toEqual([["name", "team", "hours", "rate", "city"], "Work", false]);
  });
  it("renders one group row with spanning cells over the leaf headers", () => {
    const table = mount(ui.DataTable({ label: "People", columns, rows: people, selectable: "multiple" }));
    const group = table.querySelector(".vui-datatable__grouprow");
    expect(group.hidden).toBe(false);
    expect([...group.children].map((c) => [c.tagName, c.getAttribute("colspan"), c.textContent])).toEqual([["TD", "2", ""], ["TH", "2", "Work"], ["TD", "2", ""]]);
    expect(group.querySelector("th").getAttribute("scope")).toBe("colgroup");
    expect([...table.querySelectorAll("thead tr:last-child th[data-col]")].map((th) => th.dataset.col)).toEqual(["name", "team", "hours", "rate", "city"]);
    table.update({ columns: columns.filter((c) => !c.columns) });
    expect(table.querySelector(".vui-datatable__grouprow").hidden).toBe(true);
  });
  it("keeps pinned rows on every page, out of sorting, filtering, selection and the totals", () => {
    const table = mount(ui.DataTable({ label: "People", columns, rows: people, selectable: "multiple", pinnedRows: { top: ["d"], bottom: ["a"] }, defaultPageSize: 2, pageSizeOptions: [2, 10], defaultSort: { key: "name", direction: "desc" } }));
    const names = () => [...table.querySelectorAll("tbody tr[data-row-id]")].map((tr) => tr.dataset.rowId + (tr.dataset.pinned ? `:${tr.dataset.pinned}` : ""));
    expect(names()).toEqual(["d:top", "e", "c", "a:bottom"]);
    table.setState({ page: 2 });
    expect(names()).toEqual(["d:top", "b", "a:bottom"]);
    table.setState({ query: "zzz", page: 1 });
    expect(names()).toEqual(["d:top", "a:bottom"]);
    expect(table.querySelector('tr[data-pinned] input[data-part="select-row"]')).toBeNull();
    table.setState({ query: "" });
    table.querySelector("[data-part=select-all]").click();
    expect(table.getSelectedIds()).toEqual(["e", "c"]);
    // footer: hours over b, c, e (pinned a and d not counted): 42 + 25; rate avg over 95, 90, 70
    expect(table.querySelector('tfoot td[data-key="hours"] .vui-datatable__aggvalue').textContent).toBe("67");
    expect(table.querySelector('tfoot td[data-key="rate"] .vui-datatable__aggvalue').textContent).toBe("85");
    expect(table.querySelector("tfoot th[scope=row]").textContent).toBe("Total");
  });
  it("shows the same summaries on group rows", () => {
    const table = mount(ui.DataTable({ label: "People", columns, rows: people, groupBy: "team", defaultPageSize: 10 }));
    const design = table.querySelector('tr[data-group="Design"]');
    expect(design.querySelector('[data-key="hours"] .vui-datatable__aggvalue').textContent).toBe("55");
    expect(design.querySelector('[data-key="rate"] .vui-datatable__aggvalue').textContent).toBe("75");
    expect(design.firstElementChild.getAttribute("colspan")).toBe("2"); // name + team, up to the first summary
    expect(table.querySelector('tr[data-group="Sales"] [data-key="rate"] .vui-datatable__aggvalue').textContent).toBe(""); // empty skipped
    expect(table.querySelector('tfoot td[data-key="hours"] .vui-datatable__aggvalue').textContent).toBe("115");
  });
  it("selects a range with Shift+arrows, copies it as TSV and pastes into one editable cell", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const onCellEdit = vi.fn(() => true);
    const table = mount(ui.DataTable({ label: "People", columns, rows: people, cellNavigation: true, onCellEdit, defaultPageSize: 10 }));
    const cell = (id, key) => table.querySelector(`tr[data-row-id="${id}"] td[data-key="${key}"]`);
    cell("a", "team").focus();
    key(cell("a", "team"), "ArrowRight", { shiftKey: true });
    key(document.activeElement, "ArrowDown", { shiftKey: true });
    expect(document.activeElement).toBe(cell("b", "hours"));
    expect([...table.querySelectorAll("[data-in-range]")].map((td) => `${td.parentElement.dataset.rowId}.${td.dataset.key}`)).toEqual(["a.team", "a.hours", "b.team", "b.hours"]);
    expect(table.getCellRange()).toEqual({ rows: ["a", "b"], cols: ["team", "hours"] });
    key(document.activeElement, "c", { ctrlKey: true });
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith("Design\t30\r\nPlatform\t42");
    key(document.activeElement, "ArrowLeft");
    expect(table.querySelectorAll("[data-in-range]").length).toBe(0);
    const rate = cell("c", "rate");
    rate.focus();
    const paste = (target, text) => {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      event.clipboardData = { getData: () => text };
      target.dispatchEvent(event);
      return event;
    };
    expect(paste(rate, "88\t1\n2").defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(onCellEdit).toHaveBeenCalledWith(people[2], "rate", 88));
    await vi.waitFor(() => expect(table.querySelector('tr[data-row-id="c"] td[data-key="rate"]').textContent).toBe("88"));
    const name = cell("c", "name");
    name.focus();
    expect(paste(name, "X").defaultPrevented).toBe(false); // not editable: the browser's own paste
    paste(table.querySelector('tr[data-row-id="d"] td[data-key="rate"]'), "5"); // not focused: ignored
    paste(cell("b", "rate"), "x"); // not focused either
    expect(onCellEdit).toHaveBeenCalledTimes(1);
  });
});

describe("Message, Bubble, Attachment, Marker", () => {
  it("Message lays out author, time and content; strings stay text; groupMessages hides repeats", () => {
    const log = mount(h("div", {}));
    const at = new Date(Date.UTC(2026, 11, 18, 9, 30));
    log.append(
      ui.Message({ author: "Ana", avatar: ui.Avatar({ name: "Ana" }), time: at, children: ui.Bubble({ children: "<b>hi</b>" }) }),
      ui.Message({ author: "Ana", avatar: ui.Avatar({ name: "Ana" }), time: "09:31", children: "second" }),
      ui.Marker({ text: "Today" }),
      ui.Message({ author: "Ana", time: "09:40", children: "after a marker" }),
      ui.Message({ author: "You", align: "end", children: ui.Bubble({ variant: "primary", children: "ok" }), status: "Sent" }),
    );
    ui.groupMessages(log);
    const messages = [...log.querySelectorAll('[data-vui="message"]')];
    expect(messages.map((m) => m.dataset.continued)).toEqual(["false", "true", "false", "false"]);
    expect([messages[0].querySelector("time").getAttribute("datetime"), messages[0].getAttribute("aria-label").startsWith("Ana, "), messages[0].querySelector("b")]).toEqual([at.toISOString(), true, null]);
    expect([messages[3].dataset.align, messages[3].querySelector(".vui-message__status").textContent]).toEqual(["end", "Sent"]);
    messages[1].update({ author: "Ben" });
    ui.groupMessages(log);
    expect(messages[1].dataset.continued).toBe("false");
  });
  it("Bubble shows Show more only when the text overflows and toggles it", async () => {
    const bubble = mount(ui.Bubble({ children: "long text", lines: 2, reactions: [ui.Button({ label: "👍 2", size: "sm", variant: "ghost" })] }));
    const text = bubble.text;
    Object.defineProperty(text, "scrollHeight", { configurable: true, get: () => (bubble.dataset.collapsed === "true" ? 200 : 40) });
    Object.defineProperty(text, "clientHeight", { configurable: true, get: () => 40 });
    await Promise.resolve();
    const more = bubble.querySelector(".vui-bubble__more");
    expect([more.hidden, more.textContent, bubble.style.getPropertyValue("--vui-bubble-lines"), bubble.querySelectorAll(".vui-bubble__reactions button").length]).toEqual([false, "Show more", "2", 1]);
    more.click();
    expect([bubble.dataset.collapsed, more.getAttribute("aria-expanded"), more.textContent]).toEqual(["false", "true", "Show less"]);
    bubble.append(" and more");
    expect(text.textContent).toBe("long text and more");
  });
  it("Attachment previews only http(s) and blob images, shows progress and keeps actions as buttons", () => {
    const remove = vi.fn();
    const a = mount(ui.Attachment({ name: "plan.png", size: 245760, type: "image/png", url: "https://example.com/plan.png", progress: 40,
      actions: [ui.IconButton({ icon: "close", label: "Remove plan.png", onClick: remove })] }));
    expect([a.querySelector("img")?.getAttribute("src"), a.querySelector(".vui-attachment__detail").textContent, a.dataset.state]).toEqual(["https://example.com/plan.png", "240 KB · PNG", "uploading"]);
    expect(a.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("40");
    a.querySelector("button").click();
    expect(remove).toHaveBeenCalledTimes(1);
    a.update({ progress: null, url: "javascript:alert(1)" });
    expect([a.querySelector("img"), a.querySelector('[role="progressbar"]'), a.dataset.state]).toEqual([null, null, "ready"]);
    a.update({ url: "data:image/svg+xml;base64,PHN2Zz4=" });
    expect(a.querySelector("img")).toBeNull();
    a.update({ url: "blob:https://example.com/123" });
    expect(a.querySelector("img").getAttribute("src")).toBe("blob:https://example.com/123");
    a.update({ type: "application/pdf" });
    expect(a.querySelector("img")).toBeNull();
    a.update({ error: "Upload failed", progress: "indeterminate" });
    expect([a.dataset.state, a.querySelector('[role="alert"]').textContent]).toEqual(["error", "Upload failed"]);
  });
  it("Marker is a named separator or a status line", () => {
    const divider = mount(ui.Marker({ text: "Yesterday" }));
    expect([divider.getAttribute("role"), divider.getAttribute("aria-label"), divider.textContent]).toEqual(["separator", "Yesterday", "Yesterday"]);
    divider.update({ kind: "status", text: "Ana joined" });
    expect([divider.getAttribute("role"), divider.getAttribute("aria-label"), divider.getAttribute("aria-live")]).toEqual(["status", null, "polite"]);
  });
});

describe("MessageScroller", () => {
  const geometry = (viewport, content) => {
    Object.defineProperty(viewport, "clientHeight", { configurable: true, get: () => 40 });
    Object.defineProperty(viewport, "scrollHeight", { configurable: true, get: () => content.childElementCount * 40 });
  };
  it("is a labelled log that groups messages, counts new entries while detached and jumps back", async () => {
    const log = mount(ui.MessageScroller({ label: "Chat" }));
    geometry(log.viewport, log.content);
    expect([log.viewport.getAttribute("role"), log.viewport.getAttribute("aria-label"), log.isStuck()]).toEqual(["log", "Chat", true]);
    log.append(ui.Message({ author: "Ana", children: "1" }), ui.Message({ author: "Ana", children: "2" }), ui.Message({ author: "Ben", children: "3" }));
    await Promise.resolve();
    expect([...log.content.children].map((m) => m.dataset.continued)).toEqual(["false", "true", "false"]);
    expect(log.viewport.scrollTop).toBe(120); // jsdom does not clamp: scrolled to scrollHeight, stuck to the bottom
    log.viewport.scrollTop = 0;
    log.viewport.dispatchEvent(new Event("scroll"));
    expect(log.isStuck()).toBe(false);
    const jump = log.querySelector(".vui-scroller__jump");
    expect(jump.hidden).toBe(false);
    log.append(ui.Message({ author: "Ben", children: "4" }));
    await Promise.resolve();
    expect([log.viewport.scrollTop, jump.textContent]).toEqual([0, "Jump to latest1 new"]);
    jump.click();
    expect([log.isStuck(), log.viewport.scrollTop, jump.hidden]).toEqual([true, 160, true]);
  });
  it("prepends history without moving the view and asks for more at the top", async () => {
    const onReachStart = vi.fn();
    const log = mount(ui.MessageScroller({ label: "History", onReachStart, children: Array.from({ length: 5 }, (_, i) => ui.Message({ author: "A" + i, children: String(i) })) }));
    geometry(log.viewport, log.content);
    await Promise.resolve();
    log.viewport.scrollTop = 50;
    log.viewport.dispatchEvent(new Event("scroll"));
    expect(onReachStart).toHaveBeenCalledTimes(0);
    log.viewport.scrollTop = 10;
    log.viewport.dispatchEvent(new Event("scroll"));
    log.viewport.dispatchEvent(new Event("scroll"));
    expect(onReachStart).toHaveBeenCalledTimes(1);
    log.prepend(ui.Marker({ text: "Older" }), ui.Message({ author: "Z", children: "old" }));
    expect([log.viewport.scrollTop, log.content.firstElementChild.dataset.vui, log.viewport.hasAttribute("aria-busy")]).toEqual([90, "marker", false]);
    log.destroy();
  });
});

describe("Trace", () => {
  const steps = () => [
    { id: "plan", title: "Plan the change", status: "done", duration: "1.2 s", body: "Read 4 files." },
    { id: "edit", title: "Edit files", status: "running", steps: [{ title: "src/a.js", status: "done" }, { title: "src/b.js", status: "running" }] },
    { id: "test", title: "Run tests", status: "pending" },
  ];
  it("names each status in text, opens running and failed steps, toggles rows", () => {
    const onToggle = vi.fn();
    const trace = mount(ui.Trace({ steps: steps(), onToggle }));
    expect(trace.querySelector("ol").getAttribute("aria-label")).toBe("Agent steps");
    const heads = [...trace.querySelectorAll(":scope > ol > li > .vui-trace__head")];
    expect(heads.map((x) => [x.tagName, x.querySelector(".vui-trace__status").textContent, x.getAttribute("aria-expanded")])).toEqual([["BUTTON", "Done", "false"], ["BUTTON", "Running", "true"], ["DIV", "Pending", null]]);
    expect(trace.querySelectorAll('[data-depth="1"]').length).toBe(2);
    heads[0].click();
    expect([heads[0].getAttribute("aria-expanded"), document.getElementById(heads[0].getAttribute("aria-controls")).hidden, onToggle.mock.calls[0]]).toEqual(["true", false, ["plan", true]]);
    trace.setStep("test", { status: "error", body: "2 failed" });
    const test = trace.querySelector('[data-step="test"]');
    expect([test.tagName, test.getAttribute("aria-expanded"), test.querySelector(".vui-trace__status").textContent]).toEqual(["BUTTON", "true", "Failed"]);
    expect(trace.querySelector('[data-step="plan"]').getAttribute("aria-expanded")).toBe("true"); // kept across renders
    trace.collapseAll();
    expect(trace.querySelectorAll('button[aria-expanded="true"]').length).toBe(0);
  });
});

describe("QRCode", () => {
  const known = JSON.parse(readFileSync(resolve(process.cwd(), "tests/fixtures/qr-known.json"), "utf8"));
  it.each(known.codes.map((c) => [c.text.slice(0, 24), c]))("matches a known code module for module: %s", (_, code) => {
    const result = ui.encodeQR(code.text);
    expect(result.version).toBe(code.version);
    expect(result.size).toBe(code.version * 4 + 17);
    expect(result.modules.map((row) => row.map((b) => (b ? "1" : "0")).join(""))).toEqual(code.rows);
  });
  it("uses byte mode at level M up to version 6, with the function patterns in place", () => {
    expect([1, 2, 3, 4, 5, 6].map(ui.qrCapacity)).toEqual([14, 26, 42, 62, 84, 106]);
    expect(() => ui.encodeQR("x".repeat(107))).toThrow(RangeError);
    expect(ui.encodeQR("x".repeat(106)).version).toBe(6);
    expect(ui.encodeQR("ü".repeat(7)).version).toBe(1); // 14 UTF-8 bytes
    const { modules, size } = ui.encodeQR("https://example.com");
    const finder = (x0, y0) => [0, 1, 2, 3, 4, 5, 6].map((y) => [0, 1, 2, 3, 4, 5, 6].map((x) => (modules[y0 + y][x0 + x] ? 1 : 0)).join("")).join("/");
    const FINDER = "1111111/1000001/1011101/1011101/1011101/1000001/1111111";
    expect([finder(0, 0), finder(size - 7, 0), finder(0, size - 7)]).toEqual([FINDER, FINDER, FINDER]);
    expect(modules[size - 8][8]).toBe(true); // dark module
    expect(modules[6].slice(8, size - 8).map((b, i) => b === (i % 2 === 0)).every(Boolean)).toBe(true); // timing
  });
  it("draws SVG squares with a 4-module quiet zone; the label is the name, the drawing is hidden", () => {
    const qr = mount(ui.QRCode({ value: "HELLO WORLD", label: "QR code for HELLO WORLD", size: "8rem" }));
    const svgEl = qr.querySelector("svg");
    expect([qr.getAttribute("role"), qr.getAttribute("aria-label"), svgEl.getAttribute("aria-hidden"), svgEl.getAttribute("viewBox")]).toEqual(["img", "QR code for HELLO WORLD", "true", "0 0 29 29"]);
    const dark = (qr.querySelector(".vui-qr__dark").getAttribute("d").match(/M/g) ?? []).length;
    expect(dark).toBe(ui.encodeQR("HELLO WORLD").modules.flat().filter(Boolean).length);
    expect(qr.querySelector(".vui-qr__dark").getAttribute("d").startsWith("M4 4h1v1h-1z")).toBe(true);
    expect(qr.getInfo()).toMatchObject({ version: 1, size: 21 });
    qr.update({ value: "y".repeat(200) });
    expect([qr.dataset.error, qr.querySelector("svg"), qr.textContent, qr.getInfo()]).toEqual(["true", null, "Too long for a QR code", null]);
  });
});

describe("Questionnaire", () => {
  const questions = [
    { name: "role", label: "What is your role?", type: "single", required: true, options: [{ value: "dev", label: "Developer" }, { value: "design", label: "Designer" }] },
    { name: "tools", label: "Which do you use?", type: "multiple", options: [{ value: "vite", label: "Vite" }, { value: "tw", label: "Tailwind" }] },
    { name: "note", label: "Anything else?", type: "text", placeholder: "Optional" },
  ];
  it("walks through the questions with Back, Skip and Next, and refuses an empty required answer", async () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    const q = mount(ui.Questionnaire({ questions, onChange, onComplete }));
    const button = (name) => [...q.querySelectorAll(".vui-questions__nav button")].find((b) => b.textContent.trim() === name);
    const status = () => q.querySelector(".vui-questions__status").textContent;
    expect([status(), button("Back").disabled, button("Skip").hidden]).toEqual(["Question 1 of 3", true, true]);
    button("Next").click();
    expect([status(), q.querySelector('[role="alert"], .vui-field__error')?.textContent.length > 0]).toEqual(["Question 1 of 3", true]);
    q.querySelector('input[value="design"]').click();
    button("Next").click();
    expect([status(), button("Skip").hidden, q.getValue()]).toEqual(["Question 2 of 3", false, { role: "design" }]);
    button("Skip").click();
    expect([status(), Boolean(button("Finish")), button("Next")]).toEqual(["Question 3 of 3", true, undefined]);
    const input = q.querySelector("input");
    input.value = "Ship it";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    button("Back").click();
    expect([status(), q.getValue()]).toEqual(["Question 2 of 3", { role: "design", note: "Ship it" }]);
    q.querySelector('input[value="vite"]').click();
    button("Next").click();
    expect(q.querySelector("input").value).toBe("Ship it");
    button("Finish").click();
    expect([q.isDone(), status(), onComplete.mock.calls[0][0]]).toEqual([true, "All 3 questions done", { role: "design", tools: ["vite"], note: "Ship it" }]);
    expect([...q.querySelectorAll(".vui-questions__summary dd > span")].map((s) => s.textContent)).toEqual(["Designer", "Vite", "Ship it"]);
    expect(onChange).toHaveBeenLastCalledWith({ role: "design", tools: ["vite"], note: "Ship it" });
    q.querySelectorAll(".vui-questions__summary button")[1].click();
    expect([q.isDone(), status()]).toEqual([false, "Question 2 of 3"]);
  });
});

describe("phase 11 motion", () => {
  it("BorderTrace draws a dashed stroke (and an optional glow stroke) over its content", () => {
    const frame = mount(ui.BorderTrace({ children: h("p", {}, "Live"), length: 0.3, glow: true, width: 2 }));
    const [glow, run] = frame.querySelectorAll("rect");
    expect([frame.querySelector("svg").getAttribute("aria-hidden"), run.getAttribute("stroke-dasharray"), run.getAttribute("stroke-width"), glow.getAttribute("stroke-width"), glow.style.display]).toEqual(["true", "0.3 0.7", "2", "10", ""]);
    expect(frame.content.textContent).toBe("Live");
    frame.update({ glow: false });
    expect(glow.style.display).toBe("none");
    frame.destroy();
  });
  it("TextSwap shows one word, lists all of them for assistive tech and cycles without a live region", () => {
    vi.useFakeTimers();
    const swap = mount(ui.TextSwap({ words: ["forms", "tables", "editors"], interval: 2000 }));
    expect([swap.querySelector(".vui-text-swap__word").textContent, swap.querySelector(".ui\\:sr-only").textContent, swap.querySelector("[aria-live]")]).toEqual(["forms", "forms, tables, or editors", null]);
    expect(swap.querySelector(".vui-text-swap__visual").getAttribute("aria-hidden")).toBe("true");
    vi.advanceTimersByTime(2000);
    expect([swap.getIndex(), swap.querySelector(".vui-text-swap__word").textContent]).toEqual([1, "tables"]);
    swap.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(4000);
    expect(swap.getIndex()).toBe(1); // held while pointed at
    swap.destroy();
  });
  it("Lens moves with the arrow keys, hides on Escape and refuses unsafe sources", () => {
    const lens = mount(ui.Lens({ src: "/img/board.png", alt: "Circuit board", zoom: 3, size: 100 }));
    Object.defineProperty(lens.image, "clientWidth", { configurable: true, get: () => 400 });
    Object.defineProperty(lens.image, "clientHeight", { configurable: true, get: () => 300 });
    const disc = lens.querySelector(".vui-lens__disc");
    expect([lens.getAttribute("aria-label"), lens.tabIndex, disc.hidden, lens.querySelector(".vui-lens__copy").getAttribute("alt")]).toEqual(["Magnifier: Circuit board", 0, true, ""]);
    lens.focus();
    expect([disc.hidden, disc.style.transform]).toEqual([false, "translate(150px, 100px)"]);
    key(lens, "ArrowRight", { shiftKey: true });
    expect(disc.style.transform).toBe("translate(190px, 100px)");
    expect(lens.querySelector(".vui-lens__copy").style.transform).toBe("translate(-670px, -400px) scale(3)");
    key(lens, "Escape");
    expect(disc.hidden).toBe(true);
    const bad = mount(ui.Lens({ src: "javascript:alert(1)", alt: "x" }));
    expect(bad.querySelector("img").getAttribute("src")).toBeNull();
  });
  it("CardStack keeps off-stage cards hidden, moves with buttons and arrows, and says where you are", async () => {
    const onChange = vi.fn();
    const stack = mount(ui.CardStack({ label: "Tips", cards: ["One", "Two", h("b", {}, "Three")], onChange }));
    const [prev, next] = stack.querySelectorAll(".vui-card-stack__button");
    const visible = () => stack.panels.map((p) => !p.hidden);
    expect([visible(), prev.disabled, stack.querySelector(".vui-card-stack__status").textContent, stack.dataset.behind]).toEqual([[true, false, false], true, "1 of 3", "2"]);
    next.click();
    expect(visible()).toEqual([true, true, false]); // the old card stays up while it leaves
    await Promise.resolve();
    await Promise.resolve();
    expect([visible(), onChange.mock.calls[0][0], stack.dataset.behind]).toEqual([[false, true, false], 1, "1"]);
    key(stack, "End");
    expect([stack.getIndex(), next.disabled, stack.panels.length, stack.querySelectorAll(".vui-card-stack__card").length]).toEqual([2, true, 3, 3]);
    key(stack, "ArrowLeft");
    expect(stack.getIndex()).toBe(1);
  });
  it("ScrollRail tracks the scroll position of its target", async () => {
    const box = mount(h("div", {}, h("div", {})));
    Object.defineProperty(box, "scrollHeight", { configurable: true, get: () => 1000 });
    Object.defineProperty(box, "clientHeight", { configurable: true, get: () => 200 });
    const rail = mount(ui.ScrollRail({ target: box }));
    expect([rail.getAttribute("aria-hidden"), rail.getProgress(), rail.dataset.scrollable]).toEqual(["true", 0, "true"]);
    box.scrollTop = 400;
    rail.refresh();
    expect([rail.getProgress(), rail.style.getPropertyValue("--vui-rail-progress")]).toEqual([0.5, "0.5"]);
    rail.destroy();
  });
});

describe("DataTable paste from spreadsheets", () => {
  it("takes the first cell of Excel / Sheets clipboard text", () => {
    const { firstPastedCell } = models;
    expect(["42\r\n", "a\tb\r\nc\td\r\n", '"two\nlines"\tx\r\n', '"say ""hi"""\r\n', '"open quote', "plain"].map(firstPastedCell))
      .toEqual(["42", "a", "two\nlines", 'say "hi"', '"open quote', "plain"]);
  });
  it("reads numbers written with either decimal separator", () => {
    const { parseNumberText } = models;
    expect(["1,234.5", "1.234,5", "1 234,5", "1,234", "1.234.567", "1.5", "12,75", "-3", "+7", "12.5 %", "\u00a01\u202f000", "abc", "", "1,2,3"].map(parseNumberText))
      .toEqual([1234.5, 1234.5, 1234.5, 1234, 1234567, 1.5, 12.75, -3, 7, 12.5, 1000, NaN, NaN, NaN]);
  });
  it("pastes a German-formatted number from Excel into a number cell", async () => {
    const onCellEdit = vi.fn(() => true);
    const rows = [{ id: 1, sku: "A", price: 9.5 }];
    const table = mount(ui.DataTable({ label: "Stock", rows, cellNavigation: true, onCellEdit, columns: [{ key: "sku", header: "SKU" }, { key: "price", header: "Price", editable: true, editor: "number" }] }));
    const cell = table.querySelector('td[data-key="price"]');
    cell.focus();
    const event = new Event("paste", { bubbles: true, cancelable: true });
    event.clipboardData = { getData: () => "1.299,90\r\n" };
    cell.dispatchEvent(event);
    await vi.waitFor(() => expect(onCellEdit).toHaveBeenCalledWith(rows[0], "price", 1299.9));
  });
});
