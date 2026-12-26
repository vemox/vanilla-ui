import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { safeUrl } from "../editor/url.js";
import { nodes, readStored, writeStored } from "./shared.js";

/* ------------------------------------------------------------------ CookieNotice */

/**
 * A notice that the site uses cookies (the essential kind that need no consent): a bar at the bottom with the message, a link to the
 * policy and "OK". Once dismissed it stays away (remembered with `storageKey`, per browser). For optional cookies that need consent,
 * ask with real choices instead; this component only informs. It is a named region, not a dialog: it never blocks the page.
 * @param {{ message?: any, policyHref?: string, policyLabel?: string, acceptLabel?: string, storageKey?: string, position?: "bottom"|"inline",
 *   onAccept?: () => void, className?: string }} [options]
 */
export function CookieNotice(options = {}) {
  const props = withDefaults({ storageKey: "vui-cookie-notice", position: "bottom" }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-cookie-notice", props.className].filter(Boolean).join(" "), role: "region" });
  let ok = null;
  function render() {
    root.setAttribute("aria-label", msg("Cookie notice"));
    root.dataset.position = props.position;
    ok?.destroy?.();
    ok = Button({ label: props.acceptLabel ?? msg("OK"), size: "sm", onClick: () => accept() });
    const href = safeUrl(props.policyHref);
    root.replaceChildren(h("p", { class: "vui-cookie-notice__text" }, ...nodes(props.message ?? msg("This site uses cookies that are needed for it to work.")),
      ...(href ? [" ", h("a", { href, class: "vui-link" }, props.policyLabel ?? msg("Cookie policy"))] : [])), ok);
    root.hidden = readStored(props.storageKey) === "accepted";
  }
  function accept() {
    writeStored(props.storageKey, "accepted");
    root.hidden = true;
    props.onAccept?.();
  }
  disposer.add(() => ok?.destroy?.());
  render();
  return defineComponent(root, "cookie-notice", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    accept,
    isAccepted: () => readStored(props.storageKey) === "accepted",
    /** Forget the dismissal and show the notice again. */
    reset() { writeStored(props.storageKey, null); render(); },
  });
}

/* ------------------------------------------------------------------ OfflineBanner */

/**
 * Tells people when the connection drops: a banner appears while the browser is offline ("You're offline. Changes will be saved when
 * you reconnect.") and says "Back online" for a few seconds when it returns. It follows the browser's online/offline events and
 * `navigator.onLine`; `onRetry` adds a "Try again" button while offline. Polite status, so screen readers hear the change.
 * @param {{ message?: string, onlineMessage?: string, onRetry?: () => void, retryLabel?: string, backOnlineFor?: number, onChange?: (online: boolean) => void,
 *   className?: string }} [options]
 */
export function OfflineBanner(options = {}) {
  const props = withDefaults({ backOnlineFor: 3000 }, options);
  const disposer = new Disposer();
  const text = h("span", { class: "vui-offline__text" });
  const icon = h("span", { class: "vui-offline__icon", "aria-hidden": "true" });
  const actions = h("span", { class: "vui-offline__actions" });
  const root = h("div", { class: ["vui-offline", props.className].filter(Boolean).join(" "), role: "status" }, icon, text, actions);
  let online = globalThis.navigator?.onLine !== false;
  let timer = 0;
  let retry = null;
  function paint(state) {
    root.dataset.state = state;
    icon.replaceChildren(AppIcon({ name: state === "offline" ? "wifi-off" : "wifi" }));
    text.textContent = state === "offline" ? (props.message ?? msg("You're offline. Changes will be saved when you reconnect.")) : state === "back" ? (props.onlineMessage ?? msg("Back online.")) : "";
    retry?.destroy?.();
    retry = state === "offline" && props.onRetry ? Button({ label: props.retryLabel ?? msg("Try again"), size: "sm", variant: "outline", onClick: () => props.onRetry() }) : null;
    actions.replaceChildren(...(retry ? [retry] : []));
    root.hidden = state === "online";
  }
  function set(next) {
    if (next === online) return;
    online = next;
    clearTimeout(timer);
    props.onChange?.(online);
    if (online) { paint("back"); timer = setTimeout(() => paint("online"), props.backOnlineFor); } else paint("offline");
  }
  listen(disposer, window, "online", () => set(true));
  listen(disposer, window, "offline", () => set(false));
  disposer.add(() => { clearTimeout(timer); retry?.destroy?.(); });
  paint(online ? "online" : "offline");
  return defineComponent(root, "offline-banner", disposer, {
    update(patch) { assignOptions(props, patch); paint(root.dataset.state); },
    isOnline: () => online,
    /** Set the state by hand (for an app that checks its own server). */
    setOnline: (next) => set(Boolean(next)),
  });
}

