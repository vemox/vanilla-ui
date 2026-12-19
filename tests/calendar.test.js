import { afterEach, describe, expect, it, vi } from "vitest";
import { Calendar } from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
const cal = (o = {}) => mount(Calendar({ today: "2026-10-29", locale: "en-US", ...o }));
const day = (c, iso) => c.querySelector(`button[data-date="${iso}"]`);
const heading = (c) => c.querySelector("h2").textContent;
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
const focusedIso = () => document.activeElement?.dataset?.date;
const tabStops = (c) => [...c.querySelectorAll("button[data-date]")].filter((b) => b.tabIndex === 0).map((b) => b.dataset.date);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); document.body.replaceChildren(); });

describe("structure and accessibility", () => {
  it("is a labelled group with a live-region heading and a grid labelled by it", () => {
    const c = cal({ label: "Departure date" });
    expect([c.getAttribute("role"), c.getAttribute("aria-label"), heading(c), c.querySelector("h2").getAttribute("aria-live")]).toEqual(["group", "Departure date", "October 2026", "polite"]);
    expect(c.querySelector("[role=grid]").getAttribute("aria-labelledby")).toBe(c.querySelector("h2").id);
    expect([...c.querySelectorAll("th")].map((th) => [th.textContent, th.getAttribute("scope"), th.getAttribute("abbr")])).toEqual([
      ["Sun", "col", "Sunday"], ["Mon", "col", "Monday"], ["Tue", "col", "Tuesday"], ["Wed", "col", "Wednesday"], ["Thu", "col", "Thursday"], ["Fri", "col", "Friday"], ["Sat", "col", "Saturday"]]);
    expect([c.querySelectorAll("tbody tr").length, c.querySelectorAll("td[role=gridcell]").length]).toEqual([5, 35]);
  });
  it("every day button has a full spoken name; today is aria-current=date; exactly one day is in the tab order (the selected date, else today)", () => {
    const c = cal();
    expect([day(c, "2026-10-29").getAttribute("aria-label"), day(c, "2026-10-29").getAttribute("aria-current"), c.querySelectorAll("[aria-current=date]").length, day(c, "2026-10-30").hasAttribute("aria-current")]).toEqual(["Thursday, October 29, 2026", "date", 1, false]);
    expect(tabStops(c)).toEqual(["2026-10-29"]);
    expect(tabStops(cal({ defaultValue: "2026-10-05" }))).toEqual(["2026-10-05"]);
  });
  it("is localised: German month name and Monday-first weeks; firstDay overrides the locale", () => {
    const de = cal({ locale: "de-DE" });
    expect([heading(de), de.querySelector("th").textContent.startsWith("Mo"), de.querySelector("tbody tr td button").dataset.date]).toEqual(["Oktober 2026", true, "2026-09-28"]);
    expect(cal({ locale: "en-US", firstDay: 1 }).querySelector("th").textContent).toBe("Mon");
  });
});

describe("single selection", () => {
  it("clicking selects: onChange(iso, event), aria-selected on the cell, data-selected on the button", () => {
    const onChange = vi.fn();
    const c = cal({ onChange });
    day(c, "2026-10-15").click();
    expect(onChange).toHaveBeenCalledWith("2026-10-15", expect.any(Event));
    expect([c.getValue(), day(c, "2026-10-15").dataset.selected, day(c, "2026-10-15").parentElement.getAttribute("aria-selected")]).toEqual(["2026-10-15", "true", "true"]);
    day(c, "2026-10-16").click();
    expect([day(c, "2026-10-15").dataset.selected, day(c, "2026-10-15").parentElement.getAttribute("aria-selected")]).toEqual(["false", "false"]);
  });
  it("defaultValue opens on its month; controlled only reports until the app calls setValue; setValue fires no callbacks", () => {
    const c0 = cal({ defaultValue: "2027-02-14" });
    expect([heading(c0), day(c0, "2027-02-14").dataset.selected]).toEqual(["February 2027", "true"]);
    const onChange = vi.fn();
    const onMonthChange = vi.fn();
    const c = cal({ value: "2026-10-01", onChange, onMonthChange });
    day(c, "2026-10-20").click();
    expect([onChange.mock.calls[0][0], c.getValue(), day(c, "2026-10-20").dataset.selected]).toEqual(["2026-10-20", "2026-10-01", "false"]);
    c.setValue("2028-02-29");
    expect([heading(c), day(c, "2028-02-29").dataset.selected, onChange.mock.calls.length, onMonthChange.mock.calls.length]).toEqual(["February 2028", "true", 1, 0]);
  });
  it("outside-month days are shown muted and selectable (selecting moves the view); showOutsideDays: false hides them; fixedWeeks gives six rows", () => {
    const onMonthChange = vi.fn();
    const c = cal({ onMonthChange });
    expect([day(c, "2026-09-30").dataset.outside, day(c, "2026-11-01")]).toEqual(["true", null]); // October 2026 starts on a Thursday and ends on a Saturday (Sunday-first grid)
    day(c, "2026-09-30").click();
    expect([heading(c), onMonthChange.mock.calls[0][0], c.getValue()]).toEqual(["September 2026", { year: 2026, month: 9 }, "2026-09-30"]);
    const bare = cal({ showOutsideDays: false });
    expect([bare.querySelectorAll("button[data-date]").length, bare.querySelectorAll("td[aria-hidden=true]").length]).toEqual([31, 4]);
    expect(cal({ fixedWeeks: true }).querySelectorAll("tbody tr")).toHaveLength(6);
  });
});

