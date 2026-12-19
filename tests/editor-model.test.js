import { describe, expect, it } from "vitest";
import * as m from "../src/components/editor/model.js";
import { fromHtml, parseHtml, toHtml } from "../src/components/editor/html.js";
import { fromMarkdown, toMarkdown } from "../src/components/editor/markdown.js";
import { safeImageSrc, sanitizeHtml } from "../src/components/editor/sanitize.js";

const html = (doc) => toHtml(doc);
const doc = (source) => fromHtml(source);
const key = (d, i) => m.allKeys(d)[i];
const at = (d, i, offset) => ({ key: key(d, i), offset });
const sel = (d, a, ao, b, bo) => ({ anchor: at(d, a, ao), focus: at(d, b, bo) });

describe("inline runs", () => {
  const content = [m.run("Hello "), m.run("world", { b: true })];
  it("slices, joins and sets marks without mutating", () => {
    expect(m.textOf(m.slice(content, 3, 8))).toBe("lo wo");
    const marked = m.setMark(content, 0, 5, "i", true);
    expect(marked.map((r) => [r.text, Object.keys(r.marks).join()])).toEqual([["Hello", "i"], [" ", ""], ["world", "b"]]);
    expect(content).toHaveLength(2);
    expect(m.setMark(content, 6, 11, "b", false)).toEqual([m.run("Hello world")]);
  });
  it("keeps sup and sub exclusive and does not extend a link", () => {
    expect(m.setMark([m.run("x", { sup: true })], 0, 1, "sub", true)[0].marks).toEqual({ sub: true });
    expect(m.marksAt([m.run("ab", { link: "/x", b: true })], 2)).toEqual({ b: true });
    expect(m.marksAt([m.run("ab", { link: "/x" })], 1)).toEqual({ link: "/x" });
  });
});

describe("editing operations", () => {
  it("splits and merges paragraphs", () => {
    const d = doc("<p>Hello world</p>");
    const split = m.splitBlock(d, at(d, 0, 5));
    expect(html(split.doc)).toBe("<p>Hello</p><p>&nbsp;world</p>");
    expect(html(m.mergeBackward(split.doc, split.pos).doc)).toBe("<p>Hello world</p>");
    expect(html(m.mergeForward(split.doc, at(split.doc, 0, 5)).doc)).toBe("<p>Hello world</p>");
  });

  it("starts a paragraph after a heading and leaves an empty list item as a paragraph", () => {
    const d = doc("<h2>Title</h2><ul><li>a</li></ul>");
    expect(m.splitBlock(d, at(d, 0, 5)).doc.map((b) => b.type)).toEqual(["h2", "p", "li"]);
    const two = m.splitBlock(d, at(d, 1, 1));
    expect(m.splitBlock(two.doc, two.pos).doc.map((b) => b.type)).toEqual(["h2", "li", "p"]);
  });

  it("adds lines in code and leaves it on an empty last line", () => {
    const d = doc("<pre><code>a</code></pre>");
    const one = m.splitBlock(d, at(d, 0, 1));
    expect(one.doc).toHaveLength(1);
    const two = m.splitBlock(one.doc, one.pos);
    expect(two.doc.map((b) => b.type)).toEqual(["code", "p"]);
    expect(m.textOf(two.doc[0].content)).toBe("a");
  });

  it("deletes across blocks and keeps the first block's type", () => {
    const d = doc("<h2>Title</h2><p>middle</p><p>the end</p>");
    const result = m.deleteRange(d, sel(d, 0, 2, 2, 4));
    expect(html(result.doc)).toBe("<h2>Tiend</h2>");
  });

  it("does not merge table cells into the surrounding text", () => {
    const d = doc("<p>before</p><table><tbody><tr><td>one</td><td>two</td></tr></tbody></table><p>after</p>");
    const result = m.deleteRange(d, sel(d, 1, 1, 2, 2));
    expect(html(result.doc)).toBe("<p>before</p><table><tbody><tr><td>o</td><td>o</td></tr></tbody></table><p>after</p>");
  });

  it("toggles lists, indents within the allowed depth and sets types", () => {
    let d = doc("<p>a</p><p>b</p>");
    d = m.toggleList(d, sel(d, 0, 0, 1, 1), "bullet");
    expect(html(d)).toBe("<ul><li>a</li><li>b</li></ul>");
    expect(html(m.indent(d, m.caret(key(d, 0), 0), 1))).toBe("<ul><li>a</li><li>b</li></ul>");
    d = m.indent(d, m.caret(key(d, 1), 0), 1);
    expect(html(d)).toBe("<ul><li>a<ul><li>b</li></ul></li></ul>");
    d = m.toggleList(d, sel(d, 0, 0, 1, 0), "bullet");
    expect(html(d)).toBe("<p>a</p><p>b</p>");
    expect(html(m.setBlockType(d, m.caret(key(d, 0), 0), "h3"))).toBe("<h3>a</h3><p>b</p>");
  });

  it("inserts blocks in the middle of a paragraph and keeps a line after an object", () => {
    const d = doc("<p>ab</p>");
    expect(html(m.insertBlocks(d, at(d, 0, 1), [m.block("hr")]).doc)).toBe("<p>a</p><hr><p>b</p>");
    const end = m.insertBlocks(d, at(d, 0, 2), [m.block("hr")]);
    expect(end.doc.map((b) => b.type)).toEqual(["p", "hr", "p"]);
    expect(html(end.doc)).toBe("<p>ab</p><hr>");
    expect(html(m.insertBlocks(d, at(d, 0, 1), parseHtml("<p>XY</p>")).doc)).toBe("<p>aXYb</p>");
    expect(html(m.insertBlocks(d, at(d, 0, 1), parseHtml("<p>1</p><h2>2</h2>")).doc)).toBe("<p>a1</p><h2>2</h2><p>b</p>");
  });

  it("edits tables", () => {
    let d = [m.makeTable(2, 2), m.para()];
    const id = d[0].id;
    d = m.editTable(d, id, "rowAfter", 1, 0).doc;
    d = m.editTable(d, id, "columnBefore", 0, 0).doc;
    expect([d[0].rows.length, d[0].rows[0].length]).toEqual([3, 3]);
    expect(d[0].rows[0].every((c) => c.head)).toBe(true);
    d = m.editTable(d, id, "header").doc;
    d = m.editTable(d, id, "caption").doc;
    expect(d[0].rows[0].some((c) => c.head)).toBe(false);
    expect(d[0].caption).toBeTruthy();
    d = m.editTable(d, id, "deleteRow", 0, 0).doc;
    d = m.editTable(d, id, "deleteColumn", 0, 0).doc;
    expect([d[0].rows.length, d[0].rows[0].length]).toEqual([2, 2]);
    d = m.editTable(d, id, "deleteRow", 0, 0).doc;
    expect(m.editTable(d, id, "deleteRow", 0, 0).doc.map((b) => b.type)).toEqual(["p"]);
  });

  it("counts words and characters", () => {
    expect(m.stats(doc("<h1>Two words</h1><ul><li>three</li></ul>"))).toEqual({ words: 3, characters: 14 });
  });
});

