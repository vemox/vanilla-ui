import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";

beforeAll(() => {
  // jsdom has no media pipeline
  HTMLMediaElement.prototype.load = () => {};
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.play = () => Promise.resolve();
});
afterEach(() => { document.body.innerHTML = ""; });
const mount = (node) => (document.body.append(node), node);
const act = (root, name) => root.querySelector(`[data-action="${name}"]`);
const fake = (media, values) => {
  for (const [key, value] of Object.entries(values)) Object.defineProperty(media, key, { configurable: true, writable: true, value });
};
const key = (node, name, extra = {}) => node.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...extra }));

describe("edit model", () => {
  it("keeps data clean, ordered and serialisable", () => {
    const seen = [];
    const edit = ui.createEditModel({ trim: { start: 5, end: 2 }, markers: [{ time: "9", type: "nonsense" }, { time: -1 }] }, (_, action) => seen.push(action));
    expect(edit.get().trim).toEqual({ start: 5, end: 5 });
    expect(edit.get().markers.map((m) => [m.time, m.type])).toEqual([[0, "marker"], [9, "marker"]]);
    edit.setSelection({ start: 8, end: 3 });
    edit.setLoop(true);
    const id = edit.addClip({ ...edit.get().selection, label: "A" });
    expect(ui.normalizeEdit(JSON.parse(JSON.stringify(edit.get())))).toEqual(edit.get());
    edit.removeClip(id);
    edit.reset();
    expect(seen).toEqual(["selection", "loop", "clip-add", "clip-remove", "reset"]);
  });
  it("scales peaks to the loudest one", () => {
    expect(ui.resamplePeaks([0, -2, 1, 0.5], 2)).toEqual([1, 0.5]);
    expect(ui.resamplePeaks([])).toEqual([]);
  });
});

