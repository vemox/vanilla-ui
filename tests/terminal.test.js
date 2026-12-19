import { afterEach, describe, expect, it, vi } from "vitest";
import { Terminal } from "../src/components/terminal/terminal.js";
import { commonPrefix, createAnsiReader, parseCommandLine } from "../src/components/terminal/parse.js";

const mount = (options) => {
  const term = Terminal(options);
  document.body.append(term);
  return term;
};
const input = (term) => term.querySelector(".vui-term__input");
const key = (term, name, extra = {}) => input(term).dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...extra }));
const type = (term, value) => {
  input(term).value = value;
  input(term).setSelectionRange(value.length, value.length);
  input(term).dispatchEvent(new Event("input"));
};
const rows = (term) => [...term.querySelectorAll(".vui-term__row")].map((r) => r.textContent);
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
afterEach(() => { document.body.innerHTML = ""; });

describe("parsing", () => {
  it("splits words with quotes and flags", () => {
    expect(parseCommandLine(`deploy "my app" --env=prod -fv --dry-run -- --literal`)).toEqual({ name: "deploy", args: ["my app", "--literal"], flags: Object.assign(Object.create(null), { env: "prod", f: true, v: true, "dry-run": true }) });
    expect(parseCommandLine("  ")).toMatchObject({ name: "", args: [] });
    expect(parseCommandLine("x --__proto__=1").flags.__proto__).toBe("1");
  });
  it("keeps colours, drops every other escape and survives split sequences", () => {
    const ansi = createAnsiReader();
    expect(ansi.read("a\u001b[2J\u001b]0;title\u0007b\u0008\u001b[3")).toEqual([{ text: "a" }, { text: "b" }]);
    expect(ansi.read("1;1mred\u001b[0m plain")).toEqual([{ text: "red", fg: "red", bold: true }, { text: " plain" }]);
  });
  it("finds a shared beginning", () => {
    expect([commonPrefix(["start", "status"]), commonPrefix([])]).toEqual(["sta", ""]);
  });
});

describe("Terminal", () => {
  it("runs registered commands and prints text, tables and errors as text only", async () => {
    const term = mount({ commands: {
      echo: ({ args }) => args.join(" "),
      list: () => [{ id: 1, name: "<img src=x onerror=alert(1)>" }],
      boom: () => { throw new Error("it broke"); },
    } });
    await term.execute("echo <b>hi</b>");
    await term.execute("list");
    await term.execute("boom");
    await term.execute("rm -rf /");
    expect(term.querySelector("img, b")).toBeNull();
    expect(rows(term)).toEqual(expect.arrayContaining(["<b>hi</b>", "it broke", "Command not found: rm. Type help to list commands."]));
    expect(term.getText()).toContain("1\t<img");
  });
  it("lists commands with help, registers and removes them", async () => {
    const term = mount();
    term.register("greet", { run: () => "hello", description: "Say hello" });
    await term.execute("help");
    expect(term.getText()).toContain("greet  Say hello");
    term.unregister("greet");
    expect(term.getCommands()).toEqual(["clear", "help"]);
    await term.execute("clear");
    expect(rows(term)).toEqual([]);
  });
  it("streams chunks, rewrites a line after a carriage return and shows progress in place", async () => {
    const term = mount({ commands: {
      stream: async function* () { yield "one "; yield "two\nthr"; yield "ee\n"; yield "10%\r90%\n"; },
      work: ({ progress }) => { progress(0.5, "half"); progress(1, "done"); },
    } });
    term.register("stream", { run: () => (async function* () { yield "one "; yield "two\nthr"; yield "ee\n"; yield "10%\r90%\n"; })() });
    await term.execute("stream");
    expect(rows(term).slice(1)).toEqual(["one two", "three", "90%"]);
    await term.execute("work");
    expect(term.querySelectorAll('[data-kind="progress"]')).toHaveLength(1);
    expect(term.querySelector('[data-kind="progress"]').textContent).toContain("100% done");
  });
  it("cancels with Ctrl+C, aborts the signal and drops late output", async () => {
    let context;
    let finish;
    const term = mount({ commands: { wait: (ctx) => { context = ctx; return new Promise((resolve) => { finish = resolve; }); } } });
    const result = term.execute("wait");
    await tick();
    expect(term.isRunning()).toBe(true);
    key(term, "c", { ctrlKey: true });
    expect(await result).toBe(false);
    expect(context.signal.aborted).toBe(true);
    context.write("too late");
    finish("also too late");
    await tick();
    expect(rows(term)).toEqual(["$ wait", "^C"]);
    expect(term.isRunning()).toBe(false);
  });
  it("recalls history without losing the line being typed", async () => {
    const term = mount({ commands: { a: () => null, b: () => null } });
    for (const line of ["a", "b", "b"]) await term.execute(line);
    expect(term.getHistory()).toEqual(["a", "b"]);
    type(term, "draft");
    key(term, "ArrowUp");
    key(term, "ArrowUp");
    expect(input(term).value).toBe("a");
    key(term, "ArrowDown");
    key(term, "ArrowDown");
    expect(input(term).value).toBe("draft");
  });
  it("completes names and arguments and offers choices", async () => {
    const term = mount({ commands: {
      start: { run: () => null }, status: { run: () => null, complete: () => ["api", "web server"] },
    } });
    type(term, "st");
    key(term, "Tab");
    await tick();
    expect(input(term).value).toBe("sta");
    expect([...term.querySelectorAll("[data-value]")].map((n) => n.dataset.value)).toEqual(["start", "status"]);
    term.querySelector('[data-value="status"]').click();
    expect(input(term).value).toBe("status ");
    type(term, "status w");
    key(term, "Tab");
    await tick();
    expect(input(term).value).toBe('status "web server" ');
  });
  it("lets the application answer unknown commands and limits the scrollback", async () => {
    const onUnknown = vi.fn(({ name }) => `remote:${name}`);
    const term = mount({ onUnknown, maxLines: 4 });
    for (const line of ["x", "y", "z"]) await term.execute(line);
    expect(rows(term)).toEqual(["$ y", "remote:y", "$ z", "remote:z"]);
  });
  it("aborts a running command when destroyed", async () => {
    let signal;
    const term = mount({ commands: { wait: (ctx) => { signal = ctx.signal; return new Promise(() => {}); } } });
    term.execute("wait");
    await tick();
    term.destroy();
    expect(signal.aborted).toBe(true);
    expect(document.body.innerHTML).toBe("");
  });
});
