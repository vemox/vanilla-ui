import { msg } from "../../core/i18n.js";
import { h, uid } from "../../core/element.js";
import { keepNativeMenuOff, listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { normalizeText } from "../data-display/data-table-model.js";
import { Modal } from "../overlays/modal.js";

/** Palettes that answer Ctrl/Cmd+K, oldest first. */
const SHORTCUT_OWNERS = [];

/**
 * Searchable list of commands in a modal dialog. Ctrl+K / Cmd+K toggles it unless `shortcut: false`; with several palettes on a
 * page, the newest one answers the shortcut.
 * @param {{ commands: {id?: string, label: string, group?: string, keywords?: string, hint?: string, disabled?: boolean, run?: () => void}[],
 *   label?: string, placeholder?: string, shortcut?: boolean, onSelect?: Function,
 *   filter?: (query: string, commands: any[]) => any[] }} options
 *   `filter` replaces the built-in matching: it gets the typed text and every command and returns the commands to show, in order
 *   (groups appear in the order their first command does). Use it for ranking, recent picks or a list for the empty query.
 */
export function CommandPalette({ commands = [], label = msg("Command palette"), placeholder = msg("Type a command…"), shortcut = true, onSelect, filter } = {}) {
  commands ??= [];
  const disposer = new Disposer();
  const id = uid("palette");
  let all = commands;
  let shown = [];
  let active = -1;
  const input = h("input", { type: "text", role: "combobox", "aria-label": label, "aria-expanded": "true", "aria-controls": `${id}-list`, "aria-autocomplete": "list", autocomplete: "off", spellcheck: "false",
    class: "vui-palette__input", placeholder, "data-autofocus": "" });
  const list = h("div", { id: `${id}-list`, role: "listbox", "aria-label": label, class: "vui-palette__list" });
  keepNativeMenuOff(disposer, list);
  const empty = h("p", { class: "vui-listbox__status", role: "status" });
  const modal = Modal({ ariaLabel: label, size: "md", showClose: false, className: "vui-palette", children: [input, list, empty] });
  const root = h("div", { class: "vui-contents" }, modal);

  const options = () => [...list.querySelectorAll("[role=option]")];
  function setActive(i) {
    active = i;
    options().forEach((el, n) => { el.setAttribute("aria-selected", String(n === i)); });
    const el = options()[i];
    if (el) { input.setAttribute("aria-activedescendant", el.id); el.scrollIntoView?.({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }
  function step(dir) {
    for (let k = 1; k <= shown.length; k++) {
      const i = (((active + dir * k) % shown.length) + shown.length) % shown.length;
      if (!shown[i].disabled) return setActive(i);
    }
  }
  function render() {
    const words = normalizeText(input.value).split(" ").filter(Boolean);
    const matches = typeof filter === "function" ? filter(input.value, all) ?? []
      : all.filter((c) => words.every((w) => normalizeText(`${c.label} ${c.group ?? ""} ${c.keywords ?? ""}`).includes(w)));
    const groups = new Map();
    for (const c of matches) groups.set(c.group ?? "", [...(groups.get(c.group ?? "") ?? []), c]);
    shown = [...groups.values()].flat();
    let n = 0;
    list.replaceChildren(...[...groups].map(([group, items], g) => h("div", { role: "group", "aria-labelledby": group ? `${id}-g${g}` : null },
      group ? h("div", { id: `${id}-g${g}`, class: "vui-palette__group", role: "presentation" }, group) : null,
      ...items.map((c) => {
        const i = n++;
        return h("div", { id: `${id}-o${i}`, role: "option", class: "vui-option", "data-index": String(i), "aria-disabled": c.disabled ? "true" : null }, h("span", {}, c.label), c.hint ? h("kbd", { class: "vui-kbd" }, c.hint) : null);
      }))));
    empty.textContent = shown.length ? "" : msg("No matching commands.");
    empty.hidden = shown.length > 0;
    active = -1;
    step(1);
  }
  function run(i) {
    const command = shown[i];
    if (!command || command.disabled) return;
    modal.close("select");
    command.run?.();
    onSelect?.(command);
  }
  function open() { input.value = ""; render(); if (!root.isConnected) document.body.append(root); modal.open(); }
  listen(disposer, input, "input", render);
  listen(disposer, input, "keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); step(1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); step(-1); }
    else if (event.key === "Enter") { event.preventDefault(); run(active); }
  });
  listen(disposer, list, "pointerdown", (event) => event.preventDefault());
  listen(disposer, list, "click", (event) => { const el = event.target.closest("[role=option]"); if (el) run(Number(el.dataset.index)); });
  // Several palettes on one page (a site search and an app's own): the shortcut belongs to the newest one alive.
  if (shortcut) {
    SHORTCUT_OWNERS.push(root);
    disposer.add(() => SHORTCUT_OWNERS.splice(SHORTCUT_OWNERS.indexOf(root), 1));
  }
  if (shortcut) listen(disposer, document, "keydown", (event) => {
    // the newest palette only, and not when the focused control already used the keys (an editor's link shortcut)
    if (SHORTCUT_OWNERS.at(-1) !== root || event.defaultPrevented) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      modal.isOpen() ? modal.close("shortcut") : open();
    }
  });
  disposer.add(() => modal.destroy());
  return defineComponent(root, "command-palette", disposer, { open, close: () => modal.close(), isOpen: () => modal.isOpen(), setCommands(next) { all = next; if (modal.isOpen()) render(); } });
}
