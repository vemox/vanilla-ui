import { h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { renderLine } from "../code/highlight.js";
import { getLanguage, tokenize } from "../code/registry.js";
import { make } from "./content-shared.js";

/**
 * Highlighted code with a copy button. The code is inserted as text, never as markup; the highlighting of
 * `language` is loaded on demand (see `listLanguages()`), and unknown languages stay plain.
 * @param {{ code?: string, language?: string, label?: string, lineNumbers?: boolean, highlightLines?: (number|string)[],
 *   wrap?: boolean, className?: string }} [options]
 */
export function CodeBlock({ code = "", language, label = language ? msg("{language} code", { language }) : msg("Code"), lineNumbers = false, highlightLines = [], wrap = false, className } = {}) {
  highlightLines ??= [];
  const disposer = new Disposer();
  const codeEl = h("code", {});
  const status = h("span", { class: "vui-code__status", role: "status" });
  const name = h("span", {}, language ?? "");
  let timer = null;
  let source = String(code);
  let type = language;
  const marked = new Set();
  for (const item of highlightLines) {
    const [from, to = from] = String(item).split("-").map(Number);
    for (let i = from; i <= to && i - from < 100_000; i += 1) marked.add(i);
  }
  function paint(tokens) {
    codeEl.replaceChildren(...source.split("\n").flatMap((line, i) => {
      const node = h("span", { class: "vui-code__line", "data-highlight": marked.has(i + 1) ? "" : null }, ...renderLine(line, tokens?.[i]));
      return i ? ["\n", node] : [node];
    }));
  }
  function show() {
    paint();
    const wanted = source;
    if (!type || getLanguage(type).id === "text") return Promise.resolve();
    return tokenize(wanted, type).then((tokens) => { if (wanted === source) paint(tokens); }, (error) => console.error("[vanilla-ui] could not highlight", error));
  }
  const copy = Button({ label: msg("Copy"), size: "sm", variant: "ghost", onClick: async () => {
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = msg("Copied");
    } catch {
      status.textContent = msg("Copy failed. Select the text and copy it.");
    }
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ""; }, 2500);
  } });
  const root = h("div", { class: ["vui-code", className], "data-numbers": lineNumbers ? "" : null, "data-wrap": wrap ? "" : null },
    h("div", { class: "vui-code__bar" }, name, status, copy), h("pre", { tabindex: "0", role: "region", "aria-label": label }, codeEl));
  disposer.add(() => { clearTimeout(timer); copy.destroy(); source = ""; });
  let ready = show();
  return make(root, "code-block", {
    setCode(next, nextLanguage = type) {
      source = String(next);
      type = nextLanguage;
      name.textContent = type ?? "";
      ready = show();
      return ready;
    },
    get ready() { return ready; },
  }, disposer);
}
