import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { Button } from "../actions/button.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import { Input } from "../inputs/text-field.js";
import { Modal } from "../overlays/modal.js";
import { DropdownMenu } from "../overlays/menu.js";
import { readStored, writeStored } from "./shared.js";

/** A panel that opens under a trigger: outside press and Escape close it, focus goes back to the trigger, the browser menu stays off. */
function popup(trigger, panel, disposer, { matchWidth = true, onOpen, onClose } = {}) {
  // the frame around the button, not the button: panel and field share the same left and right edge
  const floating = createFloating({ anchor: trigger.parentElement ?? trigger, floating: panel, placement: "bottom-start", offset: 4, matchWidth, constrainHeight: true });
  panel.style.zIndex = "var(--vui-z-dropdown)";
  keepNativeMenuOff(disposer, panel);
  let open = false;
  const api = {
    isOpen: () => open,
    open() { if (open || trigger.disabled) return; open = true; floating.show(); trigger.setAttribute("aria-expanded", "true"); onOpen?.(); },
    close(restore = true) {
      if (!open) return;
      open = false;
      floating.hide();
      trigger.setAttribute("aria-expanded", "false");
      onClose?.();
      if (restore) trigger.focus();
    },
  };
  onOutsidePress(() => [trigger, panel], () => api.close(false), disposer);
  listen(disposer, panel, "keydown", (event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); api.close(); } });
  disposer.add(() => floating.destroy());
  return api;
}

/** Depth-first list of nodes with their path. */
function walk(nodes, parents = []) {
  return (nodes ?? []).flatMap((node) => [{ node, path: [...parents, node] }, ...walk(node.children, [...parents, node])]);
}

/* ------------------------------------------------------------------ TreeSelect */

/**
 * Choose from options that nest (folders, departments, categories): a combobox button that opens a tree. Up and Down move through the
 * visible items, Right opens a branch (or moves into it), Left closes it (or goes to the parent), Enter or a click chooses (a branch that
 * cannot be chosen opens or closes instead), typing a
 * letter jumps to the next item starting with it, Escape closes and returns focus. With `multiple`, items are checkable and the list
 * stays open; the value is then an array. `selectable: "leaves"` lets only items without children be chosen.
 * @param {import("../../types.js").FieldOptions & { options: { value: string, label: string, children?: any[], disabled?: boolean }[], multiple?: boolean,
 *   selectable?: "all"|"leaves", placeholder?: string, value?: any, defaultValue?: any, onChange?: (value: any, event?: Event) => void }} options
 */
