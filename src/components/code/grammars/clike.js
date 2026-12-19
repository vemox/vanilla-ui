/** Rust, Go, the JavaScript family, Java, C, C++, C# and Zig. */
import { escapeRegExp, identifier, words } from "../tokenizer.js";

const NUMBER = /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*(?:\.(?!\.)[\d_]*)?(?:[eE][+-]?\d+)?)(?:[iu](?:8|16|32|64|128|size)|f32|f64|[uUlLfFdDmMn]{1,3})?\b/;
const OPERATOR = /[+\-*/%=<>!&|^~?:]+|\.\.\.?=?|@/;
const PUNCT = /[{}()[\];,.]/;
const ESCAPE = /\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|U[\da-fA-F]{8}|[0-7]{1,3}|.)/;

/** A quoted string that ends at its quote, or at the end of the line. */
const quoted = (quote) => [[ESCAPE, "escape"], [new RegExp(quote), "string", { pop: true }], [new RegExp(`[^\\\\${quote}]+`), "string"], [/$/, null, { pop: true }]];
/** The same, but running over several lines. */
const multiline = (end) => [[ESCAPE, "escape"], [new RegExp(end), "string", { pop: true }], [/./, "string"]];

const comment = (nested) => [
  [/\*\//, "comment", { pop: true }],
  ...(nested ? [[/\/\*/, "comment", { push: "comment" }]] : []),
  [/[^*/]+|[*/]/, "comment"],
];

const COMMENTS = [
  [/\/\/.*/, "comment"],
  [/\/\*/, "comment", { push: "comment" }],
];

function grammar({ keywords, types = "", constants = "true false null", builtins = "", before = [], extra = {}, nested = false, name = /[A-Za-z_]\w*/, ...options }) {
  const word = identifier({ keywords: words(keywords), types: words(types), constants: words(constants), builtins: words(builtins), ...options });
  return {
    states: {
      root: [
        ...before,
        ...COMMENTS,
        [/"/, "string", { push: "double" }],
        [/'(?:\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|.)|[^\\'\n])'/, "string"],
        [NUMBER, "number"],
        [name, word],
        [OPERATOR, "operator"],
        [PUNCT, "punctuation"],
      ],
      double: quoted('"'),
      comment: comment(nested),
      ...extra,
    },
  };
}

const rust = grammar({
  nested: true,
  keywords: "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self static struct super trait type unsafe use where while union macro_rules yield",
  types: "i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Self",
  constants: "true false None Some Ok Err",
  before: [
    [/#!?\[/, "meta", { push: "attribute" }],
    [/(?:b|c)?r(#*)"/, "string", { push: "raw", data: (m) => m[1] }],
    [/[bc]?"/, "string", { push: "multi" }],
    [/b?'(?:\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|.)|[^\\'\n])'/, "string"],
    [/'[A-Za-z_]\w*/, "variable"],
    [/(fn)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "function"]],
    [/(struct|enum|trait|type|union|impl)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "type"]],
    [/[A-Za-z_]\w*!(?=\s*[([{])/, "function"],
    [/r#[A-Za-z_]\w*/, null],
  ],
  extra: {
    multi: multiline('"'),
    raw: (hashes) => [[new RegExp(`"${escapeRegExp(hashes ?? "")}`), "string", { pop: true }], [/[^"]+|"/, "string"]],
    attribute: [[/\]/, "meta", { pop: true }], [/\[/, "meta", { push: "attribute" }], [/"(?:\\.|[^"\\])*"/, "string"], [/[^[\]"]+/, "meta"]],
  },
});

const go = grammar({
  keywords: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var",
  types: "bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable",
  constants: "true false nil iota",
  builtins: "append cap clear close complex copy delete imag len make max min new panic print println real recover",
  upperConstants: false,
  before: [
    [/`/, "string", { push: "backtick" }],
    [/(func)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "function"]],
    [/(func)(\s*)(\()/, ["keyword", null, "punctuation"]],
    [/(type)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "type"]],
  ],
  extra: { backtick: [[/`/, "string", { pop: true }], [/[^`]+/, "string"]] },
});

const JS_KEYWORDS = "as async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield";
const TS_KEYWORDS = `${JS_KEYWORDS} abstract accessor asserts declare enum implements infer interface is keyof module namespace override private protected public readonly require satisfies type unique out`;
const JS_BUILTINS = "console window document globalThis Math JSON Object Array Promise Map Set WeakMap WeakSet Symbol Reflect Proxy Intl Number String Boolean Date RegExp Error";
// where an expression may start: a "/" there is a regular expression and a "<" there is an element
const BEFORE_EXPRESSION = "(?<=(?:^|[=(,:?&|!{};\\[+\\-*%~^>]|\\breturn|\\byield|\\bdefault|\\bcase|\\btypeof)\\s*)";

function javascript({ typescript = false, jsx = false }) {
  const word = identifier({
    keywords: words(typescript ? TS_KEYWORDS : JS_KEYWORDS),
    types: words(typescript ? "any bigint boolean never number object string symbol unknown void" : ""),
    constants: words("true false null undefined NaN Infinity"),
    builtins: words(JS_BUILTINS),
  });
  const element = jsx
    ? [
      [new RegExp(`${BEFORE_EXPRESSION}<>`), "tag", { push: "children" }],
      [new RegExp(`${BEFORE_EXPRESSION}(<)([A-Za-z][\\w.:-]*)(?=[\\s/>{]|$)`), ["punctuation", "tag"], { push: "element" }],
    ]
    : [];
  const code = [
    ...element,
    ...COMMENTS,
    [/"/, "string", { push: "double" }],
    [/'/, "string", { push: "single" }],
    [/`/, "string", { push: "template" }],
    [new RegExp(`${BEFORE_EXPRESSION}/(?![/*])(?:\\\\.|\\[(?:\\\\.|[^\\]\\\\])*\\]|[^/\\\\\\[])+/[dgimsuvy]*`), "regexp"],
    [/@[A-Za-z_$][\w$]*/, "meta"],
    [NUMBER, "number"],
    [/(function)(\s*\*?\s*)([A-Za-z_$][\w$]*)/, ["keyword", "operator", "function"]],
    [/(class|interface|enum)(\s+)([A-Za-z_$][\w$]*)/, ["keyword", null, "type"]],
    [/\.(?=\s*[A-Za-z_$#])/, "punctuation", { push: "member" }],
    [/#?[A-Za-z_$][\w$]*(?=\s*\??:(?!:))/, (m) => (m[0] === "default" ? "keyword" : "property")],
    [/#?[A-Za-z_$][\w$]*/, word],
    [OPERATOR, "operator"],
  ];
  return {
    states: {
      root: [...code, [PUNCT, "punctuation"]],
      // inside ${ } and inside { } of an element: braces are counted so the right one closes it
      block: [[/\{/, "punctuation", { push: "block" }], [/\}/, "punctuation", { pop: true }], ...code, [PUNCT, "punctuation"]],
      member: [[/\s+/, null], [/#?[A-Za-z_$][\w$]*(?=\s*(?:\(|\?\.\())/, "function", { pop: true }], [/#?[A-Za-z_$][\w$]*/, "property", { pop: true }], [/(?=.)/, null, { pop: true }], [/$/, null, { pop: true }]],
      double: quoted('"'),
      single: quoted("'"),
      template: [[ESCAPE, "escape"], [/\$\{/, "punctuation", { push: "block" }], [/`/, "string", { pop: true }], [/[^\\`$]+|\$/, "string"]],
      comment: comment(false),
      element: [
        [/\/>/, "punctuation", { pop: true }],
        [/>/, "punctuation", { set: "children" }],
        [/\{/, "punctuation", { push: "block" }],
        [/"[^"]*"|'[^']*'/, "string"],
        [/[A-Za-z_][\w:.-]*/, "attr"],
        [/=/, "operator"],
        ...COMMENTS,
        [/[<>]/, "punctuation"],
      ],
      children: [
        [/(<\/)([\w.:-]*)(\s*>)/, ["punctuation", "tag", "punctuation"], { pop: true }],
        [/<>/, "tag", { push: "children" }],
        [/(<)([A-Za-z][\w.:-]*)/, ["punctuation", "tag"], { push: "element" }],
        [/\{/, "punctuation", { push: "block" }],
        [/&#?\w+;/, "escape"],
        [/[^<{&]+|./, null],
      ],
    },
  };
}

const java = grammar({
  keywords: "abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package permits private protected public record return sealed static strictfp super switch synchronized this throw throws transient try var volatile while yield",
  types: "boolean byte char double float int long short void String Integer Object List Map",
  before: [[/"""/, "string", { push: "triple" }], [/@[A-Za-z_][\w.]*/, "meta"]],
  extra: { triple: multiline('"""') },
});

const C_KEYWORDS = "auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Alignas _Alignof _Atomic _Generic _Noreturn _Static_assert _Thread_local";
const C_TYPES = "void char short int long float double signed unsigned bool _Bool size_t ssize_t ptrdiff_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t uintptr_t FILE";
const PREPROCESSOR = [
  [/(^\s*#\s*include)(\s*)(<[^>]*>|"[^"]*")/, ["meta", null, "string"]],
  [/^\s*#\s*[a-z]+/, "meta"],
];
const c = grammar({ keywords: C_KEYWORDS, types: C_TYPES, constants: "true false NULL", before: PREPROCESSOR });
const cpp = grammar({
  keywords: `${C_KEYWORDS} alignas alignof catch class co_await co_return co_yield concept consteval constexpr constinit const_cast decltype delete dynamic_cast explicit export final friend mutable namespace new noexcept operator override private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw try typeid typename using virtual`,
  types: `${C_TYPES} auto char8_t char16_t char32_t wchar_t string vector map`,
  constants: "true false NULL nullptr",
  before: [
    ...PREPROCESSOR,
    [/(?:u8|[uUL])?R"([^\s()\\]{0,16})\(/, "string", { push: "raw", data: (m) => m[1] }],
  ],
  extra: { raw: (mark) => [[new RegExp(`\\)${escapeRegExp(mark ?? "")}"`), "string", { pop: true }], [/[^)]+|\)/, "string"]] },
});

const csharp = grammar({
  keywords: "abstract add alias as async await base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach from get global goto group if implicit in init interface internal is join let lock namespace new on operator orderby out override params partial private protected public readonly record ref remove required return sealed select set sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using value var virtual volatile when where while with yield",
  types: "bool byte sbyte char decimal double float int uint long ulong short ushort object string void dynamic nint nuint",
  before: [
    [/\$*"{3,}/, "string", { push: "raw", data: (m) => m[0].replace(/^\$*/, "") }],
    [/(?:\$@|@\$|@)"/, "string", { push: "verbatim" }],
    [/^\s*#\s*[a-z]+/, "meta"],
  ],
  extra: {
    raw: (quotes) => [[new RegExp(quotes ?? '"""'), "string", { pop: true }], [/[^"]+|"/, "string"]],
    verbatim: [[/""/, "escape"], [/"/, "string", { pop: true }], [/[^"]+/, "string"]],
  },
});

const zig = grammar({
  keywords: "addrspace align allowzero and anyframe anytype asm async await break callconv catch comptime const continue defer else enum errdefer error export extern fn for if inline linksection noalias noinline nosuspend opaque or orelse packed pub resume return struct suspend switch test threadlocal try union unreachable usingnamespace var volatile while",
  types: "i8 u8 i16 u16 i32 u32 i64 u64 i128 u128 isize usize f16 f32 f64 f80 f128 bool void noreturn type anyerror comptime_int comptime_float c_int c_uint c_char",
  constants: "true false null undefined",
  before: [
    [/\\\\.*/, "string"],
    [/@[A-Za-z_]\w*/, "builtin"],
    [/(fn)(\s+)([A-Za-z_]\w*)/, ["keyword", null, "function"]],
  ],
});

export default {
  rust, go, java, c, cpp, csharp, zig,
  javascript: javascript({}),
  typescript: javascript({ typescript: true }),
  jsx: javascript({ jsx: true }),
  tsx: javascript({ typescript: true, jsx: true }),
};
