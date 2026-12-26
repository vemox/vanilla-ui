import { handOnFocus } from "../../core/focus.js";
import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import { Avatar } from "../content/avatar.js";
import { safeUrl } from "../editor/url.js";
import { Popover } from "../overlays/popover.js";
import { EmojiPicker } from "./pickers.js";
import { nodes } from "./shared.js";

/** "3 minutes ago" for a Date/number/ISO string, in the reader's language. */
export function timeAgo(value, locale, now = Date.now()) {
  const at = new Date(value).getTime();
  if (!Number.isFinite(at)) return "";
  const seconds = Math.round((at - now) / 1000);
  if (Math.abs(seconds) < 45) return msg("just now");
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return rtf.format(days, "day");
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(at);
}
/** A <time> with the exact moment as its datetime and title, and "3 minutes ago" as its text. */
const timeEl = (value, locale) => {
  if (value == null) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return h("time", { datetime: date.toISOString(), title: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }).format(date) }, timeAgo(date, locale));
};

/* ------------------------------------------------------------------ Composer */

/**
 * Where people write a message or comment: a text field that grows with its text, a Send button that is off while empty, Enter to send
 * and Shift+Enter for a new line, and a character count near `maxLength`. `onSend(text)` may return a promise: the field is read-only and
 * the button busy meanwhile; success clears the field, a rejection keeps the text and shows the error.
 * @param {{ label: string, placeholder?: string, value?: string, maxLength?: number, sendLabel?: string, submitOnEnter?: boolean, disabled?: boolean,
 *   onSend?: (text: string) => any, onInput?: (text: string) => void, className?: string }} options
 */
export function Composer(options) {
  const props = withDefaults({ submitOnEnter: true }, options);
  warnUnless(props.label, "Composer needs a `label`");
  const disposer = new Disposer();
  const id = uid("composer");
  const area = h("textarea", { id, class: "vui-composer__input", rows: "1", "aria-describedby": `${id}-count ${id}-err` });
  const count = h("span", { id: `${id}-count`, class: "vui-composer__count", "aria-live": "polite" });
  const error = h("p", { id: `${id}-err`, class: "vui-composer__error", role: "alert" });
  const send = Button({ label: props.sendLabel ?? msg("Send"), iconStart: "send", size: "sm", type: "submit" });
  const form = h("form", { class: ["vui-composer", props.className].filter(Boolean).join(" "), novalidate: true },
    h("div", { class: "vui-composer__box" }, area, h("div", { class: "vui-composer__bar" }, count, send)), error);
  let busy = false;
  const grow = () => { area.style.height = "auto"; area.style.height = `${Math.min(area.scrollHeight, 240)}px`; };
  function paint() {
    area.setAttribute("aria-label", props.label);
    area.placeholder = props.placeholder ?? msg("Write a message");
    if (props.maxLength > 0) area.maxLength = props.maxLength; else area.removeAttribute("maxlength");
    area.disabled = Boolean(props.disabled);
    const text = area.value.trim();
    send.disabled = busy || props.disabled || !text;
    const left = props.maxLength ? props.maxLength - area.value.length : Infinity;
    count.textContent = left <= Math.max(20, (props.maxLength ?? 0) * 0.1) ? msg("{count} characters left", { count: left }) : "";
  }
  async function submit() {
    const text = area.value.trim();
    if (!text || busy) return false;
    busy = true;
    area.readOnly = true;
    send.setLoading?.(true);
    error.textContent = "";
    paint();
    try {
      await props.onSend?.(text);
      area.value = "";
      grow();
      return true;
    } catch (failure) {
      error.textContent = String(failure?.message ?? failure ?? msg("Could not send."));
      return false;
    } finally {
      busy = false;
      area.readOnly = false;
      send.setLoading?.(false);
      paint();
      area.focus();
    }
  }
  listen(disposer, area, "input", () => { grow(); paint(); props.onInput?.(area.value); });
  listen(disposer, area, "keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing && props.submitOnEnter) { event.preventDefault(); submit(); }
  });
  listen(disposer, form, "submit", (event) => { event.preventDefault(); submit(); });
  disposer.add(() => send.destroy?.());
  if (props.value) area.value = props.value;
  paint();
  return defineComponent(form, "composer", disposer, {
    update(patch) { assignOptions(props, patch); send.update?.({ label: props.sendLabel ?? msg("Send") }); paint(); },
    getValue: () => area.value,
    setValue(text) { area.value = String(text ?? ""); grow(); paint(); },
    submit,
    focus: (o) => area.focus(o),
    control: area,
  });
}

