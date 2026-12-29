import { h } from "../dom.js";
import { itemPage } from "./item.js";
import { landingPage } from "./landing.js";

const plain = (host) => { host.append(h("div", { class: "dk-fixture" })); return () => host.replaceChildren(); };
const items = Array.from({ length: 16 }, (_, i) => ({ id: `part-${i + 1}`, name: `Part${i + 1}`, title: `Part ${i + 1}`, group: "Fixture", summary: "Both sites draw this page from the same files. Any difference is a mistake.", href: "#/kit-fixture/item" }));
const content = {
  noun: { one: "part", many: "parts" }, items, featured: [], mount: (item, host) => plain(host),
  calls: [{ name: "Call", args: [{ key: "label", type: "text", value: "Save" }, { key: "size", type: "choice", value: "small", choices: ["small", "large"] }], mount: (host) => { const clean = plain(host); return { node: () => host.firstElementChild, update() {}, destroy: clean }; } }],
  claim: "This text is the same on both sites, so every line breaks in the same place.", install: "npm install example-package", galleryTitle: "All parts", colourText: "One colour goes in. The page follows.",
  facts: [{ label: "Parts", value: "16", source: "counted here" }, { label: "Differences", value: "0", source: "verify/compare-sites.mjs" }],
  usage: { title: "Use one", text: "A short text above the code.", code: 'const part = Call({ label: "Save" });\ndocument.body.append(part);' },
  sister: { title: "The other library", text: "It has its own pages and the same look." },
  page: () => ({
    knobs: [{ name: "size", kind: "choice", choices: ["small", "large"], value: "small" }, { name: "label", kind: "text", value: "Save" }, { name: "count", kind: "number", value: 3 }, { name: "disabled", kind: "boolean", value: false }, { name: "loading", kind: "boolean", value: true }],
    code: (values) => `Call(${JSON.stringify({ label: "Save", ...values })});`, render: plain,
    install: [{ label: "Import", code: 'import { Call } from "fixture";' }], usage: { code: 'Call({ label: "Save" });' },
    variants: [{ title: "Large", code: 'Call({ size: "large" });', render: plain }],
    api: [{ rows: [{ name: "label", type: "string", def: '"Save"', text: "Visible text and accessible name." }, { name: "loading", type: "boolean", def: "false", text: "Shows a spinner and ignores clicks." }] }],
    tokens: () => [{ name: "--vui-primary", text: "Main colour" }, { name: "--vui-radius-md", text: "Corners" }], themingText: "These variables set the look.",
    a11y: { text: "Operable by keyboard.", keys: [["Enter", "Press"]] }, related: [{ title: "Part 2", href: "#/kit-fixture/item" }],
  }),
};

export function fixturePage({ config, shell }, id) {
  const context = { config: { ...config, sibling: { label: "the other site", href: "#/kit-fixture" } }, content, shell };
  return id === "landing" ? landingPage(context) : itemPage(context, items[0]);
}
