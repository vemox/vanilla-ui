import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";
import { layoutDay, resizeEvent, shiftEvent, spanOf, toMinutes, fromMinutes } from "../src/components/dates/scheduler-model.js";
import { mediaUrl } from "../src/components/media/media-url.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); });
const pick = (node, value, type = "change") => { node.value = value; node.dispatchEvent(new Event(type, { bubbles: true })); };
const byText = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === text);

const fields = [{ key: "name", label: "Name" }, { key: "age", label: "Age", type: "number" }, { key: "role", label: "Role", type: "select", options: ["dev", "ops"] }, { key: "on", label: "Active", type: "boolean" }];
const people = [{ name: "Ada", age: 36, role: "dev", on: true }, { name: "Grace", age: 45, role: "ops", on: false }, { name: "Alan", age: 41, role: "dev", on: false }];
const names = (query) => people.filter((p) => ui.evaluateFilter(p, query, fields)).map((p) => p.name);

describe("FilterBuilder", () => {
  it("evaluates nested groups and ignores unfinished conditions", () => {
    const or = { combinator: "or", rules: [{ field: "age", op: "gt", value: "44" }, { combinator: "and", rules: [{ field: "role", op: "equals", value: "dev" }, { field: "name", op: "startsWith", value: "ad" }] }] };
    expect(names(or)).toEqual(["Ada", "Grace"]);
    expect(names({ combinator: "and", rules: [{ field: "on", op: "equals", value: "false" }, { field: "age", op: "between", value: "40", to: "42" }] })).toEqual(["Alan"]);
    expect(names({ combinator: "and", rules: [{ field: "age", op: "gt", value: "" }, { combinator: "or", rules: [] }] })).toHaveLength(3);
    expect(names(null)).toHaveLength(3);
  });

  it("adds, edits and removes conditions and keeps typing focus", () => {
    const onChange = vi.fn();
    const builder = mount(ui.FilterBuilder({ fields, onChange, maxDepth: 2 }));
    byText(builder, "Add condition").click();
    expect(document.activeElement.getAttribute("aria-label")).toBe("Field of condition 1");
    const value = builder.querySelector("input");
    value.focus();
    pick(value, "gr", "input");
    expect(builder.querySelector("input")).toBe(value);
    expect([builder.getValue().rules[0], builder.matches(people[1]), builder.matches(people[0])]).toEqual([{ field: "name", op: "contains", value: "gr" }, true, false]);
    pick(builder.querySelector('[aria-label="Field of condition 1"]'), "age");
    expect(builder.getValue().rules[0]).toMatchObject({ field: "age", op: "equals", value: "" });
    pick(builder.querySelector('[aria-label="Operator of condition 1"]'), "between");
    expect(builder.querySelectorAll("input")).toHaveLength(2);
    byText(builder, "Add group").click();
    expect(builder.getValue().rules[1]).toMatchObject({ combinator: "or" });
    expect(builder.querySelectorAll(".vui-filter__add")).toHaveLength(3);
    builder.querySelector('[aria-label="Remove group"]').click();
    builder.querySelector('[aria-label="Remove condition 1"]').click();
    expect(builder.getValue().rules).toEqual([]);
    expect(document.activeElement.textContent).toBe("Add condition");
    expect(onChange).toHaveBeenCalled();
    builder.reset();
    expect(builder.getValue()).toEqual({ combinator: "and", rules: [] });
  });

  it("is controlled when given a value", () => {
    const builder = mount(ui.FilterBuilder({ fields, value: { combinator: "and", rules: [] } }));
    byText(builder, "Add condition").click();
    expect(builder.querySelectorAll(".vui-filter__rule")).toHaveLength(0);
    builder.setValue({ combinator: "or", rules: [{ field: "name", op: "empty" }] });
    expect(builder.querySelectorAll(".vui-filter__rule")).toHaveLength(1);
  });
});

const sales = [
  { region: "N", product: "a", q: "Q1", v: 10 }, { region: "N", product: "b", q: "Q2", v: 20 },
  { region: "S", product: "a", q: "Q1", v: 5 }, { region: "S", product: "a", q: "Q2", v: "x" },
];

