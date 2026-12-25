/*
 * The reader's own theme on this site: kept in localStorage and put into the page as the exported stylesheet, so it replaces the
 * site's light and dark and the light/dark switch works as before.
 */
import { decode, encode, toCss } from "./model.js";

const KEY = "vui-docs:studio";
const ID = "studio-theme";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const write = (value) => { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* kept for this visit only */ } };

export const isUsed = () => Boolean(document.getElementById(ID));

/** { state, used }: the last theme of the studio and whether the site wears it. */
export function saved() {
  const value = read();
  return { state: decode(value?.code), used: Boolean(value?.used) };
}
export const save = (state) => write({ code: encode(state), used: isUsed() });

/** Put the theme on the site, or bring it up to date. */
export function use(state) {
  let style = document.getElementById(ID);
  if (!style) { style = document.createElement("style"); style.id = ID; document.head.append(style); }
  style.textContent = toCss(state);
  save(state);
}
export function remove(state) {
  document.getElementById(ID)?.remove();
  save(state);
}
export function restore() {
  const { state, used } = saved();
  if (used && state) use(state);
}
