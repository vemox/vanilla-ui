/**
 * The built-in English text of the library, made replaceable.
 *
 * The English sentence is the key; `{name}` placeholders are filled in afterwards. A value may also be a function of the
 * placeholders, which is how plurals are handled:
 *
 *     setMessages({ "Close": "Schließen", "{n} selected": ({ n }) => (n === 1 ? "1 ausgewählt" : `${n} ausgewählt`) });
 *
 * `configure({ locale: { messages } })` does the same and can be scoped; its entries win over setMessages().
 * Call it before building components: text is read when a component is created or next re-renders.
 * Dates, numbers and month names follow each component's `locale` option instead. Every key is listed in docs/MESSAGES.md.
 */

import { peekConfig } from "./config.js";

let messages = {};

/** Replace the translation table (`setMessages()` with no argument returns to English). */
export function setMessages(table = {}) {
  messages = { ...table };
}

/** @param {string} english @param {Record<string, unknown>} [vars] */
export function msg(english, vars) {
  const configured = peekConfig("locale").messages;
  const entry = Object.hasOwn(configured, english) ? configured[english] : Object.hasOwn(messages, english) ? messages[english] : english;
  if (typeof entry === "function") return String(entry(vars ?? {}));
  return vars ? entry.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(vars, key) ? String(vars[key]) : all)) : entry;
}
