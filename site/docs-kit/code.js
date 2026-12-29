import { h, copyButton } from "./dom.js";

const GRAMMAR = {
  js: /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(?<keyword>\b(?:import|from|export|const|let|new|return|for|of|in|if|else|await|async|function|class|typeof|true|false|null|undefined)\b)|(?<number>\b\d[\d_]*(?:\.\d+)?\b)|(?<property>\b[\w$]+(?=\s*:(?!:)))|(?<function>\b[\w$]+(?=\())/g,
  css: /(?<comment>\/\*[\s\S]*?\*\/)|(?<string>"[^"\n]*")|(?<number>#[0-9a-fA-F]{3,8}\b|\b\d*\.?\d+(?:rem|px|em|ms|s|%|deg)?\b)|(?<property>--[\w-]+|\b[a-z-]+(?=\s*:\s))|(?<keyword>@[\w-]+)|(?<function>\b[\w-]+(?=\())/g,
  sh: /(?<comment>#[^\n]*)|(?<string>"[^"\n]*")|(?<function>^\s*(?:npm|npx|deno|node|cd)\b)/gm,
  json: /(?<property>"[^"\n]*"(?=\s*:))|(?<string>"[^"\n]*")|(?<number>-?\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:true|false|null)\b)/g,
  html: /(?<comment><!--[\s\S]*?-->)|(?<string>"[^"\n]*")|(?<keyword><\/?[\w-]+|\/?>)|(?<property>\b[\w-]+(?==))/g,
};
const NAMES = { javascript: "js", typescript: "js", ts: "js", bash: "sh", shell: "sh" };

export function paint(source, language = "js") {
  const grammar = GRAMMAR[NAMES[language] ?? language];
  const lines = [[]];
  const put = (text, kind) => text.split("\n").forEach((part, i) => {
    if (i) lines.push([]);
    if (part) lines.at(-1).push(kind ? h("span", { style: { color: `var(--vui-code-${kind})` } }, part) : part);
  });
  if (!grammar) put(source);
  else {
    let last = 0;
    for (const match of source.matchAll(grammar)) {
      put(source.slice(last, match.index));
      put(match[0], Object.keys(match.groups).find((name) => match.groups[name] !== undefined));
      last = match.index + match[0].length;
    }
    put(source.slice(last));
  }
  return lines;
}

export function codeBlock(source, { language = "js", label = "Code", bare = false } = {}) {
  const code = h("code");
  const pre = h("pre", { tabindex: "0", role: "region", "aria-label": label }, code);
  const el = h("div", { class: "dk-code", "data-bare": bare }, pre, copyButton(() => text, { name: label.toLowerCase(), quiet: true }));
  let text = "";
  const set = (next, mark = false) => {
    const before = text.split("\n");
    text = next;
    const seen = new Map();
    for (const line of before) seen.set(line, (seen.get(line) ?? 0) + 1);
    code.replaceChildren(...paint(next, language).map((parts, i) => {
      const line = h("span", { class: "dk-line" }, parts, "\n");
      const raw = next.split("\n")[i];
      const count = seen.get(raw) ?? 0;
      if (count) seen.set(raw, count - 1);
      else if (mark) line.setAttribute("data-changed", "");
      return line;
    }));
  };
  set(source);
  return { el, set, get text() { return text; } };
}
