import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";
import * as ops from "../src/components/code/commands.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); });

/** Tokens of a snippet as [type, text] pairs, plain text left out. */
async function typed(code, language) {
  const lines = code.split("\n");
  const tokens = await ui.tokenize(code, language);
  return tokens.flatMap((list, i) => list.map(([from, type], k) => [type, lines[i].slice(from, list[k + 1]?.[0] ?? lines[i].length)])).filter(([type]) => type);
}

const SAMPLES = {
  rust: ['fn main() { let s = r#"a "q""#; /* /* x */ y */ }', [["keyword", "fn"], ["function", "main"], ["string", 'r#"a "q""#'], ["comment", "/* /* x */ y */"]]],
  go: ["func (s *S) Run() {\n x := `raw\nend` }", [["keyword", "func"], ["function", "Run"], ["string", "`raw"], ["string", "end`"]]],
  javascript: ["const r = /a[/]b/g, n = 4 / 2; // c", [["keyword", "const"], ["regexp", "/a[/]b/g"], ["number", "4"], ["operator", "/"], ["comment", "// c"]]],
  typescript: ["interface A { id?: number }", [["keyword", "interface"], ["type", "A"], ["property", "id"], ["type", "number"]]],
  jsx: ["const a = <b c=\"d\">{e}</b>;", [["tag", "b"], ["attr", "c"], ["string", '"d"']]],
  tsx: ["const f = (x: string) => <Item key={x} />;", [["type", "string"], ["tag", "Item"], ["attr", "key"]]],
  json: ['{"a": [1, true]}', [["property", '"a"'], ["number", "1"], ["constant", "true"]]],
  css: [".a { color: #fff; }", [["type", ".a"], ["property", "color"], ["number", "#fff"]]],
  scss: ["$a: 1px;\n.b { &:hover {} }", [["variable", "$a"], ["number", "1px"], ["keyword", ":hover"]]],
  html: ["<p class=a>&amp;</p>\n<script>let a</script>\n<style>a{}</style>", [["tag", "p"], ["attr", "class"], ["escape", "&amp;"], ["keyword", "let"], ["tag", "a"]]],
  xml: ["<?xml version=\"1.0\"?>\n<a b='c'/>", [["meta", "<?xml version=\"1.0\"?>"], ["tag", "a"], ["string", "'c'"]]],
  svg: ["<svg viewBox=\"0 0 1 1\"><!-- c --></svg>", [["tag", "svg"], ["attr", "viewBox"], ["comment", "<!-- c -->"]]],
  handlebars: ['<a href="{{url}}">{{#if a}}{{/if}}</a>', [["variable", "url"], ["keyword", "#if"], ["keyword", "/if"]]],
  hbs: ["{{!-- note --}} {{> partial}}", [["comment", "{{!-- note --}}"], ["keyword", ">"]]],
  markdown: ["# Title\n```js\nlet a\n```\n**b** [c](d)", [["heading", "# Title"], ["keyword", "let"], ["strong", "**b**"], ["link", "d"]]],
  yaml: ["a: true # c\nrun: |\n  text\nb: 2", [["property", "a"], ["constant", "true"], ["comment", "# c"], ["string", "  text"], ["number", "2"]]],
  toml: ['[t]\nk = "v"', [["type", "t"], ["property", "k"], ["string", '"v"']]],
  sql: ["select count(*) from t -- c", [["keyword", "select"], ["function", "count"], ["keyword", "from"], ["comment", "-- c"]]],
  bash: ["cat <<EOF\n$A\nEOF\necho \"$1\"", [["builtin", "cat"], ["meta", "<<EOF"], ["string", "$A"], ["builtin", "echo"], ["variable", "$1"]]],
  shell: ["$ npm i\nadded 1 package", [["meta", "$ "], ["builtin", "npm"]]],
  python: ["def f():\n    return f\"{x}\" + '''\na''' # c", [["keyword", "def"], ["function", "f"], ["string", "a'''"], ["comment", "# c"]]],
  java: ["@Override public void x() {}", [["meta", "@Override"], ["keyword", "public"], ["type", "void"], ["function", "x"]]],
  c: ["#include <stdio.h>\nint main(void);", [["meta", "#include"], ["string", "<stdio.h>"], ["type", "int"]]],
  cpp: ['auto s = R"(a)b)"; nullptr', [["string", 'R"(a)b)"'], ["constant", "nullptr"]]],
  csharp: ['var s = @"a ""b""";', [["keyword", "var"], ["escape", '""']]],
  php: ['<p><?php echo "a $b"; ?></p>', [["meta", "<?php"], ["keyword", "echo"], ["variable", "$b"], ["meta", "?>"], ["tag", "p"]]],
  ruby: ["def a?(x) = \"#{x}\" # c\n:sym", [["keyword", "def"], ["function", "a?"], ["comment", "# c"], ["constant", ":sym"]]],
  zig: ['pub fn main() void { @import("std"); }', [["keyword", "pub"], ["function", "main"], ["builtin", "@import"]]],
};

