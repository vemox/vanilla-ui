import { h } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createEditModel } from "./edit-state.js";
import { createMediaCore, iconButton, safeSources } from "./media-core.js";
import { mediaUrl } from "./media-url.js";

/**
 * The small general-purpose player for audio or video: play, seek, volume, speed, captions, fullscreen. For music
 * with a waveform and playlist use `AudioPlayer`; for a full video interface use `VideoPlayer`. Never plays on its own.
 * - [options] label, src or sources [{ src, type }], kind, poster, tracks [{ src, srclang, label, kind, default }], loop,
 *   onPlay, onPause, onEnded, onTimeUpdate(seconds)
 * @param {{ label: string, src?: string, sources?: { src: string, type?: string }[], kind?: "video"|"audio", poster?: string,
 *   tracks?: { src: string, srclang?: string, label?: string, kind?: string, default?: boolean }[], loop?: boolean,
 *   onPlay?: () => void, onPause?: () => void, onEnded?: () => void, onTimeUpdate?: (seconds: number) => void, className?: string }} options
 */
export function MediaPlayer(options) {
  const props = { ...options };
  warnUnless(props.label, "MediaPlayer needs a `label`");
  const first = safeSources(props)[0];
  const kind = props.kind ?? (/^audio\/|\.(mp3|wav|ogg|oga|m4a|flac|aac)(\?|$)/i.test(first?.type || first?.src || "") ? "audio" : "video");
  const disposer = new Disposer();
  let root = null;
  const core = createMediaCore(kind, props, disposer, { edit: createEditModel(), root: () => root });
  const { media } = core;
  if (kind === "video" && props.poster && mediaUrl(props.poster)) media.setAttribute("poster", props.poster);
  for (const track of props.tracks ?? []) {
    if (mediaUrl(track.src)) media.append(h("track", { src: track.src, kind: track.kind ?? "captions", srclang: track.srclang ?? null, label: track.label ?? null, default: track.default ? true : null }));
  }

  const controls = h("div", { class: "vui-player__controls" }, core.playButton, core.track, core.time, core.mute, core.volume, core.speed);
  const fullscreen = () => {
    if (document.fullscreenElement === root) document.exitFullscreen?.();
    else root.requestFullscreen?.()?.catch?.(() => {});
  };
  if (kind === "video") {
    if ((props.tracks ?? []).length) {
      const captions = iconButton(disposer, "captions", msg("Captions (CC)"), null, () => {
        const list = [...(media.textTracks ?? [])];
        const on = !list.some((track) => track.mode === "showing");
        list.forEach((track, i) => { track.mode = on && i === 0 ? "showing" : "disabled"; });
        captions.setAttribute("aria-pressed", String(on));
      });
      captions.append(h("span", { "aria-hidden": "true", class: "vui-player__cc" }, "CC"));
      captions.setAttribute("aria-pressed", String(props.tracks.some((track) => track.default)));
      controls.append(captions);
    }
    controls.append(iconButton(disposer, "fullscreen", msg("Fullscreen"), "fullscreen", fullscreen));
    listen(disposer, media, "click", core.toggle);
  }
  root = h("div", { class: ["vui-player", props.className], "data-kind": kind, role: "group", "aria-label": props.label }, media, controls, core.error);
  listen(disposer, root, "keydown", (event) => {
    if (core.shortcut(event) || event.key.toLowerCase() !== "f" || kind !== "video" || /^(INPUT|SELECT)$/.test(/** @type {Element} */ (event.target).tagName)) return;
    event.preventDefault();
    fullscreen();
  });
  core.load(props);
  core.init();

  return defineComponent(root, "media-player", disposer, { media, play: core.play, pause: core.pause, seek: core.seek });
}