export function TreeSelect(options) {
  const props = withDefaults({ options: [], selectable: "all", placeholder: msg("Choose…") }, options);
  warnUnless(props.label || props.ariaLabel, "TreeSelect needs a `label`");
  const disposer = new Disposer();
  const id = props.id ?? uid("tree-select");
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const valueText = h("span", { class: "vui-select__value" });
  const trigger = h("button", { id, type: "button", role: "combobox", "aria-haspopup": "tree", "aria-expanded": "false", class: "vui-input__control vui-select__button" }, valueText);
  const shell = h("div", { class: "vui-input vui-select", "data-size": props.size ?? "md" }, trigger, h("span", { class: "vui-select__chevron", "aria-hidden": "true" }));
  const tree = h("ul", { id: `${id}-tree`, role: "tree", class: "vui-popup vui-tree-select__tree", tabindex: "-1", "aria-labelledby": `${id}-label` });
  if (props.multiple) tree.setAttribute("aria-multiselectable", "true");
  trigger.setAttribute("aria-controls", tree.id);
  field.labelEl.id = `${id}-label`;
  field.bind(trigger);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl);
  const expanded = new Set();
  let active = null;
  const all = () => walk(props.options);
  const byValue = (value) => all().find((e) => e.node.value === value);
  const choosable = (node) => !node.disabled && (props.selectable !== "leaves" || !node.children?.length);
  let pop = null;
  const form = formControl({
    props, name: "tree-select", root: field.root, control: trigger, disposer, messages: field, fallback: props.multiple ? [] : null,
    coerce: (v) => (props.multiple ? (Array.isArray(v) ? v.map(String) : []) : v == null || v === "" ? null : String(v)),
    render: (value) => {
      const labels = (props.multiple ? value : value == null ? [] : [value]).map((v) => byValue(v)?.node.label).filter(Boolean);
      valueText.textContent = labels.length ? labels.join(", ") : props.placeholder;
      valueText.toggleAttribute("data-placeholder", !labels.length);
      trigger.disabled = Boolean(props.disabled);
      if (pop?.isOpen()) draw();
    },
    api: {
      update(patch) { assignOptions(props, patch); form.element.setValue(form.get()); },
      open: () => openTree(),
      close: () => pop.close(false),
      isOpen: () => pop.isOpen(),
    },
  });
  const selected = (value) => (props.multiple ? form.get().includes(value) : form.get() === value);
  pop = popup(trigger, tree, disposer, { onOpen: () => { draw(); focusActive(); } });
  function visibleItems() { return [...tree.querySelectorAll("[role=treeitem]")].filter((li) => !li.closest("[role=group][hidden]")); }
  function draw() {
    const make = (nodes, level) => nodes.map((node) => {
      const branch = Boolean(node.children?.length);
      const open = expanded.has(node.value);
      const li = h("li", { role: "treeitem", class: "vui-tree-select__item", "data-value": node.value, "aria-level": String(level), tabindex: "-1",
        "aria-selected": String(selected(node.value)), "aria-expanded": branch ? String(open) : undefined, "aria-disabled": choosable(node) ? undefined : "true" },
      h("span", { class: "vui-tree-select__row", style: { paddingInlineStart: `${0.5 + (level - 1) * 1.125}rem` } },
        h("span", { class: "vui-tree-select__twisty", "aria-hidden": "true" }, branch ? AppIcon({ name: "chevron-right", size: 14 }) : null),
        h("span", { class: "vui-tree-select__label" }, node.label),
        h("span", { class: "vui-tree-select__check", "aria-hidden": "true" }, AppIcon({ name: "check", size: 14 }))));
      if (branch) li.append(h("ul", { role: "group", hidden: !open }, ...make(node.children, level + 1)));
      return li;
    });
    tree.replaceChildren(...make(props.options, 1));
  }
  function focusActive() {
    const items = visibleItems();
    const current = (active && items.find((li) => li.dataset.value === active)) ?? items.find((li) => li.getAttribute("aria-selected") === "true") ?? items[0];
    for (const li of items) li.tabIndex = li === current ? 0 : -1;
    active = current?.dataset.value ?? null;
    current?.focus();
  }
  function openTree() {
    // open the branches leading to the chosen items, so they can be seen
    for (const value of props.multiple ? form.get() : [form.get()]) for (const part of byValue(value)?.path.slice(0, -1) ?? []) expanded.add(part.value);
    pop.open();
  }
  function choose(value, event) {
    const entry = byValue(value);
    if (!entry || !choosable(entry.node)) return;
    if (props.multiple) {
      const now = form.get();
      form.commit(now.includes(value) ? now.filter((v) => v !== value) : [...now, value], event);
      draw();
      focusActive();
    } else {
      form.commit(value, event);
      pop.close();
    }
  }
  function toggle(value, open) {
    if (open) expanded.add(value); else expanded.delete(value);
    draw();
    focusActive();
  }
  listen(disposer, trigger, "click", () => (pop.isOpen() ? pop.close() : openTree()));
  listen(disposer, trigger, "keydown", (event) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) { event.preventDefault(); openTree(); } });
  listen(disposer, tree, "click", (event) => {
    const li = /** @type {HTMLElement} */ (event.target).closest?.("[role=treeitem]");
    if (!li) return;
    event.stopPropagation();
    active = li.dataset.value;
    const twisty = /** @type {HTMLElement} */ (event.target).closest?.(".vui-tree-select__twisty");
    const entry = byValue(li.dataset.value);
    if (twisty && entry?.node.children?.length) toggle(li.dataset.value, !expanded.has(li.dataset.value));
    else if (entry && !choosable(entry.node) && entry.node.children?.length) toggle(li.dataset.value, !expanded.has(li.dataset.value));
    else choose(li.dataset.value, event);
  });
  listen(disposer, tree, "keydown", (event) => {
    const items = visibleItems();
    const li = /** @type {HTMLElement} */ (document.activeElement)?.closest?.("[role=treeitem]");
    if (!li) return;
    const at = items.indexOf(li);
    const entry = byValue(li.dataset.value);
    const branch = Boolean(entry?.node.children?.length);
    const go = (target) => { if (target) { active = target.dataset.value; focusActive(); } };
    const rtl = getComputedStyle(tree).direction === "rtl";
    const key = rtl && event.key === "ArrowRight" ? "ArrowLeft" : rtl && event.key === "ArrowLeft" ? "ArrowRight" : event.key;
    if (key === "ArrowDown") go(items[at + 1]);
    else if (key === "ArrowUp") go(items[at - 1]);
    else if (key === "Home") go(items[0]);
    else if (key === "End") go(items.at(-1));
    else if (key === "ArrowRight") { if (branch && !expanded.has(li.dataset.value)) toggle(li.dataset.value, true); else if (branch) go(items[at + 1]); }
    else if (key === "ArrowLeft") {
      if (branch && expanded.has(li.dataset.value)) toggle(li.dataset.value, false);
      else go(li.parentElement?.closest("[role=treeitem]"));
    } else if (key === "Enter" || key === " ") {
      if (entry && !choosable(entry.node) && branch) toggle(li.dataset.value, !expanded.has(li.dataset.value));
      else choose(li.dataset.value, event);
    } else if (key === "Tab") { pop.close(false); return; }
    else if (key.length === 1 && /\S/.test(key)) {
      const lower = key.toLowerCase();
      const order = [...items.slice(at + 1), ...items.slice(0, at + 1)];
      go(order.find((item) => item.querySelector(".vui-tree-select__label").textContent.toLowerCase().startsWith(lower)));
    } else return;
    event.preventDefault();
  });
  return form.element;
}

/* ------------------------------------------------------------------ Cascader */

