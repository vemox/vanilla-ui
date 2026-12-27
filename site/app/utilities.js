import { codeBlock } from "../docs-kit/code.js";
import { h, slug } from "../docs-kit/dom.js";

const GROUPS = [
  ["Themes", /^themes\//],
  ["Configuration and messages", /^core\/(config|i18n)\./],
  ["Motion", /^animation\/|celebrate\./],
  ["Elements and lifecycle", /^core\/(element|lifecycle|reconcile|utilities)\./],
  ["Focus, keyboard and overlays", /^core\/(focus|keyboard|overlay|position)\.|overlays\/|feedback\//],
  ["Forms and validation", /^core\/(form|validation)\.|\/inputs\/|\/foundry\/(phone|credit-card)|password-strength|currency-input/],
  ["Icons and safe HTML", /^core\/(icons|svg-sanitize)\.|\/editor\//],
  ["Files and media", /\/files\/|\/media\//],
  ["Data, code and text", /./],
];

const prose = (text) => text.replace(/`/g, "").replace(/(?<!\n)\n(?![\n-])/g, " ");

export function utilitySections(entries) {
  const left = new Set(entries);
  return GROUPS.map(([title, pattern]) => {
    const own = [...left].filter((entry) => pattern.test(entry.path)).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of own) left.delete(entry);
    return { title, entries: own };
  }).filter((group) => group.entries.length);
}

export const utilityGuide = (entries) => ({
  id: "utilities",
  title: "Utilities",
  lead: `${entries.length} functions exported next to the components: themes, configuration, motion, forms, focus and DOM helpers.`,
  sections: () => utilitySections(entries).map((group) => ({
    title: group.title,
    body: group.entries.flatMap((entry) => [
      h("h3", { id: slug(entry.name), tabindex: "-1" }, h("code", {}, entry.name)),
      entry.signature ? codeBlock(entry.signature, { label: `Signature of ${entry.name}` }).el : null,
      entry.text ? h("p", {}, prose(entry.text)) : null,
    ]),
  })),
});
