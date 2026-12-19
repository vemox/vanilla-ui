import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Accordion, Tabs } from "../src/index.js";
import { __resetAnimationsForTests, setAnimationsEnabled } from "../src/animation/animate-children.js";

const mount = (el) => document.body.appendChild(el);
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
beforeEach(() => setAnimationsEnabled(false));
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  __resetAnimationsForTests();
});

const TABS = [{ id: "a", label: "Account", content: "Account panel" }, { id: "b", label: "Billing", content: () => Object.assign(document.createElement("p"), { textContent: "Billing panel" }), disabled: false },
  { id: "c", label: "Team", content: "Team panel", disabled: true }, { id: "d", label: "Audit", content: "Audit panel" }];

describe("Tabs", () => {
  const tabs = (o = {}) => mount(Tabs({ label: "Settings", tabs: TABS, ...o }));
  const tab = (t, id) => t.querySelector(`[role=tab][data-tab=${id}]`);
  const panel = (t, id) => t.querySelector(`[role=tabpanel][data-panel=${id}]`);
  it("has the APG structure: tablist (named, oriented), tabs with aria-selected/controls, panels labelled by their tab; only the selected panel is visible", () => {
    const t = tabs();
    const list = t.querySelector("[role=tablist]");
    expect([list.getAttribute("aria-label"), list.getAttribute("aria-orientation")]).toEqual(["Settings", "horizontal"]);
    expect(t.querySelectorAll("[role=tab]")).toHaveLength(4);
    expect([tab(t, "a").getAttribute("aria-selected"), tab(t, "b").getAttribute("aria-selected")]).toEqual(["true", "false"]);
    expect(tab(t, "a").getAttribute("aria-controls")).toBe(panel(t, "a").id);
    expect(panel(t, "a").getAttribute("aria-labelledby")).toBe(tab(t, "a").id);
    expect([panel(t, "a").hidden, panel(t, "b").hidden]).toEqual([false, true]);
    expect(panel(t, "a").textContent).toBe("Account panel");
  });
  it("roving tabindex: only the selected tab is in the tab order; the panel is focusable", () => {
    const t = tabs();
    expect([...t.querySelectorAll("[role=tab]")].map((e) => e.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(panel(t, "a").tabIndex).toBe(0);
  });
  it("click selects, fires onChange(id), and content functions run lazily exactly once", () => {
    const onChange = vi.fn();
    const content = vi.fn(() => "lazy");
    const t = tabs({ onChange, tabs: [{ id: "a", label: "A", content: "x" }, { id: "b", label: "B", content }] });
    expect(content).not.toHaveBeenCalled();
    tab(t, "b").click();
    expect(onChange).toHaveBeenCalledWith("b", expect.any(Event));
    expect([t.getValue(), panel(t, "b").hidden, panel(t, "a").hidden]).toEqual(["b", false, true]);
    tab(t, "a").click();
    tab(t, "b").click();
    expect(content).toHaveBeenCalledOnce();
  });
  it("automatic activation: arrows select as focus moves (skipping disabled, wrapping), Home/End jump", () => {
    const onChange = vi.fn();
    const t = tabs({ onChange });
    tab(t, "a").focus();
    key(tab(t, "a"), "ArrowRight");
    expect([document.activeElement.dataset.tab, t.getValue()]).toEqual(["b", "b"]);
    key(document.activeElement, "ArrowRight");
    expect([document.activeElement.dataset.tab, t.getValue()]).toEqual(["d", "d"]); // c is disabled
    key(document.activeElement, "ArrowRight");
    expect(document.activeElement.dataset.tab).toBe("a");
    key(document.activeElement, "End");
    expect(document.activeElement.dataset.tab).toBe("d");
    key(document.activeElement, "Home");
    expect(t.getValue()).toBe("a");
  });
  it("manual activation: arrows only move focus; Enter/Space (click) select", () => {
    const t = tabs({ activation: "manual" });
    tab(t, "a").focus();
    key(tab(t, "a"), "ArrowRight");
    expect([document.activeElement.dataset.tab, t.getValue()]).toEqual(["b", "a"]);
    document.activeElement.click();
    expect(t.getValue()).toBe("b");
  });
  it("vertical orientation uses Up/Down", () => {
    const t = tabs({ orientation: "vertical" });
    expect(t.querySelector("[role=tablist]").getAttribute("aria-orientation")).toBe("vertical");
    tab(t, "a").focus();
    key(tab(t, "a"), "ArrowRight");
    expect(document.activeElement.dataset.tab).toBe("a");
    key(tab(t, "a"), "ArrowDown");
    expect(document.activeElement.dataset.tab).toBe("b");
  });
  it("disabled tabs cannot be clicked; defaultValue selects another tab; the default is the first ENABLED tab", () => {
    const t = tabs();
    tab(t, "c").click();
    expect(t.getValue()).toBe("a");
    expect(tabs({ defaultValue: "d" }).getValue()).toBe("d");
    expect(tabs({ tabs: [{ id: "x", label: "X", disabled: true }, { id: "y", label: "Y" }] }).getValue()).toBe("y");
  });
  it("controlled: a click only reports until the app accepts it via setValue; setValue fires no callbacks", () => {
    const onChange = vi.fn();
    const t = tabs({ value: "a", onChange });
    tab(t, "b").click();
    expect(onChange).toHaveBeenCalledWith("b", expect.any(Event));
    expect([t.getValue(), tab(t, "a").getAttribute("aria-selected")]).toEqual(["a", "true"]);
    t.setValue("b");
    expect([t.getValue(), panel(t, "b").hidden]).toEqual(["b", false]);
    expect(onChange).toHaveBeenCalledOnce();
  });
  it("update({ tabs }) rebuilds and keeps a valid selection; duplicate ids throw; destroy detaches", () => {
    const t = tabs({ defaultValue: "d" });
    t.update({ tabs: [{ id: "d", label: "Only", content: "x" }] });
    expect([t.querySelectorAll("[role=tab]").length, t.getValue()]).toEqual([1, "d"]);
    expect(() => Tabs({ label: "x", tabs: [{ id: "a", label: "1" }, { id: "a", label: "2" }] })).toThrow(/unique/);
    const onChange = vi.fn();
    const u = tabs({ onChange });
    const b = tab(u, "b");
    u.destroy();
    b.click();
    expect(onChange).not.toHaveBeenCalled();
  });
});

const ITEMS = [{ id: "one", title: "One", content: "First body" }, { id: "two", title: "Two", content: () => "Second body" }, { id: "three", title: "Three", content: "Third", disabled: true }];

describe("Accordion", () => {
  const acc = (o = {}) => mount(Accordion({ items: ITEMS, ...o }));
  const header = (a, id) => a.querySelector(`button[data-item=${id}]`);
  const panelOf = (a, id) => document.getElementById(header(a, id).getAttribute("aria-controls"));
  it("renders headings containing buttons with aria-expanded/aria-controls and region panels labelled by their header, all closed", () => {
    const a = acc();
    expect(a.querySelectorAll("h3 > button")).toHaveLength(3);
    expect(header(a, "one").getAttribute("aria-expanded")).toBe("false");
    expect(panelOf(a, "one").getAttribute("role")).toBe("region");
    expect([panelOf(a, "one").getAttribute("aria-labelledby") === header(a, "one").id, panelOf(a, "one").hidden]).toEqual([true, true]);
    expect(acc({ headingLevel: 2 }).querySelector("h2")).not.toBeNull();
  });
  it("single mode: opening one closes the other; collapsible lets you close the open one, collapsible: false does not", () => {
    const a = acc();
    header(a, "one").click();
    expect([header(a, "one").getAttribute("aria-expanded"), panelOf(a, "one").hidden, a.getValue()]).toEqual(["true", false, ["one"]]);
    header(a, "two").click();
    expect([panelOf(a, "one").hidden, panelOf(a, "two").hidden, a.getValue()]).toEqual([true, false, ["two"]]);
    header(a, "two").click();
    expect(a.getValue()).toEqual([]);
    const fixed = acc({ collapsible: false, defaultValue: ["one"] });
    header(fixed, "one").click();
    expect(fixed.getValue()).toEqual(["one"]);
  });
  it("multiple mode keeps several open; onChange receives the open ids; defaultValue opens initially", () => {
    const onChange = vi.fn();
    const a = acc({ type: "multiple", onChange, defaultValue: ["one"] });
    expect(panelOf(a, "one").hidden).toBe(false);
    header(a, "two").click();
    expect(onChange).toHaveBeenLastCalledWith(["one", "two"], expect.any(Event));
    header(a, "one").click();
    expect(a.getValue()).toEqual(["two"]);
  });
  it("content renders lazily (function once), disabled headers cannot be toggled", () => {
    const content = vi.fn(() => "lazy body");
    const a = acc({ items: [{ id: "x", title: "X", content }, { id: "y", title: "Y", content: "y", disabled: true }] });
    expect(content).not.toHaveBeenCalled();
    header(a, "x").click();
    header(a, "x").click();
    header(a, "x").click();
    expect(content).toHaveBeenCalledOnce();
    expect(panelOf(a, "x").textContent).toContain("lazy body");
    header(a, "y").click();
    expect(a.getValue()).toEqual(["x"]);
  });
  it("headers stay in the Tab order and arrows/Home/End move between enabled headers", () => {
    const a = acc();
    expect(a.headers().map((b) => b.tabIndex)).toEqual([0, 0, 0]);
    header(a, "one").focus();
    key(header(a, "one"), "ArrowDown");
    expect(document.activeElement).toBe(header(a, "two"));
    key(document.activeElement, "ArrowDown");
    expect(document.activeElement).toBe(header(a, "one")); // three is disabled -> wraps
    key(document.activeElement, "End");
    expect(document.activeElement).toBe(header(a, "two"));
    key(document.activeElement, "Home");
    expect(document.activeElement).toBe(header(a, "one"));
  });
  it("controlled: clicks only report; setValue applies; setValue fires no callbacks", () => {
    const onChange = vi.fn();
    const a = acc({ value: [], onChange });
    header(a, "one").click();
    expect(onChange).toHaveBeenCalledWith(["one"], expect.any(Event));
    expect(a.getValue()).toEqual([]);
    a.setValue(["two"]);
    expect([panelOf(a, "two").hidden, onChange.mock.calls.length]).toEqual([false, 1]);
  });
  it("animates the height when allowed and finishes hidden; a rapid second toggle cancels the first animation", async () => {
    setAnimationsEnabled(true);
    const animations = [];
    const spy = vi.spyOn(Element.prototype, "animate").mockImplementation(function animate() {
      let resolve;
      let reject;
      const finished = new Promise((res, rej) => { resolve = res; reject = rej; });
      finished.catch(() => {});
      const animation = { finished, cancel: vi.fn(() => reject(new Error("cancelled"))), finish: () => resolve() };
      animations.push(animation);
      return animation;
    });
    const a = acc();
    header(a, "one").click();
    expect([panelOf(a, "one").hidden, animations.length]).toEqual([false, 1]);
    animations[0].finish();
    await Promise.resolve();
    expect(panelOf(a, "one").style.overflow).toBe("");
    header(a, "one").click(); // closing animates, panel stays visible until the animation finishes
    expect([panelOf(a, "one").hidden, animations.length]).toEqual([false, 2]);
    header(a, "one").click(); // reopen immediately: the closing animation is cancelled and never hides the panel
    expect(animations[1].cancel).toHaveBeenCalled();
    animations[1].finish?.();
    await new Promise((r) => setTimeout(r, 0));
    expect([panelOf(a, "one").hidden, a.getValue()]).toEqual([false, ["one"]]);
    spy.mockRestore();
  });
  it("rejects duplicate ids; update({ items }) rebuilds; destroy detaches", () => {
    expect(() => Accordion({ items: [{ id: "a", title: "1" }, { id: "a", title: "2" }] })).toThrow(/unique/);
    const a = acc();
    a.update({ items: [{ id: "only", title: "Only", content: "x" }], value: ["only"] });
    expect([a.headers().length, a.getValue()]).toEqual([1, ["only"]]);
    a.destroy();
    expect(a.isConnected).toBe(false);
  });
});
