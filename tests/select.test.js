import { afterEach, describe, expect, it, vi } from "vitest";
import { NativeSelect, RadioGroup, Select, validateForm } from "../src/index.js";
import { layerCount } from "../src/core/overlay.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
const OPTS = [{ value: "red", label: "Red" }, { value: "green", label: "Green", disabled: true }, { value: "blue", label: "Blue" }, { value: "black", label: "Black" }];
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  expect(layerCount()).toBe(0);
});

describe("RadioGroup", () => {
  const RO = [{ value: "s", label: "Small" }, { value: "m", label: "Medium", description: "Default" }, { value: "l", label: "Large", disabled: true }];
  const group = (o = {}) => mount(RadioGroup({ label: "Size", name: "size", options: RO, ...o }));
  it("is a labelled radiogroup of native radios sharing one name, with per-option descriptions and disabled flags", () => {
    const g = group();
    expect([g.tagName, g.getAttribute("role"), g.querySelector("legend").textContent]).toEqual(["FIELDSET", "radiogroup", "Size"]);
    const radios = g.querySelectorAll("input[type=radio]");
    expect([...radios].map((r) => r.name)).toEqual(["size", "size", "size"]);
    expect(radios[2].disabled).toBe(true);
    expect(g.querySelector(`label[for='${radios[1].id}']`).textContent).toBe("Medium");
    expect(document.getElementById(radios[1].getAttribute("aria-describedby")).textContent).toBe("Default");
  });
  it("uncontrolled: selecting fires onChange(value) and updates getValue; controlled reverts unless the app accepts", () => {
    const onChange = vi.fn();
    const g = group({ onChange, defaultValue: "s" });
    g.querySelector("input[value=m]").click();
    expect(onChange).toHaveBeenCalledWith("m", expect.any(Event));
    expect([g.getValue(), g.querySelector("input[value=s]").checked]).toEqual(["m", false]);
    const ctl = group({ value: "s", onChange: () => {} });
    ctl.querySelector("input[value=m]").click();
    expect([ctl.querySelector("input[value=s]").checked, ctl.querySelector("input[value=m]").checked]).toEqual([true, false]);
    const ok = group({ value: "s", onChange: (v) => ok.setValue(v) });
    ok.querySelector("input[value=m]").click();
    expect([ok.getValue(), ok.querySelector("input[value=m]").checked]).toEqual(["m", true]);
  });
  it("required: validate fails with aria-invalid on the group until chosen; reset clears; submits through FormData and validateForm", () => {
    const g = group({ required: true });
    expect(g.validate()).toBe(false);
    expect(g.getAttribute("aria-invalid")).toBe("true");
    g.querySelector("input[value=s]").click();
    expect([g.hasAttribute("aria-invalid"), g.validate()]).toEqual([false, true]);
    g.reset();
    expect(g.getValue()).toBeNull();
    const form = mount(document.createElement("form"));
    const f = RadioGroup({ label: "Size", name: "size", options: RO, defaultValue: "m" });
    form.append(f);
    expect(new FormData(form).get("size")).toBe("m");
    f.setError("Out of stock");
    expect(f.getAttribute("aria-invalid")).toBe("true");
    f.clearError();
    const r = RadioGroup({ label: "x", options: RO, required: true });
    form.append(r);
    expect(validateForm(form).invalid).toEqual([r]);
  });
  it("rejects duplicate values; supports horizontal orientation, disabled groups and update(options)", () => {
    expect(() => RadioGroup({ label: "x", options: [{ value: "a", label: "1" }, { value: "a", label: "2" }] })).toThrow(/unique/);
    const g = group({ orientation: "horizontal", disabled: true });
    expect([g.querySelector("div").dataset.orientation === "horizontal", g.disabled]).toEqual([true, true]);
    g.update({ options: [{ value: "x", label: "X" }] });
    expect(g.querySelectorAll("input")).toHaveLength(1);
  });
});