describe("disabled dates", () => {
  const rules = { min: "2026-10-10", max: "2026-10-20", disabledDates: ["2026-10-15"], isDateDisabled: (iso) => iso === "2026-10-18" };
  it("marks min/max, listed and predicate dates aria-disabled and ignores clicks on them", () => {
    const onChange = vi.fn();
    const c = cal({ ...rules, onChange });
    for (const iso of ["2026-10-09", "2026-10-21", "2026-10-15", "2026-10-18"]) { expect(day(c, iso).getAttribute("aria-disabled")).toBe("true"); day(c, iso).click(); }
    expect(onChange).not.toHaveBeenCalled();
    expect(day(c, "2026-10-14").hasAttribute("aria-disabled")).toBe(false);
    day(c, "2026-10-14").click();
    expect(onChange).toHaveBeenCalledOnce();
  });
  it("keyboard navigation skips disabled days and stops at the window edges", () => {
    const c = cal({ ...rules, defaultValue: "2026-10-14" });
    day(c, "2026-10-14").focus();
    key(document.activeElement, "ArrowRight");
    expect(focusedIso()).toBe("2026-10-16");
    key(document.activeElement, "ArrowRight");
    key(document.activeElement, "ArrowRight");
    expect(focusedIso()).toBe("2026-10-19");
    key(document.activeElement, "ArrowRight");
    expect(focusedIso()).toBe("2026-10-20");
    key(document.activeElement, "ArrowRight");
    key(document.activeElement, "ArrowDown");
    expect(focusedIso()).toBe("2026-10-20");
  });
  it("month navigation is disabled beyond min/max, and focus is not lost when the focused nav button becomes disabled", () => {
    const c = cal({ min: "2026-09-15", max: "2026-11-15" });
    const prev = c.querySelector('button[aria-label="Previous month"]');
    const next = c.querySelector('button[aria-label="Next month"]');
    prev.focus();
    prev.click();
    expect([heading(c), prev.disabled]).toEqual(["September 2026", true]);
    expect(document.activeElement).not.toBe(document.body); // moved into the grid instead of being dropped
    expect(document.activeElement.dataset.date).toMatch(/^2026-09-/);
    next.click();
    next.click();
    expect([heading(c), next.disabled]).toEqual(["November 2026", true]);
  });
  it("the initial focus date is clamped into the window and moved off disabled days", () => {
    expect(tabStops(cal({ max: "2026-10-10" }))).toEqual(["2026-10-10"]);
    expect(tabStops(cal({ disabledDates: ["2026-10-29"] }))).toEqual(["2026-10-30"]);
  });
});

