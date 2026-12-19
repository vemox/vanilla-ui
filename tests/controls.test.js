import { afterEach, describe, expect, it, vi } from "vitest";
import { CheckboxGroup, RangeSlider, Rating, SegmentedControl, Slider, validateForm } from "../src/index.js";
import { __resetWarningsForTests } from "../src/core/events.js";

const mount = (el) => document.body.appendChild(el);
const msg = (el) => document.getElementById(el.getAttribute("aria-describedby")?.split(" ").at(-1))?.textContent;
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); document.body.replaceChildren(); });

describe("SegmentedControl", () => {
  const OPTS = [{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month", disabled: true }];
  const seg = (o = {}) => mount(SegmentedControl({ label: "View", name: "view", options: OPTS, ...o }));
  it("is a labelled radiogroup of NATIVE radios sharing a name; disabled options are disabled", () => {
    const s = seg();
    const radios = [...s.querySelectorAll("input[type=radio]")];
    expect([s.tagName, s.getAttribute("role"), s.querySelector("legend").textContent, radios.map((r) => r.name), radios[2].disabled]).toEqual(["FIELDSET", "radiogroup", "View", ["view", "view", "view"], true]);
    expect(radios.every((r) => r.closest("label"))).toBe(true);
  });
  it("uncontrolled selection fires onChange(value); controlled reverts unless the app accepts; defaultValue preselects", () => {
    const onChange = vi.fn();
    const s = seg({ defaultValue: "day", onChange });
    s.querySelector("input[value=week]").click();
    expect([onChange.mock.calls[0][0], s.getValue(), s.querySelector("input[value=day]").checked]).toEqual(["week", "week", false]);
    const c = seg({ value: "day", onChange: () => {} });
    c.querySelector("input[value=week]").click();
    expect([c.getValue(), c.querySelector("input[value=day]").checked]).toEqual(["day", true]);
    const ok = seg({ value: "day", onChange: (v) => ok.setValue(v) });
    ok.querySelector("input[value=week]").click();
    expect(ok.querySelector("input[value=week]").checked).toBe(true);
  });
  it("required validation, setError, reset, FormData and validateForm work; duplicate values throw; warns without a name", () => {
    const form = mount(document.createElement("form"));
    const s = SegmentedControl({ label: "View", name: "view", options: OPTS, required: true });
    form.append(s);
    expect([validateForm(form).invalid, s.getAttribute("aria-invalid")]).toEqual([[s], "true"]);
    s.querySelector("input[value=day]").click();
    expect([new FormData(form).get("view"), s.validate()]).toEqual(["day", true]);
    s.setError("Nope");
    expect(s.getAttribute("aria-invalid")).toBe("true");
    s.reset();
    expect(s.getValue()).toBeNull();
    expect(() => SegmentedControl({ label: "x", options: [{ value: "a", label: "1" }, { value: "a", label: "2" }] })).toThrow(/unique/);
    __resetWarningsForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    SegmentedControl({ options: OPTS });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockRestore();
  });
});

describe("CheckboxGroup", () => {
  const OPTS = [{ value: "a", label: "Alpha", description: "First" }, { value: "b", label: "Beta" }, { value: "c", label: "Gamma", disabled: true }, { value: "d", label: "Delta" }];
  const grp = (o = {}) => mount(CheckboxGroup({ label: "Topics", name: "topics", options: OPTS, ...o }));
  const box = (g, v) => g.querySelector(`input[value=${v}]`);
  it("is a labelled group of native checkboxes sharing one name; descriptions are linked; getValue lists the checked values in option order", () => {
    const g = grp({ defaultValue: ["d", "a"] });
    expect([g.getAttribute("role"), g.querySelector("legend").textContent, g.getValue(), box(g, "c").disabled]).toEqual(["group", "Topics", ["a", "d"], true]);
    expect(document.getElementById(box(g, "a").getAttribute("aria-describedby")).textContent).toBe("First");
  });
  it("toggling fires onChange(values); controlled reverts unless the app accepts; a plain form submits EVERY checked value", () => {
    const onChange = vi.fn();
    const g = grp({ onChange });
    box(g, "a").click();
    box(g, "d").click();
    expect([onChange.mock.calls.at(-1)[0], g.getValue()]).toEqual([["a", "d"], ["a", "d"]]);
    const form = mount(document.createElement("form"));
    form.append(grp({ defaultValue: ["a", "b"] }));
    expect(new FormData(form).getAll("topics")).toEqual(["a", "b"]);
    const c = grp({ value: [], onChange: () => {} });
    box(c, "a").click();
    expect([box(c, "a").checked, c.getValue()]).toEqual([false, []]);
  });
  it("required needs at least one; minSelected/maxSelected add count rules; maxSelected disables the remaining boxes so the limit cannot be exceeded", () => {
    const r = grp({ required: true });
    expect([r.validate(), msg(r)]).toEqual([false, "Select at least one option."]);
    box(r, "a").click();
    expect(r.validate()).toBe(true);
    const m = grp({ minSelected: 2, defaultValue: ["a"] });
    expect([m.validate(), msg(m)]).toEqual([false, "Select at least 2 options."]);
    const max = grp({ maxSelected: 2 });
    box(max, "a").click();
    box(max, "b").click();
    expect([box(max, "d").disabled, box(max, "b").disabled]).toEqual([true, false]);
    box(max, "a").click();
    expect(box(max, "d").disabled).toBe(false);
  });
  it("setValue, reset, setError/clearError, update and duplicate-value check", () => {
    const g = grp({ defaultValue: ["a"] });
    g.setValue(["b", "d"]);
    expect(g.getValue()).toEqual(["b", "d"]);
    g.reset();
    expect(g.getValue()).toEqual(["a"]);
    g.setError("Server says no");
    expect(g.getAttribute("aria-invalid")).toBe("true");
    g.clearError();
    g.update({ orientation: "horizontal", options: [{ value: "x", label: "X" }] });
    expect(g.querySelectorAll("input")).toHaveLength(1);
    expect(() => CheckboxGroup({ label: "x", options: [{ value: "a", label: "1" }, { value: "a", label: "2" }] })).toThrow(/unique/);
  });
});

describe("Slider", () => {
  it("is a native range input with a label, a formatted value output, and the filled part driven by --vui-fill", () => {
    const s = mount(Slider({ label: "Volume", min: 0, max: 200, step: 5, defaultValue: 50, formatValue: (v) => `${v}%`, name: "vol" }));
    expect([s.control.type, s.control.min, s.control.max, s.control.step, s.control.value, s.control.name, s.querySelector("label").htmlFor === s.control.id]).toEqual(["range", "0", "200", "5", "50", "vol", true]);
    expect([s.querySelector("output").textContent, s.control.getAttribute("aria-valuetext")]).toEqual(["50%", "50%"]);
    expect(s.control.style.getPropertyValue("--vui-fill")).toContain("calc(25%");
  });
  it("uncontrolled input updates value, output and fill, and fires onInput (while dragging) and onChange (on commit); controlled reverts unless accepted", () => {
    const [onInput, onChange] = [vi.fn(), vi.fn()];
    const s = mount(Slider({ label: "x", defaultValue: 10, onInput, onChange }));
    s.control.value = "40";
    s.control.dispatchEvent(new Event("input", { bubbles: true }));
    s.control.dispatchEvent(new Event("change", { bubbles: true }));
    expect([s.getValue(), onInput.mock.calls[0][0], onChange.mock.calls[0][0], s.querySelector("output").textContent]).toEqual([40, 40, 40, "40"]);
    const c = mount(Slider({ label: "x", value: 10, onInput: () => {} }));
    c.control.value = "90";
    c.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect([c.getValue(), c.control.value]).toEqual([10, "10"]);
    const ok = mount(Slider({ label: "x", value: 10, onInput: (v) => ok.setValue(v) }));
    ok.control.value = "70";
    ok.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect(ok.getValue()).toBe(70);
  });
  it("clamps values into [min, max], setValue/reset/update work, showValue: false hides the output, invalid ranges throw, warns without a name", () => {
    const s = mount(Slider({ label: "x", min: 10, max: 20, defaultValue: 99 }));
    expect(s.getValue()).toBe(20);
    s.setValue(-5);
    expect(s.getValue()).toBe(10);
    s.reset();
    expect(s.getValue()).toBe(20);
    s.update({ max: 100, showValue: false });
    expect([s.control.max, s.querySelector("output").hidden]).toEqual(["100", true]);
    expect(() => Slider({ label: "x", min: 5, max: 5 })).toThrow(/greater than min/);
    __resetWarningsForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    Slider({});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockRestore();
  });
});

describe("RangeSlider", () => {
  const range = (o = {}) => mount(RangeSlider({ label: "Price", min: 0, max: 100, defaultValue: [20, 80], ...o }));
  const move = (input, value) => { input.value = String(value); input.dispatchEvent(new Event("input", { bubbles: true })); };
  it("is a group with two native range inputs named Minimum/Maximum, showing 'low – high'", () => {
    const r = range({ names: ["min", "max"] });
    expect([r.getAttribute("role"), r.controls.map((c) => c.type), r.controls.map((c) => c.getAttribute("aria-label")), r.controls.map((c) => c.name), r.getValue(), r.querySelector("output").textContent]).toEqual(["group", ["range", "range"], ["Minimum Price", "Maximum Price"], ["min", "max"], [20, 80], "20 – 80"]);
  });
  it("the thumbs can NEVER cross, and minGap keeps them apart; each move fires onInput with the pair", () => {
    const onInput = vi.fn();
    const r = range({ minGap: 10, onInput });
    const [lo, hi] = r.controls;
    move(lo, 95);
    expect([r.getValue(), lo.value]).toEqual([[70, 80], "70"]);
    move(hi, 5);
    expect(r.getValue()).toEqual([70, 80]);
    move(hi, 90);
    move(lo, 10);
    expect([r.getValue(), onInput.mock.calls.at(-1)[0]]).toEqual([[10, 90], [10, 90]]);
  });
  it("controlled reverts unless accepted; setValue sorts and clamps a swapped or out-of-range pair; fill positions and formatting follow", () => {
    const c = range({ value: [20, 80], onInput: () => {} });
    move(c.controls[0], 30);
    expect(c.getValue()).toEqual([20, 80]);
    c.setValue([150, -10]);
    expect(c.getValue()).toEqual([0, 100]);
    const f = range({ formatValue: (v) => `$${v}` });
    expect([f.querySelector("output").textContent, f.controls[0].getAttribute("aria-valuetext")]).toEqual(["$20 – $80", "$20"]);
    const fill = f.querySelector(".vui-range__fill");
    expect(fill.style.left).toContain("calc(20%");
    f.reset();
    expect(f.getValue()).toEqual([20, 80]); // reset restores the DEFAULT value (the helper's defaultValue), not the full range
    expect(() => RangeSlider({ label: "x", min: 1, max: 1 })).toThrow(/greater than min/);
  });
});

describe("Rating", () => {
  const rate = (o = {}) => mount(Rating({ label: "Quality", ...o }));
  const star = (r, n) => r.querySelector(`input[value="${n}"]`);
  it("is a radiogroup of native radios named '1 star', '2 stars', ... with a decorative star glyph", () => {
    const r = rate({ max: 4 });
    expect([r.getAttribute("role"), r.querySelectorAll("input[type=radio]").length, r.querySelector("label[data-star='1']").textContent.includes("1 star"), r.querySelector("label[data-star='2']").textContent.includes("2 stars")]).toEqual(["radiogroup", 4, true, true]);
    expect(r.querySelector("[data-glyph]").getAttribute("aria-hidden")).toBe("true");
  });
  it("selecting fills the stars up to the value; hover previews; clicking the selected star again or pressing Delete clears it; onChange reports each change", () => {
    const onChange = vi.fn();
    const r = rate({ onChange });
    star(r, 3).click();
    expect([r.getValue(), onChange.mock.calls[0][0]]).toEqual([3, 3]);
    const filled = () => [...r.querySelectorAll("[data-glyph]")].map((g) => g.closest("label").hasAttribute("data-on"));
    expect(filled()).toEqual([true, true, true, false, false]);
    r.querySelector("label[data-star='5']").dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(filled()).toEqual([true, true, true, true, true]);
    r.querySelector("div").dispatchEvent(new Event("pointerleave"));
    expect(filled()).toEqual([true, true, true, false, false]);
    star(r, 3).click();
    expect([r.getValue(), onChange.mock.calls.at(-1)[0]]).toEqual([0, 0]);
    star(r, 2).click();
    star(r, 2).dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
    expect(r.getValue()).toBe(0);
  });
  it("allowClear: false keeps the rating; controlled reverts unless accepted; defaultValue; form submits the chosen star", () => {
    const k = rate({ allowClear: false, defaultValue: 2 });
    star(k, 2).click();
    expect(k.getValue()).toBe(2);
    const c = rate({ value: 1, onChange: () => {} });
    star(c, 4).click();
    expect([c.getValue(), star(c, 1).checked]).toEqual([1, true]);
    const form = mount(document.createElement("form"));
    form.append(Rating({ label: "Q", name: "stars", defaultValue: 4 }));
    expect(new FormData(form).get("stars")).toBe("4");
  });
  it("read-only is a single named image (supports fractions) and ignores interaction; disabled disables the radios; invalid max throws", () => {
    const r = rate({ readOnly: true, defaultValue: 3.5 });
    const img = r.querySelector("[role=img]");
    expect([img.getAttribute("aria-label"), r.querySelector("input")]).toEqual(["Quality: 3.5 out of 5 stars", null]);
    expect([...r.querySelectorAll("[data-fill]")].map((f) => f.style.width)).toEqual(["100%", "100%", "100%", "50%", "0%"]);
    expect(rate({ disabled: true }).querySelector("input").disabled).toBe(true);
    expect(() => Rating({ label: "x", max: 0 })).toThrow(/max/);
    const u = rate({ defaultValue: 2 });
    u.update({ readOnly: true });
    expect(u.querySelector("[role=img]")).not.toBeNull();
    u.destroy();
    expect(u.isConnected).toBe(false);
  });
});
