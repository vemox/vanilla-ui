/** A live log: virtualised rows, search and severity filters, pause, follow and export. */
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { VirtualList } from "../extras/virtual-list.js";
import { copyText, download, safeStringify, toolButton } from "./toolkit.js";

export const LOG_LEVELS = Object.freeze(["debug", "info", "warn", "error"]);

/** @typedef {{ message: string, level?: "debug"|"info"|"warn"|"error", time?: number|string|Date, source?: string, data?: any }} LogEntry */

const normalise = (entry) => {
  const source = typeof entry === "string" ? { message: entry } : entry;
  const time = source.time == null ? null : new Date(source.time);
  return { ...source, message: String(source.message ?? ""), level: LOG_LEVELS.includes(source.level) ? source.level : "info", time: time && !Number.isNaN(time.getTime()) ? time.getTime() : null };
};
const pad = (n, width = 2) => String(n).padStart(width, "0");
const defaultTime = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
};

/**
 * @param {{ label: string, entries?: (LogEntry|string)[], stream?: AsyncIterable<LogEntry|string>, height?: number, rowHeight?: number,
 *   maxEntries?: number, follow?: boolean, formatTime?: (ms: number) => string, onExport?: (text: string, format: "json"|"text") => void,
 *   onSelect?: (entry: LogEntry) => void, className?: string }} options
 */
