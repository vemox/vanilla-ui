/** Inline runs to DOM and back. Shared by the editor view and the HTML serialiser, so both agree on what a mark looks like. */
import { normalize, run } from "./model.js";
import { safeUrl } from "./url.js";

export const COLORS = ["red", "orange", "green", "blue", "purple", "gray"];
export const HIGHLIGHTS = ["yellow", "green", "blue", "pink", "gray"];
export const SIZES = ["sm", "lg", "xl"];

const TAGS = { STRONG: "b", B: "b", EM: "i", I: "i", U: "u", INS: "u", S: "s", STRIKE: "s", DEL: "s", CODE: "code", SUP: "sup", SUB: "sub", MARK: "bg" };
/** Never read: their text is not part of the writing. */
export const DROP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "NOSCRIPT", "TITLE", "HEAD", "SELECT", "TEXTAREA", "BUTTON", "INPUT"]);

/** Marks an element adds to the text inside it. Only listed values survive: there is no way to smuggle in CSS. */
export function marksOf(element) {
  const name = element.tagName.toUpperCase();
  const marks = {};
  const tag = TAGS[name];
  if (tag) marks[tag] = tag === "bg" ? "yellow" : true;
  if (name === "A") {
    const href = safeUrl(element.getAttribute("href"));
    if (href) marks.link = href;
  }
  const { color, bg, size } = element.dataset ?? {};
  if (COLORS.includes(color)) marks.color = color;
  if (HIGHLIGHTS.includes(bg)) marks.bg = bg;
  if (SIZES.includes(size)) marks.size = size;
  return marks;
}

/** Runs to nodes. `\n` becomes a <br>. */
export function renderInlines(content, { breaks = true } = {}) {
  const out = document.createDocumentFragment();
  for (const { text, marks } of content) {
    let holder = null;
    let inner = null;
    const wrap = (tag, attributes = {}) => {
      const element = document.createElement(tag);
      for (const [k, v] of Object.entries(attributes)) element.setAttribute(k, v);
      if (inner) inner.append(element);
      else holder = element;
      inner = element;
    };
    if (marks.link) wrap("a", { href: marks.link, rel: "noopener noreferrer" });
    const styled = Object.fromEntries(["color", "bg", "size"].filter((k) => marks[k]).map((k) => [`data-${k}`, marks[k]]));
    if (Object.keys(styled).length) wrap("span", styled);
    for (const [mark, tag] of [["b", "strong"], ["i", "em"], ["u", "u"], ["s", "s"], ["sup", "sup"], ["sub", "sub"], ["code", "code"]]) if (marks[mark]) wrap(tag);
    const target = inner ?? out;
    if (breaks) {
      text.split("\n").forEach((line, i) => {
        if (i) target.append(document.createElement("br"));
        if (line) target.append(line);
      });
    } else target.append(text);
    if (holder) out.append(holder);
  }
  return out;
}

/** Read the runs of an editable field back from the DOM. */
export function readInlines(root, { code = false } = {}) {
  const content = [];
  const walk = (node, marks) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) content.push(run(child.textContent, code ? {} : marks));
      else if (child.nodeType === 1 && !child.hasAttribute("data-filler")) {
        const name = child.tagName.toUpperCase();
        if (name === "BR") content.push(run("\n", code ? {} : marks));
        else if (!DROP.has(name)) walk(child, { ...marks, ...marksOf(child) });
      }
    }
  };
  walk(root, {});
  return normalize(content);
}
