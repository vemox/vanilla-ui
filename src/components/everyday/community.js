import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import { Avatar } from "../content/avatar.js";
import { safeUrl } from "../editor/url.js";
import { Popover } from "../overlays/popover.js";
import { nodes, readStored, writeStored } from "./shared.js";
import { parseHotkey } from "./pickers.js";

/* ------------------------------------------------------------------ ChangelogList */

const CHANGE_TYPES = ["added", "changed", "fixed", "removed", "security"];
const typeName = (t) => ({ added: msg("Added"), changed: msg("Changed"), fixed: msg("Fixed"), removed: msg("Removed"), security: msg("Security") })[t] ?? t;

/**
 * Release notes: one section per version (a heading with the version and its date), each change labelled with its kind (Added, Fixed…).
 * Filter buttons above show only one kind across all versions (aria-pressed); a polite status says how many changes are shown.
 * @param {{ entries: { version: string, date?: string, items: { type: string, text: string }[] }[], label?: string, headingLevel?: number, locale?: string, className?: string }} options
 */
export function ChangelogList(options) {
  const props = withDefaults({ entries: [], label: msg("Changelog"), headingLevel: 3 }, options);
  const disposer = new Disposer();
  const filters = h("div", { class: "vui-changelog__filters", role: "group" });
  const status = h("p", { class: "ui:sr-only", role: "status" });
  const body = h("div", { class: "vui-changelog__body" });
  const root = h("div", { class: ["vui-changelog", props.className].filter(Boolean).join(" ") }, filters, body, status);
  let only = null;
  function render(announce = false) {
    const kinds = CHANGE_TYPES.filter((t) => props.entries.some((e) => e.items.some((i) => i.type === t)));
    filters.setAttribute("aria-label", msg("Show changes"));
    filters.replaceChildren(...[null, ...kinds].map((t) => {
      const b = h("button", { type: "button", class: "vui-changelog__filter", "aria-pressed": String(only === t) }, t ? typeName(t) : msg("All"));
      b.addEventListener("click", () => { only = t; render(true); filters.querySelector("[aria-pressed=true]")?.focus(); });
      return b;
    }));
    let shown = 0;
    const level = Math.min(6, Math.max(2, props.headingLevel));
    body.replaceChildren(...props.entries.map((entry) => {
      const items = entry.items.filter((i) => !only || i.type === only);
      shown += items.length;
      if (!items.length) return null;
      const date = entry.date ? new Date(entry.date) : null;
      const valid = date && Number.isFinite(date.getTime());
      const id = uid("release");
      return h("section", { class: "vui-changelog__release", "aria-labelledby": id },
        h(`h${level}`, { id, class: "vui-changelog__version" }, entry.version, ...(valid ? [h("time", { datetime: date.toISOString().slice(0, 10), class: "vui-changelog__date" }, new Intl.DateTimeFormat(props.locale, { dateStyle: "medium" }).format(date))] : [])),
        h("ul", { class: "vui-changelog__items" }, ...items.map((i) => h("li", { class: "vui-changelog__item" }, h("span", { class: "vui-changelog__type", "data-type": i.type }, typeName(i.type)), h("span", {}, i.text)))));
    }).filter(Boolean));
    if (announce) status.textContent = msg("{count} changes shown", { count: shown });
  }
  render();
  return defineComponent(root, "changelog-list", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    filter(type) { only = type ?? null; render(true); },
    getFilter: () => only,
  });
}

/* ------------------------------------------------------------------ VersionBadge */

/** Compare two semantic versions ("1.10.0" > "1.9.3"; a pre-release sorts before its release). Returns -1, 0 or 1. */
export function compareVersions(a, b) {
  const parse = (v) => { const [core, pre = ""] = String(v ?? "").replace(/^v/i, "").split("-", 2); return { nums: core.split(".").map((n) => Number.parseInt(n, 10) || 0), pre }; };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) { const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0); if (d) return Math.sign(d); }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre < y.pre ? -1 : 1;
}

/**
 * The version you run ("v4.2.0"), compared with the newest one when `latest` is given: "Latest" when current, "Update available: 4.3.0"
 * (warning tone, linking to `href`, e.g. the release notes) when behind, "Pre-release" for versions with a suffix.
 * @param {{ version: string, latest?: string, href?: string, className?: string }} options
 */
