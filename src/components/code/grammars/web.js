/** CSS, SCSS, HTML, XML, SVG, Handlebars, Markdown and PHP. Loads the script grammars it embeds. */
import { escapeRegExp, identifier, words } from "../tokenizer.js";
import clike from "./clike.js";
import data from "./data.js";
import script from "./script.js";

/* ---- CSS and SCSS ---- */
const CSS_COMMENT = [[/\*\//, "comment", { pop: true }], [/[^*]+|\*/, "comment"]];
function stylesheet(scss) {
  const shared = [
    [/\/\*/, "comment", { push: "comment" }],
    ...(scss ? [[/(\$[\w-]+)(\s*)(:)/, ["variable", null, "punctuation"], { push: "value" }], [/\/\/.*/, "comment"], [/#\{/, "punctuation", { push: "block" }], [/\$[\w-]+/, "variable"]] : []),
    [/--[\w-]+/, "variable"],
    [/"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?/, "string"],
    [/url\((?!\s*["'])[^)]*\)?/, "string"],
    [/@[\w-]+/, "keyword"],
    [/!\s*(?:important|default|global|optional)/, "keyword"],
  ];
  const values = [
    [/#[\da-fA-F]{3,8}\b/, "number"],
    [/-?(?:\d*\.)?\d+(?:[eE][+-]?\d+)?(?:%|[a-zA-Z]+\b)?/, "number"],
    [/[\w-]+(?=\()/, "function"],
  ];
  const selectors = [
    // a property is a name followed by ":" where no "{" comes later on the line (that would be a selector)
    [/[\w-]+(?=\s*:(?!:)(?![^;{}]*\{))/, "property", { push: "value" }],
    [/\.-?[_a-zA-Z][\w-]*/, "type"],
    [/#[_a-zA-Z][\w-]*/, "constant"],
    [/::?[\w-]+/, "keyword"],
    [/\[/, "punctuation", { push: "attribute" }],
    [/&/, "operator"],
    [/-?(?:\d*\.)?\d+%?/, "number"],
    [/[\w-]+(?=\()/, "function"],
    [/-?[_a-zA-Z][\w-]*/, "tag"],
    [/[>+~*=]/, "operator"],
    [/[;(),:]/, "punctuation"],
  ];
  return {
    states: {
      root: [...shared, [/\{/, "punctuation", { push: "block" }], [/\}/, "punctuation"], ...selectors],
      block: [...shared, [/\{/, "punctuation", { push: "block" }], [/\}/, "punctuation", { pop: true }], ...selectors],
      value: [[/;/, "punctuation", { pop: true }], [/(?=\})/, null, { pop: true }], ...shared, ...values, [/[\w-]+/, "constant"], [/[+\-*/=<>]/, "operator"], [/[(),:]/, "punctuation"]],
      attribute: [[/\]/, "punctuation", { pop: true }], [/"[^"]*"?|'[^']*'?/, "string"], [/[\w-]+/, "attr"], [/[~|^$*]?=/, "operator"]],
      comment: CSS_COMMENT,
    },
  };
}

/* ---- markup ---- */
const ENTITY = [/&(?:#\d+|#x[\da-fA-F]+|[A-Za-z]\w*);/, "escape"];
const RAW = { script: "javascript", style: "css" };

function markup({ html = true, inject } = {}) {
  const embedded = html
    ? Object.entries(RAW).map(([tag, language]) => [new RegExp(`(<)(${tag})(?=[\\s/>]|$)`, "i"), ["punctuation", "tag"], { push: "rawTag", data: () => language }])
    : [];
  return {
    inject,
    states: {
      root: [
        [/<!--/, "comment", { push: "comment" }],
        [/<!\[CDATA\[/, "meta", { push: "cdata" }],
        [/<![^>]*>?|<\?(?!php|=)[^>]*\??>?/, "meta"],
        ...embedded,
        [/(<\/?)([A-Za-z][\w:.-]*)/, ["punctuation", "tag"], { push: "tag" }],
        ENTITY,
        [/[^<&{]+/, null],
      ],
      comment: [[/-->/, "comment", { pop: true }], [/[^-{]+|[-{]/, "comment"]],
      cdata: [[/\]\]>/, "meta", { pop: true }], [/[^\]]+|\]/, null]],
      tag: [
        [/\/?>/, "punctuation", { pop: true }],
        [/(=)(\s*)("|')/, ["operator", null, "string"], { push: "quoted", data: (m) => m[3] }],
        [/(=)(\s*)([^\s"'=<>`{]+)/, ["operator", null, "string"]],
        [/[^\s"'=<>/{}]+/, "attr"],
        [/=/, "operator"],
        [/\//, "punctuation"],
      ],
      // the attributes of <script> and <style>; after ">" the content is handed to that language
      rawTag: (language) => [
        [/\/>/, "punctuation", { pop: true }],
        [/>/, "punctuation", { set: "rawBody", data: () => language }],
        [/(=)(\s*)("[^"]*"|'[^']*'|[^\s>]+)/, ["operator", null, "string"]],
        [/[^\s"'=<>/]+/, "attr"],
      ],
      rawBody: (language) => [
        [/(<\/)(script|style)(\s*>)/i, ["punctuation", "tag", "punctuation"], { pop: true }],
        [/(?=[\s\S])/, null, { embed: () => language, end: language === "css" ? /<\/style/i : /<\/script/i }],
      ],
      quoted: (quote) => [ENTITY, [new RegExp(quote ?? '"'), "string", { pop: true }], [new RegExp(`[^${quote}&{]+|[{&]`), "string"]],
    },
  };
}

/* ---- Handlebars: {{ }} may appear anywhere in the surrounding markup ---- */
const HBS_EXPRESSION = [
  [/\{\{!--/, "comment", { push: "hbsComment" }],
  [/\{\{![^}]*(?:\}(?!\})[^}]*)*\}\}/, "comment"],
  [/(\{\{\{?~?)(\s*)([#/^>]\*?)?(\s*)(else\b)?/, ["punctuation", null, "keyword", null, "keyword"], { push: "hbs" }],
];
const handlebars = markup({ inject: undefined });
for (const [name, state] of Object.entries(handlebars.states)) {
  if (name === "hbs" || name === "hbsComment") continue;
  if (name === "comment") continue;
  handlebars.states[name] = typeof state === "function" ? (value) => [...HBS_EXPRESSION, ...state(value)] : [...HBS_EXPRESSION, ...state];
}
const hbsHelpers = words("if unless each with lookup log else this as");
handlebars.states.hbs = [
  [/~?\}\}\}?/, "punctuation", { pop: true }],
  [/"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?/, "string"],
  [/-?\d+(?:\.\d+)?\b/, "number"],
  [/\b(?:true|false|null|undefined)\b/, "constant"],
  [/@[\w./]+/, "variable"],
  [/[\w-]+(?==)/, "attr"],
  [/[A-Za-z_][\w-]*/, (m) => (hbsHelpers.has(m[0]) ? "keyword" : "variable")],
  [/[=|]/, "operator"],
  [/[()./[\]]/, "punctuation"],
];
handlebars.states.hbsComment = [[/--\}\}/, "comment", { pop: true }], [/[^-]+|-/, "comment"]];

/* ---- Markdown ---- */
const FENCES = { js: "javascript", javascript: "javascript", ts: "typescript", typescript: "typescript", jsx: "jsx", tsx: "tsx", json: "json", rust: "rust", rs: "rust", go: "go", python: "python", py: "python", bash: "bash", sh: "bash", html: "html", css: "css", yaml: "yaml", yml: "yaml", toml: "toml", sql: "sql", java: "java", c: "c", cpp: "cpp", "c++": "cpp", cs: "csharp", csharp: "csharp", zig: "zig", ruby: "ruby", rb: "ruby", hbs: "hbs", handlebars: "handlebars", php: "php" };
const markdown = {
  states: {
    root: [
      [/^(\s{0,3})(```+|~~~+)([ \t]*)([\w+#-]*)(.*)$/, [null, "meta", null, "type", "meta"], { push: "fenceStart", data: (m) => `${m[2]}\n${FENCES[m[4].toLowerCase()] ?? ""}` }],
      [/^\s{0,3}#{1,6}(?:\s.*|$)/, "heading"],
      [/^\s{0,3}(?:=+|-{2,})\s*$/, "heading"],
      [/^\s{0,3}(?:[-*_]\s*){3,}$/, "punctuation"],
      [/^\s{0,3}>+/, "comment"],
      [/^(\s*)([-*+]|\d{1,9}[.)])(?=\s)/, [null, "punctuation"]],
      [/\[[ xX]\](?=\s)/, "constant"],
      [/<!--/, "comment", { push: "comment" }],
      [/\\./, "escape"],
      [/(`+)(?:(?!\1).)+\1/, "string"],
      [/\*\*(?=\S)(?:\\.|(?!\*\*).)+\*\*|__(?=\S)(?:(?!__).)+__/, "strong"],
      [/\*(?=\S)(?:\\.|[^*])+\*|\b_(?=\S)(?:[^_])+_\b/, "emphasis"],
      [/~~(?:(?!~~).)+~~/, "comment"],
      [/(!?\[)([^\]]*)(\]\()([^)]*)(\))/, ["punctuation", "string", "punctuation", "link", "punctuation"]],
      [/<https?:[^>\s]*>|https?:\/\/[^\s)>\]]+/, "link"],
      [/\|/, "punctuation"],
      [/<\/?[A-Za-z][^>]*>/, "tag"],
      [/[^`*_[\]!<\\|~h]+|./, null],
    ],
    comment: [[/-->/, "comment", { pop: true }], [/[^-]+|-/, "comment"]],
    fenceStart: [[/$/, null, { set: "fence", data: (m, value) => value }], [/.+/, "meta"]],
    fence: (value) => {
      const [fence, language] = String(value).split("\n");
      const close = [new RegExp(`^\\s{0,3}${escapeRegExp(fence)}[\`~]*\\s*$`), "meta", { pop: true }];
      if (!language) return [close, [/.+/, "string"]];
      return [close, [/(?=[\s\S])/, null, { embed: () => language, end: new RegExp(`^\\s{0,3}${escapeRegExp(fence)}`) }]];
    },
  },
};

/* ---- PHP ---- */
const phpWord = identifier({
  keywords: words("abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield"),
  types: words("bool int float string iterable object mixed never void self parent"),
  constants: words("true false null TRUE FALSE NULL"),
});
const phpCode = {
  states: {
    root: [
      [/\?>/, "meta", { pop: true }],
      [/(?:\/\/|#(?!\[))(?:(?!\?>).)*/, "comment"],
      [/\/\*/, "comment", { push: "comment" }],
      [/#\[[^\]]*\]?/, "meta"],
      [/<<<\s*(["']?)([A-Za-z_]\w*)\1/, "meta", { push: "heredocStart", data: (m) => m[2] }],
      [/"/, "string", { push: "double" }],
      [/'/, "string", { push: "single" }],
      [/\$[A-Za-z_]\w*/, "variable"],
      [/(function)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "function"]],
      [/(class|interface|trait|enum)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "type"]],
      [/(?:0x[\da-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/, "number"],
      [/[A-Za-z_]\w*/, phpWord],
      [/->|::|=>|[+\-*/%=<>!&|^~.?:@]+/, "operator"],
      [/[()[\]{};,\\]/, "punctuation"],
    ],
    comment: CSS_COMMENT,
    double: [[/\\./, "escape"], [/"/, "string", { pop: true }], [/\$[A-Za-z_]\w*/, "variable"], [/[^"\\$]+|\$/, "string"]],
    single: [[/\\['\\]/, "escape"], [/'/, "string", { pop: true }], [/[^'\\]+|\\/, "string"]],
    heredocStart: [[/$/, null, { set: "heredoc", data: (m, tag) => tag }]],
    heredoc: (tag) => [[new RegExp(`^\\s*${escapeRegExp(tag ?? "")}\\b`), "meta", { pop: true }], [/\$[A-Za-z_]\w*/, "variable"], [/[^$]+|\$/, "string"]],
  },
};
const PHP_OPEN = [/<\?(?:php\b|=)/, "meta", { embed: "php-code" }];
const php = markup();
for (const [name, state] of Object.entries(php.states)) {
  php.states[name] = typeof state === "function" ? (value) => [PHP_OPEN, ...state(value)] : [PHP_OPEN, ...state];
}

export default {
  ...clike,
  ...data,
  ...script,
  css: stylesheet(false),
  scss: stylesheet(true),
  html: markup(),
  xml: markup({ html: false }),
  svg: markup(),
  handlebars,
  hbs: handlebars,
  markdown,
  php,
  "php-code": phpCode,
};
