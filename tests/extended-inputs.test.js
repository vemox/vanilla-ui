import { afterEach, describe, expect, it, vi } from "vitest";
import { applyMask, Combobox, InlineEdit, MaskedInput, MultiSelect, OTPInput, RichTextEditor, sanitizeHtml, safeUrl, TagInput } from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); });
const type = (el, value) => { el.value = value; el.dispatchEvent(new Event("input", { bubbles: true })); };
const key = (el, k, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }));
const options = [{ value: "de", label: "Germany" }, { value: "at", label: "Österreich" }, { value: "fr", label: "France", disabled: true }, { value: "ch", label: "Switzerland" }];
const optionLabels = () => [...document.querySelectorAll("[role=option]")].map((o) => o.firstChild.textContent);
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("Combobox", () => {
  it("filters accent-insensitively, chooses with Enter and carries the value in a hidden input", () => {
    const onChange = vi.fn();
    const box = mount(Combobox({ label: "Country", name: "country", options, onChange }));
    type(box.control, "oster");
    expect(optionLabels()).toEqual(["Österreich"]);
    key(box.control, "Enter");
    expect([box.getValue(), box.control.value, box.control.getAttribute("aria-expanded")]).toEqual(["at", "Österreich", "false"]);
    expect(box.querySelector('input[type=hidden]').value).toBe("at");
    expect(onChange).toHaveBeenCalledWith("at", expect.anything());
  });
  it("arrow keys skip disabled options; unmatched text reverts when closed; required validation", () => {
    const box = mount(Combobox({ label: "Country", options, required: true }));
    expect(box.validate()).toBe(false);
    key(box.control, "ArrowDown");
    key(box.control, "ArrowDown");
    key(box.control, "ArrowDown");
    expect(document.getElementById(box.control.getAttribute("aria-activedescendant")).textContent).toContain("Switzerland");
    key(box.control, "Enter");
    type(box.control, "zzz");
    expect(document.querySelector("[role=status]").textContent).toBe("No matches.");
    box.close();
    expect(box.control.value).toBe("Switzerland");
    expect(box.validate()).toBe(true);
  });
  it("controlled value is not changed by the user", () => {
    const box = mount(Combobox({ label: "Country", options, value: "de" }));
    type(box.control, "switz");
    key(box.control, "Enter");
    expect(box.getValue()).toBe("de");
  });
  it("aborts stale async requests and shows a load error", async () => {
    const signals = [];
    const load = vi.fn((q, { signal }) => { signals.push(signal); return q === "x" ? Promise.reject(new Error("boom")) : new Promise(() => {}); });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const box = mount(Combobox({ label: "Remote", loadOptions: load, debounce: 0 }));
    type(box.control, "a");
    type(box.control, "x");
    await tick();
    expect(signals[0].aborted).toBe(true);
    expect(document.body.textContent).toContain("Could not load options.");
    error.mockRestore();
  });
});

describe("MultiSelect", () => {
  it("toggles several values, renders removable chips and Backspace removes the last", () => {
    const box = mount(MultiSelect({ label: "Countries", options, name: "c" }));
    key(box.control, "ArrowDown");
    key(box.control, "Enter");
    key(box.control, "ArrowDown");
    key(box.control, "Enter");
    expect(box.getValue()).toEqual(["de", "at"]);
    expect(box.querySelectorAll(".vui-chip")).toHaveLength(2);
    key(box.control, "Backspace");
    expect(box.getValue()).toEqual(["de"]);
    box.querySelector('[aria-label="Remove Germany"]').click();
    expect(box.getValue()).toEqual([]);
  });
});

describe("TagInput", () => {
  it("adds on Enter and comma, ignores duplicates and keeps rejected text with a message", () => {
    const tags = mount(TagInput({ label: "Tags", maxTags: 2 }));
    type(tags.control, "alpha");
    key(tags.control, "Enter");
    type(tags.control, "ALPHA, beta, gamma");
    key(tags.control, ",");
    expect(tags.getValue()).toEqual(["alpha", "beta"]);
    expect(tags.control.value).toBe("gamma");
    expect(tags.textContent).toContain("Add at most 2 tags.");
  });
  it("splits pasted lists", () => {
    const tags = mount(TagInput({ label: "Tags" }));
    const event = new Event("paste", { bubbles: true, cancelable: true });
    event.clipboardData = { getData: () => "a;b\nc" };
    tags.control.dispatchEvent(event);
    expect(tags.getValue()).toEqual(["a", "b", "c"]);
  });
});