export function VersionBadge(options) {
  const props = { ...options };
  const root = h("span", { class: ["vui-version", props.className].filter(Boolean).join(" ") });
  let state = "unknown";
  function render() {
    const v = String(props.version ?? "").replace(/^v/i, "");
    state = !props.latest ? (v.includes("-") ? "pre" : "unknown") : compareVersions(v, props.latest) < 0 ? "behind" : v.includes("-") ? "pre" : "latest";
    root.dataset.state = state;
    const note = state === "behind" ? msg("Update available: {version}", { version: String(props.latest).replace(/^v/i, "") }) : state === "latest" ? msg("Latest") : state === "pre" ? msg("Pre-release") : "";
    const href = safeUrl(props.href);
    root.replaceChildren(h("span", { class: "vui-version__number" }, `v${v}`),
      ...(note ? [href && state === "behind" ? h("a", { href, class: "vui-version__note vui-link" }, note) : h("span", { class: "vui-version__note" }, note)] : []));
  }
  render();
  return defineComponent(root, "version-badge", new Disposer(), { update(patch) { assignOptions(props, patch); render(); }, getState: () => state });
}

/* ------------------------------------------------------------------ AssigneePicker */

/**
 * Assign people to a task: a button showing the assignees ("Ben Okafor +1", all names in its tooltip) opens a searchable list.
 * Typing filters by name; Up and Down move (aria-activedescendant), Enter toggles, Escape closes and returns focus. "Assign to me"
 * comes first when `me` is given. With `multiple: false`, choosing replaces and closes.
 * @param {{ people: { id: string, name: string, src?: string }[], value?: string[], me?: string, multiple?: boolean, label?: string, onChange?: (ids: string[]) => void,
 *   className?: string }} options
 */
