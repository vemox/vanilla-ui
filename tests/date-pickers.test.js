import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorInput, DatePicker, DateRangePicker, TimePicker, normalizeHex, validateForm } from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const NOW = { today: "2026-10-29", locale: "en-US" };
const msg = (el) => document.getElementById(el.getAttribute("aria-describedby"))?.textContent;
// closed pickers keep a hidden panel in the document: only the OPEN one counts
const panel = () => [...document.querySelectorAll("[role=dialog]")].find((p) => !p.hidden) ?? null;
const anyPanel = () => document.querySelector("[role=dialog]");
const dayBtn = (iso) => panel()?.querySelector(`button[data-date="${iso}"]`) ?? null;
const trigger = (root) => root.querySelector("button[aria-haspopup=dialog]");
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  expect(layerCount()).toBe(0);
});

describe("DatePicker", () => {
  const picker = (o = {}) => mount(DatePicker({ label: "Birthday", ...NOW, ...o }));
  it("is a native date input with a named calendar button; the label is associated", () => {
    const p = picker({ name: "dob" });
    expect([p.control.type, p.control.name, p.querySelector("label").htmlFor === p.control.id, trigger(p).getAttribute("aria-label"), trigger(p).getAttribute("aria-expanded"), panel()]).toEqual(["date", "dob", true, "Choose date", "false", null]);
  });
  it("hides the browser's own picker indicator (our button replaces it), for DatePicker and both range inputs", () => {
    expect(picker().control.hasAttribute("data-hide-picker")).toBe(true);
    const r = mount(DateRangePicker({ label: "Stay", ...NOW }));
    expect([...r.querySelectorAll("input[type=date]")].every((i) => i.hasAttribute("data-hide-picker"))).toBe(true);
    expect(trigger(r).closest("[data-vui=input]").querySelector("label").textContent).toBe("End date"); // the range's calendar button sits inside the END field
  });
  it("opens a calendar dialog on the input's month with the selected day focused; with no value it opens on today", () => {
    const p = picker({ defaultValue: "2027-02-14" });
    trigger(p).click();
    expect([panel().getAttribute("aria-label"), panel().querySelector("h2").textContent, document.activeElement.dataset.date, dayBtn("2027-02-14").dataset.selected]).toEqual(["Choose date", "February 2027", "2027-02-14", "true"]);
    p.closeCalendar();
    const empty = picker();
    trigger(empty).click();
    expect([panel().querySelector("h2").textContent, document.activeElement.dataset.date]).toEqual(["October 2026", "2026-10-29"]);
  });
  it("choosing a day fires the SAME input/change events as typing, sets the value, closes the popover and returns focus to the button", () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const p = picker({ onInput, onChange });
    trigger(p).click();
    dayBtn("2026-10-15").click();
    expect([p.getValue(), p.control.value, panel(), trigger(p).getAttribute("aria-expanded"), document.activeElement === trigger(p)]).toEqual(["2026-10-15", "2026-10-15", null, "false", true]);
    expect(onInput).toHaveBeenCalledWith("2026-10-15", expect.any(Event));
    expect(onChange).toHaveBeenCalledWith("2026-10-15", expect.any(Event));
  });
  it("typing while the calendar is open moves its selection; an unparseable value clears it", () => {
    const p = picker();
    trigger(p).click();
    p.control.value = "2026-10-03";
    p.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect(dayBtn("2026-10-03").dataset.selected).toBe("true");
    p.control.value = "";
    p.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelector("[role=dialog] [data-selected=true]")).toBeNull();
  });
  it("min/max, disabled dates and the predicate disable days and clicks on them do nothing; typed values are validated", () => {
    const onChange = vi.fn();
    const p = picker({ min: "2026-10-10", max: "2026-10-20", disabledDates: ["2026-10-15"], isDateDisabled: (iso) => iso.endsWith("-18"), onChange });
    trigger(p).click();
    for (const iso of ["2026-10-09", "2026-10-21", "2026-10-15", "2026-10-18"]) { expect(dayBtn(iso).getAttribute("aria-disabled")).toBe("true"); dayBtn(iso).click(); }
    expect([onChange.mock.calls.length, panel() !== null]).toEqual([0, true]);
    p.closeCalendar();
    p.setValue("2026-10-25");
    expect([p.validate(), msg(p.control)]).toEqual([false, "Choose a date on or before 2026-10-20."]);
  });
  it("controlled: choosing REPORTS THE PICKED DAY to onChange (not the reverted value), the control reverts unless the app accepts it, and the calendar reflects the field", () => {
    const onChange = vi.fn();
    const p = picker({ value: "2026-10-01", onChange });
    trigger(p).click();
    dayBtn("2026-10-20").click();
    expect([onChange.mock.calls[0][0], p.control.value]).toEqual(["2026-10-20", "2026-10-01"]);
    trigger(p).click();
    expect(dayBtn("2026-10-01").dataset.selected).toBe("true");
    p.closeCalendar();
    const accepted = picker({ value: "", onInput: (v) => accepted.setValue(v) });
    trigger(accepted).click();
    dayBtn("2026-10-20").click();
    expect(accepted.control.value).toBe("2026-10-20");
  });
  it("submits through a plain form and works with validateForm; Escape closes and returns focus; destroy removes everything", () => {
    const form = mount(document.createElement("form"));
    const p = DatePicker({ label: "When", name: "when", required: true, ...NOW });
    form.append(p);
    expect(validateForm(form).invalid).toEqual([p]);
    trigger(p).click();
    dayBtn("2026-10-12").click();
    expect([new FormData(form).get("when"), validateForm(form).valid]).toEqual(["2026-10-12", true]);
    trigger(p).click();
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect([panel(), document.activeElement === trigger(p)]).toEqual([null, true]);
    p.openCalendar();
    p.destroy();
    expect([anyPanel(), p.isConnected]).toEqual([null, false]);
  });
});