describe("PivotTable", () => {
  it("aggregates cells and totals correctly, also averages", () => {
    const sum = ui.pivot(sales, { rows: ["region"], columns: ["q"], values: [{ key: "v" }] });
    expect(sum.columns).toEqual([["Q1"], ["Q2"]]);
    expect(sum.tree.map((n) => [n.label, n.cells, n.total])).toEqual([["N", [[10], [20]], [30]], ["S", [[5], [null]], [5]]]);
    expect([sum.totals, sum.grand]).toEqual([[[15], [20]], [35]]);
    const stats = ui.pivot(sales, { rows: ["region", "product"], values: [{ key: "v", aggregate: "avg" }, { key: "v", aggregate: "count" }, { key: "v", aggregate: "min" }, { key: "v", aggregate: "max" }] });
    expect(stats.grand).toEqual([35 / 3, 4, 5, 20]);
    expect(stats.tree[1].children[0].total).toEqual([5, 2, 5, 5]);
    expect(ui.pivot([], { rows: ["region"], values: [{ key: "v" }] }).grand).toEqual([null]);
  });

  it("renders a labelled table with collapsible groups and no markup from data", () => {
    const table = mount(ui.PivotTable({ label: "Sales", data: [...sales, { region: "<b>", product: "a", q: "Q1", v: 1 }], rows: ["region", "product"], columns: ["q"], values: [{ key: "v", label: "Value" }] }));
    expect(table.querySelector("caption").textContent).toBe("Sales");
    expect(table.querySelector("tbody b")).toBeNull();
    const rows = () => table.querySelectorAll("tbody tr").length;
    const open = rows();
    table.querySelector("[data-key]").click();
    expect(rows()).toBeLessThan(open);
    expect(document.activeElement.getAttribute("aria-expanded")).toBe("false");
    table.collapseAll();
    expect(rows()).toBe(3);
    table.expandAll();
    expect(rows()).toBe(open);
    table.update({ data: [] });
    expect(table.textContent).toContain("No data");
  });
});

describe("scheduler model", () => {
  it("reads, moves and resizes local times", () => {
    expect(fromMinutes(toMinutes("2026-03-31T23:45") + 30)).toBe("2026-04-01T00:15");
    expect([toMinutes("2026-02-30"), toMinutes("2026-01-01T24:00"), toMinutes("soon")]).toEqual([null, null, null]);
    const event = { start: "2026-03-28T09:00", end: "2026-03-28T10:00" };
    expect(shiftEvent(event, 1440)).toMatchObject({ start: "2026-03-29T09:00", end: "2026-03-29T10:00" });
    expect(shiftEvent({ allDay: true, start: "2026-03-01", end: "2026-03-02" }, 1440)).toMatchObject({ start: "2026-03-02", end: "2026-03-03" });
    expect(resizeEvent(event, -500).end).toBe("2026-03-28T09:15");
    const span = spanOf({ start: "2026-03-01T09:00" });
    expect(span.end - span.start).toBe(30);
  });
  it("gives overlapping events their own lanes", () => {
    const placed = layoutDay([[0, 60], [30, 90], [60, 120], [200, 210]].map(([start, end]) => ({ event: {}, start, end })));
    expect(placed.map((p) => [p.lane, p.lanes])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]]);
  });
});

describe("Scheduler", () => {
  const events = [{ id: "a", title: "Alpha", start: "2026-03-04T09:00", end: "2026-03-04T10:00" }, ...[1, 2, 3, 4].map((n) => ({ id: `d${n}`, title: `Day ${n}`, start: "2026-03-10", allDay: true }))];
  const create = (extra = {}) => mount(ui.Scheduler({ label: "Team", date: "2026-03-04", view: "week", firstDay: 1, locale: "en-US", events, ...extra }));
  const key = (el, k, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }));
  const event = (s, id) => s.querySelector(`[data-id="${id}"]`);

  it("switches views and navigates", () => {
    const onDateChange = vi.fn();
    const scheduler = create({ onDateChange });
    expect(scheduler.querySelectorAll(".vui-scheduler__column")).toHaveLength(7);
    expect(event(scheduler, "a").textContent.replace(/\u202f/g, " ")).toBe("Alpha9:00 AM, Wednesday, March 4, until 10:00 AM");
    scheduler.next();
    expect([scheduler.getDate(), onDateChange.mock.lastCall[0]]).toEqual(["2026-03-11", "2026-03-11"]);
    scheduler.setView("month");
    expect(scheduler.querySelector(".vui-scheduler__title").textContent).toBe("March 2026");
    expect(scheduler.querySelector("[data-more]").textContent).toBe("+2 more");
    scheduler.querySelector("[data-more]").click();
    expect([scheduler.getView(), scheduler.getDate()]).toEqual(["day", "2026-03-10"]);
  });

  it("moves and resizes from the keyboard and lets the app refuse", () => {
    const onEventChange = vi.fn((next) => next.start.slice(8, 10) !== "06");
    const scheduler = create({ editable: true, onEventChange });
    key(event(scheduler, "a"), "ArrowDown", { shiftKey: true });
    key(event(scheduler, "a"), "ArrowRight", { shiftKey: true });
    key(event(scheduler, "a"), "ArrowDown", { shiftKey: true, altKey: true });
    expect(scheduler.getEvents()[0]).toMatchObject({ start: "2026-03-05T09:15", end: "2026-03-05T10:30" });
    expect(document.activeElement).toBe(event(scheduler, "a"));
    key(event(scheduler, "a"), "ArrowRight", { shiftKey: true });
    expect(scheduler.getEvents()[0].start).toBe("2026-03-05T09:15");
    expect(events[0].start).toBe("2026-03-04T09:00");
  });

  it("selects slots by keyboard, per resource", () => {
    const onSlotSelect = vi.fn();
    const onEventClick = vi.fn();
    const scheduler = create({ view: "day", resources: [{ id: "r1", title: "One" }, { id: "r2", title: "Two" }], events: [{ ...events[0], resourceId: "r2" }], editable: true, onSlotSelect, onEventClick });
    const [, two] = scheduler.querySelectorAll(".vui-scheduler__column");
    two.focus();
    key(two, "ArrowDown");
    key(two, "Enter");
    expect(onSlotSelect).toHaveBeenCalledWith({ start: "2026-03-04T08:30", end: "2026-03-04T09:00", resourceId: "r2", allDay: false });
    event(scheduler, "a").click();
    expect(onEventClick.mock.lastCall[0].title).toBe("Alpha");
    key(event(scheduler, "a"), "ArrowLeft", { shiftKey: true });
    expect(scheduler.getEvents()[0].resourceId).toBe("r1");
  });
});