export function AssigneePicker(options) {
  const props = withDefaults({ people: [], multiple: true, label: msg("Assignees") }, options);
  const disposer = new Disposer();
  let value = [...(props.value ?? [])];
  let active = 0;
  const listId = uid("assignees");
  const search = h("input", { type: "text", role: "combobox", class: "vui-control vui-assignee__search", "aria-controls": listId, "aria-expanded": "true", "aria-autocomplete": "list", autocomplete: "off" });
  const list = h("ul", { id: listId, role: "listbox", class: "vui-assignee__list" });
  if (props.multiple) list.setAttribute("aria-multiselectable", "true");
  keepNativeMenuOff(disposer, list);
  const panel = h("div", { class: "vui-assignee__panel" }, search, list);
  const trigger = h("button", { type: "button", class: "vui-assignee__trigger" });
  const pop = Popover({ trigger, content: panel, label: props.label, placement: "bottom-start", padded: true, onOpenChange: (open) => { if (open) { search.value = ""; active = 0; draw(); requestAnimationFrame(() => search.focus()); } } });
  const root = h("span", { class: ["vui-assignee", props.className].filter(Boolean).join(" ") }, pop);
  let avatars = [];
  const name = (id) => props.people.find((p) => p.id === id)?.name ?? id;
  function paintTrigger() {
    for (const a of avatars) a.destroy?.();
    avatars = value.slice(0, 3).map((id) => { const p = props.people.find((x) => x.id === id); const a = Avatar({ name: p?.name ?? id, src: p?.src, size: "xs" }); a.setAttribute("aria-hidden", "true"); a.removeAttribute("role"); a.removeAttribute("aria-label"); return a; });
    const names = value.map(name);
    const shown = !names.length ? msg("Unassigned") : names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
    // the name starts with the words on the button, so speech input ("click Ben Okafor") finds it
    trigger.setAttribute("aria-label", `${shown}, ${props.label}`);
    trigger.title = names.join(", ");
    trigger.replaceChildren(...(avatars.length ? [h("span", { class: "vui-assignee__faces", "aria-hidden": "true" }, ...avatars)] : [AppIcon({ name: "user", size: 16 })]),
      h("span", { class: "vui-assignee__text" }, shown));
  }
  const rows = () => {
    const q = search.value.trim().toLowerCase();
    const people = props.people.filter((p) => !q || p.name.toLowerCase().includes(q));
    const me = props.me && !value.includes(props.me) && !q ? [{ id: props.me, name: msg("Assign to me"), self: true }] : [];
    return [...me, ...people];
  };
  function draw() {
    search.setAttribute("aria-label", msg("Search people"));
    search.placeholder = msg("Search people");
    const items = rows();
    active = Math.min(active, Math.max(0, items.length - 1));
    list.replaceChildren(...items.map((p, i) => {
      const optionId = `${listId}-${i}`;
      const selected = !p.self && value.includes(p.id);
      const face = p.self ? AppIcon({ name: "user", size: 16 }) : Avatar({ name: p.name, src: p.src, size: "xs" });
      face.setAttribute?.("aria-hidden", "true");
      if (!p.self) { face.removeAttribute("role"); face.removeAttribute("aria-label"); }
      const li = h("li", { id: optionId, role: "option", class: "vui-assignee__option", "aria-selected": String(selected), "data-id": p.id, "data-active": String(i === active) },
        face, h("span", { class: "vui-assignee__name" }, p.name), h("span", { class: "vui-assignee__check", "aria-hidden": "true" }, AppIcon({ name: "check", size: 14 })));
      li.addEventListener("mousedown", (event) => event.preventDefault());
      li.addEventListener("click", () => toggle(p.id));
      return li;
    }));
    if (!items.length) list.append(h("li", { class: "vui-assignee__empty", role: "presentation" }, msg("No one matches")));
    const current = list.querySelector('[data-active="true"]');
    if (current) search.setAttribute("aria-activedescendant", current.id); else search.removeAttribute("aria-activedescendant");
    current?.scrollIntoView?.({ block: "nearest" });
  }
  function toggle(id) {
    if (props.multiple) value = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
    else value = value.includes(id) ? [] : [id];
    paintTrigger();
    props.onChange?.([...value]);
    if (!props.multiple) { pop.close?.(); trigger.focus(); } else draw();
  }
  listen(disposer, search, "input", () => { active = 0; draw(); });
  listen(disposer, search, "keydown", (event) => {
    const items = rows();
    if (event.key === "ArrowDown") { event.preventDefault(); active = Math.min(items.length - 1, active + 1); draw(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); active = Math.max(0, active - 1); draw(); }
    else if (event.key === "Enter") { event.preventDefault(); if (items[active]) toggle(items[active].id); }
  });
  disposer.add(() => { pop.destroy?.(); for (const a of avatars) a.destroy?.(); });
  paintTrigger();
  return defineComponent(root, "assignee-picker", disposer, {
    getValue: () => [...value],
    setValue(ids) { value = [...(ids ?? [])]; paintTrigger(); },
    open: () => pop.open?.(),
    update(patch) { assignOptions(props, patch); if (patch.value) value = [...patch.value]; paintTrigger(); },
    trigger,
  });
}

/* ------------------------------------------------------------------ Poll */

/**
 * A question with choices: people pick (one, or several with `multiple`) and press Vote; `onVote(ids)` may return a promise. Afterwards
 * (or once `closed`) the results show instead: each choice with its share as a meter read in words ("Tabs: 62%, 31 votes") and the
 * person's own choice marked "Your vote".
 * @param {{ question: string, options: { id: string, label: string, votes?: number }[], multiple?: boolean, closed?: boolean, voted?: string[], onVote?: (ids: string[]) => any,
 *   className?: string }} options
 */
