/* Reads the public API from the source: JSDoc text, option names, types and defaults. Used by the site build and the tests. */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const read = (path) => readFileSync(join(root, path), "utf8");

/** Split at `separator` outside brackets and strings. */
export function splitTop(text, separators) {
  const parts = [];
  let depth = 0;
  let quote = "";
  let last = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) { if (c === quote && text[i - 1] !== "\\") quote = ""; continue; }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("([{<".includes(c)) depth += 1;
    else if (")]}".includes(c) || (c === ">" && text[i - 1] !== "=")) depth -= 1;
    else if (!depth && separators.includes(c)) { parts.push(text.slice(last, i)); last = i + 1; }
  }
  parts.push(text.slice(last));
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** The balanced `{...}` (or `[...]`) starting at `open`. */
function block(text, open, [first, last] = "{}") {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === first) depth += 1;
    else if (text[i] === last && !--depth) return text.slice(open + 1, i);
  }
  return "";
}

/** `[options.size=[1, 2]] how big` or `options.size how big`, up to the end of the line or the next tag. */
function readParam(text) {
  const line = text.split(/\n|\s@\w+/)[0].trim();
  const optional = line.startsWith("[");
  const inside = optional ? block(line, 0, "[]") : /^\S*/.exec(line)[0];
  const [path, ...value] = inside.split("=");
  const desc = line.slice(inside.length + (optional ? 2 : 0)).trim().replace(/^-\s*/, "");
  return { path: path.trim(), def: value.join("=").trim(), required: !optional, desc };
}

