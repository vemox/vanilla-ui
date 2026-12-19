import { describe, expect, it, vi } from "vitest";
import { DateInput, DateTimeInput, EmailInput, Input, NumberInput, PasswordInput, SearchInput, Textarea, TimeInput, UrlInput, validateForm, validators } from "../src/index.js";
import { __resetWarningsForTests } from "../src/core/events.js";

const mount = (el) => document.body.appendChild(el);
const type = (c, text) => { c.control.value = text; c.control.dispatchEvent(new Event("input", { bubbles: true })); };
const blur = (c) => c.control.dispatchEvent(new Event("blur"));
const msg = (el) => document.getElementById(el.getAttribute("aria-describedby"))?.textContent;

describe("Input structure and accessibility", () => {
  it("associates the label, description and error with the control", () => {
    const i = mount(Input({ label: "Name", description: "Your full name", error: "Required" }));
    expect(i.querySelector("label").htmlFor).toBe(i.control.id);
    const ids = i.control.getAttribute("aria-describedby").split(" ");
    expect(document.getElementById(ids[0]).textContent).toBe("Your full name");
    expect(document.getElementById(ids[1]).textContent).toBe("Required");
    expect(i.control.getAttribute("aria-invalid")).toBe("true");
  });
  it("omits aria-describedby and aria-invalid when there is nothing to describe; required shows a decorative asterisk", () => {
    const i = Input({ label: "Name", required: true });
    expect([i.control.hasAttribute("aria-describedby"), i.control.hasAttribute("aria-invalid"), i.control.required]).toEqual([false, false, true]);
    expect(i.querySelector("label [aria-hidden='true']").textContent).toBe("*");
  });
  it("warns when there is no accessible name; ariaLabel satisfies it", () => {
    __resetWarningsForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    Input({ placeholder: "only a placeholder" });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockClear();
    expect(Input({ ariaLabel: "Search" }).control.getAttribute("aria-label")).toBe("Search");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
  it("passes name/placeholder/autocomplete through; disabled and readOnly are distinct; rejects unsupported types; typed variants set the native type", () => {
    const i = Input({ label: "x", name: "email", placeholder: "p", autocomplete: "email", disabled: true });
    expect([i.control.name, i.control.placeholder, i.control.autocomplete, i.control.disabled]).toEqual(["email", "p", "email", true]);
    const r = Input({ label: "x", readOnly: true, defaultValue: "v" });
    expect([r.control.readOnly, r.control.disabled]).toEqual([true, false]);
    expect(() => Input({ label: "x", type: "checkbox" })).toThrow(/unsupported/);
    const t = (f) => f({ label: "x" }).control.type;
    expect([t(EmailInput), t(PasswordInput), t(SearchInput), t(NumberInput), t(UrlInput), t(DateInput), t(TimeInput), t(DateTimeInput)]).toEqual(["email", "password", "search", "number", "url", "date", "time", "datetime-local"]);
  });
});

describe("Input values: uncontrolled, controlled, programmatic", () => {
  it("uncontrolled: defaultValue, typing updates getValue and fires onInput each keystroke; onChange fires on the native change event", () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const i = mount(Input({ label: "x", defaultValue: "ab", onInput, onChange }));
    expect(i.getValue()).toBe("ab");
    type(i, "abc");
    expect(i.getValue()).toBe("abc");
    expect(onInput).toHaveBeenCalledWith("abc", expect.any(Event));
    i.control.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith("abc", expect.any(Event));
  });
  it("controlled: the DOM reverts unless the app accepts the change via setValue (it may transform it)", () => {
    const i = mount(Input({ label: "x", value: "fixed", onInput: () => {} }));
    type(i, "hacked");
    expect([i.control.value, i.getValue()]).toEqual(["fixed", "fixed"]);
    const upper = mount(Input({ label: "x", value: "", onInput: (v) => upper.setValue(v.toUpperCase()) }));
    type(upper, "abc");
    expect([upper.control.value, upper.getValue()]).toEqual(["ABC", "ABC"]);
  });
  it("setValue works in both modes, coerces null to '' and fires no callbacks; update() patches options and value; reset restores", () => {
    const onInput = vi.fn();
    const i = mount(Input({ label: "Old", defaultValue: "a", onInput, required: true }));
    i.setValue("b");
    expect(i.control.value).toBe("b");
    i.setValue(null);
    expect(i.control.value).toBe("");
    expect(onInput).not.toHaveBeenCalled();
    i.update({ label: "New", description: "help", disabled: true, placeholder: "ph", value: 5 });
    expect([i.querySelector("label").textContent.replace("*", ""), i.control.disabled, i.control.placeholder, i.getValue()]).toEqual(["New", true, "ph", "5"]);
    i.update({ disabled: false });
    type(i, "");
    i.validate();
    expect(i.control.getAttribute("aria-invalid")).toBe("true");
    i.reset();
    expect([i.control.value, i.control.hasAttribute("aria-invalid")]).toEqual(["a", false]);
  });
  it("participates in native FormData by name", () => {
    const form = mount(document.createElement("form"));
    form.append(Input({ label: "A", name: "a", defaultValue: "1" }), Input({ label: "B", name: "b", defaultValue: "2" }));
    expect(Object.fromEntries(new FormData(form))).toEqual({ a: "1", b: "2" });
  });
});

describe("Input validation", () => {
  it("validates on blur by default, then re-validates on every input once an error is visible", () => {
    const i = mount(Input({ label: "x", required: true }));
    type(i, "");
    expect(i.control.hasAttribute("aria-invalid")).toBe(false);
    blur(i);
    expect(i.control.getAttribute("aria-invalid")).toBe("true");
    expect(i.querySelector("[aria-live]").textContent).toMatch(/required/i);
    type(i, "ok");
    expect(i.control.hasAttribute("aria-invalid")).toBe(false);
  });
  it("validateOn 'input' validates every keystroke; 'submit' never on blur", () => {
    const a = mount(Input({ label: "x", minLength: 3, validateOn: "input" }));
    type(a, "ab");
    expect(a.control.getAttribute("aria-invalid")).toBe("true");
    const b = mount(Input({ label: "x", required: true, validateOn: "submit" }));
    blur(b);
    expect(b.control.hasAttribute("aria-invalid")).toBe(false);
    expect(b.validate()).toBe(false);
  });
  it("built-in rules: required, minLength, maxLength, email, url, pattern, number range; optional empty fields skip format rules", () => {
    expect(Input({ label: "x", required: true }).validate()).toBe(false);
    expect(Input({ label: "x", minLength: 3, defaultValue: "ab" }).validate()).toBe(false);
    expect(Input({ label: "x", maxLength: 3, defaultValue: "abcd" }).validate()).toBe(false);
    expect(EmailInput({ label: "x", defaultValue: "nope" }).validate()).toBe(false);
    expect(EmailInput({ label: "x", defaultValue: "a@b.co" }).validate()).toBe(true);
    expect(EmailInput({ label: "x" }).validate()).toBe(true);
    expect(UrlInput({ label: "x", defaultValue: "javascript:alert(1)" }).validate()).toBe(false);
    expect(Input({ label: "x", pattern: "[A-Z]{2}", defaultValue: "AB" }).validate()).toBe(true);
    expect(Input({ label: "x", pattern: "[A-Z]{2}", defaultValue: "ABC" }).validate()).toBe(false);
    expect(NumberInput({ label: "x", min: 1, max: 10, defaultValue: "11" }).validate()).toBe(false);
    expect(NumberInput({ label: "x", min: 1, max: 10, defaultValue: "5" }).validate()).toBe(true);
  });
  it("custom rules run after built-ins; setError shows a server message that clears on the next edit; getNumber never returns NaN", () => {
    const i = mount(Input({ label: "x", defaultValue: "bob", rules: [validators.custom((v) => v !== "bob", "Taken")] }));
    expect(i.validate()).toBe(false);
    expect(i.querySelector("[aria-live]").textContent).toBe("Taken");
    const j = mount(Input({ label: "x", defaultValue: "a" }));
    j.setError("Already registered");
    expect(j.control.getAttribute("aria-invalid")).toBe("true");
    type(j, "b");
    expect(j.control.hasAttribute("aria-invalid")).toBe(false);
    const n = NumberInput({ label: "x", defaultValue: "12.5" });
    expect(n.getNumber()).toBe(12.5);
    n.setValue("");
    expect(n.getNumber()).toBeNull();
  });
  it("validateForm validates all inputs and returns the invalid ones", () => {
    const form = mount(document.createElement("form"));
    const [a, b, c] = [Input({ label: "A", required: true }), Input({ label: "B", defaultValue: "ok", required: true }), EmailInput({ label: "C", defaultValue: "bad" })];
    form.append(a, b, c);
    const res = validateForm(form);
    expect([res.valid, res.invalid]).toEqual([false, [a, c]]);
  });
});

describe("Input adornments, Textarea and native date/time types", () => {
  it("prefix/suffix render; clearable button appears only with a value, clears, fires callbacks and refocuses", () => {
    const i = Input({ label: "Price", prefix: "$", suffix: "USD" });
    expect(i.textContent).toContain("$");
    expect(i.textContent).toContain("USD");
    const onInput = vi.fn();
    const onChange = vi.fn();
    const s = mount(SearchInput({ label: "Search", onInput, onChange }));
    const clear = s.querySelector("button[aria-label='Clear']");
    expect(clear.hidden).toBe(true);
    type(s, "abc");
    expect(clear.hidden).toBe(false);
    clear.click();
    expect([s.control.value, s.getValue(), document.activeElement === s.control, clear.hidden]).toEqual(["", "", true, true]);
    expect(onInput).toHaveBeenLastCalledWith("", expect.any(Event));
    expect(onChange).toHaveBeenLastCalledWith("", expect.any(Event));
  });
  it("password reveal toggles type and its accessible name; the character counter follows the length", () => {
    const p = mount(PasswordInput({ label: "Password" }));
    const toggle = p.querySelector("button");
    expect([p.control.type, toggle.getAttribute("aria-label")]).toEqual(["password", "Show password"]);
    toggle.click();
    expect([p.control.type, toggle.getAttribute("aria-label")]).toEqual(["text", "Hide password"]);
    const c = mount(Input({ label: "Bio", maxLength: 10, showCounter: true, defaultValue: "abc" }));
    expect(c.textContent).toContain("3/10");
    type(c, "abcde");
    expect(c.textContent).toContain("5/10");
  });
  it("Textarea is a native textarea with rows and the Input API", () => {
    const t = mount(Textarea({ label: "Notes", rows: 5, required: true }));
    expect([t.control.tagName, t.control.getAttribute("rows"), t.validate()]).toEqual(["TEXTAREA", "5", false]);
    t.setValue("hi");
    expect(t.validate()).toBe(true);
  });
  it("date inputs: ISO min/max validate typed values inclusively with messages naming the kind of value; bad input is reported as an invalid date", () => {
    const d = mount(DateInput({ label: "d", min: "2026-10-10", max: "2026-10-20", defaultValue: "2026-10-09" }));
    expect(d.validate()).toBe(false);
    expect(msg(d.control)).toBe("Choose a date on or after 2026-10-10.");
    for (const [value, valid] of [["2026-10-10", true], ["2026-10-20", true], ["2026-10-21", false], ["", true]]) { d.setValue(value); expect(d.validate()).toBe(valid); }
    const t = mount(TimeInput({ label: "t", min: "09:00", max: "17:00", defaultValue: "08:59" }));
    expect(t.validate()).toBe(false);
    t.setValue("17:00");
    expect(t.validate()).toBe(true);
    const dt = mount(DateTimeInput({ label: "dt", max: "2026-10-29T12:00", defaultValue: "2026-10-29T12:01" }));
    dt.validate();
    expect(msg(dt.control)).toBe("Choose a date and time on or before 2026-10-29T12:00.");
    const bad = mount(DateInput({ label: "d" }));
    Object.defineProperty(bad.control, "validity", { value: { badInput: true }, configurable: true });
    bad.validate();
    expect(msg(bad.control)).toBe("Enter a valid date.");
    const req = mount(DateInput({ label: "d", required: true }));
    req.setValue("2026-02-30");
    expect(req.control.value).toBe("");
  });
  it("destroy removes the element and detaches handlers", () => {
    const onInput = vi.fn();
    const i = mount(Input({ label: "x", onInput }));
    i.destroy();
    type(i, "a");
    expect([i.isConnected, onInput.mock.calls.length]).toEqual([false, 0]);
  });
});
