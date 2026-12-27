import { getPlugin } from "../plugin.js";
import { DEFAULTS, sanitize } from "./model.js";
import { decode, encode } from "./codec.js";

const DRAFT = "vemox-docs:draft";
const SAVED = "vemox-docs:themes";
const TAKEN = "vemox-docs:taken";
const read = (key) => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

export function createStore(start) {
  let state = start;
  const past = [];
  const future = [];
  const listeners = new Set();
  let last = { key: "", at: 0 };
  const tell = (source) => { write(DRAFT, encode(state)); for (const run of listeners) run(state, source); };
  const travel = (from, to) => {
    const next = from.pop();
    if (!next) return;
    to.push(state);
    state = next;
    last = { key: "", at: 0 };
    tell("travel");
  };
  return {
    get state() { return state; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    listen(run) { listeners.add(run); },
    set(next, key = "", source = "control") {
      const now = performance.now();
      if (!key || key !== last.key || now - last.at > 700) { past.push(state); if (past.length > 200) past.shift(); }
      last = { key, at: now };
      future.length = 0;
      state = next;
      tell(source);
    },
    undo: () => travel(past, future),
    redo: () => travel(future, past),
  };
}

export const draft = () => decode(read(DRAFT));

export const oldDraft = () => getPlugin()?.old?.draft?.() ?? null;

export function savedThemes() {
  const own = read(SAVED);
  const list = (Array.isArray(own) ? own : []).filter((code) => typeof code === "string").map(decode).filter(Boolean);
  const plugin = getPlugin();
  const taken = read(TAKEN);
  const done = Array.isArray(taken) ? taken : [];
  if (!plugin?.old?.saved || done.includes(plugin.id)) return list.slice(0, 60);
  const names = new Set(list.map((one) => one.name));
  const merged = [...list, ...plugin.old.saved().filter((one) => !names.has(one.name))].slice(0, 60);
  if (write(TAKEN, [...done, plugin.id])) write(SAVED, merged.map(encode));
  return merged;
}
const keepAll = (list) => write(SAVED, list.map(encode));
export const saveTheme = (state) => keepAll([state, ...savedThemes().filter((one) => one.name !== state.name)].slice(0, 60));
export const deleteTheme = (name) => keepAll(savedThemes().filter((one) => one.name !== name));
export function duplicateTheme(state) {
  const names = new Set(savedThemes().map((one) => one.name));
  let name = `${state.name} copy`.slice(0, 40);
  for (let i = 2; names.has(name); i += 1) name = `${state.name.slice(0, 32)} copy ${i}`;
  const next = sanitize({ ...state, name });
  keepAll([next, ...savedThemes()].slice(0, 60));
  return next;
}
export { DEFAULTS };
