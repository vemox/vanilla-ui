/** Pure text operations of the code editor. Offsets are positions in the whole text. */

/** @typedef {{ from: number, to: number, insert: string, start: number, end: number }} Edit  replace from..to, then select start..end */

export const lineStart = (text, pos) => text.lastIndexOf("\n", pos - 1) + 1;
export function lineEnd(text, pos) {
  const at = text.indexOf("\n", pos);
  return at < 0 ? text.length : at;
}

/** The full lines touched by a selection. A selection ending at the start of a line does not include that line. */
function block(text, start, end) {
  const from = start === 0 ? 0 : lineStart(text, start);
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const to = lineEnd(text, last);
  return { from, to, lines: text.slice(from, to).split("\n") };
}

/** Indent the selected lines, or insert up to the next tab stop at the caret. */
export function indent(text, start, end, { unit, tabSize }) {
  if (!text.slice(start, end).includes("\n")) {
    const column = start - lineStart(text, start);
    const insert = unit === "\t" ? unit : " ".repeat(tabSize - (column % tabSize));
    return { from: start, to: end, insert, start: start + insert.length, end: start + insert.length };
  }
  const { from, to, lines } = block(text, start, end);
  const insert = lines.map((line) => (line ? unit + line : line)).join("\n");
  const first = lines[0] ? unit.length : 0;
  return { from, to, insert, start: start === from ? from : start + first, end: end + insert.length - (to - from) };
}

export function outdent(text, start, end, { tabSize }) {
  const { from, to, lines } = block(text, start, end);
  const pattern = new RegExp(`^(\\t| {1,${tabSize}})`);
  const removed = lines.map((line) => pattern.exec(line)?.[0].length ?? 0);
  const insert = lines.map((line, i) => line.slice(removed[i])).join("\n");
  const total = to - from - insert.length;
  const nextStart = Math.max(from, start - removed[0]);
  return { from, to, insert, start: nextStart, end: Math.max(nextStart, end - total) };
}

/** Comment or uncomment the selected lines, using the line form where the language has one. */
export function toggleComment(text, start, end, { lineComment, blockComment }) {
  const { from, to, lines } = block(text, start, end);
  const filled = lines.filter((line) => line.trim());
  if (!filled.length || (!lineComment && !blockComment)) return null;
  const margin = Math.min(...filled.map((line) => line.length - line.trimStart().length));
  let next;
  if (lineComment) {
    const commented = filled.every((line) => line.trimStart().startsWith(lineComment));
    next = lines.map((line) => {
      if (!line.trim()) return line;
      if (!commented) return `${line.slice(0, margin)}${lineComment} ${line.slice(margin)}`;
      const at = line.indexOf(lineComment);
      const skip = line[at + lineComment.length] === " " ? 1 : 0;
      return line.slice(0, at) + line.slice(at + lineComment.length + skip);
    });
  } else {
    const [open, close] = blockComment;
    const body = lines.join("\n");
    const trimmed = body.trim();
    const lead = body.slice(0, body.length - body.trimStart().length);
    const tail = body.slice(body.trimEnd().length);
    next = (trimmed.startsWith(open) && trimmed.endsWith(close)
      ? lead + trimmed.slice(open.length, -close.length).replace(/^ | $/g, "") + tail
      : `${lead}${open} ${trimmed} ${close}${tail}`).split("\n");
  }
  const insert = next.join("\n");
  if (start === end) {
    const at = Math.max(from, start + insert.length - (to - from));
    return { from, to, insert, start: at, end: at };
  }
  return { from, to, insert, start: from, end: from + insert.length };
}

/** Move the selected lines up (-1) or down (1). Returns null at the edge. */
export function moveLines(text, start, end, direction) {
  const { from, to } = block(text, start, end);
  const body = text.slice(from, to);
  if (direction < 0) {
    if (from === 0) return null;
    const above = lineStart(text, from - 1);
    const shift = from - above;
    return { from: above, to, insert: `${body}\n${text.slice(above, from - 1)}`, start: start - shift, end: end - shift };
  }
  if (to === text.length) return null;
  const below = lineEnd(text, to + 1);
  const other = text.slice(to + 1, below);
  return { from, to: below, insert: `${other}\n${body}`, start: start + other.length + 1, end: end + other.length + 1 };
}

