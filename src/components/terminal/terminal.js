/**
 * A terminal-style front end. It is NOT a shell: the application registers commands, and only those run. Nothing is
 * evaluated, and output is inserted as text.
 */
import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { commonPrefix, createAnsiReader, parseCommandLine, splitWords } from "./parse.js";

/**
 * @typedef {object} TerminalContext
 * @property {any} terminal the component
 * @property {string} name
 * @property {string[]} args
 * @property {Record<string, string|boolean>} flags
 * @property {string} raw the whole line
 * @property {AbortSignal} signal aborted on Ctrl+C or destroy
 * @property {(text: string) => void} write
 * @property {(text: string) => void} writeLine
 * @property {(text: string) => void} error
 * @property {(fraction: number, label?: string) => void} progress
 * @property {(rows: Record<string, any>[], columns?: string[]) => void} table
 */
/**
 * @typedef {object} TerminalCommand
 * @property {(context: TerminalContext) => any} run may return a string, an array of objects, a promise or an async iterable
 * @property {string} [description]
 * @property {string} [usage]
 * @property {(args: string[], partial: string) => string[] | Promise<string[]>} [complete] suggestions for the word being typed
 * @property {boolean} [hidden]
 */

const normalise = (definition) => (typeof definition === "function" ? { run: definition } : definition);

/**
 * @param {{ label?: string, title?: string, prompt?: string, commands?: Record<string, TerminalCommand | ((context: TerminalContext) => any)>,
 *   welcome?: string, history?: string[], maxLines?: number, theme?: "dark"|"light"|"auto", height?: string,
 *   resizable?: boolean, header?: boolean, statusBar?: boolean, builtins?: boolean, shortcuts?: { clear?: string, cancel?: string },
 *   onCommand?: (line: string) => void, onUnknown?: (context: TerminalContext) => any, onClose?: () => void, className?: string }} [options]
 */
