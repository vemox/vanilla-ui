/**
 * The editor's document: a flat list of blocks, each holding inline runs. Every operation is pure and returns a new list that
 * shares the untouched blocks, which makes undo a matter of keeping references and lets the view reuse unchanged DOM.
 *
 * Positions are `{ key, offset }`. A key names one editable field: a block id, `id:row:column` for a table cell or `id:cap` for
 * a caption. Operations that move the caret return `{ doc, pos }`, or `{ doc, node }` when a whole block ends up selected.
 */

export const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"];
export const TEXT_TYPES = new Set(["p", ...HEADINGS, "quote", "code", "li"]);
export const isText = (block) => TEXT_TYPES.has(block?.type);
export const MAX_LEVEL = 5;

let sequence = 0;
export const newId = () => `b${(sequence += 1)}`;
export const block = (type, extra = {}) => ({ id: newId(), type, ...(TEXT_TYPES.has(type) ? { content: [] } : {}), ...extra });
export const para = (content = []) => block("p", { content });

/* ---- inline runs ---- */
export const run = (text, marks = {}) => ({ text, marks });
export const textOf = (content) => content.map((r) => r.text).join("");
export const lengthOf = (content) => content.reduce((n, r) => n + r.text.length, 0);

const sameMarks = (a, b) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

export function normalize(content) {
  const out = [];
  for (const item of content) {
    if (!item.text) continue;
    const last = out.at(-1);
    if (last && sameMarks(last.marks, item.marks)) out[out.length - 1] = run(last.text + item.text, last.marks);
    else out.push(item);
  }
  return out;
}

export function slice(content, from, to = Infinity) {
  const out = [];
  let at = 0;
  for (const item of content) {
    const end = at + item.text.length;
    if (end > from && at < to) out.push(run(item.text.slice(Math.max(0, from - at), Math.min(item.text.length, to - at)), item.marks));
    at = end;
  }
  return out;
}

export const concat = (...lists) => normalize(lists.flat());
export const replaceRange = (content, from, to, insert = []) => concat(slice(content, 0, from), insert, slice(content, to));

/** The marks typing at `offset` should continue with. A link is not extended past its end. */
export function marksAt(content, offset) {
  let at = 0;
  for (const item of content) {
    const end = at + item.text.length;
    if (offset > at && offset <= end) {
      const marks = { ...item.marks };
      if (offset === end) delete marks.link;
      return marks;
    }
    at = end;
  }
  const marks = { ...(content[0]?.marks ?? {}) };
  delete marks.link;
  return marks;
}

/** Set (or with a falsy value, remove) a mark over a range. */
export function setMark(content, from, to, name, value) {
  const middle = slice(content, from, to).map((item) => {
    const marks = { ...item.marks };
    if (value) {
      marks[name] = value;
      if (name === "sup") delete marks.sub;
      if (name === "sub") delete marks.sup;
    } else delete marks[name];
    return run(item.text, marks);
  });
  return replaceRange(content, from, to, middle);
}

/* ---- fields and positions ---- */
export function fieldKeys(item) {
  if (isText(item)) return [item.id];
  if (item.type === "image") return item.caption ? [`${item.id}:cap`] : [];
  if (item.type === "table") {
    return [...(item.caption ? [`${item.id}:cap`] : []), ...item.rows.flatMap((row, r) => row.map((_, c) => `${item.id}:${r}:${c}`))];
  }
  return [];
}

export const allKeys = (doc) => doc.flatMap(fieldKeys);

export function getField(doc, key) {
  const [id, a, b] = String(key).split(":");
  const index = doc.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const item = doc[index];
  let content;
  let part = "text";
  if (a === "cap") { content = item.caption; part = "caption"; }
  else if (a !== undefined) { content = item.rows?.[a]?.[b]?.content; part = "cell"; }
  else content = item.content;
  return content ? { index, block: item, content, part, row: Number(a), column: Number(b) } : null;
}

