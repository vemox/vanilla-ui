import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { formatFileSize } from "../../core/utilities.js";
import { safeUrl } from "../editor/url.js";
import { ProgressBar } from "../feedback/progress.js";

const nodes = (value) => (value == null || value === false ? [] : (Array.isArray(value) ? value : [value]).filter((v) => v != null && v !== false)
  .map((v) => (v instanceof Node ? v : document.createTextNode(String(v)))));

const timeText = (time) => (time instanceof Date ? time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : time == null ? "" : String(time));

/**
 * One message in a conversation: avatar slot, author, time and its content (usually a Bubble). `align: "end"` for the reader's own
 * messages. A message that continues the previous one from the same author hides the repeated avatar and author line: set `continued`,
 * or let `groupMessages(container)` (MessageScroller calls it) work it out from `author`. Strings are text, never HTML.
 * @param {{ author: string, authorId?: string, avatar?: Node, time?: string|Date, align?: "start"|"end", continued?: boolean, children?: any,
 *   status?: string, className?: string }} options `authorId` groups by id when two people share a name; `status` is small text under it ("Sent", "Edited").
 */
export function Message(options) {
  const props = withDefaults({ align: "start" }, options);
  warnUnless(props.author, "Message needs an `author`");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-message", props.className].filter(Boolean).join(" "), role: "group" });
  const avatar = h("div", { class: "vui-message__avatar" });
  const author = h("span", { class: "vui-message__author" });
  const time = h("time", { class: "vui-message__time" });
  const meta = h("div", { class: "vui-message__meta" }, author, time);
  const body = h("div", { class: "vui-message__body" });
  const status = h("div", { class: "vui-message__status" });
  const main = h("div", { class: "vui-message__main" }, meta, body, status);
  root.append(avatar, main);
  function render() {
    root.dataset.align = props.align === "end" ? "end" : "start";
    root.dataset.author = String(props.authorId ?? props.author ?? "");
    root.dataset.continued = String(Boolean(props.continued));
    avatar.replaceChildren(...nodes(props.avatar));
    avatar.hidden = !props.avatar;
    author.textContent = props.author ?? "";
    time.textContent = timeText(props.time);
    if (props.time instanceof Date) time.setAttribute("datetime", props.time.toISOString()); else time.removeAttribute("datetime");
    time.hidden = !props.time;
    status.textContent = props.status ?? "";
    status.hidden = !props.status;
    root.setAttribute("aria-label", [props.author, timeText(props.time)].filter(Boolean).join(", "));
  }
  render();
  body.append(...nodes(props.children));
  return defineComponent(root, "message", disposer, {
    body,
    /** Change author, avatar, time, align, continued or status; `children` replaces the content. */
    update(patch) {
      assignOptions(props, patch);
      render();
      if ("children" in patch) body.replaceChildren(...nodes(patch.children));
    },
    /** Mark it as continuing the previous message (hides the repeated avatar and author line). */
    setContinued(on) { props.continued = Boolean(on); root.dataset.continued = String(Boolean(on)); },
  });
}

/** Mark consecutive messages from the same author in `container` as continued (avatar and author line shown once). Markers break a run. */
export function groupMessages(container) {
  let previous = null;
  for (const el of container.children) {
    const message = el.matches?.('[data-vui="message"]') ? el : null;
    if (!message) { previous = null; continue; }
    const same = previous && previous.dataset.author === message.dataset.author && previous.dataset.align === message.dataset.align;
    if (typeof message.setContinued === "function") message.setContinued(Boolean(same));
    previous = message;
  }
}

/**
 * The surface of a message. `variant: "primary"` for the reader's own messages. Reactions are buttons you build (the bubble only lays
 * them out). A long body is clamped to `lines` and a "Show more" button (aria-expanded) opens it.
 * @param {{ children?: any, variant?: "neutral"|"primary", reactions?: Node|Node[], lines?: number, className?: string }} [options]
 */
export function Bubble(options = {}) {
  const props = withDefaults({ variant: "neutral", lines: 8 }, options);
  const disposer = new Disposer();
  const id = uid("bubble");
  const text = h("div", { id: `${id}-text`, class: "vui-bubble__text" });
  const more = h("button", { type: "button", class: "vui-bubble__more", "aria-controls": `${id}-text`, "aria-expanded": "false", hidden: true });
  const reactions = h("div", { class: "vui-bubble__reactions" });
  const root = h("div", { class: ["vui-bubble", props.className].filter(Boolean).join(" ") }, text, more, reactions);
  let expanded = false;
  function render() {
    root.dataset.variant = props.variant === "primary" ? "primary" : "neutral";
    root.style.setProperty("--vui-bubble-lines", String(Math.max(1, props.lines ?? 8)));
    reactions.replaceChildren(...nodes(props.reactions));
    reactions.hidden = reactions.childElementCount === 0;
  }
  function measure() {
    root.dataset.collapsed = String(!expanded);
    const overflowing = text.scrollHeight > text.clientHeight + 1;
    more.hidden = !expanded && !overflowing;
    more.textContent = expanded ? msg("Show less") : msg("Show more");
    more.setAttribute("aria-expanded", String(expanded));
  }
  render();
  text.append(...nodes(props.children));
  root.dataset.collapsed = "true";
  listen(disposer, more, "click", () => { expanded = !expanded; measure(); if (!expanded) more.focus(); });
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => measure());
    observer.observe(text);
    disposer.add(() => observer.disconnect());
  }
  queueMicrotask(measure);
  return defineComponent(root, "bubble", disposer, {
    text,
    /** Change variant, lines or reactions; `children` replaces the text. */
    update(patch) {
      assignOptions(props, patch);
      render();
      if ("children" in patch) text.replaceChildren(...nodes(patch.children));
      measure();
    },
    /** Open or close a long body. */
    setExpanded(on) { expanded = Boolean(on); measure(); },
    /** Append to the body (streaming text); a string is added as text. */
    append(...parts) { text.append(...nodes(parts)); measure(); },
  });
}

