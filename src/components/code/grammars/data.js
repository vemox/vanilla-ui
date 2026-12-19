/** JSON, YAML, TOML and SQL. */
import { identifier, words } from "../tokenizer.js";

const NUMBER = /[+-]?(?:0x[\da-fA-F_]+|0o[0-7_]+|0b[01_]+|(?:\d[\d_]*)(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)\b/;
const blockComment = [[/\*\//, "comment", { pop: true }], [/[^*]+|\*/, "comment"]];

const json = {
  states: {
    root: [
      [/\/\/.*/, "comment"],
      [/\/\*/, "comment", { push: "comment" }],
      [/"(?:\\.|[^"\\])*"(?=\s*:)/, "property"],
      [/"(?:\\.|[^"\\])*"?/, "string"],
      [/-?(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|Infinity|NaN)\b/, "number"],
      [/\b(?:true|false|null)\b/, "constant"],
      [/[{}[\],:]/, "punctuation"],
      [/[A-Za-z_$][\w$]*(?=\s*:)/, "property"],
      [/'(?:\\.|[^'\\])*'?/, "string"],
      [/\w+/, "invalid"],
    ],
    comment: blockComment,
  },
};

const yaml = {
  states: {
    root: [
      [/#.*/, "comment"],
      [/^(?:---|\.\.\.)(?=\s|$)/, "meta"],
      [/^%.*/, "meta"],
      [/(^\s*(?:-\s+)*)("(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^\s#'"[\]{},&*!|>-][^#:]*?|-(?=\S)[^#:]*?)(\s*)(:)(?=\s|$)/, [null, "property", null, "punctuation"]],
      [/^(\s*)(-)(?=\s|$)/, [null, "punctuation"]],
      [/([|>])([+-]?\d*[+-]?)(?=\s*(?:#.*)?$)/, ["operator", "operator"], { push: "blockStart" }],
      [/[&*][^\s[\]{},]+/, "variable"],
      [/!\S*/, "meta"],
      [/"/, "string", { push: "double" }],
      [/'/, "string", { push: "single" }],
      [/(?:true|false|null|yes|no|on|off|~)(?=\s*(?:[,\]}#]|$))/i, "constant"],
      [/\d{4}-\d\d-\d\d(?:[T ][\d:.+Z-]+)?/, "number"],
      [/[+-]?(?:\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|0x[\da-fA-F]+|\.inf|\.nan)(?=\s*(?:[,\]}#]|$))/, "number"],
      [/[[\]{},:-]/, "punctuation"],
      [/[^\s#[\]{},:'"&*!|>]+/, "string"],
    ],
    double: [[/\\./, "escape"], [/"/, "string", { pop: true }], [/[^"\\]+/, "string"]],
    single: [[/''/, "escape"], [/'/, "string", { pop: true }], [/[^']+/, "string"]],
    // a block scalar lasts while lines are indented further than the line that opened it
    blockStart: [[/#.*/, "comment"], [/\s+/, null], [/$/, null, { set: "blockFirst" }]],
    blockFirst: [[/^(\s+)\S.*/, "string", { set: "block", data: (m) => String(m[1].length) }], [/^(?=\S)/, null, { pop: true }], [/.+/, "string"]],
    block: (indent) => [[new RegExp(`^ {${indent ?? 1},}.*`), "string"], [/^\s+$/, "string"], [/^(?=\s*\S)/, null, { pop: true }]],
  },
};

const toml = {
  states: {
    root: [
      [/#.*/, "comment"],
      [/(^\s*)(\[\[?)([^\]]*)(\]\]?)/, [null, "punctuation", "type", "punctuation"]],
      [/(?:"(?:\\.|[^"\\])*"|'[^']*'|[\w-]+)(?=\s*(?:\.\s*[\w"'-]+\s*)*=)/, "property"],
      [/"""/, "string", { push: "triple" }],
      [/'''/, "string", { push: "literal" }],
      [/"(?:\\.|[^"\\])*"?/, "string"],
      [/'[^']*'?/, "string"],
      [/\d{4}-\d\d-\d\d(?:[T ][\d:.+Z-]+)?|\d\d:\d\d:\d\d(?:\.\d+)?/, "number"],
      [NUMBER, "number"],
      [/\b(?:true|false|inf|nan)\b/, "constant"],
      [/=/, "operator"],
      [/[[\]{},.]/, "punctuation"],
      [/[\w-]+/, "property"],
    ],
    triple: [[/\\./, "escape"], [/"""/, "string", { pop: true }], [/[^"\\]+|"/, "string"]],
    literal: [[/'''/, "string", { pop: true }], [/[^']+|'/, "string"]],
  },
};

const sqlWord = identifier({
  caseless: true,
  capitalTypes: false,
  upperConstants: false,
  keywords: words("add all alter analyze and any as asc begin between by cascade case check collate column commit conflict constraint create cross current cursor database declare default deferrable delete desc distinct do drop each else end except exists explain fetch filter first following for foreign from full function grant group having if ilike in index inner insert intersect into is isnull join key last lateral left like limit materialized natural not notnull nulls offset on only or order outer over partition preceding primary procedure range recursive references release rename replace restrict returning returns revoke right rollback row rows savepoint schema select sequence set show table temp temporary then to transaction trigger truncate unbounded union unique update using vacuum values view when where window with language"),
  types: words("bigint bigserial bit blob boolean bool bytea char character date datetime decimal double enum float int integer interval json jsonb money numeric precision real serial smallint text time timestamp timestamptz tinyint uuid varchar varying xml"),
  constants: words("true false null unknown current_date current_time current_timestamp"),
});

const sql = {
  states: {
    root: [
      [/--.*/, "comment"],
      [/\/\*/, "comment", { push: "comment" }],
      [/'/, "string", { push: "single" }],
      [/\$([A-Za-z_]\w*)?\$/, "string", { push: "dollar", data: (m) => m[1] ?? "" }],
      [/"(?:""|[^"])*"?|`[^`]*`?/, "variable"],
      [NUMBER, "number"],
      [/[:@$]\w+|\?/, "variable"],
      [/[A-Za-z_]\w*/, sqlWord],
      [/[+\-*/%=<>!|&^~]+|::/, "operator"],
      [/[(),;.[\]]/, "punctuation"],
    ],
    comment: blockComment,
    single: [[/''/, "escape"], [/'/, "string", { pop: true }], [/[^']+/, "string"]],
    dollar: (tag) => [[new RegExp(`\\$${tag ?? ""}\\$`), "string", { pop: true }], [/[^$]+|\$/, "string"]],
  },
};

export default { json, yaml, toml, sql };
