/* Guides, the icon catalogue and the utilities reference. Their text lives in site/guides.js. */
import { slug } from "../router.js";

function sectionFactory(h, sections) {
  return (title, ...body) => {
    const id = slug(title);
    sections.push({ id, title });
    return h("section", { class: "site-section" }, h("h2", { id: `s-${id}`, "data-section": id, tabindex: "-1" }, title), ...body);
  };
}

function guideParts(lib, guide, add) {
  const { h, CodeBlock } = lib;
  return guide.sections.map(([title, ...parts]) => add(title, ...parts.map((part) => {
    if (typeof part === "function") return part(lib);
    if (typeof part === "string") return h("p", {}, part);
    const shell = /^(npm|npx|node|git) /m.test(part.code) && !/import |=>/.test(part.code);
    return CodeBlock({ code: part.code, language: shell ? "bash" : "javascript", label: `${title} example` });
  })));
}

export function guidePage(ctx, guide) {
  const { lib, GUIDES } = ctx;
  const { h } = lib;
  const sections = [];
  const add = sectionFactory(h, sections);
  const source = GUIDES.find((g) => g.id === guide.source);
  const extra = guide.id === "install" ? GUIDES.find((g) => g.id === "guide-imports") : null;
  const node = h("article", { class: "site-page site-page--guide" },
    h("header", { class: "site-page__head" }, h("p", { class: "site-kicker" }, "Guide"), h("h1", { tabindex: "-1" }, guide.title), h("p", { class: "site-lead" }, source.lead)),
    h("div", { class: "site-prose" }, guideParts(lib, source, add), extra ? guideParts(lib, extra, add) : null));
  return { node, sections, title: guide.title };
}

export function iconsPage(ctx) {
  const { lib, GUIDES } = ctx;
  const { h } = lib;
  const sections = [];
  const add = sectionFactory(h, sections);
  const guide = GUIDES.find((g) => g.id === "guide-icons");
  const node = h("article", { class: "site-page site-page--icons" },
    h("header", { class: "site-page__head" }, h("p", { class: "site-kicker" }, "Reference"), h("h1", { tabindex: "-1" }, "Icons"), h("p", { class: "site-lead" }, guide.lead)),
    h("div", { class: "site-prose" }, guideParts(lib, guide, add)));
  return { node, sections, title: "Icons" };
}

const prose = (text) => text.replace(/`/g, "").replace(/(?<!\n)\n(?![\n-])/g, " ");

export function utilitiesPage(ctx) {
  const { lib, api, catalog } = ctx;
  const { h, CodeBlock } = lib;
  const sections = [];
  const node = h("article", { class: "site-page site-page--utilities" },
    h("header", { class: "site-page__head" }, h("p", { class: "site-kicker" }, "Reference"), h("h1", { tabindex: "-1" }, "Utilities"),
      h("p", { class: "site-lead" }, `${catalog.utilities.length} functions exported next to the components: themes, configuration, motion, forms, focus and DOM helpers.`)),
    catalog.utilities.map((name) => {
      const entry = api.get(name);
      sections.push({ id: name, title: name });
      return h("section", { class: "site-section site-section--utility" },
        h("h2", { id: `s-${name}`, "data-section": name, tabindex: "-1" }, h("code", {}, name)),
        entry.signature ? CodeBlock({ code: entry.signature, language: "javascript", label: `Signature of ${name}` }) : null,
        entry.text ? h("p", {}, prose(entry.text)) : null);
    }));
  return { node, sections, title: "Utilities", rail: false };
}
