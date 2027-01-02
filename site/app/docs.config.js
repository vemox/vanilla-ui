import pkg from "virtual:vui-pkg";
import logo from "../brand/logo.svg?inline";
import { fit } from "../docs-kit/pages/landing.js";
import { catalog, content } from "./content.js";
import { pricing } from "./pricing.js";

const CHARTS = { label: "Vanilla Charts", href: "../vanilla-charts/" };

const groups = catalog.groups.map(({ category, items }) => ({ group: category, items: items.map((item) => ({ label: item.title, href: item.href })) }));
const guides = content.guides.map((guide) => ({ label: guide.title, href: `#/guides/${guide.id}` }));
const pricingLink = { label: "Pricing", href: "#/pricing" };

const search = [
  ...content.items.map((item) => ({ title: item.title, group: item.group, href: item.href, keywords: item.keywords, note: item.summary, item })),
  ...content.guides.map((guide) => ({ title: guide.title, group: "Guide", href: `#/guides/${guide.id}`, note: guide.lead })),
  { title: "Theme studio", group: "Tool", href: "#/studio", note: "Make a light and a dark theme for your components.", keywords: ["colour", "color", "css", "tokens"] },
  { title: "Pricing", group: "Page", href: "#/pricing", note: "Free for noncommercial use, and the plans for commercial use.", keywords: ["license", "licence", "commercial", "price", "buy", "bundle"] },
  { title: "Changelog", group: "Page", href: "#/changelog", note: "What changed in every version.", keywords: ["release", "version"] },
  ...content.releases().map(({ version }) => ({ title: `Version ${version}`, group: "Changelog", href: `#/changelog/${version}`, note: `What changed in ${version}.` })),
  ...catalog.utilities.map((name) => ({ title: name, group: "Utility", href: `#/utilities/${name}`, note: `${name}() is exported next to the components.` })),
];

const named = (title) => search.find((entry) => entry.title === title);

export default {
  product: "UI",
  mark: logo,
  version: pkg.version,
  repo: pkg.repository,
  root: document.getElementById("app"),
  noun: "component",
  sibling: CHARTS,
  pricing,
  nav: [
    { id: "items", label: "Components", href: "#/components/button" },
    { id: "docs", label: "Docs", href: "#/guides/install" },
    { id: "studio", label: "Theme studio", href: "#/studio" },
    { id: "changelog", label: "Changelog", href: "#/changelog" },
    { id: "pricing", label: "Pricing", href: "#/pricing" },
  ],
  menu: groups.map(({ group, items }) => ({ label: group, count: items.length, href: items[0].href })),
  sidebar: [{ group: "Guides", items: [...guides, pricingLink] }, ...groups],
  search,
  suggested: ["Button", "Data table", "Modal", "Date picker", "Command palette", "Theme studio"].map(named),
  preview(entry, host) {
    if (!entry.item) return null;
    const clean = content.mount(entry.item, host);
    requestAnimationFrame(() => fit(host, 0.4));
    return clean;
  },
  footer: [
    { title: "Vanilla UI", links: [{ label: "Components", href: "#/components/button" }, { label: "Theme studio", href: "#/studio" }, { label: "Changelog", href: "#/changelog" }] },
    { title: "Guides", links: guides.slice(0, 4) },
    { title: "Source", links: [{ label: "GitHub", href: pkg.repository }, { label: "npm", href: `https://www.npmjs.com/package/${pkg.name}` }] },
  ],
};