describe("keyboard navigation", () => {
  it("arrow keys move by day and by week; focus and the tab stop move together, across month boundaries", () => {
    const c = cal();
    day(c, "2026-10-29").focus();
    key(document.activeElement, "ArrowLeft");
    expect(focusedIso()).toBe("2026-10-28");
    key(document.activeElement, "ArrowUp");
    expect(focusedIso()).toBe("2026-10-21");
    key(document.activeElement, "ArrowDown");
    key(document.activeElement, "ArrowDown");
    expect([focusedIso(), heading(c), tabStops(c)]).toEqual(["2026-11-04", "November 2026", ["2026-11-04"]]);
  });
  it("Home/End jump to the first/last day of the week (Sunday-first, and Monday-first)", () => {
    const c = cal();
    day(c, "2026-10-29").focus();
    key(document.activeElement, "Home");
    expect(focusedIso()).toBe("2026-10-25");
    key(document.activeElement, "End");
    expect(focusedIso()).toBe("2026-10-31");
    const m = cal({ firstDay: 1 });
    day(m, "2026-10-29").focus();
    key(document.activeElement, "Home");
    expect(focusedIso()).toBe("2026-10-26");
    key(document.activeElement, "End");
    expect(focusedIso()).toBe("2026-11-01");
  });
  it("PageUp/PageDown change month (day clamped, e.g. Jan 31 -> Feb 28); Shift+PageUp/PageDown change year", () => {
    const onMonthChange = vi.fn();
    const c = cal({ defaultValue: "2027-01-31", onMonthChange });
    day(c, "2027-01-31").focus();
    key(document.activeElement, "PageDown");
    expect([focusedIso(), heading(c), onMonthChange.mock.calls.at(-1)[0]]).toEqual(["2027-02-28", "February 2027", { year: 2027, month: 2 }]);
    key(document.activeElement, "PageUp");
    expect(focusedIso()).toBe("2027-01-28");
    key(document.activeElement, "PageDown", { shiftKey: true });
    expect(focusedIso()).toBe("2028-01-28");
    key(document.activeElement, "PageUp", { shiftKey: true });
    key(document.activeElement, "PageUp", { shiftKey: true });
    expect(focusedIso()).toBe("2026-01-28");
  });
  it("preventDefault is called for handled keys (so the page does not scroll) and not for others; Enter/Space activate natively via click", () => {
    const onChange = vi.fn();
    const c = cal({ onChange });
    day(c, "2026-10-29").focus();
    const handled = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(handled);
    const other = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(other);
    expect([handled.defaultPrevented, other.defaultPrevented]).toEqual([true, false]);
    document.activeElement.click(); // what Enter/Space on a <button> do
    expect(onChange).toHaveBeenCalledWith("2026-10-30", expect.any(Event));
  });
});

describe("focus sync", () => {
  it("arrow keys continue from the day that really has focus, even if it got focus without our key handler (e.g. clicking a disabled day)", () => {
    const c = cal({ min: "2026-10-10", disabledDates: ["2026-10-14"], defaultValue: "2026-10-20" });
    day(c, "2026-10-14").focus(); // a disabled day: focus arrives from somewhere else than our own navigation
    expect(tabStops(c)).toEqual(["2026-10-14"]);
    key(document.activeElement, "ArrowRight");
    expect(focusedIso()).toBe("2026-10-15"); // not 2026-10-21, which is where the stale roving date (the selected 20th) would have gone
  });
});

describe("range selection", () => {
  it("first click sets the start (end null), second sets the end; an earlier second click swaps; a third restarts", () => {
    const onChange = vi.fn();
    const c = cal({ mode: "range", onChange });
    day(c, "2026-10-15").click();
    expect(onChange).toHaveBeenLastCalledWith({ start: "2026-10-15", end: null }, expect.any(Event));
    day(c, "2026-10-10").click();
    expect([onChange.mock.calls.at(-1)[0], c.getValue()]).toEqual([{ start: "2026-10-10", end: "2026-10-15" }, { start: "2026-10-10", end: "2026-10-15" }]);
    day(c, "2026-10-20").click();
    expect(c.getValue()).toEqual({ start: "2026-10-20", end: null });
  });
  it("marks the endpoints selected and the days between in-range, and previews while hovering the second date", () => {
    const c = cal({ mode: "range", defaultValue: { start: "2026-10-10", end: "2026-10-14" } });
    expect(["2026-10-10", "2026-10-14"].map((i) => day(c, i).dataset.selected)).toEqual(["true", "true"]);
    expect(["2026-10-11", "2026-10-12", "2026-10-13", "2026-10-15"].map((i) => day(c, i).dataset.inRange)).toEqual(["true", "true", "true", "false"]);
    expect(day(c, "2026-10-12").parentElement.getAttribute("aria-selected")).toBe("true");
    day(c, "2026-10-20").click();
    day(c, "2026-10-24").dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(["2026-10-21", "2026-10-22", "2026-10-23", "2026-10-25"].map((i) => day(c, i).dataset.preview)).toEqual(["true", "true", "true", "false"]);
    day(c, "2026-10-15").dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(day(c, "2026-10-17").dataset.preview).toBe("true");
    c.querySelector("tbody").dispatchEvent(new Event("pointerleave"));
    expect(c.querySelectorAll("[data-preview=true]")).toHaveLength(0);
  });
  it("enforces min/max length; keyboard previews the end as focus moves and a range may span months; controlled only reports; unknown modes throw", () => {
    const l = cal({ mode: "range", minLength: 3, maxLength: 5 });
    day(l, "2026-10-10").click();
    day(l, "2026-10-11").click();
    day(l, "2026-10-20").click();
    expect(l.getValue()).toEqual({ start: "2026-10-10", end: null });
    day(l, "2026-10-13").click();
    expect(l.getValue()).toEqual({ start: "2026-10-10", end: "2026-10-13" });
    const k = cal({ mode: "range", defaultValue: { start: "2026-10-29", end: null } });
    day(k, "2026-10-29").focus();
    key(document.activeElement, "ArrowDown");
    expect([focusedIso(), k.querySelector("[data-preview=true]") !== null]).toEqual(["2026-11-05", true]);
    document.activeElement.click();
    expect(k.getValue()).toEqual({ start: "2026-10-29", end: "2026-11-05" });
    const onChange = vi.fn();
    const c = cal({ mode: "range", value: { start: null, end: null }, onChange });
    day(c, "2026-10-10").click();
    expect([onChange.mock.calls[0][0], c.getValue()]).toEqual([{ start: "2026-10-10", end: null }, { start: null, end: null }]);
    expect(() => Calendar({ mode: "multiple" })).toThrow(/mode/);
  });
});

