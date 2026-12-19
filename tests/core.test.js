import { describe, expect, it, vi } from "vitest";
import { cx, h, setAttr, svg, uid, append } from "../src/core/element.js";
import { Disposer, defineComponent } from "../src/core/lifecycle.js";
import { listen } from "../src/core/events.js";
import { createValueState, resetForm, validateForm } from "../src/core/form.js";
import * as v from "../src/core/validation.js";

describe("cx", () => {
  it("joins strings, arrays and conditional objects, skipping falsy values", () => {
    expect(cx("a", false, null, ["b", { c: true, d: false }], undefined, "e")).toBe("a b c e");
  });
});

describe("h / setAttr / append", () => {
  it("applies class, style object with custom properties, dataset, attributes and handlers", () => {
    const onClick = vi.fn();
    const el = h("button", { class: ["x", "y"], style: { color: "red", "--k": "1" }, dataset: { fooBar: "1" }, "aria-label": "L", disabled: true, onClick }, "Hi", 2);
    el.click();
    expect(el.className).toBe("x y");
    expect(el.style.color).toBe("red");
    expect(el.style.getPropertyValue("--k")).toBe("1");
    expect(el.getAttribute("data-foo-bar")).toBe("1");
    expect(el.getAttribute("aria-label")).toBe("L");
    expect(el.disabled).toBe(true);
    expect(el.textContent).toBe("Hi2");
  });
  it("rejects non-function event handlers instead of ignoring them", () => {
    expect(() => h("div", { onClick: "alert(1)" })).toThrow(TypeError);
  });
  it("setAttr: true -> empty attribute, false/null -> removed", () => {
    const el = h("div");
    setAttr(el, "hidden", true);
    expect(el.getAttribute("hidden")).toBe("");
    setAttr(el, "hidden", false);
    expect(el.hasAttribute("hidden")).toBe(false);
  });
  it("append flattens arrays and skips nullish/booleans; text is never parsed as HTML", () => {
    const el = append(h("div"), ["a", [null, false, "<b>x</b>"]], h("i"));
    expect(el.childNodes).toHaveLength(3);
    expect(el.querySelector("b")).toBeNull();
  });
  it("svg creates namespaced elements; uid is unique", () => {
    expect(svg("circle", { r: 3 }).namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(uid("t")).not.toBe(uid("t"));
  });
});

describe("Disposer / defineComponent / listen", () => {
  it("runs cleanups in reverse order and logs (not swallows) failures, continuing with the rest", () => {
    const order = [];
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = new Disposer();
    d.add(() => order.push(1));
    d.add(() => { throw new Error("boom"); });
    d.add(() => order.push(3));
    d.dispose();
    expect(order).toEqual([3, 1]);
    expect(err).toHaveBeenCalledOnce();
    expect(d.size).toBe(0);
    err.mockRestore();
  });
  it("listen removes the listener on dispose", () => {
    const d = new Disposer();
    const fn = vi.fn();
    const el = h("div");
    listen(d, el, "click", fn);
    el.click();
    d.dispose();
    el.click();
    expect(fn).toHaveBeenCalledOnce();
  });
  it("keeps getters in the api live (descriptors are copied, not values)", () => {
    let current = "first";
    const c = defineComponent(h("div"), "x", new Disposer(), { get thing() { return current; } });
    expect(c.thing).toBe("first");
    current = "second";
    expect(c.thing).toBe("second");
  });
  it("destroy() disposes once, removes the element, and is idempotent", () => {
    const d = new Disposer();
    const cleanup = vi.fn();
    d.add(cleanup);
    const el = document.body.appendChild(h("div"));
    const c = defineComponent(el, "thing", d, { hello: () => 1 });
    expect(c.getAttribute("data-vui")).toBe("thing");
    expect(c.hello()).toBe(1);
    c.destroy();
    c.destroy();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(c.isConnected).toBe(false);
    expect(c.destroyed).toBe(true);
  });
});

describe("validation", () => {
  it("required treats '', null, undefined, [] and false as empty but not 0", () => {
    const r = v.required("req");
    for (const empty of ["", null, undefined, [], false]) expect(r(empty)).toBe("req");
    expect(r(0)).toBeNull();
    expect(r("a")).toBeNull();
  });
  it("non-required rules skip empty values; email / url", () => {
    for (const rule of [v.email(), v.url(), v.minLength(3), v.pattern(/x/), v.min(1), v.max(1)]) expect(rule("")).toBeNull();
    expect(v.email()("a@b.co")).toBeNull();
    expect(v.email()("a@b")).not.toBeNull();
    expect(v.url()("https://x.dev/p?q=1")).toBeNull();
    expect(v.url()("javascript:alert(1)")).not.toBeNull();
    expect(v.url()("not a url")).not.toBeNull();
  });
  it("min/max use strict number parsing: Infinity, '12.5.5' and text are invalid, not coerced", () => {
    expect(v.min(5)("Infinity")).toBe("Enter a valid number.");
    expect(v.max(5)("12.5.5")).toBe("Enter a valid number.");
    expect(v.min(5)("5")).toBeNull();
    expect(v.min(5)("4.99")).toMatch(/at least 5/);
    expect(v.max(5)("5.01")).toMatch(/at most 5/);
    expect([v.parseNumber(""), v.parseNumber("  "), v.parseNumber(NaN), v.parseNumber(Infinity)]).toEqual([null, null, null, null]);
    expect([v.parseNumber("-1.5"), v.parseNumber(0)]).toEqual([-1.5, 0]);
  });
  it("pattern is safe with global regexes; validate returns the first error; a throwing rule becomes an error", () => {
    const rule = v.pattern(/a/g, "no");
    expect([rule("a"), rule("a"), rule("a")]).toEqual([null, null, null]);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(v.validate("", [v.required("A"), v.minLength(3, "B")])).toBe("A");
    expect(v.validate("ab", [v.required("A"), v.minLength(3, "B")])).toBe("B");
    expect(v.validate("abc", [v.required(), v.minLength(3)])).toBeNull();
    expect(v.validate("x", [() => { throw new Error("rule failed"); }])).toBe("rule failed");
    spy.mockRestore();
    const custom = v.custom((val, ctx) => val === ctx.expected, "mismatch");
    expect(custom("a", { expected: "a" })).toBeNull();
    expect(custom("b", { expected: "a" })).toBe("mismatch");
  });
});

describe("createValueState / form helpers", () => {
  it("value => controlled, defaultValue => uncontrolled, fallback otherwise", () => {
    expect(createValueState({ value: "a" }).controlled).toBe(true);
    expect(createValueState({ value: "" }).controlled).toBe(true);
    const u = createValueState({ defaultValue: "d", fallback: "" });
    expect(u.controlled).toBe(false);
    expect(u.get()).toBe("d");
    expect(createValueState({ fallback: "" }).get()).toBe("");
  });
  it("validateForm validates ALL components (no early exit) and returns invalid ones in DOM order; resetForm resets", () => {
    const mk = (ok) => { const el = h("div", { "data-vui": "x" }); el.validate = vi.fn(() => ok); el.reset = vi.fn(); return el; };
    const [a, b, c] = [mk(false), mk(true), mk(false)];
    const form = h("form", {}, a, b, c);
    const res = validateForm(form);
    expect(res.valid).toBe(false);
    expect(res.invalid).toEqual([a, c]);
    expect([a, b, c].every((el) => el.validate.mock.calls.length === 1)).toBe(true);
    expect(validateForm(h("form", {}, mk(true))).valid).toBe(true);
    resetForm(form);
    expect(a.reset).toHaveBeenCalledOnce();
  });
});