export function setField(doc, key, content) {
  const info = getField(doc, key);
  if (!info) return doc;
  const item = info.block;
  const next = info.part === "text" ? { ...item, content }
    : info.part === "caption" ? { ...item, caption: content }
    : { ...item, rows: item.rows.map((row, r) => (r === info.row ? row.map((cell, c) => (c === info.column ? { ...cell, content } : cell)) : row)) };
  const out = doc.slice();
  out[info.index] = next;
  return out;
}

/** `[start, end]` of a selection in document order. */
export function ordered(doc, selection) {
  const { anchor, focus } = selection;
  if (anchor.key === focus.key) return anchor.offset <= focus.offset ? [anchor, focus] : [focus, anchor];
  const keys = allKeys(doc);
  return keys.indexOf(anchor.key) <= keys.indexOf(focus.key) ? [anchor, focus] : [focus, anchor];
}

export const isCollapsed = (selection) => !selection || (selection.anchor.key === selection.focus.key && selection.anchor.offset === selection.focus.offset);
export const caret = (key, offset) => ({ anchor: { key, offset }, focus: { key, offset } });

/** Every field the selection touches, with the part of it that is selected. */
export function segments(doc, selection) {
  const [start, end] = ordered(doc, selection);
  const keys = allKeys(doc);
  const from = keys.indexOf(start.key);
  const to = keys.indexOf(end.key);
  if (from < 0 || to < 0) return [];
  return keys.slice(from, to + 1).map((key) => {
    const info = getField(doc, key);
    return { key, ...info, from: key === start.key ? start.offset : 0, to: key === end.key ? end.offset : lengthOf(info.content) };
  });
}

/** Indices of the first and last block the selection touches. */
export function blockRange(doc, selection) {
  const [start, end] = ordered(doc, selection);
  return [getField(doc, start.key)?.index ?? 0, getField(doc, end.key)?.index ?? 0];
}

/** A document always has somewhere to type, also after a trailing image or table. */
export function ensureTrailing(doc) {
  if (!doc.length) return [para()];
  return isText(doc.at(-1)) ? doc : [...doc, para()];
}

/* ---- editing ---- */
export function deleteRange(doc, selection) {
  const [start, end] = ordered(doc, selection);
  if (start.key === end.key) {
    const info = getField(doc, start.key);
    return { doc: setField(doc, start.key, replaceRange(info.content, start.offset, end.offset)), pos: start };
  }
  const first = getField(doc, start.key);
  const last = getField(doc, end.key);
  if (first.part === "text" && last.part === "text") {
    let merged = { ...first.block, content: concat(slice(first.content, 0, start.offset), slice(last.content, end.offset)) };
    // clearing several blocks from their very start leaves a plain line, not an empty heading or list
    if (!start.offset && !merged.content.length) merged = { id: merged.id, type: "p", content: [] };
    return { doc: ensureTrailing([...doc.slice(0, first.index), merged, ...doc.slice(last.index + 1)]), pos: start };
  }
  let next = doc;
  for (const part of segments(doc, selection)) next = setField(next, part.key, replaceRange(part.content, part.from, part.to));
  next = next.filter((item, i) => i <= first.index || i >= last.index || (isText(item) && lengthOf(item.content) > 0));
  return { doc: ensureTrailing(next), pos: start };
}

export function insertInlines(doc, pos, content) {
  const info = getField(doc, pos.key);
  const added = info.block.type === "code" && info.part === "text" ? [run(textOf(content))] : content;
  return { doc: setField(doc, pos.key, replaceRange(info.content, pos.offset, pos.offset, added)), pos: { key: pos.key, offset: pos.offset + lengthOf(added) } };
}

const replaceBlocks = (doc, index, count, ...items) => [...doc.slice(0, index), ...items, ...doc.slice(index + count)];
const asParagraph = (item) => ({ id: item.id, type: "p", content: item.content, ...(item.align ? { align: item.align } : {}) });