/**
 * Choose a path through nested options (country, region, city): a combobox button opens columns side by side; choosing an item with
 * children opens the next column, choosing a leaf sets the value and closes. Up and Down move in a column, Right (or Enter) goes into
 * an item's children, Left goes back a column, Escape closes. The value is the path of values (["eu", "de", "berlin"]); the button shows
 * the labels joined with " / ".
 * @param {import("../../types.js").FieldOptions & { options: { value: string, label: string, children?: any[], disabled?: boolean }[], placeholder?: string,
 *   separator?: string, changeOnSelect?: boolean, value?: string[], defaultValue?: string[], onChange?: (path: string[], event?: Event) => void }} options
 */
export function Cascader(options) {
  const props = withDefaults({ options: [], placeholder: msg("Choose…"), separator: " / " }, options);
  warnUnless(props.label || props.ariaLabel, "Cascader needs a `label`");
  const disposer = new Disposer();
  const id = props.id ?? uid("cascader");
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const valueText = h("span", { class: "vui-select__value" });
  const trigger = h("button", { id, type: "button", role: "combobox", "aria-haspopup": "listbox", "aria-expanded": "false", class: "vui-input__control vui-select__button" }, valueText);
  const shell = h("div", { class: "vui-input vui-select", "data-size": props.size ?? "md" }, trigger, h("span", { class: "vui-select__chevron", "aria-hidden": "true" }));
  const panel = h("div", { id: `${id}-panel`, class: "vui-popup vui-cascader__panel" });
  trigger.setAttribute("aria-controls", panel.id);
  field.labelEl.id = `${id}-label`;
  field.bind(trigger);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl);
  let trail = [];
  let column = 0;
  const nodesAt = (path) => path.reduce((list, value) => list.find((n) => n.value === value)?.children ?? [], props.options);
  const labelsOf = (path) => { let list = props.options; return path.map((value) => { const node = list.find((n) => n.value === value); list = node?.children ?? []; return node?.label ?? value; }); };
  const form = formControl({
    props, name: "cascader", root: field.root, control: trigger, disposer, messages: field, fallback: [], coerce: (v) => (Array.isArray(v) ? v.map(String) : []),
    render: (value) => { valueText.textContent = value.length ? labelsOf(value).join(props.separator) : props.placeholder; valueText.toggleAttribute("data-placeholder", !value.length); trigger.disabled = Boolean(props.disabled); },
    api: {
      update(patch) { assignOptions(props, patch); form.element.setValue(form.get()); },
      open: () => pop.open(),
      isOpen: () => pop.isOpen(),
      /** Labels of the chosen path. */
      getLabels: () => labelsOf(form.get()),
    },
  });
  const pop = popup(trigger, panel, disposer, { matchWidth: false, onOpen: () => { trail = form.get().slice(0, -1); column = trail.length; draw(); focusIn(column, form.get().at(-1)); } });
  function draw() {
    const columns = [];
    for (let depth = 0; depth <= trail.length; depth++) {
      const list = nodesAt(trail.slice(0, depth));
      if (!list.length) break;
      const chosen = form.get();
      columns.push(h("ul", { role: "listbox", class: "vui-cascader__column", "data-depth": String(depth), "aria-label": depth === 0 ? (props.label ?? "") : labelsOf(trail.slice(0, depth)).at(-1) },
        ...list.map((node) => h("li", { role: "option", class: "vui-cascader__option", "data-value": node.value, tabindex: "-1",
          "aria-selected": String(trail[depth] === node.value || (chosen[depth] === node.value && chosen.length === depth + 1)), "aria-disabled": node.disabled ? "true" : undefined },
        h("span", {}, node.label), node.children?.length ? AppIcon({ name: "chevron-right", size: 14, className: "vui-cascader__more" }) : null))));
    }
    panel.replaceChildren(...columns);
  }
  function focusIn(depth, value) {
    const col = panel.querySelector(`[data-depth="${depth}"]`) ?? panel.querySelector("[data-depth]");
    const items = [...(col?.querySelectorAll("[role=option]:not([aria-disabled=true])") ?? [])];
    const target = items.find((li) => li.dataset.value === value) ?? items[0];
    for (const li of panel.querySelectorAll("[role=option]")) li.tabIndex = -1;
    if (target) { target.tabIndex = 0; target.focus(); column = Number(col.dataset.depth); }
  }
  function pick(depth, value, event) {
    const node = nodesAt(trail.slice(0, depth)).find((n) => n.value === value);
    if (!node || node.disabled) return;
    trail = [...trail.slice(0, depth), value];
    if (node.children?.length) {
      if (props.changeOnSelect) form.commit([...trail], event);
      draw();
      focusIn(depth + 1);
    } else {
      form.commit([...trail], event);
      trail = trail.slice(0, -1);
      pop.close();
    }
  }
  listen(disposer, trigger, "click", () => (pop.isOpen() ? pop.close() : pop.open()));
  listen(disposer, trigger, "keydown", (event) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) { event.preventDefault(); pop.open(); } });
  listen(disposer, panel, "click", (event) => {
    const li = /** @type {HTMLElement} */ (event.target).closest?.("[role=option]");
    if (li) pick(Number(li.closest("[data-depth]").dataset.depth), li.dataset.value, event);
  });
  listen(disposer, panel, "keydown", (event) => {
    const li = /** @type {HTMLElement} */ (document.activeElement)?.closest?.("[role=option]");
    if (!li) return;
    const depth = Number(li.closest("[data-depth]").dataset.depth);
    const items = [...li.parentElement.querySelectorAll("[role=option]:not([aria-disabled=true])")];
    const at = items.indexOf(li);
    const move = (target) => { if (target) { for (const x of panel.querySelectorAll("[role=option]")) x.tabIndex = -1; target.tabIndex = 0; target.focus(); } };
    const rtl = getComputedStyle(panel).direction === "rtl";
    const key = rtl && event.key === "ArrowRight" ? "ArrowLeft" : rtl && event.key === "ArrowLeft" ? "ArrowRight" : event.key;
    if (key === "ArrowDown") move(items[(at + 1) % items.length]);
    else if (key === "ArrowUp") move(items[(at - 1 + items.length) % items.length]);
    else if (key === "Home") move(items[0]);
    else if (key === "End") move(items.at(-1));
    else if (key === "ArrowRight") { if (li.querySelector(".vui-cascader__more")) pick(depth, li.dataset.value, event); }
    else if (key === "ArrowLeft") { if (depth > 0) { const back = trail[depth - 1]; trail = trail.slice(0, depth - 1); draw(); focusIn(depth - 1, back); } }
    else if (key === "Enter" || key === " ") pick(depth, li.dataset.value, event);
    else if (key === "Tab") { pop.close(false); return; }
    else return;
    event.preventDefault();
  });
  return form.element;
}

