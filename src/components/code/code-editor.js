import { msg } from "../../core/i18n.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { Disposer } from "../../core/lifecycle.js";
import { lockScroll, pushLayer } from "../../core/overlay.js";
import { clamp } from "../../core/utilities.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import * as ops from "./commands.js";
import { renderLine } from "./highlight.js";
import { createMinimap } from "./minimap.js";
import { createSearch } from "./search.js";
import { createTokenCache, getLanguage, isLanguageLoaded, languageWords, listLanguages, loadLanguage } from "./registry.js";

const HISTORY_LIMIT = 300;
/** Above this many lines only the lines on screen are drawn (when lines do not wrap). */
const WINDOW_AFTER = 1500;
/** Edits up to this many characters reach the text area as a native edit; larger ones replace its value. */
const INCREMENTAL_LIMIT = 20_000;
/** Characters that may take more than one monospace cell: East Asian wide and full-width forms, emoji (surrogates). */
const WIDE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\uD800-\uDBFF]/;
const MAX_HIGHLIGHT = 2_000_000;
const MAX_FOLD_LINES = 30_000;
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const normalise = (text) => String(text ?? "").replace(/\r\n?/g, "\n");

/** Index of the last entry of an ascending list that is <= value. */
function lastAtOrBefore(list, value) {
  let low = 0;
  let high = list.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (list[middle] <= value) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** "3", "5-8" or numbers (1-based) -> Set of 0-based line indexes. */
function lineSet(list = []) {
  const set = new Set();
  for (const item of list) {
    const [from, to = from] = String(item).split("-").map(Number);
    for (let i = from; i <= to && i - from < 100_000; i += 1) set.add(i - 1);
  }
  return set;
}

/**
 * Code editor with its own highlighting engine (languages load on demand), line numbers, folding, search and
 * replace, bracket matching, indentation, completion, minimap and fullscreen. The value is plain text.
 * - [options] label, ariaLabel, description, value, defaultValue, name, language, languages, languageSelector,
 *   onChange(code), onLanguageChange(id), readOnly, disabled, toolbar, statusBar, lineNumbers, folding, wrap, minimap,
 *   fontSize, tabSize, insertSpaces, autoClose, highlightLines, theme ("auto"|"light"|"dark"), height, filename,
 *   completions(context), suggestOnType
 * @param {import("../../types.js").FieldOptions & { value?: string, defaultValue?: string, language?: string,
 *   languages?: string[], languageSelector?: boolean, onChange?: (code: string) => void, onLanguageChange?: (id: string) => void,
 *   readOnly?: boolean, toolbar?: boolean, statusBar?: boolean, lineNumbers?: boolean, folding?: boolean, wrap?: boolean,
 *   minimap?: boolean, fontSize?: number, tabSize?: number, insertSpaces?: boolean, autoClose?: boolean,
 *   highlightLines?: (number|string)[], theme?: "auto"|"light"|"dark", height?: string, filename?: string,
 *   completions?: (context: { prefix: string, language: string, line: number, column: number, code: string }) => (string|{ label: string, insert?: string })[],
 *   suggestOnType?: boolean }} [options]
 */
export function CodeEditor(options = {}) {
  const props = withDefaults({ language: "text", languageSelector: true, toolbar: true, statusBar: true, lineNumbers: true, folding: true, wrap: false, minimap: false, fontSize: 14, autoClose: true, highlightLines: [], theme: "auto", suggestOnType: false }, options);
  warnUnless(props.label || props.ariaLabel, "CodeEditor without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("code");
  const field = createField({ id, label: props.label, required: props.required, description: props.description ?? msg("Tab indents. Press Escape, then Tab, to leave the editor."), className: props.className });

  /* ---- state ---- */
  let language = getLanguage(props.language);
  let cache = createTokenCache(language.id);
  let lines = normalise(props.value ?? props.defaultValue).split("\n");
  let text = lines.join("\n");
  let entries = [];
  let ranges = new Map();
  const folded = new Set();
  let visible = [];
  let visibleText = "";
  /** Whether the text has characters wider than one cell, which the character count cannot size. */
  let wide = false;
  let docStarts = [];
  let visibleStarts = [];
  let selection = { start: 0, end: 0 };
  let highlighted = lineSet(props.highlightLines);
  let readOnly = Boolean(props.readOnly);
  let wrap = Boolean(props.wrap);
  let fontSize = props.fontSize;
  let composing = false;
  /** True while writeInput edits the text area: its own beforeinput/input events are not typing. */
  let writing = false;
  let tabLeaves = false;
  let ready = Promise.resolve();
  let form = null;
  const history = { undo: [], redo: [], kind: null, time: 0 };
  const rows = new Map();

  const locked = () => readOnly || Boolean(props.disabled);
  const tabSize = () => props.tabSize ?? language.indent;
  const unit = () => ((props.insertSpaces ?? language.insertSpaces) ? " ".repeat(tabSize()) : "\t");
  const lineHeight = () => Math.round(fontSize * 1.6);

  /* ---- DOM ---- */
  const input = h("textarea", { id, class: "vui-ce__input", spellcheck: "false", autocomplete: "off", autocapitalize: "off", autocorrect: "off", "aria-label": props.label ? null : (props.ariaLabel ?? msg("Code")), disabled: Boolean(props.disabled), readOnly, required: props.required ? true : null });
  const layer = h("div", { class: "vui-ce__lines", "aria-hidden": "true" });
  const listbox = h("ul", { id: `${id}-suggestions`, class: "vui-ce__suggest", role: "listbox", "aria-label": msg("Suggestions"), hidden: true });
  keepNativeMenuOff(disposer, listbox);
  const content = h("div", { class: "vui-ce__content" }, layer, input, listbox);
  const scroller = h("div", { class: "vui-ce__scroll", style: props.height ? { height: props.height } : {} }, content);
  const minimap = createMinimap(scroller, disposer);
  const body = h("div", { class: "vui-ce__body" }, scroller, minimap.element);
  const position = h("span", { class: "vui-ce__position" });
  const languageName = h("span", {});
  const notice = h("span", { class: "vui-ce__notice" });
  const statusBar = h("div", { class: "vui-ce__status", hidden: !props.statusBar }, position, notice, languageName);
  const live = h("div", { class: "ui:sr-only", role: "status" });
  const hidden = h("input", { type: "hidden", name: props.name });
  const announce = (message) => { live.textContent = ""; live.textContent = message; };

  const bar = h("div", { class: "vui-ce__bar", hidden: !props.toolbar });
  const shell = h("div", { class: "vui-code-editor", "data-theme": props.theme === "auto" ? null : props.theme, "data-disabled": props.disabled ? "" : null });
  field.bind(input);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl, hidden);

  const search = createSearch({
    id, disposer,
    text: () => text,
    selection: () => selection,
    canReplace: () => !locked(),
    show(match) {
      selection = { start: match.from, end: match.to };
      reveal(match.from);
      paint();
      scrollToOffset(match.from);
    },
    replace(edits) {
      // applied from the end so earlier offsets stay true; one step in the history
      let next = text;
      for (const edit of [...edits].reverse()) next = next.slice(0, edit.from) + edit.insert + next.slice(edit.to);
      const last = edits[0];
      const at = last.from + last.insert.length;
      apply({ from: 0, to: text.length, insert: next, start: at, end: at }, "replace");
    },
    changed: () => render(),
    closed: () => input.focus(),
    announce,
  });
  shell.append(bar, search.element, body, statusBar, live);

  /* ---- toolbar ---- */
  const tools = h("div", { class: "vui-ce__tools", role: "toolbar", "aria-label": msg("Editor tools") });
  const buttons = {};
  function tool(name, label, icon, run, pressed) {
    const button = h("button", { type: "button", class: "vui-ce__tool", "aria-label": label, title: label, "aria-pressed": pressed === undefined ? null : String(pressed), tabindex: tools.childElementCount ? "-1" : "0" }, AppIcon({ name: icon }));
    listen(disposer, button, "click", run);
    buttons[name] = button;
    tools.append(button);
    return button;
  }
  tool("search", msg("Find and replace"), "search", () => search.open(true));
  if (props.folding) {
    tool("fold", msg("Fold all"), "fold", () => foldAll());
    tool("unfold", msg("Unfold all"), "unfold", () => unfoldAll());
  }
  tool("wrap", msg("Wrap lines"), "wrap", () => setWrap(!wrap), wrap);
  tool("smaller", msg("Smaller text"), "text-smaller", () => setFontSize(fontSize - 1));
  tool("larger", msg("Larger text"), "text-larger", () => setFontSize(fontSize + 1));
  tool("minimap", msg("Minimap"), "map", () => setMinimap(!minimap.enabled), Boolean(props.minimap));
  tool("copy", msg("Copy all"), "copy", async () => {
    try { await navigator.clipboard.writeText(text); announce(msg("Copied")); showNotice(msg("Copied")); }
    catch { announce(msg("Copy failed. Select the text and copy it.")); showNotice(msg("Copy failed. Select the text and copy it.")); }
  });
  tool("download", msg("Download"), "download", () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    h("a", { href: url, download: props.filename ?? `code.${language.extensions[0] ?? "txt"}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  tool("fullscreen", msg("Fullscreen"), "fullscreen", () => setFullscreen(!leaveFullscreen), false);
  rovingTabindex(tools, { selector: ".vui-ce__tool" }, disposer);

  let picker = null;
  if (props.languageSelector) {
    const choices = props.languages ? props.languages.map((name) => getLanguage(name)) : listLanguages();
    if (!choices.some((choice) => choice.id === language.id)) choices.unshift(language);
    picker = h("select", { class: "vui-ce__language", "aria-label": msg("Language") }, choices.map((choice) => h("option", { value: choice.id }, choice.label)));
    listen(disposer, picker, "change", () => { setLanguage(picker.value); props.onLanguageChange?.(language.id); });
    bar.append(picker);
  }
  bar.append(tools);

  let noticeTimer = null;
  function showNotice(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3000);
  }
  disposer.add(() => clearTimeout(noticeTimer));

  /* ---- positions ---- */
  const docLineOf = (offset) => lastAtOrBefore(docStarts, offset);
  function toDoc(offset) {
    const row = lastAtOrBefore(visibleStarts, offset);
    return docStarts[visible[row]] + (offset - visibleStarts[row]);
  }
  function toVisible(offset) {
    const line = docLineOf(offset);
    let row = lastAtOrBefore(visible, line);
    if (visible[row] !== line) return visibleStarts[row] + lines[visible[row]].length;
    return visibleStarts[row] + (offset - docStarts[line]);
  }
  function starts(list, length) {
    const result = new Array(list.length);
    let at = 0;
    for (let i = 0; i < list.length; i += 1) {
      result[i] = at;
      at += length(list[i]) + 1;
    }
    return result;
  }

  /** Recompute tokens, fold ranges and the visible text after the document or the folding changed. */
  function analyse() {
    const highlight = isLanguageLoaded(language.id) && language.id !== "text" && text.length <= MAX_HIGHLIGHT;
    entries = highlight ? cache.update(lines) : [];
    notice.dataset.large = String(text.length > MAX_HIGHLIGHT);
    ranges = props.folding && lines.length <= MAX_FOLD_LINES ? ops.foldRanges(lines, entries.map((entry) => entry.tokens), language.fold) : new Map();
    for (const line of [...folded]) if (!ranges.has(line)) folded.delete(line);
    visible = [];
    let skip = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (i <= skip) continue;
      visible.push(i);
      if (folded.has(i)) skip = ranges.get(i);
    }
    docStarts = starts(lines, (line) => line.length);
    visibleStarts = starts(visible, (i) => lines[i].length);
    visibleText = folded.size ? visible.map((i) => lines[i]).join("\n") : text;
    wide = WIDE.test(visibleText);
  }

  /** Unfold whatever hides the line of `offset`. */
  function reveal(offset) {
    const line = docLineOf(offset);
    let changed = false;
    for (const from of [...folded]) if (from < line && line <= ranges.get(from)) { folded.delete(from); changed = true; }
    if (changed) { analyse(); paint(); }
  }

  /* ---- rendering ---- */
  function decorations() {
    const map = new Map();
    const add = (from, to, className) => {
      const first = docLineOf(from);
      for (let line = first; line < lines.length && docStarts[line] < to; line += 1) {
        const a = Math.max(0, from - docStarts[line]);
        const b = Math.min(lines[line].length, to - docStarts[line]);
        if (b <= a) continue;
        if (!map.has(line)) map.set(line, []);
        map.get(line).push([a, b, className]);
      }
    };
    search.matches().forEach((match, i) => add(match.from, match.to, i === search.index() ? "vui-ce__match vui-ce__match--current" : "vui-ce__match"));
    if (selection.start === selection.end && document.activeElement === input) {
      const line = docLineOf(selection.start);
      const column = selection.start - docStarts[line];
      const tokens = entries.map((entry) => entry.tokens);
      for (const at of [column - 1, column]) {
        const partner = ops.matchBracket(lines, tokens, line, at);
        if (!partner) continue;
        add(docStarts[line] + at, docStarts[line] + at + 1, "vui-ce__bracket");
        add(docStarts[partner[0]] + partner[1], docStarts[partner[0]] + partner[1] + 1, "vui-ce__bracket");
        break;
      }
    }
    return map;
  }
  /** Other places where the selected word occurs, found per drawn line. */
  function occurrences(line) {
    const word = text.slice(selection.start, selection.end);
    if (search.isOpen() || !/^[\p{L}\p{N}_$]{2,}$/u.test(word)) return [];
    const found = [];
    for (let at = lines[line].indexOf(word); at >= 0; at = lines[line].indexOf(word, at + word.length)) {
      if (docStarts[line] + at !== selection.start) found.push([at, at + word.length, "vui-ce__occurrence"]);
    }
    return found;
  }

  function buildRow(line) {
    const number = h("span", { class: "vui-ce__number" });
    const fold = h("button", { type: "button", class: "vui-ce__fold", tabindex: "-1", "data-fold": "" }, AppIcon({ name: "chevron-down" }));
    const gutter = h("span", { class: "vui-ce__gutter" }, number, fold);
    const code = h("span", { class: "vui-ce__code" });
    const row = h("div", { class: "vui-ce__line" }, gutter, code);
    Object.assign(row, { number, fold, code, key: "" });
    rows.set(line, row);
    return row;
  }

  function windowOf() {
    if (wrap || visible.length <= WINDOW_AFTER) return [0, visible.length];
    const height = lineHeight();
    const first = Math.max(0, Math.floor(scroller.scrollTop / height) - 40);
    return [first, Math.min(visible.length, first + Math.ceil((scroller.clientHeight || 600) / height) + 80)];
  }

  function render() {
    const extra = decorations();
    const [first, last] = windowOf();
    const current = docLineOf(selection.end);
    const next = [];
    for (let r = first; r < last; r += 1) {
      const line = visible[r];
      const row = rows.get(line) ?? buildRow(line);
      const entry = entries[line];
      const marks = [...(extra.get(line) ?? []), ...occurrences(line)];
      const isFolded = folded.has(line);
      const foldable = ranges.has(line);
      const key = `${marks.join(";")}|${isFolded}|${foldable}|${lines[line]}`;
      if (row.key !== key || row.tokens !== entry?.tokens) {
        row.key = key;
        row.tokens = entry?.tokens;
        row.code.replaceChildren(...renderLine(lines[line], entry?.tokens, marks));
        if (isFolded) row.code.append(h("span", { class: "vui-ce__folded", title: msg("{count} lines folded", { count: ranges.get(line) - line }) }, "⋯"));
        row.number.textContent = String(line + 1);
        row.fold.hidden = !foldable;
        row.fold.dataset.fold = String(line);
        row.fold.toggleAttribute("data-closed", isFolded);
        row.fold.title = isFolded ? msg("Unfold line {line}", { line: line + 1 }) : msg("Fold line {line}", { line: line + 1 });
        row.fold.setAttribute("aria-label", row.fold.title);
      }
      row.toggleAttribute("data-current", line === current && !props.disabled);
      row.querySelector(".vui-ce__fold").disabled = Boolean(props.disabled);
      row.toggleAttribute("data-highlight", highlighted.has(line));
      next.push(row);
    }
    // keep the nodes that stay, so the browser only lays out what changed
    let node = layer.firstChild;
    for (const row of next) {
      if (node === row) node = node.nextSibling;
      else layer.insertBefore(row, node);
    }
    while (node) { const after = node.nextSibling; node.remove(); node = after; }
    if (rows.size > next.length + 400) for (const [line, row] of rows) if (!row.isConnected) rows.delete(line);
    layer.style.setProperty("--vui-ce-above", `${first * lineHeight()}px`);
    layer.style.setProperty("--vui-ce-below", `${(visible.length - last) * lineHeight()}px`);
    minimap.draw(visible, lines, entries);
    updateStatus();
  }

  /** Size the text area to its content so the outer box does the scrolling. */
  function measure() {
    content.style.setProperty("--vui-ce-digits", String(Math.max(2, String(lines.length).length)));
    if (wrap) { content.style.minWidth = ""; return; }
    let longest = 0;
    const tab = tabSize();
    for (const i of visible) {
      const line = lines[i];
      let length = line.length;
      if (line.includes("\t")) length += (line.split("\t").length - 1) * (tab - 1);
      if (length > longest) longest = length;
    }
    // in steps of 8 characters: typing at the end of the longest line must not resize (and so re-lay out) the
    // whole text area on every key
    content.style.minWidth = `calc(var(--vui-ce-gutter) + ${Math.ceil(longest / 8) * 8}ch + 3rem)`;
    // characters wider than one cell (CJK, emoji) need more room than the count says; measuring forces a layout,
    // so only when there are such characters
    // (without them the text area is always wide enough, so it never scrolls inside itself)
    if (wide) {
      const overflow = input.scrollWidth - input.clientWidth;
      if (overflow > 0) content.style.minWidth = `${content.offsetWidth + overflow}px`;
      input.scrollLeft = 0;
    }
  }

  /**
   * Change the text area to `next`, touching only the part that differs. Replacing `value` makes the browser lay out
   * and shape every line again (tens of milliseconds at 5000 lines, far more on slow machines); a native edit of the
   * changed range lays out only that line. Falls back to `value` when a native edit is not possible or did not land.
   */
  function writeInput(next) {
    const old = input.value;
    if (old === next) return;
    if (document.activeElement === input && !composing && !input.readOnly && !input.disabled && typeof document.execCommand === "function") {
      const limit = Math.min(old.length, next.length);
      let head = 0;
      while (head < limit && old.charCodeAt(head) === next.charCodeAt(head)) head += 1;
      let tail = 0;
      while (tail < limit - head && old.charCodeAt(old.length - 1 - tail) === next.charCodeAt(next.length - 1 - tail)) tail += 1;
      // never split a surrogate pair
      if (head > 0 && /[\uD800-\uDBFF]/.test(old[head - 1])) head -= 1;
      if (tail > 0 && /[\uDC00-\uDFFF]/.test(old[old.length - tail])) tail -= 1;
      const insert = next.slice(head, next.length - tail);
      if (insert.length + (old.length - tail - head) <= INCREMENTAL_LIMIT) {
        writing = true;
        try {
          input.setSelectionRange(head, old.length - tail);
          document.execCommand(insert ? "insertText" : "delete", false, insert);
        } catch {
          // not supported here: the value assignment below does it
        } finally {
          writing = false;
        }
        if (input.value === next) return;
      }
    }
    input.value = next;
  }

  /** Put the state into the text area and redraw. */
  function paint() {
    if (input.value !== visibleText) writeInput(visibleText);
    const start = toVisible(selection.start);
    const end = toVisible(selection.end);
    if (input.selectionStart !== start || input.selectionEnd !== end) input.setSelectionRange(start, end);
    render();
    measure();
  }

  function updateStatus() {
    const line = docLineOf(selection.end);
    const chosen = selection.end - selection.start;
    position.textContent = chosen
      ? msg("Ln {line}, Col {column} ({count} selected)", { line: line + 1, column: selection.end - docStarts[line] + 1, count: chosen })
      : msg("Ln {line}, Col {column}", { line: line + 1, column: selection.end - docStarts[line] + 1 });
    languageName.textContent = language.support === "partial" ? msg("{language} (partial highlighting)", { language: language.label }) : language.label;
    languageName.title = language.note ?? "";
    if (notice.dataset.large === "true") notice.textContent = msg("Highlighting is off for very large files");
  }

  /* ---- editing ---- */
  function setText(next) {
    text = next;
    lines = text.split("\n");
  }

  /** @returns {boolean} whether the document changed */
  function apply(edit, kind = "command") {
    if (!edit || locked()) return false;
    const next = text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
    if (next === text) {
      selection = { start: edit.start, end: edit.end };
      paint();
      scrollToOffset(selection.end);
      return false;
    }
    const now = Date.now();
    const merge = kind === "type" && history.kind === "type" && now - history.time < 1000 && edit.insert.length === 1 && edit.from === edit.to && !/\s/.test(edit.insert);
    if (!merge) history.undo.push({ text, ...selection });
    if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
    history.redo.length = 0;
    history.kind = kind;
    history.time = now;

    // keep folds on the lines they belong to; a fold whose first line is edited opens
    const firstLine = docLineOf(edit.from);
    const lastLine = docLineOf(edit.to);
    const delta = edit.insert.split("\n").length - 1 - (lastLine - firstLine);
    const kept = [...folded].filter((line) => line < firstLine || line > lastLine).map((line) => (line > lastLine ? line + delta : line));
    folded.clear();
    for (const line of kept) folded.add(line);

    setText(next);
    selection = { start: clamp(edit.start, 0, text.length), end: clamp(edit.end, 0, text.length) };
    analyse();
    search.refresh();
    paint();
    scrollToOffset(selection.end);
    hidden.value = text;
    form?.commit(text);
    return true;
  }

  function travel(from, to) {
    if (locked() || !from.length) return false;
    const state = from.pop();
    to.push({ text, ...selection });
    history.kind = null;
    setText(state.text);
    selection = { start: state.start, end: state.end };
    folded.clear();
    analyse();
    search.refresh();
    paint();
    scrollToOffset(selection.end);
    hidden.value = text;
    form?.commit(text);
    return true;
  }
  const undo = () => travel(history.undo, history.redo);
  const redo = () => travel(history.redo, history.undo);

  /** The text area was changed by the browser (typing, paste, drop, spelling): find what changed. */
  function absorb() {
    const value = input.value;
    if (value === visibleText) return;
    const caret = input.selectionEnd;
    const limit = Math.min(value.length, visibleText.length);
    let tail = 0;
    const maxTail = Math.min(limit, value.length - caret);
    while (tail < maxTail && value[value.length - 1 - tail] === visibleText[visibleText.length - 1 - tail]) tail += 1;
    let head = 0;
    while (head < limit - tail && value[head] === visibleText[head]) head += 1;
    const removedTo = visibleText.length - tail;
    const from = toDoc(head);
    const to = toDoc(removedTo);
    // removing just a line break next to a fold must not delete what the fold hides
    if (to - from !== removedTo - head && removedTo - head === 1) {
      folded.delete(docLineOf(from));
      refold();
      return;
    }
    const insert = value.slice(head, value.length - tail);
    const start = from + (input.selectionStart - head);
    apply({ from, to, insert, start, end: from + (input.selectionEnd - head) }, "type");
    if (props.suggestOnType && insert.length === 1 && /[\p{L}_]/u.test(insert)) suggest(2);
    else if (!listbox.hidden) suggest(1);
  }

  function readSelection() {
    if (document.activeElement !== input || composing || input.value !== visibleText) return;
    const start = toDoc(input.selectionStart);
    const end = toDoc(input.selectionEnd);
    if (start === selection.start && end === selection.end) return;
    selection = { start, end };
    // Follow the caret ourselves (Ctrl+End, PageDown, arrows): not every browser scrolls a caret inside
    // an overflow-hidden textarea into view through the outer scroller, and only drawn lines exist.
    scrollToOffset(selection.end);
    render();
  }

  function scrollToOffset(offset) {
    const line = docLineOf(offset);
    const row = lastAtOrBefore(visible, line);
    const height = lineHeight();
    const top = wrap ? (rows.get(line)?.offsetTop ?? row * height) : row * height;
    if (top < scroller.scrollTop) scroller.scrollTop = Math.max(0, top - height);
    else if (top + height * 2 > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = top - scroller.clientHeight + height * 3;
    if (wrap) return;
    const column = offset - docStarts[line];
    const width = fontSize * 0.6;
    const x = column * width;
    const room = scroller.clientWidth - 90;
    if (x < scroller.scrollLeft) scroller.scrollLeft = Math.max(0, x - 40);
    else if (x > scroller.scrollLeft + room) scroller.scrollLeft = x - room + 40;
    if (column === 0) scroller.scrollLeft = 0;
  }

  /* ---- folding ---- */
  function refold() {
    analyse();
    reveal(selection.start);
    paint();
  }
  /** Fold the region starting at a 1-based line, or the innermost one around it. */
  function fold(number) {
    let line = number - 1;
    if (!ranges.has(line)) {
      let best = -1;
      for (const [from, to] of ranges) if (from <= line && line <= to && from > best) best = from;
      if (best < 0) return false;
      line = best;
    }
    folded.add(line);
    const end = ranges.get(line);
    const inside = docLineOf(selection.start);
    if (inside > line && inside <= end) selection = { start: docStarts[line] + lines[line].length, end: docStarts[line] + lines[line].length };
    refold();
    announce(msg("{count} lines folded", { count: end - line }));
    return true;
  }
  function unfold(number) {
    if (!folded.delete(number - 1)) return false;
    refold();
    return true;
  }
  function foldAll() {
    for (const line of ranges.keys()) folded.add(line);
    const line = docLineOf(selection.start);
    for (const [from, to] of ranges) if (from < line && line <= to) { selection = { start: docStarts[from] + lines[from].length, end: docStarts[from] + lines[from].length }; break; }
    analyse();
    selection = { start: toDoc(toVisible(selection.start)), end: toDoc(toVisible(selection.start)) };
    paint();
    announce(msg("All regions folded"));
  }
  function unfoldAll() {
    folded.clear();
    refold();
    announce(msg("All regions unfolded"));
  }

  /* ---- completion ---- */
  let suggestions = [];
  let active = 0;
  function closeSuggest() {
    listbox.hidden = true;
    suggestions = [];
    input.removeAttribute("aria-activedescendant");
    input.removeAttribute("aria-controls");
    input.removeAttribute("aria-autocomplete");
  }
  function suggest(minimum = 0) {
    if (locked() || selection.start !== selection.end) return closeSuggest();
    const before = text.slice(ops.lineStart(text, selection.start), selection.start);
    const prefix = /[\p{L}_$][\p{L}\p{N}_$]*$/u.exec(before)?.[0] ?? "";
    if (prefix.length < minimum) return closeSuggest();
    const line = docLineOf(selection.start);
    const extra = props.completions?.({ prefix, language: language.id, line: line + 1, column: before.length + 1, code: text }) ?? [];
    const seen = new Set([prefix]);
    const lower = prefix.toLowerCase();
    suggestions = [];
    const found = text.length < 500_000 ? text.match(/[\p{L}_$][\p{L}\p{N}_$]{2,}/gu) ?? [] : [];
    for (const item of [...extra, ...languageWords(language.id), ...found]) {
      const entry = typeof item === "string" ? { label: item, insert: item } : { insert: item.label, ...item };
      if (seen.has(entry.label) || !entry.label.toLowerCase().startsWith(lower)) continue;
      seen.add(entry.label);
      suggestions.push({ ...entry, prefix });
      if (suggestions.length === 8) break;
    }
    if (!suggestions.length) return closeSuggest();
    active = 0;
    listbox.replaceChildren(...suggestions.map((item, i) => h("li", { id: `${id}-suggestion-${i}`, role: "option", class: "vui-ce__option", "data-index": String(i) }, item.label)));
    listbox.hidden = false;
    input.setAttribute("aria-controls", listbox.id);
    input.setAttribute("aria-autocomplete", "list");
    const row = rows.get(line);
    const origin = content.getBoundingClientRect();
    const at = row && caretRect(row.code, before.length);
    if (at) {
      listbox.style.left = `${Math.max(0, Math.min(at.left - origin.left, content.clientWidth - listbox.offsetWidth - 8))}px`;
      listbox.style.top = `${at.bottom - origin.top + 2}px`;
    }
    pick(0);
    announce(msg("{count} suggestions", { count: suggestions.length }));
  }
  function caretRect(code, column) {
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let left = column;
    let node;
    const range = document.createRange();
    while ((node = walker.nextNode())) {
      if (left <= node.data.length) {
        range.setStart(node, left);
        range.collapse(true);
        return range.getBoundingClientRect?.();
      }
      left -= node.data.length;
    }
    return code.getBoundingClientRect();
  }
  function pick(index) {
    active = (index + suggestions.length) % suggestions.length;
    [...listbox.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === active)));
    input.setAttribute("aria-activedescendant", `${id}-suggestion-${active}`);
  }
  function accept(index = active) {
    const item = suggestions[index];
    if (!item) return;
    const from = selection.start - item.prefix.length;
    const at = from + item.insert.length;
    closeSuggest();
    apply({ from, to: selection.start, insert: item.insert, start: at, end: at });
  }
  listen(disposer, listbox, "pointerdown", (event) => {
    event.preventDefault();
    const option = /** @type {HTMLElement} */ (event.target).closest("[data-index]");
    if (option) accept(Number(option.dataset.index));
  });

  /* ---- view options ---- */
  function applyView() {
    shell.style.setProperty("--vui-ce-size", `${fontSize}px`);
    shell.style.setProperty("--vui-ce-lh", `${lineHeight()}px`);
    shell.style.setProperty("--vui-ce-tab", String(tabSize()));
    shell.toggleAttribute("data-wrap", wrap);
    shell.toggleAttribute("data-numbers", props.lineNumbers);
    shell.toggleAttribute("data-readonly", readOnly);
    input.wrap = wrap ? "soft" : "off";
    buttons.wrap.setAttribute("aria-pressed", String(wrap));
  }
  function setWrap(on) {
    wrap = Boolean(on);
    scroller.scrollLeft = 0;
    applyView();
    paint();
  }
  function setFontSize(size) {
    fontSize = clamp(Math.round(size), 10, 28);
    applyView();
    paint();
    announce(msg("Text size {size}", { size: fontSize }));
  }
  function setMinimap(on) {
    minimap.enabled = Boolean(on);
    buttons.minimap.setAttribute("aria-pressed", String(minimap.enabled));
    paint();
  }
  let leaveFullscreen = null;
  function setFullscreen(on) {
    if (on === Boolean(leaveFullscreen)) return;
    if (on) {
      const unlock = lockScroll();
      const pop = pushLayer({ onEscape(event) { event.preventDefault(); setFullscreen(false); } });
      leaveFullscreen = () => { unlock(); pop(); };
    } else {
      leaveFullscreen();
      leaveFullscreen = null;
    }
    shell.toggleAttribute("data-fullscreen", on);
    buttons.fullscreen.setAttribute("aria-pressed", String(on));
    paint();
  }
  disposer.add(() => leaveFullscreen?.());

  function setLanguage(name) {
    language = getLanguage(name);
    cache = createTokenCache(language.id);
    rows.clear();
    layer.replaceChildren();
    if (picker) {
      if (![...picker.options].some((option) => option.value === language.id)) picker.append(h("option", { value: language.id }, language.label));
      picker.value = language.id;
    }
    folded.clear();
    analyse();
    applyView();
    paint();
    const wanted = language.id;
    ready = loadLanguage(wanted).then(() => {
      if (wanted !== language.id || element.destroyed) return;
      cache.clear();
      analyse();
      paint();
    }, (error) => {
      console.error("[vanilla-ui] could not load the language", wanted, error);
      showNotice(msg("Highlighting could not be loaded"));
    });
    return ready;
  }

  /* ---- events ---- */
  listen(disposer, input, "input", () => { if (!composing && !writing) absorb(); });
  listen(disposer, input, "compositionstart", () => { composing = true; closeSuggest(); });
  listen(disposer, input, "compositionend", () => { composing = false; absorb(); });
  listen(disposer, input, "beforeinput", (event) => {
    if (writing || composing || event.isComposing) return;
    const type = event.inputType;
    if (type === "historyUndo" || type === "historyRedo") {
      event.preventDefault();
      if (type === "historyUndo") undo();
      else redo();
      return;
    }
    if (locked()) return;
    readSelection();
    const settings = { unit: unit(), tabSize: tabSize(), colonIndents: language.id === "python" || language.id === "yaml" };
    let edit = null;
    if (type === "insertLineBreak" || type === "insertParagraph") edit = ops.newline(text, selection.start, selection.end, settings);
    else if (props.autoClose && type === "insertText" && event.data?.length === 1) edit = ops.typePair(text, selection.start, selection.end, event.data, settings);
    else if (props.autoClose && type === "deleteContentBackward") edit = ops.deletePair(text, selection.start, selection.end);
    if (!edit) return;
    event.preventDefault();
    closeSuggest();
    apply(edit, "type");
  });

  listen(disposer, input, "keydown", (event) => {
    if (event.isComposing || composing) return;
    readSelection();
    const mod = isMac() ? event.metaKey : event.ctrlKey;
    const key = event.key.toLowerCase();
    const done = () => { event.preventDefault(); event.stopPropagation(); };
    if (!listbox.hidden) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { done(); pick(active + (event.key === "ArrowDown" ? 1 : -1)); return; }
      if (event.key === "Enter" || event.key === "Tab") { done(); accept(); return; }
      if (event.key === "Escape") { done(); closeSuggest(); return; }
      if (["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)) closeSuggest();
    }
    if (event.key === "Escape") {
      if (search.isOpen()) { done(); search.close(); }
      else if (!leaveFullscreen) { tabLeaves = true; announce(msg("Press Tab to leave the editor")); }
      return;
    }
    if (event.key === "Tab" && !mod && !event.altKey) {
      if (tabLeaves || locked()) return;
      done();
      const run = event.shiftKey ? ops.outdent : ops.indent;
      apply(run(text, selection.start, selection.end, { unit: unit(), tabSize: tabSize() }));
      return;
    }
    if (event.key !== "Shift") tabLeaves = false;
    if (mod && key === "z") { done(); if (event.shiftKey) redo(); else undo(); }
    else if (mod && key === "y") { done(); redo(); }
    else if (mod && key === "f" && !event.altKey) { done(); search.open(false); }
    else if (mod && key === "h") { done(); search.open(true); }
    else if ((mod && key === "g") || event.key === "F3") { done(); search.step(event.shiftKey ? -1 : 1); }
    else if (event.ctrlKey && event.code === "Space") { done(); suggest(); }
    else if (mod && event.code === "Slash") { done(); apply(ops.toggleComment(text, selection.start, selection.end, language)); }
    else if (mod && event.shiftKey && event.code === "BracketLeft") { done(); fold(docLineOf(selection.start) + 1); }
    else if (mod && event.shiftKey && event.code === "BracketRight") { done(); unfold(docLineOf(selection.start) + 1); }
    else if (mod && event.shiftKey && event.code === "Backslash") {
      done();
      const line = docLineOf(selection.end);
      const column = selection.end - docStarts[line];
      const tokens = entries.map((entry) => entry.tokens);
      const partner = ops.matchBracket(lines, tokens, line, column) ?? ops.matchBracket(lines, tokens, line, column - 1);
      if (partner) goTo(docStarts[partner[0]] + partner[1]);
    } else if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      done();
      const direction = event.key === "ArrowUp" ? -1 : 1;
      apply(event.shiftKey ? ops.duplicateLines(text, selection.start, selection.end, direction) : ops.moveLines(text, selection.start, selection.end, direction));
    } else if (event.key === "Home" && !mod && !event.shiftKey && !wrap) {
      // first press goes to the first character that is not a space, the second to the margin
      done();
      const from = ops.lineStart(text, selection.end);
      const first = from + /^[ \t]*/.exec(lines[docLineOf(selection.end)])[0].length;
      goTo(selection.end === first ? from : first);
    }
  });

  function goTo(offset) {
    selection = { start: offset, end: offset };
    reveal(offset);
    paint();
    scrollToOffset(offset);
  }

  for (const type of ["copy", "cut"]) {
    listen(disposer, input, type, (event) => {
      readSelection();
      const chosen = text.slice(selection.start, selection.end);
      // a selection across a fold must take the hidden lines with it
      if (!chosen || chosen.length === input.selectionEnd - input.selectionStart) return;
      event.preventDefault();
      event.clipboardData.setData("text/plain", chosen);
      if (type === "cut") apply({ from: selection.start, to: selection.end, insert: "", start: selection.start, end: selection.start });
    });
  }
  listen(disposer, input, "focus", () => { shell.setAttribute("data-focused", ""); render(); });
  listen(disposer, input, "blur", () => { shell.removeAttribute("data-focused"); tabLeaves = false; closeSuggest(); render(); });
  listen(disposer, input, "pointerdown", closeSuggest);
  listen(disposer, document, "selectionchange", readSelection);
  listen(disposer, input, "selectionchange", readSelection);
  listen(disposer, input, "keyup", readSelection);
  listen(disposer, input, "pointerup", readSelection);

  // gutter: fold buttons, and pressing a number selects the line (Shift extends)
  listen(disposer, layer, "pointerdown", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const button = target.closest(".vui-ce__fold");
    const gutter = target.closest(".vui-ce__gutter");
    if (!gutter || event.button !== 0) return;
    event.preventDefault();
    if (button) {
      const line = Number(/** @type {HTMLElement} */ (button).dataset.fold);
      if (folded.has(line)) unfold(line + 1);
      else fold(line + 1);
      return;
    }
    const row = gutter.parentElement;
    const line = [...rows].find(([, node]) => node === row)?.[0];
    if (line === undefined) return;
    const from = docStarts[line];
    const next = visible[visible.indexOf(line) + 1];
    const to = next === undefined ? text.length : docStarts[next];
    selection = event.shiftKey ? { start: Math.min(selection.start, from), end: Math.max(selection.end, to) } : { start: from, end: to };
    input.focus({ preventScroll: true });
    paint();
  });

  let frame = 0;
  listen(disposer, scroller, "scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!wrap && visible.length > WINDOW_AFTER) render();
      else minimap.viewport();
    });
  }, { passive: true });
  disposer.add(() => cancelAnimationFrame(frame));
  if (typeof ResizeObserver === "function") {
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (Math.abs(entry.contentRect.width - width) < 1) return;
      width = entry.contentRect.width;
      render();
    });
    observer.observe(scroller);
    disposer.add(() => observer.disconnect());
  }

  /* ---- public API ---- */
  form = formControl({
    props, name: "code-editor", root: field.root, control: input, disposer, messages: field, fallback: "",
    coerce: (value) => (value === text ? value : normalise(value)),
    render(value) {
      hidden.value = value;
      if (value === text) return;
      setText(value);
      selection = { start: Math.min(selection.start, text.length), end: Math.min(selection.end, text.length) };
      folded.clear();
      history.undo.length = history.redo.length = 0;
      analyse();
      search.refresh();
      paint();
    },
    api: {
      undo, redo, fold, unfold, foldAll, unfoldAll,
      setLanguage, setWrap, setFontSize, setMinimap, setFullscreen,
      getLanguage: () => language.id,
      get ready() { return ready; },
      getFoldedLines: () => [...folded].sort((a, b) => a - b).map((line) => line + 1),
      getSelection: () => ({ start: selection.start, end: selection.end, text: text.slice(selection.start, selection.end) }),
      /** Offsets into the value. */
      setSelection(start, end = start) {
        selection = { start: clamp(start, 0, text.length), end: clamp(end, 0, text.length) };
        reveal(selection.start);
        reveal(selection.end);
        paint();
        scrollToOffset(selection.end);
      },
      /** Replace the selection. */
      insert(value) {
        const insert = normalise(value);
        const at = selection.start + insert.length;
        return apply({ from: selection.start, to: selection.end, insert, start: at, end: at });
      },
      goToLine(number, column = 1) {
        const line = clamp(number, 1, lines.length) - 1;
        goTo(docStarts[line] + clamp(column - 1, 0, lines[line].length));
        input.focus({ preventScroll: true });
      },
      openSearch: (withReplace) => search.open(Boolean(withReplace)),
      closeSearch: () => search.close(),
      setReadOnly(on) {
        readOnly = Boolean(on);
        input.readOnly = readOnly;
        applyView();
        search.refresh();
      },
      setHighlightLines(list) {
        highlighted = lineSet(list);
        render();
      },
      refresh: () => { analyse(); paint(); },
    },
  });
  const element = form.element;
  disposer.add(() => rows.clear());

  minimap.enabled = Boolean(props.minimap);
  hidden.value = text;
  analyse();
  setLanguage(language.id);
  return element;
}
