import { h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Events in order.
 * @param {{ items: {title: string, time?: string|Date, timeLabel?: string, description?: string, state?: "done"|"current"|"upcoming"}[], label?: string, locale?: string }} options
 */
export function Timeline({ items = [], label = msg("Timeline"), locale } = {}) {
  items ??= [];
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const root = h("ol", { class: "vui-timeline", "aria-label": label }, ...items.map((item) => {
    const date = item.time ? new Date(item.time) : null;
    return h("li", { class: "vui-timeline__item", "data-state": item.state ?? "done", "aria-current": item.state === "current" ? "step" : null },
      h("p", { class: "vui-timeline__title" }, item.title),
      date && !Number.isNaN(date.getTime()) ? h("time", { class: "vui-timeline__time", datetime: date.toISOString() }, item.timeLabel ?? format.format(date)) : null,
      item.description ? h("p", { class: "vui-timeline__desc" }, item.description) : null);
  }));
  return defineComponent(root, "timeline", new Disposer(), {});
}
