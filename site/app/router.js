/*
 * Hash routes, so the built site works from GitHub Pages under any subpath and from file:// with no server rewrites.
 *   #/                          landing
 *   #/components/<kebab>[/<section>]
 *   #/guides/<id>[/<section>]
 *   #/icons, #/utilities[/<name>]
 *   #/studio[/<theme in base64url>]
 *   #/changelog[/<version>]
 * The optional last part names a heading on the page; in-page links use it instead of a second "#".
 */

/** @typedef {{ view: "landing"|"component"|"guide"|"icons"|"utilities"|"studio"|"changelog"|"missing", id?: string, section?: string, raw: string }} Route */

/** @returns {Route} */
export function parseRoute(hash = "") {
  const raw = hash.replace(/^#/, "");
  const parts = raw.replace(/^\/+/, "").split("/").filter(Boolean).map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
  if (!parts.length) return { view: "landing", raw };
  const [head, id, section] = parts;
  if (head === "components" && id) return { view: "component", id, section, raw };
  if (head === "guides" && id) return { view: "guide", id, section, raw };
  if (head === "icons") return { view: "icons", section: id, raw };
  if (head === "utilities") return { view: "utilities", section: id, raw };
  if (head === "studio") return { view: "studio", section: id, raw };
  if (head === "changelog") return { view: "changelog", section: id, raw };
  return { view: "missing", raw };
}

/** Pages without an id: the second part of their route is the section. */
export const SINGLE_PAGES = ["icons", "utilities", "studio", "changelog"];

/** The href for a route; `section` is optional. */
export function href(view, id, section) {
  if (view === "landing") return "#/";
  const base = view === "component" ? `#/components/${id}` : view === "guide" ? `#/guides/${id}` : `#/${view}`;
  const rest = SINGLE_PAGES.includes(view) ? id : section;
  return rest ? `${base}/${encodeURIComponent(rest)}` : base;
}

/** The same page, ignoring the section: used to decide whether to rebuild the page or only scroll. */
export const pageKey = (route) => `${route.view}:${route.id ?? ""}`;

/** "Advanced usage" -> "advanced-usage" (heading ids). */
export const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