describe("caption dropdowns, Today, and the public API", () => {
  it("captionLayout 'dropdown' replaces the heading with month and year selects limited by min/max", () => {
    const c = cal({ captionLayout: "dropdown", min: "2024-03-01", max: "2028-12-31" });
    const month = c.querySelector('select[aria-label="Month"]');
    const year = c.querySelector('select[aria-label="Year"]');
    expect([c.querySelector("h2").hidden, [...month.options].map((o) => o.textContent).slice(0, 3), [...year.options].map((o) => o.value), [month.value, year.value]]).toEqual([true, ["January", "February", "March"], ["2024", "2025", "2026", "2027", "2028"], ["10", "2026"]]);
    year.value = "2028";
    year.dispatchEvent(new Event("change", { bubbles: true }));
    expect(c.getView()).toEqual({ year: 2028, month: 10 });
    month.value = "2";
    month.dispatchEvent(new Event("change", { bubbles: true }));
    expect([c.getView(), tabStops(c).length]).toEqual([{ year: 2028, month: 2 }, 1]);
  });
  it("the Today button (opt-in) shows today's month, focuses today and selects it in single mode", () => {
    const onChange = vi.fn();
    const c = cal({ showToday: true, defaultValue: "2025-01-01", onChange });
    [...c.querySelectorAll("button")].find((b) => b.textContent === "Today").click();
    expect([heading(c), focusedIso(), onChange.mock.calls[0][0]]).toEqual(["October 2026", "2026-10-29", "2026-10-29"]);
    expect([...cal().querySelectorAll("button")].find((b) => b.textContent === "Today").hidden).toBe(true);
  });
  it("setView/getView/focusDate/update work; destroy removes the element and its listeners", () => {
    const c = cal();
    c.setView(2027, 6);
    expect([c.getView(), heading(c)]).toEqual([{ year: 2027, month: 6 }, "June 2027"]);
    c.focusDate("2027-06-15");
    expect(focusedIso()).toBe("2027-06-15");
    c.update({ locale: "de-DE", label: "Kalender" });
    expect([heading(c), c.getAttribute("aria-label")]).toEqual(["Juni 2027", "Kalender"]);
    const onChange = vi.fn();
    const d = cal({ onChange });
    const button = day(d, "2026-10-15");
    d.destroy();
    button.click();
    expect([onChange.mock.calls.length, d.isConnected]).toEqual([0, false]);
  });
});

describe("initial month", () => {
  it("accepts a month (YYYY-MM) or a date for defaultMonth", () => {
    expect(heading(cal({ defaultMonth: "2026-03" }))).toMatch(/March 2026/);
    expect(heading(cal({ defaultMonth: "2026-05-20" }))).toMatch(/May 2026/);
    expect(heading(cal({ defaultMonth: "not a month" }))).toMatch(/October 2026/);
  });
});

describe("isDateDisabled", () => {
  it("receives the ISO date, as documented (examples build a Date from it)", () => {
    const seen = [];
    const c = cal({ defaultMonth: "2026-03", isDateDisabled: (iso) => { seen.push(iso); return [0, 6].includes(new Date(iso + "T12:00").getDay()); } });
    expect(seen.every((iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso))).toBe(true);
    expect(day(c, "2026-03-07").dataset.disabled).toBe("true"); // Saturday
    expect(day(c, "2026-03-09").dataset.disabled).toBe("false"); // Monday
  });
});
