/**
 * Calendar model: pure functions, no DOM, no timezone dependence.
 *
 * A date is `{ year, month, day }` (month 1-12). It is serialised as "YYYY-MM-DD", the format of `<input type="date">`.
 * All arithmetic runs on integer day numbers (proleptic Gregorian, civil-from-days algorithm), never on `Date`, so DST changes
 * and the user's timezone cannot shift a result. The only places that use `Date`/`Intl` are the explicitly locale-related helpers
 * (names and formatting), which format a UTC-anchored date so the printed day never drifts.
 *
 * @typedef {{ year: number, month: number, day: number }} CalendarDate
 * @typedef {{ min?: string|CalendarDate|null, max?: string|CalendarDate|null, disabledDates?: Iterable<string>, isDisabled?: (date: CalendarDate) => boolean }} DateConstraints
 */

/* ------------------------------------------------------------------ basics */

export const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** @param {number} year @param {number} month 1-12 */
export const daysInMonth = (year, month) => (month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1]);

const pad = (n, width) => String(n).padStart(width, "0");

/** Strict "YYYY-MM-DD" parser. Returns null for anything that is not a real calendar date (e.g. 2023-02-30, 2023-13-01). */
export function parseISODate(value) {
  if (typeof value !== "string") return null;
  const m = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** "YYYY-MM-DD" (year padded to 4 digits). @param {CalendarDate} date */
export const formatISODate = (date) => `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;

/** Accepts an ISO string or a CalendarDate; returns a CalendarDate or null. */
export const toDate = (value) => (value == null || value === "" ? null : typeof value === "string" ? parseISODate(value) : Number.isInteger(value.year) ? { year: value.year, month: value.month, day: value.day } : null);

/** Today in the user's LOCAL timezone (not UTC). @param {Date} [now] */
export const today = (now = new Date()) => ({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });

/* ------------------------------------------------------------------ day numbers (Howard Hinnant's civil algorithms) */

/** Days since 1970-01-01 (negative before). */
export function toDayNumber({ year, month, day }) {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Inverse of toDayNumber. @param {number} n @returns {CalendarDate} */
export function fromDayNumber(n) {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

/** 0 = Sunday ... 6 = Saturday. */
export const dayOfWeek = (date) => (((toDayNumber(typeof date === "string" ? toDate(date) : date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday (4); accepts an ISO string too

/** @param {CalendarDate} date @param {number} n days (may be negative) */
export const addDays = (date, n) => fromDayNumber(toDayNumber(date) + n);

/** Adds months; the day is clamped to the target month's length (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date, n) {
  const index = date.year * 12 + (date.month - 1) + n;
  const year = Math.floor(index / 12);
  const month = (((index % 12) + 12) % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

/** Adds years; Feb 29 becomes Feb 28 in a non-leap target year. */
export const addYears = (date, n) => addMonths(date, n * 12);

export const compareDates = (a, b) => toDayNumber(a) - toDayNumber(b);
export const isSameDate = (a, b) => Boolean(a && b) && a.year === b.year && a.month === b.month && a.day === b.day;
export const isSameMonth = (a, b) => Boolean(a && b) && a.year === b.year && a.month === b.month;

/** Whole days from a to b (b - a). */
export const daysBetween = (a, b) => toDayNumber(b) - toDayNumber(a);

/** The first day of the week containing `date`. @param {number} firstDay 0 = Sunday ... 6 = Saturday */
export const startOfWeek = (date, firstDay = 0) => addDays(date, -((dayOfWeek(date) - firstDay + 7) % 7));

/* ------------------------------------------------------------------ constraints */

/** Clamp into [min, max] (either may be absent). When min > max the range is empty and `min` wins. */
export function clampDate(date, min, max) {
  const [lo, hi] = [toDate(min), toDate(max)];
  if (lo && compareDates(date, lo) < 0) return lo;
  if (hi && compareDates(date, hi) > 0) return hi;
  return date;
}

/** Is the date outside min/max, listed in disabledDates, or rejected by isDisabled? @param {CalendarDate} date @param {DateConstraints} [c] */
export function isDateDisabled(date, { min, max, disabledDates, isDisabled } = {}) {
  const [lo, hi] = [toDate(min), toDate(max)];
  if (lo && compareDates(date, lo) < 0) return true;
  if (hi && compareDates(date, hi) > 0) return true;
  if (disabledDates) {
    const key = formatISODate(date);
    if (disabledDates instanceof Set ? disabledDates.has(key) : [...disabledDates].includes(key)) return true;
  }
  // the documented contract: an ISO string first ("2026-03-07"); the parsed parts come second for code that wants them
  return Boolean(isDisabled?.(formatISODate(date), date));
}

/**
 * Move by whole days/months/years, clamped to min/max, then (if that date is disabled) onward in the same direction to the nearest enabled
 * date within `limit` days. Returns the starting date unchanged when nothing enabled is reachable.
 * @param {CalendarDate} date @param {{ days?: number, months?: number, years?: number }} delta @param {DateConstraints} [constraints]
 */
export function moveDate(date, { days = 0, months = 0, years = 0 }, constraints = {}, limit = 366) {
  let target = addDays(addMonths(date, months + years * 12), days);
  target = clampDate(target, constraints.min, constraints.max);
  if (!isDateDisabled(target, constraints)) return target;
  const direction = compareDates(target, date) >= 0 ? 1 : -1;
  for (let i = 1; i <= limit; i++) {
    const candidate = addDays(target, direction * i);
    if (compareDates(clampDate(candidate, constraints.min, constraints.max), candidate) !== 0) break; // left the allowed window
    if (!isDateDisabled(candidate, constraints)) return candidate;
  }
  return date;
}

/* ------------------------------------------------------------------ month grid and navigation */

/**
 * Weeks of a month, padded with days of the neighbouring months.
 * @param {number} year @param {number} month 1-12
 * @param {{ firstDay?: number, fixedWeeks?: boolean }} [options] firstDay 0 = Sunday; fixedWeeks always returns 6 rows
 * @returns {{ date: CalendarDate, iso: string, inMonth: boolean }[][]}
 */
export function getMonthGrid(year, month, { firstDay = 0, fixedWeeks = false } = {}) {
  const first = { year, month, day: 1 };
  const start = startOfWeek(first, firstDay);
  const leading = daysBetween(start, first);
  const rows = fixedWeeks ? 6 : Math.ceil((leading + daysInMonth(year, month)) / 7);
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const date = addDays(start, r * 7 + c);
      return { date, iso: formatISODate(date), inMonth: date.month === month && date.year === year };
    }));
}

/** Can the visible month move backwards/forwards without leaving [min, max]? */
export const canGoToPreviousMonth = (year, month, min) => { const lo = toDate(min); return !lo || compareDates({ year, month, day: 1 }, { year: lo.year, month: lo.month, day: 1 }) > 0; };
export const canGoToNextMonth = (year, month, max) => { const hi = toDate(max); return !hi || compareDates({ year, month, day: 1 }, { year: hi.year, month: hi.month, day: 1 }) < 0; };

/* ------------------------------------------------------------------ ranges */

/** Order two dates into { start, end }. */
export const normalizeRange = (a, b) => (compareDates(a, b) <= 0 ? { start: a, end: b } : { start: b, end: a });

/** Is `date` within [start, end] inclusive? (start/end may be given in either order; null end = just the start). */
export function isInRange(date, start, end) {
  if (!start) return false;
  const { start: lo, end: hi } = normalizeRange(start, end ?? start);
  return compareDates(date, lo) >= 0 && compareDates(date, hi) <= 0;
}

/** Inclusive number of days in a range. */
export const rangeLength = (start, end) => Math.abs(daysBetween(start, end)) + 1;

/**
 * Range picking: the first click sets the start, the second sets the end (clicking an earlier date swaps them), a click after a
 * complete range starts over. `minLength`/`maxLength` (inclusive days) are enforced: a second click that would break them is ignored.
 * @param {{ start: CalendarDate|null, end: CalendarDate|null }} state @param {CalendarDate} date
 * @param {{ minLength?: number, maxLength?: number }} [limits]
 * @returns {{ start: CalendarDate|null, end: CalendarDate|null }}
 */
export function pickRangeDate(state, date, { minLength, maxLength } = {}) {
  if (!state.start || state.end) return { start: date, end: null };
  const { start, end } = normalizeRange(state.start, date);
  const length = rangeLength(start, end);
  if ((minLength && length < minLength) || (maxLength && length > maxLength)) return state;
  return { start, end };
}

/* ------------------------------------------------------------------ locale helpers (UTC-anchored: the printed day never drifts) */

/** A Date at 12:00 UTC on the given calendar day: formatted with timeZone "UTC" it prints that exact day in every timezone. */
const utc = ({ year, month, day }) => {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(12, 0, 0, 0);
  return d;
};

/** Locale-formatted date, e.g. formatDate(d, "de-DE", { dateStyle: "long" }) -> "29. Oktober 2026". */
export function formatDate(date, locale, options = { dateStyle: "long" }) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(utc(date));
}
/** Localised month name. @param {number} month 1-12 */
export const getMonthName = (month, locale, style = "long") => formatDate({ year: 2000, month, day: 1 }, locale, { month: style });

/** Weekday names in display order starting at `firstDay` (0 = Sunday). */
export function getWeekdayNames(locale, firstDay = 0, style = "short") {
  return Array.from({ length: 7 }, (_, i) => formatDate(addDays({ year: 2023, month: 1, day: 1 }, (firstDay + i) % 7), locale, { weekday: style })); // 2023-01-01 is a Sunday
}

const SUNDAY_REGIONS = new Set(["US", "CA", "MX", "JP", "BR", "IN", "AU", "IL", "KR", "TW", "HK", "PH", "ZA", "SA", "CO", "PE", "VE", "SG", "TH", "ID", "AR"]);
/**
 * First day of the week for a locale (0 = Sunday ... 6 = Saturday). Uses Intl.Locale week info where the platform provides it,
 * otherwise a small table of Sunday-first regions, otherwise Monday.
 */
export function getFirstDayOfWeek(locale) {
  try {
    const l = new Intl.Locale(locale);
    const info = typeof l.getWeekInfo === "function" ? l.getWeekInfo() : l.weekInfo;
    if (info?.firstDay) return info.firstDay % 7; // 1 = Monday ... 7 = Sunday
    const region = l.region ?? l.maximize().region;
    return SUNDAY_REGIONS.has(region) ? 0 : 1;
  } catch {
    return 0;
  }
}

/* ------------------------------------------------------------------ time */

/** Strict "HH:MM" or "HH:MM:SS" (24-hour) parser; returns null when out of range. */
export function parseTime(value) {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value ?? ""));
  if (!m) return null;
  const [hour, minute, second] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  return hour > 23 || minute > 59 || second > 59 ? null : { hour, minute, second };
}
/** "HH:MM" (or "HH:MM:SS" with `seconds`). */
export const formatTime = ({ hour, minute, second = 0 }, { seconds = false } = {}) => `${pad(hour, 2)}:${pad(minute, 2)}${seconds ? `:${pad(second, 2)}` : ""}`;
export const timeToSeconds = ({ hour, minute, second = 0 }) => hour * 3600 + minute * 60 + second;
export const compareTimes = (a, b) => timeToSeconds(a) - timeToSeconds(b);

/** 24h -> { hour12: 1-12, period: "AM"|"PM" } (12:00 AM is midnight, 12:00 PM is noon). */
export const to12Hour = (hour) => ({ hour12: hour % 12 === 0 ? 12 : hour % 12, period: hour < 12 ? "AM" : "PM" });
/** Inverse of to12Hour. */
export const from12Hour = (hour12, period) => (hour12 % 12) + (period === "PM" ? 12 : 0);

/**
 * Selectable times at a fixed step, optionally within [min, max] ("HH:MM").
 * @param {{ step?: number, min?: string, max?: string }} [options] step in minutes (1-1440)
 * @returns {string[]} "HH:MM" values
 */
export function getTimeOptions({ step = 30, min = "00:00", max = "23:59" } = {}) {
  const size = Math.min(1440, Math.max(1, Math.trunc(step) || 30));
  const lo = timeToSeconds(parseTime(min) ?? { hour: 0, minute: 0 }) / 60;
  const hi = timeToSeconds(parseTime(max) ?? { hour: 23, minute: 59 }) / 60;
  const out = [];
  for (let t = Math.ceil(lo / size) * size; t <= hi; t += size) out.push(formatTime({ hour: Math.floor(t / 60), minute: t % 60 }));
  return out;
}

/** "YYYY-MM-DDTHH:MM" (the datetime-local format). Returns { date, time } or null. */
export function parseDateTimeLocal(value) {
  const m = /^(\d{4,6}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2})?)$/.exec(String(value ?? ""));
  const date = m && parseISODate(m[1]);
  const time = m && parseTime(m[2]);
  return date && time ? { date, time } : null;
}
export const formatDateTimeLocal = (date, time, options) => `${formatISODate(date)}T${formatTime(time, options)}`;
