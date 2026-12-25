/*
 * What can be changed: every --vui-* token a theme may set, in plain words, and the kit's own values, read from the
 * stylesheets the package ships (so this list cannot drift from them).
 */
import source from "virtual:vui-theme-source";

/** Simple CSS blocks with their custom properties: [{ selector, media, scheme, values }]. Comments are dropped; nothing is evaluated. */
export function readBlocks(css) {
  const text = String(css).replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = [];
  const walk = (source, media) => {
    let i = 0;
    while (i < source.length) {
      const open = source.indexOf("{", i);
      if (open < 0) return;
      let depth = 1;
      let end = open + 1;
      while (end < source.length && depth) { if (source[end] === "{") depth += 1; else if (source[end] === "}") depth -= 1; end += 1; }
      const selector = source.slice(source.lastIndexOf(";", open) >= i ? source.lastIndexOf(";", open) + 1 : i, open).trim();
      const body = source.slice(open + 1, end - 1);
      if (/^@(media|layer|supports)\b/.test(selector)) walk(body, selector);
      else if (!selector.startsWith("@")) {
        const values = {};
        for (const line of splitDeclarations(body)) {
          const found = /^\s*(--vui-[\w-]+|color-scheme)\s*:\s*([\s\S]+?)\s*$/.exec(line);
          if (found) values[found[1]] = found[2].replace(/\s+/g, " ");
        }
        blocks.push({ selector, media, scheme: /dark/.test(values["color-scheme"] ?? "") ? "dark" : values["color-scheme"] ? "light" : null, values });
      }
      i = end;
    }
  };
  walk(text, "");
  return blocks;
}
function splitDeclarations(body) {
  const out = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === "(") depth += 1;
    else if (body[i] === ")") depth -= 1;
    else if (body[i] === ";" && !depth) { out.push(body.slice(last, i)); last = i + 1; }
  }
  out.push(body.slice(last));
  return out;
}

const merged = (blocks) => Object.assign({}, ...blocks.map((b) => b.values));
/** The kit's values: `light` and `dark` (colours and shadows) and `shared` (type, shape, size, motion, mixes). */
export const KIT = {
  light: merged(readBlocks(source.light)),
  dark: merged(readBlocks(source.dark)),
  shared: merged(readBlocks(source.tokens).filter((b) => !b.media && !/data-vui-motion/.test(b.selector))),
};

/** [token without --vui-, type, what it does]; `scheme` groups have one value in light and one in dark. */
const GROUPS = [
  ["Main colours", true, [
    ["primary", "color", "Buttons, links, the selected tab, checked boxes, progress"],
    ["primary-foreground", "color", "Text and icons on the main colour"],
    ["secondary", "color", "Quiet filled buttons and the switch when it is off"],
    ["secondary-foreground", "color", "Text on the secondary colour"],
    ["focus-ring", "color", "The ring around what the keyboard is on"],
    ["accent", "color", "A second brand colour for your own pages"],
    ["accent-foreground", "color", "Text on the accent colour"],
    ["neutral", "color", "Grey for badges and dots without a meaning"],
  ]],
  ["Surfaces", true, [
    ["background", "color", "The page, and the inside of fields"],
    ["surface", "color", "Table heads, side bars, quiet panels"],
    ["surface-muted", "color", "Tracks and wells"],
    ["surface-elevated", "color", "Cards, menus, dialogs"],
    ["overlay", "color", "The veil behind a dialog"],
  ]],
  ["Text", true, [
    ["foreground", "color", "Headings and body text"],
    ["text-muted", "color", "Descriptions, hints, placeholders"],
    ["text-subtle", "color", "The quietest text, for your own pages"],
    ["text-inverse", "color", "Text on a dark tooltip in a light page"],
  ]],
  ["Lines", true, [
    ["border", "color", "Card and table lines, dividers"],
    ["border-muted", "color", "The faintest line, for your own pages"],
    ["border-strong", "color", "Edges of fields and outline buttons"],
  ]],
  ["Status", true, [
    ["success", "color", "Saved, online, passed"],
    ["success-foreground", "color", "Text on the success colour"],
    ["warning", "color", "Trial ending, disk nearly full"],
    ["warning-foreground", "color", "Text on the warning colour"],
    ["danger", "color", "Delete, errors, invalid fields"],
    ["danger-foreground", "color", "Text on the danger colour"],
    ["info", "color", "Neutral news"],
    ["info-foreground", "color", "Text on the info colour"],
    ["rating", "color", "Stars"],
  ]],
  ["Depth", true, [
    ["shadow-sm", "shadow", "Buttons and cards"],
    ["shadow-md", "shadow", "Menus"],
    ["shadow-lg", "shadow", "Popovers and toasts"],
    ["shadow-xl", "shadow", "Dialogs"],
    ["shadow-inset", "shadow", "The inside of fields"],
    ["highlight", "shadow", "The light line on top of filled buttons"],
    ["sheen", "image", "The soft gradient on filled buttons"],
    ["subtle-strength", "percent", "How much colour a tinted background takes"],
  ]],
  ["Type", false, [
    ["font-sans", "font", "Everything except code"],
    ["font-mono", "font", "Code, key caps, clocks"],
    ["text-xs", "length", "Captions and badges"],
    ["text-sm", "length", "Buttons, fields, tables: most of the kit"],
    ["text-md", "length", "Body text"],
    ["text-lg", "length", "Dialog titles"],
    ["text-xl", "length", "Section titles"],
    ["text-2xl", "length", "Page titles"],
    ["weight-normal", "number", "Body text"],
    ["weight-medium", "number", "Labels and buttons"],
    ["weight-semibold", "number", "Titles"],
    ["weight-bold", "number", "Strong emphasis"],
    ["leading-normal", "number", "Line height of body text"],
  ]],
  ["Shape", false, [
    ["radius-sm", "length", "Badges, menu items, small buttons"],
    ["radius-md", "length", "Buttons and fields"],
    ["radius-lg", "length", "Menus, alerts, tables"],
    ["radius-xl", "length", "Cards and dialogs"],
    ["radius-full", "length", "Pills, switches, avatars"],
  ]],
  ["Size", false, [
    ["height-sm", "length", "Small buttons and fields"],
    ["height-md", "length", "Normal buttons and fields"],
    ["height-lg", "length", "Large buttons and fields"],
    ["sidebar-width", "length", "The open side bar"],
  ]],
  ["Motion", false, [
    ["motion-scale", "number", "Length of every animation; 0 turns them off"],
    ["ease", "easing", "Colour changes and small moves"],
    ["ease-out", "easing", "Menus, dialogs and toasts coming in"],
    ["ease-spring", "easing", "Switches and check marks"],
  ]],
  ["Code colours", true, [
    ["code-comment", "color", "Comments"], ["code-keyword", "color", "Keywords"], ["code-string", "color", "Strings"], ["code-number", "color", "Numbers"],
    ["code-type", "color", "Types"], ["code-function", "color", "Function names"], ["code-constant", "color", "Constants"], ["code-variable", "color", "Variables"],
    ["code-property", "color", "Properties"], ["code-tag", "color", "Tags"], ["code-attr", "color", "Attributes"], ["code-punctuation", "color", "Brackets and commas"],
  ]],
];

