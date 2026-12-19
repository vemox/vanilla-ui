import { describe, expect, it } from "vitest";
import * as m from "../src/components/dates/calendar-model.js";

const d = (year, month, day) => ({ year, month, day });
const iso = (date) => m.formatISODate(date);

describe("leap years and month lengths", () => {
  it("follows the Gregorian rule: divisible by 4, except centuries unless divisible by 400", () => {
    expect([1900, 2000, 2023, 2024, 2100, 2400].map(m.isLeapYear)).toEqual([false, true, false, true, false, true]);
    expect([m.daysInMonth(2024, 2), m.daysInMonth(2023, 2), m.daysInMonth(1900, 2)]).toEqual([29, 28, 28]);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((mo) => m.daysInMonth(2023, mo))).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  });
});

describe("parseISODate / formatISODate", () => {
  it("parses real dates and round-trips them", () => {
    expect(m.parseISODate("2026-10-29")).toEqual(d(2026, 10, 29));
    expect(m.parseISODate("2024-02-29")).toEqual(d(2024, 2, 29));
    expect(iso(d(2026, 1, 5))).toBe("2026-01-05");
    expect(iso(d(7, 3, 9))).toBe("0007-03-09");
  });
  it("rejects dates that do not exist or are malformed (never rolls over like `new Date`)", () => {
    for (const bad of ["2023-02-29", "2023-02-30", "2023-04-31", "2023-13-01", "2023-00-10", "2023-01-00", "2023-1-5", "23-01-05", "2023/01/05", "2023-01-05T10:00", " 2023-01-05", "", "tomorrow", null, undefined, 20230105, "0000-01-01"]) {
      expect(m.parseISODate(bad)).toBeNull();
    }
  });
  it("toDate accepts strings and objects, and treats empty values as null; today() uses LOCAL date parts", () => {
    expect([m.toDate("2026-10-29"), m.toDate(d(2026, 10, 29)), m.toDate(""), m.toDate(null), m.toDate("nope")]).toEqual([d(2026, 10, 29), d(2026, 10, 29), null, null, null]);
    expect([m.today(new Date(2026, 9, 29, 23, 59)), m.today(new Date(2026, 0, 1, 0, 0))]).toEqual([d(2026, 10, 29), d(2026, 1, 1)]);
  });
});

describe("day numbers", () => {
  it("anchors at 1970-01-01 = 0 and matches known epoch days", () => {
    expect([m.toDayNumber(d(1970, 1, 1)), m.toDayNumber(d(1970, 1, 2)), m.toDayNumber(d(1969, 12, 31)), m.toDayNumber(d(2000, 1, 1)), m.toDayNumber(d(2024, 2, 29))]).toEqual([0, 1, -1, 10957, 19782]);
  });
  it("agrees with the platform's UTC arithmetic for every day of 1900-2100 (dates, round trips and weekdays)", () => {
    let n = m.toDayNumber(d(1900, 1, 1));
    const end = m.toDayNumber(d(2100, 12, 31));
    const dt = new Date(Date.UTC(1900, 0, 1));
    for (; n <= end; n++) {
      const date = m.fromDayNumber(n);
      if (date.year !== dt.getUTCFullYear() || date.month !== dt.getUTCMonth() + 1 || date.day !== dt.getUTCDate()) throw new Error(`mismatch at day ${n}: ${iso(date)} vs ${dt.toISOString()}`);
      if (m.toDayNumber(date) !== n) throw new Error(`round trip failed at ${n}`);
      if (m.dayOfWeek(date) !== dt.getUTCDay()) throw new Error(`weekday mismatch at ${iso(date)}`);
      dt.setUTCDate(dt.getUTCDate() + 1);
    }
    expect(n).toBeGreaterThan(m.toDayNumber(d(2100, 12, 31)));
  });
  it("handles year 1 and far-future years; knows famous weekdays (0 = Sunday)", () => {
    expect(m.fromDayNumber(m.toDayNumber(d(1, 1, 1)))).toEqual(d(1, 1, 1));
    expect(m.fromDayNumber(m.toDayNumber(d(9999, 12, 31)))).toEqual(d(9999, 12, 31));
    expect(m.addDays(d(9999, 12, 31), 1)).toEqual(d(10000, 1, 1));
    expect([d(1970, 1, 1), d(2000, 1, 1), d(2024, 2, 29), d(2026, 10, 29), d(2023, 1, 1)].map(m.dayOfWeek)).toEqual([4, 6, 4, 4, 0]);
  });
});

