/** A video interface over the native element: overlay controls, chapters, captions, quality, PiP and optional editing. */
import { handOnFocus } from "../../core/focus.js";
import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createEditModel } from "./edit-state.js";
import { clock, createMediaCore, iconButton, relabel, safeSources } from "./media-core.js";
import { createMediaEditor } from "./media-editor.js";
import { mediaUrl } from "./media-url.js";
import { createSubtitleEditor } from "./subtitle-editor.js";

/**
 * @param {{ label: string, title?: string, src?: string, sources?: {src:string,type?:string}[],
 *   qualities?: {label:string,src:string,type?:string}[], poster?: string,
 *   tracks?: {src:string,srclang?:string,label?:string,kind?:string,default?:boolean}[], chapters?: {time:number,label:string}[],
 *   thumbnail?: (seconds: number) => string|null, aspectRatio?: string, loop?: boolean, volume?: number, muted?: boolean,
 *   playbackRate?: number, rates?: number[], keyboard?: boolean, autoHide?: boolean, idleDelay?: number,
 *   controls?: { volume?: boolean, rate?: boolean, captions?: boolean, chapters?: boolean, quality?: boolean, pip?: boolean, fullscreen?: boolean },
 *   editing?: boolean, edit?: object, exportAdapter?: (job: {edit:any,source:any,signal:AbortSignal}) => Promise<any>,
 *   subtitleAdapter?: { load: () => any, save: (cues: any[]) => any }, onCapture?: (frame: Blob, seconds: number) => void,
 *   onExportData?: (json: string) => void, onPlay?: () => void, onPause?: () => void, onEnded?: () => void,
 *   onTimeUpdate?: (seconds: number) => void, onEditChange?: (state: any, action: string) => void,
 *   onVolumeChange?: (volume: number, muted: boolean) => void, onRateChange?: (rate: number) => void,
 *   onQualityChange?: (quality: any) => void, className?: string }} options
 */