/* ------------------------------------------------------------------ Comment */

/**
 * One comment: who, when ("3 minutes ago", exact time on hover), what, and its actions. Reply calls `onReply`; Edit (on your own comment)
 * turns the text into a field with Save and Cancel and calls `onEdit(text)`; Delete asks "Delete this comment?" inline first, then calls
 * `onDelete`. An article named by its author.
 * @param {{ author: string, avatar?: string, time?: Date|number|string, children?: any, text?: string, edited?: boolean, own?: boolean, locale?: string,
 *   onReply?: () => void, onEdit?: (text: string) => any, onDelete?: () => any, className?: string }} options
 */
export function Comment(options) {
  const props = { ...options };
  const disposer = new Disposer();
  const root = h("article", { class: ["vui-comment", props.className].filter(Boolean).join(" ") });
  let mode = "view";
  let parts = [];
  const cleanup = () => { for (const p of parts) p.destroy?.(); parts = []; };
  function render() {
    cleanup();
    root.setAttribute("aria-label", msg("Comment by {author}", { author: props.author }));
    const avatar = Avatar({ name: props.author, src: props.avatar, size: "sm" });
    avatar.setAttribute("aria-hidden", "true");
    avatar.removeAttribute("role");
    avatar.removeAttribute("aria-label");
    parts.push(avatar);
    const head = h("header", { class: "vui-comment__head" }, h("span", { class: "vui-comment__author" }, props.author),
      ...[timeEl(props.time, props.locale), props.edited ? h("span", { class: "vui-comment__edited" }, msg("edited")) : null].filter(Boolean));
    let body;
    let foot;
    if (mode === "edit") {
      const area = h("textarea", { class: "vui-control vui-comment__edit", "aria-label": msg("Edit comment"), rows: "3" });
      area.value = props.text ?? root.querySelector(".vui-comment__body")?.textContent ?? "";
      const save = Button({ label: msg("Save"), size: "sm", onClick: async () => { const text = area.value.trim(); if (!text) return; await props.onEdit?.(text); props.text = text; props.children = undefined; props.edited = true; mode = "view"; render(); root.querySelector("button")?.focus(); } });
      const cancel = Button({ label: msg("Cancel"), size: "sm", variant: "ghost", onClick: () => { mode = "view"; render(); } });
      area.addEventListener("keydown", (event) => { if (event.key === "Escape") { event.stopPropagation(); mode = "view"; render(); } });
      parts.push(save, cancel);
      body = area;
      foot = h("div", { class: "vui-comment__actions" }, save, cancel);
      requestAnimationFrame(() => { area.focus(); area.setSelectionRange(area.value.length, area.value.length); });
    } else if (mode === "confirm") {
      body = h("div", { class: "vui-comment__body" }, ...nodes(props.children ?? props.text));
      const yes = Button({ label: msg("Delete"), size: "sm", variant: "destructive", onClick: async () => { await props.onDelete?.(); root.hidden = true; } });
      const no = Button({ label: msg("Keep"), size: "sm", variant: "ghost", onClick: () => { mode = "view"; render(); } });
      parts.push(yes, no);
      foot = h("div", { class: "vui-comment__actions", role: "group", "aria-label": msg("Delete this comment?") }, h("span", { class: "vui-comment__ask" }, msg("Delete this comment?")), yes, no);
      requestAnimationFrame(() => no.focus());
    } else {
      body = h("div", { class: "vui-comment__body" }, ...nodes(props.children ?? props.text));
      const actions = [
        props.onReply ? Button({ label: msg("Reply"), size: "sm", variant: "ghost", onClick: () => props.onReply() }) : null,
        props.own && props.onEdit ? Button({ label: msg("Edit"), size: "sm", variant: "ghost", onClick: () => { mode = "edit"; render(); } }) : null,
        props.own && props.onDelete ? Button({ label: msg("Delete"), size: "sm", variant: "ghost", onClick: () => { mode = "confirm"; render(); } }) : null,
      ].filter(Boolean);
      parts.push(...actions);
      foot = actions.length ? h("div", { class: "vui-comment__actions" }, ...actions) : null;
    }
    root.replaceChildren(avatar, h("div", { class: "vui-comment__main" }, head, body, ...(foot ? [foot] : [])));
  }
  disposer.add(cleanup);
  render();
  return defineComponent(root, "comment", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    edit() { if (props.own) { mode = "edit"; render(); } },
    getText: () => props.text ?? root.querySelector(".vui-comment__body")?.textContent ?? "",
  });
}

