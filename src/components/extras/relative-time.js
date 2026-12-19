import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const UNITS = [["year", 31_536_000], ["month", 2_592_000], ["week", 604_800], ["day", 86_400], ["hour", 3600], ["minute", 60]];

/** "3 minutes ago" for `date` seen from `now`. */
export function formatRelative(date, now = Date.now(), locale) {
  const seconds = Math.round((new Date(date).getTime() - now) / 1000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of UNITS) if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
  return format.format(Math.abs(seconds) < 10 ? 0 : seconds, "second");
}

/**
 * A `<time>` that reads "5 minutes ago" and keeps itself current. The exact date is in the tooltip.
 * @param {{ date: string|number|Date, locale?: string, interval?: number }} options
 */
export function RelativeTime({ date, locale, interval = 30_000 } = {}) {
  let value = new Date(date);
  assertProp(!Number.isNaN(value.getTime()), "RelativeTime needs a valid `date`");
  const disposer = new Disposer();
  const root = h("time", { class: "vui-reltime" });
  const full = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" });
  const paint = () => {
    root.dateTime = value.toISOString();
    root.title = full.format(value);
    root.textContent = formatRelative(value, Date.now(), locale);
  };
  paint();
  const timer = setInterval(paint, interval);
  disposer.add(() => clearInterval(timer));
  return defineComponent(root, "relative-time", disposer, { setDate(next) { value = new Date(next); paint(); } });
}