const ICON_BY_TYPE = [[/^image\//, "image"], [/^video\//, "play"], [/^audio\//, "volume"], [/^text\/|json|xml|csv/, "file-text"], [/zip|tar|gzip|compressed/, "folder"]];

/**
 * A file in a conversation or a form: name, size, media type, an optional preview, an optional upload progress and actions you pass
 * (real buttons; the card itself is not one big click target). A preview image is shown only for an http(s) or blob: URL and an
 * image/* type; anything else gets an icon.
 * @param {{ name: string, size?: number, type?: string, url?: string, progress?: number|"indeterminate"|null, error?: string,
 *   actions?: Node|Node[], className?: string }} options `size` in bytes.
 */
export function Attachment(options) {
  const props = { ...options };
  warnUnless(props.name, "Attachment needs a `name`");
  const disposer = new Disposer();
  const id = uid("attachment");
  const media = h("div", { class: "vui-attachment__media", "aria-hidden": "true" });
  const name = h("span", { id: `${id}-name`, class: "vui-attachment__name" });
  const detail = h("span", { class: "vui-attachment__detail" });
  const error = h("span", { class: "vui-attachment__error", role: "alert" });
  const progressBox = h("div", { class: "vui-attachment__progress" });
  const actions = h("div", { class: "vui-attachment__actions" });
  const info = h("div", { class: "vui-attachment__info" }, name, detail, progressBox, error);
  const root = h("div", { class: ["vui-attachment", props.className].filter(Boolean).join(" "), role: "group", "aria-labelledby": `${id}-name` }, media, info, actions);
  let bar = null;
  /** Only an http(s) or blob: URL of an image/* file is ever loaded. */
  const previewUrl = () => {
    const url = String(props.url ?? "").trim();
    if (!/^image\//.test(props.type ?? "")) return null;
    return (/^https?:\/\//i.test(url) && safeUrl(url)) || /^blob:/i.test(url) ? url : null;
  };
  function render() {
    const src = previewUrl();
    media.replaceChildren(src ? h("img", { src, alt: "", loading: "lazy", decoding: "async", draggable: "false" })
      : AppIcon({ name: ICON_BY_TYPE.find(([re]) => re.test(props.type ?? ""))?.[1] ?? "file", size: 20 }));
    root.dataset.preview = String(Boolean(src));
    name.textContent = props.name ?? "";
    name.title = props.name ?? "";
    const kind = (props.type ?? "").split("/").pop()?.toUpperCase() ?? "";
    detail.textContent = [Number.isFinite(props.size) ? formatFileSize(props.size) : "", kind].filter(Boolean).join(" · ");
    const loading = props.progress === "indeterminate" || Number.isFinite(props.progress);
    root.dataset.state = props.error ? "error" : loading ? "uploading" : "ready";
    if (loading) {
      const patch = props.progress === "indeterminate" ? { indeterminate: true, value: null } : { indeterminate: false, value: Math.max(0, Math.min(100, props.progress)) };
      if (!bar) { bar = ProgressBar({ label: msg("Uploading {name}", { name: props.name }), size: "sm", ...patch }); progressBox.append(bar); }
      else bar.update(patch);
    } else if (bar) { bar.destroy(); bar.remove(); bar = null; }
    progressBox.hidden = !loading;
    error.textContent = props.error ?? "";
    error.hidden = !props.error;
    actions.replaceChildren(...nodes(props.actions));
    actions.hidden = actions.childElementCount === 0;
  }
  render();
  disposer.add(() => bar?.destroy());
  return defineComponent(root, "attachment", disposer, {
    /** Change name, size, type, url, progress, error or actions. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}

/**
 * A full-width line in a conversation: a date, a status ("Ana joined"), or a note ("Messages are end-to-end encrypted").
 * `kind: "divider"` (default) is a separator named by its text; `kind: "status"` is a polite live region, for lines that announce.
 * @param {{ text: string, kind?: "divider"|"status", icon?: string, className?: string }} options
 */
export function Marker(options) {
  const props = withDefaults({ kind: "divider" }, options);
  warnUnless(props.text, "Marker needs `text`");
  const disposer = new Disposer();
  const label = h("span", { class: "vui-marker__text" });
  const root = h("div", { class: ["vui-marker", props.className].filter(Boolean).join(" ") });
  function render() {
    const status = props.kind === "status";
    root.dataset.kind = status ? "status" : "divider";
    root.setAttribute("role", status ? "status" : "separator");
    if (status) { root.removeAttribute("aria-label"); root.removeAttribute("aria-orientation"); root.setAttribute("aria-live", "polite"); }
    else { root.setAttribute("aria-label", props.text); root.setAttribute("aria-orientation", "horizontal"); root.removeAttribute("aria-live"); }
    label.replaceChildren(...(props.icon ? [AppIcon({ name: props.icon, size: 14 })] : []), document.createTextNode(props.text ?? ""));
    root.replaceChildren(h("span", { class: "vui-marker__line", "aria-hidden": "true" }), label, h("span", { class: "vui-marker__line", "aria-hidden": "true" }));
  }
  render();
  return defineComponent(root, "marker", disposer, {
    /** Change text, kind or icon. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}
