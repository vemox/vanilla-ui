import { h, copyButton } from "./dom.js";
import { getPlugin } from "./plugin.js";

const GRAMMAR = {
  js: /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(?<keyword>\b(?:import|from|export|const|let|new|return|for|of|in|if|else|await|async|function|class|typeof|true|false|null|undefined)\b)|(?<number>\b\d[\d_]*(?:\.\d+)?\b)|(?<property>\b[\w$]+(?=\s*:(?!:)))|(?<function>\b[\w$]+(?=\())/g,
  css: /(?<comment>\/\*[\s\S]*?\*\/)|(?<string>"[^"\n]*")|(?<number>#[0-9a-fA-F]{3,8}\b|\b\d*\.?\d+(?:rem|px|em|ms|s|%|deg)?\b)|(?<property>--[\w-]+|\b[a-z-]+(?=\s*:\s))|(?<keyword>@[\w-]+)|(?<function>\b[\w-]+(?=\())/g,
  sh: /(?<comment>(?<=^|\s)#[^\n]*)|(?<string>"[^"\n]*"|@[\w-]+\/[\w.-]+(?:@[\w.-]+)?)|(?<function>^\s*(?:npm|npx|pnpm|yarn|bun|deno|node|cd)\b)|(?<keyword>\b(?:install|add|run)\b)/gm,
  json: /(?<property>"[^"\n]*"(?=\s*:))|(?<string>"[^"\n]*")|(?<number>-?\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:true|false|null)\b)/g,
  html: /(?<comment><!--[\s\S]*?-->)|(?<string>"[^"\n]*")|(?<keyword><\/?[\w-]+|\/?>)|(?<property>\b[\w-]+(?==))/g,
  inline: /(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(?<keyword><\/?[a-z][\w-]*\/?>?|\b(?:import|from|export|const|let|new|return|await|async|function|class|typeof|true|false|null|undefined|string|number|boolean|object|array|void|unknown)\b)|(?<number>#[0-9a-fA-F]{3,8}\b|(?<![\w-])-?\d+(?:\.\d+)?(?:rem|px|em|ms|s|%|deg)?(?![\w-]))|(?<property>--[a-zA-Z][\w-]*|\b[\w$]+(?=\??\s*:(?!:)))|(?<function>\b[\w$]+(?=\())/g,
};
const NAMES = { javascript: "js", typescript: "js", ts: "js", bash: "sh", shell: "sh" };

export function paint(source, language = "js") {
  const grammar = GRAMMAR[NAMES[language] ?? language];
  const lines = [[]];
  const put = (text, kind) => text.split("\n").forEach((part, i) => {
    if (i) lines.push([]);
    if (part) lines.at(-1).push(kind ? h("span", { style: { color: `var(--dk-code-${kind})` } }, part) : part);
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

export const tint = (source, language = "inline") => paint(source, language).flatMap((parts, i) => (i ? ["\n", ...parts] : parts));

const OWN = "pre, .dk-call, .dk-stage__host, .dk-example__stage, .dk-call__stage, .dk-gallery__stage, .dk-palette__stage, .dk-bench__host, .dk-hero__host, .sp";

const NAME = /^[A-Za-z_$][\w$]*(?:\.[a-z][A-Za-z]{3,})*$/;

export function watchCode(root) {
  const dress = (el) => {
    if (el.firstElementChild || el.closest(OWN) || getPlugin()?.preview?.partAt?.(el)) return;
    const text = el.textContent;
    const nodes = tint(text, el.closest(".dk-token, .dk-derived") ? "css" : "inline");
    if (nodes.some((node) => typeof node !== "string")) el.replaceChildren(...nodes);
    else if (NAME.test(text)) el.replaceChildren(h("span", { style: { color: `var(--dk-code-${/^[A-Z]/.test(text) ? "function" : "property"})` } }, text));
  };
  new MutationObserver((records) => {
    for (const { target, addedNodes } of records) {
      if (target.localName === "code") dress(target);
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.localName === "code") dress(node);
        node.querySelectorAll("code").forEach(dress);
      }
    }
  }).observe(root, { childList: true, subtree: true });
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