export function duplicateLines(text, start, end, direction) {
  const { from, to } = block(text, start, end);
  const body = text.slice(from, to);
  const shift = direction > 0 ? body.length + 1 : 0;
  return { from: to, to, insert: `\n${body}`, start: start + shift, end: end + shift };
}

const OPENERS = { "(": ")", "[": "]", "{": "}" };
const QUOTES = new Set(['"', "'", "`"]);

/** Enter: keep the indentation, add a level after an opener, and put a closing bracket on its own line. */
export function newline(text, start, end, { unit, colonIndents = false }) {
  const head = text.slice(lineStart(text, start), start);
  const margin = /^[ \t]*/.exec(head)[0];
  const before = head.trimEnd().slice(-1);
  const after = text[end];
  const deeper = before in OPENERS || (colonIndents && before === ":");
  let insert = `\n${margin}${deeper ? unit : ""}`;
  const at = start + insert.length;
  if (before in OPENERS && after === OPENERS[before]) insert += `\n${margin}`;
  return { from: start, to: end, insert, start: at, end: at };
}

/** Typing a bracket or quote: wrap a selection, add the partner, step over one that is already there. */
export function typePair(text, start, end, char, { unit, tabSize }) {
  const next = text[end] ?? "";
  const previous = text[start - 1] ?? "";
  const closers = Object.values(OPENERS);
  if (start === end && next === char && (closers.includes(char) || QUOTES.has(char))) return { from: start, to: start, insert: "", start: start + 1, end: start + 1 };
  const close = OPENERS[char] ?? (QUOTES.has(char) ? char : null);
  if (close) {
    if (start !== end) return { from: start, to: end, insert: char + text.slice(start, end) + close, start: start + 1, end: end + 1 };
    const roomAfter = !next || /[\s)\]},;:.]/.test(next);
    // an apostrophe after a letter is a word, not a string
    if (!roomAfter || (QUOTES.has(char) && (/[\w\\]/.test(previous) || previous === char))) return null;
    return { from: start, to: end, insert: char + close, start: start + 1, end: start + 1 };
  }
  if (closers.includes(char) && start === end) {
    const from = lineStart(text, start);
    const head = text.slice(from, start);
    if (head && !head.trim()) {
      const shorter = head.startsWith("\t") || unit === "\t" ? head.slice(1) : head.slice(0, Math.max(0, head.length - tabSize));
      const at = from + shorter.length + 1;
      return { from, to: start, insert: shorter + char, start: at, end: at };
    }
  }
  return null;
}

/** Backspace between an empty pair removes both. */
export function deletePair(text, start, end) {
  if (start !== end || start === 0) return null;
  const previous = text[start - 1];
  const close = OPENERS[previous] ?? (QUOTES.has(previous) ? previous : null);
  if (!close || text[start] !== close) return null;
  return { from: start - 1, to: start + 1, insert: "", start: start - 1, end: start - 1 };
}

/**
 * Every match of a search.
 * @param {string} text @param {string} query
 * @param {{ caseSensitive?: boolean, wholeWord?: boolean, regex?: boolean, limit?: number }} [options]
 * @returns {{ matches: { from: number, to: number, groups: string[] }[], error: boolean, capped: boolean }}
 */
export function findMatches(text, query, { caseSensitive = false, wholeWord = false, regex = false, limit = 5000 } = {}) {
  const matches = [];
  if (!query) return { matches, error: false, capped: false };
  let pattern;
  try {
    const source = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pattern = new RegExp(wholeWord ? `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])` : source, `gum${caseSensitive ? "" : "i"}`);
  } catch {
    return { matches, error: true, capped: false };
  }
  let match;
  while ((match = pattern.exec(text))) {
    if (!match[0]) { pattern.lastIndex += text.codePointAt(pattern.lastIndex) > 0xffff ? 2 : 1; continue; }
    if (matches.length === limit) return { matches, error: false, capped: true };
    matches.push({ from: match.index, to: match.index + match[0].length, groups: [...match] });
  }
  return { matches, error: false, capped: false };
}