const FULL = '<h1>Title</h1><p data-align="center">a <strong>b</strong> <span data-color="red">c</span><br>d</p><blockquote>q1<br>q2</blockquote>'
  + '<ul><li>one<ol><li>sub</li></ol></li><li>two</li></ul><ul data-task=""><li data-checked="true">done</li></ul><pre data-language="js"><code>x = 1\n  y</code></pre><hr>'
  + '<figure data-width="50"><img src="https://a.example/b.png" alt="pic"><figcaption>cap</figcaption></figure><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table>'
  + '<p><a href="https://a.example/f.zip" data-attachment="" data-size="12" download="f.zip" rel="noopener noreferrer">f.zip</a></p>';

describe("HTML", () => {
  it("round-trips everything the editor writes", () => {
    expect(sanitizeHtml(FULL)).toBe(FULL);
  });

  it("keeps blank lines, double spaces and trailing breaks", () => {
    for (const source of ["<p>a</p><p><br></p><p>b</p>", "<p>a&nbsp; b&nbsp;</p>", "<p>a<br><br></p>"]) expect(sanitizeHtml(source)).toBe(source);
  });

  it.each([
    '<p onclick="x()" style="color:red" id="y" class="z">t</p>',
    "<img src=javascript:alert(1)>t",
    '<a href="JaVaScRiPt:alert(1)">t</a>',
    '<a href="data:text/html,x">t</a>',
    "<svg onload=alert(1)><script>1</script></svg><p>t</p>",
    '<iframe src="https://evil.example"></iframe><object></object><embed><form action=x><input></form>t',
    '<figure><img src="data:image/svg+xml;base64,PHN2Zz4="></figure>t',
    '<span data-color="url(x)" data-bg="expression(1)">t</span>',
    "<style>p{}</style><meta http-equiv=refresh><base href=x><link rel=x>t",
  ])("removes what could run or restyle: %s", (source) => {
    expect(sanitizeHtml(source)).toBe("<p>t</p>");
  });

  it("escapes text that looks like markup", () => {
    const d = [m.para([m.run('<img src=x onerror=alert(1)> "&')])];
    expect(html(d)).toBe('<p>&lt;img src=x onerror=alert(1)&gt; "&amp;</p>');
  });

  it("accepts raster data images only", () => {
    expect(safeImageSrc("data:image/png;base64,iVBORw0KGgo=")).toBeTruthy();
    for (const bad of ["data:image/svg+xml;base64,AA==", "blob:https://a/1", "mailto:a@b.c", "javascript:1"]) expect(safeImageSrc(bad)).toBeNull();
  });
});

describe("Markdown", () => {
  it("writes and reads the common constructs", () => {
    const source = "# Title\n\nSome **bold**, *italic*, ~~gone~~, `code` and [a link](https://a.example).\n\n> quoted\n\n- one\n   1. sub\n- [x] done\n\n```js\nx = 1\n```\n\n---\n\n![alt](https://a.example/i.png)\n\n| A | B |\n| --- | --- |\n| 1 | 2 |";
    expect(toMarkdown(fromMarkdown(source))).toBe(source);
  });

  it("escapes characters that would change the meaning", () => {
    for (const text of ["# not a heading", "- not a list", "1. not a list", "a * b * c", "[x](y)", "back`tick", "<b>", "snake_case_name"]) {
      const out = fromMarkdown(toMarkdown([m.para([m.run(text)])]));
      expect(out.map((b) => b.type)).toEqual(["p"]);
      expect(m.textOf(out[0].content)).toBe(text);
    }
  });

  it("never turns raw HTML or unsafe links into elements", () => {
    const out = html(fromMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n![y](javascript:1)'));
    expect(out).not.toMatch(/<script|<a |<img|javascript:alert\(1\)"/);
  });
});