/* ------------------------------------------------------------------ EmojiPicker */

const EMOJI = [
  ["Smileys", "😀 grinning;😃 smiley;😄 smile;😁 grin;😆 laughing;😅 sweat smile;🤣 rolling on the floor laughing;😂 joy tears;🙂 slightly smiling;😉 wink;😊 blush;😇 halo innocent;🥰 hearts love;😍 heart eyes;🤩 star struck;😘 kiss;😋 yum;😛 tongue;🤔 thinking;🤨 raised eyebrow;😐 neutral;😑 expressionless;😶 no mouth;🙄 eye roll;😏 smirk;😬 grimace;😌 relieved;😴 sleeping;😷 mask sick;🤒 thermometer ill;🤯 mind blown;🥳 party;😎 cool sunglasses;🤓 nerd;😕 confused;😟 worried;😮 open mouth surprised;😢 cry tear;😭 sob;😱 scream;😤 triumph huff;😡 angry pout;🤬 cursing;💀 skull;👻 ghost;🤖 robot"],
  ["People", "👋 wave hello;🤚 raised back of hand;✋ raised hand stop;👌 ok;✌️ victory peace;🤞 crossed fingers luck;🤙 call me;👈 point left;👉 point right;👆 point up;👇 point down;👍 thumbs up yes;👎 thumbs down no;👏 clap applause;🙌 raised hands celebrate;🤝 handshake deal;🙏 pray thanks please;💪 muscle strong;👀 eyes look;🧠 brain;🫶 heart hands"],
  ["Nature", "🐶 dog;🐱 cat;🦊 fox;🐻 bear;🐼 panda;🐨 koala;🦁 lion;🐸 frog;🐵 monkey;🐔 chicken;🐧 penguin;🦉 owl;🐝 bee;🦋 butterfly;🐢 turtle;🐙 octopus;🌵 cactus;🌲 tree evergreen;🌸 blossom flower;🌻 sunflower;🍀 clover luck;🔥 fire hot;⭐ star;🌙 moon night;☀️ sun;🌈 rainbow;❄️ snowflake cold;🌊 wave ocean"],
  ["Food", "🍎 apple;🍋 lemon;🍌 banana;🍉 watermelon;🍓 strawberry;🍒 cherries;🥑 avocado;🥕 carrot;🌽 corn;🍞 bread;🧀 cheese;🍕 pizza;🍔 burger;🌮 taco;🍣 sushi;🍜 noodles ramen;🍩 doughnut;🍪 cookie;🎂 birthday cake;🍫 chocolate;☕ coffee;🍵 tea;🍺 beer;🍷 wine;🥤 drink"],
  ["Activity", "⚽ soccer football;🏀 basketball;🎾 tennis;🏆 trophy win;🥇 gold medal first;🎉 party popper tada;🎊 confetti;🎁 gift present;🎈 balloon;🎮 game controller;🎲 dice;🎯 target bullseye;🎨 art palette;🎵 music note;🎧 headphones;📚 books;✏️ pencil;💡 idea light bulb;🚀 rocket launch;✈️ airplane travel;🚗 car;🏠 house home"],
  ["Symbols", "❤️ red heart love;🧡 orange heart;💛 yellow heart;💚 green heart;💙 blue heart;💜 purple heart;🖤 black heart;💔 broken heart;✨ sparkles;💯 hundred perfect;✅ check done yes;❌ cross no;⚠️ warning;❓ question;❗ exclamation;➕ plus;➖ minus;🔒 lock;🔑 key;📌 pin;📎 paperclip;🔔 bell notification;⏰ alarm clock;📅 calendar;💬 speech bubble comment;🗑️ wastebasket trash"],
].map(([group, list]) => ({ group, items: list.split(";").map((entry) => { const at = entry.indexOf(" "); return { char: entry.slice(0, at), name: entry.slice(at + 1) }; }) }));
/** The emoji EmojiPicker offers, by group, with search names. */
export const EMOJI_GROUPS = EMOJI;

