/** A music and voice player over the native audio element: waveform, playlist and optional non-destructive editing. */
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createEditModel } from "./edit-state.js";
import { createMediaCore, iconButton, relabel } from "./media-core.js";
import { createMediaEditor } from "./media-editor.js";
import { MediaQueue, REPEAT_MODES } from "./media-queue.js";
import { mediaUrl } from "./media-url.js";
import { createWaveform } from "./waveform.js";

/**
 * @typedef {{ id?: string, src?: string, sources?: {src:string,type?:string}[], title?: string, artist?: string, album?: string,
 *   artwork?: string, peaks?: number[], duration?: number, chapters?: {time:number,label:string}[] }} AudioTrack
 */

/**
 * @param {{ label: string, tracks?: AudioTrack[], src?: string, sources?: {src:string,type?:string}[], title?: string, artist?: string,
 *   album?: string, artwork?: string, peaks?: number[], chapters?: {time:number,label:string}[], layout?: "expanded"|"compact",
 *   playlist?: boolean, repeat?: "off"|"all"|"one", shuffle?: boolean, volume?: number, muted?: boolean, playbackRate?: number,
 *   rates?: number[], keyboard?: boolean, editing?: boolean, edit?: object, exportAdapter?: (job: {edit:any,source:any,signal:AbortSignal}) => Promise<any>,
 *   onExportData?: (json: string) => void, onPlay?: () => void, onPause?: () => void, onEnded?: () => void,
 *   onTimeUpdate?: (seconds: number) => void, onTrackChange?: (track: AudioTrack, index: number) => void,
 *   onEditChange?: (state: any, action: string) => void, onVolumeChange?: (volume: number, muted: boolean) => void,
 *   onRateChange?: (rate: number) => void, className?: string }} options
 */