/* ------------------------------------------------------------------ CommentThread */

/**
 * A discussion: comments with one level of replies, a Composer for a new comment, and a reply box that opens under the comment you
 * answer (focus moves into it; Escape or Cancel closes it and returns focus). Long reply lists show the last `visibleReplies` behind
 * "Show N earlier replies". `onComment(text)` and `onReply(parentId, text)` may return the stored comment (or a promise of it); without
 * that, the text is added as `currentUser`.
 * @param {{ label?: string, comments?: { id: string, author: string, text: string, time?: any, own?: boolean, replies?: any[] }[], currentUser?: string,
 *   visibleReplies?: number, locale?: string, onComment?: (text: string) => any, onReply?: (parentId: string, text: string) => any, onEdit?: (id: string, text: string) => any,
 *   onDelete?: (id: string) => any, className?: string }} [options]
 */
export function CommentThread(options = {}) {
  const props = withDefaults({ label: msg("Comments"), comments: [], currentUser: msg("You"), visibleReplies: 3 }, options);
  const disposer = new Disposer();
  const headingId = uid("thread");
  const list = h("ol", { class: "vui-thread__list" });
  const root = h("section", { class: ["vui-thread", props.className].filter(Boolean).join(" "), "aria-labelledby": headingId });
  let comments = structuredClone(props.comments);
  const expanded = new Set();
  let replyTo = null;
  let parts = [];
  const cleanup = () => { for (const p of parts) p.destroy?.(); parts = []; };
  const stored = (entry, text) => ({ id: uid("c"), author: props.currentUser, text, time: Date.now(), own: true, ...(entry && typeof entry === "object" ? entry : {}) });
  function commentEl(c, parentId) {
    const el = Comment({ author: c.author, avatar: c.avatar, time: c.time, text: c.text, own: c.own, edited: c.edited, locale: props.locale,
      onReply: parentId ? undefined : () => openReply(c.id),
      onEdit: (text) => props.onEdit?.(c.id, text) ?? (c.text = text),
      onDelete: () => { props.onDelete?.(c.id); remove(c.id); } });
    parts.push(el);
    return el;
  }
  function remove(id) {
    comments = comments.filter((c) => c.id !== id).map((c) => ({ ...c, replies: (c.replies ?? []).filter((r) => r.id !== id) }));
    render();
  }
  function openReply(id) { replyTo = id; render(); }
  function render() {
    cleanup();
    const count = comments.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0);
    list.replaceChildren(...comments.map((c) => {
      const replies = c.replies ?? [];
      const hidden = expanded.has(c.id) ? 0 : Math.max(0, replies.length - props.visibleReplies);
      const more = hidden ? h("button", { type: "button", class: "vui-thread__more" }, hidden === 1 ? msg("Show 1 earlier reply") : msg("Show {count} earlier replies", { count: hidden })) : null;
      more?.addEventListener("click", () => { expanded.add(c.id); render(); list.querySelector(`[data-id="${CSS.escape(c.id)}"] .vui-thread__replies .vui-comment button, [data-id="${CSS.escape(c.id)}"] .vui-thread__replies time`)?.focus?.(); });
      let box = null;
      if (replyTo === c.id) {
        box = Composer({ label: msg("Reply to {author}", { author: c.author }), placeholder: msg("Write a reply"), sendLabel: msg("Reply"),
          onSend: async (text) => { const saved = stored(await props.onReply?.(c.id, text), text); c.replies = [...replies, saved]; replyTo = null; expanded.add(c.id); render(); } });
        const cancel = Button({ label: msg("Cancel"), size: "sm", variant: "ghost", onClick: () => closeReply(c.id) });
        box.addEventListener("keydown", (event) => { if (event.key === "Escape") { event.stopPropagation(); closeReply(c.id); } });
        parts.push(box, cancel);
        box = h("div", { class: "vui-thread__reply" }, box, cancel);
        requestAnimationFrame(() => box.querySelector("textarea")?.focus());
      }
      return h("li", { class: "vui-thread__item", "data-id": c.id }, commentEl(c),
        ...(replies.length || box ? [h("ol", { class: "vui-thread__replies" }, ...(more ? [h("li", {}, more)] : []),
          ...replies.slice(hidden).map((r) => h("li", { "data-id": r.id }, commentEl(r, c.id))), ...(box ? [h("li", {}, box)] : []))] : []));
    }));
    const composer = Composer({ label: msg("Add a comment"), placeholder: msg("Add a comment"), sendLabel: msg("Comment"),
      onSend: async (text) => { comments = [...comments, stored(await props.onComment?.(text), text)]; render(); root.querySelector(".vui-thread__new textarea")?.focus(); } });
    parts.push(composer);
    root.replaceChildren(h("h2", { id: headingId, class: "vui-thread__title" }, props.label, h("span", { class: "vui-thread__count" }, ` (${count})`)), list, h("div", { class: "vui-thread__new" }, composer));
  }
  function closeReply(id) {
    replyTo = null;
    render();
    list.querySelector(`[data-id="${CSS.escape(id)}"] .vui-comment__actions button`)?.focus();
  }
  disposer.add(cleanup);
  render();
  return defineComponent(root, "comment-thread", disposer, {
    update(patch) { assignOptions(props, patch); if (patch.comments) comments = structuredClone(patch.comments); render(); },
    getComments: () => structuredClone(comments),
    openReply,
    addComment(comment) { comments = [...comments, stored(comment, comment.text)]; render(); },
  });
}