/**
 * Pick an emoji (a reaction, a status): a search field that filters by name ("heart", "thumbs"), then a grid grouped by kind with a
 * "Recently used" row (remembered with `storageKey`). Arrow keys move through the grid (one Tab stop), Enter or a click picks. Each
 * emoji is a button named by its words, so screen readers say "thumbs up" rather than reading the character.
 * @param {{ label?: string, onSelect?: (emoji: { char: string, name: string }) => void, storageKey?: string, columns?: number, recentLimit?: number,
 *   searchLabel?: string, className?: string }} [options]
 */
export function EmojiPicker(options = {}) {
  const props = withDefaults({ label: msg("Emoji"), columns: 8, recentLimit: 16 }, options);
  const disposer = new Disposer();
  const search = h("input", { type: "search", class: "vui-control vui-emoji__search", autocomplete: "off", spellcheck: "false" });
  const grid = h("div", { class: "vui-emoji__grid" });
  const empty = h("p", { class: "vui-emoji__empty", role: "status" });
  const root = h("div", { class: ["vui-emoji", props.className].filter(Boolean).join(" "), role: "group" }, search, grid, empty);
  let cells = [];
  let focusIndex = 0;
  const recent = () => { try { return JSON.parse(readStored(props.storageKey) ?? "[]").filter((r) => r?.char); } catch { return []; } };
  function draw() {
    root.setAttribute("aria-label", props.label);
    search.setAttribute("aria-label", props.searchLabel ?? msg("Search emoji"));
    search.placeholder = props.searchLabel ?? msg("Search emoji");
    grid.style.setProperty("--vui-emoji-columns", String(props.columns));
    const query = search.value.trim().toLowerCase();
    const words = query.split(/\s+/).filter(Boolean);
    const match = (item) => words.every((w) => item.name.toLowerCase().includes(w));
    const groups = [
      ...(!query && recent().length ? [{ group: msg("Recently used"), items: recent() }] : []),
      ...EMOJI.map((g) => ({ group: g.group, items: g.items.filter(match) })),
    ].filter((g) => g.items.length);
    cells = [];
    grid.replaceChildren(...groups.map((g) => {
      const headingId = uid("emoji-group");
      return h("section", { class: "vui-emoji__group", "aria-labelledby": headingId }, h("h3", { id: headingId, class: "vui-emoji__heading" }, g.group),
        h("div", { class: "vui-emoji__cells", role: "list" }, ...g.items.map((item) => {
          const b = h("button", { type: "button", class: "vui-emoji__cell", "aria-label": item.name, title: item.name, tabindex: "-1", "data-char": item.char }, h("span", { "aria-hidden": "true" }, item.char));
          b.addEventListener("click", () => choose(item));
          cells.push(b);
          return h("span", { role: "listitem" }, b);
        })));
    }));
    empty.textContent = cells.length ? "" : msg("No emoji match “{query}”.", { query: search.value.trim() });
    focusIndex = Math.min(focusIndex, Math.max(0, cells.length - 1));
    cells.forEach((c, i) => { c.tabIndex = i === focusIndex ? 0 : -1; });
  }
  function choose(item) {
    if (props.storageKey) writeStored(props.storageKey, JSON.stringify([item, ...recent().filter((r) => r.char !== item.char)].slice(0, props.recentLimit)));
    props.onSelect?.(item);
  }
  listen(disposer, search, "input", () => { focusIndex = 0; draw(); });
  listen(disposer, search, "keydown", (event) => { if (event.key === "ArrowDown" && cells.length) { event.preventDefault(); cells[focusIndex].focus(); } });
  listen(disposer, grid, "keydown", (event) => {
    const at = cells.indexOf(/** @type {any} */ (document.activeElement));
    if (at < 0) return;
    const cols = props.columns;
    const rtl = getComputedStyle(grid).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: cols, ArrowUp: -cols, Home: -Infinity, End: Infinity }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    let next = step === -Infinity ? 0 : step === Infinity ? cells.length - 1 : at + step;
    if (event.key === "ArrowUp" && next < 0) { search.focus(); return; }
    next = Math.max(0, Math.min(cells.length - 1, next));
    cells[at].tabIndex = -1;
    focusIndex = next;
    cells[next].tabIndex = 0;
    cells[next].focus();
  });
  listen(disposer, grid, "focusin", (event) => { const at = cells.indexOf(/** @type {any} */ (event.target)); if (at >= 0) focusIndex = at; });
  draw();
  return defineComponent(root, "emoji-picker", disposer, {
    update(patch) { assignOptions(props, patch); draw(); },
    /** Filter as if typed into the search field. */
    search(query) { search.value = query; focusIndex = 0; draw(); },
    getRecent: recent,
    focus: (o) => search.focus(o),
  });
}

/* ------------------------------------------------------------------ SortMenu */

/**
 * "Sort by" for a list or board: a button that says what the order is ("Sort: Updated, newest first") and opens a menu with the fields
 * and the direction as two groups of radio items. The value is `{ field, direction }`.
 * @param {{ fields: { value: string, label: string, ascending?: string, descending?: string }[], value?: { field: string, direction: "asc"|"desc" },
 *   defaultValue?: { field: string, direction: "asc"|"desc" }, label?: string, size?: string, onChange?: (value: { field: string, direction: string }) => void, className?: string }} options
 */