function typedefs() {
  const map = new Map();
  const source = read("types.js");
  for (const comment of source.match(/\/\*\*[\s\S]*?\*\//g) ?? []) {
    const body = comment.slice(3, -2).replace(/^\s*\* ?/gm, "");
    const tags = [...body.matchAll(/@typedef \{/g)];
    tags.forEach((tag, i) => {
      const open = tag.index + tag[0].length - 1;
      const type = block(body, open);
      const chunk = body.slice(open + type.length + 2, tags[i + 1]?.index ?? body.length);
      const name = /^\s*(\w+)/.exec(chunk)?.[1];
      const options = [];
      for (const match of chunk.matchAll(/@property \{/g)) {
        const start = match.index + match[0].length - 1;
        const inner = block(chunk, start);
        const rest = chunk.slice(start + inner.length + 2).split(/\n|@property/)[0];
        const parsed = /^\s*(\[?)([\w]+)(?:=([^\]]*))?\]?\s*(?:-\s*)?(.*)$/.exec(rest);
        if (parsed) options.push({ name: parsed[2], type: inner, required: !parsed[1], def: parsed[3] ?? "", desc: parsed[4].trim() });
      }
      map.set(name, options.length ? { options, type } : { type, options: null });
    });
  }
  return map;
}
const TYPES = typedefs();

/** Options of a type expression such as `{ a?: string }`, `FieldOptions & {...}` or `Parameters<typeof X>[0] & {...}`. */
function optionsOf(type) {
  const found = [];
  for (const part of splitTop(type.replace(/import\("[^"]*"\)\./g, ""), "&")) {
    if (part.startsWith("{")) {
      for (const member of splitTop(part.slice(1, -1), ",;")) {
        const parsed = /^([\w$]+|"[^"]+")(\??)\s*:\s*([\s\S]+)$/.exec(member);
        if (parsed) found.push({ name: parsed[1].replace(/"/g, ""), type: parsed[3].replace(/\s+/g, " "), required: !parsed[2], def: "", desc: "" });
      }
    } else if (TYPES.has(part)) {
      const known = TYPES.get(part);
      found.push(...(known.options ?? optionsOf(known.type)).map((option) => ({ ...option })));
    }
  }
  return found;
}

/** Literal defaults from `{ a = 1 }` in the signature and `const props = { a: 1, ...options }`. */
function defaultsOf(source, at) {
  const defaults = {};
  const body = source.slice(at, at + 2500).split(/\nexport |\n\/\*\*/)[0];
  const signature = body.split("\n")[0];
  const open = signature.indexOf("({");
  if (open >= 0) {
    for (const member of splitTop(block(signature, open + 1), ",")) {
      const parsed = /^(\w+)\s*=\s*([\s\S]+)$/.exec(member);
      if (parsed) defaults[parsed[1]] = parsed[2];
    }
  }
  const props = /const (?:props|options_?|opts|config) = \{/.exec(body);
  if (props) {
    for (const member of splitTop(block(body, props.index + props[0].length - 1), ",")) {
      const parsed = /^(\w+):\s*([\s\S]+)$/.exec(member);
      if (parsed && !/navigator|document|window|=>/.test(parsed[2])) defaults[parsed[1]] = parsed[2];
    }
  }
  return defaults;
}

function describe(path, local) {
  const source = read(path);
  const match = new RegExp(`^export (?:async )?(?:function|const|class) ${local}\\b[^\\n]*`, "m").exec(source);
  if (!match) throw new Error(`no declaration for ${local} in ${path}`);
  const before = source.slice(0, match.index).trimEnd();
  const comment = before.endsWith("*/") ? before.slice(before.lastIndexOf("/**") + 3, -2) : "";
  const body = comment.replace(/^\s*\* ?/gm, "");
  const text = body.split(/^\s*@|^\s*- \[(?:options|props)/m)[0].replace(/^ - /gm, "- ").trim();
  let options = [];
  const byName = new Map();
  for (const tag of body.matchAll(/@param \{/g)) {
    const start = tag.index + tag[0].length - 1;
    const type = block(body, start);
    const { path: owned, ...param } = readParam(body.slice(start + type.length + 2));
    const [owner, name] = owned.split(".");
    if (name && /^(options|props)$/.test(owner)) byName.set(name, { name, type: type.replace(/import\("[^"]*"\)\./g, ""), ...param });
    else if (/^(options|props)$/.test(owner)) options = optionsOf(type);
  }
  for (const option of options) if (byName.has(option.name)) { const extra = byName.get(option.name); option.def = extra.def; option.desc = extra.desc; byName.delete(option.name); }
  options.push(...byName.values());
  const defaults = defaultsOf(source, match.index);
  for (const option of options) if (!option.def && defaults[option.name] !== undefined) option.def = defaults[option.name];
  const signature = match[0].replace(/^export /, "").replace(/\s*(\{|=>)\s*$/, "").replace(/\s=>\s.*$/, "");
  return { signature, text, options };
}

const extra = (name, type, def = "", desc = "") => ({ name, type, required: false, def, desc });
/* Components that pass their options on to another one, so their JSDoc lists none or only the additions. */
const EXTENDS = {
  Drawer: ["Modal", [extra("side", '"left"|"right"|"bottom"', '"right"', "Edge the panel slides in from.")]],
  AlertDialog: ["Modal", []],
  BottomSheet: ["Modal", []],
  Textarea: ["Input", [extra("rows", "number", "3", "Visible lines."), extra("autoResize", "boolean", "false", "Grow with the content.")]],
  EmailInput: ["Input", []], PasswordInput: ["Input", []], SearchInput: ["Input", []], NumberInput: ["Input", []], TelInput: ["Input", []],
  UrlInput: ["Input", []], DateInput: ["Input", []], TimeInput: ["Input", []], DateTimeInput: ["Input", []],
  Checkbox: [null, ["label:string", "description:string", "error:string", "checked:boolean", "defaultChecked:boolean", "indeterminate:boolean", "value:string", "name:string", "required:boolean", "disabled:boolean", 'size:"sm"|"md"|"lg"', "ariaLabel:string", "id:string", "className:string", "onChange:(checked: boolean, event: Event) => void", "onFocus:(event: FocusEvent) => void", "onBlur:(event: FocusEvent) => void"]],
  Switch: ["Checkbox", []],
  Select: ["NativeSelect", []],
  TreeTable: ["DataTable", []],
  DatePicker: ["Input", []],
  TimePicker: ["Input", []],
  MaskedInput: ["Input", []],
  Combobox: ["Input", []], MultiSelect: ["Input", []], TagInput: ["Input", []], OTPInput: ["Input", []], RichTextEditor: ["Input", []], CodeEditor: ["Input", []],
};
/* Field options shared by the composite controls above; text-only options do not apply to them. */
const FIELD_ONLY = ["label", "description", "error", "name", "id", "ariaLabel", "className", "required", "disabled"];
const COMPOSITE = new Set(["DatePicker", "TimePicker", "Combobox", "MultiSelect", "TagInput", "OTPInput", "RichTextEditor", "CodeEditor"]);

function inherit(entries) {
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const done = new Set();
  const resolveOne = (entry) => {
    if (done.has(entry.name)) return entry.options;
    done.add(entry.name);
    const rule = EXTENDS[entry.name];
    if (!rule) return entry.options;
    const [base, added] = rule;
    let inherited = base ? resolveOne(byName.get(base)) : [];
    if (COMPOSITE.has(entry.name)) inherited = inherited.filter((option) => FIELD_ONLY.includes(option.name));
    const own = entry.options;
    const more = added.map((item) => (typeof item === "string" ? extra(item.slice(0, item.indexOf(":")), item.slice(item.indexOf(":") + 1)) : item));
    const taken = new Set([...own, ...more].map((option) => option.name));
    entry.options = [...own, ...more, ...inherited.filter((option) => !taken.has(option.name)).map((option) => ({ ...option }))];
    return entry.options;
  };
  for (const entry of entries) resolveOne(entry);
  for (const entry of entries) {
    // these share the text field's type but never render a textarea
    if (["DatePicker", "TimePicker", "MaskedInput"].includes(entry.name)) entry.options = entry.options.filter((option) => !["rows", "autoResize"].includes(option.name));
    for (const option of entry.options) {
      const type = TYPES.get(option.type)?.type ?? option.type;
      const parts = splitTop(type, "|");
      if (parts.length > 1 && parts.every((part) => /^"[^"]*"$/.test(part))) option.choices = parts.map((part) => part.slice(1, -1));
    }
  }
  return entries;
}

/** The public export list: scripts/public-api.mjs, as [module, names[]] pairs (read as text so this stays synchronous). */
export function manifestModules() {
  const text = readFileSync(resolve(root, "../scripts/public-api.mjs"), "utf8");
  const body = text.slice(text.indexOf("export const MODULES"), text.indexOf("export const HELPERS"));
  return [...body.matchAll(/^\s*"([^"]+)":\s*(\[[^\]]*\]),?$/gm)].map(([, path, list]) => [path, JSON.parse(list)]);
}

/** Every named public export as { name, kind, path, signature, text, options }. */
export function extractApi() {
  const entries = [];
  for (const [path, names] of manifestModules()) {
    for (const raw of names) {
      if (raw.startsWith("* as ")) continue;
      const [local, name = local] = raw.trim().split(/\s+as\s+/);
      if (/^[A-Z_]+$/.test(local)) continue;
      entries.push({ name, path, component: /^([A-Z][a-z]|OTP|QR[A-Z]|IBAN[A-Z])/.test(name) && name !== "Disposer", ...describe(path, local) });
    }
  }
  return inherit(entries);
}