describe("masked, OTP and inline editing", () => {
  it("applyMask inserts literals, drops unfit characters and reports completeness", () => {
    expect(applyMask("491a701", "00 000")).toEqual({ value: "49 170", raw: "49170", complete: true });
    expect(applyMask("ab12", "AA-00").value).toBe("ab-12");
    expect(applyMask("1", "(00)")).toEqual({ value: "(1", raw: "1", complete: false });
  });
  it("MaskedInput formats while typing and rejects incomplete values", () => {
    const masked = mount(MaskedInput({ label: "Date", mask: "00.00.0000" }));
    type(masked.control, "0102");
    expect([masked.getValue(), masked.getRawValue(), masked.validate()]).toEqual(["01.02", "0102", false]);
    type(masked.control, "01022026");
    expect(masked.validate()).toBe(true);
  });
  it("OTPInput distributes a paste, deletes backwards and reports completion", () => {
    const onComplete = vi.fn();
    const otp = mount(OTPInput({ length: 4, onComplete }));
    const boxes = [...otp.querySelectorAll(".vui-otp__box")];
    const event = new Event("paste", { bubbles: true, cancelable: true });
    event.clipboardData = { getData: () => "12-34" };
    boxes[0].dispatchEvent(event);
    expect([otp.getValue(), onComplete.mock.calls[0][0]]).toEqual(["1234", "1234"]);
    key(boxes[3], "Backspace");
    expect(otp.getValue()).toBe("123");
    expect(otp.validate()).toBe(false);
  });
  it("InlineEdit saves on submit, stays open when onSave rejects, Escape cancels", async () => {
    let fail = true;
    const edit = mount(InlineEdit({ label: "Title", value: "Old", onSave: async () => { if (fail) throw new Error("Server said no"); } }));
    edit.edit();
    const input = edit.querySelector("input");
    input.value = "New";
    edit.querySelector("form").requestSubmit();
    await tick();
    expect([edit.getValue(), edit.textContent.includes("Server said no")]).toEqual(["Old", true]);
    fail = false;
    edit.querySelector("form").requestSubmit();
    await tick();
    expect(edit.getValue()).toBe("New");
    edit.edit();
    input.value = "Discard";
    key(input, "Escape");
    expect(edit.getValue()).toBe("New");
  });
});

describe("sanitizeHtml", () => {
  it("removes scripts, handlers, styles, unsafe links and keeps allowed formatting", () => {
    const out = sanitizeHtml('<div onclick="x()" style="color:red"><b>bold</b><script>alert(1)</script><img src="javascript:alert(1)" onerror=alert(1)><a href="javascript:alert(1)">bad</a> <a href=" JaVaScRiPt:alert(1)">bad2</a><a href="https://ok.example" target="_blank">ok</a></div>');
    expect(out).toBe('<p><strong>bold</strong>bad bad2<a href="https://ok.example" rel="noopener noreferrer">ok</a></p>');
  });
  it("renames legacy tags, unwraps unknown ones and block wrappers", () => {
    expect(sanitizeHtml("<div><h1>T</h1><span><i>x</i></span></div>")).toBe("<h1>T</h1><p><em>x</em></p>");
    expect(sanitizeHtml("<svg><script>1</script></svg><iframe></iframe>hi")).toBe("<p>hi</p>");
  });
  it("safeUrl allows http, https, mailto and relative only", () => {
    for (const ok of ["https://a.example", "mailto:a@b.example", "/path"]) expect(safeUrl(ok)).toBe(ok);
    for (const bad of ["javascript:1", "data:text/html,x", "vbscript:x", "", "java\tscript:alert(1)"]) expect(safeUrl(bad)).toBeNull();
  });
});

describe("RichTextEditor", () => {
  it("sanitises values going in and out and mirrors them into a hidden input", () => {
    const editor = mount(RichTextEditor({ label: "Body", name: "body", defaultValue: '<p onclick="x">Hi</p><script>1</script>' }));
    expect(editor.getValue()).toBe("<p>Hi</p>");
    expect(editor.querySelector("input[type=hidden]").value).toBe("<p>Hi</p>");
    const type = (inputType, data) => editor.control.dispatchEvent(new InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true }));
    editor.setSelection({ anchor: { key: editor.control.querySelector("[data-field]").dataset.field, offset: 0 }, focus: { key: editor.control.querySelector("[data-field]").dataset.field, offset: 2 } });
    type("insertText", "New");
    expect(editor.getValue()).toBe("<p>New</p>");
    for (let i = 0; i < 3; i += 1) type("deleteContentBackward");
    expect(editor.getValue()).toBe("");
  });
  it("toolbar is a roving-tabindex toolbar", () => {
    const editor = mount(RichTextEditor({ label: "Body" }));
    const tools = [...editor.querySelectorAll("[data-tool]:not(:disabled)")];
    expect(tools.filter((t) => t.tabIndex === 0)).toHaveLength(1);
    tools[0].focus();
    key(tools[0], "ArrowRight");
    expect(document.activeElement).toBe(tools[1]);
  });
});

describe("sanitizeHtml block nesting", () => {
  it("never leaves blocks inside headings or paragraphs", () => {
    expect(sanitizeHtml("<h2><p>safe</p></h2>")).toBe("<p>safe</p>");
    expect(sanitizeHtml("<h3>Title</h3><ul><li><p>a</p></li></ul>")).toBe("<h3>Title</h3><ul><li>a</li></ul>");
  });
});