export function Poll(options) {
  const props = withDefaults({ options: [] }, options);
  warnUnless(props.question, "Poll needs a `question`");
  const disposer = new Disposer();
  const root = h("section", { class: ["vui-poll", props.className].filter(Boolean).join(" ") });
  let voted = props.voted ? [...props.voted] : null;
  let counts = Object.fromEntries(props.options.map((o) => [o.id, o.votes ?? 0]));
  let parts = [];
  const status = h("p", { class: "vui-poll__status", role: "status" });
  function render() {
    for (const p of parts) p.destroy?.();
    parts = [];
    const titleId = uid("poll");
    const head = h("h3", { id: titleId, class: "vui-poll__question" }, props.question);
    root.setAttribute("aria-labelledby", titleId);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    if (voted || props.closed) {
      const results = h("ul", { class: "vui-poll__results" }, ...props.options.map((o) => {
        const share = total ? Math.round((counts[o.id] / total) * 100) : 0;
        const mine = voted?.includes(o.id);
        return h("li", { class: "vui-poll__result", "data-mine": String(Boolean(mine)) },
          h("span", { class: "vui-poll__label" }, o.label, ...(mine ? [h("span", { class: "vui-poll__mine" }, ` · ${msg("Your vote")}`)] : [])),
          h("span", { class: "vui-poll__share" }, `${share}%`),
          h("span", { class: "vui-poll__bar", role: "meter", "aria-label": o.label, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(share), "aria-valuetext": msg("{share}%, {count} votes", { share, count: counts[o.id] }) }, h("span", { class: "vui-poll__fill", style: { inlineSize: `${share}%` } })));
      }));
      root.replaceChildren(head, results, h("p", { class: "vui-poll__total" }, props.closed ? msg("{count} votes · closed", { count: total }) : msg("{count} votes", { count: total })), status);
      return;
    }
    const name = uid("poll-choice");
    const fieldset = h("fieldset", { class: "vui-poll__choices" }, h("legend", { class: "ui:sr-only" }, props.question),
      ...props.options.map((o) => h("label", { class: "vui-poll__choice" }, h("input", { type: props.multiple ? "checkbox" : "radio", name, value: o.id, class: props.multiple ? "vui-checkbox" : "vui-radio" }), h("span", {}, o.label))));
    const vote = Button({ label: msg("Vote"), size: "sm", onClick: () => submit() });
    parts.push(vote);
    root.replaceChildren(head, fieldset, h("div", { class: "vui-poll__actions" }, vote), status);
  }
  async function submit(ids) {
    const chosen = ids ?? [...root.querySelectorAll(".vui-poll__choice input:checked")].map((i) => i.value);
    if (!chosen.length) { status.textContent = msg("Choose an answer first."); root.querySelector(".vui-poll__choice input")?.focus(); return false; }
    try {
      parts[0]?.setLoading?.(true);
      await props.onVote?.(chosen);
      for (const id of chosen) counts[id] = (counts[id] ?? 0) + 1;
      voted = chosen;
      render();
      status.textContent = msg("Thanks, your vote counts.");
      return true;
    } catch (error) {
      status.textContent = String(error?.message ?? error ?? msg("Could not vote."));
      parts[0]?.setLoading?.(false);
      return false;
    }
  }
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  return defineComponent(root, "poll", disposer, {
    vote: submit,
    getResults: () => ({ ...counts }),
    hasVoted: () => Boolean(voted),
    update(patch) { assignOptions(props, patch); if (patch.options) counts = Object.fromEntries(patch.options.map((o) => [o.id, o.votes ?? 0])); render(); },
  });
}

/* ------------------------------------------------------------------ Likert */

/**
 * Agreement scales for a survey: each statement is a radio group (one Tab stop, arrows choose) over the same scale, from "Strongly
 * disagree" to "Strongly agree" by default. On wide screens the scale labels form the column heads; on narrow ones each option shows its
 * label. The value is `{ [statementId]: index }` (1-based); `required` statements are checked by validate().
 * @param {{ statements: { id: string, text: string }[], scale?: string[], value?: Record<string, number>, required?: boolean, label?: string,
 *   onChange?: (value: Record<string, number>) => void, className?: string }} options
 */