describe("NativeSelect", () => {
  const sel = (o = {}) => mount(NativeSelect({ label: "Colour", name: "colour", options: OPTS, ...o }));
  it("is a labelled native <select> with options, disabled flags, a placeholder and groups", () => {
    const s = sel({ placeholder: "Pick one" });
    expect(s.control.tagName).toBe("SELECT");
    expect(s.querySelector("label").htmlFor).toBe(s.control.id);
    expect([...s.control.options].map((o) => o.textContent)).toEqual(["Pick one", "Red", "Green", "Blue", "Black"]);
    expect([s.control.options[2].disabled, s.control.name, s.getValue(), s.control.selectedIndex]).toEqual([true, "colour", "", 0]);
    const g = sel({ options: [{ group: "Warm", options: [{ value: "r", label: "Red" }] }, { group: "Cool", options: [{ value: "b", label: "Blue" }] }] });
    expect([...g.control.querySelectorAll("optgroup")].map((x) => x.label)).toEqual(["Warm", "Cool"]);
  });
  it("uncontrolled change fires onChange(value); controlled reverts unless accepted", () => {
    const onChange = vi.fn();
    const s = sel({ defaultValue: "blue", onChange });
    s.control.value = "black";
    s.control.dispatchEvent(new Event("change", { bubbles: true }));
    expect([onChange.mock.calls[0][0], s.getValue()]).toEqual(["black", "black"]);
    const c = sel({ value: "red", onChange: () => {} });
    c.control.value = "blue";
    c.control.dispatchEvent(new Event("change", { bubbles: true }));
    expect(c.control.value).toBe("red");
  });
  it("required validation, setError, reset, validateForm and FormData; update({ options }) rebuilds; duplicates throw", () => {
    const form = mount(document.createElement("form"));
    const s = NativeSelect({ label: "Colour", name: "colour", options: OPTS, placeholder: "Pick", required: true });
    form.append(s);
    expect(validateForm(form).invalid).toEqual([s]);
    expect(s.control.getAttribute("aria-invalid")).toBe("true");
    s.setValue("blue");
    expect([s.validate(), new FormData(form).get("colour")]).toEqual([true, "blue"]);
    s.reset();
    expect(s.getValue()).toBe("");
    s.update({ options: [{ value: "x", label: "X" }] });
    expect(s.control.options).toHaveLength(2);
    expect(() => NativeSelect({ label: "x", options: [{ value: "a", label: "1" }, { value: "a", label: "2" }] })).toThrow(/unique/);
  });
});