export function SortMenu(options) {
  const props = withDefaults({ fields: [], label: msg("Sort"), size: "sm" }, options);
  const disposer = new Disposer();
  let value = { field: props.fields[0]?.value, direction: "asc", ...(props.defaultValue ?? {}), ...(props.value ?? {}) };
  const trigger = Button({ label: "", variant: "outline", size: props.size, iconStart: "sort" });
  const field = () => props.fields.find((f) => f.value === value.field) ?? props.fields[0];
  const words = (f, dir) => (dir === "asc" ? f?.ascending ?? msg("ascending") : f?.descending ?? msg("descending"));
  // "newest first" reads right after the comma in the button, and as an item of its own it starts with a capital
  const capital = (text) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
  const items = () => [
    { type: "label", label: msg("Sort by") },
    ...props.fields.map((f) => ({ type: "radio", group: "field", label: f.label, checked: f.value === value.field, onSelect: () => set({ ...value, field: f.value }) })),
    { type: "separator" },
    { type: "label", label: msg("Order") },
    ...["asc", "desc"].map((dir) => ({ type: "radio", group: "direction", label: capital(words(field(), dir)), checked: value.direction === dir, onSelect: () => set({ ...value, direction: dir }) })),
  ];
  const menu = DropdownMenu({ trigger, items: items(), label: props.label });
  const root = h("span", { class: ["vui-sort-menu", props.className].filter(Boolean).join(" ") }, menu);
  function paint() {
    const f = field();
    const text = `${props.label}: ${f?.label ?? ""}, ${words(f, value.direction)}`;
    trigger.update({ label: text, iconStart: value.direction === "asc" ? "sort-asc" : "sort-desc" });
    menu.update?.({ items: items() });
  }
  function set(next, user = true) {
    value = { field: next.field, direction: next.direction === "desc" ? "desc" : "asc" };
    paint();
    if (user) props.onChange?.({ ...value });
  }
  disposer.add(() => menu.destroy?.());
  paint();
  return defineComponent(root, "sort-menu", disposer, {
    getValue: () => ({ ...value }),
    setValue: (next) => set({ ...value, ...next }, false),
    update(patch) { assignOptions(props, patch); if (patch.value) value = { ...value, ...patch.value }; paint(); },
    open: () => menu.open?.(),
    trigger,
  });
}

/* ------------------------------------------------------------------ ViewSwitcher */

/**
 * Switch how a collection is shown (list, board, calendar): a radio group of icon buttons that remembers the choice (`storageKey`)
 * and names the region it controls (`controls`). Arrow keys move and choose, like any radio group.
 * @param {{ label?: string, views: { value: string, label: string, icon?: string }[], value?: string, defaultValue?: string, storageKey?: string,
 *   controls?: string, iconOnly?: boolean, onChange?: (value: string) => void, className?: string }} options
 */
export function ViewSwitcher(options) {
  const props = withDefaults({ label: msg("View"), views: [], iconOnly: true }, options);
  const disposer = new Disposer();
  const name = uid("view");
  const root = h("div", { class: ["vui-view-switcher", props.className].filter(Boolean).join(" "), role: "radiogroup" });
  const stored = readStored(props.storageKey);
  let value = props.value ?? (props.views.some((v) => v.value === stored) ? stored : props.defaultValue ?? props.views[0]?.value);
  function draw() {
    root.setAttribute("aria-label", props.label);
    if (props.controls) root.setAttribute("aria-controls", props.controls); else root.removeAttribute("aria-controls");
    root.replaceChildren(...props.views.map((view) => {
      const input = h("input", { type: "radio", name, value: view.value, class: "vui-view-switcher__input", "aria-label": props.iconOnly ? view.label : undefined });
      input.checked = view.value === value;
      input.addEventListener("change", () => set(view.value, true));
      return h("label", { class: "vui-view-switcher__option", title: props.iconOnly ? view.label : undefined }, input,
        ...(view.icon ? [AppIcon({ name: view.icon })] : []), ...(props.iconOnly && view.icon ? [] : [h("span", {}, view.label)]));
    }));
  }
  function set(next, user = false) {
    if (!props.views.some((v) => v.value === next)) return;
    value = next;
    writeStored(props.storageKey, value);
    for (const input of root.querySelectorAll("input")) input.checked = input.value === value;
    if (user) props.onChange?.(value);
  }
  draw();
  return defineComponent(root, "view-switcher", disposer, {
    getValue: () => value,
    setValue: (next) => set(next),
    update(patch) { assignOptions(props, patch); if (patch.value) value = patch.value; draw(); },
  });
}

/* ------------------------------------------------------------------ DensityControl */

const DENSITIES = ["compact", "normal", "comfortable"];

/**
 * How tightly lists and tables are packed: Compact, Normal or Comfortable, as a small radio group. It sets `data-density` on `target`
 * (default: the document); Table and MemberRow rows inside follow it (pass the same value to DataTable's `density`, which has its own).
 * It remembers the choice with `storageKey` and calls `onChange`.
 * @param {{ label?: string, value?: "compact"|"normal"|"comfortable", defaultValue?: "compact"|"normal"|"comfortable", target?: HTMLElement, storageKey?: string,
 *   onChange?: (value: string) => void, className?: string }} [options]
 */
