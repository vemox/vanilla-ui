import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Message list with a composer. Enter sends, Shift+Enter adds a line. Show what your server accepted with `addMessage`.
 * @param {{ label: string, messages?: {author: string, text: string, time?: string|Date, own?: boolean}[], onSend?: (text: string) => void, placeholder?: string, locale?: string, height?: number }} options
 */
export function ChatThread({ label, messages = [], onSend, placeholder = msg("Write a message"), locale, height = 280 } = {}) {
  messages ??= [];
  assertProp(label, "ChatThread needs a `label`");
  const disposer = new Disposer();
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const log = h("div", { class: "vui-chat__log", role: "log", "aria-label": label, tabindex: "0", style: { height: `${height}px` } });
  const input = h("textarea", { class: "vui-control vui-chat__input", rows: "2", "aria-label": `${label}: message`, placeholder });
  const send = h("button", { type: "submit", class: "vui-affix vui-affix--primary" }, msg("Send"));
  const form = h("form", { class: "vui-chat__form" }, input, send);
  const root = h("div", { class: "vui-chat" }, log, form);
  /** @param {{ author: string, text: string, time?: string|Date, own?: boolean }} message */
  function addMessage({ author, text, time: at, own = false }) {
    const date = at ? new Date(at) : new Date();
    const pinned = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.append(h("article", { class: "vui-chat__message", "data-own": String(own) },
      h("p", { class: "vui-chat__meta" }, h("strong", {}, author), " ", h("time", { datetime: date.toISOString() }, time.format(date))),
      h("p", { class: "vui-chat__text" }, text)));
    if (pinned || own) log.scrollTop = log.scrollHeight;
  }
  messages.forEach(addMessage);
  listen(disposer, form, "submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    onSend?.(text);
    input.focus();
  });
  listen(disposer, input, "keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit?.();
  });
  return defineComponent(root, "chat-thread", disposer, { addMessage });
}