describe("highlighting", () => {
  it("every required language is registered, with a stated support level", () => {
    const ids = ui.listLanguages().map((l) => l.id);
    for (const id of [...Object.keys(SAMPLES), "text"]) expect(ids).toContain(id);
    expect(ui.listLanguages().every((l) => ["full", "partial", "plain"].includes(l.support))).toBe(true);
    expect([ui.getLanguage("RS").id, ui.getLanguage("yml").id, ui.getLanguage("c#").id, ui.getLanguage("nope").id]).toEqual(["rust", "yaml", "csharp", "text"]);
  });

  it.each(Object.entries(SAMPLES))("%s", async (language, [code, expected]) => {
    const found = await typed(code, language);
    for (const pair of expected) expect(found).toContainEqual(pair);
  });

  it("tokens cover every character once, whatever the input", async () => {
    const junk = "\"'`/*{{<!--<script>${#[\\ é😀 )]}>\n\t<?php <<EOF r#\"\n\"\"\" ''' */ -->";
    for (const language of ui.listLanguages()) {
      const tokens = await ui.tokenize(junk, language.id);
      junk.split("\n").forEach((line, i) => {
        const starts = tokens[i].map((t) => t[0]);
        expect(starts, language.id).toEqual([...new Set(starts)].sort((a, b) => a - b));
        if (line) expect(starts[0], language.id).toBe(0);
        expect(starts.every((s) => s < Math.max(1, line.length)), language.id).toBe(true);
      });
    }
  });

  it("very long lines are left plain instead of freezing", async () => {
    const tokens = await ui.tokenize(`const a = "${"x".repeat(20000)}";`, "js");
    expect(tokens[0]).toEqual([[0, null]]);
  });

  it("applications can register a language, loaded once on first use", async () => {
    const load = vi.fn(async () => ({ states: { root: [[/\d+/, "number"]] } }));
    ui.registerLanguage("digits", { label: "Digits", aliases: ["dg"], load });
    await ui.tokenize("1", "dg");
    expect(await ui.tokenize("a1", "digits")).toEqual([[[0, null], [1, "number"]]]);
    expect(load).toHaveBeenCalledTimes(1);
    let fail = true;
    ui.registerLanguage("flaky", { load: async () => { if (fail) throw new Error("offline"); return { states: { root: [] } }; } });
    await expect(ui.loadLanguage("flaky")).rejects.toThrow("offline");
    fail = false;
    await expect(ui.loadLanguage("flaky")).resolves.toBeTruthy();
  });
});

const run = (text, edit) => (edit ? text.slice(0, edit.from) + edit.insert + text.slice(edit.to) : text);