/* ------------------------------------------------------------------ SaveStatus */

/**
 * The "Saving… / Saved 2 minutes ago / Couldn't save" line next to an editor. Call `set("saving")`, `set("saved")` or `set("error")`;
 * the time since the last save stays current (Intl relative time, refreshed every 30 s), an error offers "Retry" when `onRetry` is
 * given. A polite status, so the change is heard without stealing focus.
 * @param {{ state?: "idle"|"saving"|"saved"|"error", savedAt?: Date|number, error?: string, onRetry?: () => void, locale?: string, className?: string }} [options]
 */
export function SaveStatus(options = {}) {
  const props = withDefaults({ state: "idle" }, options);
  const disposer = new Disposer();
  const icon = h("span", { class: "vui-save-status__icon", "aria-hidden": "true" });
  const text = h("span", { class: "vui-save-status__text" });
  const actions = h("span", {});
  const root = h("span", { class: ["vui-save-status", props.className].filter(Boolean).join(" "), role: "status" }, icon, text, actions);
  let retry = null;
  const ago = () => {
    const at = props.savedAt ? new Date(props.savedAt).getTime() : Date.now();
    const seconds = Math.round((at - Date.now()) / 1000);
    if (Math.abs(seconds) < 45) return msg("just now");
    const rtf = new Intl.RelativeTimeFormat(props.locale, { numeric: "auto" });
    const minutes = Math.round(seconds / 60);
    if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
    const hours = Math.round(minutes / 60);
    return Math.abs(hours) < 24 ? rtf.format(hours, "hour") : rtf.format(Math.round(hours / 24), "day");
  };
  function paint() {
    root.dataset.state = props.state;
    retry?.destroy?.();
    retry = null;
    const name = { saving: "refresh", saved: "check", error: "warning" }[props.state];
    icon.replaceChildren(...(name ? [AppIcon({ name, size: 14, spin: props.state === "saving" })] : []));
    text.textContent = props.state === "saving" ? msg("Saving…") : props.state === "saved" ? msg("Saved {when}", { when: ago() })
      : props.state === "error" ? (props.error ?? msg("Couldn't save.")) : "";
    if (props.state === "error" && props.onRetry) retry = Button({ label: msg("Retry"), size: "sm", variant: "ghost", onClick: () => props.onRetry() });
    actions.replaceChildren(...(retry ? [retry] : []));
  }
  const tick = setInterval(() => { if (props.state === "saved") text.textContent = msg("Saved {when}", { when: ago() }); }, 30000);
  disposer.add(() => { clearInterval(tick); retry?.destroy?.(); });
  paint();
  return defineComponent(root, "save-status", disposer, {
    update(patch) { assignOptions(props, patch); paint(); },
    /** Change the state; "saved" stamps the time unless `savedAt` is given. */
    set(state, extra = {}) { Object.assign(props, { state, error: undefined }, extra); if (state === "saved" && !extra.savedAt) props.savedAt = Date.now(); paint(); },
    getState: () => props.state,
  });
}

/* ------------------------------------------------------------------ full-page states */

/** Shared frame for the full-page states: icon, code, heading, text and actions. */
function pageState({ className, name, code, icon, title, description, level = 1, body = [], actions = [] }) {
  const headingId = uid(name);
  return h("section", { class: ["vui-page-state", className].filter(Boolean).join(" "), "aria-labelledby": headingId },
    h("span", { class: "vui-page-state__icon", "aria-hidden": "true" }, AppIcon({ name: icon })),
    code ? h("p", { class: "vui-page-state__code" }, code) : null,
    h(`h${level}`, { id: headingId, class: "vui-page-state__title" }, title),
    description ? h("p", { class: "vui-page-state__text" }, ...nodes(description)) : null,
    ...body,
    actions.length ? h("div", { class: "vui-page-state__actions" }, ...actions) : null);
}

/**
 * "Down for maintenance": the page people see while you work. It says until when (in their time zone), counts down to it, and when the
 * time comes it calls `onRetry` (and keeps offering "Try again"). A link to your status page is shown when given.
 * @param {{ title?: string, description?: any, until?: Date|number|string, statusHref?: string, onRetry?: () => void, headingLevel?: number, locale?: string,
 *   className?: string }} [options]
 */