export function DensityControl(options = {}) {
  const props = withDefaults({ label: msg("Density") }, options);
  const disposer = new Disposer();
  const name = uid("density");
  const root = h("div", { class: ["vui-density", props.className].filter(Boolean).join(" "), role: "radiogroup" });
  const stored = readStored(props.storageKey);
  let value = props.value ?? (DENSITIES.includes(stored) ? stored : props.defaultValue ?? "normal");
  const labels = () => ({ compact: msg("Compact"), normal: msg("Normal"), comfortable: msg("Comfortable") });
  const icon = { compact: "list-bullet", normal: "menu", comfortable: "layout-dashboard" };
  const target = () => props.target ?? document.documentElement;
  const before = new Map();
  function apply() {
    const el = target();
    if (!before.has(el)) before.set(el, el.getAttribute("data-density"));
    el.setAttribute("data-density", value);
  }
  // give the targets back the density they had before this control
  disposer.add(() => { for (const [el, old] of before) { if (old == null) el.removeAttribute("data-density"); else el.setAttribute("data-density", old); } });
  function draw() {
    root.setAttribute("aria-label", props.label);
    root.replaceChildren(...DENSITIES.map((d) => {
      const input = h("input", { type: "radio", name, value: d, class: "vui-view-switcher__input" });
      input.checked = d === value;
      input.addEventListener("change", () => set(d, true));
      return h("label", { class: "vui-view-switcher__option" }, input, AppIcon({ name: icon[d] }), h("span", {}, labels()[d]));
    }));
  }
  function set(next, user = false) {
    if (!DENSITIES.includes(next)) return;
    value = next;
    writeStored(props.storageKey, value);
    apply();
    for (const input of root.querySelectorAll("input")) input.checked = input.value === value;
    if (user) props.onChange?.(value);
  }
  draw();
  apply();
  return defineComponent(root, "density-control", disposer, {
    getValue: () => value,
    setValue: (next) => set(next),
    update(patch) { assignOptions(props, patch); if (patch.value) value = patch.value; draw(); apply(); },
  });
}

/* ------------------------------------------------------------------ SavedViewMenu */

/**
 * Saved views of a list (filters, sort, columns): a menu button named after the current view that lists the saved ones (radio items),
 * "Save as new view…" (asks for a name in a small dialog, then calls `getState()` and stores it) and "Delete this view". Views are kept
 * in `storageKey` when given; `onApply(view)` receives the view to restore.
 * @param {{ label?: string, views?: { id: string, name: string, state?: any }[], current?: string, storageKey?: string, getState?: () => any,
 *   onApply?: (view: { id: string, name: string, state?: any }) => void, onChange?: (views: any[]) => void, className?: string }} [options]
 */
export function SavedViewMenu(options = {}) {
  const props = withDefaults({ label: msg("Views"), views: [] }, options);
  const disposer = new Disposer();
  const load = () => { try { const saved = JSON.parse(readStored(props.storageKey) ?? "null"); return Array.isArray(saved) ? saved : props.views; } catch { return props.views; } };
  let views = load();
  let current = props.current ?? views[0]?.id ?? null;
  const trigger = Button({ label: "", variant: "outline", size: "sm", iconStart: "layers", iconEnd: "chevron-down" });
  const items = () => [
    ...(views.length ? views.map((v) => ({ type: "radio", group: "views", label: v.name, checked: v.id === current, onSelect: () => apply(v.id) })) : [{ type: "label", label: msg("No saved views yet") }]),
    { type: "separator" },
    { label: msg("Save as new view…"), icon: "plus", onSelect: () => ask() },
    ...(current ? [{ label: msg("Delete this view"), icon: "trash", destructive: true, onSelect: () => deleteView(current) }] : []),
  ];
  const menu = DropdownMenu({ trigger, items: items(), label: props.label });
  const root = h("span", { class: ["vui-saved-views", props.className].filter(Boolean).join(" ") }, menu);
  let dialog = null;
  function persist() { writeStored(props.storageKey, JSON.stringify(views)); props.onChange?.(views.map((v) => ({ ...v }))); }
  function paint() {
    const view = views.find((v) => v.id === current);
    trigger.update({ label: view ? view.name : props.label });
    trigger.setAttribute("aria-label", `${props.label}: ${view ? view.name : msg("none")}`);
    menu.update?.({ items: items() });
  }
  function apply(id) {
    const view = views.find((v) => v.id === id);
    if (!view) return;
    current = id;
    paint();
    props.onApply?.({ ...view });
  }
  function save(name) {
    const clean = String(name ?? "").trim();
    if (!clean) return null;
    const view = { id: uid("view"), name: clean, state: props.getState?.() };
    views = [...views, view];
    current = view.id;
    persist();
    paint();
    return view;
  }
  function deleteView(id) {
    views = views.filter((v) => v.id !== id);
    if (current === id) current = views[0]?.id ?? null;
    persist();
    paint();
  }
  function ask() {
    dialog?.destroy?.();
    const field = Input({ label: msg("Name"), required: true, autocomplete: "off" });
    const form = h("form", { class: "vui-saved-views__form", novalidate: true }, field);
    dialog = Modal({ title: msg("Save view"), size: "sm", children: form, footer: [Button({ label: msg("Cancel"), variant: "ghost", onClick: () => dialog.close() }), Button({ label: msg("Save"), onClick: () => submit() })] });
    const submit = () => { if (!field.validate()) { field.focus(); return; } save(field.getValue()); dialog.close(); trigger.focus(); };
    form.addEventListener("submit", (event) => { event.preventDefault(); submit(); });
    root.append(dialog);
    dialog.open();
    requestAnimationFrame(() => field.focus());
  }
  disposer.add(() => { menu.destroy?.(); dialog?.destroy?.(); });
  paint();
  return defineComponent(root, "saved-view-menu", disposer, {
    getViews: () => views.map((v) => ({ ...v })),
    getCurrent: () => current,
    apply,
    save,
    deleteView,
    update(patch) { assignOptions(props, patch); if (patch.views) views = patch.views; if (patch.current) current = patch.current; paint(); },
    trigger,
  });
}