describe("text commands", () => {
  const settings = { unit: "  ", tabSize: 2 };
  it("indents, outdents and comments whole lines", () => {
    const text = "a\n  b\nc";
    expect(run(text, ops.indent(text, 0, 5, settings))).toBe("  a\n    b\nc");
    expect(run(text, ops.outdent(text, 0, 7, settings))).toBe("a\nb\nc");
    const commented = run(text, ops.toggleComment(text, 0, 7, { lineComment: "//" }));
    expect(commented).toBe("// a\n//   b\n// c");
    expect(run(commented, ops.toggleComment(commented, 0, commented.length, { lineComment: "//" }))).toBe(text);
    expect(run("<b>", ops.toggleComment("<b>", 0, 0, { blockComment: ["<!--", "-->"] }))).toBe("<!-- <b> -->");
    expect(run("a", ops.indent("a", 1, 1, settings))).toBe("a ");
  });
  it("moves and duplicates lines and stops at the edges", () => {
    expect(run("a\nb\nc", ops.moveLines("a\nb\nc", 2, 2, -1))).toBe("b\na\nc");
    expect(run("a\nb\nc", ops.moveLines("a\nb\nc", 2, 2, 1))).toBe("a\nc\nb");
    expect(ops.moveLines("a", 0, 0, -1)).toBeNull();
    expect(ops.moveLines("a", 0, 0, 1)).toBeNull();
    expect(run("a\nb", ops.duplicateLines("a\nb", 0, 0, 1))).toBe("a\na\nb");
  });
  it("continues indentation and handles bracket and quote pairs", () => {
    expect(run("  if {}", ops.newline("  if {}", 6, 6, settings))).toBe("  if {\n    \n  }");
    expect(run("def a():", ops.newline("def a():", 8, 8, { ...settings, colonIndents: true }))).toBe("def a():\n  ");
    expect(run("f", ops.typePair("f", 1, 1, "(", settings))).toBe("f()");
    expect(ops.typePair("don", 3, 3, "'", settings)).toBeNull();
    expect(run("ab", ops.typePair("ab", 0, 2, '"', settings))).toBe('"ab"');
    expect(ops.typePair("()", 1, 1, ")", settings)).toMatchObject({ insert: "", start: 2 });
    expect(run("{\n    ", ops.typePair("{\n    ", 6, 6, "}", settings))).toBe("{\n  }");
    expect(run("()", ops.deletePair("()", 1, 1))).toBe("");
  });
  it("finds with options and reports a bad pattern", () => {
    const find = (q, o) => ops.findMatches("Ab ab abc a.b", q, o).matches.map((m) => m.from);
    expect(find("ab")).toEqual([0, 3, 6]);
    expect(find("ab", { caseSensitive: true })).toEqual([3, 6]);
    expect(find("ab", { wholeWord: true })).toEqual([0, 3]);
    expect(find("a.b")).toEqual([10]);
    expect(find("a.b", { regex: true })).toEqual([10]);
    expect(ops.findMatches("a", "(", { regex: true }).error).toBe(true);
    expect(find("x*", { regex: true })).toEqual([]);
    expect(ops.expandReplacement("$2-$1 $& $$ $9", ["ab", "a", "b"])).toBe("b-a ab $ $9");
  });
  it("matches brackets outside strings and finds fold ranges", async () => {
    const lines = ['fn a() {', '  let s = "}";', "  if x {", "  }", "}"];
    const tokens = await ui.tokenize(lines.join("\n"), "rust");
    expect(ops.matchBracket(lines, tokens, 0, 7)).toEqual([4, 0]);
    expect(ops.matchBracket(lines, tokens, 1, 11)).toBeNull();
    expect([...ops.foldRanges(lines, tokens, "brackets")]).toEqual([[0, 3]]);
    expect([...ops.foldRanges(["a:", "  b:", "    c", "", "d"], [], "indent")]).toEqual([[1, 2], [0, 2]]);
    expect([...ops.foldRanges(["# a", "x", "## b", "y", "# c"], [], "markdown")]).toEqual([[2, 3], [0, 3]]);
  });
});

