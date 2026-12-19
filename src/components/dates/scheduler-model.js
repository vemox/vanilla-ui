/** Local wall-clock times as minutes, without time zones: "2026-03-05T14:30" means that time wherever it is shown. */
import { formatISODate, fromDayNumber, parseISODate, toDayNumber } from "./calendar-model.js";

export const DAY = 1440;

/** "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" -> minutes since 1970-01-01, or null. */
export function toMinutes(value) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(String(value ?? ""));
  const date = match && parseISODate(match[1]);
  if (!date || Number(match[2] ?? 0) > 23 || Number(match[3] ?? 0) > 59) return null;
  return toDayNumber(date) * DAY + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

export const dayOf = (minutes) => Math.floor(minutes / DAY);
export const isoDay = (day) => formatISODate(fromDayNumber(day));
export function fromMinutes(minutes) {
  const rest = minutes - dayOf(minutes) * DAY;
  return `${isoDay(dayOf(minutes))}T${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`;
}

/** Start and end in minutes (end exclusive). All-day events cover whole days; `end` names their last day. Invalid -> null. */
export function spanOf(event) {
  const start = toMinutes(event.start);
  if (start === null) return null;
  const end = toMinutes(event.end);
  if (event.allDay) {
    const first = dayOf(start) * DAY;
    return { start: first, end: (end === null ? dayOf(start) : Math.max(dayOf(start), dayOf(end))) * DAY + DAY };
  }
  return { start, end: end === null || end <= start ? start + 30 : end };
}

export const onDay = (span, day) => span.start < (day + 1) * DAY && span.end > day * DAY;

/** Move by `minutes`, keeping the duration and the format of the event. */
export function shiftEvent(event, minutes) {
  const span = spanOf(event);
  if (event.allDay) return { ...event, start: isoDay(dayOf(span.start + minutes)), end: isoDay(dayOf(span.end + minutes) - 1) };
  return { ...event, start: fromMinutes(span.start + minutes), end: fromMinutes(span.end + minutes) };
}

/** Change the end of a timed event by `minutes`; it keeps at least `minimum` minutes. */
export function resizeEvent(event, minutes, minimum = 15) {
  const span = spanOf(event);
  return { ...event, end: fromMinutes(Math.max(span.start + minimum, span.end + minutes)) };
}

/**
 * Place the timed events of one column: overlapping events share the width in lanes.
 * @param {{ event: object, start: number, end: number }[]} items clipped to the day
 * @returns {{ event: object, start: number, end: number, lane: number, lanes: number }[]}
 */
export function layoutDay(items) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const result = [];
  let cluster = [];
  let ends = [];
  let limit = -Infinity;
  const close = () => {
    for (const item of cluster) item.lanes = ends.length;
    result.push(...cluster);
    cluster = [];
    ends = [];
  };
  for (const item of sorted) {
    if (item.start >= limit) close();
    let lane = ends.findIndex((end) => end <= item.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = item.end;
    limit = Math.max(cluster.length ? limit : item.end, item.end);
    cluster.push({ ...item, lane, lanes: 1 });
  }
  close();
  return result;
}
