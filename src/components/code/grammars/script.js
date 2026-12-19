/** Bash, terminal sessions, Python and Ruby. */
import { escapeRegExp, identifier, words } from "../tokenizer.js";

const heredoc = (indented) => (tag) => [[new RegExp(`^${indented ? "\\s*" : "\\t*"}${escapeRegExp(tag ?? "")}\\s*$`), "meta", { pop: true }], [/.+/, "string"]];

const bashWord = identifier({
  capitalTypes: false,
  upperConstants: false,
  calls: false,
  keywords: words("if then else elif fi for while until do done case esac function in select time coproc"),
  builtins: words("alias bg bind break builtin cd command compgen complete continue declare dirs disown echo enable eval exec exit export false fc fg getopts hash help history jobs kill let local logout mapfile popd printf pushd pwd read readarray readonly return set shift shopt source suspend test times trap true type typeset ulimit umask unalias unset wait cat chmod chown cp curl cut diff find grep head ln ls mkdir mv rm rmdir sed sort tail tar tee touch tr uniq wc wget xargs awk git npm npx node cargo docker make sudo apt brew pip python"),
});

const bashCode = [
  [/(?<=^|\s)#.*/, "comment"],
  [/<<</, "operator"],
  [/<<-?\s*(["']?)([A-Za-z_]\w*)\1/, "meta", { push: "heredocStart", data: (m) => m[2] }],
  [/\\./, "escape"],
  [/'/, "string", { push: "single" }],
  [/\$'(?:\\.|[^'\\])*'?/, "string"],
  [/"/, "string", { push: "double" }],
  [/\$\(\(|\$\(/, "punctuation", { push: "paren" }],
  [/\$\{[^}]*\}?|\$[A-Za-z_]\w*|\$[\d@#?$!*-]/, "variable"],
  [/[A-Za-z_]\w*(?=\+?=)/, "variable"],
  [/--?[A-Za-z][\w-]*(?=[\s=]|$)/, "attr"],
  [/\d+(?=[\s;)<>|&]|$)/, "number"],
  [/[A-Za-z_][\w-]*(?=\s*\(\s*\))/, "function"],
  [/[A-Za-z_][\w.-]*/, bashWord],
  [/&&|\|\||;;|[|&;<>=!]+/, "operator"],
  [/[()[\]{}]/, "punctuation"],
];

const bash = {
  states: {
    root: bashCode,
    paren: [[/\)\)?/, "punctuation", { pop: true }], [/\(/, "punctuation", { push: "paren" }], ...bashCode],
    single: [[/'/, "string", { pop: true }], [/[^']+/, "string"]],
    double: [[/\\./, "escape"], [/"/, "string", { pop: true }], [/\$\(/, "punctuation", { push: "paren" }], [/\$\{[^}]*\}?|\$[A-Za-z_]\w*|\$[\d@#?$!*-]/, "variable"], [/[^"\\$]+|\$/, "string"]],
    heredocStart: [[/$/, null, { set: "heredoc", data: (m, tag) => tag }], ...bashCode],
    heredoc: heredoc(false),
  },
};

// a session: lines that start with a prompt are commands, everything else is output
const shell = {
  states: {
    root: [
      [/^([\w.@:~/-]*[$#>]\s)/, "meta", { embed: "bash", end: /$(?!.)/ }],
      [/.+/, null],
    ],
  },
};

const PY_KEYWORDS = "and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield type";
const pyWord = identifier({
  keywords: words(PY_KEYWORDS),
  constants: words("True False None NotImplemented Ellipsis"),
  builtins: words("abs aiter all anext any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip self cls"),
});
const PY_ESCAPE = /\\(?:x[\da-fA-F]{2}|u[\da-fA-F]{4}|U[\da-fA-F]{8}|N\{[^}]*\}|[0-7]{1,3}|.)/;
const pyCode = [
  [/#.*/, "comment"],
  [/(?:[rR][fF]|[fF][rR]?)("""|''')/, "string", { push: "fTriple", data: (m) => m[1] }],
  [/(?:[rR][bB]?|[bB][rR]?|[uU])?("""|''')/, "string", { push: "triple", data: (m) => m[1] }],
  [/(?:[rR][fF]|[fF][rR]?)(["'])/, "string", { push: "fString", data: (m) => m[1] }],
  [/(?:[rR][bB]?|[bB][rR]?|[uU])?(["'])/, "string", { push: "string", data: (m) => m[1] }],
  [/^\s*@[\w.]+/, "meta"],
  [/(def)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "function"]],
  [/(class)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "type"]],
  [/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?[jJ]?)\b/, "number"],
  [/[A-Za-z_]\w*/, pyWord],
  [/->|:=|\*\*|\/\/|<<|>>|[+\-*/%=<>!&|^~]=?/, "operator"],
  [/[()[\]{}:;,.]/, "punctuation"],
];
const interpolation = [[/\{\{|\}\}/, "escape"], [/\{/, "punctuation", { push: "expression" }]];
const python = {
  states: {
    root: pyCode,
    expression: [[/\}/, "punctuation", { pop: true }], [/\{/, "punctuation", { push: "expression" }], [/![rsa](?=[}:])|:[^{}"']*(?=\})/, "meta"], ...pyCode],
    string: (quote) => [[PY_ESCAPE, "escape"], [new RegExp(quote ?? '"'), "string", { pop: true }], [new RegExp(`[^\\\\${quote}]+`), "string"], [/$/, null, { pop: true }]],
    fString: (quote) => [...interpolation, [PY_ESCAPE, "escape"], [new RegExp(quote ?? '"'), "string", { pop: true }], [new RegExp(`[^\\\\${quote}{}]+|\\}`), "string"], [/$/, null, { pop: true }]],
    triple: (quote) => [[PY_ESCAPE, "escape"], [new RegExp(quote ?? '"""'), "string", { pop: true }], [/[^\\"']+|["']/, "string"]],
    fTriple: (quote) => [...interpolation, [PY_ESCAPE, "escape"], [new RegExp(quote ?? '"""'), "string", { pop: true }], [/[^\\"'{}]+|["'}]/, "string"]],
  },
};

const rubyWord = identifier({
  upperConstants: true,
  keywords: words("BEGIN END alias and begin break case class def defined? do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield"),
  constants: words("true false nil"),
  builtins: words("attr_accessor attr_reader attr_writer include extend require require_relative puts print p raise lambda proc loop new"),
});
const rubyCode = [
  [/^=begin\b.*/, "comment", { push: "doc" }],
  [/#.*/, "comment"],
  [/<<[~-]?(["']?)([A-Z_]\w*)\1/, "meta", { push: "heredocStart", data: (m) => m[2] }],
  [/"/, "string", { push: "double" }],
  [/'(?:\\.|[^'\\])*'?/, "string"],
  [/`(?:\\.|[^`\\])*`?/, "string"],
  [/%[qQwWiI]?\[[^\]]*\]?|%[qQwWiI]?\([^)]*\)?|%[qQwWiI]?\{[^}]*\}?/, "string"],
  [/(?<=(?:^|[=(,!&|?:]|\b(?:if|when|unless|and|or))\s*)\/(?!\s)(?:\\.|[^/\\])+\/[imxo]*/, "regexp"],
  [/:(?:[A-Za-z_]\w*[?!]?|"(?:\\.|[^"\\])*")/, "constant"],
  [/[A-Za-z_]\w*[?!]?:(?!:)/, "property"],
  [/@@?[A-Za-z_]\w*|\$[A-Za-z_]\w*|\$[~&\d]/, "variable"],
  [/(def)(\s+)((?:self\.)?[A-Za-z_]\w*[?!=]?)/, ["keyword", null, "function"]],
  [/(class|module)(\s+)([A-Z]\w*(?:::[A-Z]\w*)*)/, ["keyword", null, "type"]],
  [/\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?/, "number"],
  [/[A-Za-z_]\w*[?!]?/, rubyWord],
  [/[+\-*/%=<>!&|^~]+|\.\.\.?/, "operator"],
  [/[()[\]{}:;,.?]/, "punctuation"],
];
const ruby = {
  states: {
    root: rubyCode,
    interpolation: [[/\}/, "punctuation", { pop: true }], [/\{/, "punctuation", { push: "interpolation" }], ...rubyCode],
    double: [[/\\./, "escape"], [/#\{/, "punctuation", { push: "interpolation" }], [/"/, "string", { pop: true }], [/[^"\\#]+|#/, "string"]],
    doc: [[/^=end\b.*/, "comment", { pop: true }], [/.+/, "comment"]],
    heredocStart: [[/$/, null, { set: "heredoc", data: (m, tag) => tag }], ...rubyCode],
    heredoc: heredoc(true),
  },
};

export default { bash, shell, python, ruby };