describe("AudioPlayer", () => {
  const tracks = [{ src: "a.mp3", title: "One", artist: "Ann", album: "Sky", peaks: [1, 0.5], chapters: [{ time: 3, label: "Verse" }] }, { src: "b.mp3", title: "Two" }];

  it("shows the track, its waveform and the playlist", () => {
    const player = mount(ui.AudioPlayer({ label: "Music", tracks }));
    expect(player.querySelector(".vui-audio__title").textContent).toBe("One");
    expect(player.querySelector(".vui-audio__subtitle").textContent).toBe("Ann · Sky");
    expect(player.querySelectorAll(".vui-wave")).toHaveLength(1);
    expect(player.querySelectorAll(".vui-queue__item")).toHaveLength(2);
    expect(player.media.controls).toBe(false);
  });
  it("moves through tracks, repeats and shuffles, and keeps edits per track", () => {
    const changes = [];
    const player = mount(ui.AudioPlayer({ label: "Music", tracks, onTrackChange: (t) => changes.push(t.title) }));
    player.edit.addMarker({ time: 1, label: "mine" });
    act(player, "next").click();
    expect([player.getTrack().title, player.getEditState().markers.length]).toEqual(["Two", 0]);
    expect(player.querySelector(".vui-wave")).toBeNull();
    expect(player.next()).toBe(false);
    act(player, "repeat").click();
    expect(player.getState().repeat).toBe("all");
    expect(player.next()).toBe(true);
    expect(player.getEditState().markers.map((m) => m.label)).toEqual(["mine", "Verse"]);
    act(player, "shuffle").click();
    expect(act(player, "shuffle").getAttribute("aria-pressed")).toBe("true");
    expect(changes).toEqual(["Two", "One"]);
  });
  it("advances when a track ends and repeats one track when asked", () => {
    const player = mount(ui.AudioPlayer({ label: "Music", tracks, repeat: "one" }));
    const play = vi.spyOn(player.media, "play");
    player.media.dispatchEvent(new Event("ended"));
    expect([player.getState().index, play.mock.calls.length]).toEqual([0, 1]);
    player.setRepeat("off");
    player.media.dispatchEvent(new Event("ended"));
    expect(player.getTrack().title).toBe("Two");
  });
  it("reports a missing address and an ignored AbortError", async () => {
    expect(mount(ui.AudioPlayer({ label: "x", src: "javascript:alert(1)" })).querySelector("[role=alert]").hidden).toBe(false);
    const player = mount(ui.AudioPlayer({ label: "y", src: "a.mp3" }));
    player.media.play = () => Promise.reject(new DOMException("interrupted", "AbortError"));
    await player.play();
    expect(player.querySelector("[role=alert]").hidden).toBe(true);
    player.media.play = () => Promise.reject(new DOMException("no", "NotSupportedError"));
    await player.play();
    expect(player.querySelector("[role=alert]").hidden).toBe(false);
  });
  it("edits without touching the file: trim, loop, clips, markers and export", async () => {
    const changes = vi.fn();
    const exportData = vi.fn();
    const adapter = vi.fn(async () => {});
    const player = mount(ui.AudioPlayer({ label: "Edit", src: "a.mp3", editing: true, onEditChange: changes, onExportData: exportData, exportAdapter: adapter }));
    fake(player.media, { duration: 100, currentTime: 10, paused: false });
    player.media.dispatchEvent(new Event("durationchange"));
    act(player, "trim-start").click();
    key(player, "o");
    expect(player.getEditState().trim).toEqual({ start: 10, end: 10 });
    player.edit.setTrim(10, 40);
    player.media.currentTime = 40.2;
    player.media.dispatchEvent(new Event("timeupdate"));
    expect(player.media.currentTime).toBe(40);
    act(player, "in").click();
    player.media.currentTime = 50;
    act(player, "out").click();
    act(player, "loop").click();
    act(player, "clip").click();
    player.media.currentTime = 50.1;
    player.media.dispatchEvent(new Event("timeupdate"));
    expect(player.media.currentTime).toBe(40);
    act(player, "add-marker").click();
    expect(player.querySelectorAll(".vui-medit__item")).toHaveLength(2);
    act(player, "metadata").click();
    expect(JSON.parse(exportData.mock.calls[0][0]).clips).toHaveLength(1);
    act(player, "export").click();
    await vi.waitFor(() => expect(player.querySelector(".vui-medit__status").textContent).toBe("Export finished"));
    expect(adapter.mock.calls[0][0].source.src).toBe("a.mp3");
    player.querySelector("[data-remove]").click();
    expect(changes).toHaveBeenCalled();
    expect(mount(ui.AudioPlayer({ label: "plain", src: "a.mp3" })).querySelector(".vui-medit, [data-action=export]")).toBeNull();
  });
});

describe("VideoPlayer", () => {
  const options = { label: "Film", src: "a.mp4", chapters: [{ time: 0, label: "Start" }, { time: 30, label: "End" }], tracks: [{ src: "en.vtt", label: "English", default: true }] };

  it("has its own controls, chapters and subtitle choice", () => {
    const player = mount(ui.VideoPlayer(options));
    expect(player.media.controls).toBe(false);
    fake(player.media, { duration: 60, currentTime: 0 });
    player.media.dispatchEvent(new Event("durationchange"));
    expect(player.querySelectorAll(".vui-player__mark")).toHaveLength(2);
    const chapters = act(player, "chapters");
    chapters.value = "1";
    chapters.dispatchEvent(new Event("change"));
    expect(player.media.currentTime).toBe(30);
    expect(player.getState().chapter).toBe("End");
    expect(act(player, "captions").value).toBe("0");
    key(player, "c");
    expect(act(player, "captions").value).toBe("-1");
    expect(act(player, "pip")).toBeNull();
  });
  it("hides controls only while playing and idle", () => {
    vi.useFakeTimers();
    const player = mount(ui.VideoPlayer({ ...options, idleDelay: 100 }));
    fake(player.media, { paused: false });
    player.media.dispatchEvent(new Event("play"));
    vi.advanceTimersByTime(150);
    expect(player.hasAttribute("data-idle")).toBe(true);
    player.querySelector(".vui-video__stage").dispatchEvent(new Event("pointermove"));
    expect(player.hasAttribute("data-idle")).toBe(false);
    player.media.paused = true;
    player.media.dispatchEvent(new Event("pause"));
    vi.advanceTimersByTime(500);
    expect(player.hasAttribute("data-idle")).toBe(false);
    vi.useRealTimers();
  });
  it("switches quality in place and replaces the source", () => {
    const quality = vi.fn();
    const player = mount(ui.VideoPlayer({ label: "Q", qualities: [{ label: "720p", src: "720.mp4" }, { label: "1080p", src: "1080.mp4" }], onQualityChange: quality }));
    fake(player.media, { currentTime: 12, duration: 60, paused: true });
    player.setQuality(1);
    player.media.currentTime = 0;
    player.media.dispatchEvent(new Event("loadedmetadata"));
    expect(player.media.querySelector("source").getAttribute("src")).toBe("1080.mp4");
    expect([player.media.currentTime, quality.mock.calls.length]).toEqual([12, 1]);
    player.setSource({ src: "other.mp4" });
    expect(player.media.querySelector("source").getAttribute("src")).toBe("other.mp4");
    expect(player.getEditState().markers).toEqual([]);
    player.destroy();
    expect(player.media.querySelector("source")).toBeNull();
  });
  it("edits subtitles through the adapter", async () => {
    const save = vi.fn(async () => {});
    const player = mount(ui.VideoPlayer({ label: "S", src: "a.mp4", editing: true, subtitleAdapter: { load: async () => [{ start: 1, end: 2, text: "hi" }], save } }));
    await vi.waitFor(() => expect(player.querySelectorAll(".vui-subs__list li")).toHaveLength(1));
    const text = player.querySelector('.vui-subs__list [data-key="text"]');
    text.value = "hello";
    text.dispatchEvent(new Event("input", { bubbles: true }));
    act(player, "cue-save").click();
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith([{ start: 1, end: 2, text: "hello" }]));
  });
});

