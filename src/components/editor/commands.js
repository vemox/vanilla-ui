/** What the toolbar, the menus and the slash menu offer. `run` receives the editor's command surface. */
import { msg } from "../../core/i18n.js";
import { COLORS, HIGHLIGHTS, SIZES } from "./inline.js";

const mod = () => (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+");
export const keys = (combo) => combo.replace("Mod+", mod());

export const BLOCK_STYLES = () => [
  { type: "p", label: msg("Paragraph"), shortcut: keys("Mod+Alt+0") },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ type: `h${n}`, label: msg("Heading {n}", { n }), shortcut: keys(`Mod+Alt+${n}`) })),
  { type: "quote", label: msg("Quote") },
  { type: "code", label: msg("Code block") },
];

/** Toolbar layout: groups separated by a divider. `icon` is a glyph name, `text` a short letterform. */
export const TOOLBAR = () => [
  [{ id: "undo", label: msg("Undo"), icon: "undo", shortcut: keys("Mod+Z") }, { id: "redo", label: msg("Redo"), icon: "redo", shortcut: keys("Mod+Shift+Z") }],
  [{ id: "blockStyle", label: msg("Text style"), menu: true }],
  [
    { id: "b", label: msg("Bold"), text: "B", shortcut: keys("Mod+B"), toggle: true },
    { id: "i", label: msg("Italic"), text: "I", shortcut: keys("Mod+I"), toggle: true },
    { id: "u", label: msg("Underline"), text: "U", shortcut: keys("Mod+U"), toggle: true },
    { id: "s", label: msg("Strikethrough"), text: "S", shortcut: keys("Mod+Shift+X"), toggle: true },
    { id: "code", label: msg("Inline code"), text: "<>", shortcut: keys("Mod+E"), toggle: true },
  ],
  [{ id: "color", label: msg("Text colour"), text: "A", menu: true }, { id: "bg", label: msg("Highlight"), icon: "palette", menu: true }, { id: "more", label: msg("More formatting"), icon: "more", menu: true }],
  [
    { id: "bullet", label: msg("Bulleted list"), icon: "list-bullet", shortcut: keys("Mod+Shift+8"), toggle: true },
    { id: "ordered", label: msg("Numbered list"), icon: "list-number", shortcut: keys("Mod+Shift+7"), toggle: true },
    { id: "task", label: msg("Task list"), icon: "list-check", shortcut: keys("Mod+Shift+9"), toggle: true },
    { id: "outdent", label: msg("Decrease indent"), icon: "outdent" },
    { id: "indent", label: msg("Increase indent"), icon: "indent" },
    { id: "align", label: msg("Alignment"), icon: "align-start", menu: true },
  ],
  [
    { id: "link", label: msg("Link"), icon: "link", shortcut: keys("Mod+K") },
    { id: "image", label: msg("Image"), icon: "image" },
    { id: "attach", label: msg("Attach files"), icon: "attach" },
    { id: "table", label: msg("Table"), icon: "table" },
    { id: "hr", label: msg("Divider"), icon: "minus" },
  ],
  [{ id: "clear", label: msg("Clear formatting"), icon: "eraser" }, { id: "focusMode", label: msg("Focus mode"), icon: "eye", toggle: true }, { id: "fullscreen", label: msg("Fullscreen"), icon: "fullscreen", toggle: true }],
];

const colorName = () => ({ red: msg("Red"), orange: msg("Orange"), green: msg("Green"), blue: msg("Blue"), purple: msg("Purple"), gray: msg("Gray"), yellow: msg("Yellow"), pink: msg("Pink") });
const sizeName = () => ({ sm: msg("Small"), lg: msg("Large"), xl: msg("Extra large") });