/** @type {{ name: string, short: string, group: string, scheme: boolean, type: string, text: string }[]} */
export const TOKENS = GROUPS.flatMap(([group, scheme, list]) => list.map(([short, type, text]) => ({ name: `--vui-${short}`, short, group, scheme, type, text })));
export const TOKEN = new Map(TOKENS.map((t) => [t.name, t]));
export const TOKEN_GROUPS = GROUPS.map(([group]) => group);

const COLOR = /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(rgba?|hsla?|hwb|oklch|oklab|lch|lab|color-mix|light-dark)\([\w\s#%.,()/+-]+\)|var\(--vui-[\w-]+\)|[a-z]{3,24})$/i;
const TESTS = {
  color: COLOR,
  length: /^(0|\d*\.?\d+(px|rem|em)|calc\([\d\s.a-z+*/()-]+\))$/i,
  number: /^\d*\.?\d+$/,
  percent: /^\d*\.?\d+%$/,
  font: /^[\w\s"',.-]+$/,
  shadow: /^(none|(inset\s)?[\w\s#%.,()/-]+)$/i,
  image: /^(none|linear-gradient\([\w\s#%.,()/-]+\))$/i,
  easing: /^(linear|ease|ease-in|ease-out|ease-in-out|(cubic-bezier|linear|steps)\([\w\s%.,-]+\))$/i,
};
/**
 * Is `value` a plain value for this token? Values also come from pasted CSS and shared links, so this is an allow-list: no quotes
 * outside font names, no braces, semicolons, comments, url() or other functions that load or run something.
 */
export function validValue(name, value) {
  const token = TOKEN.get(name);
  const text = typeof value === "string" ? value.trim() : "";
  if (!token || !text || text.length > 400 || /[;{}<>\\@]|\/\*|url|image-set|expression|javascript|attr\s*\(|env\s*\(/i.test(text)) return false;
  if ((text.match(/\(/g) ?? []).length !== (text.match(/\)/g) ?? []).length || (text.match(/"/g) ?? []).length % 2 || (text.match(/'/g) ?? []).length % 2) return false;
  return TESTS[token.type].test(text);
}

/** The tokens behind a mixed or renamed one: "--vui-surface-hover" -> ["--vui-surface", "--vui-foreground"]. A token of the list stands for itself. */
export function sourcesOf(name, seen = new Set()) {
  if (TOKEN.has(name)) return [name];
  if (seen.has(name)) return [];
  seen.add(name);
  return [...new Set([...String(KIT.shared[name] ?? "").matchAll(/var\((--vui-[\w-]+)/g)].flatMap(([, inner]) => sourcesOf(inner, seen)))];
}