export function Terminal(options = {}) {
  const props = withDefaults({ label: msg("Terminal"), prompt: "$", maxLines: 2000, theme: "dark", height: "22rem", header: true, statusBar: true, builtins: true }, options);
  const shortcuts = { clear: "l", cancel: "c", ...props.shortcuts };
  const disposer = new Disposer();
  const id = uid("terminal");
  /** @type {Map<string, TerminalCommand>} */
  const commands = new Map();
  const history = [...(props.history ?? [])];
  let cursor = history.length;
  let draft = "";
  /** @type {AbortController|null} */
  let running = null;
  let line = null;
  const ansi = createAnsiReader();

  /* ---- layout ---- */
  const output = h("div", { class: "vui-term__output", role: "log", "aria-live": "polite", "aria-label": msg("Output") });
  const input = h("input", { id: `${id}-input`, class: "vui-term__input", type: "text", spellcheck: "false", autocapitalize: "off", autocomplete: "off", autocorrect: "off",
    "aria-label": msg("Command"), "aria-describedby": `${id}-hint`, "aria-controls": `${id}-suggest` });
  const promptNode = h("span", { class: "vui-term__prompt", "aria-hidden": "true" }, props.prompt);
  const cursorBlock = h("span", { class: "vui-term__cursor", "aria-hidden": "true" });
  const mirror = h("span", { class: "vui-term__mirror", "aria-hidden": "true" });
  const inputRow = h("div", { class: "vui-term__line" }, promptNode, h("span", { class: "vui-term__field" }, input, mirror, cursorBlock));
  const suggest = h("ul", { id: `${id}-suggest`, class: "vui-term__suggest", "aria-label": msg("Suggestions"), hidden: true });
  const screen = h("div", { class: "vui-term__screen", tabindex: "-1" }, output, inputRow, suggest);
  const statusText = h("span", {}, msg("Ready"));
  const statusLines = h("span", {});
  const status = h("div", { class: "vui-term__status", hidden: !props.statusBar }, h("span", { class: "vui-term__dot", "aria-hidden": "true" }), statusText, h("span", { class: "vui-term__spacer" }), statusLines);
  const tool = (icon, label, run) => {
    const button = h("button", { type: "button", class: "vui-term__tool", "aria-label": label, title: label }, AppIcon({ name: icon }));
    listen(disposer, button, "click", run);
    return button;
  };
  const titleNode = h("span", { class: "vui-term__title" }, props.title ?? props.label);
  const zoom = tool("maximize", msg("Fullscreen"), () => toggleFullscreen());
  const header = h("div", { class: "vui-term__header", hidden: !props.header }, AppIcon({ name: "terminal" }), titleNode,
    tool("copy", msg("Copy output"), () => copy()), tool("trash", msg("Clear output"), () => clear()), zoom,
    props.onClose ? tool("close", msg("Close terminal"), () => props.onClose()) : null);
  const hint = h("p", { id: `${id}-hint`, class: "ui:sr-only" }, msg("Enter runs a command. Up and Down recall history. Tab completes."));
  const root = h("div", { class: ["vui-term", props.className], "data-scheme": props.theme, "data-theme": props.theme === "auto" ? null : props.theme, "data-resizable": props.resizable ? "" : null, role: "group", "aria-label": props.label },
    header, screen, status, hint);
  root.style.height = props.height;

  /* ---- output ---- */
  const atBottom = () => screen.scrollHeight - screen.scrollTop - screen.clientHeight < 24;
  const follow = (stick) => {
    if (stick) screen.scrollTop = screen.scrollHeight;
  };
  const count = () => {
    while (output.childElementCount > props.maxLines) output.firstElementChild.remove();
    statusLines.textContent = output.childElementCount === 1 ? msg("1 line") : msg("{count} lines", { count: output.childElementCount });
  };
  const newLine = (kind) => {
    const node = h("div", { class: "vui-term__row", "data-kind": kind });
    output.append(node);
    return node;
  };
  /** Text may arrive in pieces: it continues the open line until a newline; a carriage return restarts it. */
  function write(text, kind) {
    const stick = atBottom();
    for (const part of ansi.read(String(text))) {
      const segments = part.text.split(/(\r\n|\n|\r)/);
      for (const segment of segments) {
        if (segment === "\n" || segment === "\r\n") {
          if (!line) newLine(kind).append("");
          line = null;
        } else if (segment === "\r") line?.replaceChildren();
        else if (segment) {
          line ??= newLine(kind);
          const { fg, bg, bold, dim, italic, underline } = part;
          const styled = fg || bg || bold || dim || italic || underline;
          line.append(styled ? h("span", { "data-fg": fg, "data-bg": bg, class: [bold && "vui-term__b", dim && "vui-term__d", italic && "vui-term__i", underline && "vui-term__u"] }, segment) : segment);
        }
      }
    }
    count();
    follow(stick);
  }
  const endLine = () => {
    line = null;
    ansi.reset();
  };
  const writeLine = (text, kind) => {
    write(`${text}\n`, kind);
  };
  const error = (text) => {
    endLine();
    writeLine(text, "error");
  };
  function table(rows, columns = Object.keys(rows[0] ?? {})) {
    endLine();
    const stick = atBottom();
    const cell = (value) => (value !== null && typeof value === "object" ? JSON.stringify(value) : String(value ?? ""));
    newLine("table").append(h("table", { class: "vui-term__table" },
      h("thead", {}, h("tr", {}, columns.map((c) => h("th", { scope: "col" }, c)))),
      h("tbody", {}, rows.map((row) => h("tr", {}, columns.map((c) => h("td", {}, cell(row[c]))))))));
    count();
    follow(stick);
  }
  function clear() {
    output.replaceChildren();
    endLine();
    count();
  }
  const getText = () => [...output.children].map((node) => (node.dataset.kind === "table"
    ? [...node.querySelectorAll("tr")].map((row) => [...row.children].map((c) => c.textContent).join("\t")).join("\n")
    : node.textContent)).join("\n");
  async function copy() {
    const selected = String(window.getSelection?.() ?? "");
    const text = selected && output.contains(window.getSelection().anchorNode) ? selected : getText();
    try {
      await navigator.clipboard.writeText(text);
      statusText.textContent = msg("Copied");
    } catch {
      statusText.textContent = msg("Copying is not available");
    }
  }

  /* ---- commands ---- */
  function register(name, definition) {
    const command = normalise(definition);
    warnUnless(/^\S+$/.test(name) && typeof command?.run === "function", `Terminal command "${name}" needs a name without spaces and a run function`);
    if (/^\S+$/.test(name) && typeof command?.run === "function") commands.set(name, command);
  }
  if (props.builtins) {
    register("help", {
      description: msg("List the commands"),
      run: () => {
        const list = [...commands].filter(([, c]) => !c.hidden).sort(([a], [b]) => a.localeCompare(b));
        const width = Math.max(...list.map(([name, c]) => (c.usage ?? name).length));
        return list.map(([name, c]) => `  \u001b[36m${(c.usage ?? name).padEnd(width)}\u001b[0m  ${c.description ?? ""}`).join("\n");
      },
    });
    register("clear", { description: msg("Clear the screen"), run: () => clear() });
  }
  for (const [name, definition] of Object.entries(props.commands ?? {})) register(name, definition);

  const setRunning = (controller) => {
    running = controller;
    root.dataset.running = String(Boolean(controller));
    promptNode.hidden = Boolean(controller);
    statusText.textContent = controller ? msg("Running… Ctrl+C to stop") : msg("Ready");
  };

  async function print(value, context) {
    if (value == null) return;
    if (typeof value[Symbol.asyncIterator] === "function") {
      const iterator = value[Symbol.asyncIterator]();
      const stop = () => iterator.return?.();
      context.signal.addEventListener("abort", stop, { once: true });
      try {
        for (let step = await iterator.next(); !step.done && !context.signal.aborted; step = await iterator.next()) context.write(String(step.value));
      } finally {
        context.signal.removeEventListener("abort", stop);
      }
    } else if (Array.isArray(value) && value.length && value.every((row) => row && typeof row === "object" && !Array.isArray(row))) context.table(value);
    else context.writeLine(typeof value === "object" ? JSON.stringify(value, null, 2) : String(value));
  }

  /** Run a line as if it had been typed. Resolves when the command has finished or was cancelled. */
  async function execute(text) {
    if (running) return false;
    const raw = String(text).trim();
    endLine();
    const stick = atBottom();
    newLine("command").append(h("span", { class: "vui-term__prompt" }, props.prompt), ` ${raw}`);
    count();
    follow(stick || true);
    if (!raw) return true;
    if (history.at(-1) !== raw) history.push(raw);
    cursor = history.length;
    props.onCommand?.(raw);
    const { name, args, flags } = parseCommandLine(raw);
    const command = commands.get(name);
    if (!command && !props.onUnknown) {
      error(msg("Command not found: {name}. Type help to list commands.", { name }));
      return false;
    }
    const controller = new AbortController();
    const live = () => !controller.signal.aborted;
    let bar = null;
    /** @type {TerminalContext} */
    const context = {
      terminal: root, name, args, flags, raw, signal: controller.signal,
      // output from a cancelled command is dropped, even if it ignores the signal
      write: (t) => live() && write(t),
      writeLine: (t) => live() && writeLine(t),
      error: (t) => live() && error(t),
      table: (rows, columns) => live() && table(rows, columns),
      progress(fraction, label = "") {
        if (!live()) return;
        const done = Math.round(Math.min(Math.max(fraction, 0), 1) * 24);
        if (!bar?.isConnected) {
          endLine();
          bar = newLine("progress");
          count();
        }
        bar.textContent = `[${"#".repeat(done)}${"·".repeat(24 - done)}] ${String(Math.round((done / 24) * 100)).padStart(3)}% ${label}`;
        follow(true);
      },
    };
    setRunning(controller);
    const cancelled = new Promise((resolve) => controller.signal.addEventListener("abort", () => resolve(false), { once: true }));
    try {
      const work = Promise.resolve().then(() => (command ? command.run(context) : props.onUnknown(context))).then((value) => print(value, context)).then(() => true);
      return await Promise.race([work, cancelled]);
    } catch (failure) {
      if (live()) error(failure?.message || String(failure));
      return false;
    } finally {
      if (running === controller) {
        endLine();
        setRunning(null);
      }
    }
  }
  function cancel() {
    if (!running) return;
    running.abort();
    endLine();
    writeLine("^C", "muted");
    setRunning(null);
  }

  /* ---- input, history, completion ---- */
  let request = 0;
  const hideSuggestions = () => {
    request++;
    suggest.hidden = true;
    suggest.replaceChildren();
  };
  const paintCursor = () => {
    mirror.textContent = input.value.slice(0, input.selectionStart ?? input.value.length);
    cursorBlock.style.translate = `${mirror.offsetWidth - input.scrollLeft}px 0`;
  };
  const setInput = (value) => {
    input.value = value;
    input.setSelectionRange?.(value.length, value.length);
    paintCursor();
  };
  async function candidates() {
    const before = input.value.slice(0, input.selectionStart ?? input.value.length);
    const words = splitWords(before);
    const partial = /\s$/.test(before) || !words.length ? "" : words.at(-1);
    if (words.length === 0 || (words.length === 1 && partial)) {
      return { partial, list: [...commands].filter(([name, c]) => !c.hidden && name.startsWith(partial)).map(([name]) => name).sort() };
    }
    const command = commands.get(words[0]);
    const args = words.slice(1, partial ? -1 : undefined);
    const list = command?.complete ? await command.complete(args, partial) : [];
    return { partial, list: list.filter((item) => item.startsWith(partial)) };
  }
  const showSuggestions = (list, partial) => {
    suggest.replaceChildren(...list.slice(0, 8).map((item) => h("li", {}, h("button", { type: "button", class: "vui-term__option", "data-value": item, "data-partial": partial },
      h("span", {}, item), h("span", { class: "vui-term__help" }, commands.get(item)?.description ?? "")))));
    suggest.hidden = list.length === 0;
    follow(true);
  };
  const accept = (item, partial) => {
    const at = input.selectionStart ?? input.value.length;
    const value = /\s/.test(item) ? `"${item.replaceAll('"', '\\"')}"` : item;
    const head = input.value.slice(0, at - partial.length) + value + " ";
    input.value = head + input.value.slice(at);
    input.setSelectionRange?.(head.length, head.length);
    hideSuggestions();
    paintCursor();
  };
  async function complete() {
    const mine = ++request;
    let found;
    try {
      found = await candidates();
    } catch (failure) {
      return error(failure?.message || String(failure));
    }
    if (mine !== request) return; // typing moved on while the provider was working
    const { list, partial } = found;
    if (list.length === 1) return accept(list[0], partial);
    const shared = commonPrefix(list);
    if (shared.length > partial.length) {
      const at = input.selectionStart ?? input.value.length;
      setInput(input.value.slice(0, at - partial.length) + shared + input.value.slice(at));
    }
    showSuggestions(list, shared.length > partial.length ? shared : partial);
  }

  listen(disposer, input, "keydown", (event) => {
    const key = event.key.toLowerCase();
    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      if (key === shortcuts.clear) { event.preventDefault(); clear(); }
      // with text selected, Ctrl+C is still "copy"
      else if (key === shortcuts.cancel && input.selectionStart === input.selectionEnd && !String(window.getSelection?.() ?? "")) {
        event.preventDefault();
        if (running) cancel();
        else if (input.value) {
          writeLine(`${props.prompt} ${input.value}^C`, "muted");
          setInput("");
        }
      }
      return;
    }
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      if (running) return;
      const value = input.value;
      setInput("");
      hideSuggestions();
      execute(value);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = Math.min(Math.max(cursor + (event.key === "ArrowUp" ? -1 : 1), 0), history.length);
      setInput(cursor === history.length ? draft : history[cursor]);
      hideSuggestions();
    } else if (event.key === "Tab" && !event.shiftKey && input.value.trim()) {
      event.preventDefault(); // an empty line lets Tab leave the terminal
      complete();
    } else if (event.key === "Escape" && !suggest.hidden) {
      event.preventDefault();
      hideSuggestions();
    }
  });
  listen(disposer, input, "input", () => {
    hideSuggestions();
    paintCursor();
  });
  for (const type of ["keyup", "click", "focus", "scroll"]) listen(disposer, input, type, paintCursor);
  listen(disposer, suggest, "click", (event) => {
    const option = event.target.closest("[data-value]");
    if (!option) return;
    accept(option.dataset.value, option.dataset.partial);
    input.focus();
  });
  listen(disposer, screen, "click", (event) => {
    if (!event.target.closest("button") && !String(window.getSelection?.() ?? "")) input.focus({ preventScroll: true });
  });

  /* ---- fullscreen ---- */
  const paintZoom = () => {
    const on = document.fullscreenElement === root || root.hasAttribute("data-maximised");
    const label = on ? msg("Exit fullscreen") : msg("Fullscreen");
    zoom.setAttribute("aria-label", label);
    zoom.title = label;
    zoom.replaceChildren(AppIcon({ name: on ? "minimize" : "maximize" }));
  };
  function toggleFullscreen() {
    if (document.fullscreenElement === root) document.exitFullscreen?.();
    else if (root.hasAttribute("data-maximised")) root.removeAttribute("data-maximised");
    else {
      const request_ = root.requestFullscreen?.();
      // where the browser refuses, cover the window instead
      if (request_) request_.catch(() => { root.setAttribute("data-maximised", ""); paintZoom(); });
      else root.setAttribute("data-maximised", "");
    }
    paintZoom();
  }
  listen(disposer, document, "fullscreenchange", paintZoom);
  listen(disposer, root, "keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented && root.hasAttribute("data-maximised")) {
      event.preventDefault();
      root.removeAttribute("data-maximised");
      paintZoom();
    }
  });

  if (props.welcome) {
    writeLine(props.welcome, "muted");
    endLine();
  }
  count();
  disposer.add(() => {
    running?.abort();
    hideSuggestions();
  });

  return defineComponent(root, "terminal", disposer, {
    execute,
    cancel,
    clear,
    write: (text) => write(text),
    writeLine: (text) => writeLine(text),
    error,
    table,
    register,
    unregister: (name) => commands.delete(name),
    getCommands: () => [...commands.keys()].sort(),
    getHistory: () => [...history],
    getText,
    setPrompt(text) {
      props.prompt = text;
      promptNode.textContent = text;
    },
    focus: () => input.focus(),
    isRunning: () => running !== null,
  });
}