describe("addDays / addMonths / addYears", () => {
  it("rolls over month, year and leap-day boundaries", () => {
    expect(m.addDays(d(2026, 10, 31), 1)).toEqual(d(2026, 11, 1));
    expect(m.addDays(d(2026, 12, 31), 1)).toEqual(d(2027, 1, 1));
    expect(m.addDays(d(2024, 2, 28), 1)).toEqual(d(2024, 2, 29));
    expect(m.addDays(d(2024, 2, 29), 1)).toEqual(d(2024, 3, 1));
    expect(m.addDays(d(2023, 2, 28), 1)).toEqual(d(2023, 3, 1));
    expect(m.addDays(d(2026, 1, 1), -1)).toEqual(d(2025, 12, 31));
    expect(m.addDays(d(2026, 3, 1), 366)).toEqual(d(2027, 3, 2));
  });
  it("is not affected by DST transitions: +1 day is always the next calendar day", () => {
    // US spring-forward 2026-03-08, US fall-back 2026-11-01, EU 2026-03-29 / 2026-10-25
    const cases = [[d(2026, 3, 7), d(2026, 3, 8)], [d(2026, 10, 31), d(2026, 11, 1)], [d(2026, 3, 28), d(2026, 3, 29)], [d(2026, 10, 24), d(2026, 10, 25)], [d(2026, 3, 8), d(2026, 3, 9)], [d(2026, 11, 1), d(2026, 11, 2)]];
    for (const [start, expected] of cases) {
      expect(m.addDays(start, 1)).toEqual(expected);
      expect(m.daysBetween(start, expected)).toBe(1);
    }
  });
  it("addMonths clamps the day to the target month; addYears turns Feb 29 into Feb 28 in a non-leap year", () => {
    expect(m.addMonths(d(2023, 1, 31), 1)).toEqual(d(2023, 2, 28));
    expect(m.addMonths(d(2024, 1, 31), 1)).toEqual(d(2024, 2, 29));
    expect(m.addMonths(d(2026, 3, 31), -1)).toEqual(d(2026, 2, 28));
    expect(m.addMonths(d(2026, 10, 31), 1)).toEqual(d(2026, 11, 30));
    expect(m.addMonths(d(2026, 11, 15), 3)).toEqual(d(2027, 2, 15));
    expect(m.addMonths(d(2026, 1, 15), -1)).toEqual(d(2025, 12, 15));
    expect(m.addMonths(d(2026, 1, 15), -13)).toEqual(d(2024, 12, 15));
    expect(m.addYears(d(2024, 2, 29), 1)).toEqual(d(2025, 2, 28));
    expect(m.addYears(d(2024, 2, 29), 4)).toEqual(d(2028, 2, 29));
    expect(m.addYears(d(2026, 10, 29), -26)).toEqual(d(2000, 10, 29));
  });
});

describe("comparison and weeks", () => {
  it("compares, detects same day / same month, and counts days between", () => {
    expect(m.compareDates(d(2026, 1, 1), d(2026, 1, 2))).toBeLessThan(0);
    expect(m.compareDates(d(2026, 2, 1), d(2025, 12, 31))).toBeGreaterThan(0);
    expect([m.isSameDate(d(2026, 1, 1), d(2026, 1, 1)), m.isSameDate(d(2026, 1, 1), null), m.isSameMonth(d(2026, 1, 1), d(2026, 1, 31)), m.isSameMonth(d(2026, 1, 1), d(2025, 1, 1))]).toEqual([true, false, true, false]);
    expect(m.daysBetween(d(2024, 2, 28), d(2024, 3, 1))).toBe(2);
  });
  it("startOfWeek respects the first day of the week (a Sunday belongs to the PREVIOUS Monday-first week)", () => {
    const thursday = d(2026, 10, 29);
    expect([iso(m.startOfWeek(thursday, 0)), iso(m.startOfWeek(thursday, 1)), iso(m.startOfWeek(thursday, 6)), iso(m.startOfWeek(d(2026, 10, 25), 0)), iso(m.startOfWeek(d(2026, 10, 25), 1))]).toEqual(["2026-10-25", "2026-10-26", "2026-10-24", "2026-10-25", "2026-10-19"]);
  });
});