/** What Enter does. */
export function splitBlock(doc, pos) {
  const info = getField(doc, pos.key);
  const newline = () => insertInlines(doc, pos, [run("\n", marksAt(info.content, pos.offset))]);
  if (info.part === "cell") return newline();
  if (info.part === "caption") {
    const next = para();
    return { doc: replaceBlocks(doc, info.index + 1, 0, next), pos: { key: next.id, offset: 0 } };
  }
  const item = info.block;
  const length = lengthOf(item.content);
  if (item.type === "code" || item.type === "quote") {
    // Enter adds a line; Enter on an empty last line leaves the block
    const text = textOf(item.content);
    if (pos.offset === length && (length === 0 || text.endsWith("\n"))) {
      const next = para();
      if (!length) return { doc: replaceBlocks(doc, info.index, 1, asParagraph(item)), pos };
      return { doc: replaceBlocks(doc, info.index, 1, { ...item, content: slice(item.content, 0, length - 1) }, next), pos: { key: next.id, offset: 0 } };
    }
    return newline();
  }
  if (item.type === "li" && !length) {
    if (item.level > 0) return { doc: replaceBlocks(doc, info.index, 1, { ...item, level: item.level - 1 }), pos };
    return { doc: replaceBlocks(doc, info.index, 1, asParagraph(item)), pos };
  }
  if (HEADINGS.includes(item.type) && pos.offset === 0 && length) return { doc: replaceBlocks(doc, info.index, 0, para()), pos };
  const before = { ...item, content: slice(item.content, 0, pos.offset) };
  const rest = slice(item.content, pos.offset);
  const after = HEADINGS.includes(item.type) && !rest.length ? para() : { ...item, id: newId(), content: rest, ...(item.type === "li" ? { checked: false } : {}) };
  return { doc: replaceBlocks(doc, info.index, 1, before, after), pos: { key: after.id, offset: 0 } };
}

const endOf = (doc, item) => {
  const key = fieldKeys(item).at(-1);
  return key ? { key, offset: lengthOf(getField(doc, key).content) } : null;
};

/** Backspace at the start of a field. Returns null when there is nothing to do. */
export function mergeBackward(doc, pos) {
  const info = getField(doc, pos.key);
  if (info.part !== "text") return null;
  const item = info.block;
  if (item.type === "li" && item.level > 0) return { doc: replaceBlocks(doc, info.index, 1, { ...item, level: item.level - 1 }), pos };
  if (item.type !== "p") return { doc: replaceBlocks(doc, info.index, 1, asParagraph(item)), pos };
  const previous = doc[info.index - 1];
  if (!previous) return null;
  if (isText(previous)) {
    const merged = { ...previous, content: concat(previous.content, item.content) };
    return { doc: replaceBlocks(doc, info.index - 1, 2, merged), pos: { key: previous.id, offset: lengthOf(previous.content) } };
  }
  const empty = !lengthOf(item.content) && info.index < doc.length - 1;
  if (empty) {
    const next = replaceBlocks(doc, info.index, 1);
    const at = endOf(next, previous);
    return at ? { doc: next, pos: at } : { doc: next, node: previous.id };
  }
  if (previous.type === "table") {
    const at = endOf(doc, previous);
    return at ? { doc, pos: at } : null;
  }
  return { doc: replaceBlocks(doc, info.index - 1, 1), pos };
}

/** Delete at the end of a field. */
export function mergeForward(doc, pos) {
  const info = getField(doc, pos.key);
  if (info.part !== "text") return null;
  const item = info.block;
  const next = doc[info.index + 1];
  if (!next) return null;
  if (isText(next)) {
    if (!lengthOf(item.content) && item.type === "p") return { doc: replaceBlocks(doc, info.index, 1), pos: { key: next.id, offset: 0 } };
    return { doc: replaceBlocks(doc, info.index, 2, { ...item, content: concat(item.content, next.content) }), pos };
  }
  if (next.type === "table") return null;
  return { doc: ensureTrailing(replaceBlocks(doc, info.index + 1, 1)), pos };
}