describe("CodeEditor", () => {
  const create = (options = {}) => mount(ui.CodeEditor({ label: "Source", language: "js", ...options }));
  const area = (editor) => editor.querySelector("textarea");
  const press = (editor, key, init = {}) => area(editor).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  const write = (editor, value, caret = value.length) => { const input = area(editor); input.value = value; input.setSelectionRange(caret, caret); input.dispatchEvent(new Event("input", { bubbles: true })); };

  it("is labelled, renders numbered highlighted lines and keeps the text as text", async () => {
    const editor = create({ defaultValue: "const a = 1;\n<img src=x onerror=boom()>", name: "src" });
    await editor.ready;
    expect(area(editor).labels[0].textContent).toBe("Source");
    expect([...editor.querySelectorAll(".vui-ce__number")].map((n) => n.textContent)).toEqual(["1", "2"]);
    expect(editor.querySelector(".vui-tok-keyword").textContent).toBe("const");
    expect(editor.querySelector("img")).toBeNull();
    expect(editor.querySelector("input[type=hidden]").value).toBe(editor.getValue());
  });

  it("reports edits, undoes and redoes them", () => {
    const onChange = vi.fn();
    const editor = create({ defaultValue: "a", onChange });
    write(editor, "ab");
    expect([editor.getValue(), onChange.mock.lastCall[0]]).toEqual(["ab", "ab"]);
    editor.undo();
    expect([editor.getValue(), area(editor).value]).toEqual(["a", "a"]);
    editor.redo();
    expect(editor.getValue()).toBe("ab");
  });

  it("is controlled when `value` is given", () => {
    const editor = create({ value: "fixed" });
    write(editor, "fixed!");
    expect([editor.getValue(), area(editor).value]).toEqual(["fixed", "fixed"]);
    editor.setValue("next\r\nline");
    expect([editor.getValue(), area(editor).value]).toEqual(["next\nline", "next\nline"]);
    const follow = create({ value: "a", onChange: (v) => follow.setValue(v) });
    write(follow, "ab");
    expect(follow.getValue()).toBe("ab");
    follow.undo();
    expect(follow.getValue()).toBe("a");
  });

  it("Tab indents until Escape releases the key", () => {
    const editor = create({ defaultValue: "a" });
    editor.setSelection(0);
    expect(press(editor, "Tab")).toBe(false);
    expect(editor.getValue()).toBe("  a");
    press(editor, "Escape");
    expect(press(editor, "Tab")).toBe(true);
    expect(editor.getValue()).toBe("  a");
  });

  it("read only and disabled refuse edits", () => {
    const editor = create({ defaultValue: "a", readOnly: true });
    expect(editor.insert("x")).toBe(false);
    expect(press(editor, "Tab")).toBe(true);
    editor.setReadOnly(false);
    expect(editor.insert("x")).toBe(true);
    expect(create({ disabled: true }).querySelector("textarea").disabled).toBe(true);
  });

  it("folds a region, hides it from the text area, and never loses it", async () => {
    const code = "function a() {\n  one();\n  two();\n}\nb();";
    const editor = create({ defaultValue: code });
    await editor.ready;
    expect(editor.fold(2)).toBe(true);
    expect(area(editor).value).toBe("function a() {\n}\nb();");
    expect([editor.getValue(), editor.getFoldedLines()]).toEqual([code, [1]]);
    // typing below the fold keeps the hidden lines where they are
    write(editor, "function a() {\n}\nbb();", 19);
    expect(editor.getValue()).toBe("function a() {\n  one();\n  two();\n}\nbb();");
    expect(editor.getFoldedLines()).toEqual([1]);
    // Backspace at the start of the line after a fold opens it instead of deleting what is inside
    write(editor, "function a() {}\nbb();", 14);
    expect(editor.getValue()).toBe("function a() {\n  one();\n  two();\n}\nbb();");
    expect(editor.getFoldedLines()).toEqual([]);
    editor.foldAll();
    editor.goToLine(3);
    expect(editor.getFoldedLines()).toEqual([]);
  });

  it("finds and replaces, with one undo for replace all", () => {
    const editor = create({ defaultValue: "one two one" });
    editor.openSearch(true);
    const [find, replace] = editor.querySelectorAll(".vui-ce__field");
    find.value = "one";
    find.dispatchEvent(new Event("input", { bubbles: true }));
    expect(editor.querySelector(".vui-ce__count").textContent).toBe("1 of 2");
    expect(editor.querySelectorAll(".vui-ce__match")).toHaveLength(2);
    replace.value = "1";
    [...editor.querySelectorAll(".vui-ce__action")].at(-1).click();
    expect(editor.getValue()).toBe("1 two 1");
    editor.undo();
    expect(editor.getValue()).toBe("one two one");
    editor.closeSearch();
    expect(editor.querySelector(".vui-ce__match")).toBeNull();
  });

  it("switches language and view options, and cleans up", async () => {
    const onLanguageChange = vi.fn();
    const editor = create({ defaultValue: "fn x() {}", languages: ["js", "rust"], onLanguageChange });
    const picker = editor.querySelector("select");
    picker.value = "rust";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    await editor.ready;
    expect([editor.getLanguage(), onLanguageChange.mock.lastCall[0]]).toEqual(["rust", "rust"]);
    editor.setWrap(true);
    editor.setFontSize(99);
    expect([area(editor).wrap, editor.querySelector(".vui-code-editor").style.getPropertyValue("--vui-ce-size")]).toEqual(["soft", "28px"]);
    editor.setFullscreen(true);
    expect(document.body.style.overflow).toBe("hidden");
    editor.destroy();
    expect(document.body.style.overflow).toBe("");
    expect(editor.isConnected).toBe(false);
  });

  it("CodeBlock highlights with the same engine and copies the source", async () => {
    const block = mount(ui.CodeBlock({ language: "js", code: "let a;\n<b>", lineNumbers: true, highlightLines: [2] }));
    await block.ready;
    const code = block.querySelector("code");
    expect(code.textContent).toBe("let a;\n<b>");
    expect(code.querySelector(".vui-tok-keyword").textContent).toBe("let");
    expect(code.querySelector("b")).toBeNull();
    expect(code.querySelectorAll(".vui-code__line")[1].hasAttribute("data-highlight")).toBe(true);
    await block.setCode("select 1", "sql");
    expect(code.querySelector(".vui-tok-keyword").textContent).toBe("select");
  });
});
