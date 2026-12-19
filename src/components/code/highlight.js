/** Turns tokens into DOM. Text is only ever inserted as text. */
import { h } from "../../core/element.js";

/**
 * @param {string} line @param {[number, string|null][]} [tokens]
 * @param {[number, number, string][]} [ranges] extra classes for [from, to)
 * @returns {Node[]}
 */
export function renderLine(line, tokens, ranges = []) {
  const spans = tokens?.length ? tokens : [[0, null]];
  if (!line) return [];
  let cuts = spans.map((token) => token[0]);
  if (ranges.length) cuts = [...new Set([...cuts, ...ranges.flatMap(([from, to]) => [from, to])])].sort((a, b) => a - b);
  const nodes = [];
  let token = 0;
  for (let i = 0; i < cuts.length; i += 1) {
    const from = cuts[i];
    const to = Math.min(cuts[i + 1] ?? line.length, line.length);
    if (from >= to) continue;
    while (token + 1 < spans.length && spans[token + 1][0] <= from) token += 1;
    let className = spans[token][1] ? `vui-tok-${spans[token][1]}` : "";
    for (const [a, b, extra] of ranges) if (from >= a && from < b) className += ` ${extra}`;
    const text = line.slice(from, to);
    nodes.push(className ? h("span", { class: className.trim() }, text) : document.createTextNode(text));
  }
  return nodes;
}
