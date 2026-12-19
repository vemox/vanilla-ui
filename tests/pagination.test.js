import { afterEach, describe, expect, it, vi } from "vitest";
import { Pagination } from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); document.body.replaceChildren(); });
const labels = (p) => [...p.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));
const btn = (p, label) => p.querySelector(`button[aria-label="${label}"]`);

describe("Pagination", () => {
  it("is a named <nav> of buttons; the current page has aria-current=page; Previous is disabled on the first page", () => {
    const p = mount(Pagination({ pageCount: 5, label: "Results pages" }));
    expect([p.tagName, p.getAttribute("aria-label")]).toEqual(["NAV", "Results pages"]);
    expect(labels(p)).toEqual(["Previous page", "Page 1", "Page 2", "Page 3", "Page 4", "Page 5", "Next page"]);
    expect([btn(p, "Page 1").getAttribute("aria-current"), btn(p, "Page 2").hasAttribute("aria-current"), btn(p, "Previous page").disabled, btn(p, "Next page").disabled]).toEqual(["page", false, true, false]);
  });
  it("clicking a page or Next/Previous fires onChange(page) and moves aria-current; Next is disabled on the last page", () => {
    const onChange = vi.fn();
    const p = mount(Pagination({ pageCount: 3, onChange }));
    btn(p, "Page 3").click();
    expect([onChange.mock.calls.at(-1)[0], p.getValue(), btn(p, "Page 3").getAttribute("aria-current"), btn(p, "Next page").disabled]).toEqual([3, 3, "page", true]);
    btn(p, "Previous page").click();
    expect(p.getValue()).toBe(2);
    btn(p, "Page 2").click(); // the current page: no change event
    expect(onChange).toHaveBeenCalledTimes(2);
  });
  it("collapses long ranges with aria-hidden ellipses and a constant slot count", () => {
    const p = mount(Pagination({ pageCount: 30, defaultPage: 15 }));
    expect(labels(p)).toEqual(["Previous page", "Page 1", "Page 14", "Page 15", "Page 16", "Page 30", "Next page"]);
    expect(p.querySelectorAll("li[aria-hidden=true]")).toHaveLength(2);
    const slots = new Set();
    for (let page = 1; page <= 30; page++) { p.setValue(page); slots.add(p.querySelectorAll("li").length); }
    expect([...slots]).toEqual([9]); // previous + 7 slots + next, wherever the current page is
    expect(p.querySelector("li[aria-hidden=true]").className).toBe("vui-pagination__gap"); // an ellipsis is as wide as a button
  });
  it("keeps focus on the logical control after a click re-renders the list (page button, Next, and a button that becomes disabled)", () => {
    const p = mount(Pagination({ pageCount: 20 }));
    btn(p, "Page 3").focus();
    btn(p, "Page 3").click();
    expect(document.activeElement.getAttribute("aria-label")).toBe("Page 3");
    btn(p, "Next page").focus();
    btn(p, "Next page").click();
    expect(document.activeElement.getAttribute("aria-label")).toBe("Next page");
    const last = mount(Pagination({ pageCount: 2 }));
    btn(last, "Next page").focus();
    btn(last, "Next page").click(); // Next becomes disabled: focus moves to the current page instead of being dropped
    expect(document.activeElement.getAttribute("aria-current")).toBe("page");
  });
  it("controlled: clicks only report until the app calls setValue; defaultPage and clamping of out-of-range pages", () => {
    const onChange = vi.fn();
    const c = mount(Pagination({ pageCount: 5, page: 1, onChange }));
    btn(c, "Page 4").click();
    expect([onChange.mock.calls[0][0], c.getValue()]).toEqual([4, 1]);
    c.setValue(4);
    expect(c.getValue()).toBe(4);
    expect(mount(Pagination({ pageCount: 5, defaultPage: 99 })).getValue()).toBe(5);
    expect(mount(Pagination({ pageCount: 5, defaultPage: -4 })).getValue()).toBe(1);
  });
  it("setPageCount re-renders and clamps the current page; disabled disables every button; destroy detaches", () => {
    const p = mount(Pagination({ pageCount: 10, defaultPage: 8 }));
    p.setPageCount(3);
    expect([p.getValue(), labels(p).length]).toEqual([3, 5]);
    p.update({ disabled: true });
    expect([...p.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
    p.destroy();
    expect(p.isConnected).toBe(false);
  });
});
