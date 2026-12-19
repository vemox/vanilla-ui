/** The optional editing panel of the players: in and out points, loop, markers, clips and export. */
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { MARKER_TYPES } from "./edit-state.js";
import { clock } from "./media-core.js";
import { MediaTimeline } from "./media-timeline.js";

export function createMediaEditor({ core, edit, props, disposer, source }) {
  const button = (action, label, icon, run) => {
    const node = h("button", { type: "button", class: "vui-medit__button", "data-action": action }, AppIcon({ name: icon }), h("span", {}, label));
    listen(disposer, node, "click", run);
    return node;
  };
  const now = () => core.media.currentTime || 0;
  const field = (name, label) => {
    const input = h("input", { type: "number", class: "vui-control vui-medit__time", min: "0", step: "0.1", "data-field": name, "aria-label": label });
    return { input, node: h("label", { class: "vui-medit__field" }, h("span", { "aria-hidden": "true" }, label), input) };
  };
  const trimStart = field("start", msg("Start (s)"));
  const trimEnd = field("end", msg("End (s)"));
  const loop = button("loop", msg("Loop selection"), "repeat", () => edit.setLoop(!edit.get().loop));
  const typeNames = { marker: msg("Marker"), chapter: msg("Chapter"), cue: msg("Cue point"), annotation: msg("Annotation") };
  const type = h("select", { class: "vui-control vui-medit__type", "aria-label": msg("Marker type") }, MARKER_TYPES.map((t) => h("option", { value: t }, typeNames[t])));
  const name = h("input", { type: "text", class: "vui-control vui-medit__name", "aria-label": msg("Marker name"), placeholder: msg("Name (optional)") });
  const status = h("p", { class: "vui-medit__status", role: "status" });
  const list = h("ul", { class: "vui-medit__list", "aria-label": msg("Markers and clips") });
  const mark = (edge) => {
    const selection = edit.get().selection ?? { start: now(), end: now() };
    edit.setSelection(edge === "in" ? { start: now(), end: Math.max(now(), selection.end) } : { start: Math.min(now(), selection.start), end: now() });
  };
  const exportData = button("metadata", msg("Export edit data"), "download", () => {
    const data = JSON.stringify(edit.get(), null, 2);
    if (props.onExportData) return props.onExportData(data);
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    h("a", { href: url, download: "edit.json" }).click();
    URL.revokeObjectURL(url);
  });
  let exporting = null;
  // only an application that really processes media gets an "export media" button
  const exportMedia = props.exportAdapter ? button("export", msg("Export media"), "scissors", async () => {
    if (exporting) return exporting.abort();
    exporting = new AbortController();
    status.textContent = msg("Exporting…");
    try {
      await props.exportAdapter({ edit: edit.get(), source: source(), signal: exporting.signal });
      status.textContent = msg("Export finished");
    } catch (failure) {
      status.textContent = exporting.signal.aborted ? msg("Export cancelled") : msg("Export failed: {reason}", { reason: failure?.message ?? String(failure) });
    }
    exporting = null;
  }) : null;
  disposer.add(() => exporting?.abort());

  const timeline = MediaTimeline({
    label: msg("Edit timeline"), editable: true,
    onSeek: (seconds) => core.seek(seconds),
    onSelect: (selection) => edit.setSelection(selection),
    onItemChange: (track, item) => {
      if (track === "trim") edit.setTrim(item.start, item.end >= core.duration() - 0.001 ? null : item.end);
      else if (track === "markers") edit.updateMarker(item.id, { time: item.start });
      else edit.set({ ...edit.get(), clips: edit.get().clips.map((c) => (c.id === item.id ? { ...c, start: item.start, end: item.end } : c)) });
    },
  });
  disposer.add(() => timeline.destroy());
  for (const type of ["durationchange", "loadedmetadata", "timeupdate", "seeked"]) listen(disposer, core.media, type, () => follow());
  function follow() {
    timeline.setDuration(core.duration());
    timeline.setPlayhead(now());
  }
  function paintTimeline() {
    const current = edit.get();
    const total = core.duration();
    timeline.setDuration(total);
    timeline.setTracks([
      { id: "trim", label: msg("Keep"), items: total ? [{ id: "trim", start: current.trim.start, end: current.trim.end ?? total, label: msg("Trim") }] : [] },
      { id: "markers", label: msg("Markers"), items: current.markers.map((m) => ({ id: m.id, start: m.time, label: m.label || typeNames[m.type], type: m.type })) },
      { id: "clips", label: msg("Clips"), items: current.clips.map((c) => ({ id: c.id, start: c.start, end: c.end, label: c.label })) },
    ]);
    timeline.setSelection(current.selection);
  }
  listen(disposer, core.media, "durationchange", paintTimeline);

  const root = h("div", { class: "vui-medit", role: "group", "aria-label": msg("Editing") }, timeline,
    h("div", { class: "vui-medit__row" },
      button("trim-start", msg("Trim start here"), "chevron-right", () => edit.setTrim(now())),
      button("trim-end", msg("Trim end here"), "chevron-left", () => edit.setTrim(undefined, now())),
      trimStart.node, trimEnd.node),
    h("div", { class: "vui-medit__row" },
      button("in", msg("Mark in"), "arrow-right", () => mark("in")),
      button("out", msg("Mark out"), "arrow-left", () => mark("out")),
      loop,
      button("clip", msg("Add clip"), "plus", () => {
        const { selection, clips } = edit.get();
        if (!selection) return void (status.textContent = msg("Mark in and out first"));
        edit.addClip({ ...selection, label: msg("Clip {n}", { n: clips.length + 1 }) });
      })),
    h("div", { class: "vui-medit__row" }, type, name,
      button("add-marker", msg("Add marker"), "bookmark", () => {
        edit.addMarker({ time: now(), type: type.value, label: name.value.trim() });
        name.value = "";
      }),
      button("reset", msg("Reset edits"), "refresh", () => edit.reset()), exportData, exportMedia),
    list, status);

  function paint() {
    const current = edit.get();
    if (document.activeElement !== trimStart.input) trimStart.input.value = String(current.trim.start);
    if (document.activeElement !== trimEnd.input) trimEnd.input.value = current.trim.end == null ? "" : String(current.trim.end);
    loop.setAttribute("aria-pressed", String(current.loop));
    loop.disabled = !current.selection;
    const row = (id, kind, label, at) => h("li", { class: "vui-medit__item" },
      h("button", { type: "button", class: "vui-medit__jump", "data-jump": String(at), title: msg("Go to {name}", { name: label }) }, h("time", {}, clock(at)), h("span", {}, label)),
      h("button", { type: "button", class: "vui-medit__remove", "data-remove": id, "data-kind": kind, "aria-label": msg("Remove {name}", { name: label }) }, AppIcon({ name: "close" })));
    list.replaceChildren(
      ...current.markers.map((m) => row(m.id, "marker", m.label || typeNames[m.type], m.time)),
      ...current.clips.map((c) => row(c.id, "clip", `${c.label} (${clock(c.start)}–${clock(c.end)})`, c.start)));
  }
  listen(disposer, trimStart.input, "change", () => edit.setTrim(Number(trimStart.input.value)));
  listen(disposer, trimEnd.input, "change", () => edit.setTrim(undefined, trimEnd.input.value === "" ? null : Number(trimEnd.input.value)));
  listen(disposer, list, "click", (event) => {
    const jump = event.target.closest("[data-jump]");
    if (jump) return core.seek(Number(jump.dataset.jump));
    const remove = event.target.closest("[data-remove]");
    if (!remove) return;
    if (remove.dataset.kind === "clip") edit.removeClip(remove.dataset.remove);
    else edit.removeMarker(remove.dataset.remove);
  });
  disposer.add(edit.subscribe(() => { paint(); paintTimeline(); }));
  paint();
  paintTimeline();
  return root;
}