/** Expand $1, $&, $$ in a regular-expression replacement. */
export const expandReplacement = (template, groups) => template.replace(/\$(\$|&|\d{1,2})/g, (all, key) => {
  if (key === "$") return "$";
  if (key === "&") return groups[0];
  return Number(key) < groups.length ? (groups[Number(key)] ?? "") : all;
});

const QUIET = new Set(["string", "comment", "regexp"]);
const PAIRS = { "(": [")", 1], "[": ["]", 1], "{": ["}", 1], ")": ["(", -1], "]": ["[", -1], "}": ["{", -1] };

/** Is the character at [line, column] inside a string or comment? */
function quiet(tokens, column) {
  let type = null;
  for (const [at, name] of tokens ?? []) {
    if (at > column) break;
    type = name;
  }
  return QUIET.has(type);
}

/**
 * The partner of the bracket at [line, column], skipping brackets in strings and comments.
 * @returns {[number, number]|null}
 */
export function matchBracket(lines, tokens, line, column, limit = 2000) {
  const char = lines[line]?.[column];
  const pair = PAIRS[char];
  if (!pair || quiet(tokens[line], column)) return null;
  const [partner, direction] = pair;
  let depth = 0;
  for (let l = line, steps = 0; l >= 0 && l < lines.length && steps < limit; l += direction, steps += 1) {
    const text = lines[l];
    let c = l === line ? column : direction > 0 ? 0 : text.length - 1;
    for (; c >= 0 && c < text.length; c += direction) {
      if ((text[c] !== char && text[c] !== partner) || quiet(tokens[l], c)) continue;
      depth += text[c] === char ? 1 : -1;
      if (depth === 0) return [l, c];
    }
  }
  return null;
}

/**
 * Foldable regions as a map of first line -> last line (0-based, inclusive). The first line stays visible.
 * @param {string[]} lines @param {[number, string|null][][]} tokens @param {"brackets"|"indent"|"markdown"} mode
 */
export function foldRanges(lines, tokens, mode) {
  const ranges = new Map();
  const add = (from, to) => { if (to > from && !(ranges.get(from) >= to)) ranges.set(from, to); };
  if (mode === "markdown") {
    const open = [];
    let fenced = false;
    const close = (level, at) => { while (open.length && open.at(-1)[1] >= level) add(open.pop()[0], at); };
    lines.forEach((line, i) => {
      if (/^\s{0,3}(```|~~~)/.test(line)) fenced = !fenced;
      const heading = !fenced && /^(#{1,6})\s/.exec(line);
      if (!heading) return;
      close(heading[1].length, i - 1);
      open.push([i, heading[1].length]);
    });
    close(1, lines.length - 1);
  } else if (mode === "indent") {
    const open = [];
    let last = 0;
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      const depth = line.length - line.trimStart().length;
      while (open.length && open.at(-1)[1] >= depth) add(open.pop()[0], last);
      open.push([i, depth]);
      last = i;
    });
    while (open.length) add(open.pop()[0], last);
  } else {
    const open = [];
    lines.forEach((line, i) => {
      const spans = tokens[i] ?? [];
      let span = 0;
      for (let c = 0; c < line.length; c += 1) {
        const char = line[c];
        const pair = PAIRS[char];
        while (span + 1 < spans.length && spans[span + 1][0] <= c) span += 1;
        if (!pair || QUIET.has(spans[span]?.[1])) continue;
        if (pair[1] > 0) open.push([char, i]);
        else if (open.at(-1)?.[0] === pair[0]) {
          const [, from] = open.pop();
          add(from, i - 1);
        }
      }
    });
  }
  return ranges;
}