describe("DateRangePicker", () => {
  const range = (o = {}) => mount(DateRangePicker({ label: "Stay", ...NOW, ...o }));
  const inputs = (r) => [...r.querySelectorAll("input[type=date]")];
  it("is a labelled group with two labelled native date inputs, named for form submission", () => {
    const r = range({ name: "stay" });
    const [s, e] = inputs(r);
    expect([r.tagName, r.querySelector("legend").textContent, s.name, e.name, trigger(r).getAttribute("aria-label")]).toEqual(["FIELDSET", "Stay", "stay-start", "stay-end", "Choose date range"]);
    expect([...r.querySelectorAll("label")].map((l) => l.textContent)).toEqual(["Start date", "End date"]);
  });
  it("defaultValue fills the inputs; typing updates getValue and fires onChange with the range", () => {
    const onChange = vi.fn();
    const r = range({ defaultValue: { start: "2026-10-10", end: "2026-10-14" }, onChange });
    const [s, e] = inputs(r);
    expect([s.value, e.value, r.getValue()]).toEqual(["2026-10-10", "2026-10-14", { start: "2026-10-10", end: "2026-10-14" }]);
    e.value = "2026-10-20";
    e.dispatchEvent(new Event("input", { bubbles: true }));
    expect([r.getValue().end, onChange.mock.calls.at(-1)[0]]).toEqual(["2026-10-20", { start: "2026-10-10", end: "2026-10-20" }]);
  });
  it("an end before the start is an error on the END input; fixing it clears the error", () => {
    const r = range({ defaultValue: { start: "2026-10-10", end: "2026-10-14" } });
    const [s, e] = inputs(r);
    e.value = "2026-10-05";
    e.dispatchEvent(new Event("input", { bubbles: true }));
    expect([e.getAttribute("aria-invalid"), msg(e), r.isValid()]).toEqual(["true", "The end date must be on or after the start date.", false]);
    s.value = "2026-10-01";
    s.dispatchEvent(new Event("input", { bubbles: true }));
    expect([e.hasAttribute("aria-invalid"), r.validate()]).toEqual([false, true]);
  });
  it("calendar flow: first click sets the start, the second completes the range and closes; an earlier second click swaps", () => {
    const onChange = vi.fn();
    const r = range({ onChange });
    const [s, e] = inputs(r);
    trigger(r).click();
    dayBtn("2026-10-15").click();
    expect([s.value, e.value, panel() !== null]).toEqual(["2026-10-15", "", true]);
    dayBtn("2026-10-10").click();
    expect([s.value, e.value, panel(), onChange.mock.calls.at(-1)[0]]).toEqual(["2026-10-10", "2026-10-15", null, { start: "2026-10-10", end: "2026-10-15" }]);
    trigger(r).click();
    expect(dayBtn("2026-10-12").dataset.inRange).toBe("true");
  });
  it("controlled: calendar picks only report until the app calls setValue; setValue clears a stale error so a fixed range validates", () => {
    const onChange = vi.fn();
    const c = range({ value: { start: "", end: "" }, onChange });
    trigger(c).click();
    dayBtn("2026-10-15").click();
    expect([onChange.mock.calls[0][0], inputs(c)[0].value, c.getValue()]).toEqual([{ start: "2026-10-15", end: "" }, "", { start: "", end: "" }]);
    c.setValue({ start: "2026-10-15", end: "2026-10-16" });
    expect([inputs(c)[0].value, inputs(c)[1].value]).toEqual(["2026-10-15", "2026-10-16"]);
    c.popover.close(); // a half-picked range leaves the popover open: close it so the next picker's panel is the open one
    const r = range({ minLength: 3, maxLength: 5, min: "2026-10-01", max: "2026-10-31", defaultValue: { start: "2026-10-10", end: "2026-10-11" } });
    expect([r.validate(), msg(inputs(r)[1])]).toEqual([false, "Choose at least 3 days."]);
    r.setValue({ start: "2026-10-10", end: "2026-10-20" });
    expect([r.validate(), msg(inputs(r)[1])]).toEqual([false, "Choose at most 5 days."]);
    r.setValue({ start: "2026-10-10", end: "2026-10-12" });
    expect(r.validate()).toBe(true); // the previous error must not survive a programmatic fix
    trigger(r).click();
    expect(dayBtn("2026-09-30").getAttribute("aria-disabled")).toBe("true");
  });
  it("required validates both inputs; reset restores the default; setError/clearError use the end input; submits both values in a form; destroy cleans up", () => {
    const r = range({ required: true, defaultValue: { start: "2026-10-10", end: "" } });
    expect([r.validate(), inputs(r)[1].getAttribute("aria-invalid")]).toEqual([false, "true"]);
    r.setValue({ start: "2026-10-10", end: "2026-10-12" });
    expect(r.validate()).toBe(true);
    r.setError("Dates unavailable");
    expect([msg(inputs(r)[1]), r.isValid()]).toEqual(["Dates unavailable", false]);
    r.clearError();
    r.reset();
    expect(r.getValue()).toEqual({ start: "2026-10-10", end: "" });
    const form = mount(document.createElement("form"));
    form.append(DateRangePicker({ label: "Stay", name: "stay", defaultValue: { start: "2026-10-10", end: "2026-10-14" } }));
    expect(Object.fromEntries(new FormData(form))).toEqual({ "stay-start": "2026-10-10", "stay-end": "2026-10-14" });
    trigger(r).click();
    r.destroy();
    expect([anyPanel(), r.isConnected]).toEqual([null, false]);
  });
});