export function removeBlock(doc, id) {
  const index = doc.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const out = ensureTrailing(replaceBlocks(doc, index, 1));
  const after = out.slice(index).find((item) => fieldKeys(item).length);
  if (after) return { doc: out, pos: { key: fieldKeys(after)[0], offset: 0 } };
  return { doc: out, pos: endOf(out, out.findLast((item) => fieldKeys(item).length)) };
}

export const updateBlock = (doc, id, patch) => doc.map((item) => (item.id === id ? { ...item, ...patch } : item));

/* ---- block formatting ---- */
function mapRange(doc, selection, change) {
  const [from, to] = blockRange(doc, selection);
  return doc.map((item, i) => (i >= from && i <= to ? change(item, i) : item));
}

export function setBlockType(doc, selection, type, extra = {}) {
  return mapRange(doc, selection, (item) => {
    if (!isText(item)) return item;
    const content = type === "code" ? (item.content.length ? [run(textOf(item.content))] : []) : item.content;
    return { id: item.id, type, content, ...(item.align && type !== "code" && type !== "li" ? { align: item.align } : {}), ...extra };
  });
}

export function toggleList(doc, selection, kind) {
  const [from, to] = blockRange(doc, selection);
  const texts = doc.slice(from, to + 1).filter(isText);
  const on = texts.length && texts.every((item) => item.type === "li" && item.kind === kind);
  return mapRange(doc, selection, (item) => {
    if (!isText(item)) return item;
    if (on) return asParagraph(item);
    return { id: item.id, type: "li", kind, level: item.level ?? 0, checked: false, content: item.content };
  });
}

export function indent(doc, selection, delta) {
  const [from, to] = blockRange(doc, selection);
  const out = doc.slice();
  for (let i = from; i <= to; i += 1) {
    const item = out[i];
    if (item.type !== "li") continue;
    // a list item can sit at most one level below the item before it
    const ceiling = out[i - 1]?.type === "li" ? Math.min(MAX_LEVEL, out[i - 1].level + 1) : 0;
    const level = Math.max(0, Math.min(ceiling, item.level + delta));
    if (level !== item.level) out[i] = { ...item, level };
  }
  return out;
}

export const setAlign = (doc, selection, align) => mapRange(doc, selection, (item) => {
  if (item.type === "code" || item.type === "li" || (!isText(item) && item.type !== "image")) return item;
  const rest = { ...item };
  delete rest.align;
  return align && align !== "start" ? { ...rest, align } : rest;
});

/** Insert blocks at the caret, splitting the block it is in. */
export function insertBlocks(doc, pos, blocks) {
  if (!blocks.length) return { doc, pos };
  const info = getField(doc, pos.key);
  if (info.part !== "text") {
    // cells and captions hold text only
    const content = blocks.flatMap((item, i) => [...(i ? [run("\n")] : []), ...(item.content ?? [])]);
    return insertInlines(doc, pos, normalize(content));
  }
  const current = info.block;
  if (current.type === "code") return insertInlines(doc, pos, [run(blocks.map((b) => textOf(b.content ?? [])).join("\n"))]);
  if (blocks.length === 1 && blocks[0].type === "p") return insertInlines(doc, pos, blocks[0].content);

  const before = slice(current.content, 0, pos.offset);
  const after = slice(current.content, pos.offset);
  const middle = blocks.slice();
  let head = before.length ? { ...current, content: before } : null;
  if (head && middle[0].type === "p") head = { ...head, content: concat(head.content, middle.shift().content) };
  let tail = after.length ? { ...current, id: newId(), content: after } : null;
  let caretAt = null;
  const last = middle.at(-1) ?? head;
  if (isText(last)) caretAt = { key: last.id, offset: lengthOf(last.content) };
  if (tail && last && isText(last) && last.type === "p" && middle.length) {
    middle[middle.length - 1] = { ...last, content: concat(last.content, tail.content) };
    tail = null;
  }
  const list = [head, ...middle, tail].filter(Boolean);
  let out = ensureTrailing(replaceBlocks(doc, info.index, 1, ...list));
  if (!caretAt) {
    const end = info.index + list.length - (tail ? 1 : 0);
    let next = out[end];
    if (!next || !isText(next)) {
      next = para();
      out = replaceBlocks(out, end, 0, next);
    }
    caretAt = { key: next.id, offset: 0 };
  }
  return { doc: out, pos: caretAt };
}