/* ------------------------------------------------------------------ ReactionBar */

/**
 * Emoji reactions under a message: each reaction is a toggle button with its count ("thumbs up: 3, you reacted"), and "Add reaction"
 * opens an emoji picker. Toggling your own reaction adds or removes one from the count. The value lists every reaction with its count
 * and whether it is yours.
 * @param {{ label?: string, reactions?: { emoji: string, name?: string, count: number, mine?: boolean }[], onToggle?: (emoji: string, mine: boolean) => void, picker?: boolean,
 *   className?: string }} [options]
 */
export function ReactionBar(options = {}) {
  const props = withDefaults({ label: msg("Reactions"), reactions: [], picker: true }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-reactions", props.className].filter(Boolean).join(" "), role: "group" });
  let reactions = props.reactions.map((r) => ({ ...r }));
  let pop = null;
  let picker = null;
  function toggle(emoji, name) {
    const at = reactions.findIndex((r) => r.emoji === emoji);
    if (at < 0) reactions = [...reactions, { emoji, name, count: 1, mine: true }];
    else {
      const r = reactions[at];
      const mine = !r.mine;
      const count = r.count + (mine ? 1 : -1);
      reactions = count > 0 ? reactions.map((x, i) => (i === at ? { ...x, mine, count } : x)) : reactions.filter((_, i) => i !== at);
    }
    draw();
    const now = reactions.find((r) => r.emoji === emoji);
    props.onToggle?.(emoji, Boolean(now?.mine));
    [...root.querySelectorAll("[data-emoji]")].find((b) => b.dataset.emoji === emoji)?.focus();
  }
  function draw() {
    pop?.destroy?.();
    picker?.destroy?.();
    root.setAttribute("aria-label", props.label);
    const buttons = reactions.map((r) => {
      const b = h("button", { type: "button", class: "vui-reactions__item", "data-emoji": r.emoji, "aria-pressed": String(Boolean(r.mine)),
        "aria-label": r.mine ? msg("{name}: {count}, you reacted", { name: r.name ?? r.emoji, count: r.count }) : msg("{name}: {count}", { name: r.name ?? r.emoji, count: r.count }) },
      h("span", { "aria-hidden": "true" }, r.emoji), h("span", { class: "vui-reactions__count", "aria-hidden": "true" }, String(r.count)));
      b.addEventListener("click", () => toggle(r.emoji, r.name));
      return b;
    });
    pop = null;
    if (props.picker) {
      const add = IconButton({ icon: "plus", label: msg("Add reaction"), size: "sm", variant: "ghost" });
      picker = EmojiPicker({ label: msg("Add reaction"), onSelect: (e) => { pop.close(); toggle(e.char, e.name); } });
      pop = Popover({ trigger: add, content: picker, label: msg("Add reaction"), padded: false, placement: "bottom-start" });
      buttons.push(pop);
    }
    root.replaceChildren(...buttons);
  }
  disposer.add(() => { pop?.destroy?.(); picker?.destroy?.(); });
  draw();
  return defineComponent(root, "reaction-bar", disposer, {
    update(patch) { assignOptions(props, patch); if (patch.reactions) reactions = patch.reactions.map((r) => ({ ...r })); draw(); },
    getValue: () => reactions.map((r) => ({ ...r })),
    toggle,
  });
}

/* ------------------------------------------------------------------ ReadReceipt */

const RECEIPT_ICON = { sending: "clock", sent: "check", delivered: "check", read: "eye", failed: "warning" };

/**
 * The delivery state of a message you sent: Sending, Sent, Delivered, Read (with who read it: "Seen by Ana and 2 others") or Failed
 * (with "Retry" when `onRetry` is given). Icon shape and words together, so it does not depend on colour; changes made with set() are
 * announced politely.
 * @param {{ status?: "sending"|"sent"|"delivered"|"read"|"failed", readers?: string[], time?: any, locale?: string, onRetry?: () => void, className?: string }} [options]
 */
export function ReadReceipt(options = {}) {
  const props = withDefaults({ status: "sent", readers: [] }, options);
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-receipt", props.className].filter(Boolean).join(" "), role: "status" });
  let retry = null;
  const words = () => {
    const readers = props.readers ?? [];
    switch (props.status) {
      case "sending": return msg("Sending…");
      case "delivered": return msg("Delivered");
      case "failed": return msg("Not sent");
      case "read": {
        if (!readers.length) return msg("Read");
        if (readers.length === 1) return msg("Seen by {name}", { name: readers[0] });
        if (readers.length === 2) return msg("Seen by {a} and {b}", { a: readers[0], b: readers[1] });
        return msg("Seen by {name} and {count} others", { name: readers[0], count: readers.length - 1 });
      }
      default: return msg("Sent");
    }
  };
  function paint() {
    retry?.destroy?.();
    retry = props.status === "failed" && props.onRetry ? Button({ label: msg("Retry"), size: "sm", variant: "ghost", onClick: () => props.onRetry() }) : null;
    root.dataset.status = props.status;
    const icon = AppIcon({ name: RECEIPT_ICON[props.status] ?? "check", size: 14, className: "vui-receipt__icon" });
    const double = props.status === "delivered" || props.status === "read" ? AppIcon({ name: "check", size: 14, className: "vui-receipt__icon vui-receipt__icon--second" }) : null;
    root.replaceChildren(h("span", { class: "vui-receipt__icons", "aria-hidden": "true" }, icon, ...(double && props.status === "delivered" ? [double] : [])),
      h("span", { class: "vui-receipt__text" }, words()), ...[timeEl(props.time, props.locale), retry].filter(Boolean));
  }
  disposer.add(() => retry?.destroy?.());
  paint();
  return defineComponent(root, "read-receipt", disposer, {
    update(patch) { assignOptions(props, patch); paint(); },
    set(status, readers = props.readers) { props.status = status; props.readers = readers; paint(); },
    getStatus: () => props.status,
  });
}

/* ------------------------------------------------------------------ InboxRow */

/**
 * One message in an inbox list: a checkbox to select it, a star toggle, and the row itself (sender, subject, preview, time) as one link
 * or button that opens it. Unread rows are bold and say "Unread" to screen readers. The three controls stay separate targets, never
 * nested inside each other.
 * @param {{ from: string, subject: string, preview?: string, time?: any, unread?: boolean, starred?: boolean, selected?: boolean, href?: string, locale?: string,
 *   attachments?: number, onOpen?: (event: Event) => void, onStar?: (starred: boolean) => void, onSelect?: (selected: boolean) => void, className?: string }} options
 */
export function InboxRow(options) {
  const props = { ...options };
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-inbox-row", props.className].filter(Boolean).join(" "), role: "group" });
  function render() {
    root.dataset.unread = String(Boolean(props.unread));
    root.dataset.selected = String(Boolean(props.selected));
    root.setAttribute("aria-label", `${props.unread ? `${msg("Unread")}, ` : ""}${props.from}: ${props.subject}`);
    const check = h("input", { type: "checkbox", class: "vui-checkbox vui-inbox-row__check", "aria-label": msg("Select message from {from}", { from: props.from }) });
    check.checked = Boolean(props.selected);
    check.addEventListener("change", () => { props.selected = check.checked; root.dataset.selected = String(check.checked); props.onSelect?.(check.checked); });
    const star = h("button", { type: "button", class: "vui-inbox-row__star", "aria-pressed": String(Boolean(props.starred)), "aria-label": msg("Star") }, AppIcon({ name: "star" }));
    star.addEventListener("click", () => { props.starred = !props.starred; star.setAttribute("aria-pressed", String(props.starred)); props.onStar?.(props.starred); });
    const href = safeUrl(props.href);
    const content = [
      h("span", { class: "vui-inbox-row__from" }, ...(props.unread ? [h("span", { class: "ui:sr-only" }, `${msg("Unread")}, `)] : []), props.from),
      h("span", { class: "vui-inbox-row__text" }, h("span", { class: "vui-inbox-row__subject" }, props.subject), ...(props.preview ? [h("span", { class: "vui-inbox-row__preview" }, ` — ${props.preview}`)] : [])),
      ...(props.attachments ? [h("span", { class: "vui-inbox-row__attach" }, AppIcon({ name: "attach", label: msg("{count} attachments", { count: props.attachments }), size: 14 }))] : []),
      ...[timeEl(props.time, props.locale)].filter(Boolean),
    ];
    const open = href ? h("a", { href, class: "vui-inbox-row__open" }, ...content) : h("button", { type: "button", class: "vui-inbox-row__open" }, ...content);
    open.addEventListener("click", (event) => { if (props.unread) { props.unread = false; root.dataset.unread = "false"; root.setAttribute("aria-label", `${props.from}: ${props.subject}`); open.querySelector(".ui\\:sr-only")?.remove(); } props.onOpen?.(event); });
    root.replaceChildren(check, star, open);
  }
  render();
  return defineComponent(root, "inbox-row", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    isUnread: () => Boolean(props.unread),
    isStarred: () => Boolean(props.starred),
    isSelected: () => Boolean(props.selected),
  });
}

