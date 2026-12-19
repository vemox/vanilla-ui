import { describe, expect, it, vi } from "vitest";
import { Checkbox, Switch, validateForm } from "../src/index.js";

const mount = (el) => document.body.appendChild(el);

describe.each([["Checkbox", Checkbox, false], ["Switch", Switch, true]])("%s", (_name, Component, isSwitch) => {
  it("is a native checkbox input labelled by its text; Switch adds role=switch; clicking the label toggles it", () => {
    const onChange = vi.fn();
    const c = mount(Component({ label: "Accept", name: "terms", onChange }));
    expect([c.control.type, c.control.name, c.control.getAttribute("role")]).toEqual(["checkbox", "terms", isSwitch ? "switch" : null]);
    expect(c.querySelector("label").htmlFor).toBe(c.control.id);
    c.querySelector("label").click();
    expect([c.control.checked, c.getValue()]).toEqual([true, true]);
    expect(onChange).toHaveBeenCalledWith(true, expect.any(Event));
    c.control.click();
    expect(c.getValue()).toBe(false);
  });
  it("defaultChecked starts checked and reset restores it; controlled reverts unless the app accepts", () => {
    const c = mount(Component({ label: "x", defaultChecked: true }));
    c.control.click();
    c.reset();
    expect(c.control.checked).toBe(true);
    const onChange = vi.fn();
    const ctl = mount(Component({ label: "x", checked: false, onChange }));
    ctl.control.click();
    expect(onChange).toHaveBeenCalledWith(true, expect.any(Event));
    expect(ctl.control.checked).toBe(false);
    ctl.setValue(true);
    expect(ctl.control.checked).toBe(true);
    const ok = mount(Component({ label: "x", checked: false, onChange: (v) => ok.setValue(v) }));
    ok.control.click();
    expect(ok.control.checked).toBe(true);
  });
  it("disabled blocks interaction; required validates with aria wiring; description and server errors are linked", () => {
    const onChange = vi.fn();
    const d = mount(Component({ label: "x", disabled: true, onChange }));
    d.control.click();
    expect([d.control.disabled, onChange.mock.calls.length]).toEqual([true, 0]);
    const r = mount(Component({ label: "x", required: true, description: "More info" }));
    expect(r.validate()).toBe(false);
    expect(r.control.getAttribute("aria-invalid")).toBe("true");
    expect(r.control.getAttribute("aria-describedby").split(" ")).toHaveLength(2);
    r.control.click();
    expect([r.control.hasAttribute("aria-invalid"), r.validate()]).toEqual([false, true]);
    r.setError("Nope");
    expect(r.control.getAttribute("aria-invalid")).toBe("true");
    r.clearError();
    expect(r.control.hasAttribute("aria-invalid")).toBe(false);
    r.control.click(); // unchecking does not raise an error by itself: errors appear on validate() and are only UPDATED on change
    expect(r.control.hasAttribute("aria-invalid")).toBe(false);
    expect(r.validate()).toBe(false);
    expect(r.control.getAttribute("aria-invalid")).toBe("true");
    const free = mount(Component({ label: "x" }));
    free.setError("Server says no"); // a server error describes the old value: it clears on the next edit
    expect(free.control.getAttribute("aria-invalid")).toBe("true");
    free.control.click();
    expect(free.control.hasAttribute("aria-invalid")).toBe(false);
  });
  it("submits its value only when checked, works with validateForm, update() patches, destroy detaches", () => {
    const form = mount(document.createElement("form"));
    const c = Component({ label: "x", name: "agree", value: "yes", required: true });
    form.append(c);
    expect(new FormData(form).get("agree")).toBeNull();
    expect(validateForm(form).invalid).toEqual([c]);
    c.control.click();
    expect(new FormData(form).get("agree")).toBe("yes");
    const onChange = vi.fn();
    const u = mount(Component({ label: "Old", onChange }));
    u.update({ label: "New", disabled: true, checked: true });
    expect([u.textContent.includes("New"), u.control.disabled, u.control.checked]).toEqual([true, true, true]);
    u.update({ disabled: false });
    u.destroy();
    u.control.click();
    expect([onChange.mock.calls.length, u.isConnected]).toEqual([0, false]);
  });
});

describe("Checkbox only / Switch only", () => {
  it("Checkbox indeterminate is set and cleared when it becomes checked", () => {
    const c = mount(Checkbox({ label: "All", indeterminate: true }));
    expect(c.control.indeterminate).toBe(true);
    c.setValue(true);
    expect(c.control.indeterminate).toBe(false);
  });
  it("Switch renders a track and thumb and supports sm/md sizes", () => {
    const s = Switch({ label: "x", size: "sm" });
    expect(s.querySelector(".vui-switch").dataset.size).toBe("sm");
    s.update({ size: "md" });
    expect(s.querySelector(".vui-switch").dataset.size).toBe("md");
  });
});