export function MaintenanceState(options = {}) {
  const props = withDefaults({ headingLevel: 1 }, options);
  const disposer = new Disposer();
  const root = h("div", { class: "vui-contents" });
  const left = h("p", { class: "vui-page-state__countdown", role: "timer", "aria-live": "off" });
  let timer = 0;
  let fired = false;
  let retryButton = null;
  const until = () => (props.until ? new Date(props.until).getTime() : null);
  function format(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}` : `${minutes}:${String(seconds).padStart(2, "0")}`;
  }
  function tick() {
    const end = until();
    if (end == null) { left.hidden = true; return; }
    const rest = end - Date.now();
    left.hidden = false;
    left.textContent = rest > 0 ? msg("Back in about {time}", { time: format(rest) }) : msg("We should be back now.");
    if (rest <= 0 && !fired) { fired = true; clearInterval(timer); props.onRetry?.(); }
  }
  function render() {
    clearInterval(timer);
    fired = false;
    retryButton?.destroy?.();
    const end = until();
    const when = end ? new Intl.DateTimeFormat(props.locale, { hour: "numeric", minute: "2-digit", weekday: "short" }).format(end) : null;
    const status = safeUrl(props.statusHref);
    retryButton = props.onRetry ? Button({ label: msg("Try again"), variant: "outline", onClick: () => props.onRetry() }) : null;
    const section = pageState({ className: props.className, name: "maintenance", icon: "settings", level: props.headingLevel, title: props.title ?? msg("Down for maintenance"),
      description: props.description ?? (when ? msg("We're making improvements and expect to be back by {time}.", { time: when }) : msg("We're making improvements and will be back soon.")),
      body: [left], actions: [retryButton, status ? h("a", { href: status, class: "vui-link" }, msg("Status page")) : null].filter(Boolean) });
    root.replaceChildren(section);
    tick();
    if (end) timer = setInterval(tick, 1000);
  }
  disposer.add(() => { clearInterval(timer); retryButton?.destroy?.(); });
  render();
  return defineComponent(root, "maintenance-state", disposer, { update(patch) { assignOptions(props, patch); render(); }, remaining: () => (until() == null ? null : Math.max(0, until() - Date.now())) });
}

/**
 * The "page not found" page: what happened in plain words, a search field (your `onSearch`) to find what they were after, links to likely
 * places, and the way home. The address they tried can be shown (`path`), as text, never as a link.
 * @param {{ title?: string, description?: any, path?: string, onSearch?: (query: string) => void, links?: { label: string, href: string }[], homeHref?: string,
 *   headingLevel?: number, className?: string }} [options]
 */
export function NotFoundState(options = {}) {
  const props = withDefaults({ homeHref: "/", headingLevel: 1, links: [] }, options);
  const disposer = new Disposer();
  const root = h("div", { class: "vui-contents" });
  function render() {
    const searchId = uid("notfound-search");
    const input = h("input", { id: searchId, type: "search", class: "vui-control vui-page-state__search", placeholder: msg("Search"), autocomplete: "off" });
    const form = props.onSearch ? h("form", { class: "vui-page-state__form", role: "search" },
      h("label", { for: searchId, class: "ui:sr-only" }, msg("Search this site")), input, h("button", { type: "submit", class: "vui-btn", "data-variant": "primary", "data-size": "md" }, msg("Search"))) : null;
    form?.addEventListener("submit", (event) => { event.preventDefault(); if (input.value.trim()) props.onSearch(input.value.trim()); });
    const links = props.links.map((l) => ({ ...l, href: safeUrl(l.href) })).filter((l) => l.href);
    const home = safeUrl(props.homeHref);
    root.replaceChildren(pageState({ className: props.className, name: "notfound", code: "404", icon: "search", level: props.headingLevel, title: props.title ?? msg("Page not found"),
      description: props.description ?? msg("The page may have moved, or the address has a typo."),
      body: [...(props.path ? [h("p", { class: "vui-page-state__path" }, h("code", {}, props.path))] : []), ...(form ? [form] : []),
        ...(links.length ? [h("nav", { class: "vui-page-state__links", "aria-label": msg("Suggested pages") }, h("ul", {}, ...links.map((l) => h("li", {}, h("a", { href: l.href, class: "vui-link" }, l.label)))))] : [])],
      actions: home ? [h("a", { href: home, class: "vui-btn", "data-variant": "outline", "data-size": "md" }, AppIcon({ name: "home" }), h("span", {}, msg("Go to the home page")))] : [] }));
  }
  render();
  return defineComponent(root, "not-found-state", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * The "you don't have access" page: says what is restricted, lets people ask for access (`onRequestAccess`; busy while it runs, then
 * "Request sent" and the button turns off) and offers to switch account (`switchAccountHref`). A rejection shows its message and the
 * button stays available.
 * @param {{ title?: string, description?: any, resource?: string, onRequestAccess?: () => any, switchAccountHref?: string, headingLevel?: number, className?: string }} [options]
 */
export function ForbiddenState(options = {}) {
  const props = withDefaults({ headingLevel: 1 }, options);
  const disposer = new Disposer();
  const root = h("div", { class: "vui-contents" });
  const note = h("p", { class: "vui-page-state__note", role: "status" });
  let request = null;
  let sent = false;
  async function ask() {
    if (sent || !props.onRequestAccess) return false;
    request.setLoading?.(true);
    note.textContent = "";
    try {
      await props.onRequestAccess();
      sent = true;
      request.update({ label: msg("Request sent"), iconStart: "check" });
      request.disabled = true;
      note.dataset.tone = "success";
      note.textContent = msg("We let the owner know. You'll get an email when they answer.");
      return true;
    } catch (error) {
      note.dataset.tone = "error";
      note.textContent = String(error?.message ?? error ?? msg("Could not send the request."));
      return false;
    } finally { request.setLoading?.(false); if (sent) request.disabled = true; }
  }
  function render() {
    request?.destroy?.();
    request = props.onRequestAccess ? Button({ label: sent ? msg("Request sent") : msg("Request access"), onClick: () => ask() }) : null;
    if (request && sent) request.disabled = true;
    const other = safeUrl(props.switchAccountHref);
    root.replaceChildren(pageState({ className: props.className, name: "forbidden", code: "403", icon: "lock", level: props.headingLevel, title: props.title ?? msg("You don't have access"),
      description: props.description ?? (props.resource ? msg("You need permission to open {resource}.", { resource: props.resource }) : msg("You need permission to open this page.")),
      body: [note], actions: [request, other ? h("a", { href: other, class: "vui-link" }, msg("Switch account")) : null].filter(Boolean) }));
  }
  disposer.add(() => request?.destroy?.());
  render();
  return defineComponent(root, "forbidden-state", disposer, { update(patch) { assignOptions(props, patch); render(); }, requestAccess: ask, isSent: () => sent });
}

/* ------------------------------------------------------------------ Announcement */

/**
 * "What's new": a card that introduces a change once. It shows until dismissed ("Got it") and then stays away for that `id` (remembered
 * with `storageKey`), so the next announcement can have a new id. An optional action link ("Read the release notes"). A section named by
 * its title; dismissing moves focus to `returnFocus` (or the page's main landmark) so keyboard users do not lose their place.
 * @param {{ id: string, title: string, children?: any, items?: string[], badge?: string, actionLabel?: string, actionHref?: string, dismissLabel?: string,
 *   storageKey?: string, returnFocus?: HTMLElement, onDismiss?: () => void, className?: string }} options
 */
export function Announcement(options) {
  const props = withDefaults({ badge: msg("New"), storageKey: "vui-announcements" }, options);
  warnUnless(props.id && props.title, "Announcement needs an `id` and a `title`");
  const disposer = new Disposer();
  const titleId = uid("announce");
  const root = h("section", { class: ["vui-announcement", props.className].filter(Boolean).join(" "), "aria-labelledby": titleId });
  let dismiss = null;
  const seen = () => { try { return JSON.parse(readStored(props.storageKey) ?? "[]"); } catch { return []; } };
  function render() {
    dismiss?.destroy?.();
    dismiss = Button({ label: props.dismissLabel ?? msg("Got it"), size: "sm", variant: "outline", onClick: () => close() });
    const href = safeUrl(props.actionHref);
    root.replaceChildren(
      h("div", { class: "vui-announcement__head" }, props.badge ? h("span", { class: "vui-announcement__badge" }, props.badge) : null, h("h2", { id: titleId, class: "vui-announcement__title" }, props.title)),
      ...(props.children != null ? [h("div", { class: "vui-announcement__body" }, ...nodes(props.children))] : []),
      ...(props.items?.length ? [h("ul", { class: "vui-announcement__list" }, ...props.items.map((item) => h("li", {}, item)))] : []),
      h("div", { class: "vui-announcement__actions" }, ...(href ? [h("a", { href, class: "vui-link" }, props.actionLabel ?? msg("Learn more"))] : []), dismiss));
    root.hidden = seen().includes(props.id);
  }
  function close() {
    writeStored(props.storageKey, JSON.stringify([...new Set([...seen(), props.id])]));
    const back = props.returnFocus ?? document.querySelector("main");
    root.hidden = true;
    if (back) { if (!back.hasAttribute("tabindex") && !back.matches("a, button, input, select, textarea")) back.setAttribute("tabindex", "-1"); back.focus({ preventScroll: true }); }
    props.onDismiss?.();
  }
  disposer.add(() => dismiss?.destroy?.());
  render();
  return defineComponent(root, "announcement", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    dismiss: close,
    isDismissed: () => seen().includes(props.id),
    /** Show it again (forget that this id was dismissed). */
    reset() { writeStored(props.storageKey, JSON.stringify(seen().filter((id) => id !== props.id))); render(); },
  });
}
