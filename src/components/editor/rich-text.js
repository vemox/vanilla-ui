import { msg } from "../../core/i18n.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { lockScroll, pushLayer } from "../../core/overlay.js";
import { debounce } from "../../core/utilities.js";
import { createPointMenu } from "../overlays/menu.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import * as model from "./model.js";
import { readInlines } from "./inline.js";
import { fromHtml, parseHtml, toHtml } from "./html.js";
import { fromMarkdown, toMarkdown } from "./markdown.js";
import { safeImageSrc, safeUrl } from "./url.js";
import { createView, offsetOf, readSelection, writeSelection } from "./view.js";
import { createUploads } from "./uploads.js";
import { SLASH, TABLE_ACTIONS, TOOLBAR, menuFor } from "./commands.js";
import { attachTooltips, createBubble, createSlashMenu, createToolbar, openForm } from "./ui.js";

const MARKS = ["b", "i", "u", "s", "code", "sup", "sub"];
const FORMAT_INPUT = { formatBold: "b", formatItalic: "i", formatUnderline: "u", formatStrikeThrough: "s", formatSuperscript: "sup", formatSubscript: "sub" };
const HISTORY_LIMIT = 200;
const graphemes = (text) => (typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter().segment(text)].map((s) => s.segment) : [...text]);

/**
 * WYSIWYG editor with its own document model: headings, lists and task lists, quotes, code blocks, tables, images and
 * attachments, with undo, Markdown and a sanitised HTML value ("" when empty). Show saved values inside `.vui-rich`.
 * - [options] label, value, defaultValue, name, placeholder, required, disabled, readOnly, onChange(html), onAutosave(html),
 *   autosaveDelay, upload { adapter, accept, maxSize, maxFiles, concurrency }, toolbar, bubbleMenu, slashMenu, showCount
 * @param {import("../../types.js").FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, readOnly?: boolean,
 *   onChange?: (html: string, event?: Event) => void, onAutosave?: (html: string) => unknown, autosaveDelay?: number,
 *   upload?: { adapter: any, accept?: string|string[], maxSize?: number, maxFiles?: number, concurrency?: number },
 *   toolbar?: boolean, bubbleMenu?: boolean, slashMenu?: boolean, showCount?: boolean }} [options]
 */