export function VideoPlayer(options) {
  const props = withDefaults({ autoHide: true, idleDelay: 2600 }, options);
  warnUnless(props.label, "VideoPlayer needs a `label`");
  const show = { volume: true, rate: true, captions: true, chapters: true, quality: true, pip: true, fullscreen: true, ...props.controls };
  const disposer = new Disposer();
  const edit = createEditModel(props.edit, (state, action) => props.onEditChange?.(state, action));
  let root = null;
  let chapters = [...(props.chapters ?? [])].sort((a, b) => a.time - b.time);
  let qualities = (props.qualities ?? []).filter((q) => mediaUrl(q.src));
  let quality = 0;
  let source = qualities.length ? qualities[0] : props;
  const chapterAt = (seconds) => chapters.filter((c) => c.time <= seconds + 0.01).at(-1) ?? null;

  const previewFor = (seconds) => {
    const url = props.thumbnail?.(seconds);
    const parts = [];
    if (url && mediaUrl(url)) parts.push(h("img", { class: "vui-video__thumb", src: url, alt: "" }));
    const chapter = chapterAt(seconds);
    if (chapter) parts.push(h("span", { class: "vui-video__preview-title" }, chapter.label));
    return parts.length ? h("span", { class: "vui-video__preview" }, parts) : null;
  };
  const now = h("span", { class: "vui-video__chapter" });
  let chapterSelect = null;
  const core = createMediaCore("video", { ...props, previewFor }, disposer, {
    edit, root: () => root,
    onPaint: () => {
      const chapter = chapterAt(core.media.currentTime);
      now.textContent = chapter?.label ?? "";
      if (chapterSelect && document.activeElement !== chapterSelect) chapterSelect.value = chapter ? String(chapters.indexOf(chapter)) : "";
    },
  });
  const { media } = core;

  const addTracks = (tracks) => {
    media.querySelectorAll("track").forEach((node) => node.remove());
    for (const track of tracks ?? []) {
      if (mediaUrl(track.src)) media.append(h("track", { src: track.src, kind: track.kind ?? "captions", srclang: track.srclang ?? null, label: track.label ?? null, default: track.default ? true : null }));
    }
  };
  const setPoster = (poster) => {
    if (poster && mediaUrl(poster)) media.setAttribute("poster", poster);
    else media.removeAttribute("poster");
  };
  setPoster(props.poster);
  addTracks(props.tracks);

  /* ---- controls ---- */
  const feedback = h("span", { class: "vui-video__feedback", "aria-hidden": "true" });
  const flash = (icon) => {
    feedback.replaceChildren(h("span", { class: "vui-video__flash" }, AppIcon({ name: icon })));
  };
  const toggle = () => {
    flash(media.paused ? "play" : "pause");
    handOnFocus(big, core.playButton);
    return core.toggle();
  };
  const big = iconButton(disposer, "start", msg("Play video"), "play", toggle, "vui-video__big");
  const controls = h("div", { class: "vui-video__controls" });
  const row = h("div", { class: "vui-video__row" }, core.playButton, core.time, now, h("span", { class: "vui-video__spacer" }));
  if (show.volume) row.append(core.mute, core.volume);

  const select = (action, label, entries, onChange) => {
    const node = h("select", { class: "vui-player__rate vui-video__select", "data-action": action, "aria-label": label, title: label }, entries.map(([value, text]) => h("option", { value }, text)));
    listen(disposer, node, "change", () => onChange(node.value));
    return node;
  };
  if (show.chapters && chapters.length) {
    chapterSelect = select("chapters", msg("Chapters"), [["", msg("Chapters")], ...chapters.map((c, i) => [String(i), `${clock(c.time)} ${c.label}`])], (v) => v !== "" && core.seek(chapters[Number(v)].time));
    row.append(chapterSelect);
  }
  const captionTracks = (props.tracks ?? []).filter((t) => mediaUrl(t.src) && ["captions", "subtitles", undefined].includes(t.kind));
  let captionSelect = null;
  if (show.captions && captionTracks.length) {
    const initial = captionTracks.findIndex((t) => t.default);
    captionSelect = select("captions", msg("Subtitles"), [["-1", msg("Subtitles off")], ...captionTracks.map((t, i) => [String(i), t.label ?? t.srclang ?? msg("Track {n}", { n: i + 1 })])], (v) => setCaptions(Number(v)));
    captionSelect.value = String(initial);
    row.append(captionSelect);
  }
  function setCaptions(index) {
    [...(media.textTracks ?? [])].forEach((track, i) => { track.mode = i === index ? "showing" : "disabled"; });
    if (captionSelect) captionSelect.value = String(index);
  }
  let qualitySelect = null;
  if (show.quality && qualities.length > 1) {
    qualitySelect = select("quality", msg("Quality"), qualities.map((q, i) => [String(i), q.label]), (v) => setQuality(Number(v)));
    row.append(qualitySelect);
  }
  if (show.rate) row.append(core.speed);
  if (show.pip && document.pictureInPictureEnabled && typeof media.requestPictureInPicture === "function") {
    const pip = iconButton(disposer, "pip", msg("Picture in picture"), "picture-in-picture", () => togglePip());
    row.append(pip);
  }
  const full = iconButton(disposer, "fullscreen", msg("Fullscreen"), "fullscreen", () => toggleFullscreen());
  if (show.fullscreen) row.append(full);
  controls.append(core.track, row);

  const spinner = h("span", { class: "vui-video__spinner", "aria-hidden": "true" });
  const stage = h("div", { class: "vui-video__stage" }, media, spinner, feedback, big,
    props.title ? h("p", { class: "vui-video__title" }, props.title) : null, controls, core.error);
  stage.style.aspectRatio = props.aspectRatio ?? "16 / 9";

  const editor = props.editing ? createMediaEditor({ core, edit, props, disposer, source: () => source }) : null;
  if (editor) {
    const capture = h("button", { type: "button", class: "vui-medit__button", "data-action": "capture" }, AppIcon({ name: "camera" }), h("span", {}, msg("Capture frame")));
    listen(disposer, capture, "click", () => captureFrame().catch((failure) => {
      editor.querySelector(".vui-medit__status").textContent = msg("This frame cannot be captured: {reason}", { reason: failure.message });
    }));
    editor.querySelector('[data-action="reset"]').before(capture);
    if (props.subtitleAdapter) editor.append(createSubtitleEditor({ adapter: props.subtitleAdapter, core, disposer }));
  }
  root = h("div", { class: ["vui-player", "vui-video", props.className], "data-kind": "video", role: "group", "aria-label": props.label, tabindex: "0" }, stage, editor);

  function captureFrame() {
    return new Promise((resolve, reject) => {
      if (!media.videoWidth) return reject(new Error(msg("no picture is loaded yet")));
      const canvas = h("canvas", { width: media.videoWidth, height: media.videoHeight });
      const at = media.currentTime;
      canvas.getContext("2d").drawImage(media, 0, 0);
      // throws for video from another origin that did not allow reading it
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error(msg("the browser refused")));
        if (props.onCapture) props.onCapture(blob, at);
        else {
          const url = URL.createObjectURL(blob);
          h("a", { href: url, download: `frame-${Math.floor(at)}s.png` }).click();
          URL.revokeObjectURL(url);
        }
        resolve(blob);
      }, "image/png");
    });
  }
  function toggleFullscreen() {
    if (document.fullscreenElement === stage) document.exitFullscreen?.();
    else stage.requestFullscreen?.()?.catch?.(() => {});
  }
  async function togglePip() {
    try {
      if (document.pictureInPictureElement === media) await document.exitPictureInPicture();
      else await media.requestPictureInPicture();
    } catch {
      core.fail(msg("Picture in picture is not available right now."));
    }
  }
  /** Change what is playing without losing the place (quality) or starting over (new source). */
  function change(next, { keep }) {
    const at = keep ? media.currentTime : 0;
    const resume = keep && !media.paused;
    const rate = media.playbackRate;
    media.pause?.();
    source = next;
    const ok = core.load(next);
    core.reload();
    media.playbackRate = rate;
    if (!ok) return;
    if (at || resume) {
      media.addEventListener("loadedmetadata", () => {
        core.seek(at);
        if (resume) core.play();
      }, { once: true, signal: loading() });
    }
  }
  let pending = null;
  const loading = () => {
    pending?.abort(); // a quick second switch must not restore the place of the first
    pending = new AbortController();
    return pending.signal;
  };
  disposer.add(() => pending?.abort());
  function setQuality(index) {
    if (!qualities[index] || index === quality) return;
    quality = index;
    if (qualitySelect) qualitySelect.value = String(index);
    change(qualities[index], { keep: true });
    props.onQualityChange?.(qualities[index]);
  }

  /* ---- idle controls ---- */
  let timer = 0;
  let overControls = false;
  const wake = () => {
    clearTimeout(timer);
    root.removeAttribute("data-idle");
    if (props.autoHide && !media.paused && !overControls) {
      timer = setTimeout(() => {
        // keyboard users keep the controls while one of them has focus
        if (!controls.querySelector(":focus-visible")) root.setAttribute("data-idle", "");
      }, props.idleDelay);
    }
  };
  disposer.add(() => clearTimeout(timer));
  for (const type of ["pointermove", "pointerdown", "keydown", "focusin"]) listen(disposer, stage, type, wake);
  listen(disposer, stage, "pointerleave", () => { if (props.autoHide && !media.paused) root.setAttribute("data-idle", ""); });
  listen(disposer, controls, "pointerenter", () => { overControls = true; wake(); });
  listen(disposer, controls, "pointerleave", () => { overControls = false; wake(); });
  listen(disposer, media, "play", () => { root.setAttribute("data-started", ""); wake(); });
  listen(disposer, media, "pause", wake);

  // touch: the first tap only brings the controls back
  let touchedIdle = false;
  listen(disposer, media, "pointerdown", (event) => { touchedIdle = event.pointerType === "touch" && root.hasAttribute("data-idle"); });
  listen(disposer, media, "click", () => { if (!touchedIdle) toggle(); });
  listen(disposer, media, "dblclick", toggleFullscreen);
  listen(disposer, document, "fullscreenchange", () => {
    const on = document.fullscreenElement === stage;
    relabel(full, on ? msg("Exit fullscreen") : msg("Fullscreen"), on ? "minimize" : "fullscreen");
  });
  listen(disposer, root, "keydown", (event) => {
    const before = [media.currentTime, media.volume, media.muted];
    if (core.shortcut(event)) {
      const key = event.key.toLowerCase();
      if (key === "k" || key === " ") flash(media.paused ? "pause" : "play");
      else if (media.currentTime !== before[0]) flash(media.currentTime > before[0] ? "next" : "previous");
      else if (media.volume !== before[1] || media.muted !== before[2]) flash(media.muted || !media.volume ? "muted" : "volume");
      return;
    }
    if (props.keyboard === false || event.ctrlKey || event.metaKey || event.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(/** @type {Element} */ (event.target).tagName)) return;
    const key = event.key.toLowerCase();
    if (key === "f") toggleFullscreen();
    else if (key === "c" && captionSelect) setCaptions(captionSelect.value === "-1" ? 0 : -1);
    else if (key === "home") core.seek(0);
    else if (key === "end") core.seek(core.duration());
    else return;
    event.preventDefault();
  });

  core.load(source);
  core.init();
  chapters.forEach((c) => edit.addMarker({ time: c.time, label: c.label, type: "chapter" }));
  core.paintMarks();

  return defineComponent(root, "video-player", disposer, {
    media,
    play: core.play,
    pause: core.pause,
    seek: core.seek,
    setVolume: core.setVolume,
    setRate: core.setRate,
    setCaptions,
    setQuality,
    captureFrame,
    toggleFullscreen,
    togglePictureInPicture: togglePip,
    setSource(next) {
      qualities = (next.qualities ?? []).filter((q) => mediaUrl(q.src));
      quality = 0;
      if (qualitySelect) qualitySelect.hidden = true;
      setPoster(next.poster);
      addTracks(next.tracks);
      if (captionSelect) captionSelect.hidden = true;
      chapters = [...(next.chapters ?? [])].sort((a, b) => a.time - b.time);
      if (chapterSelect) chapterSelect.hidden = true;
      edit.set({});
      chapters.forEach((c) => edit.addMarker({ time: c.time, label: c.label, type: "chapter" }));
      root.removeAttribute("data-started");
      change(qualities.length ? qualities[0] : next, { keep: false });
    },
    getSources: () => safeSources(source),
    getState: () => ({ ...core.state(), quality: qualities[quality]?.label ?? null, chapter: chapterAt(media.currentTime)?.label ?? null }),
    edit,
    getEditState: edit.get,
    setEditState: edit.set,
  });
}