export function AudioPlayer(options) {
  const props = withDefaults({ layout: "expanded", repeat: "off" }, options);
  warnUnless(props.label, "AudioPlayer needs a `label`");
  const disposer = new Disposer();
  const single = { src: props.src, sources: props.sources, title: props.title, artist: props.artist, album: props.album, artwork: props.artwork, peaks: props.peaks, chapters: props.chapters };
  const withIds = (list) => list.map((track, i) => ({ ...track, id: track.id ?? `t${i + 1}`, title: track.title || msg("Track {n}", { n: i + 1 }) }));
  let tracks = withIds(props.tracks ?? [single]);
  let index = 0;
  const edits = new Map(); // edit decisions belong to a track
  const edit = createEditModel(props.edit, (state, action) => action !== "load" && props.onEditChange?.(state, action));
  let root = null;
  const core = createMediaCore("audio", props, disposer, { edit, root: () => root });

  const compact = props.layout === "compact";
  const art = h("div", { class: "vui-audio__art" });
  const title = h("p", { class: "vui-audio__title" });
  const subtitle = h("p", { class: "vui-audio__subtitle" });
  let queue = null;

  const previous = iconButton(disposer, "previous", msg("Previous track"), "previous", () => back());
  const next = iconButton(disposer, "next", msg("Next track"), "next", () => forward(false));
  const shuffle = iconButton(disposer, "shuffle", msg("Shuffle"), "shuffle", () => api.setShuffle(!queue.getShuffle()));
  const repeat = iconButton(disposer, "repeat", msg("Repeat: off"), "repeat", () => api.setRepeat(REPEAT_MODES[(REPEAT_MODES.indexOf(queue.getRepeat()) + 1) % REPEAT_MODES.length]));

  const listed = tracks.length > 1;
  queue = MediaQueue({
    label: msg("Playlist"), items: tracks, current: tracks[0]?.id, repeat: props.repeat, shuffle: props.shuffle,
    onSelect: (item) => { go(tracks.findIndex((t) => t.id === item.id), true); },
    onReorder: (items) => { const id = tracks[index].id; tracks = items; index = tracks.findIndex((t) => t.id === id); },
    onRemove: (item) => {
      const playing = tracks[index]?.id === item.id;
      const wasPlaying = !core.media.paused;
      tracks = tracks.filter((t) => t.id !== item.id);
      edits.delete(item.id);
      if (playing) go(Math.min(index, tracks.length - 1), wasPlaying);
      else index = tracks.findIndex((t) => t.id === queue.getCurrent()?.id);
    },
  });
  disposer.add(() => queue.destroy());

  core.playButton.classList.add("vui-player__button--main");
  const waveHost = core.track;
  const transport = h("div", { class: "vui-audio__transport" }, listed ? shuffle : null, listed ? previous : null, core.playButton, listed ? next : null, listed ? repeat : null);
  const level = h("div", { class: "vui-audio__level" }, core.mute, core.volume, core.speed);
  const editor = props.editing ? createMediaEditor({ core, edit, props, disposer, source: () => tracks[index] }) : null;
  root = h("div", { class: ["vui-player", "vui-audio", props.className], "data-kind": "audio", "data-layout": compact ? "compact" : "expanded", role: "group", "aria-label": props.label, tabindex: "-1" },
    core.media,
    h("div", { class: "vui-audio__head" }, art, h("div", { class: "vui-audio__meta" }, title, subtitle)),
    h("div", { class: "vui-audio__progress" }, waveHost, core.time),
    h("div", { class: "vui-audio__controls" }, transport, level),
    core.error,
    editor,
    listed && props.playlist !== false && !compact ? queue : null);

  function describe(track) {
    title.textContent = track?.title ?? msg("Nothing selected");
    subtitle.textContent = [track?.artist, track?.album].filter(Boolean).join(" · ");
    subtitle.hidden = !subtitle.textContent;
    art.replaceChildren(track?.artwork && mediaUrl(track.artwork)
      ? h("img", { src: track.artwork, alt: msg("Artwork for {title}", { title: track.title }) })
      : AppIcon({ name: "activity" }));
    waveHost.querySelector(".vui-wave")?.remove();
    const wave = createWaveform(track?.peaks);
    if (wave) waveHost.prepend(wave);
    waveHost.toggleAttribute("data-wave", Boolean(wave));
  }
  function chaptersOf(track) {
    for (const chapter of track?.chapters ?? []) edit.addMarker({ time: chapter.time, label: chapter.label, type: "chapter" });
  }
  /** Switch to another track. Keeps playing when `andPlay`. */
  function go(to, andPlay) {
    const before = tracks[index];
    if (before && before !== tracks[to]) edits.set(before.id, edit.get());
    index = Math.max(0, to);
    const track = tracks[index];
    if (track) queue.setCurrent(track.id);
    describe(track);
    core.media.pause?.();
    const ok = core.load(track ?? {});
    core.reload();
    if (before !== track) {
      const saved = track && edits.get(track.id);
      edit.set(saved ?? {});
      if (!saved) chaptersOf(track);
      props.onTrackChange?.(track, index);
    }
    core.seekInput.value = "0";
    if (andPlay && ok) core.play();
  }
  function forward(auto) {
    const wasPlaying = auto || !core.media.paused;
    const item = queue.next(auto);
    if (!item) return false;
    const to = tracks.findIndex((t) => t.id === item.id);
    if (to === index) {
      core.seek(0);
      if (wasPlaying) core.play();
    } else go(to, wasPlaying);
    return true;
  }
  function back() {
    // like any music player: a few seconds in, "previous" first means "from the start"
    if (core.media.currentTime > 3) return core.seek(0);
    const wasPlaying = !core.media.paused;
    const item = queue.previous();
    if (item) go(tracks.findIndex((t) => t.id === item.id), wasPlaying);
    else core.seek(0);
  }
  function paintModes() {
    const mode = queue.getRepeat();
    relabel(repeat, { off: msg("Repeat: off"), all: msg("Repeat: all"), one: msg("Repeat: one") }[mode]);
    repeat.setAttribute("aria-pressed", String(mode !== "off"));
    repeat.dataset.mode = mode;
    shuffle.setAttribute("aria-pressed", String(queue.getShuffle()));
  }
  listen(disposer, core.media, "ended", () => {
    if (!props.loop && !edit.get().loop) forward(true);
  });
  listen(disposer, root, "keydown", (event) => core.shortcut(event));

  describe(tracks[0]);
  core.load(tracks[0] ?? {});
  chaptersOf(tracks[0]);
  core.init();
  paintModes();

  const api = {
    media: core.media,
    play: core.play,
    pause: core.pause,
    seek: core.seek,
    setVolume: core.setVolume,
    setRate: core.setRate,
    next: () => forward(false),
    previous: back,
    load: (i, andPlay = false) => { if (tracks[i]) go(i, andPlay); },
    getTrack: () => tracks[index] ?? null,
    getTracks: () => [...tracks],
    setTracks(list) {
      edits.clear();
      tracks = withIds(list);
      queue.setItems(tracks);
      index = 0;
      edit.set({});
      describe(tracks[0]);
      if (tracks[0]) queue.setCurrent(tracks[0].id);
      core.load(tracks[0] ?? {});
      core.reload();
      chaptersOf(tracks[0]);
    },
    setRepeat(mode) {
      queue.setRepeat(mode);
      paintModes();
    },
    setShuffle(value) {
      queue.setShuffle(value);
      paintModes();
    },
    getState: () => ({ ...core.state(), index, repeat: queue.getRepeat(), shuffle: queue.getShuffle() }),
    edit,
    getEditState: edit.get,
    setEditState: edit.set,
  };
  return defineComponent(root, "audio-player", disposer, api);
}
