import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/** Line diff by longest common subsequence. @returns {{ type: "same"|"add"|"remove", text: string }[]} */
export function diffLines(before, after) {
  const a = String(before).split("\n");
  const b = String(after).split("\n");
  assertProp(a.length * b.length <= 4_000_000, "diffLines input is too large");
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ type: "same", text: a[i] }); i++; j++; }
    else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) out.push({ type: "remove", text: a[i++] });
    else out.push({ type: "add", text: b[j++] });
  }
  return out;
}

/**
 * Unified line diff of two texts. Added and removed lines are marked with a sign and hidden words, not just colour.
 * @param {{ before: string, after: string, label?: string }} options
 */
export function DiffViewer({ before = "", after = "", label = msg("Changes") } = {}) {
  const lines = diffLines(before, after);
  const count = (type) => lines.filter((l) => l.type === type).length;
  const sign = { same: " ", add: "+", remove: "−" };
  const word = { same: "", add: msg("Added: "), remove: msg("Removed: ") };
  const root = h("div", { class: "vui-diff", role: "region", tabindex: "0", "aria-label": `${label}: ${count("add")} added, ${count("remove")} removed` },
    h("ol", { class: "vui-diff__lines" }, ...lines.map((line) => h("li", { "data-type": line.type },
      h("span", { class: "vui-diff__sign", "aria-hidden": "true" }, sign[line.type]), h("span", { class: "ui:sr-only" }, word[line.type]), h("code", {}, line.text)))));
  return defineComponent(root, "diff-viewer", new Disposer(), { getStats: () => ({ added: count("add"), removed: count("remove") }) });
}