/** Menu items for the toolbar buttons that open one. */
export function menuFor(id, editor) {
  const marks = editor.activeMarks();
  const radio = (group, checked, label, onSelect, extra = {}) => ({ type: "radio", group, checked, label, onSelect, ...extra });
  if (id === "blockStyle") {
    const current = editor.blockType();
    return BLOCK_STYLES().map((style) => radio("block", current === style.type, style.label, () => editor.exec("block", style.type), { shortcut: style.shortcut }));
  }
  if (id === "color" || id === "bg") {
    const names = colorName();
    const list = id === "color" ? COLORS : HIGHLIGHTS;
    const swatch = (value) => {
      const dot = document.createElement("span");
      dot.className = "vui-rte__swatch";
      dot.dataset[id] = value;
      dot.textContent = id === "color" ? "A" : "";
      return dot;
    };
    return [radio(id, !marks[id], id === "color" ? msg("Default colour") : msg("No highlight"), () => editor.exec(id, null)),
      ...list.map((value) => radio(id, marks[id] === value, names[value], () => editor.exec(id, value), { icon: swatch(value) }))];
  }
  if (id === "more") {
    const names = sizeName();
    return [
      { type: "checkbox", label: msg("Superscript"), checked: Boolean(marks.sup), onSelect: () => editor.exec("sup") },
      { type: "checkbox", label: msg("Subscript"), checked: Boolean(marks.sub), onSelect: () => editor.exec("sub") },
      { type: "separator" },
      { type: "label", label: msg("Text size") },
      radio("size", !marks.size, msg("Normal"), () => editor.exec("size", null)),
      ...SIZES.map((value) => radio("size", marks.size === value, names[value], () => editor.exec("size", value))),
      { type: "separator" },
      { label: msg("Copy as Markdown"), icon: "copy", onSelect: () => editor.exec("copyMarkdown") },
      { label: msg("Paste as Markdown"), onSelect: () => editor.exec("pasteMarkdown") },
      { label: msg("Download Markdown"), icon: "download", onSelect: () => editor.exec("downloadMarkdown") },
    ];
  }
  if (id === "align") {
    const current = editor.alignment();
    return [["start", msg("Align left"), "align-start"], ["center", msg("Align centre"), "align-center"], ["end", msg("Align right"), "align-end"], ["justify", msg("Justify"), "align-start"]]
      .map(([value, label]) => radio("align", current === value, label, () => editor.exec("align", value)));
  }
  return [];
}

/** `hint` is the Markdown shortcut that makes the same block while typing (see the typing shortcuts in rich-text.js). */
export const SLASH = () => [
  { id: "block", value: "p", label: msg("Paragraph"), words: "text p", glyph: "¶" },
  ...[1, 2, 3].map((n) => ({ id: "block", value: `h${n}`, label: msg("Heading {n}", { n }), words: `h${n} title`, glyph: `H${n}`, hint: "#".repeat(n) })),
  { id: "bullet", label: msg("Bulleted list"), words: "ul unordered", icon: "list-bullet", hint: "-" },
  { id: "ordered", label: msg("Numbered list"), words: "ol", icon: "list-number", hint: "1." },
  { id: "task", label: msg("Task list"), words: "todo checkbox", icon: "list-check", hint: "[]" },
  { id: "block", value: "quote", label: msg("Quote"), words: "blockquote", icon: "quote", hint: ">" },
  { id: "block", value: "code", label: msg("Code block"), words: "pre", icon: "code", hint: "```" },
  { id: "table", label: msg("Table"), words: "grid", icon: "table" },
  { id: "image", label: msg("Image"), words: "picture photo", icon: "image" },
  { id: "attach", label: msg("Attach files"), words: "upload file", icon: "attach" },
  { id: "hr", label: msg("Divider"), words: "hr rule line", icon: "minus", hint: "---" },
];

export const TABLE_ACTIONS = () => [
  ["rowBefore", msg("Row above")], ["rowAfter", msg("Row below")], ["columnBefore", msg("Column left")], ["columnAfter", msg("Column right")],
  ["header", msg("Header row")], ["caption", msg("Caption")], ["deleteRow", msg("Delete row")], ["deleteColumn", msg("Delete column")], ["delete", msg("Delete table")],
];