/* ------------------------------------------------------------------ Hotkey */

const isMac = () => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? "") || /Mac OS X/.test(globalThis.navigator?.userAgent ?? "");
/** "mod+shift+k" -> { key: "k", ctrl, meta, shift, alt }; "mod" is ⌘ on Apple systems and Ctrl elsewhere. */
export function parseHotkey(combo, mac = isMac()) {
  const parts = String(combo).toLowerCase().split("+").map((p) => p.trim()).filter(Boolean);
  const key = parts.pop() ?? "";
  const has = (name) => parts.includes(name);
  return { key, shift: has("shift"), alt: has("alt") || has("option"), ctrl: has("ctrl") || has("control") || (has("mod") && !mac), meta: has("meta") || has("cmd") || (has("mod") && mac) };
}

/**
 * A keyboard shortcut that works and shows itself: it listens for `keys` ("mod+k", "shift+?", "g") on the document (or `target`) and
 * calls `onTrigger`, and renders the keys as `<kbd>` with the platform's names (⌘ on Apple systems, Ctrl elsewhere). Typing in a field
 * does not trigger it unless `allowInFields`. With `for`, the element gets `aria-keyshortcuts`, so screen readers announce it too.
 * @param {{ keys: string, onTrigger?: (event: KeyboardEvent) => void, target?: HTMLElement|Document, for?: HTMLElement, allowInFields?: boolean,
 *   disabled?: boolean, hidden?: boolean, className?: string }} options
 */
export function Hotkey(options) {
  const props = { ...options };
  warnUnless(props.keys, "Hotkey needs `keys`");
  const disposer = new Disposer();
  const root = h("kbd", { class: ["vui-kbd vui-hotkey", props.className].filter(Boolean).join(" ") });
  let combo = parseHotkey(props.keys);
  const mac = isMac();
  const names = () => {
    const out = [];
    if (combo.ctrl) out.push(mac ? "⌃" : "Ctrl");
    if (combo.alt) out.push(mac ? "⌥" : "Alt");
    if (combo.shift) out.push(mac ? "⇧" : "Shift");
    if (combo.meta) out.push(mac ? "⌘" : "Meta");
    out.push(combo.key.length === 1 ? combo.key.toUpperCase() : combo.key[0].toUpperCase() + combo.key.slice(1));
    return out;
  };
  const aria = () => [combo.ctrl && "Control", combo.alt && "Alt", combo.shift && "Shift", combo.meta && "Meta", combo.key.length === 1 ? combo.key.toUpperCase() : combo.key[0].toUpperCase() + combo.key.slice(1)].filter(Boolean).join("+");
  function render() {
    combo = parseHotkey(props.keys, mac);
    root.hidden = Boolean(props.hidden);
    root.replaceChildren(...names().flatMap((name, i) => [i && !mac ? h("span", { class: "vui-kbd__plus", "aria-hidden": "true" }, "+") : null, h("kbd", { class: "vui-kbd__key" }, name)]).filter(Boolean));
    props.for?.setAttribute?.("aria-keyshortcuts", aria());
  }
  const onKey = (event) => {
    if (props.disabled || event.defaultPrevented || event.repeat) return;
    const el = /** @type {HTMLElement} */ (event.target);
    if (!props.allowInFields && el?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])")) return;
    const key = (event.key ?? "").toLowerCase();
    if (key !== combo.key) return;
    if (event.ctrlKey !== combo.ctrl || event.metaKey !== combo.meta || event.altKey !== combo.alt) return;
    if (combo.key.length !== 1 || /[a-z0-9]/.test(combo.key)) { if (event.shiftKey !== combo.shift) return; }
    event.preventDefault();
    props.onTrigger?.(event);
  };
  const where = () => props.target ?? document;
  let bound = where();
  bound.addEventListener("keydown", onKey);
  disposer.add(() => bound.removeEventListener("keydown", onKey));
  render();
  return defineComponent(root, "hotkey", disposer, {
    update(patch) {
      assignOptions(props, patch);
      if (where() !== bound) { bound.removeEventListener("keydown", onKey); bound = where(); bound.addEventListener("keydown", onKey); }
      render();
    },
    /** The shortcut as aria-keyshortcuts writes it ("Control+K"). */
    ariaKeys: aria,
  });
}
