/**
 * Markdown in and out (the GitHub-flavoured basics). Raw HTML in the source stays text. What Markdown cannot express
 * (underline, colours, sizes, alignment) is written as plain text.
 */
import { block, ensureTrailing, isText, lengthOf, normalize, para, run, textOf } from "./model.js";
import { safeImageSrc, safeUrl } from "./url.js";

/* ---- writing ---- */
const escapeText = (text) => text.replace(/([\\`*_[\]<>])/g, "\\$1").replace(/~~/g, "\\~\\~");
const escapeUrl = (url) => url.replace(/[()\s]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`);

function writeInlines(content, { cell = false } = {}) {
  let out = content.map(({ text, marks }) => {
    if (marks.code) {
      const fence = "`".repeat(Math.max(0, ...(text.match(/`+/g) ?? []).map((m) => m.length)) + 1);
      const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
      const code = `${fence}${pad}${text}${pad}${fence}`;
      return marks.link ? `[${code}](${escapeUrl(marks.link)})` : code;
    }
    // emphasis markers must hug the words, so surrounding spaces move outside them
    const [, lead, core, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    let body = escapeText(core);
    if (core) {
      if (marks.b) body = `**${body}**`;
      if (marks.i) body = `*${body}*`;
      if (marks.s) body = `~~${body}~~`;
      if (marks.link) body = `[${body}](${escapeUrl(marks.link)})`;
    }
    return lead + body + trail;
  }).join("");
  if (cell) return out.replace(/\|/g, "\\|").replace(/\n/g, " ");
  return out.replace(/\n/g, "\\\n");
}

/** A paragraph must not start like a heading, list, quote or rule. */
const guard = (line) => line.replace(/^(\s*)(#{1,6}(?=\s)|>|[-+](?=\s)|-{3,}$)/, "$1\\$2").replace(/^(\s*\d+)([.)])(?=\s)/, "$1\\$2");

/** @param {any[]} doc */
export function toMarkdown(doc) {
  const parts = [];
  const counters = [];
  let previous = null;
  for (const item of doc) {
    let text = null;
    if (item.type === "p") text = item.content.length ? guard(writeInlines(item.content)) : null;
    else if (/^h\d$/.test(item.type)) text = `${"#".repeat(Number(item.type[1]))} ${writeInlines(item.content).replace(/\\\n/g, " ")}`;
    else if (item.type === "quote") text = writeInlines(item.content).split("\n").map((l) => `> ${l}`).join("\n");
    else if (item.type === "code") {
      const body = textOf(item.content);
      const fence = "`".repeat(Math.max(3, ...(body.match(/`{3,}/g) ?? []).map((m) => m.length + 1)));
      text = `${fence}${item.language ?? ""}\n${body}\n${fence}`;
    } else if (item.type === "li") {
      counters.length = item.level + 1;
      counters[item.level] = (counters[item.level] ?? 0) + 1;
      const marker = item.kind === "ordered" ? `${counters[item.level]}.` : item.kind === "task" ? `- [${item.checked ? "x" : " "}]` : "-";
      text = `${"   ".repeat(item.level)}${marker} ${writeInlines(item.content).replace(/\\\n/g, " ")}`;
    } else if (item.type === "hr") text = "---";
    else if (item.type === "image") text = `![${escapeText(item.alt)}](${escapeUrl(item.src)})${item.caption ? `\n*${writeInlines(item.caption)}*` : ""}`;
    else if (item.type === "file") text = `[${escapeText(item.name)}](${escapeUrl(item.href)})`;
    else if (item.type === "table") {
      const rows = item.rows.map((r) => `| ${r.map((c) => writeInlines(c.content, { cell: true })).join(" | ")} |`);
      const header = item.rows[0].every((c) => c.head) ? rows.shift() : `|${" |".repeat(item.rows[0].length)}`;
      text = [header, `|${" --- |".repeat(item.rows[0].length)}`, ...rows].join("\n");
      if (item.caption) text = `${writeInlines(item.caption)}\n\n${text}`;
    }
    if (item.type !== "li") counters.length = 0;
    if (text === null) continue;
    if (parts.length) parts.push(item.type === "li" && previous === "li" ? "\n" : "\n\n");
    parts.push(text);
    previous = item.type;
  }
  return parts.join("");
}

/* ---- reading ---- */
const INLINE = [
  { re: /^\\\n/, make: () => [run("\n")] },
  { re: /^\\([\\`*_[\]<>#+\-.!|~(){}])/, make: (m, marks) => [run(m[1], marks)] },
  { re: /^(`+)\s?([\s\S]*?[^`])\s?\1(?!`)/, make: (m, marks) => [run(m[2], { ...marks, code: true })] },
  { re: /^\*\*(?=\S)([\s\S]*?\S)\*\*/, make: (m, marks) => readInlineText(m[1], { ...marks, b: true }) },
  { re: /^__(?=\S)([\s\S]*?\S)__(?!\w)/, make: (m, marks) => readInlineText(m[1], { ...marks, b: true }) },
  { re: /^\*(?=[^\s*])([\s\S]*?[^\s\\])\*(?!\*)/, make: (m, marks) => readInlineText(m[1], { ...marks, i: true }) },
  { re: /^_(?=[^\s_])([\s\S]*?[^\s\\])_(?!\w)/, make: (m, marks) => readInlineText(m[1], { ...marks, i: true }) },
  { re: /^~~(?=\S)([\s\S]*?\S)~~/, make: (m, marks) => readInlineText(m[1], { ...marks, s: true }) },
  {
    re: /^!?\[((?:\\.|[^\]\\])*)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/,
    make: (m, marks) => {
      const href = safeUrl(m[2]);
      return readInlineText(m[1] || m[2], href ? { ...marks, link: href } : marks);
    },
  },
];

export function readInlineText(source, marks = {}) {
  const out = [];
  let plain = "";
  const flush = () => { if (plain) out.push(run(plain, marks)); plain = ""; };
  for (let i = 0; i < source.length;) {
    const rest = source.slice(i);
    // an underscore inside a word is just an underscore
    const word = rest[0] === "_" && /\w/.test(source[i - 1] ?? "");
    const rule = !word && "\\`*_~[!".includes(rest[0]) ? INLINE.find((r) => r.re.test(rest)) : null;
    if (rule) {
      const match = rule.re.exec(rest);
      flush();
      out.push(...rule.make(match, marks));
      i += match[0].length;
    } else {
      plain += rest[0];
      i += 1;
    }
  }
  flush();
  return normalize(out);
}

const LIST = /^(\s*)([-*+]|\d{1,9}[.)])\s+(?:\[([ xX])\](?:\s+|$))?(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const IMAGE = /^!\[((?:\\.|[^\]\\])*)\]\(\s*([^)\s]+)\s*\)\s*$/;
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const cells = (line) => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const startsBlock = (line, next) => /^\s*(```|~~~|#{1,6}\s|>)/.test(line) || LIST.test(line) || RULE.test(line) || IMAGE.test(line) || (line.includes("|") && DIVIDER.test(next ?? ""));

/** @param {string} markdown */
export function fromMarkdown(markdown) {
  const lines = String(markdown ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  const indents = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    let match;
    if (!line.trim()) continue;
    if (!LIST.test(line)) indents.length = 0;
    if ((match = /^\s*(```+|~~~+)\s*([\w+#-]*)/.exec(line))) {
      const body = [];
      for (i += 1; i < lines.length && !lines[i].trim().startsWith(match[1]); i += 1) body.push(lines[i]);
      const text = body.join("\n");
      out.push(block("code", { content: text ? [run(text)] : [], ...(match[2] ? { language: match[2].slice(0, 24) } : {}) }));
    } else if ((match = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(line))) {
      out.push(block(`h${match[1].length}`, { content: readInlineText(match[2]) }));
    } else if (RULE.test(line)) {
      out.push(block("hr"));
    } else if (/^\s{0,3}>/.test(line)) {
      const body = [];
      for (; i < lines.length && /^\s{0,3}>/.test(lines[i]); i += 1) body.push(lines[i].replace(/^\s{0,3}>\s?/, "").replace(/\\$/, ""));
      i -= 1;
      out.push(block("quote", { content: readInlineText(body.join("\n").trim()) }));
    } else if ((match = IMAGE.exec(line)) && safeImageSrc(match[2])) {
      const caption = /^\*(?!\*)(.+)\*$/.exec(lines[i + 1] ?? "");
      if (caption) i += 1;
      out.push(block("image", { src: safeImageSrc(match[2]), alt: textOf(readInlineText(match[1])), caption: caption ? readInlineText(caption[1]) : null }));
    } else if ((match = LIST.exec(line))) {
      const [, space, marker, box, body] = match;
      while (indents.length && space.length < indents.at(-1)) indents.pop();
      if (!indents.length || space.length > indents.at(-1)) indents.push(space.length);
      const kind = box !== undefined ? "task" : /\d/.test(marker) ? "ordered" : "bullet";
      out.push(block("li", { kind, level: Math.min(5, indents.length - 1), checked: box === "x" || box === "X", content: readInlineText(body) }));
    } else if (line.includes("|") && DIVIDER.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const body = [];
      for (i += 2; i < lines.length && lines[i].includes("|") && lines[i].trim(); i += 1) body.push(cells(lines[i]));
      i -= 1;
      const blankHead = head.every((c) => !c);
      const rows = [...(blankHead ? [] : [head]), ...body].map((r, index) => head.map((_, c) => ({ head: !blankHead && index === 0, content: readInlineText(r[c] ?? "") })));
      if (rows.length) out.push(block("table", { rows, caption: null }));
    } else {
      const body = [line];
      while (i + 1 < lines.length && lines[i + 1].trim() && !startsBlock(lines[i + 1], lines[i + 2])) body.push(lines[(i += 1)]);
      // a trailing backslash or two spaces is a hard break; other line ends are just spaces
      const source = body.map((l, n) => (n === body.length - 1 ? l.trim() : / {2}$|\\$/.test(l) ? `${l.trim().replace(/\\$/, "")}\n` : `${l.trim()} `)).join("");
      const content = readInlineText(source);
      if (lengthOf(content)) out.push(para(content));
    }
  }
  return ensureTrailing(out.filter((item) => !isText(item) || item.content));
}
