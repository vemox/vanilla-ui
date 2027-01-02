import api from "virtual:vui-api";
import releases from "virtual:vui-changelog";
import pkg from "virtual:vui-pkg";
import * as lib from "../../src/index.js";
import { codeBlock } from "../docs-kit/code.js";
import { h } from "../docs-kit/dom.js";
import { TOKEN, tokensIn } from "./studio/component-tokens.js";
import { GUIDES } from "../guides.js";
import { licensingGuide } from "../docs-kit/pages/licensing.js";
import { pricing } from "./pricing.js";
import { EXAMPLES } from "../meta/examples.js";
import { META } from "../meta/index.js";
import { METHODS } from "../meta/methods.js";
import { OPTIONS } from "../meta/options.js";
import { allOptions } from "../meta/read.js";
import { RECIPES } from "../meta/recipes.js";
import sizes from "../meta/sizes.json";
import { readMember } from "../source.js";
import { currentAddress } from "./addresses.js";
import { buildCatalog } from "./catalog.js";
import { destroyWithin, exampleCode, knobsFor, markBlocks, run, variantExamples } from "./examples.js";
import { plugin } from "./studio/plugin.js";
import { speedGuide } from "./speed.js";
import { utilityGuide } from "./utilities.js";
import { bench } from "./bench.js";
import { spotlight } from "./hero.js";

