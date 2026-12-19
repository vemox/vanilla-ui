/**
 * The HTML form of the document. Reading is the sanitiser: the input is parsed in an inert document and turned into model
 * objects, so only what the model can express comes through. Writing builds fresh elements from that model.
 * This protects the browser. A server that stores or serves the HTML must sanitise it again itself.
 */
import { HEADINGS, block, ensureTrailing, isEmptyDoc, isText, lengthOf, newId, normalize, para, run } from "./model.js";
import { DROP, marksOf, renderInlines } from "./inline.js";
import { safeImageSrc, safeUrl } from "./url.js";

const ALIGNS = ["center", "end", "justify"];
export const IMAGE_WIDTHS = [25, 50, 75, 100];
const BLOCK_TAGS = new Set(["P", "DIV", "SECTION", "ARTICLE", "MAIN", "HEADER", "FOOTER", "NAV", "ASIDE", "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "TABLE", "HR", "FIGURE", "IMG", "CENTER", "DL", "DT", "DD", "ADDRESS", "DETAILS", "SUMMARY"]);

/* ---- reading ---- */
const alignOf = (element) => {
  const value = element.dataset?.align ?? element.getAttribute("align") ?? element.style?.textAlign;
  return ALIGNS.includes(value) ? value : value === "right" ? "end" : undefined;
};
const withAlign = (item, align) => (align ? { ...item, align } : item);

/** Collapse the whitespace that only exists because HTML source is indented. */
const collapse = (text) => text.replace(/[\t\n\r ]+/g, " ");

function trim(content) {
  let out = normalize(content);
  if (out[0]) out[0] = run(out[0].text.replace(/^ +/, ""), out[0].marks);
  let last = out.at(-1);
  if (last) out[out.length - 1] = run(last.text.replace(/ +$/, ""), last.marks);
  out = normalize(out);
  // a closing <br> only holds the last line open
  last = out.at(-1);
  if (last?.text.endsWith("\n")) out[out.length - 1] = run(last.text.slice(0, -1), last.marks);
  // non-breaking spaces are how runs of spaces are written; in the document they are ordinary spaces
  return normalize(out.map((r) => run(r.text.replace(/\u00a0/g, " "), r.marks)));
}

/** Read the children of `node` into blocks; loose text is collected into blocks built by `wrap`. */
function readBlocks(node, out, wrap = (content) => para(content), marks = {}, keepEmpty = false) {
  let pending = [];
  const flush = () => {
    const content = trim(pending);
    if (content.length) out.push(wrap(content));
    else if (keepEmpty && pending.some((r) => r.text.includes("\n"))) out.push(wrap([]));
    pending = [];
  };
  const inline = (parent, inherited) => {
    for (const child of parent.childNodes) {
      if (child.nodeType === 3) {
        const text = collapse(child.textContent);
        if (text) pending.push(run(text, inherited));
      } else if (child.nodeType === 1) visit(child, inherited);
    }
  };
  const visit = (element, inherited) => {
    const name = element.tagName.toUpperCase();
    if (DROP.has(name)) return;
    if (name === "BR") { pending.push(run("\n", inherited)); return; }
    const marked = { ...inherited, ...marksOf(element) };
    if (name === "A" && element.hasAttribute("data-attachment")) {
      const href = safeUrl(element.getAttribute("href"));
      if (href) {
        flush();
        const size = Number(element.dataset.size);
        out.push(block("file", { href, name: element.textContent.trim() || href, size: Number.isFinite(size) && size > 0 ? size : null, mime: /^[\w.+-]+\/[\w.+-]+$/.test(element.dataset.mime ?? "") ? element.dataset.mime : "" }));
        return;
      }
    }
    if (!BLOCK_TAGS.has(name) && !element.querySelector("img, p, div, ul, ol, table, pre, blockquote, h1, h2, h3, h4, h5, h6, hr, a[data-attachment]")) {
      inline(element, marked);
      return;
    }
    if (name === "IMG") {
      const src = safeImageSrc(element.getAttribute("src"));
      if (src) { flush(); out.push(block("image", { src, alt: element.getAttribute("alt") ?? "", caption: null })); }
      return;
    }
    if (!BLOCK_TAGS.has(name)) { inline(element, marked); return; }
    flush();
    if (name === "HR") out.push(block("hr"));
    else if (name === "PRE") readPre(element, out);
    else if (name === "UL" || name === "OL") readList(element, out, 0);
    else if (name === "TABLE") readTable(element, out);
    else if (name === "FIGURE") readFigure(element, out);
    else if (HEADINGS.includes(name.toLowerCase())) readBlocks(element, out, (content) => withAlign(block(name.toLowerCase(), { content }), alignOf(element)), marked, true);
    else if (name === "BLOCKQUOTE") {
      const parts = [];
      readBlocks(element, parts, (content) => block("quote", { content }), marked);
      for (const part of parts) {
        const last = out.at(-1);
        const quoted = part.type === "p" ? { ...part, type: "quote" } : part;
        // consecutive paragraphs of one quotation stay one block
        if (quoted.type === "quote" && last?.type === "quote" && last.from === element) last.content = normalize([...last.content, run("\n"), ...quoted.content]);
        else out.push(quoted.type === "quote" ? { ...quoted, from: element } : quoted);
      }
    } else readBlocks(element, out, (content) => withAlign(para(content), alignOf(element)), marked, name === "P");
  };
  inline(node, marks);
  flush();
}

function readPre(element, out) {
  const code = element.querySelector("code") ?? element;
  const copy = code.cloneNode(true);
  for (const br of copy.querySelectorAll("br")) br.replaceWith("\n");
  for (const bad of copy.querySelectorAll([...DROP].join(","))) bad.remove();
  const language = element.dataset.language ?? code.dataset.language ?? /language-([\w+#-]+)/.exec(code.className)?.[1];
  const text = copy.textContent.replace(/\n$/, "");
  out.push(block("code", { content: text ? [run(text)] : [], ...(/^[\w+#-]{1,24}$/.test(language ?? "") ? { language } : {}) }));
}

function readList(list, out, level) {
  const kind = list.hasAttribute("data-task") ? "task" : list.tagName === "OL" ? "ordered" : "bullet";
  for (const child of list.children) {
    const name = child.tagName;
    if (name === "UL" || name === "OL") { readList(child, out, Math.min(5, level + 1)); continue; }
    if (name !== "LI") continue;
    const box = child.querySelector(":scope > input[type=checkbox], :scope > p > input[type=checkbox]");
    const checked = child.dataset.checked === "true" || Boolean(box?.hasAttribute("checked"));
    const copy = child.cloneNode(true);
    const nested = [...copy.children].filter((c) => c.tagName === "UL" || c.tagName === "OL");
    for (const n of nested) n.remove();
    const parts = [];
    readBlocks(copy, parts);
    const content = normalize(parts.filter(isText).flatMap((p, i) => [...(i ? [run("\n")] : []), ...p.content]));
    out.push(block("li", { kind: box || child.hasAttribute("data-checked") ? "task" : kind, level, checked, content }));
    out.push(...parts.filter((p) => !isText(p)));
    for (const n of [...child.children].filter((c) => c.tagName === "UL" || c.tagName === "OL")) readList(n, out, Math.min(5, level + 1));
  }
}

function readTable(table, out) {
  const read = (element) => {
    const parts = [];
    readBlocks(element, parts);
    return normalize(parts.flatMap((p, i) => [...(i ? [run("\n")] : []), ...(p.content ?? [])]));
  };
  const rows = [...table.rows].map((tr) => [...tr.cells].map((td) => ({ head: td.tagName === "TH", content: read(td) }))).filter((r) => r.length);
  if (!rows.length) return;
  const width = Math.max(...rows.map((r) => r.length));
  for (const row of rows) while (row.length < width) row.push({ head: false, content: [] });
  const caption = table.caption ? read(table.caption) : null;
  out.push(block("table", { rows, caption: caption?.length ? caption : null }));
}

function readFigure(figure, out) {
  const image = figure.querySelector("img");
  const src = image && safeImageSrc(image.getAttribute("src"));
  if (!src) {
    readBlocks(figure, out);
    return;
  }
  const figcaption = figure.querySelector("figcaption");
  const parts = [];
  if (figcaption) readBlocks(figcaption, parts);
  const caption = normalize(parts.flatMap((p) => p.content ?? []));
  const width = Number(figure.dataset.width);
  out.push(withAlign(block("image", { src, alt: image.getAttribute("alt") ?? "", caption: caption.length ? caption : null, ...(IMAGE_WIDTHS.includes(width) ? { width } : {}) }), alignOf(figure)));
}

/** @returns {any[]} a document with at least one field */
export function parseHtml(html) {
  const source = new DOMParser().parseFromString(String(html ?? ""), "text/html");
  const out = [];
  readBlocks(source.body, out);
  return out.map(({ from: _from, ...item }) => ({ ...item, id: item.id ?? newId() }));
}

export const fromHtml = (html) => ensureTrailing(parseHtml(html));

/* ---- writing ---- */
const element = (tag, attributes = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attributes)) if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? "" : String(v));
  node.append(...children);
  return node;
};

/** Runs as HTML that keeps every space and the last empty line when shown without `white-space: pre-wrap`. */
function inlines(content) {
  const length = content.length;
  const safe = content.map((r, i) => {
    let text = r.text.replace(/ (?= )/g, "\u00a0").replace(/\n /g, "\n\u00a0");
    if (i === 0) text = text.replace(/^ /, "\u00a0");
    if (i === length - 1) text = text.replace(/ $/, "\u00a0");
    return run(text, r.marks);
  });
  const out = renderInlines(safe);
  if (content.at(-1)?.text.endsWith("\n")) out.append(document.createElement("br"));
  return out;
}

function writeBlock(item) {
  const align = { "data-align": item.align };
  if (item.type === "p" || HEADINGS.includes(item.type)) return element(item.type, align, item.content.length ? inlines(item.content) : element("br"));
  if (item.type === "quote") return element("blockquote", align, inlines(item.content));
  if (item.type === "code") return element("pre", { "data-language": item.language }, element("code", {}, renderInlines(item.content, { breaks: false })));
  if (item.type === "hr") return element("hr");
  if (item.type === "image") {
    const image = element("img", { src: item.src, alt: item.alt });
    const caption = item.caption && lengthOf(item.caption) ? element("figcaption", {}, inlines(item.caption)) : null;
    return element("figure", { "data-width": item.width, ...align }, image, ...(caption ? [caption] : []));
  }
  if (item.type === "file") return element("p", {}, element("a", { href: item.href, "data-attachment": true, "data-size": item.size, "data-mime": item.mime || undefined, download: item.name, rel: "noopener noreferrer" }, item.name));
  if (item.type === "table") {
    const rows = item.rows.map((row) => element("tr", {}, ...row.map((cell) => element(cell.head ? "th" : "td", {}, inlines(cell.content)))));
    const caption = item.caption && lengthOf(item.caption) ? element("caption", {}, inlines(item.caption)) : null;
    return element("table", {}, ...(caption ? [caption] : []), element("tbody", {}, ...rows));
  }
  return null; // uploads in progress are not part of the value
}

/** Consecutive list items as nested <ul>/<ol>. Returns [nodes, nextIndex]. */
export function writeList(doc, start) {
  const roots = [];
  const stack = []; // { list, level, kind, li }
  let i = start;
  for (; i < doc.length && doc[i].type === "li"; i += 1) {
    const item = doc[i];
    while (stack.length && (stack.at(-1).level > item.level || (stack.at(-1).level === item.level && stack.at(-1).kind !== item.kind))) stack.pop();
    if (!stack.length || stack.at(-1).level < item.level) {
      const list = element(item.kind === "ordered" ? "ol" : "ul", { "data-task": item.kind === "task" });
      if (stack.length) stack.at(-1).li.append(list);
      else roots.push(list);
      stack.push({ list, level: item.level, kind: item.kind, li: null });
    }
    const li = element("li", { "data-checked": item.kind === "task" ? String(Boolean(item.checked)) : undefined }, inlines(item.content));
    stack.at(-1).list.append(li);
    stack.at(-1).li = li;
  }
  return [roots, i];
}

const cache = new WeakMap();

/** @param {any[]} doc @returns {string} "" for an empty document */
export function toHtml(doc) {
  if (isEmptyDoc(doc)) return "";
  // the empty paragraph kept after a trailing image or table is for typing, not part of the text
  const last = doc.at(-1);
  const end = doc.length > 1 && last.type === "p" && !last.content.length && !isText(doc.at(-2)) ? doc.length - 1 : doc.length;
  const list = doc.slice(0, end);
  let out = "";
  for (let i = 0; i < list.length;) {
    if (list[i].type === "li") {
      const [nodes, next] = writeList(list, i);
      out += nodes.map((n) => n.outerHTML).join("");
      i = next;
      continue;
    }
    let html = cache.get(list[i]);
    if (html === undefined) {
      html = writeBlock(list[i])?.outerHTML ?? "";
      cache.set(list[i], html);
    }
    out += html;
    i += 1;
  }
  return out;
}