describe("media", () => {
  it("only loads safe addresses", () => {
    for (const url of ["https://a/b.mp4", "clip.mp4", "blob:http://x/1", "data:audio/wav;base64,AA"]) expect(mediaUrl(url)).toBe(url);
    for (const url of ["javascript:alert(1)", "java\nscript:1", "data:text/html,x", "data:image/svg+xml,<svg>", "file:///etc/passwd", ""]) expect(mediaUrl(url)).toBeNull();
  });

  it("MediaPlayer has labelled controls, follows the element and releases it", () => {
    const player = mount(ui.MediaPlayer({ label: "Clip", src: "a.mp4", tracks: [{ src: "a.vtt", label: "English" }] }));
    const video = player.querySelector("video");
    video.pause = vi.fn();
    expect([video.autoplay, video.controls]).toEqual([false, false]);
    video.dispatchEvent(new Event("play"));
    expect(player.querySelector('[data-action="play"]').getAttribute("aria-label")).toBe("Pause");
    video.dispatchEvent(new Event("pause"));
    expect(player.querySelector('[data-action="play"]').getAttribute("aria-label")).toBe("Play");
    expect(player.querySelector('[data-action="captions"]')).not.toBeNull();
    player.destroy();
    expect(video.pause).toHaveBeenCalled();
    expect(video.querySelector("source")).toBeNull();
    const bad = mount(ui.MediaPlayer({ label: "Bad", src: "javascript:1" }));
    expect(bad.querySelector("[role=alert]").hidden).toBe(false);
    expect(mount(ui.MediaPlayer({ label: "Song", src: "a.mp3" })).querySelector("audio")).not.toBeNull();
  });

  it("FilePreview picks a safe preview and revokes its address", async () => {
    const revoke = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = revoke;
    expect([ui.previewKind("image/png"), ui.previewKind("", "a.rs"), ui.previewKind("application/zip", "a.zip"), ui.previewKind("", "a.pdf")]).toEqual(["image", "text", "file", "pdf"]);
    const file = new File(["<script>alert(1)</script>"], "page.html", { type: "text/html" });
    file.slice = () => ({ text: async () => "<script>alert(1)</script>" });
    const preview = mount(ui.FilePreview({ file }));
    await vi.waitFor(() => expect(preview.querySelector("code")).not.toBeNull());
    expect(preview.querySelector("script")).toBeNull();
    expect(preview.querySelector("iframe")).toBeNull();
    preview.destroy();
    expect(revoke).toHaveBeenCalledWith("blob:preview");
    expect(mount(ui.FilePreview({ src: "javascript:1", name: "x.png" })).querySelector("img, a")).toBeNull();
  });

  it("MediaGallery opens a viewer and moves through safe items only", () => {
    const gallery = mount(ui.MediaGallery({ label: "Photos", items: [{ src: "1.png", alt: "One" }, { src: "javascript:1", alt: "No" }, { src: "2.png", alt: "Two", caption: "Second" }] }));
    const thumbs = gallery.querySelectorAll(".vui-gallery__thumb");
    expect(thumbs).toHaveLength(2);
    thumbs[0].click();
    const dialog = document.querySelector("dialog[open]");
    expect(dialog.querySelector(".vui-gallery__image").alt).toBe("One");
    dialog.querySelector('[aria-label="Previous"]').click();
    expect([gallery.getIndex(), dialog.querySelector(".vui-gallery__caption").textContent]).toEqual([1, "Second"]);
    gallery.destroy();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });
});