const entries = new Map(api.map((entry) => [entry.name, entry]));
export const catalog = buildCatalog(api, META, GUIDES);
const plain = (text) => String(text).replace(/`/g, "").replace(/(?<!\n)\n(?![\n-])/g, " ");

const longNames = catalog.components.map((component) => component.name).filter((name) => /[a-z][A-Z]/.test(name)).map((name) => name.toLowerCase());
const namesAnother = (word) => longNames.some((name) => word.toLowerCase().startsWith(name));

const items = catalog.groups.flatMap((group) => group.items).map((entry) => ({
  id: entry.id, name: entry.name, title: entry.title, group: entry.category, summary: entry.description, href: entry.href,
  keywords: [entry.name, ...[...entry.description.split(" "), ...entry.options].filter((word) => !namesAnother(word))],
}));

function draw(host, code, name) {
  const { created, error } = run(lib, code, host, name);
  if (error) {
    destroyWithin(host);
    throw error;
  }
  if (host.isConnected) markBlocks(host);
  else requestAnimationFrame(() => markBlocks(host));
  return { created, clean: () => { destroyWithin(host); host.replaceChildren(); } };
}

const WIDE = new Set(["Data display", "Layout", "Navigation", "Editors", "Files"]);
function mount(item, host) {
  const { clean } = draw(host, exampleCode(item.name, META[item.name]), item.name);
  const node = host.firstElementChild;
  if (node && WIDE.has(item.group)) node.style.width = "100%";
  return clean;
}

function methods(item, meta) {
  const host = h("div");
  const { created } = run(lib, exampleCode(item.name, meta), host, item.name);
  const [node] = created;
  const kebab = node instanceof Element ? node.getAttribute("data-vui") : "";
  const keys = node instanceof Node ? Object.keys(node).filter((key) => !key.startsWith("_")).sort((a, b) => a.localeCompare(b)) : [];
  const rows = keys.map((key) => {
    const callable = typeof node[key] === "function";
    return { name: callable ? `${key}()` : key, type: callable ? "method" : "property", text: plain(METHODS[`${kebab}.${key}`] ?? METHODS[key] ?? "") };
  });
  destroyWithin(host);
  return rows;
}

function knobsOf(entry, meta) {
  return knobsFor(entry).map((knob) => {
    let value = readMember(meta.o, knob.name);
    if (value === undefined) try { value = JSON.parse(knob.def); } catch { value = undefined; }
    return { ...knob, value };
  });
}

function keysOf(meta) {
  return (meta.k ?? []).map((line) => {
    const at = line.lastIndexOf(": ");
    return at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at + 2)];
  });
}

function together(codes) {
  if (!codes.some((code) => /^(const|let) /m.test(code))) return codes.join("\n");
  return codes.map((code) => `{\n${code.replace(/^(?=.)/gm, "  ")}\n}`).join("\n");
}

function page(item) {
  const entry = entries.get(item.name);
  const meta = META[item.name];
  const live = (code) => (host) => draw(host, code, item.name).clean;
  const tested = (code) => (host) => { host.dataset.demo = "example"; return live(code)(host); };
  const rows = allOptions(entry).map((option) => ({
    name: option.name, type: option.type, def: option.def, required: option.required,
    text: plain(option.desc || OPTIONS[`${item.name}.${option.name}`] || OPTIONS[option.name] || ""),
  }));
  const examples = EXAMPLES[item.name] ?? [];
  const generated = variantExamples(entry).filter((group) => !examples.some((one) => one.title === group.title));
  const isCallback = (row) => /^on[A-Z]/.test(row.name);
  return {
    knobs: knobsOf(entry, meta),
    code: (values) => exampleCode(item.name, meta, values),
    render: (host, values) => live(exampleCode(item.name, meta, values))(host),
    install: [
      { label: "This component only", code: `import { ${item.name} } from "${pkg.name}/${item.id}";\nimport "${pkg.name}/styles/base.css";\nimport "${pkg.name}/${item.id}/styles.css";` },
      { label: "The whole library", code: `import { ${item.name} } from "${pkg.name}";\nimport "${pkg.name}/styles.css";` },
    ],
    usage: { title: "In context", text: entry.text ? plain(entry.text).replace(/\s+/g, " ") : "", code: meta.a, render: live(meta.a) },
    variants: [
      ...generated.map((group) => ({ title: group.title, code: together(group.each.map((one) => exampleCode(item.name, meta, one))) })).map((one) => ({ ...one, render: live(one.code) })),
      ...(RECIPES[item.name] ?? []).map((one) => ({ title: one.title, text: one.text, code: one.code, render: live(one.code) })),
      ...examples.map((one) => ({ title: one.title, code: one.code, render: tested(one.code) })),
    ],
    api: [
      { rows: rows.filter((row) => !isCallback(row)) },
      { title: "Callbacks", rows: rows.filter(isCallback) },
      { title: "Methods on the element", rows: methods(item, meta) },
    ].filter((group) => group.rows.length),
    tokens(host) {
      const used = tokensIn(host);
      return [...TOKEN.values()].filter((token) => used.has(token.name) && !token.short.startsWith("code-"));
    },
    themingText: "Every colour, corner and size of this component comes from these variables. Set one on any parent element, or for the whole page.",
    a11y: { text: meta.x, keys: keysOf(meta) },
    related: (meta.r ?? []).map((name) => catalog.byName.get(name)).filter(Boolean).map((one) => ({ title: one.title, href: one.href })),
  };
}

function redraw(make) {
  return (host, values) => {
    let node = make(values);
    host.append(node);
    return {
      node: () => node,
      update(next) {
        node.destroy?.();
        node = make(next);
        host.replaceChildren(node);
      },
      destroy() {
        node.destroy?.();
        host.replaceChildren();
      },
    };
  };
}

const text = (key, value) => ({ key, type: "text", value });
const number = (key, value, max) => ({ key, type: "number", value, min: 0, max });
const choice = (name, key, value) => ({ key, type: "choice", value, choices: entries.get(name).options.find((option) => option.name === key).choices });

const calls = [
  { name: "Button", args: [text("label", "Save"), choice("Button", "variant", "primary")], mount: redraw((values) => lib.Button(values)) },
  { name: "Slider", args: [text("label", "Volume"), number("value", 40, 100)], mount: redraw(({ label, value }) => lib.Slider({ label, defaultValue: value, className: "ex-wide" })) },
  { name: "Switch", args: [text("label", "Wi-Fi"), { key: "checked", type: "flag", value: true }], mount: redraw(({ label, checked }) => lib.Switch({ label, defaultChecked: checked })) },
  { name: "Alert", args: [text("title", "Saved"), choice("Alert", "variant", "success")], mount: redraw((values) => lib.Alert(values)) },
  { name: "Rating", args: [text("label", "Score"), number("value", 3, 5)], mount: redraw(({ label, value }) => lib.Rating({ label, defaultValue: value })) },
];

const isShell = (code) => /^(npm|npx|node|git) /m.test(code) && !/import |=>/.test(code);
function guidePart(part, title) {
  if (typeof part === "function") return part(lib);
  if (typeof part === "string") return h("p", {}, part);
  return codeBlock(part.code, { language: isShell(part.code) ? "sh" : "js", label: `${title} example` }).el;
}

const guides = [
  ...catalog.guides.map((guide) => {
    const parts = GUIDES.filter((one) => one.id === guide.source || (guide.id === "install" && one.id === "guide-imports"));
    return {
      id: guide.id, title: guide.title, lead: parts[0].lead,
      sections: () => parts.flatMap((one) => one.sections).map(([title, ...body]) => ({ title, body: body.map((part) => guidePart(part, title)) })),
    };
  }),
  utilityGuide(api.filter((entry) => !entry.component)),
  speedGuide,
  licensingGuide(pricing),
];

function rich(parts) {
  return parts.map((part) => {
    if (part.kind === "strong") return h("strong", {}, part.text);
    if (part.kind === "link") return h("a", { href: part.href }, part.text);
    if (part.kind !== "code") return part.text;
    const code = h("code", {}, part.text);
    const found = catalog.byName.get(part.text.replace(/\(.*$/s, ""));
    return found ? h("a", { href: found.href }, code) : code;
  });
}

const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
const facts = [
  { label: "Components", value: String(items.length), source: "Public functions with a page here, counted when the site is built" },
  { label: "Runtime dependencies", value: String(pkg.dependencies), source: "Read from package.json" },
  { label: "Button alone", value: kB(sizes.button), source: "JavaScript and CSS, gzipped, in a Vite build of the npm package" },
  { label: "Stylesheet for everything", value: kB(sizes.stylesheet), source: "styles.css, gzipped, in the same build" },
];

export const content = {
  path: "components",
  noun: { one: "component", many: "components" },
  tagline: "components in plain JavaScript",
  items, mount, page, calls, guides, facts, plugin,
  featured: ["data-table", "date-picker", "slider", "tabs", "alert", "kanban", "switch", "stepper", "color-input", "combobox", "avatar-group", "rating", "progress-ring", "tag-input", "breadcrumbs", "calendar"],
  install: `npm install ${pkg.name}`,
  claim: `${items.length} components as plain functions. Call one, and you get a real DOM element.`,
  galleryTitle: "All of them, running",
  usage: {
    title: "Use one",
    text: "The function returns the element. Its methods sit on the element, and destroy() removes every listener it added.",
    code: `import { Button, toast } from "${pkg.name}";\nimport "${pkg.name}/styles.css";\n\nconst save = Button({\n  label: "Save",\n  onClick: () => toast({ title: "Saved" }),\n});\n\ndocument.body.append(save);\nsave.setLoading(true);`,
  },
  colourText: "One colour goes in. Light and dark values for text, lines and controls come out, checked for contrast.",
  bench,
  spotlight,
  sister: { title: "The sister library", text: "Vanilla Charts draws charts on canvas. It has its own docs." },
  releases: () => releases.map(({ version, date, parts }) => ({
    version, date, intro: [], groups: [],
    parts: parts.map((part) => ({ ...part, intro: rich(part.intro), groups: part.groups.map((group) => ({ title: group.title, items: group.items.map(rich) })) })),
  })),
  legacy: (path) => currentAddress(path, catalog),
};