/* ------------------------------------------------------------------ ActivityItem */

/**
 * One line of an activity log: an icon, who did what to which thing ("Ana moved Login bug to Done"), when (relative, exact on hover)
 * and optional details (a diff, a comment) behind a "Show details" toggle. Meant to sit in an `<ol>` of events; renders an `<li>`.
 * @param {{ actor: string, action: string, target?: string, targetHref?: string, time?: any, icon?: string, details?: any, locale?: string, className?: string }} options
 */
export function ActivityItem(options) {
  const props = withDefaults({ icon: "activity" }, options);
  const disposer = new Disposer();
  const root = h("li", { class: ["vui-activity", props.className].filter(Boolean).join(" ") });
  let open = false;
  function render() {
    const detailsId = uid("activity");
    const href = safeUrl(props.targetHref);
    const target = props.target ? (href ? h("a", { href, class: "vui-link", "data-tone": "inherit" }, props.target) : h("strong", {}, props.target)) : null;
    const toggle = props.details != null ? h("button", { type: "button", class: "vui-activity__toggle", "aria-expanded": String(open), "aria-controls": detailsId }, open ? msg("Hide details") : msg("Show details")) : null;
    toggle?.addEventListener("click", () => { open = !open; render(); root.querySelector(".vui-activity__toggle")?.focus(); });
    root.replaceChildren(h("span", { class: "vui-activity__icon", "aria-hidden": "true" }, AppIcon({ name: props.icon, size: 14 })),
      h("div", { class: "vui-activity__main" },
        h("p", { class: "vui-activity__line" }, h("strong", {}, props.actor), ` ${props.action}`, ...(target ? [" ", target] : []), ...(props.time != null ? [h("span", { class: "vui-activity__sep", "aria-hidden": "true" }, " · "), timeEl(props.time, props.locale)] : [])),
        ...(toggle ? [toggle, h("div", { id: detailsId, class: "vui-activity__details", hidden: !open }, ...nodes(props.details))] : [])));
  }
  render();
  return defineComponent(root, "activity-item", disposer, { update(patch) { assignOptions(props, patch); render(); }, isOpen: () => open });
}