export function RichTextEditor(options = {}) {
  const props = withDefaults({ placeholder: msg("Write here…"), toolbar: true, bubbleMenu: true, slashMenu: true, showCount: true, autosaveDelay: 1000 }, options);
  warnUnless(props.label || props.ariaLabel, "RichTextEditor without `label` or `ariaLabel` has no accessible name");
  warnUnless(!props.upload || props.upload.adapter?.upload, "RichTextEditor `upload` needs an `adapter` with an upload() method");
  const disposer = new Disposer();
  const id = props.id ?? uid("editor");
  const locked = () => Boolean(props.disabled || props.readOnly);
  const field = createField({ id, label: props.label, required: props.required, description: props.description, className: props.className });
  field.labelEl.id = `${id}-label`;
  const area = h("div", { id, class: "vui-editor__area vui-rich", contenteditable: String(!locked()), role: "textbox", "aria-multiline": "true",
    "aria-readonly": props.readOnly ? "true" : null, "aria-disabled": props.disabled ? "true" : null,
    "aria-labelledby": props.label ? `${id}-label` : null, "aria-label": props.ariaLabel, "data-placeholder": props.placeholder, tabindex: props.disabled ? "-1" : "0" });
  const hidden = h("input", { type: "hidden", name: props.name });
  const counter = h("span", { class: "vui-rte__count" });
  const saveState = h("span", { class: "vui-rte__save" });
  const live = h("div", { class: "vui-rte__live ui:sr-only", role: "status" });
  const contextBar = h("div", { class: "vui-rte__context", role: "toolbar", "aria-label": msg("Block options"), hidden: true });
  const filePicker = h("input", { type: "file", multiple: true, hidden: true, accept: Array.isArray(props.upload?.accept) ? props.upload.accept.join(",") : props.upload?.accept });
  const announce = (text) => { live.textContent = ""; live.textContent = text; };

  /* ---- state ---- */
  let doc = fromHtml(props.value ?? props.defaultValue ?? "");
  let selection = model.caret(model.allKeys(doc)[0], 0);
  let selectedNode = null;
  let pendingMarks = null;
  let composing = false;
  let emitted = toHtml(doc);
  let saved = emitted;
  let form = null;
  const history = { undo: [], redo: [], last: null };

  const uploads = props.upload?.adapter ? createUploads(props.upload, {
    onDone(uploadId, replacement) {
      const swap = (list) => list.map((item) => (item.uploadId === uploadId ? replacement : item));
      doc = model.ensureTrailing(swap(doc));
      for (const entry of [...history.undo, ...history.redo]) entry.doc = swap(entry.doc);
      redraw();
      emit();
    },
    onRemove(uploadId) {
      const without = (list) => model.ensureTrailing(list.filter((item) => item.uploadId !== uploadId));
      doc = without(doc);
      for (const entry of [...history.undo, ...history.redo]) entry.doc = without(entry.doc);
      redraw();
    },
    announce,
  }) : null;
  if (uploads) disposer.add(() => uploads.destroy());

  const view = createView(area, { editable: () => !locked(), uploads: (item) => uploads.node(item) });

  const toolbarGroups = TOOLBAR().map((group) => group.filter((tool) => tool.id !== "attach" || uploads));
  const toolbar = props.toolbar ? createToolbar(toolbarGroups, { label: msg("Formatting"), controls: id, disabled: locked() }, disposer) : null;
  const footer = h("div", { class: "vui-rte__footer" }, saveState, props.showCount ? counter : null);
  const shell = h("div", { class: "vui-editor", "data-disabled": props.disabled ? true : null }, toolbar, contextBar, area, footer, filePicker, live);
  field.bind(area);
  field.root.append(field.labelEl, shell, hidden, field.descEl, field.errEl);

  /* ---- painting ---- */
  const hasFocus = () => area.contains(document.activeElement);
  function redraw() {
    view.render(doc);
    paintNode();
    if (hasFocus() && !selectedNode) writeSelection(area, clampSelection(selection));
    decorate();
  }
  function paintNode() {
    for (const el of area.querySelectorAll("[data-selected]")) el.removeAttribute("data-selected");
    if (selectedNode) area.querySelector(`[data-block="${selectedNode}"]`)?.setAttribute("data-selected", "");
  }
  function decorate() {
    area.dataset.empty = String(model.isEmptyDoc(doc));
    if (props.showCount) {
      const { words, characters } = model.stats(doc);
      counter.textContent = `${words === 1 ? msg("1 word") : msg("{n} words", { n: words })} · ${characters === 1 ? msg("1 character") : msg("{n} characters", { n: characters })}`;
    }
  }
  function clampSelection(value) {
    const clamp = (position) => {
      const info = model.getField(doc, position.key);
      if (info) return { key: position.key, offset: Math.min(position.offset, model.lengthOf(info.content)) };
      const key = model.allKeys(doc).at(-1);
      return { key, offset: model.lengthOf(model.getField(doc, key).content) };
    };
    return { anchor: clamp(value.anchor), focus: clamp(value.focus) };
  }

  /* ---- value ---- */
  const autosave = debounce(async () => {
    const html = toHtml(doc);
    if (!props.onAutosave || html === saved) return;
    saveState.textContent = msg("Saving…");
    try {
      await props.onAutosave(html);
      saved = html;
      saveState.textContent = msg("Saved");
    } catch (error) {
      saveState.textContent = error?.message || msg("Could not save");
      announce(saveState.textContent);
    }
  }, props.autosaveDelay);
  disposer.add(() => autosave.cancel());

  function emit(event) {
    decorate();
    const html = toHtml(doc);
    hidden.value = html;
    if (html === emitted) return;
    emitted = html;
    form.commit(html, event);
    if (props.onAutosave) autosave();
  }

  /* ---- history ---- */
  const snapshot = () => ({ doc, selection });
  function record(type) {
    const now = Date.now();
    const last = history.last;
    history.redo.length = 0;
    // a run of typing (or of deleting) is one step
    if (type && last?.type === type && now - last.time < 1000 && history.undo.length) { last.time = now; return; }
    history.undo.push(snapshot());
    if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
    history.last = { type, time: now };
  }
  function travel(from, to) {
    const entry = from.pop();
    if (!entry) return false;
    to.push(snapshot());
    history.last = null;
    // an upload that has finished or been cancelled cannot come back as a placeholder
    doc = model.ensureTrailing(entry.doc.filter((item) => item.type !== "upload" || uploads?.has(item.uploadId)));
    selection = clampSelection(entry.selection);
    selectedNode = null;
    redraw();
    emit();
    refresh();
    return true;
  }
  const undo = () => !locked() && travel(history.undo, history.redo);
  const redo = () => !locked() && travel(history.redo, history.undo);

  /* ---- applying changes ---- */
  /** Take a new document (and where the caret ends up) and bring the DOM, history and value up to date. */
  function apply(result, { type = null, event, typing = null } = {}) {
    if (!result || locked()) return false;
    const next = result.doc;
    if (next !== doc) record(type);
    else history.last = null;
    const previous = doc;
    doc = next;
    selectedNode = result.node ?? null;
    if (result.pos) selection = model.caret(result.pos.key, result.pos.offset);
    else if (result.selection) selection = result.selection;
    // typing into one field touches only that field, which keeps the caret, IME and spelling marks steady
    const info = typing && model.getField(doc, typing);
    const onlyThis = info && previous.length === doc.length && doc.every((item, i) => item === previous[i] || i === info.index) && view.fieldElement(typing);
    if (onlyThis) view.patch({ previous: previous[info.index], next: doc[info.index] }, typing, info.content);
    else view.render(doc);
    paintNode();
    if (!selectedNode) writeSelection(area, selection);
    else document.getSelection()?.removeAllRanges();
    emit(event);
    refresh();
    return true;
  }

  const currentSelection = () => {
    const found = hasFocus() && !selectedNode ? readSelection(area) : null;
    if (found) selection = found;
    return selection;
  };
  /** The caret after removing whatever is selected. */
  function collapsed() {
    const value = currentSelection();
    if (model.isCollapsed(value)) return { doc, pos: value.focus };
    return model.deleteRange(doc, value);
  }

  function insertText(text, event, type = "type") {
    const base = collapsed();
    const info = model.getField(base.doc, base.pos.key);
    const marks = info.block.type === "code" ? {} : (pendingMarks ?? model.marksAt(info.content, base.pos.offset));
    pendingMarks = null;
    const result = model.insertInlines(base.doc, base.pos, [model.run(text, marks)]);
    apply(result, { type: /\s$/.test(text) ? null : type, event, typing: base.doc === doc ? base.pos.key : null });
    if (text === " ") shortcut(event);
    else if (text === "/" && props.slashMenu) startSlash();
    else updateSlash();
  }

  /* ---- typing shortcuts ---- */
  function shortcut(event) {
    const { key, offset } = selection.focus;
    const info = model.getField(doc, key);
    if (info?.part !== "text" || info.block.type !== "p") return;
    const head = model.textOf(info.content).slice(0, offset - 1);
    const rules = [[/^#{1,6}$/, () => [`h${head.length}`]], [/^>$/, () => ["quote"]], [/^[-*]$/, () => ["li", { kind: "bullet" }]], [/^1[.)]$/, () => ["li", { kind: "ordered" }]], [/^\[ ?\]$/, () => ["li", { kind: "task" }]]];
    const match = rules.find(([re]) => re.test(head));
    if (!match) return;
    const [type, extra] = match[1]();
    const cleared = model.setField(doc, key, model.slice(info.content, offset));
    const next = model.setBlockType(cleared, model.caret(key, 0), type, type === "li" ? { level: 0, checked: false, ...extra } : {});
    apply({ doc: next, pos: { key, offset: 0 } }, { event });
  }
  function enterShortcut(event) {
    const value = currentSelection();
    const info = model.getField(doc, value.focus.key);
    if (!model.isCollapsed(value) || info?.part !== "text" || info.block.type !== "p") return false;
    const text = model.textOf(info.content);
    const fence = /^```([\w+#-]{0,24})$/.exec(text);
    if (fence) {
      const code = model.block("code", fence[1] ? { language: fence[1] } : {});
      return apply({ doc: doc.map((item) => (item === info.block ? code : item)), pos: { key: code.id, offset: 0 } }, { event });
    }
    if (/^(---|\*\*\*)$/.test(text)) {
      const after = model.para();
      return apply({ doc: [...doc.slice(0, info.index), model.block("hr"), after, ...doc.slice(info.index + 1)], pos: { key: after.id, offset: 0 } }, { event });
    }
    return false;
  }

  /* ---- deleting ---- */
  function remove(direction, unit, event, target) {
    if (selectedNode) return apply(model.removeBlock(doc, selectedNode), { event });
    const value = currentSelection();
    if (!model.isCollapsed(value)) return apply(model.deleteRange(doc, value), { event });
    const pos = value.focus;
    const info = model.getField(doc, pos.key);
    const text = model.textOf(info.content);
    const back = direction === "back";
    if (back && pos.offset === 0) return apply(model.mergeBackward(doc, pos), { event });
    if (!back && pos.offset === text.length) return apply(model.mergeForward(doc, pos), { event });
    let range = target;
    if (!range || range.anchor.key !== pos.key || range.focus.key !== pos.key || model.isCollapsed(range)) {
      const side = back ? text.slice(0, pos.offset) : text.slice(pos.offset);
      let size;
      if (unit === "word") size = (back ? /(?:[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]+)?\s*$/u : /^\s*(?:[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]+)?/u).exec(side)[0].length;
      else if (unit === "line") size = back ? side.length - side.lastIndexOf("\n") - 1 : (side.indexOf("\n") + side.length + 1) % (side.length + 1);
      else size = (back ? graphemes(side).at(-1) : graphemes(side)[0])?.length;
      size ||= 1;
      range = { anchor: { key: pos.key, offset: back ? pos.offset - size : pos.offset }, focus: { key: pos.key, offset: back ? pos.offset : pos.offset + size } };
    }
    const result = model.deleteRange(doc, range);
    pendingMarks = null;
    apply(result, { type: unit === "character" ? "delete" : null, event, typing: pos.key });
    updateSlash();
  }

  /* ---- commands ---- */
  const styled = () => {
    const value = currentSelection();
    return model.segments(doc, value).filter((part) => part.to > part.from && part.block.type !== "code");
  };
  function activeMarks() {
    const value = currentSelection();
    const info = model.getField(doc, value.focus.key);
    if (!info) return {};
    if (model.isCollapsed(value)) return pendingMarks ?? model.marksAt(info.content, value.focus.offset);
    const parts = styled();
    const runs = parts.flatMap((part) => model.slice(part.content, part.from, part.to));
    if (!runs.length) return {};
    return Object.fromEntries(Object.entries(runs[0].marks).filter(([name, v]) => runs.every((r) => r.marks[name] === v)));
  }
  const blockType = () => model.getField(doc, currentSelection().focus.key)?.block.type;
  const listKind = () => { const item = model.getField(doc, currentSelection().focus.key)?.block; return item?.type === "li" ? item.kind : null; };
  const alignment = () => model.getField(doc, currentSelection().focus.key)?.block.align ?? "start";

  function mark(name, value, event) {
    const current = activeMarks();
    const next = value === undefined ? !current[name] : value;
    if (model.isCollapsed(currentSelection())) {
      // nothing selected: remember it for the next character
      const marks = { ...current };
      if (next) marks[name] = next;
      else delete marks[name];
      pendingMarks = marks;
      refresh();
      return true;
    }
    let out = doc;
    for (const part of styled()) out = model.setField(out, part.key, model.setMark(model.getField(out, part.key).content, part.from, part.to, name, next));
    return apply({ doc: out, selection }, { event });
  }

  function insert(blocks, event) {
    const base = collapsed();
    return apply(model.insertBlocks(base.doc, base.pos, blocks), { event });
  }
  const insertObject = (item, event) => insert([item], event);

  function caretRect() {
    const range = document.getSelection()?.rangeCount ? document.getSelection().getRangeAt(0) : null;
    const rect = range?.getClientRects?.()[0] ?? range?.getBoundingClientRect?.();
    if (rect && (rect.width || rect.height)) return rect;
    return (view.fieldElement(selection.focus.key) ?? area).getBoundingClientRect();
  }
  let popup = null;
  function popover(label, fields, actions) {
    const at = selection;
    const node = selectedNode;
    const rect = node ? area.querySelector(`[data-block="${node}"]`).getBoundingClientRect() : caretRect();
    popup?.close("replaced");
    popup = openForm({ context: shell, rect, label, fields, actions: actions.map((a) => ({ ...a, run: (values) => { selection = at; selectedNode = node; return a.run(values); } })),
      onClose(reason) {
        popup = null;
        if (reason === "outside") return;
        area.focus({ preventScroll: true });
        if (!selectedNode) writeSelection(area, clampSelection(selection));
      } });
    return true;
  }

  function linkForm(event) {
    const value = currentSelection();
    const href = activeMarks().link ?? "";
    const setLink = (address) => {
      const safe = address === null ? null : safeUrl(address);
      if (address !== null && !safe) return msg("Enter a web address, mail address or path.");
      selection = value;
      if (model.isCollapsed(value) && safe) {
        const info = model.getField(doc, value.focus.key);
        if (model.marksAt(info.content, value.focus.offset).link === undefined) {
          apply(model.insertInlines(doc, value.focus, [model.run(address.trim(), { link: safe })]), { event });
          return true;
        }
      }
      let range = value;
      if (model.isCollapsed(value)) {
        // the caret is inside a link: act on the whole link
        const info = model.getField(doc, value.focus.key);
        let at = 0;
        for (const r of info.content) {
          if (r.marks.link && value.focus.offset >= at && value.focus.offset <= at + r.text.length) range = { anchor: { key: value.focus.key, offset: at }, focus: { key: value.focus.key, offset: at + r.text.length } };
          at += r.text.length;
        }
      }
      let out = doc;
      for (const part of model.segments(doc, range)) if (part.block.type !== "code") out = model.setField(out, part.key, model.setMark(model.getField(out, part.key).content, part.from, part.to, "link", safe));
      apply({ doc: out, selection: range }, { event });
      return true;
    };
    return popover(msg("Link"), [{ name: "href", label: msg("Link address"), value: href, type: "url", placeholder: "https://…" }],
      [{ label: msg("Apply"), primary: true, run: (v) => { const r = setLink(v.href); return r === true ? undefined : r; } }, ...(href ? [{ label: msg("Remove link"), run: () => { setLink(null); } }] : [])]);
  }

  function imageForm(event) {
    currentSelection();
    return popover(msg("Image"), [{ name: "src", label: msg("Image address"), type: "url", placeholder: "https://…" }, { name: "alt", label: msg("Description (alt text)") }], [
      { label: msg("Insert"), primary: true, run(values) {
        const src = safeImageSrc(values.src);
        if (!src) return msg("Enter the address of an image.");
        insertObject(model.block("image", { src, alt: values.alt.trim(), caption: null }), event);
      } },
      ...(uploads ? [{ label: msg("Upload…"), run: () => { filePicker.click(); } }] : []),
    ]);
  }

  function addFiles(files, event) {
    if (locked()) return false;
    if (!uploads) { announce(msg("Attachments are not enabled for this editor.")); return false; }
    const blocks = uploads.add(files);
    if (!blocks.length) return false;
    if (selectedNode) { selection = endSelection(); selectedNode = null; }
    return insert(blocks, event);
  }
  const endSelection = () => { const key = model.allKeys(doc).at(-1); return model.caret(key, model.lengthOf(model.getField(doc, key).content)); };

  function tableAction(action, event) {
    const value = currentSelection();
    const info = model.getField(doc, value.focus.key);
    if (info?.block.type !== "table") return false;
    if (action === "delete") return apply(model.removeBlock(doc, info.block.id), { event });
    const row = info.part === "cell" ? info.row : 0;
    const column = info.part === "cell" ? info.column : 0;
    return apply(model.editTable(doc, info.block.id, action, row, column), { event });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      announce(msg("Copied"));
    } catch {
      announce(msg("Could not copy"));
    }
  }
  function insertMarkdown(markdown, event) {
    const blocks = fromMarkdown(markdown);
    while (blocks.length > 1 && blocks.at(-1).type === "p" && !blocks.at(-1).content.length) blocks.pop();
    return insert(blocks, event);
  }

  /** Every command by name; the toolbar, menus, shortcuts and the public `exec` all come through here. */
  function exec(command, value, event) {
    if (command === "copyMarkdown") return copyText(toMarkdown(doc));
    if (command === "downloadMarkdown") {
      const link = h("a", { href: URL.createObjectURL(new Blob([toMarkdown(doc)], { type: "text/markdown" })), download: `${props.name || "document"}.md` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      return true;
    }
    if (command === "focusMode") return setFocusMode(!shell.hasAttribute("data-focus"));
    if (command === "fullscreen") return setFullscreen(!shell.hasAttribute("data-fullscreen"));
    if (locked()) return false;
    if (command === "undo") return undo();
    if (command === "redo") return redo();
    if (MARKS.includes(command)) return mark(command, value, event);
    if (command === "color" || command === "bg" || command === "size") return mark(command, value ?? null, event);
    if (command === "block") return apply({ doc: model.setBlockType(doc, currentSelection(), value === blockType() ? "p" : value), selection }, { event });
    if (command === "bullet" || command === "ordered" || command === "task") return apply({ doc: model.toggleList(doc, currentSelection(), command), selection }, { event });
    if (command === "indent" || command === "outdent") return apply({ doc: model.indent(doc, currentSelection(), command === "indent" ? 1 : -1), selection }, { event });
    if (command === "align") {
      if (selectedNode) return apply({ doc: model.setAlign(doc, model.caret(`${selectedNode}:cap`, 0), value), node: selectedNode }, { event });
      return apply({ doc: model.setAlign(doc, currentSelection(), value), selection }, { event });
    }
    if (command === "clear") {
      let out = doc;
      const current = currentSelection();
      if (model.isCollapsed(current)) out = model.setBlockType(out, current, "p");
      else for (const part of styled()) {
        let content = model.getField(out, part.key).content;
        for (const name of Object.keys(Object.assign({}, ...content.map((r) => r.marks)))) content = model.setMark(content, part.from, part.to, name, null);
        out = model.setField(out, part.key, content);
      }
      pendingMarks = {};
      return apply({ doc: out, selection: current }, { event });
    }
    if (command === "hr") return insertObject(model.block("hr"), event);
    if (command === "table") {
      currentSelection();
      const table = model.makeTable(value?.rows ?? 3, value?.columns ?? 3);
      const result = insert([table], event);
      if (result) { selection = model.caret(`${table.id}:0:0`, 0); writeSelection(area, selection); refresh(); }
      return result;
    }
    if (command === "link") return linkForm(event);
    if (command === "image") return imageForm(event);
    if (command === "attach") { filePicker.click(); return Boolean(uploads); }
    if (command === "pasteMarkdown") {
      navigator.clipboard?.readText().then((text) => insertMarkdown(text), () => announce(msg("Could not read the clipboard")));
      return true;
    }
    return false;
  }

  /* ---- fullscreen and focus mode ---- */
  let leaveFullscreen = null;
  function setFullscreen(on) {
    if (on === Boolean(leaveFullscreen)) return true;
    if (on) {
      const unlock = lockScroll();
      const pop = pushLayer({ onEscape(event) { event.preventDefault(); setFullscreen(false); } });
      leaveFullscreen = () => { unlock(); pop(); };
      shell.setAttribute("data-fullscreen", "");
      area.focus({ preventScroll: true });
    } else {
      leaveFullscreen();
      leaveFullscreen = null;
      shell.removeAttribute("data-fullscreen");
    }
    refresh();
    return true;
  }
  disposer.add(() => leaveFullscreen?.());
  function setFocusMode(on) {
    shell.toggleAttribute("data-focus", on);
    if (on) { area.focus({ preventScroll: true }); announce(msg("Focus mode. Press Escape to leave.")); }
    refresh();
    return true;
  }

  /* ---- slash menu ---- */
  let slashAt = null;
  const slash = createSlashMenu({ context: area, onPick(item) {
    const { key, offset } = currentSelection().focus;
    const start = slashAt.offset;
    closeSlash();
    selection = { anchor: { key, offset: start }, focus: { key, offset } };
    const cleared = model.deleteRange(doc, selection);
    apply(cleared);
    exec(item.id, item.value);
  } }, disposer);
  function closeSlash() { slashAt = null; slash.close(); }
  function startSlash() {
    const { key, offset } = selection.focus;
    const info = model.getField(doc, key);
    if (info.part !== "text" || info.block.type === "code") return;
    const before = model.textOf(info.content)[offset - 2];
    if (before && !/\s/.test(before)) return;
    slashAt = { key, offset: offset - 1 };
    updateSlash();
  }
  function updateSlash() {
    if (!slashAt) return;
    const { key, offset } = selection.focus;
    const info = model.getField(doc, key);
    const text = info ? model.textOf(info.content) : "";
    const query = text.slice(slashAt.offset + 1, offset).toLowerCase();
    if (key !== slashAt.key || offset <= slashAt.offset || text[slashAt.offset] !== "/" || query.includes("\n") || query.length > 24) return closeSlash();
    const list = SLASH().filter((item) => (item.id !== "attach" || uploads) && `${item.label} ${item.words}`.toLowerCase().includes(query));
    if (!list.length) return query.includes(" ") ? closeSlash() : slash.close();
    slash.show(list, caretRect());
  }

  /* ---- floating toolbar and state of the buttons ---- */
  const bubbleTools = TOOLBAR().flat().filter((tool) => ["b", "i", "u", "s", "code", "bg", "link"].includes(tool.id));
  const bubble = props.bubbleMenu ? createBubble(bubbleTools, msg("Selection formatting"), disposer, shell, () => {
    // the visible part of the writing area, widened to the editor frame so a short line still has room for the bar
    const a = area.getBoundingClientRect();
    const s = shell.getBoundingClientRect();
    return new DOMRect(Math.min(s.left, a.left), a.top, Math.max(s.width, a.width), Math.max(a.height, 0));
  }) : null;
  if (toolbar) attachTooltips(toolbar, shell, disposer);
  if (bubble) attachTooltips(bubble.panel, shell, disposer);
  const menu = createPointMenu({ label: msg("Formatting options") });
  disposer.add(() => { menu.destroy(); popup?.close("destroy"); });

  function updateBubble() {
    if (!bubble) return;
    const native = document.getSelection();
    const show = !locked() && !composing && !selectedNode && hasFocus() && native && !native.isCollapsed && !model.isCollapsed(selection) && !popup;
    if (!show) {
      if (!bubble.panel.contains(document.activeElement)) bubble.hide();
      return;
    }
    const rect = native.getRangeAt(0).getBoundingClientRect?.();
    if (rect) bubble.show(rect);
  }

  let contextFor = "";
  function updateContextBar() {
    const image = selectedNode ? doc.find((item) => item.id === selectedNode && item.type === "image") : null;
    const inTable = !image && model.getField(doc, selection.focus.key)?.block.type === "table" && (hasFocus() || contextBar.contains(document.activeElement));
    const kind = locked() ? "" : image ? `image:${image.id}:${image.width}:${image.align}:${Boolean(image.caption)}` : inTable ? "table" : "";
    if (kind === contextFor) return;
    contextFor = kind;
    contextBar.hidden = !kind;
    if (!kind) return contextBar.replaceChildren();
    const button = (action, label, pressed) => h("button", { type: "button", class: "vui-rte__smallbutton", "data-context": action, "aria-pressed": pressed === undefined ? null : String(pressed) }, label);
    if (kind === "table") contextBar.replaceChildren(h("span", { class: "vui-rte__contextlabel" }, msg("Table")), ...TABLE_ACTIONS().map(([action, label]) => button(`table:${action}`, label)));
    else {
      contextBar.replaceChildren(h("span", { class: "vui-rte__contextlabel" }, msg("Image")),
        ...[25, 50, 75, 100].map((width) => button(`width:${width}`, `${width}%`, (image.width ?? 100) === width)),
        button("align:start", msg("Left"), !image.align), button("align:center", msg("Centre"), image.align === "center"), button("align:end", msg("Right"), image.align === "end"),
        button("caption", msg("Caption"), Boolean(image.caption)), button("alt", msg("Alt text")), button("remove", msg("Delete")));
    }
  }
  function contextAction(action, event) {
    const [name, value] = action.split(":");
    if (name === "table") return tableAction(value, event);
    const image = doc.find((item) => item.id === selectedNode);
    if (!image) return false;
    const change = (patch) => apply({ doc: model.updateBlock(doc, image.id, patch), node: image.id }, { event });
    if (name === "width") return change({ width: Number(value) });
    if (name === "align") return change({ align: value === "start" ? undefined : value });
    if (name === "caption") return change({ caption: image.caption ? null : [model.run(msg("Caption"))] });
    if (name === "remove") return apply(model.removeBlock(doc, image.id), { event });
    if (name === "alt") return popover(msg("Alt text"), [{ name: "alt", label: msg("Description (alt text)"), value: image.alt }], [{ label: msg("Apply"), primary: true, run: (v) => { change({ alt: v.alt.trim() }); } }]);
    return false;
  }

  function reflect() {
    // a locked editor's toolbar holds only disabled tools: it stops scrolling sideways (nothing to reach) and says so to CSS
    toolbar?.toggleAttribute("data-locked", locked());
    const marks = activeMarks();
    const list = listKind();
    for (const scope of [toolbar, bubble?.panel]) {
      for (const button of scope?.querySelectorAll("[data-command]") ?? []) {
        const command = button.dataset.command;
        if (button.hasAttribute("aria-pressed")) {
          const on = command === "fullscreen" ? Boolean(leaveFullscreen) : command === "focusMode" ? shell.hasAttribute("data-focus") : MARKS.includes(command) ? Boolean(marks[command]) : list === command;
          button.setAttribute("aria-pressed", String(on));
        }
        if (command === "undo") button.disabled = locked() || !history.undo.length;
        if (command === "redo") button.disabled = locked() || !history.redo.length;
      }
    }
    // the toolbar's one tab stop must never sit on a disabled button
    const stop = toolbar?.querySelector('[data-tool][tabindex="0"]');
    if (stop?.disabled) {
      const next = toolbar.querySelector("[data-tool]:not(:disabled)");
      if (next) { stop.tabIndex = -1; next.tabIndex = 0; }
    }
    const letter = toolbar?.querySelector('[data-letter="blockStyle"]');
    if (letter) {
      const type = blockType() ?? "p";
      const name = type === "li" ? msg("List") : /^h\d$/.test(type) ? msg("Heading {n}", { n: type[1] }) : type === "quote" ? msg("Quote") : type === "code" ? msg("Code block") : msg("Paragraph");
      letter.textContent = name;
      const button = letter.closest("button");
      button.setAttribute("aria-label", msg("Text style: {name}", { name }));
    }
  }
  function refresh() {
    reflect();
    updateContextBar();
    updateBubble();
  }

  /* ---- controls ---- */
  form = formControl({
    props, name: "rich-text-editor", root: field.root, control: area, disposer, messages: field, fallback: "",
    // the editor's own output is kept as it is: parsing it again could move the caret under the user
    coerce: (v) => (v === emitted ? v : toHtml(fromHtml(v ?? ""))),
    render(html) {
      hidden.value = html;
      if (html === toHtml(doc)) return;
      doc = fromHtml(html);
      emitted = saved = toHtml(doc);
      selection = clampSelection(selection);
      selectedNode = null;
      history.undo.length = history.redo.length = 0;
      redraw();
    },
    api: {
      undo, redo,
      exec: (command, value) => exec(command, value),
      getMarkdown: () => toMarkdown(doc),
      setMarkdown(markdown) { apply({ doc: fromMarkdown(markdown), selection: model.caret("", 0) }); selection = clampSelection(selection); },
      getText: () => model.plainText(doc),
      getStats: () => model.stats(doc),
      insertText: (text) => insertText(String(text), undefined, null),
      insertHtml(html) { const blocks = parseHtml(html); return blocks.length ? insert(blocks) : false; },
      addFiles: (files) => addFiles(files),
      getSelection: () => structuredClone(currentSelection()),
      /** Select by model position: `{ anchor: { key, offset }, focus }`; keys come from `data-field`. */
      setSelection(value) { selection = clampSelection(value); selectedNode = null; pendingMarks = null; area.focus({ preventScroll: true }); writeSelection(area, selection); refresh(); },
      setFullscreen,
      setFocusMode,
      pendingUploads: () => uploads?.pending() ?? 0,
    },
  });

  view.render(doc);
  decorate();
  reflect();

  /* ---- events ---- */
  for (const scope of [toolbar, bubble?.panel, contextBar]) if (scope) listen(disposer, scope, "mousedown", (event) => event.preventDefault()); // keep the text selection
  function press(event) {
    const button = event.target.closest("[data-command]");
    if (!button || button.disabled) return;
    const command = button.dataset.command;
    if (button.hasAttribute("aria-haspopup")) {
      currentSelection();
      const rect = button.getBoundingClientRect();
      const items = menuFor(command, { exec: (c, v) => { area.focus({ preventScroll: true }); writeSelection(area, selection); exec(c, v); }, activeMarks, blockType, alignment });
      menu.openAt(rect.left, rect.bottom + 2, items, button);
      return;
    }
    if (!["undo", "redo", "focusMode", "fullscreen"].includes(command) && !hasFocus()) { area.focus({ preventScroll: true }); writeSelection(area, selection); }
    exec(command, undefined, event);
  }
  if (toolbar) listen(disposer, toolbar, "click", press);
  if (bubble) listen(disposer, bubble.panel, "click", press);
  listen(disposer, contextBar, "click", (event) => {
    const button = event.target.closest("[data-context]");
    if (button) contextAction(button.dataset.context, event);
  });

  listen(disposer, area, "beforeinput", (event) => {
    const type = event.inputType;
    if (type === "insertCompositionText" || composing) return; // the input method owns the DOM until it is done
    event.preventDefault();
    if (locked()) return;
    const targetRange = () => {
      const range = event.getTargetRanges?.()[0];
      if (!range) return null;
      const probe = (node, offset) => {
        const element = (node.nodeType === 1 ? node : node.parentElement)?.closest("[data-field]");
        return element && area.contains(element) ? { key: element.dataset.field, offset: offsetOf(element, node, offset) } : null;
      };
      const anchor = probe(range.startContainer, range.startOffset);
      const focus = probe(range.endContainer, range.endOffset);
      return anchor && focus ? { anchor, focus } : null;
    };
    if (type === "insertText" || type === "insertReplacementText") {
      const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
      if (type === "insertReplacementText") selection = targetRange() ?? currentSelection();
      if (selectedNode) { selection = endSelection(); selectedNode = null; }
      if (type === "insertReplacementText") {
        const base = model.deleteRange(doc, selection);
        apply(model.insertInlines(base.doc, base.pos, [model.run(text, model.marksAt(model.getField(doc, base.pos.key).content, selection.focus.offset))]), { event });
      } else if (text) insertText(text, event);
    } else if (type === "insertParagraph" || type === "insertLineBreak") {
      if (selectedNode) {
        const after = model.para();
        const index = doc.findIndex((item) => item.id === selectedNode);
        apply({ doc: [...doc.slice(0, index + 1), after, ...doc.slice(index + 1)], pos: { key: after.id, offset: 0 } }, { event });
      } else if (type === "insertLineBreak") insertText("\n", event, null);
      else if (!enterShortcut(event)) {
        const base = collapsed();
        apply(model.splitBlock(base.doc, base.pos), { event });
      }
    } else if (type.startsWith("delete")) {
      if (type === "deleteByCut" || type === "deleteByDrag") return;
      remove(type.endsWith("Forward") ? "forward" : "back", /Word/.test(type) ? "word" : /Line/.test(type) ? "line" : "character", event, /Word|Line/.test(type) ? targetRange() : null);
    } else if (type === "historyUndo") undo();
    else if (type === "historyRedo") redo();
    else if (FORMAT_INPUT[type]) mark(FORMAT_INPUT[type], undefined, event);
  });
  /** Take over whatever the browser wrote itself (IME composition, extensions). */
  function absorb(event) {
    const value = readSelection(area);
    if (!value) return;
    const element = view.fieldElement(value.focus.key);
    const info = model.getField(doc, value.focus.key);
    if (!element || !info) return;
    const content = readInlines(element, { code: info.block.type === "code" });
    if (JSON.stringify(content) === JSON.stringify(info.content)) return;
    record("type");
    const next = model.setField(doc, value.focus.key, content);
    view.adopt(info.block, next[info.index]);
    doc = next;
    selection = value;
    element.toggleAttribute("data-blank", !content.length);
    emit(event);
    updateSlash();
  }
  listen(disposer, area, "compositionstart", () => {
    const value = currentSelection();
    if (!model.isCollapsed(value)) apply(model.deleteRange(doc, value));
    composing = true;
  });
  listen(disposer, area, "compositionend", (event) => { composing = false; absorb(event); });
  listen(disposer, area, "input", (event) => { if (!composing && !event.target.matches("[data-check]")) absorb(event); });

  listen(disposer, area, "keydown", (event) => {
    if (event.isComposing) return;
    if (slash.handleKey(event)) return;
    const meta = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (meta) {
      const digit = /^Digit(\d)$/.exec(event.code)?.[1] ?? (/^\d$/.test(key) ? key : null);
      let command = null;
      let value;
      if (event.altKey && digit !== null && Number(digit) <= 6) { command = "block"; value = digit === "0" ? "p" : `h${digit}`; }
      else if (event.shiftKey && digit) command = { 7: "ordered", 8: "bullet", 9: "task" }[digit];
      else if (key === "z") command = event.shiftKey ? "redo" : "undo";
      else if (key === "y") command = "redo";
      else if (!event.altKey) command = event.shiftKey ? { x: "s" }[key] : { b: "b", i: "i", u: "u", e: "code", k: "link" }[key];
      if (command) {
        event.preventDefault();
        if (command === "block" && value === blockType()) return;
        exec(command, value, event);
      }
      return;
    }
    if (selectedNode) {
      if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); remove("back", "character", event); }
      else if (event.key === "Enter") {
        event.preventDefault();
        const after = model.para();
        const index = doc.findIndex((item) => item.id === selectedNode);
        apply({ doc: [...doc.slice(0, index + 1), after, ...doc.slice(index + 1)], pos: { key: after.id, offset: 0 } }, { event });
      } else if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        const up = event.key === "ArrowUp" || event.key === "ArrowLeft";
        const index = doc.findIndex((item) => item.id === selectedNode);
        step(index, up ? -1 : 1);
      } else if (event.key === "Escape") { event.preventDefault(); step(doc.findIndex((item) => item.id === selectedNode), 1); }
      return;
    }
    if (event.key === "Escape") {
      if (shell.hasAttribute("data-focus")) { event.preventDefault(); setFocusMode(false); }
      else escaped = true;
      return;
    }
    if (event.key === "Tab" && !locked()) {
      if (escaped) { escaped = false; return; } // Escape, then Tab, always leaves the editor
      const value = currentSelection();
      const info = model.getField(doc, value.focus.key);
      if (info?.block.type === "li") {
        const next = model.indent(doc, value, event.shiftKey ? -1 : 1);
        if (next.some((item, i) => item !== doc[i])) { event.preventDefault(); apply({ doc: next, selection: value }, { event }); }
      } else if (info?.part === "cell") {
        const cells = model.fieldKeys(info.block).filter((k) => !k.endsWith(":cap"));
        const at = cells.indexOf(value.focus.key) + (event.shiftKey ? -1 : 1);
        if (at >= 0 && at < cells.length) {
          event.preventDefault();
          goTo(cells[at], true);
        } else if (at === cells.length) {
          event.preventDefault();
          apply(model.editTable(doc, info.block.id, "rowAfter", info.row, 0), { event });
        }
      } else if (info?.block.type === "code" && !event.shiftKey) {
        event.preventDefault();
        insertText("  ", event, null);
      }
      return;
    }
    escaped = false;
    if ((event.key === "ArrowDown" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowLeft") && !event.shiftKey) {
      // step onto a divider, image or file, which holds no caret of its own
      const value = currentSelection();
      if (!model.isCollapsed(value)) return;
      const info = model.getField(doc, value.focus.key);
      if (info?.part !== "text") return;
      const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
      const edge = forward ? value.focus.offset === model.lengthOf(info.content) : value.focus.offset === 0;
      const neighbour = doc[info.index + (forward ? 1 : -1)];
      if (edge && neighbour && ["hr", "image", "file"].includes(neighbour.type)) {
        event.preventDefault();
        selectNode(neighbour.id);
      }
    }
  });
  let escaped = false;
  function goTo(key, all = false) {
    const length = model.lengthOf(model.getField(doc, key).content);
    selectedNode = null;
    paintNode();
    selection = { anchor: { key, offset: all ? 0 : length }, focus: { key, offset: length } };
    writeSelection(area, selection);
    refresh();
  }
  function selectNode(blockId) {
    selectedNode = blockId;
    paintNode();
    document.getSelection()?.removeAllRanges();
    area.focus({ preventScroll: true });
    area.querySelector(`[data-block="${blockId}"]`)?.scrollIntoView?.({ block: "nearest" });
    announce(msg("Block selected. Press Delete to remove it, or Enter for a new line after it."));
    refresh();
  }
  function step(index, direction) {
    const next = doc[index + direction];
    if (!next) return;
    if (["hr", "image", "file"].includes(next.type) && !(next.type === "image" && next.caption)) return selectNode(next.id);
    const list = model.fieldKeys(next);
    const key = direction > 0 ? list[0] : list.at(-1);
    if (!key) return;
    selectedNode = null;
    paintNode();
    const length = model.lengthOf(model.getField(doc, key).content);
    selection = model.caret(key, direction > 0 ? 0 : length);
    writeSelection(area, selection);
    refresh();
  }

  listen(disposer, area, "click", (event) => {
    const upload = event.target.closest("[data-upload]");
    if (upload) return upload.dataset.upload === "retry" ? uploads.retry(upload.dataset.id) : uploads.cancel(upload.dataset.id);
    const object = event.target.closest("[data-object]");
    if (object && !event.target.closest("[data-field]")) return selectNode(object.dataset.block);
    if (selectedNode) { selectedNode = null; paintNode(); refresh(); }
    const link = event.target.closest("a[href]");
    if (link && !locked()) event.preventDefault(); // editing, not following
  });
  listen(disposer, area, "change", (event) => {
    const box = event.target.closest("[data-check]");
    if (!box) return;
    apply({ doc: model.updateBlock(doc, box.dataset.check, { checked: box.checked }), selection }, { event });
    area.querySelector(`[data-check="${box.dataset.check}"]`)?.focus();
  });

  /* ---- clipboard and drag and drop ---- */
  function selectedFragment() {
    if (selectedNode) return doc.filter((item) => item.id === selectedNode);
    const value = currentSelection();
    if (model.isCollapsed(value)) return [];
    const [from, to] = model.blockRange(doc, value);
    const parts = new Map(model.segments(doc, value).map((part) => [part.key, part]));
    return doc.slice(from, to + 1).map((item) => {
      if (model.isText(item)) {
        const part = parts.get(item.id);
        const whole = part.from === 0 && part.to === model.lengthOf(part.content);
        const content = model.slice(item.content, part.from, part.to);
        return from === to && !whole ? model.para(content) : { ...item, content };
      }
      if (item.type === "table" && from === to) return model.para([...parts.values()].flatMap((part, i) => [...(i ? [model.run("\t")] : []), ...model.slice(part.content, part.from, part.to)]));
      return item;
    });
  }
  function writeClipboard(event) {
    const fragment = selectedFragment();
    if (!fragment.length || !event.clipboardData) return false;
    event.preventDefault();
    event.clipboardData.setData("text/html", toHtml(fragment));
    event.clipboardData.setData("text/plain", model.plainText(fragment));
    return true;
  }
  listen(disposer, area, "copy", writeClipboard);
  listen(disposer, area, "cut", (event) => {
    if (!writeClipboard(event) || locked()) return;
    if (selectedNode) apply(model.removeBlock(doc, selectedNode), { event });
    else apply(model.deleteRange(doc, selection), { event });
  });
  function receive(data, event) {
    const files = [...(data?.files ?? [])];
    if (files.length) return addFiles(files, event);
    if (selectedNode) { selection = endSelection(); selectedNode = null; }
    const info = model.getField(doc, currentSelection().focus.key);
    const text = data?.getData("text/plain") ?? "";
    const html = info.block.type === "code" ? "" : data?.getData("text/html");
    if (html) {
      const blocks = parseHtml(html);
      if (blocks.length) return insert(blocks, event);
    }
    if (!text) return false;
    const lines = text.replace(/\r\n?/g, "\n");
    // a pasted web address becomes a link
    const url = info.block.type !== "code" && /^(https?:\/\/|mailto:)\S+$/i.test(lines) ? safeUrl(lines) : null;
    if (url && model.isCollapsed(selection)) return insert([model.para([model.run(lines, { link: url })])], event);
    if (info.block.type === "code" || info.part !== "text" || !lines.includes("\n")) return insertText(lines, event, null);
    return insert(lines.split("\n").map((line) => model.para(line ? [model.run(line)] : [])), event);
  }
  listen(disposer, area, "paste", (event) => {
    event.preventDefault();
    if (!locked()) receive(event.clipboardData, event);
  });
  listen(disposer, area, "dragstart", (event) => event.preventDefault()); // moving text by drag would bypass the model
  listen(disposer, shell, "dragover", (event) => {
    if (locked()) return;
    event.preventDefault();
    shell.setAttribute("data-dropping", "");
  });
  listen(disposer, shell, "dragleave", (event) => { if (!shell.contains(event.relatedTarget)) shell.removeAttribute("data-dropping"); });
  listen(disposer, shell, "drop", (event) => {
    event.preventDefault(); // nothing is ever inserted by the browser itself
    shell.removeAttribute("data-dropping");
    if (locked()) return;
    const caretAt = document.caretPositionFromPoint?.(event.clientX, event.clientY);
    const range = caretAt ? [caretAt.offsetNode, caretAt.offset] : (() => { const r = document.caretRangeFromPoint?.(event.clientX, event.clientY); return r ? [r.startContainer, r.startOffset] : null; })();
    area.focus({ preventScroll: true });
    if (range && area.contains(range[0])) {
      document.getSelection().collapse(range[0], range[1]);
      selectedNode = null;
      selection = readSelection(area) ?? selection;
    } else selection = endSelection();
    writeSelection(area, selection);
    receive(event.dataTransfer, event);
  });
  listen(disposer, filePicker, "change", () => {
    if (filePicker.files?.length) { area.focus({ preventScroll: true }); writeSelection(area, selection); addFiles(filePicker.files); }
    filePicker.value = "";
  });

  listen(disposer, document, "selectionchange", () => {
    if (composing || selectedNode) return;
    const found = hasFocus() ? readSelection(area) : null;
    if (found) {
      const moved = found.focus.key !== selection.focus.key || found.focus.offset !== selection.focus.offset || found.anchor.offset !== selection.anchor.offset;
      selection = found;
      if (moved) { pendingMarks = null; history.last = null; }
      if (slashAt && (found.focus.key !== slashAt.key || found.focus.offset <= slashAt.offset)) closeSlash();
      refresh();
    } else updateBubble();
  });
  listen(disposer, area, "focusout", (event) => {
    if (shell.contains(event.relatedTarget) || bubble?.panel.contains(event.relatedTarget)) return;
    closeSlash();
    bubble?.hide();
    autosave.flush();
    if (props.validateOn !== "submit") form.showError(form.currentError());
  });

  disposer.add(() => closeSlash());
  return form.element;
}

