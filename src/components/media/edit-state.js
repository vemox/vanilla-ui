/**
 * Non-destructive edit decisions for a recording: trim, loop, markers and clips. Plain data that survives
 * JSON.stringify. Nothing here touches the media file.
 */
export const MARKER_TYPES = Object.freeze(["marker", "chapter", "cue", "annotation"]);

/**
 * @typedef {{ id: string, time: number, type: "marker"|"chapter"|"cue"|"annotation", label: string }} Marker
 * @typedef {{ id: string, start: number, end: number, label: string }} Clip
 * @typedef {{ trim: { start: number, end: number|null }, selection: { start: number, end: number }|null, loop: boolean, markers: Marker[], clips: Clip[] }} EditState
 */

const time = (value, fallback = 0) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Math.max(0, Math.round(Number(value) * 1000) / 1000) : fallback);
const range = (start, end) => (start <= end ? { start, end } : { start: end, end: start });

/** A clean copy of possibly incomplete or hand-written data. @param {any} [input] @returns {EditState} */
export function normalizeEdit(input = {}) {
  const trimStart = time(input.trim?.start);
  const trimEnd = input.trim?.end == null ? null : Math.max(trimStart, time(input.trim.end));
  const selection = input.selection && Number.isFinite(Number(input.selection.start)) && Number.isFinite(Number(input.selection.end))
    ? range(time(input.selection.start), time(input.selection.end)) : null;
  return {
    trim: { start: trimStart, end: trimEnd },
    selection,
    loop: Boolean(input.loop),
    markers: (input.markers ?? []).map((m, i) => ({ id: String(m.id ?? `m${i + 1}`), time: time(m.time), type: MARKER_TYPES.includes(m.type) ? m.type : "marker", label: String(m.label ?? "") })).sort((a, b) => a.time - b.time),
    clips: (input.clips ?? []).map((c, i) => ({ id: String(c.id ?? `c${i + 1}`), ...range(time(c.start), time(c.end)), label: String(c.label ?? "") })),
  };
}

/** @param {any} [initial] @param {(state: EditState, action: string) => void} [onChange] */
export function createEditModel(initial, onChange) {
  let state = normalizeEdit(initial);
  const listeners = new Set(onChange ? [onChange] : []);
  const get = () => structuredClone(state);
  const commit = (next, action) => {
    state = normalizeEdit(next);
    for (const listener of [...listeners]) listener(get(), action);
  };
  const freeId = (list, prefix) => {
    let n = list.length + 1;
    while (list.some((item) => item.id === `${prefix}${n}`)) n++;
    return `${prefix}${n}`;
  };
  return {
    get,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (next) => commit(next, "set"),
    setTrim(start, end) {
      commit({ ...state, trim: { start: start ?? state.trim.start, end: end === undefined ? state.trim.end : end } }, "trim");
    },
    setSelection(selection) {
      commit({ ...state, selection, loop: selection ? state.loop : false }, "selection");
    },
    setLoop(loop) {
      commit({ ...state, loop: Boolean(loop) && Boolean(state.selection) }, "loop");
    },
    addMarker(marker) {
      const id = marker.id ?? freeId(state.markers, "m");
      commit({ ...state, markers: [...state.markers, { ...marker, id }] }, "marker-add");
      return id;
    },
    updateMarker(id, patch) {
      commit({ ...state, markers: state.markers.map((m) => (m.id === id ? { ...m, ...patch, id } : m)) }, "marker-update");
    },
    removeMarker(id) {
      commit({ ...state, markers: state.markers.filter((m) => m.id !== id) }, "marker-remove");
    },
    addClip(clip) {
      const id = clip.id ?? freeId(state.clips, "c");
      commit({ ...state, clips: [...state.clips, { ...clip, id }] }, "clip-add");
      return id;
    },
    removeClip(id) {
      commit({ ...state, clips: state.clips.filter((c) => c.id !== id) }, "clip-remove");
    },
    reset() {
      commit({}, "reset");
    },
  };
}

/**
 * Where playback should jump when the position breaks the trim or loop rules; `null` when it may continue.
 * @returns {{ seek: number, stop?: boolean }|null}
 */
export function playbackRule(state, position, duration) {
  if (state.loop && state.selection && state.selection.end - state.selection.start > 0.05) {
    if (position >= state.selection.end) return { seek: state.selection.start };
    return null;
  }
  const end = state.trim.end ?? duration;
  if (state.trim.start > 0 && position < state.trim.start - 0.05) return { seek: state.trim.start };
  if (state.trim.end != null && position >= end) return { seek: end, stop: true };
  return null;
}
