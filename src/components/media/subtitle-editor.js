/** Edit subtitle cues. Reading and saving them is the application's job, through the adapter. */
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";

export function createSubtitleEditor({ adapter, core, disposer }) {
  let cues = [];
  const list = h("ol", { class: "vui-subs__list" });
  const status = h("p", { class: "vui-medit__status", role: "status" });
  const button = (text, run, action) => {
    const node = h("button", { type: "button", class: "vui-medit__button", "data-action": action }, text);
    listen(disposer, node, "click", run);
    return node;
  };
  const render = () => list.replaceChildren(...cues.map((cue, i) => {
    const input = (key, label, type) => h("input", { class: ["vui-control", type === "number" ? "vui-medit__time" : "vui-subs__text"], type, step: type === "number" ? "0.1" : null, value: String(cue[key]), "data-key": key, "data-index": String(i), "aria-label": msg("{field} of subtitle {n}", { field: label, n: i + 1 }) });
    return h("li", {}, input("start", msg("Start"), "number"), input("end", msg("End"), "number"), input("text", msg("Text"), "text"),
      h("button", { type: "button", class: "vui-medit__remove", "data-remove": String(i), "aria-label": msg("Remove subtitle {n}", { n: i + 1 }) }, "×"));
  }));
  listen(disposer, list, "input", (event) => {
    const { key, index } = /** @type {HTMLInputElement} */ (event.target).dataset;
    cues[Number(index)][key] = key === "text" ? event.target.value : Number(event.target.value);
  });
  listen(disposer, list, "click", (event) => {
    const remove = /** @type {Element} */ (event.target).closest("[data-remove]");
    if (!remove) return;
    cues.splice(Number(remove.getAttribute("data-remove")), 1);
    render();
  });
  const root = h("details", { class: "vui-subs" }, h("summary", {}, msg("Subtitles")), list,
    h("div", { class: "vui-medit__row" },
      button(msg("Add subtitle at playhead"), () => {
        const start = Math.round(core.media.currentTime * 10) / 10;
        cues.push({ start, end: start + 2, text: "" });
        cues.sort((a, b) => a.start - b.start);
        render();
      }, "cue-add"),
      button(msg("Save subtitles"), async () => {
        if (cues.some((c) => !(c.end > c.start))) return void (status.textContent = msg("Every subtitle must end after it starts"));
        try {
          await adapter.save(structuredClone(cues));
          status.textContent = msg("Subtitles saved");
        } catch (failure) {
          status.textContent = msg("Saving failed: {reason}", { reason: failure?.message ?? String(failure) });
        }
      }, "cue-save")),
    status);
  Promise.resolve()
    .then(() => adapter.load())
    .then((loaded) => { cues = (loaded ?? []).map((c) => ({ start: Number(c.start) || 0, end: Number(c.end) || 0, text: String(c.text ?? "") })); render(); })
    .catch((failure) => { status.textContent = msg("Subtitles could not be loaded: {reason}", { reason: failure?.message ?? String(failure) }); });
  return root;
}
