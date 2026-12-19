/** Pure text handling for the terminal: splitting a command line and reading ANSI colour codes. */

/**
 * Split a command line into words. Single and double quotes group, a backslash escapes. No variables, pipes or
 * expansion: this is not a shell.
 * @param {string} line
 */
export function splitWords(line) {
  const words = [];
  let word = null;
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === "\\" && quote !== "'" && i + 1 < line.length) word = (word ?? "") + line[++i];
    else if (quote) {
      if (char === quote) quote = null;
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word ??= "";
    } else if (/\s/.test(char)) {
      if (word !== null) words.push(word);
      word = null;
    } else word = (word ?? "") + char;
  }
  if (word !== null) words.push(word);
  return words;
}

/**
 * @param {string} line
 * @returns {{ name: string, args: string[], flags: Record<string, string|boolean> }}
 *   `--key=value` and `--switch` and `-abc` go to `flags`; everything after `--` is an argument.
 */
export function parseCommandLine(line) {
  const [name = "", ...rest] = splitWords(line);
  const args = [];
  /** @type {Record<string, string|boolean>} */
  const flags = Object.create(null);
  let literal = false;
  for (const word of rest) {
    if (literal) args.push(word);
    else if (word === "--") literal = true;
    else if (word.startsWith("--")) {
      const eq = word.indexOf("=");
      if (eq > 0) flags[word.slice(2, eq)] = word.slice(eq + 1);
      else flags[word.slice(2)] = true;
    } else if (/^-[a-z]+$/i.test(word)) for (const letter of word.slice(1)) flags[letter] = true;
    else args.push(word);
  }
  return { name, args, flags };
}

const COLOURS = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];
// CSI, OSC (ends with BEL or ESC \) and two-character escapes
// eslint-disable-next-line no-control-regex
const ESCAPE = /\u001b(?:\[([0-9;?]*)([ -/]*[@-~])|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[@-Z\\-_])/g;
// eslint-disable-next-line no-control-regex
const UNFINISHED = /\u001b(?:\[[0-9;?]*[ -/]*|\][^\u0007\u001b]*)?$/;
// eslint-disable-next-line no-control-regex
const OTHER_CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;

/**
 * A stateful reader for text with ANSI "select graphic rendition" codes. Colours and weight are kept; every other
 * escape sequence and control character is removed, so output can never move a cursor or carry markup.
 */
export function createAnsiReader() {
  let style = {};
  let pending = "";
  const apply = (codes) => {
    const list = codes === "" ? [0] : codes.split(";").map(Number);
    for (let i = 0; i < list.length; i++) {
      const code = list[i];
      if (code === 0) style = {};
      else if (code === 1) style.bold = true;
      else if (code === 2) style.dim = true;
      else if (code === 3) style.italic = true;
      else if (code === 4) style.underline = true;
      else if (code === 22) { delete style.bold; delete style.dim; }
      else if (code === 23) delete style.italic;
      else if (code === 24) delete style.underline;
      else if (code >= 30 && code <= 37) style.fg = COLOURS[code - 30];
      else if (code >= 90 && code <= 97) style.fg = COLOURS[code - 90];
      else if (code >= 40 && code <= 47) style.bg = COLOURS[code - 40];
      else if (code === 39) delete style.fg;
      else if (code === 49) delete style.bg;
      else if (code === 38 || code === 48) i += list[i + 1] === 5 ? 2 : list[i + 1] === 2 ? 4 : 0; // 256/true colour: skipped
    }
  };
  return {
    /** @param {string} chunk @returns {{ text: string, fg?: string, bg?: string, bold?: boolean, dim?: boolean, italic?: boolean, underline?: boolean }[]} */
    read(chunk) {
      let text = pending + chunk;
      const cut = UNFINISHED.exec(text);
      pending = cut && cut[0].length < 64 ? cut[0] : "";
      if (cut) text = text.slice(0, cut.index);
      const parts = [];
      const push = (raw) => {
        const clean = raw.replace(OTHER_CONTROLS, "");
        if (clean) parts.push({ text: clean, ...style });
      };
      let last = 0;
      for (const match of text.matchAll(ESCAPE)) {
        push(text.slice(last, match.index));
        if (match[2] === "m") apply(match[1]);
        last = match.index + match[0].length;
      }
      push(text.slice(last));
      return parts;
    },
    reset() {
      style = {};
      pending = "";
    },
  };
}

/** The longest beginning shared by all words. @param {string[]} words */
export function commonPrefix(words) {
  if (!words.length) return "";
  let prefix = words[0];
  for (const word of words) while (!word.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix;
}