export function LogViewer(options) {
  const props = withDefaults({ entries: [], height: 320, rowHeight: 28, maxEntries: 10000, follow: true, formatTime: defaultTime }, options);
  warnUnless(props.label, "LogViewer needs a `label`");
  const disposer = new Disposer();
  let entries = [];
  let visible = [];
  let held = []; // arrived while paused
  let paused = false;
  let follow = props.follow;
  let query = "";
  const levels = new Set(LOG_LEVELS);
  let selected = null;
  let frame = 0;

  const textOf = (e) => [e.time == null ? "" : props.formatTime(e.time), e.level.toUpperCase().padEnd(5), e.source ? `[${e.source}]` : "", e.message].filter(Boolean).join(" ");
  const matches = (e) => levels.has(e.level) && (!query || `${e.source ?? ""} ${e.message} ${e.data === undefined ? "" : safeStringify(e.data)}`.toLowerCase().includes(query));

  const list = VirtualList({
    label: props.label, items: [], rowHeight: props.rowHeight, height: props.height,
    render: (entry) => h("div", { class: "vui-log__row", "data-level": entry.level, "aria-current": entry === selected ? "true" : null },
      entry.time == null ? null : h("time", { class: "vui-log__time" }, props.formatTime(entry.time)),
      h("span", { class: "vui-log__level" }, entry.level),
      entry.source ? h("span", { class: "vui-log__source" }, entry.source) : null,
      h("span", { class: "vui-log__message" }, entry.message),
      entry.data !== undefined ? h("span", { class: "vui-log__more", "aria-label": msg("has details") }, "{…}") : null),
  });
  disposer.add(() => list.destroy());

  const search = h("input", { type: "search", class: "vui-control vui-log__search", placeholder: msg("Search"), "aria-label": msg("Search the log") });
  const chips = LOG_LEVELS.map((level) => {
    const chip = h("button", { type: "button", class: "vui-log__chip", "data-level": level, "aria-pressed": "true" }, level, h("span", { class: "vui-log__count" }, "0"));
    listen(disposer, chip, "click", () => {
      if (levels.has(level)) levels.delete(level);
      else levels.add(level);
      chip.setAttribute("aria-pressed", String(levels.has(level)));
      refresh();
    });
    return chip;
  });
  const pauseButton = toolButton(disposer, { action: "pause", label: msg("Pause"), icon: "pause", run: () => (paused ? resume() : pause()) });
  const latest = toolButton(disposer, { action: "latest", label: msg("Jump to latest"), icon: "chevron-down", text: msg("Latest"), run: () => setFollow(true) });
  const status = h("span", { class: "vui-log__status", role: "status" });
  const details = h("section", { class: "vui-log__details", "aria-label": msg("Entry details"), hidden: true });
  const empty = h("p", { class: "vui-log__empty" });
  const root = h("div", { class: ["vui-log", props.className] },
    h("div", { class: "vui-log__bar" }, search, h("div", { class: "vui-log__chips", role: "group", "aria-label": msg("Severity") }, chips), h("span", { class: "vui-log__spacer" }),
      h("span", { class: "vui-log__tools" }, pauseButton,
      toolButton(disposer, { action: "copy", label: msg("Copy visible entries"), icon: "copy", run: async () => { status.textContent = (await copyText(visible.map(textOf).join("\n"))) ? msg("Copied") : msg("Copying is not available"); } }),
      toolButton(disposer, { action: "export", label: msg("Export as JSON"), icon: "download", run: () => exportAs("json") }),
      toolButton(disposer, { action: "clear", label: msg("Clear"), icon: "trash", run: () => clear() }))),
    h("div", { class: "vui-log__body" }, list, empty, latest),
    details,
    h("div", { class: "vui-log__foot" }, status));

  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < props.rowHeight;
  function paint() {
    frame = 0;
    list.setItems(visible);
    empty.hidden = visible.length > 0;
    empty.textContent = entries.length ? msg("No entry matches the filter") : msg("Waiting for entries");
    for (const chip of chips) chip.lastElementChild.textContent = String(entries.filter((e) => e.level === chip.dataset.level).length);
    status.textContent = paused ? msg("Paused, {count} new entries held", { count: held.length })
      : msg("{shown} of {total} entries", { shown: visible.length, total: entries.length });
    latest.hidden = follow || !visible.length;
    if (follow) list.scrollTop = visible.length * props.rowHeight;
  }
  const schedule = () => { frame ||= requestAnimationFrame(paint); };
  function refresh() {
    visible = entries.filter(matches);
    paint();
  }
  function add(batch) {
    for (const entry of batch) {
      entries.push(entry);
      if (matches(entry)) visible.push(entry);
    }
    const over = entries.length - props.maxEntries;
    if (over > 0) {
      const gone = new Set(entries.splice(0, over));
      const before = visible.length;
      visible = visible.filter((e) => !gone.has(e));
      // keep what the reader is looking at in place
      if (!follow) list.scrollTop -= (before - visible.length) * props.rowHeight;
    }
    schedule();
  }
  function append(input) {
    const batch = (Array.isArray(input) ? input : [input]).map(normalise);
    if (!paused) return add(batch);
    held.push(...batch);
    if (held.length > props.maxEntries) held.splice(0, held.length - props.maxEntries);
    schedule();
  }
  function pause() {
    paused = true;
    pauseButton.replaceChildren(...toolButton(new Disposer(), { label: "", icon: "play", run: () => {} }).childNodes);
    pauseButton.setAttribute("aria-label", msg("Resume"));
    pauseButton.title = msg("Resume");
    paint();
  }
  function resume() {
    paused = false;
    pauseButton.replaceChildren(...toolButton(new Disposer(), { label: "", icon: "pause", run: () => {} }).childNodes);
    pauseButton.setAttribute("aria-label", msg("Pause"));
    pauseButton.title = msg("Pause");
    const batch = held;
    held = [];
    add(batch);
    paint();
  }
  function setFollow(value) {
    follow = Boolean(value);
    paint();
  }
  function select(entry) {
    selected = entry;
    details.hidden = !entry;
    if (entry) {
      details.replaceChildren(
        h("div", { class: "vui-log__detailhead" }, h("strong", {}, textOf(entry)),
          toolButton(new Disposer(), { action: "copy-entry", label: msg("Copy entry"), icon: "copy", run: () => copyText(safeStringify(entry, 2)) }),
          toolButton(new Disposer(), { action: "close-details", label: msg("Close details"), icon: "close", run: () => select(null) })),
        h("pre", { class: "vui-log__json", tabindex: "0" }, entry.data === undefined ? entry.message : safeStringify(entry.data, 2)));
      props.onSelect?.(entry);
    }
    list.setItems(visible);
  }
  function exportAs(format = "json") {
    const text = format === "text" ? visible.map(textOf).join("\n") : safeStringify(visible, 2);
    if (props.onExport) props.onExport(text, format);
    else download(format === "text" ? "log.txt" : "log.json", text, format === "text" ? "text/plain" : "application/json");
    return text;
  }
  function clear() {
    entries = [];
    visible = [];
    held = [];
    select(null);
    paint();
  }
  /** Read from a stream until it ends, fails or the returned function is called. */
  function connect(stream) {
    let open = true;
    const iterator = stream[Symbol.asyncIterator]();
    const stop = () => {
      if (!open) return;
      open = false;
      iterator.return?.();
    };
    (async () => {
      try {
        for (let step = await iterator.next(); open && !step.done; step = await iterator.next()) append(step.value);
      } catch (failure) {
        if (open) append({ level: "error", source: "log-viewer", message: msg("The log stream stopped: {reason}", { reason: failure?.message ?? String(failure) }) });
      }
    })();
    disposer.add(stop);
    return stop;
  }

  listen(disposer, search, "input", () => { query = search.value.trim().toLowerCase(); refresh(); });
  // Our own scrolling always ends at the bottom, so a position above it means the reader scrolled away.
  listen(disposer, list, "scroll", () => {
    const bottom = atBottom();
    if (bottom !== follow) setFollow(bottom);
  }, { passive: true });
  listen(disposer, list, "click", (event) => {
    const row = /** @type {Element} */ (event.target).closest("[role=listitem]");
    if (row) select(visible[Number(row.getAttribute("aria-posinset")) - 1] ?? null);
  });
  listen(disposer, list, "keydown", (event) => {
    if (event.key === "Escape" && selected) { event.preventDefault(); return select(null); }
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !visible.length) return;
    event.preventDefault();
    follow = false;
    const index = Math.min(Math.max((selected ? visible.indexOf(selected) : step > 0 ? -1 : visible.length) + step, 0), visible.length - 1);
    const top = index * props.rowHeight;
    if (top < list.scrollTop || top + props.rowHeight > list.scrollTop + list.clientHeight) list.scrollTop = Math.max(0, top - list.clientHeight / 2);
    select(visible[index]);
    paint();
  });
  disposer.add(() => cancelAnimationFrame(frame));
  // a viewer built off screen can only go to the newest entry once it has a size
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => { if (follow) list.scrollTop = list.scrollHeight; });
    observer.observe(list);
    disposer.add(() => observer.disconnect());
  }

  entries = props.entries.map(normalise).slice(-props.maxEntries);
  refresh();
  const api = {
    append,
    clear,
    pause,
    resume,
    isPaused: () => paused,
    setFollow,
    isFollowing: () => follow,
    /** @param {{ text?: string, levels?: string[] }} [filter] */
    setFilter({ text, levels: wanted } = {}) {
      if (text !== undefined) {
        query = String(text).trim().toLowerCase();
        search.value = String(text);
      }
      if (wanted) {
        levels.clear();
        wanted.forEach((l) => levels.add(l));
        chips.forEach((c) => c.setAttribute("aria-pressed", String(levels.has(c.dataset.level))));
      }
      refresh();
    },
    getEntries: () => [...entries],
    getVisibleEntries: () => [...visible],
    exportAs,
    connect,
  };
  const component = defineComponent(root, "log-viewer", disposer, api);
  if (props.stream) connect(props.stream);
  return component;
}