export function Likert(options) {
  const props = withDefaults({ statements: [], label: msg("Survey") }, options);
  const disposer = new Disposer();
  const scale = () => props.scale ?? [msg("Strongly disagree"), msg("Disagree"), msg("Neutral"), msg("Agree"), msg("Strongly agree")];
  const root = h("div", { class: ["vui-likert", props.className].filter(Boolean).join(" "), role: "group" });
  const columns = (labels) => root.style.setProperty("--vui-likert-points", String(labels.length));
  const error = h("p", { class: "vui-field__error", "aria-live": "polite" });
  let value = { ...(props.value ?? {}) };
  function render() {
    root.setAttribute("aria-label", props.label);
    const labels = scale();
    columns(labels);
    const head = h("div", { class: "vui-likert__row vui-likert__head", "aria-hidden": "true" }, h("span", {}), ...labels.map((l) => h("span", { class: "vui-likert__col" }, l)));
    const rows = props.statements.map((st) => {
      const textId = uid("likert");
      const name = uid("likert-row");
      return h("div", { class: "vui-likert__row", role: "radiogroup", "aria-labelledby": textId, "data-id": st.id, "aria-required": props.required ? "true" : undefined },
        h("span", { id: textId, class: "vui-likert__text" }, st.text),
        ...labels.map((l, i) => {
          const input = h("input", { type: "radio", name, value: String(i + 1), class: "vui-radio", "aria-label": l });
          input.checked = value[st.id] === i + 1;
          input.addEventListener("change", () => { value = { ...value, [st.id]: i + 1 }; root.querySelector(`[data-id="${CSS.escape(st.id)}"]`)?.removeAttribute("data-invalid"); props.onChange?.({ ...value }); });
          return h("label", { class: "vui-likert__cell" }, input, h("span", { class: "vui-likert__cell-label" }, l));
        }));
    });
    root.replaceChildren(head, ...rows, error);
  }
  render();
  return defineComponent(root, "likert", disposer, {
    getValue: () => ({ ...value }),
    setValue(next) { value = { ...next }; render(); },
    validate() {
      if (!props.required) return true;
      const missing = props.statements.filter((s) => !value[s.id]);
      for (const s of props.statements) root.querySelector(`[data-id="${CSS.escape(s.id)}"]`)?.toggleAttribute("data-invalid", missing.includes(s));
      error.textContent = missing.length ? msg("Answer every statement ({count} left).", { count: missing.length }) : "";
      if (missing.length) root.querySelector(`[data-id="${CSS.escape(missing[0].id)}"] input`)?.focus();
      return !missing.length;
    },
    update(patch) { assignOptions(props, patch); if (patch.value) value = { ...patch.value }; render(); },
  });
}

/* ------------------------------------------------------------------ RankingList */

/**
 * Put choices in order of preference: each item shows its rank, Move up / Move down buttons, and a rank select to jump straight to a
 * position; Alt + Up / Down moves the focused item. Every move is announced ("Design: rank 2 of 5") and focus stays on the moved item.
 * The value is the ids in rank order.
 * @param {{ items: { id: string, label: string }[], label?: string, onChange?: (ids: string[]) => void, className?: string }} options
 */
