/*
 * One search index for the sidebar filter and the command palette. Ranked: an exact export or page name first,
 * then names that start with the query, words that start with it, names that contain it, and last descriptions
 * and option names. Recent picks are kept in localStorage when the browser allows it.
 */
import { FEATURED } from "./catalog.js";

const fold = (text) => String(text).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
const compact = (text) => fold(text).replace(/[^a-z0-9]+/g, "");
const KIND_ORDER = { component: 0, guide: 1, page: 2, utility: 3 };

/**
 * @typedef {{ key: string, kind: "component"|"guide"|"page"|"utility", label: string, name: string, href: string, group: string,
 *   description: string, words: string[], haystack: string, keywords: string }} SearchEntry
 */

/** @param {ReturnType<import("./catalog.js").buildCatalog>} catalog @param {import("../changelog/parse.js").Release[]} [releases] @returns {SearchEntry[]} */
export function buildIndex(catalog, releases = []) {
  const entry = (kind, label, name, href, group, description, extra = "") => ({
    key: `${kind}:${name}`, kind, label, name, href, group, description,
    words: fold(`${label} ${name}`).split(/[^a-z0-9]+/).filter(Boolean),
    haystack: `${compact(name)} ${compact(label)} ${fold(label)}`,
    keywords: fold(`${group} ${description} ${extra}`),
  });
  return [
    ...catalog.components.map((c) => entry("component", c.title, c.name, c.href, c.category, c.description, `${c.id} ${c.options.join(" ")}`)),
    ...catalog.guides.map((g) => entry("guide", g.title, g.id, g.href, "Guides", g.description)),
    ...catalog.pages.map((p) => entry("page", p.title, p.id, p.href, "Reference", p.description)),
    ...releases.map((r) => entry("page", r.version === "Unreleased" ? "Unreleased changes" : `Version ${r.version}`, `changelog-${r.version}`, `#/changelog/${r.version}`, "Changelog", r.groups.map((g) => g.title).join(", "))),
    ...catalog.utilities.map((name) => entry("utility", name, name, `#/utilities/${name}`, "Utilities", "")),
  ];
}

/** Score one entry for a query; 0 means no match. */
export function score(entry, query) {
  const q = compact(query);
  if (!q) return 0;
  const name = compact(entry.name);
  const label = compact(entry.label);
  if (q === name || q === label) return 1000;
  if (name.startsWith(q) || label.startsWith(q)) return 800 - Math.min(label.length, name.length);
  const words = fold(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length === 1 && entry.words.some((w) => w.startsWith(q))) return 600 - entry.words.length;
  if (name.includes(q) || label.includes(q)) return 400;
  if (words.every((w) => entry.haystack.includes(w))) return 300;
  if (words.every((w) => entry.haystack.includes(w) || entry.keywords.includes(w))) return 100;
  return 0;
}

/** Ranked matches. Components come before guides and pages when the scores tie. */
export function search(index, query, limit = Infinity) {
  return index.map((entry) => ({ entry, rank: score(entry, query) })).filter((r) => r.rank > 0)
    .sort((a, b) => b.rank - a.rank || KIND_ORDER[a.entry.kind] - KIND_ORDER[b.entry.kind] || a.entry.label.length - b.entry.label.length || a.entry.label.localeCompare(b.entry.label))
    .slice(0, limit).map((r) => r.entry);
}

/** What the palette shows before anything is typed: recent picks, then the featured pages that are not already recent. */
export function emptyResults(index, recentKeys) {
  const byKey = new Map(index.map((e) => [e.key, e]));
  const recent = recentKeys.map((key) => byKey.get(key)).filter(Boolean);
  const featured = FEATURED.map((name) => byKey.get(`component:${name}`)).filter((e) => e && !recent.includes(e));
  return { recent, featured };
}

const RECENT_KEY = "vui-docs:recent";
const RECENT_MAX = 6;

/** Recent picks in localStorage. Storage can throw (private mode, file:// in some setups); the list then lives in memory. */
export function createRecent(storage = safeStorage()) {
  let memory = [];
  const read = () => {
    try { const list = JSON.parse(storage?.getItem(RECENT_KEY) ?? "[]"); return Array.isArray(list) ? list.filter((k) => typeof k === "string") : []; } catch { return memory; }
  };
  return {
    list: () => read().slice(0, RECENT_MAX),
    push(key) {
      const next = [key, ...read().filter((k) => k !== key)].slice(0, RECENT_MAX);
      memory = next;
      try { storage?.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* memory only */ }
    },
  };
}

function safeStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}
