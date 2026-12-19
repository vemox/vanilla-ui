import { h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Three dots meaning "someone is writing".
 * @param {{ label?: string }} options e.g. "Ada is typing"
 */
export function TypingIndicator({ label = msg("Typing…") } = {}) {
  const disposer = new Disposer();
  const text = h("span", { class: "ui:sr-only" }, label);
  const root = h("span", { class: "vui-typing", role: "status" }, ...[0, 1, 2].map((i) => {
    const dot = h("span", { class: "vui-typing__dot", "aria-hidden": "true" });
    dot.style.setProperty("--vui-index", String(i));
    return dot;
  }), text);
  return defineComponent(root, "typing-indicator", disposer, { setLabel: (next) => { text.textContent = next; } });
}
