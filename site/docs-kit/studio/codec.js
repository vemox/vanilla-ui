import { getPlugin } from "../plugin.js";
import { DEFAULTS, defaultsOf, sanitize, SCHEMES, valueOf, withOverride } from "./model.js";
import { BASES, readBlocks, TOKEN, TOKENS, validValue } from "./tokens.js";

const VERSION = "v2-";

export function difference(built, base = BASES.site) {
  const out = { shared: {}, light: {}, dark: {}, motion: { ...built.motion } };
  for (const token of TOKENS) {
    if (token.name === "--vui-motion-scale") continue;
    if (!token.scheme) {
      const value = valueOf(built, token.name);
      if (value !== base.shared[token.name]) out.shared[token.name] = value;
      continue;
    }
    for (const scheme of SCHEMES) {
      const value = valueOf(built, token.name, scheme);
      if (value !== (base[scheme][token.name] ?? base.shared[token.name])) out[scheme][token.name] = value;
    }
  }
  return out;
}

const filled = (scopes) => Object.fromEntries(Object.entries(scopes).filter(([, values]) => Object.keys(values).length));
export function pack(state) {
  const out = {};
  const base = defaultsOf(state);
  for (const key of Object.keys(DEFAULTS)) if (!["overrides", "parts", "base"].includes(key) && state[key] !== base[key]) out[key] = state[key];
  if (state.base !== DEFAULTS.base) out.base = state.base;
  for (const key of ["overrides", "parts"]) if (Object.keys(filled(state[key])).length) out[key] = filled(state[key]);
  return out;
}

export function encode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(state)));
  return VERSION + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(code) {
  try {
    if (typeof code !== "string" || code.length > 16000 || !/^[\w-]+$/.test(code)) return null;
    const current = code.startsWith(VERSION);
    const text = atob((current ? code.slice(VERSION.length) : code).replace(/-/g, "+").replace(/_/g, "/"));
    const value = JSON.parse(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0))));
    if (!value || typeof value !== "object") return null;
    return current ? sanitize(value) : getPlugin()?.old?.decode?.(value) ?? null;
  } catch {
    return null;
  }
}

export function importText(state, text) {
  const source = String(text).trim().slice(0, 200_000);
  const plugin = getPlugin();
  const link = /(?:#\/?studio\/|studio\.html#|^)([\w-]{6,})$/.exec(source);
  if (link) {
    const found = decode(link[1]);
    if (found) return { state: found, taken: Object.keys(pack(found)).length, refused: [] };
  }
  if (source.startsWith("{")) {
    let value;
    try { value = JSON.parse(source); } catch { return { state, taken: 0, refused: [], error: "This JSON does not parse." }; }
    return plugin?.importJson?.(state, value) ?? { state, taken: 0, refused: [] };
  }
  let next = state;
  let taken = 0;
  const ignored = new Set();
  const refused = new Set();
  for (const block of readBlocks(source)) {
    const hint = `${block.media} ${block.selector}`;
    const schemes = block.scheme && !/dark|light/i.test(hint) ? [block.scheme] : /dark/i.test(hint) ? ["dark"] : /light/i.test(hint) || block.scheme ? ["light"] : SCHEMES;
    for (const [name, value] of Object.entries(block.values)) {
      if (TOKEN.has(name)) {
        if (!validValue(name, value)) { refused.add(name); continue; }
        for (const scheme of TOKEN.get(name).scheme ? schemes : ["shared"]) next = withOverride(next, name, value, scheme);
        taken += 1;
        continue;
      }
      const other = plugin?.importVariable?.(next, name, value, schemes);
      if (other === false) refused.add(name);
      else if (other) { next = other; taken += 1; }
      else if (name.startsWith("--")) ignored.add(name);
    }
  }
  return { state: next, taken, refused: [...refused], ignored: ignored.size };
}
