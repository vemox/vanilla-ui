import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { wrap } from "./actions-shared.js";

/**
 * Button that copies text to the clipboard and says whether that worked.
 * @param {{ text?: string, getText?: () => string, label?: string, copiedLabel?: string, failedLabel?: string, variant?: string, size?: string, resetAfter?: number, onCopy?: (ok: boolean) => void }} options
 */
export function CopyButton({ text, getText, label = msg("Copy"), copiedLabel = msg("Copied"), failedLabel = msg("Copy failed"), variant = "outline", size = "sm", resetAfter = 2000, onCopy } = {}) {
  assertProp(text != null || getText, "CopyButton needs `text` or `getText`");
  const disposer = new Disposer();
  const status = h("span", { role: "status", class: "ui:sr-only" });
  let timer = null;
  const button = Button({ label, variant, size, onClick: copy });
  async function copy() {
    let ok = true;
    try { await navigator.clipboard.writeText(getText ? getText() : String(text)); } catch { ok = false; }
    button.update({ label: ok ? copiedLabel : failedLabel });
    status.textContent = ok ? copiedLabel : failedLabel;
    clearTimeout(timer);
    timer = setTimeout(() => { button.update({ label }); status.textContent = ""; }, resetAfter);
    onCopy?.(ok);
  }
  disposer.add(() => { clearTimeout(timer); button.destroy(); });
  return wrap("copy-button", disposer, { button, copy }, button, status);
}
