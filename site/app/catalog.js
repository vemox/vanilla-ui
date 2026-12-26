/*
 * Everything the site lists, built from data the library already has: the public API (site/extract.js through
 * virtual:vui-api), the per-component notes in site/meta and the guides. Pure functions, so tests can check that
 * every public component gets a route, a sidebar entry and a search entry.
 */

/** "DataTable" -> "data-table", "OTPInput" -> "otp-input" (the same rule as scripts/entries.mjs, so import paths match). */
export const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();

const ACRONYMS = new Set(["otp", "json", "url", "api", "csv", "svg", "pdf", "html", "css", "id", "iban"]);

/** "RichTextEditor" -> "Rich text editor", "OTPInput" -> "OTP input", "JsonViewer" -> "JSON viewer". */
export function humanize(name) {
  return kebab(name).split("-").map((word, i) => (ACRONYMS.has(word) ? word.toUpperCase() : i === 0 ? word[0].toUpperCase() + word.slice(1) : word)).join(" ");
}

/** Sidebar group order (the order the master prompt asks for). */
export const GROUP_ORDER = ["Actions", "Inputs", "Selection", "Dates and time", "Files", "Data display", "Developer", "Editors", "Media", "Navigation",
  "Overlays", "Feedback", "Layout", "Content", "Motion"];

/** Guide ids in the old guides file -> route ids. "guide-start" and "guide-imports" together are the install guide. */
const GUIDE_ROUTES = { "guide-start": "install", "guide-imports": "imports", "guide-architecture": "architecture", "guide-config": "configuration",
  "guide-theming": "theming", "guide-tokens": "tokens", "guide-transitions": "transitions", "guide-animation": "animation", "guide-forms": "forms",
  "guide-accessibility": "accessibility", "guide-icons": "icons" };

/** The pages shown first: the ones the prompt names and that most people look for. */
export const FEATURED = ["Button", "DataTable", "Modal", "RichTextEditor", "ThemeSwitcher"];

/**
 * @param {{ name: string, component?: boolean, options: any[], text?: string, signature?: string }[]} api
 * @param {Record<string, { category: string, d: string }>} meta
 * @param {{ id: string, title: string, lead: string }[]} guides
 */
export function buildCatalog(api, meta, guides) {
  const components = api.filter((entry) => entry.component && meta[entry.name]).map((entry) => ({
    kind: "component",
    name: entry.name,
    id: kebab(entry.name),
    title: humanize(entry.name),
    category: meta[entry.name].category,
    description: meta[entry.name].d,
    href: `#/components/${kebab(entry.name)}`,
    options: entry.options.map((o) => o.name),
  })).sort((a, b) => a.title.localeCompare(b.title));
  const groups = GROUP_ORDER.map((category) => ({ category, items: components.filter((c) => c.category === category) })).filter((g) => g.items.length);
  const guidePages = guides.filter((g) => GUIDE_ROUTES[g.id] && GUIDE_ROUTES[g.id] !== "icons").map((g) => ({
    kind: "guide", id: GUIDE_ROUTES[g.id], source: g.id, title: g.title, description: g.lead, href: `#/guides/${GUIDE_ROUTES[g.id]}`,
  }));
  const install = guidePages.find((g) => g.id === "install");
  if (install) install.title = "Install";
  const pages = [
    { kind: "page", id: "studio", title: "Theme studio", description: "Make your own light and dark theme: colours, type, corners, depth, motion, every token, contrast checks and export as CSS.", href: "#/studio" },
    { kind: "page", id: "icons", title: "Icons", description: "Every built-in icon, searchable, with the AppIcon options.", href: "#/icons" },
    { kind: "page", id: "utilities", title: "Utilities", description: "Functions exported next to the components: theme, config, motion, forms, DOM helpers.", href: "#/utilities" },
    { kind: "page", id: "changelog", title: "Changelog", description: "What was added, changed and fixed in every version.", href: "#/changelog" },
  ];
  const utilities = api.filter((entry) => !entry.component).map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  return { components, groups, guides: guidePages, pages, utilities, byId: new Map(components.map((c) => [c.id, c])), byName: new Map(components.map((c) => [c.name, c])) };
}
