/** What audio and video players share: the native element, its state and the basic controls. */
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { clamp } from "../../core/utilities.js";
import { playbackRule } from "./edit-state.js";
import { mediaUrl } from "./media-url.js";

export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** 75 → "1:15", 3675 → "1:01:15". */
export function clock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const tail = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(Math.floor(total / 60) % 60).padStart(2, "0")}:${tail}` : `${Math.floor(total / 60)}:${tail}`;
}

export const safeSources = (source) => (source?.sources ?? (source?.src ? [{ src: source.src, type: source.type }] : [])).filter((s) => mediaUrl(s.src));

export function iconButton(disposer, action, label, icon, run, className = "vui-player__button") {
  const node = h("button", { type: "button", class: className, "data-action": action, "aria-label": label, title: label }, icon ? AppIcon({ name: icon }) : null);
  listen(disposer, node, "click", run);
  return node;
}
export function relabel(node, label, icon) {
  node.setAttribute("aria-label", label);
  node.title = label;
  if (icon && node.firstElementChild?.getAttribute("data-icon") !== icon) node.replaceChildren(AppIcon({ name: icon }));
}

/**
 * Create the media element and the controls that both players use.
 * @param {"audio"|"video"} kind
 * @param {any} props
 * @param {import("../../core/lifecycle.js").Disposer} disposer
 * @param {{ edit: ReturnType<typeof import("./edit-state.js").createEditModel>, root: () => HTMLElement, onPaint?: () => void }} hooks
 */
export function createMediaCore(kind, props, disposer, hooks) {
  const media = h(kind, { class: "vui-player__media", preload: "metadata", loop: props.loop ? true : null, playsinline: true, "aria-label": props.label });
  const error = h("p", { class: "vui-player__error", role: "alert", hidden: true });
  const state = (name, on) => hooks.root().toggleAttribute(`data-${name}`, on);
  const fail = (message) => {
    error.textContent = message;
    error.hidden = !message;
    if (message) state("loading", false);
  };
  const duration = () => (Number.isFinite(media.duration) ? media.duration : 0);

  /** Replace what is loaded. Returns false when no address is allowed. */
  function load(source) {
    const sources = safeSources(source);
    media.querySelectorAll("source").forEach((node) => node.remove());
    media.removeAttribute("src");
    media.prepend(...sources.map((s) => h("source", { src: s.src, type: s.type ?? null })));
    fail(sources.length ? "" : msg("There is nothing to play: the address is missing or not allowed."));
    return sources.length > 0;
  }
  const reload = () => {
    try {
      media.load();
    } catch {
      /* jsdom has no media pipeline */
    }
  };
  function play() {
    return Promise.resolve(media.play()).catch((failure) => {
      // AbortError: something else (a new source, a pause) interrupted the request, which is not an error
      if (failure?.name !== "AbortError") fail(msg("This media could not be played."));
    });
  }
  const pause = () => media.pause();
  const toggle = () => (media.paused ? play() : pause());
  function seek(seconds) {
    if (!Number.isFinite(seconds)) return;
    media.currentTime = clamp(seconds, 0, duration() || seconds);
    paintTime();
  }
  const skip = (seconds) => seek(media.currentTime + seconds);
  const setVolume = (value) => {
    media.volume = clamp(value, 0, 1);
    media.muted = false;
    paintVolume();
  };
  const setRate = (value) => {
    media.playbackRate = value;
    speed.value = String(value);
    props.onRateChange?.(value);
  };

  const playButton = iconButton(disposer, "play", msg("Play"), "play", toggle);
  const seekInput = h("input", { type: "range", class: "vui-player__seek", min: "0", max: "0", step: "0.1", value: "0", "aria-label": msg("Seek") });
  const buffered = h("span", { class: "vui-player__buffered", "aria-hidden": "true" });
  const marks = h("span", { class: "vui-player__marks", "aria-hidden": "true" });
  const preview = h("span", { class: "vui-player__preview", "aria-hidden": "true", hidden: true });
  const track = h("span", { class: "vui-player__track" }, buffered, marks, seekInput, preview);
  const time = h("span", { class: "vui-player__time" }, "0:00 / 0:00");
  const mute = iconButton(disposer, "mute", msg("Mute"), "volume", () => { media.muted = !media.muted; paintVolume(); });
  const volume = h("input", { type: "range", class: "vui-player__volume", min: "0", max: "1", step: "0.05", value: "1", "aria-label": msg("Volume") });
  const rates = props.rates ?? RATES;
  const speed = h("select", { class: "vui-player__rate", "aria-label": msg("Playback speed") }, rates.map((rate) => h("option", { value: String(rate) }, `${rate}×`)));

  function paintTime() {
    const total = duration();
    const now = media.currentTime || 0;
    seekInput.max = String(total);
    seekInput.value = String(now);
    track.style.setProperty("--vui-progress", `${total ? (now / total) * 100 : 0}%`);
    seekInput.setAttribute("aria-valuetext", msg("{time} of {duration}", { time: clock(now), duration: clock(total) }));
    time.textContent = `${clock(now)} / ${clock(total)}`;
    hooks.onPaint?.();
  }
  function paintBuffered() {
    const total = duration();
    const ranges = media.buffered;
    buffered.replaceChildren(...Array.from({ length: total ? (ranges?.length ?? 0) : 0 }, (_, i) =>
      h("span", { style: { left: `${(ranges.start(i) / total) * 100}%`, width: `${((ranges.end(i) - ranges.start(i)) / total) * 100}%` } })));
  }
  function paintMarks() {
    const total = duration();
    const current = hooks.edit.get();
    const nodes = [];
    const at = (seconds) => `${clamp((seconds / total) * 100, 0, 100)}%`;
    if (total) {
      if (current.trim.start > 0) nodes.push(h("span", { class: "vui-player__cut", style: { left: "0", width: at(current.trim.start) } }));
      if (current.trim.end != null) nodes.push(h("span", { class: "vui-player__cut", style: { left: at(current.trim.end), right: "0" } }));
      if (current.selection) nodes.push(h("span", { class: "vui-player__selection", style: { left: at(current.selection.start), width: `${((current.selection.end - current.selection.start) / total) * 100}%` } }));
      for (const marker of current.markers) nodes.push(h("span", { class: "vui-player__mark", "data-type": marker.type, style: { left: at(marker.time) } }));
    }
    marks.replaceChildren(...nodes);
  }
  function paintVolume() {
    const silent = media.muted || media.volume === 0;
    relabel(mute, silent ? msg("Unmute") : msg("Mute"), silent ? "muted" : "volume");
    volume.value = String(silent ? 0 : media.volume);
    volume.style.setProperty("--vui-progress", `${Number(volume.value) * 100}%`);
  }
  const enforce = () => {
    const rule = playbackRule(hooks.edit.get(), media.currentTime, duration());
    if (!rule) return;
    if (rule.stop && media.paused) return;
    media.currentTime = rule.seek;
    if (rule.stop) pause();
  };

  listen(disposer, media, "play", () => {
    const current = hooks.edit.get();
    if (current.trim.end != null && media.currentTime >= current.trim.end) media.currentTime = current.trim.start;
    relabel(playButton, msg("Pause"), "pause");
    state("playing", true);
    fail("");
    props.onPlay?.();
  });
  listen(disposer, media, "pause", () => {
    relabel(playButton, msg("Play"), "play");
    state("playing", false);
    props.onPause?.();
  });
  listen(disposer, media, "ended", () => props.onEnded?.());
  listen(disposer, media, "timeupdate", () => {
    if (!media.paused) enforce();
    paintTime();
    props.onTimeUpdate?.(media.currentTime);
  });
  for (const type of ["durationchange", "loadedmetadata"]) listen(disposer, media, type, () => { paintTime(); paintBuffered(); paintMarks(); });
  listen(disposer, media, "progress", paintBuffered);
  listen(disposer, media, "volumechange", () => { paintVolume(); props.onVolumeChange?.(media.volume, media.muted); });
  for (const type of ["waiting", "loadstart"]) listen(disposer, media, type, () => state("loading", error.hidden));
  for (const type of ["canplay", "playing", "loadeddata", "suspend"]) listen(disposer, media, type, () => state("loading", false));
  // a failed <source> does not fire on the media element itself
  listen(disposer, media, "error", () => fail(msg("This media could not be loaded.")), true);
  listen(disposer, seekInput, "input", () => seek(Number(seekInput.value)));
  listen(disposer, volume, "input", () => setVolume(Number(volume.value)));
  listen(disposer, speed, "change", () => setRate(Number(speed.value)));
  listen(disposer, track, "pointermove", (event) => {
    const box = track.getBoundingClientRect();
    if (!duration() || !box.width) return;
    const ratio = clamp((event.clientX - box.left) / box.width, 0, 1);
    preview.hidden = false;
    preview.style.left = `${ratio * 100}%`;
    preview.replaceChildren(...[props.previewFor?.(ratio * duration()), h("span", {}, clock(ratio * duration()))].filter(Boolean));
  });
  listen(disposer, track, "pointerleave", () => { preview.hidden = true; });
  disposer.add(hooks.edit.subscribe(() => { paintMarks(); hooks.onPaint?.(); }));

  speed.value = String(props.playbackRate ?? 1);
  disposer.add(() => {
    media.pause?.();
    media.replaceChildren();
    media.removeAttribute("src");
    reload(); // lets the browser drop the download
  });

  return {
    media, error, playButton, track, seekInput, time, mute, volume, speed, fail, load, reload, play, pause, toggle, seek, skip, setVolume, setRate, duration, paintVolume, paintMarks,
    /** Apply initial settings once the element has its sources. */
    init() {
      if (props.volume != null) media.volume = clamp(props.volume, 0, 1);
      if (props.muted) media.muted = true;
      if (props.playbackRate) media.defaultPlaybackRate = media.playbackRate = props.playbackRate;
      paintVolume();
    },
    /** Keyboard shortcuts for a focused player. Returns true when the key was used. */
    shortcut(event) {
      if (props.keyboard === false || event.ctrlKey || event.metaKey || event.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return false;
      const key = event.key.toLowerCase();
      if (key === "k" || (key === " " && !event.target.closest("button"))) toggle();
      else if (key === "arrowleft" || key === "j") skip(key === "j" ? -10 : -5);
      else if (key === "arrowright" || key === "l") skip(key === "l" ? 10 : 5);
      else if (key === "arrowup") setVolume(media.volume + 0.05);
      else if (key === "arrowdown") setVolume(media.volume - 0.05);
      else if (key === "m") { media.muted = !media.muted; paintVolume(); }
      else if (key === "i" && props.editing) hooks.edit.setTrim(media.currentTime);
      else if (key === "o" && props.editing) hooks.edit.setTrim(undefined, media.currentTime);
      else return false;
      event.preventDefault();
      return true;
    },
    state: () => ({ playing: !media.paused, time: media.currentTime, duration: duration(), volume: media.volume, muted: media.muted, rate: media.playbackRate }),
  };
}
