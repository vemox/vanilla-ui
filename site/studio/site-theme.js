/* The reader's own theme on this site: kept in localStorage, installed as two registered themes like in any application. */
import { decode, encode, slugOf, toCss } from "./model.js";

const KEY = "vui-docs:studio";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const write = (value) => { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* kept for this visit only */ } };

let installed = null;

/** { state, used }: the last theme of the studio and whether the site wears it. */
export function saved() {
  const value = read();
  return { state: decode(value?.code), used: Boolean(value?.used) };
}
export const save = (state) => write({ code: encode(state), used: Boolean(installed) });

export const isUsed = () => Boolean(installed);

/** Put the theme on the site (or bring it up to date). @returns {{ light: string, dark: string }} the names it is registered under */
export function use(lib, state) {
  const slug = `mine-${slugOf(state.name)}`;
  const names = { light: slug, dark: `${slug}-dark` };
  let style = document.getElementById("studio-theme");
  if (!style) { style = document.createElement("style"); style.id = "studio-theme"; document.head.append(style); }
  style.textContent = toCss({ ...state, name: slug }, { target: "named" });
  if (installed?.light !== names.light) {
    const old = installed;
    lib.registerTheme(names.light, { label: state.name, category: "Yours" });
    lib.registerTheme(names.dark, { label: `${state.name} dark`, category: "Yours" });
    const now = lib.getTheme().mode;
    if (old && (now === old.light || now === old.dark)) lib.setTheme(now === old.dark ? names.dark : names.light);
    if (old) { lib.unregisterTheme(old.light); lib.unregisterTheme(old.dark); }
  }
  installed = names;
  save(state);
  return names;
}
export function remove(lib, state) {
  if (!installed) return;
  const now = lib.getTheme().mode;
  if (now === installed.light || now === installed.dark) lib.setTheme("system");
  lib.unregisterTheme(installed.light);
  lib.unregisterTheme(installed.dark);
  document.getElementById("studio-theme")?.remove();
  installed = null;
  save(state);
}
/** Before initTheme(): a stored choice of the reader's own theme needs the theme to exist. */
export function restore(lib) {
  const { state, used } = saved();
  if (used && state) use(lib, state);
}