/* ---- tables ---- */
const cell = (head = false) => ({ head, content: [] });
export const makeTable = (rows = 3, columns = 3) => block("table", {
  caption: null,
  rows: Array.from({ length: Math.max(1, rows) }, (_, r) => Array.from({ length: Math.max(1, columns) }, () => cell(r === 0))),
});

export function editTable(doc, id, action, row = 0, column = 0) {
  const item = doc.find((b) => b.id === id);
  if (!item || item.type !== "table") return { doc, pos: null };
  let rows = item.rows;
  let caption = item.caption;
  let at = [row, column];
  if (action === "rowBefore" || action === "rowAfter") {
    const index = action === "rowBefore" ? row : row + 1;
    const header = index === 0 && rows[0].every((c) => c.head);
    rows = [...rows.slice(0, index), rows[0].map(() => cell(header)), ...rows.slice(index)];
    if (header) rows = rows.map((r, i) => (i === 1 ? r.map((c) => ({ ...c, head: false })) : r));
    at = [index, column];
  } else if (action === "columnBefore" || action === "columnAfter") {
    const index = action === "columnBefore" ? column : column + 1;
    rows = rows.map((r) => [...r.slice(0, index), cell(r.every((c) => c.head)), ...r.slice(index)]);
    at = [row, index];
  } else if (action === "deleteRow") {
    if (rows.length === 1) return removeBlock(doc, id);
    rows = rows.filter((_, i) => i !== row);
    at = [Math.min(row, rows.length - 1), column];
  } else if (action === "deleteColumn") {
    if (rows[0].length === 1) return removeBlock(doc, id);
    rows = rows.map((r) => r.filter((_, i) => i !== column));
    at = [row, Math.min(column, rows[0].length - 1)];
  } else if (action === "header") {
    const on = !rows[0].every((c) => c.head);
    rows = rows.map((r, i) => (i === 0 ? r.map((c) => ({ ...c, head: on })) : r));
  } else if (action === "caption") {
    caption = caption ? null : [run("Caption")];
  }
  return { doc: updateBlock(doc, id, { rows, caption }), pos: { key: `${id}:${at[0]}:${at[1]}`, offset: 0 } };
}

/* ---- measures ---- */
export function plainText(doc) {
  return doc.map((item) => {
    if (isText(item)) return textOf(item.content);
    if (item.type === "table") return [item.caption ? textOf(item.caption) : null, ...item.rows.map((r) => r.map((c) => textOf(c.content)).join("\t"))].filter((x) => x !== null).join("\n");
    if (item.type === "image") return item.caption ? textOf(item.caption) : "";
    if (item.type === "file") return item.name;
    return "";
  }).filter(Boolean).join("\n");
}

export function stats(doc) {
  const text = plainText(doc);
  const words = typeof Intl.Segmenter === "function"
    ? [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)].filter((s) => s.isWordLike).length
    : text.split(/\s+/).filter(Boolean).length;
  return { words, characters: [...text.replace(/[\n\t]/g, "")].length };
}

export const isEmptyDoc = (doc) => doc.length === 1 && doc[0].type === "p" && !doc[0].content.length;