export function RankingList(options) {
  const props = withDefaults({ items: [], label: msg("Your ranking") }, options);
  const disposer = new Disposer();
  const list = h("ol", { class: "vui-ranking__list" });
  const status = h("p", { class: "ui:sr-only", role: "status" });
  const root = h("div", { class: ["vui-ranking", props.className].filter(Boolean).join(" ") }, list, status);
  let order = props.items.map((i) => i.id);
  let parts = [];
  const label = (id) => props.items.find((i) => i.id === id)?.label ?? id;
  function move(id, to, focusPart = "select") {
    const from = order.indexOf(id);
    const target = Math.max(0, Math.min(order.length - 1, to));
    if (from < 0 || from === target) return;
    order = [...order];
    order.splice(target, 0, ...order.splice(from, 1));
    render();
    status.textContent = msg("{item}: rank {rank} of {total}", { item: label(id), rank: target + 1, total: order.length });
    props.onChange?.([...order]);
    const row = list.querySelector(`[data-id="${CSS.escape(id)}"]`);
    const part = row?.querySelector(`.vui-ranking__${focusPart}:enabled`) ?? row?.querySelector("select");
    (focusPart === "row" ? row : part)?.focus();
  }
  function render() {
    for (const p of parts) p.destroy?.();
    parts = [];
    list.setAttribute("aria-label", props.label);
    list.replaceChildren(...order.map((id, i) => {
      const selectId = uid("rank");
      const select = h("select", { id: selectId, class: "vui-control vui-ranking__select", "aria-label": msg("Rank of {item}", { item: label(id) }) }, ...order.map((_, n) => h("option", { value: String(n) }, String(n + 1))));
      select.value = String(i);
      select.addEventListener("change", () => move(id, Number(select.value)));
      const up = IconButton({ icon: "arrow-up", label: msg("Move {item} up", { item: label(id) }), size: "sm", variant: "ghost", onClick: () => move(id, i - 1, "up") });
      const down = IconButton({ icon: "arrow-down", label: msg("Move {item} down", { item: label(id) }), size: "sm", variant: "ghost", onClick: () => move(id, i + 1, "down") });
      up.classList.add("vui-ranking__up");
      down.classList.add("vui-ranking__down");
      up.disabled = i === 0;
      down.disabled = i === order.length - 1;
      parts.push(up, down);
      const row = h("li", { class: "vui-ranking__item", "data-id": id, tabindex: "-1" }, select, h("span", { class: "vui-ranking__label" }, label(id)), up, down);
      return row;
    }));
  }
  listen(disposer, list, "keydown", (event) => {
    if (!event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    const row = /** @type {HTMLElement} */ (event.target).closest?.("[data-id]");
    if (!row) return;
    event.preventDefault();
    move(row.dataset.id, order.indexOf(row.dataset.id) + (event.key === "ArrowUp" ? -1 : 1));
  });
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  return defineComponent(root, "ranking-list", disposer, {
    getValue: () => [...order],
    setValue(ids) { order = [...(ids ?? [])].filter((id) => props.items.some((i) => i.id === id)); render(); },
    move: (id, rank) => move(id, rank - 1),
    update(patch) { assignOptions(props, patch); if (patch.items) order = patch.items.map((i) => i.id); render(); },
  });
}

/* ------------------------------------------------------------------ LegalLinks */

/**
 * The legal line at the bottom of a site: "© 2026 Acme GmbH" (the year is the current one unless `year` says otherwise, "2019–2026"
 * with `since`) and the links (Imprint, Privacy, Terms) as a small named navigation; `onCookieSettings` adds a "Cookie settings" button
 * that reopens your consent choices.
 * @param {{ owner: string, links?: { label: string, href: string }[], year?: number, since?: number, label?: string, onCookieSettings?: () => void, className?: string }} options
 */
export function LegalLinks(options) {
  const props = withDefaults({ links: [], label: msg("Legal") }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-legal", props.className].filter(Boolean).join(" ") });
  let button = null;
  function render() {
    button?.destroy?.();
    const year = props.year ?? new Date().getFullYear();
    const span = props.since && props.since < year ? `${props.since}–${year}` : String(year);
    const links = props.links.map((l) => ({ ...l, href: safeUrl(l.href) })).filter((l) => l.href);
    button = props.onCookieSettings ? h("button", { type: "button", class: "vui-legal__button" }, msg("Cookie settings")) : null;
    button?.addEventListener("click", () => props.onCookieSettings());
    root.replaceChildren(h("p", { class: "vui-legal__copy" }, `© ${span} ${props.owner ?? ""}`.trim()),
      h("nav", { class: "vui-legal__nav", "aria-label": props.label }, h("ul", { class: "vui-legal__list" }, ...links.map((l) => h("li", {}, h("a", { href: l.href, class: "vui-link", "data-tone": "muted", "data-underline": "hover" }, l.label))), ...(button ? [h("li", {}, button)] : []))));
  }
  render();
  return defineComponent(root, "legal-links", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/* ------------------------------------------------------------------ ShortcutHint */

/**
 * Teaches a keyboard shortcut once: a quiet "Press / to search" next to the control. Each time the shortcut is really used the count
 * goes up; after `uses` times the hint retires for good (remembered with `storageKey`), because people have learnt it. `onTrigger` runs
 * the action when the keys are pressed (ignored while typing in a field).
 * @param {{ keys: string, action: string, onTrigger?: (event: KeyboardEvent) => void, uses?: number, storageKey?: string, target?: HTMLElement|Document, className?: string }} options
 */
export function ShortcutHint(options) {
  const props = withDefaults({ uses: 3 }, options);
  warnUnless(props.keys && props.action, "ShortcutHint needs `keys` and `action`");
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-shortcut-hint", props.className].filter(Boolean).join(" ") });
  const count = () => Number(readStored(props.storageKey) ?? 0) || 0;
  let used = count();
  function render() {
    const combo = parseHotkey(props.keys);
    const key = combo.key.length === 1 ? combo.key.toUpperCase() : combo.key;
    const mods = [combo.ctrl && "Ctrl", combo.alt && "Alt", combo.shift && "Shift", combo.meta && "⌘"].filter(Boolean);
    root.replaceChildren(msg("Press"), " ", h("kbd", { class: "vui-kbd vui-hotkey" }, ...[...mods, key].map((k) => h("kbd", { class: "vui-kbd__key" }, k))), " ", props.action);
    root.hidden = used >= props.uses;
  }
  const onKey = (event) => {
    const combo = parseHotkey(props.keys);
    if (event.defaultPrevented || event.repeat) return;
    if (/** @type {HTMLElement} */ (event.target)?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])")) return;
    if ((event.key ?? "").toLowerCase() !== combo.key || event.ctrlKey !== combo.ctrl || event.metaKey !== combo.meta || event.altKey !== combo.alt) return;
    event.preventDefault();
    used += 1;
    writeStored(props.storageKey, String(used));
    render();
    props.onTrigger?.(event);
  };
  const where = props.target ?? document;
  where.addEventListener("keydown", onKey);
  disposer.add(() => where.removeEventListener("keydown", onKey));
  render();
  return defineComponent(root, "shortcut-hint", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    getUses: () => used,
    reset() { used = 0; writeStored(props.storageKey, null); render(); },
  });
}

/* ------------------------------------------------------------------ EmptySearch */

/**
 * What to show when a search finds nothing: "No results for “xyzzy”", what to try, and the ways out: "Clear search", "Clear filters"
 * (when filters are on), and suggested searches as buttons ("Did you mean: invoice"). Announced politely when it appears.
 * @param {{ query: string, suggestions?: string[], filtersActive?: boolean, tips?: string[], onClear?: () => void, onClearFilters?: () => void,
 *   onSuggestion?: (query: string) => void, headingLevel?: number, className?: string }} options
 */
export function EmptySearch(options) {
  const props = withDefaults({ suggestions: [], headingLevel: 2 }, options);
  const disposer = new Disposer();
  const root = h("section", { class: ["vui-empty-search", props.className].filter(Boolean).join(" "), role: "status" });
  let parts = [];
  function render() {
    for (const p of parts) p.destroy?.();
    parts = [];
    const tips = props.tips ?? [msg("Check the spelling"), msg("Try fewer or more general words"), ...(props.filtersActive ? [msg("Remove a filter")] : [])];
    const clear = props.onClear ? Button({ label: msg("Clear search"), size: "sm", variant: "outline", onClick: () => props.onClear() }) : null;
    const clearFilters = props.filtersActive && props.onClearFilters ? Button({ label: msg("Clear filters"), size: "sm", variant: "ghost", onClick: () => props.onClearFilters() }) : null;
    parts = [clear, clearFilters].filter(Boolean);
    const level = Math.min(6, Math.max(2, props.headingLevel));
    root.replaceChildren(h("span", { class: "vui-empty-search__icon", "aria-hidden": "true" }, AppIcon({ name: "search" })),
      h(`h${level}`, { class: "vui-empty-search__title" }, props.query ? msg("No results for “{query}”", { query: props.query }) : msg("No results")),
      h("ul", { class: "vui-empty-search__tips" }, ...tips.map((t) => h("li", {}, t))),
      ...(props.suggestions.length ? [h("p", { class: "vui-empty-search__suggest" }, msg("Did you mean:"), " ", ...props.suggestions.flatMap((s, i) => {
        const b = h("button", { type: "button", class: "vui-empty-search__suggestion" }, s);
        b.addEventListener("click", () => props.onSuggestion?.(s));
        return i ? [", ", b] : [b];
      }))] : []),
      ...(parts.length ? [h("div", { class: "vui-empty-search__actions" }, ...parts)] : []), ...nodes(props.children));
  }
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  return defineComponent(root, "empty-search", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}
