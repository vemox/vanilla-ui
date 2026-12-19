/** Small helpers shared by the developer components. */
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";

export function toolButton(disposer, { action, label, icon, text, run, className = "vui-dev__button" }) {
  const node = h("button", { type: "button", class: className, "data-action": action, "aria-label": text ? null : label, title: label }, icon ? AppIcon({ name: icon }) : null, text ? h("span", {}, text) : null);
  listen(disposer, node, "click", run);
  return node;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  h("a", { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

/** JSON that survives cycles and BigInt. */
export function safeStringify(value, space) {
  const stack = [];
  return JSON.stringify(value, function replace(key, item) {
    if (typeof item === "bigint") return item.toString();
    if (item === null || typeof item !== "object") return item;
    while (stack.length && stack.at(-1) !== this) stack.pop();
    if (stack.includes(item) || item === this) return "[circular]";
    stack.push(item);
    return item;
  }, space);
}
