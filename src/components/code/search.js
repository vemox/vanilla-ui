/** Find and replace panel of the code editor. */
import { msg } from "../../core/i18n.js";
import { h } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { expandReplacement, findMatches } from "./commands.js";

export function createSearch({ id, disposer, text, selection, canReplace, show, replace, changed, closed, announce }) {
  const flags = { caseSensitive: false, wholeWord: false, regex: false };
  let matches = [];
  let current = -1;
  let error = false;
  let capped = false;

  const query = h("input", { type: "text", class: "vui-ce__field", "aria-label": msg("Find"), placeholder: msg("Find"), spellcheck: "false", autocomplete: "off" });
  const replacement = h("input", { type: "text", class: "vui-ce__field", "aria-label": msg("Replace with"), placeholder: msg("Replace with"), spellcheck: "false", autocomplete: "off" });
  const count = h("span", { class: "vui-ce__count", role: "status" });
  const button = (label, content, run, extra = {}) => {
    const node = h("button", { type: "button", class: "vui-ce__tool", "aria-label": label, title: label, ...extra }, content);
    listen(disposer, node, "click", run);
    return node;
  };
  const toggle = (name, label, short) => {
    const node = button(`${label} (${short})`, h("span", { class: "vui-ce__letter", "aria-hidden": "true" }, short), () => {
      flags[name] = !flags[name];
      node.setAttribute("aria-pressed", String(flags[name]));
      update(true);
    }, { "aria-pressed": "false" });
    return node;
  };
  const one = h("button", { type: "button", class: "vui-ce__action" }, msg("Replace"));
  const all = h("button", { type: "button", class: "vui-ce__action" }, msg("Replace all"));
  const replaceRow = h("div", { class: "vui-ce__searchrow" }, replacement, one, all);
  const element = h("div", { id: `${id}-search`, class: "vui-ce__search", role: "search", "aria-label": msg("Find and replace"), hidden: true },
    h("div", { class: "vui-ce__searchrow" }, query,
      toggle("caseSensitive", msg("Match case"), "Aa"), toggle("wholeWord", msg("Whole word"), "W"), toggle("regex", msg("Regular expression"), ".*"),
      count,
      button(msg("Previous match"), AppIcon({ name: "chevron-up" }), () => step(-1)),
      button(msg("Next match"), AppIcon({ name: "chevron-down" }), () => step(1)),
      button(msg("Close search"), AppIcon({ name: "close" }), () => close())),
    replaceRow);

  function report() {
    count.textContent = error ? msg("Invalid pattern") : !query.value ? "" : !matches.length ? msg("No results")
      : capped ? msg("{current} of {count}+", { current: current + 1, count: matches.length }) : msg("{current} of {count}", { current: current + 1, count: matches.length });
    query.setAttribute("aria-invalid", String(error));
    const none = !matches.length || !canReplace();
    // the browser drops the focus of a button that gets disabled, and Escape would then no longer reach the search bar
    if (none && [one, all].includes(/** @type {any} */ (document.activeElement))) query.focus();
    one.disabled = all.disabled = none;
  }

  /** Search again; `jump` moves to the first match at or after the selection. */
  function update(jump = false) {
    if (element.hidden) return;
    ({ matches, error, capped } = findMatches(text(), query.value, flags));
    const at = selection().start;
    current = matches.length ? Math.max(0, matches.findIndex((match) => match.from >= at)) : -1;
    report();
    if (jump && current >= 0) show(matches[current]);
    else changed();
  }

  function step(direction) {
    if (element.hidden) return open(false);
    if (!matches.length) return;
    const chosen = selection();
    const onMatch = matches[current] && chosen.start === matches[current].from && chosen.end === matches[current].to;
    // after the caret moved, start from where it is
    if (onMatch) current = (current + direction + matches.length) % matches.length;
    else {
      const after = matches.findIndex((match) => match.from >= chosen.end);
      current = direction > 0 ? Math.max(0, after) : (after < 0 ? matches.length : after) - 1;
      if (current < 0) current = matches.length - 1;
    }
    report();
    show(matches[current]);
  }

  const insertFor = (match) => (flags.regex ? expandReplacement(replacement.value, match.groups) : replacement.value);
  listen(disposer, one, "click", () => {
    const match = matches[current];
    if (!match) return;
    replace([{ from: match.from, to: match.to, insert: insertFor(match) }]);
    update(true);
  });
  listen(disposer, all, "click", () => {
    const total = matches.length;
    if (!total) return;
    replace(matches.map((match) => ({ from: match.from, to: match.to, insert: insertFor(match) })));
    announce(msg("{count} replaced", { count: total }));
  });

  function open(withReplace) {
    const chosen = selection();
    const picked = text().slice(chosen.start, chosen.end);
    element.hidden = false;
    replaceRow.hidden = !withReplace || !canReplace();
    if (picked && !picked.includes("\n")) query.value = picked;
    update(false);
    query.focus();
    query.select();
  }
  function close() {
    if (element.hidden) return;
    element.hidden = true;
    matches = [];
    current = -1;
    changed();
    closed();
  }

  listen(disposer, query, "input", () => update(true));
  listen(disposer, element, "keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === "Enter" && event.target === query) { event.preventDefault(); step(event.shiftKey ? -1 : 1); }
    else if (event.key === "Enter" && event.target === replacement) { event.preventDefault(); one.click(); }
  });

  return { element, open, close, step, refresh: () => update(false), isOpen: () => !element.hidden, matches: () => matches, index: () => current };
}