describe("MediaQueue", () => {
  const items = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C", artwork: "javascript:1" }];
  it("orders, wraps, shuffles with every item once and reorders by keyboard", () => {
    const onReorder = vi.fn();
    const queue = mount(ui.MediaQueue({ label: "Queue", items, current: "a", onReorder }));
    expect(queue.querySelector("img")).toBeNull();
    expect([queue.next().id, queue.next().id, queue.next()]).toEqual(["b", "c", null]);
    queue.setRepeat("all");
    expect(queue.next().id).toBe("a");
    queue.setShuffle(true);
    expect(new Set([queue.next().id, queue.next().id, queue.next().id]).size).toBe(3);
    key(queue.querySelector('[data-id="a"] [data-act="move"]'), "ArrowDown");
    expect(queue.getItems().map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(onReorder).toHaveBeenCalledTimes(1);
    queue.querySelector('[data-id="b"] [data-act="remove"]').click();
    expect(queue.getItems()).toHaveLength(2);
  });
});

describe("MediaTimeline", () => {
  it("seeks, selects and moves items from the keyboard and zooms", () => {
    const calls = { seek: vi.fn(), select: vi.fn(), change: vi.fn() };
    const timeline = mount(ui.MediaTimeline({ label: "T", duration: 60, editable: true, onSeek: calls.seek, onSelect: calls.select, onItemChange: calls.change,
      tracks: [{ id: "v", label: "Video", items: [{ id: "r", start: 10, end: 20, label: "Intro" }, { id: "m", start: 5 }, { id: "l", start: 1, locked: true }] }] }));
    const ruler = timeline.querySelector("[role=slider]");
    key(ruler, "ArrowRight");
    key(ruler, "ArrowRight", { shiftKey: true });
    expect(ruler.getAttribute("aria-valuenow")).toBe("2");
    expect(timeline.getSelection()).toEqual({ start: 1, end: 2 });
    key(timeline.querySelector('[data-item="r"]'), "ArrowRight");
    key(timeline.querySelector('[data-item="r"]'), "ArrowRight", { altKey: true });
    key(timeline.querySelector('[data-item="l"]'), "ArrowRight");
    expect(calls.change.mock.calls.map((c) => [c[1].start, c[1].end])).toEqual([[11, 21], [11, 22]]);
    key(ruler, "+");
    expect(timeline.getZoom()).toBe(2);
    expect(timeline.querySelector('[data-item="r"]').getAttribute("aria-label")).toBe("Intro, 0:11–0:22");
  });
});
