import { describe, expect, it, vi } from "vitest";
import { Button, ButtonGroup, IconButton, ToggleButton } from "../src/index.js";
import { __resetWarningsForTests } from "../src/core/events.js";

const mount = (el) => document.body.appendChild(el);

describe("Button", () => {
  it("renders a native <button type=button> with label and primary/md defaults", () => {
    const b = Button({ label: "Save" });
    expect([b.tagName, b.type, b.textContent]).toEqual(["BUTTON", "button", "Save"]);
    expect(b.dataset.variant).toBe("primary");
    expect(b.dataset.size).toBe("md");
    expect(b.getAttribute("data-vui")).toBe("button");
  });
  it("applies every variant and size, plus custom class and fullWidth", () => {
    const expected = ["primary", "secondary", "outline", "ghost", "subtle", "destructive"];
    for (const variant of expected) expect(Button({ variant }).dataset.variant).toBe(variant);
    expect(Button({ size: "sm" }).dataset.size).toBe("sm");
    expect(Button({ size: "lg" }).dataset.size).toBe("lg");
    const b = Button({ className: "mine", fullWidth: true });
    expect(b.className).toContain("mine");
    expect(b.className).toContain("vui-btn--full");
  });
  it("calls onClick with the event; disabled uses the native attribute and does not fire", () => {
    const onClick = vi.fn();
    mount(Button({ label: "x", onClick })).click();
    expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent);
    const off = vi.fn();
    const d = mount(Button({ label: "x", disabled: true, onClick: off }));
    d.click();
    expect(d.disabled).toBe(true);
    expect(off).not.toHaveBeenCalled();
  });
  it("loading: aria-busy, spinner, stays focusable, blocks onClick AND consumer listeners AND form submit", () => {
    const onClick = vi.fn();
    const consumer = vi.fn();
    const onSubmit = vi.fn((e) => e.preventDefault());
    const form = mount(document.createElement("form"));
    form.addEventListener("submit", onSubmit);
    const b = Button({ label: "Go", type: "submit", loading: true, onClick });
    b.addEventListener("click", consumer);
    form.append(b);
    b.click();
    expect(b.getAttribute("aria-busy")).toBe("true");
    expect(b.getAttribute("aria-disabled")).toBe("true");
    expect(b.disabled).toBe(false); // focus is retained
    expect(b.querySelector("svg")).not.toBeNull();
    expect([onClick, consumer, onSubmit].map((f) => f.mock.calls.length)).toEqual([0, 0, 0]);
    b.setLoading(false);
    b.click();
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledOnce();
    expect(b.hasAttribute("aria-busy")).toBe(false);
    expect(b.querySelector("svg")).toBeNull();
  });
  it("update() patches label, variant and handlers (the latest onClick is used); icons are hidden from assistive tech", () => {
    const first = vi.fn();
    const second = vi.fn();
    const b = mount(Button({ label: "A", onClick: first }));
    b.update({ label: "B", variant: "destructive", onClick: second });
    b.click();
    expect(b.textContent).toBe("B");
    expect(b.dataset.variant).toBe("destructive");
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    expect(Button({ label: "Next", iconEnd: "→" }).querySelector("[aria-hidden='true']").textContent).toBe("→");
  });
  it("renders a link when href is set; disabled links lose href, leave tab order and swallow clicks", () => {
    const onClick = vi.fn();
    const a = mount(Button({ label: "Docs", href: "/docs", onClick }));
    expect([a.tagName, a.getAttribute("href")]).toEqual(["A", "/docs"]);
    a.update({ disabled: true });
    expect([a.hasAttribute("href"), a.getAttribute("aria-disabled"), a.getAttribute("tabindex")]).toEqual([false, "true", "-1"]);
    a.click();
    expect(onClick).not.toHaveBeenCalled();
    a.update({ disabled: false });
    expect([a.getAttribute("href"), a.hasAttribute("tabindex")]).toEqual(["/docs", false]);
  });
  it("destroy() removes the element and stops calling onClick", () => {
    const onClick = vi.fn();
    const b = mount(Button({ label: "x", onClick }));
    b.destroy();
    b.click();
    expect(b.isConnected).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconButton / ToggleButton / ButtonGroup", () => {
  it("IconButton uses `label` as accessible name and tooltip, renders square, and throws without label or icon", () => {
    const b = IconButton({ icon: "✕", label: "Close" });
    expect([b.getAttribute("aria-label"), b.title, b.textContent]).toEqual(["Close", "Close", "✕"]);
    expect(b.className).toContain("vui-btn--icon");
    expect(b.dataset.size).toBe("md");
    expect(() => IconButton({ icon: "✕" })).toThrow(/label/);
    expect(() => IconButton({ label: "x" })).toThrow(/icon/);
  });
  it("ToggleButton uncontrolled: toggles aria-pressed and variant, fires onChange with the new value", () => {
    const onChange = vi.fn();
    const t = mount(ToggleButton({ label: "Bold", onChange }));
    expect(t.getAttribute("aria-pressed")).toBe("false");
    t.click();
    expect(t.getAttribute("aria-pressed")).toBe("true");
    expect(t.dataset.variant).toBe("subtle");
    expect(onChange.mock.calls[0][0]).toBe(true);
    t.click();
    expect([t.getValue(), onChange.mock.calls[1][0]]).toEqual([false, false]);
    expect(ToggleButton({ label: "x", defaultPressed: true }).getAttribute("aria-pressed")).toBe("true");
  });
  it("ToggleButton controlled: does not change until the app calls setValue", () => {
    const onChange = vi.fn();
    const t = mount(ToggleButton({ label: "Bold", pressed: false, onChange }));
    t.click();
    expect(onChange).toHaveBeenCalledWith(true, expect.any(Event));
    expect(t.getAttribute("aria-pressed")).toBe("false");
    t.setValue(true);
    expect(t.getAttribute("aria-pressed")).toBe("true");
  });
  it("ButtonGroup is a labelled group containing its buttons, and warns without a label", () => {
    const g = ButtonGroup({ label: "Alignment", children: [Button({ label: "L" }), Button({ label: "R" })] });
    expect([g.getAttribute("role"), g.getAttribute("aria-label"), g.querySelectorAll("button").length]).toEqual(["group", "Alignment", 2]);
    __resetWarningsForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    ButtonGroup({ children: [Button({ label: "A" })] });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ButtonGroup"));
    warn.mockRestore();
  });
});