describe("month grid", () => {
  it("October 2026 (Mon-first): starts Mon 28 Sep, 5 rows, ends Sun 1 Nov; Sunday-first has different padding but the same in-month days", () => {
    const grid = m.getMonthGrid(2026, 10, { firstDay: 1 });
    expect([grid.length, grid.every((w) => w.length === 7), grid[0][0].iso, grid[0][0].inMonth, grid[0][3].iso, grid.at(-1).at(-1).iso, grid.flat().filter((c) => c.inMonth).length]).toEqual([5, true, "2026-09-28", false, "2026-10-01", "2026-11-01", 31]);
    const sunday = m.getMonthGrid(2026, 10, { firstDay: 0 });
    expect(sunday[0][0].iso).toBe("2026-09-27");
    expect(sunday.flat().filter((c) => c.inMonth).map((c) => c.date.day)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  });
  it("February 2026 starts on a Sunday: 4 rows Sunday-first, 5 Monday-first; fixedWeeks always gives 6", () => {
    expect([m.getMonthGrid(2026, 2, { firstDay: 0 }).length, m.getMonthGrid(2026, 2, { firstDay: 1 }).length]).toEqual([4, 5]);
    for (const [y, mo] of [[2026, 2], [2026, 10], [2024, 2], [2023, 7]]) expect(m.getMonthGrid(y, mo, { fixedWeeks: true })).toHaveLength(6);
  });
  it("covers every day of every month of 2023-2025 exactly once and contiguously, for both week starts; crosses the year boundary", () => {
    for (const firstDay of [0, 1]) {
      for (let y = 2023; y <= 2025; y++) {
        for (let mo = 1; mo <= 12; mo++) {
          const cells = m.getMonthGrid(y, mo, { firstDay }).flat();
          expect(cells.length % 7).toBe(0);
          for (let i = 1; i < cells.length; i++) expect(m.daysBetween(cells[i - 1].date, cells[i].date)).toBe(1);
          expect(m.dayOfWeek(cells[0].date)).toBe(firstDay);
          expect(cells.filter((c) => c.inMonth)).toHaveLength(m.daysInMonth(y, mo));
        }
      }
    }
    expect(m.getMonthGrid(2026, 12, { firstDay: 0 }).flat().some((c) => c.iso === "2027-01-02")).toBe(true);
  });
});

describe("constraints", () => {
  const c = { min: "2026-10-10", max: "2026-10-20", disabledDates: ["2026-10-15"], isDisabled: (iso, date) => typeof iso === "string" && m.dayOfWeek(iso) === m.dayOfWeek(date) && m.dayOfWeek(iso) === 0 };
  it("flags dates outside min/max (inclusive), listed dates, and dates rejected by the predicate", () => {
    expect([9, 10, 20, 21, 15, 18, 14].map((day) => m.isDateDisabled(d(2026, 10, day), c))).toEqual([true, false, false, true, true, true, false]);
    expect(m.isDateDisabled(d(2026, 10, 14), { disabledDates: new Set(["2026-10-14"]) })).toBe(true);
    expect(m.isDateDisabled(d(1999, 1, 1), {})).toBe(false);
  });
  it("clampDate pulls dates into the window; min wins when the window is inverted", () => {
    expect([iso(m.clampDate(d(2026, 1, 1), "2026-10-10", "2026-10-20")), iso(m.clampDate(d(2027, 1, 1), "2026-10-10", "2026-10-20")), iso(m.clampDate(d(2026, 10, 12), "2026-10-10", "2026-10-20")), iso(m.clampDate(d(2026, 10, 12), "2026-10-20", "2026-10-10")), iso(m.clampDate(d(2026, 10, 12), null, undefined))]).toEqual(["2026-10-10", "2026-10-20", "2026-10-12", "2026-10-20", "2026-10-12"]);
  });
  it("moveDate clamps to the window and skips disabled days in the direction of travel; stays put when nothing is reachable", () => {
    expect(iso(m.moveDate(d(2026, 10, 14), { days: 1 }, c))).toBe("2026-10-16");
    expect(iso(m.moveDate(d(2026, 10, 16), { days: -1 }, c))).toBe("2026-10-14");
    expect(iso(m.moveDate(d(2026, 10, 17), { days: 1 }, c))).toBe("2026-10-19");
    expect(iso(m.moveDate(d(2026, 10, 19), { days: 30 }, c))).toBe("2026-10-20");
    expect(iso(m.moveDate(d(2026, 10, 12), { days: -30 }, c))).toBe("2026-10-10");
    expect(iso(m.moveDate(d(2026, 10, 12), { months: 1 }, { max: "2026-11-30" }))).toBe("2026-11-12");
    expect(iso(m.moveDate(d(2026, 10, 12), { years: 1 }, {}))).toBe("2027-10-12");
    expect(iso(m.moveDate(d(2026, 10, 12), { days: 1 }, { isDisabled: () => true }))).toBe("2026-10-12");
    expect(iso(m.moveDate(d(2026, 10, 20), { days: 1 }, c))).toBe("2026-10-20");
  });
  it("month navigation is blocked at the min/max months", () => {
    expect([m.canGoToPreviousMonth(2026, 10, "2026-10-10"), m.canGoToPreviousMonth(2026, 11, "2026-10-10"), m.canGoToNextMonth(2026, 10, "2026-10-20"), m.canGoToNextMonth(2026, 9, "2026-10-20"), m.canGoToPreviousMonth(2026, 1, null), m.canGoToNextMonth(2026, 12, undefined), m.canGoToPreviousMonth(2027, 1, "2026-12-31")]).toEqual([false, true, false, true, true, true, true]);
  });
});

describe("ranges", () => {
  it("normalises order, tests membership inclusively (either order), and counts days inclusively", () => {
    expect(m.normalizeRange(d(2026, 10, 20), d(2026, 10, 10))).toEqual({ start: d(2026, 10, 10), end: d(2026, 10, 20) });
    expect([m.isInRange(d(2026, 10, 10), d(2026, 10, 10), d(2026, 10, 20)), m.isInRange(d(2026, 10, 20), d(2026, 10, 10), d(2026, 10, 20)), m.isInRange(d(2026, 10, 21), d(2026, 10, 10), d(2026, 10, 20)), m.isInRange(d(2026, 10, 15), d(2026, 10, 20), d(2026, 10, 10)), m.isInRange(d(2026, 10, 10), d(2026, 10, 10), null), m.isInRange(d(2026, 10, 11), d(2026, 10, 10), null), m.isInRange(d(2026, 10, 11), null, null)]).toEqual([true, true, false, true, true, false, false]);
    expect([m.rangeLength(d(2026, 10, 10), d(2026, 10, 10)), m.rangeLength(d(2026, 10, 10), d(2026, 10, 20)), m.rangeLength(d(2026, 10, 20), d(2026, 10, 10))]).toEqual([1, 11, 11]);
  });
  it("pickRangeDate: first click = start, second = end (earlier date swaps), third starts over; the same day twice is a valid one-day range", () => {
    let state = m.pickRangeDate({ start: null, end: null }, d(2026, 10, 15));
    expect(state).toEqual({ start: d(2026, 10, 15), end: null });
    state = m.pickRangeDate(state, d(2026, 10, 10));
    expect(state).toEqual({ start: d(2026, 10, 10), end: d(2026, 10, 15) });
    state = m.pickRangeDate(state, d(2026, 11, 1));
    expect(state).toEqual({ start: d(2026, 11, 1), end: null });
    expect(m.pickRangeDate(state, d(2026, 11, 1))).toEqual({ start: d(2026, 11, 1), end: d(2026, 11, 1) });
  });
  it("pickRangeDate enforces min/max length by ignoring a second click that would break them", () => {
    const start = { start: d(2026, 10, 10), end: null };
    expect(m.pickRangeDate(start, d(2026, 10, 12), { minLength: 5 })).toBe(start);
    expect(m.pickRangeDate(start, d(2026, 10, 30), { maxLength: 7 })).toBe(start);
    expect(m.pickRangeDate(start, d(2026, 10, 14), { minLength: 5, maxLength: 7 })).toEqual({ start: d(2026, 10, 10), end: d(2026, 10, 14) });
  });
});

describe("locale helpers", () => {
  it("formats a date in a locale without ever drifting a day (UTC-anchored)", () => {
    expect([m.formatDate(d(2026, 10, 29), "en-US", { dateStyle: "long" }), m.formatDate(d(2026, 10, 29), "de-DE", { dateStyle: "long" }), m.formatDate(d(2026, 1, 1), "en-US", { dateStyle: "short" }), m.formatDate(d(2026, 12, 31), "en-GB", { dateStyle: "medium" })]).toEqual(["October 29, 2026", "29. Oktober 2026", "1/1/26", "31 Dec 2026"]);
  });
  it("month and weekday names respect locale and the first day of the week", () => {
    expect([m.getMonthName(3, "en-US"), m.getMonthName(3, "de-DE"), m.getMonthName(3, "en-US", "short")]).toEqual(["March", "März", "Mar"]);
    expect(m.getWeekdayNames("en-US", 0)).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(m.getWeekdayNames("en-US", 1)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(m.getWeekdayNames("en-US", 0, "long")[3]).toBe("Wednesday");
    expect(m.getWeekdayNames("de-DE", 1, "short")[0].startsWith("Mo")).toBe(true);
  });
  it("first day of week: Sunday for US/JP, Monday for most of Europe; never throws on nonsense", () => {
    expect([m.getFirstDayOfWeek("en-US"), m.getFirstDayOfWeek("ja-JP"), m.getFirstDayOfWeek("de-DE"), m.getFirstDayOfWeek("en-GB"), m.getFirstDayOfWeek("fr-FR"), m.getFirstDayOfWeek("not a locale!!")]).toEqual([0, 0, 1, 1, 1, 0]);
  });
});

describe("time helpers", () => {
  it("parses strict 24h times and rejects out-of-range or malformed values", () => {
    expect(m.parseTime("09:05")).toEqual({ hour: 9, minute: 5, second: 0 });
    expect(m.parseTime("23:59:59")).toEqual({ hour: 23, minute: 59, second: 59 });
    for (const bad of ["24:00", "12:60", "12:00:60", "9:05", "12", "12:5", "ab:cd", "", null, "12:00:00:00"]) expect(m.parseTime(bad)).toBeNull();
  });
  it("formats with optional seconds, compares, and converts between 24h and 12h clocks (midnight is 12 AM, noon is 12 PM)", () => {
    expect([m.formatTime({ hour: 9, minute: 5 }), m.formatTime({ hour: 9, minute: 5, second: 7 }, { seconds: true }), m.timeToSeconds(m.parseTime("01:01:01"))]).toEqual(["09:05", "09:05:07", 3661]);
    expect(m.compareTimes(m.parseTime("09:00"), m.parseTime("09:00:01"))).toBeLessThan(0);
    expect([0, 1, 11, 12, 13, 23].map((h) => m.to12Hour(h))).toEqual([{ hour12: 12, period: "AM" }, { hour12: 1, period: "AM" }, { hour12: 11, period: "AM" }, { hour12: 12, period: "PM" }, { hour12: 1, period: "PM" }, { hour12: 11, period: "PM" }]);
    for (let h = 0; h < 24; h++) { const { hour12, period } = m.to12Hour(h); expect(m.from12Hour(hour12, period)).toBe(h); }
  });
  it("lists time options at a step within a window; datetime-local values round-trip and reject nonsense", () => {
    expect(m.getTimeOptions({ step: 60, min: "09:00", max: "12:00" })).toEqual(["09:00", "10:00", "11:00", "12:00"]);
    expect(m.getTimeOptions({ step: 30, min: "09:10", max: "10:40" })).toEqual(["09:30", "10:00", "10:30"]);
    expect([m.getTimeOptions({ step: 15 }).length, m.getTimeOptions({ step: 0 })[1], m.getTimeOptions({ step: 1440 }), m.getTimeOptions({ min: "18:00", max: "09:00" })]).toEqual([96, "00:30", ["00:00"], []]);
    const parsed = m.parseDateTimeLocal("2026-10-29T14:30");
    expect(parsed).toEqual({ date: d(2026, 10, 29), time: { hour: 14, minute: 30, second: 0 } });
    expect(m.formatDateTimeLocal(parsed.date, parsed.time)).toBe("2026-10-29T14:30");
    expect(m.parseDateTimeLocal("2026-10-29T14:30:15")?.time.second).toBe(15);
    for (const bad of ["2026-10-29", "2026-02-30T10:00", "2026-10-29T25:00", "2026-10-29 14:30", ""]) expect(m.parseDateTimeLocal(bad)).toBeNull();
  });
});