describe("Select (custom listbox)", () => {
  const sel = (o = {}) => mount(Select({ label: "Colour", name: "colour", options: OPTS, ...o }));
  const items = () => [...document.querySelectorAll("[role=option]")];
  const active = (s) => document.getElementById(s.control.getAttribute("aria-activedescendant"))?.textContent.replace("✓", "");
  it("is a labelled combobox with a hidden input for forms; the listbox is closed and detached at first", () => {
    const s = sel({ defaultValue: "blue" });
    expect([s.control.getAttribute("role"), s.control.getAttribute("aria-haspopup"), s.control.getAttribute("aria-expanded")]).toEqual(["combobox", "listbox", "false"]);
    expect([s.querySelector("label").htmlFor === s.control.id, s.control.textContent, document.querySelector("[role=listbox]"), s.querySelector("input[type=hidden]").value]).toEqual([true, "Blue", null, "blue"]);
    expect(sel({ placeholder: "Choose…" }).control.textContent).toBe("Choose…");
  });
  it("opens with click; options have role=option and aria-selected; the selected one is active; focus stays on the trigger", () => {
    const s = sel({ defaultValue: "blue" });
    s.control.focus();
    s.control.click();
    expect(s.control.getAttribute("aria-expanded")).toBe("true");
    const list = document.querySelector("[role=listbox]");
    expect([list.id, list.getAttribute("aria-labelledby")]).toEqual([s.control.getAttribute("aria-controls"), s.querySelector("label").id]);
    expect(items().map((o) => [o.textContent.replace("✓", ""), o.getAttribute("aria-selected")])).toEqual([["Red", "false"], ["Green", "false"], ["Blue", "true"], ["Black", "false"]]);
    expect([items()[1].getAttribute("aria-disabled"), active(s), document.activeElement === s.control]).toEqual(["true", "Blue", true]);
  });
  it("a right-click on the open list keeps the browser's menu away and the list open (fix mission, phase 3)", () => {
    const s = sel({ defaultValue: "blue" });
    s.control.click();
    const list = document.querySelector("[role=listbox]");
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    list.querySelector("[role=option]").dispatchEvent(event);
    expect([event.defaultPrevented, s.control.getAttribute("aria-expanded")]).toEqual([true, "true"]);
  });
  it("arrow keys move the active option (skipping disabled, wrapping); Home/End; Enter chooses and closes; Space and ArrowUp/Home/End open", () => {
    const onChange = vi.fn();
    const s = sel({ onChange });
    key(s.control, "ArrowDown");
    expect(active(s)).toBe("Red");
    key(s.control, "ArrowDown");
    expect(active(s)).toBe("Blue"); // Green is disabled
    key(s.control, "End");
    expect(active(s)).toBe("Black");
    key(s.control, "ArrowDown");
    expect(active(s)).toBe("Red");
    key(s.control, "ArrowUp");
    expect(active(s)).toBe("Black");
    key(s.control, "Home");
    key(s.control, "ArrowDown");
    key(s.control, "Enter");
    expect(onChange).toHaveBeenCalledWith("blue", expect.any(Event));
    expect([s.getValue(), s.control.textContent, s.control.getAttribute("aria-expanded"), s.querySelector("input[type=hidden]").value]).toEqual(["blue", "Blue", "false", "blue"]);
    const t = sel();
    key(t.control, "ArrowUp");
    expect(active(t)).toBe("Black");
    key(t.control, "Escape");
    key(t.control, " ");
    key(t.control, " ");
    expect(t.getValue()).toBe("red");
  });
  it("Escape closes without changing the value; Tab chooses the highlighted option (APG); click chooses; outside press closes", () => {
    const s = sel({ defaultValue: "red" });
    key(s.control, "ArrowDown");
    key(s.control, "ArrowDown");
    key(s.control, "Escape");
    expect([s.getValue(), s.control.getAttribute("aria-expanded")]).toEqual(["red", "false"]);
    key(s.control, "ArrowDown");
    key(s.control, "ArrowDown");
    key(s.control, "Tab");
    expect(s.getValue()).toBe("blue");
    s.control.click();
    items()[1].click(); // disabled: ignored
    expect(s.getValue()).toBe("blue");
    items()[3].click();
    expect(s.getValue()).toBe("black");
    s.control.click();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(s.control.getAttribute("aria-expanded")).toBe("false");
  });
  it("typeahead selects while closed and moves the highlight while open; pointermove highlights; pointerdown on the list keeps focus", () => {
    vi.useFakeTimers();
    const s = sel();
    key(s.control, "b");
    expect(s.getValue()).toBe("blue");
    vi.advanceTimersByTime(700);
    key(s.control, "b");
    expect(s.getValue()).toBe("black");
    vi.advanceTimersByTime(700);
    s.control.click();
    key(s.control, "r");
    expect(active(s)).toBe("Red");
    items()[2].dispatchEvent(new Event("pointermove", { bubbles: true }));
    expect(active(s)).toBe("Blue");
    const down = new Event("pointerdown", { bubbles: true, cancelable: true });
    items()[2].dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    vi.useRealTimers();
  });
  it("controlled: choosing only reports; setValue applies. required: validate, FormData via the hidden input, reset; disabled cannot open", () => {
    const onChange = vi.fn();
    const c = sel({ value: "red", onChange });
    key(c.control, "ArrowDown");
    key(c.control, "ArrowDown");
    key(c.control, "Enter");
    expect(onChange).toHaveBeenCalledWith("blue", expect.any(Event));
    expect(c.control.textContent).toBe("Red");
    c.setValue("blue");
    expect(c.control.textContent).toBe("Blue");
    const form = mount(document.createElement("form"));
    const r = Select({ label: "Colour", name: "colour", options: OPTS, required: true });
    form.append(r);
    expect(validateForm(form).invalid).toEqual([r]);
    key(r.control, "ArrowDown");
    key(r.control, "Enter");
    expect([r.control.hasAttribute("aria-invalid"), new FormData(form).get("colour")]).toEqual([false, "red"]);
    r.reset();
    expect(new FormData(form).get("colour")).toBe("");
    const d = sel({ disabled: true });
    d.control.click();
    expect(d.control.getAttribute("aria-expanded")).toBe("false");
  });
  it("update({ options }) re-renders while open; destroy removes the list and its listeners", () => {
    const s = sel({ defaultValue: "black" });
    s.control.click();
    s.update({ options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] });
    expect(items()).toHaveLength(2);
    expect([s.control.getAttribute("aria-activedescendant") !== null, s.control.textContent]).toEqual([true, "Select…"]);
    s.destroy();
    expect(document.querySelector("[role=listbox]")).toBeNull();
  });
});