describe("TimePicker", () => {
  const time = (o = {}) => mount(TimePicker({ label: "Start time", locale: "en-US", ...o }));
  const opts = (t) => [...t.control.options].map((o) => [o.value, o.textContent.replace(/\s/g, " ")]);
  it("lists times at the step inside min/max with locale-formatted labels and a 24-hour value", () => {
    expect(opts(time({ step: 60, min: "09:00", max: "12:00", hour12: true }))).toEqual([["", "Select time"], ["09:00", "9:00 AM"], ["10:00", "10:00 AM"], ["11:00", "11:00 AM"], ["12:00", "12:00 PM"]]);
    expect(opts(time({ step: 60, min: "13:00", max: "14:00", locale: "de-DE" })).slice(1)).toEqual([["13:00", "13:00"], ["14:00", "14:00"]]);
    expect(opts(time({ step: 720, hour12: false })).slice(1)).toEqual([["00:00", "00:00"], ["12:00", "12:00"]]);
    // forcing 24-hour display must still zero-pad, in every locale (it gave "0:30" for de-DE before)
    expect(opts(time({ step: 30, max: "09:30", hour12: false, locale: "de-DE" })).slice(1).map(([, label]) => label)).toEqual(["00:00", "00:30", "01:00", "01:30", "02:00", "02:30", "03:00", "03:30", "04:00", "04:30", "05:00", "05:30", "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "09:30"]);
  });
  it("is a native select with the shared field API: value, onChange, required, reset", () => {
    const onChange = vi.fn();
    const t = time({ step: 30, defaultValue: "09:30", onChange, required: true });
    expect([t.control.tagName, t.getValue()]).toEqual(["SELECT", "09:30"]);
    t.control.value = "10:00";
    t.control.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith("10:00", expect.any(Event));
    t.reset();
    expect(t.getValue()).toBe("09:30");
    const empty = time({ required: true });
    expect(empty.validate()).toBe(false);
    empty.setValue("08:00");
    expect(empty.validate()).toBe(true);
  });
  it("keeps a current value that is not on the step instead of dropping it; rejects malformed values; update({ step, min, max }) rebuilds and keeps the selection", () => {
    const t = time({ step: 30, defaultValue: "09:10" });
    expect([t.getValue(), opts(t).some(([v]) => v === "09:10")]).toEqual(["09:10", true]);
    expect(opts(t).map(([v]) => v)).toEqual(opts(t).map(([v]) => v).slice().sort());
    expect(() => TimePicker({ label: "x", defaultValue: "9am" })).toThrow(/HH:MM/);
    const u = time({ step: 60, defaultValue: "10:00" });
    u.update({ step: 15, min: "10:00", max: "11:00" });
    expect([opts(u).slice(1).map(([v]) => v), u.getValue()]).toEqual([["10:00", "10:15", "10:30", "10:45", "11:00"], "10:00"]);
  });
});

describe("ColorInput", () => {
  const color = (o = {}) => mount(ColorInput({ label: "Brand colour", ...o }));
  it("normalizeHex accepts #abc, abc, #AABBCC and aabbcc, and rejects everything else", () => {
    expect([normalizeHex("#abc"), normalizeHex("ABC"), normalizeHex("#AABBCC"), normalizeHex(" aabbcc ")]).toEqual(["#aabbcc", "#aabbcc", "#aabbcc", "#aabbcc"]);
    for (const bad of ["", "#ab", "#abcd", "#12345", "#1234567", "red", "#ggg", null, undefined]) expect(normalizeHex(bad)).toBeNull();
  });
  it("has a labelled hex field (named for forms), a named native picker, and starts empty unless given a value", () => {
    const c = color({ name: "brand" });
    expect([c.control.name, c.querySelector("label").htmlFor === c.control.id, c.picker.type, c.picker.getAttribute("aria-label"), c.getValue(), c.control.value]).toEqual(["brand", true, "color", "Brand colour colour picker", "", ""]);
    expect(color({ defaultValue: "#ABC" }).getValue()).toBe("#aabbcc");
  });
  it("picking with the native control updates the hex text and fires onInput/onChange in lower case", () => {
    const [onInput, onChange] = [vi.fn(), vi.fn()];
    const c = color({ onInput, onChange });
    c.picker.value = "#ff8800";
    c.picker.dispatchEvent(new Event("input", { bubbles: true }));
    c.picker.dispatchEvent(new Event("change", { bubbles: true }));
    expect([c.getValue(), c.control.value, onInput.mock.calls[0][0], onChange.mock.calls[0][0]]).toEqual(["#ff8800", "#ff8800", "#ff8800", "#ff8800"]);
  });
  it("typing a valid colour updates the picker; a partial value does not (and is flagged on blur, not while typing)", () => {
    const onInput = vi.fn();
    const c = color({ onInput });
    const type = (v) => { c.control.value = v; c.control.dispatchEvent(new Event("input", { bubbles: true })); };
    type("#12");
    expect([c.getValue(), onInput.mock.calls.length, c.control.hasAttribute("aria-invalid")]).toEqual(["", 0, false]);
    c.control.dispatchEvent(new Event("blur"));
    expect([c.control.getAttribute("aria-invalid"), msg(c.control)]).toEqual(["true", "Enter a colour like #1a2b3c."]);
    type("1a2b3c");
    expect([c.getValue(), c.picker.value, c.control.hasAttribute("aria-invalid")]).toEqual(["#1a2b3c", "#1a2b3c", false]);
    c.control.dispatchEvent(new Event("blur"));
    expect(c.control.value).toBe("#1a2b3c");
  });
  it("clearing the text empties the value (unless required); presets are named toggle buttons that report input and change", () => {
    const c = color({ defaultValue: "#ff0000", required: true });
    c.control.value = "";
    c.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect([c.getValue(), c.validate(), msg(c.control)]).toEqual(["", false, "Choose a colour."]);
    c.setValue("#00ff00");
    expect(c.validate()).toBe(true);
    const onChange = vi.fn();
    const p = color({ presets: ["#ef4444", "#22c55e", "#3b82f6"], onChange });
    const buttons = [...p.querySelectorAll("button[data-color]")];
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["#ef4444", "#22c55e", "#3b82f6"]);
    buttons[1].click();
    expect([p.getValue(), onChange.mock.calls[0][0], buttons.map((b) => b.getAttribute("aria-pressed")), p.querySelector("[role=group]").getAttribute("aria-label")]).toEqual(["#22c55e", "#22c55e", ["false", "true", "false"], "Preset colours"]);
  });
  it("controlled: user edits only report; the value follows setValue; reset restores; submits in a form with validateForm; setError shows server messages", () => {
    const onInput = vi.fn();
    const c = color({ value: "#000000", onInput, presets: ["#ff0000"] });
    c.querySelector("button[data-color]").click();
    expect([onInput.mock.calls[0][0], c.getValue(), c.control.value]).toEqual(["#ff0000", "#000000", "#000000"]);
    c.setValue("#ff0000");
    expect(c.getValue()).toBe("#ff0000");
    c.reset();
    expect(c.getValue()).toBe("#000000");
    const form = mount(document.createElement("form"));
    const f = ColorInput({ label: "Colour", name: "brand", required: true });
    form.append(f);
    expect(validateForm(form).invalid).toEqual([f]);
    f.setValue("#123456");
    expect(new FormData(form).get("brand")).toBe("#123456");
    f.setError("Too dark");
    expect(msg(f.control)).toBe("Too dark");
    f.clearError();
    expect(f.isValid()).toBe(true);
  });
});
