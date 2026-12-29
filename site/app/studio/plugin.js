import { setScheme as setSite } from "../../docs-kit/theme.js";
import { decode } from "../../docs-kit/studio/codec.js";
import { baseOf, sanitize, slugOf, withOverride } from "../../docs-kit/studio/model.js";
import { TOKEN, validValue } from "../../docs-kit/studio/tokens.js";
import { wear } from "../../docs-kit/studio/wear.js";
import { tokensIn } from "./component-tokens.js";
import { toCss, toJson, toSetup, toTailwind } from "./export.js";
import { makeScene, SCENES, setScheme } from "./scenes.js";

const read = (key) => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
const text = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const oldState = () => { const old = read("vui-docs:studio"); return old?.code ? decode(old.code) : null; };

export const plugin = {
  id: "ui",
  presets: [{ id: "library", name: "Library default", text: "Vanilla UI as it ships", set: { base: "slate" } }],
  scenes: SCENES,
  preview: {
    make: makeScene,
    clear(stage) { for (const el of [...stage.querySelectorAll("[data-vui]")].reverse()) el.destroy?.(); },
    paint: setScheme,
    partAt(target) {
      let found = target?.closest?.("[data-vui]");
      while (found && ["icon", "popup"].includes(found.dataset.vui)) found = found.parentElement?.closest("[data-vui]");
      return found;
    },
    nameOf: (el) => el.dataset.vui.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
    tokensOf: (el) => ({ tokens: [...tokensIn(el)] }),
  },
  old: {
    decode: (value) => (Array.isArray(value) ? null : sanitize({ ...value, base: "slate" })),
    draft: oldState,
    adopt() {
      const old = read("vui-docs:studio");
      if (old?.used && oldState()) wear(oldState());
      if (["light", "dark"].includes(text("vui-theme"))) setSite(text("vui-theme"));
    },
  },
  importJson(state, value) {
    let next = state;
    let taken = 0;
    const refused = [];
    const base = baseOf(state);
    for (const scope of ["shared", "light", "dark"]) {
      for (const [short, entry] of Object.entries(value[scope] ?? {})) {
        const name = `--vui-${short}`;
        if (TOKEN.get(name)?.scheme !== (scope !== "shared")) continue;
        if (!validValue(name, entry?.$value)) { refused.push(name); continue; }
        if (entry.$value === (base[scope][name] ?? base.shared[name])) continue;
        next = withOverride(next, name, entry.$value, scope);
        taken += 1;
      }
    }
    return { state: next, taken, refused };
  },
  exports: [
    { id: "css", label: "CSS", language: "css", type: "text/css", scoped: true, options: [{ id: "complete", label: "Write every token" }, { id: "named", label: "As a named theme" }], file: (state) => `${slugOf(state.name)}.css`, text: toCss },
    { id: "setup", label: "Setup", language: "js", type: "text/javascript", options: [{ id: "named", label: "As a named theme" }], file: () => "setup.js", text: toSetup },
    { id: "tailwind", label: "Tailwind", language: "css", type: "text/css", file: () => "theme.css", text: toTailwind },
    { id: "json", label: "JSON", language: "json", type: "application/json", file: (state) => `${slugOf(state.name)}.json`, text: toJson },
  ],
};