/* ------------------------------------------------------------------ Feed */

/**
 * An endless list of posts or events (role="feed"): each item is an article with its position (aria-posinset/setsize); Page Down and Page
 * Up move between articles, as the ARIA feed pattern describes. When the end comes into view (or "Load more" is pressed) `onLoadMore()`
 * runs; the feed is aria-busy meanwhile and the new items are appended. Return `false` (or an empty array) when there is nothing more.
 * @param {{ label: string, items?: any[], onLoadMore?: () => Promise<any[]|false|void>|any[]|false|void, auto?: boolean, total?: number, loadMoreLabel?: string,
 *   endLabel?: string, className?: string }} options
 */
export function Feed(options) {
  const props = withDefaults({ items: [], auto: true }, options);
  warnUnless(props.label, "Feed needs a `label`");
  const disposer = new Disposer();
  const feed = h("div", { class: "vui-feed__list", role: "feed" });
  const more = h("button", { type: "button", class: "vui-feed__more" });
  const status = h("p", { class: "vui-feed__status", role: "status" });
  const sentinel = h("div", { class: "vui-feed__sentinel", "aria-hidden": "true" });
  const root = h("div", { class: ["vui-feed", props.className].filter(Boolean).join(" ") }, feed, sentinel, more, status);
  let articles = [];
  let loading = false;
  let done = !props.onLoadMore;
  const wrap = (item) => (item instanceof HTMLElement && item.tagName === "ARTICLE" ? item : h("article", { class: "vui-feed__item" }, ...nodes(item)));
  function number() {
    const size = props.total ?? (done ? articles.length : -1);
    articles.forEach((a, i) => {
      a.tabIndex = 0;
      a.setAttribute("aria-posinset", String(i + 1));
      a.setAttribute("aria-setsize", String(size));
      if (!a.hasAttribute("aria-labelledby") && !a.hasAttribute("aria-label")) {
        const heading = a.querySelector("h1, h2, h3, h4, h5, h6");
        if (heading) { heading.id ||= uid("feed-h"); a.setAttribute("aria-labelledby", heading.id); }
      }
    });
  }
  function append(items) {
    const added = (items ?? []).map(wrap);
    articles.push(...added);
    feed.append(...added);
    number();
    return added;
  }
  function paint() {
    feed.setAttribute("aria-label", props.label);
    feed.setAttribute("aria-busy", String(loading));
    more.textContent = props.loadMoreLabel ?? msg("Load more");
    more.hidden = done;
    more.setAttribute("aria-disabled", String(loading));
    status.textContent = loading ? msg("Loading more…") : done && props.onLoadMore ? (props.endLabel ?? msg("You're all caught up.")) : "";
  }
  async function loadMore() {
    if (loading || done) return [];
    loading = true;
    paint();
    let added = [];
    try {
      const next = await props.onLoadMore();
      if (next === false || (Array.isArray(next) && !next.length)) {
        done = true;
        status.tabIndex = -1;
        handOnFocus(more, articles.at(-1) ?? status);
      } else added = append(next);
    } catch (error) {
      status.textContent = String(error?.message ?? error ?? msg("Could not load more."));
      loading = false;
      more.hidden = false;
      more.setAttribute("aria-disabled", "false");
      return [];
    }
    loading = false;
    paint();
    number();
    return added;
  }
  listen(disposer, more, "click", () => loadMore());
  listen(disposer, feed, "keydown", (event) => {
    const current = /** @type {HTMLElement} */ (event.target).closest?.("article");
    if (!current || !feed.contains(current)) return;
    const at = articles.indexOf(/** @type {any} */ (current));
    if (event.key === "PageDown") { event.preventDefault(); const next = articles[at + 1]; if (next) next.focus(); else loadMore().then((added) => added[0]?.focus()); }
    else if (event.key === "PageUp") { event.preventDefault(); articles[at - 1]?.focus(); }
    else if (event.key === "End" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); (more.hidden ? status : more).focus?.(); if (more.hidden) { status.tabIndex = -1; status.focus(); } }
  });
  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver((entries) => { if (props.auto && entries.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: "200px 0px" });
    io.observe(sentinel);
    disposer.add(() => io.disconnect());
  }
  append(props.items);
  paint();
  return defineComponent(root, "feed", disposer, {
    update(patch) { assignOptions(props, patch); if (patch.onLoadMore) done = false; paint(); },
    loadMore,
    addItems: (items) => { const added = append(items); paint(); return added; },
    count: () => articles.length,
    isDone: () => done,
  });
}
