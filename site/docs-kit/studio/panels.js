import { h } from "../dom.js";
import * as controls from "../controls.js";
import { getPlugin } from "../plugin.js";
import { audit, auditAll, build, DENSITIES, EASINGS, FONTS, fromPreset, MONO_FONTS, PRESETS, RANGES, repair, repairAll, valueOf, withOverride } from "./model.js";
import { colourField } from "./picker.js";
import { deleteTheme, duplicateTheme, savedThemes, saveTheme } from "./store.js";
import { TOKEN, TOKENS, TOKEN_GROUPS, validValue } from "./tokens.js";

const { segmented, select, slider: range, textField, toggle } = controls;

const part = (title, ...content) => h("section", { class: "st-part" }, title ? h("h3", {}, title) : null, content);
const note = (text) => h("p", { class: "st-note" }, text);

const marked = (own, el) => { el.toggleAttribute("data-own", own); return el; };

export function createPanels({ store, scheme, resolve, focusToken }) {
  const patch = (change, key) => store.set({ ...store.state, ...change }, key);
  const built = () => build(store.state);
  const slider = (key, label, format = (v) => String(v), extra = {}) => {
    const [min, max, step] = RANGES[key];
    return range({ label, min, max, step, value: store.state[key] ?? extra.fallback ?? 0, format, onInput: (value) => patch({ [key]: value }, key) });
  };
  const flag = (key, label, text) => toggle({ label, note: text, value: store.state[key], onChange: (on) => patch({ [key]: on }) });
  const segment = (key, label, list) => segmented({ label, value: store.state[key], options: list, onChange: (value) => patch({ [key]: value }) });
  const choose = (key, label, list) => select({ label, value: store.state[key], options: list, onChange: (value) => patch({ [key]: value }) });
  const live = [];
  const choice = (key, label, token, from = scheme) => {
    const field = colourField({
      label, value: store.state[key], inherited: valueOf(built(), token, from()), ground: () => resolve(valueOf(built(), "--vui-background", from())),
      onInput: (value) => patch({ [key]: value }, key), onClear: key === "primary" ? null : () => patch({ [key]: null }),
    });
    live.push(() => field.update({ value: store.state[key], inherited: valueOf(built(), token, from()) }));
    return field.root;
  };
  const token = (name) => {
    const { type, scheme: themed, text, short } = TOKEN.get(name);
    const scope = () => (themed ? scheme() : "shared");
    const own = () => store.state.overrides[scope()][name];
    const now = () => valueOf(built(), name, scheme());
    if (type === "color") {
      const field = colourField({ label: short, note: "yours", value: own(), inherited: resolve(now()), ground: () => resolve(valueOf(built(), "--vui-background", scheme())), onInput: (value) => store.set(withOverride(store.state, name, value, scheme()), name), onClear: () => store.set(withOverride(store.state, name, null, scheme())) });
      live.push(() => field.update({ value: own(), inherited: resolve(now()) }));
      return h("div", { "data-token": name }, field.root, note(text));
    }
    const input = h("input", { type: "text", class: "st-text", value: now(), "aria-label": name, spellcheck: "false", autocomplete: "off" });
    const reset = h("button", { type: "button", class: "dk-btn", "data-quiet": true, hidden: !own(), onclick: () => store.set(withOverride(store.state, name, null, scheme())) }, "Reset");
    const wrong = h("span", { class: "st-wrong", role: "status" });
    input.addEventListener("change", () => {
      const value = input.value.trim();
      const good = validValue(name, value);
      input.setAttribute("aria-invalid", String(!good));
      wrong.textContent = good ? "" : `Not a ${type}.`;
      if (good) store.set(withOverride(store.state, name, value, scheme()), name);
    });
    live.push(() => { if (document.activeElement !== input) input.value = now(); reset.hidden = !own(); });
    return h("div", { class: "st-token", "data-token": name }, h("code", {}, short), h("div", { class: "st-line" }, input, reset), note(text), wrong);
  };
  const card = (state, label, text, onPick, tools) => {
    const own = build(state);
    const colours = ["--vui-background", "--vui-surface", "--vui-border-strong", "--vui-foreground", "--vui-primary", "--vui-focus-ring"].map((name) => h("span", { style: { background: valueOf(own, name, scheme()) } }));
    return h("li", {}, h("button", { type: "button", class: "st-card", onclick: onPick }, h("span", { class: "st-card__chips", "aria-hidden": "true" }, colours), h("span", { class: "st-card__name" }, label), text ? h("span", { class: "st-note" }, text) : null), tools);
  };

  const panels = {
    start() {
      const list = h("ul", { class: "st-cards" });
      const drawSaved = () => {
        const saved = savedThemes();
        list.replaceChildren(...saved.map((state) => card(state, state.name, null, () => store.set(state, "", "replace"), h("div", { class: "st-line" },
          h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-label": `Duplicate ${state.name}`, onclick: () => { duplicateTheme(state); drawSaved(); } }, "Duplicate"),
          h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-label": `Delete ${state.name}`, onclick: () => { deleteTheme(state.name); drawSaved(); } }, "Delete")))));
        if (!saved.length) list.replaceChildren(h("li", { class: "st-note" }, "Nothing saved yet. Name your theme and save it here."));
      };
      drawSaved();
      const name = textField({ label: "Name", value: store.state.name, onInput: (value) => patch({ name: value.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 40) || "My theme" }, "name") });
      const save = h("button", { type: "button", class: "dk-btn", onclick: () => { if (saveTheme(store.state)) { save.textContent = "Saved"; setTimeout(() => { save.textContent = "Save"; }, 1600); } else save.textContent = "Storage is blocked"; drawSaved(); } }, "Save");
      return [part("Your themes", h("div", { class: "st-name" }, name, save), list), part("Starting points", h("ul", { class: "st-cards" }, [...PRESETS, ...(getPlugin()?.presets ?? [])].map((preset, i) => marked(i >= PRESETS.length, card(fromPreset(preset), preset.name, preset.text, () => store.set({ ...fromPreset(preset), mode: store.state.mode, selector: store.state.selector, parts: store.state.parts }, "", "replace"))))))];
    },
    colour: () => [
      part("Main colour", choice("primary", "Main colour", "--vui-primary", () => "light"), choice("primaryDark", "In dark", "--vui-primary", () => "dark"), flag("exact", "Use it exactly", "Keeps your value even where it is hard to read.")),
      part("Greys", slider("tint", "Tint", (v) => `${v} %`), range({ label: "Tint hue", min: 0, max: 359, value: store.state.tintHue ?? 180, format: (v) => `${v}°`, onInput: (value) => patch({ tintHue: value }, "tintHue") }), flag("tintFollows", "Follow the main colour"), slider("paper", "Paper, in light", (v) => `${v} %`), slider("depth", "Depth, in dark", (v) => `${v}`), slider("contrast", "Contrast", (v) => `${v}`)),
      part("Other colours", [["secondary", "Secondary"], ["accent", "Accent"], ["success", "Success"], ["warning", "Warning"], ["danger", "Danger"], ["info", "Info"]].map(([key, label]) => choice(key, label, `--vui-${key}`))),
    ],
    type: () => [part("Typeface", choose("font", "Text", FONTS), note(FONTS.find((font) => font.id === store.state.font).note), choose("mono", "Code", MONO_FONTS)), part("Size and weight", slider("textScale", "Text size", (v) => `${v} %`), slider("weight", "Title weight"))],
    shape: () => [part("Corners and size", slider("radius", "Corners", (v) => `${v} px`), segment("density", "Density", DENSITIES)), part("Depth", slider("shadow", "Shadow", (v) => `${v} %`), flag("sheen", "Sheen on filled buttons"))],
    motion: () => [part("Motion", slider("speed", "Length", (v) => `${v} %`), segment("easing", "Easing", EASINGS), note("People who ask their system for less motion always get none."))],
    tokens(filter) {
      const wanted = filter?.tokens ? new Set(filter.tokens) : null;
      const search = h("input", { type: "search", placeholder: "Filter by name or use", "aria-label": "Filter tokens" });
      const groups = TOKEN_GROUPS.map((group) => {
        const list = TOKENS.filter((one) => one.group === group && (!wanted || wanted.has(one.name)));
        return list.length ? h("details", { class: "st-group", open: Boolean(wanted) }, h("summary", {}, group, h("span", {}, list.length)), list.map((one) => token(one.name))) : null;
      }).filter(Boolean);
      search.addEventListener("input", () => {
        const text = search.value.trim().toLowerCase();
        for (const group of groups) {
          let left = 0;
          for (const el of group.querySelectorAll("[data-token]")) { const one = TOKEN.get(el.dataset.token); el.hidden = Boolean(text) && !`${one.name} ${one.text}`.toLowerCase().includes(text); if (!el.hidden) left += 1; }
          group.hidden = !left;
          if (text) group.open = true;
        }
      });
      return [part(null, wanted ? h("div", { class: "st-line st-found" }, h("strong", {}, `Tokens of ${filter.name}`), h("button", { type: "button", class: "dk-btn", "data-quiet": true, onclick: () => focusToken(null) }, "Show all")) : h("div", { class: "dk-field" }, search), note(`Colours change the ${scheme()} theme.`), groups)];
    },
    check() {
      const root = h("div");
      const draw = () => {
        const own = build(store.state);
        const all = auditAll(store.state, own, resolve);
        const bad = all.filter((one) => one.ok === false);
        root.replaceChildren(
          part("Result", h("p", { class: "st-verdict", "data-bad": bad.length > 0, role: "status" }, bad.length ? `${bad.length} of ${all.length} pairs are too close.` : `All ${all.length} pairs pass, in light and dark.`), bad.length ? h("button", { type: "button", class: "dk-btn", "data-primary": true, onclick: () => store.set(repairAll(store.state, resolve), "", "replace") }, "Fix all") : null),
          part("Text and lines", checkTable(audit(own, resolve), "Contrast")),
          ...(getPlugin()?.checks?.({ ...context, built: own, table: checkTable, rows: all.filter((one) => one.kind !== "text") }) ?? []));
      };
      draw();
      live.push(draw);
      return [root];
    },
  };
  const checkTable = (rows, value) => {
    const fix = (one) => h("button", { type: "button", class: "dk-btn", "aria-label": `Fix: ${one.label}, ${one.scheme}`, onclick: () => store.set(repair(store.state, one, resolve), "", "replace") }, "Fix");
    const line = (one) => h("tr", { "data-bad": one.ok === false }, h("th", { scope: "row" }, one.label, one.note && one.ok === false ? h("span", { class: "st-note" }, one.note) : null), h("td", {}, one.scheme), h("td", {}, one.ratio === null ? "unknown" : one.text ?? `${one.ratio.toFixed(1)} : 1`), h("td", {}, one.ok === false ? fix(one) : one.ok === null ? "Not checked" : "Passes"));
    return h("table", { class: "dk-table st-table" }, h("thead", {}, h("tr", {}, ["Pair", "Theme", value, "Result"].map((text) => h("th", { scope: "col" }, text)))), h("tbody", {}, [...rows].sort((a, b) => Number(a.ok !== false) - Number(b.ok !== false)).map(line)));
  };
  const context = { store, scheme, resolve, live, part, note, controls, colourField, h, valueOf, build };
  Object.assign(panels, getPlugin()?.panels?.(context) ?? {});
  return {
    make(id, filter) { live.length = 0; return (panels[id] ?? panels.start)(filter); },
    refresh() { for (const run of live) run(); },
  };
}

export const tabs = () => [
  { group: "Theme", items: [["start", "Start"], ["colour", "Colour"], ["type", "Type"], ["shape", "Shape"], ["motion", "Motion"], ["tokens", "Every token"], ["check", "Check"]] },
  ...(getPlugin()?.tabs ?? []),
];
