import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import { Avatar } from "../content/avatar.js";
import { safeUrl } from "../editor/url.js";
import { Combobox, TagInput } from "../inputs/combobox.js";
import { DropdownMenu } from "../overlays/menu.js";
import { NativeSelect } from "../selection/select.js";
import { nodes } from "./shared.js";

const STATUSES = ["online", "away", "busy", "offline"];
const statusLabel = (status) => ({ online: msg("Online"), away: msg("Away"), busy: msg("Do not disturb"), offline: msg("Offline") })[status] ?? status;

/**
 * Your own availability (Online, Away, Do not disturb, Offline): a button showing the current status that opens a menu of the others
 * (menuitemradio, the current one checked). The dot has a different shape per status, so colour is not the only signal.
 * @param {{ value?: "online"|"away"|"busy"|"offline", defaultValue?: "online"|"away"|"busy"|"offline", label?: string, statuses?: string[],
 *   onChange?: (value: string) => void, className?: string }} [options]
 */
export function Presence(options = {}) {
  const props = withDefaults({ statuses: STATUSES }, options);
  const disposer = new Disposer();
  let value = props.value ?? props.defaultValue ?? "online";
  const dot = h("span", { class: "vui-presence__dot", "aria-hidden": "true" });
  const text = h("span", { class: "vui-presence__text" });
  const trigger = h("button", { type: "button", class: "vui-presence__trigger" }, dot, text, AppIcon({ name: "chevron-down", size: 14 }));
  const items = () => props.statuses.map((status) => ({ type: "radio", group: "presence", label: statusLabel(status), checked: status === value, onSelect: () => set(status, true) }));
  const menu = DropdownMenu({ trigger, items: items(), label: props.label ?? msg("Set your status") });
  const root = h("span", { class: ["vui-presence", props.className].filter(Boolean).join(" ") }, menu);
  function paint() {
    root.dataset.status = value;
    text.textContent = statusLabel(value);
    trigger.setAttribute("aria-label", `${props.label ?? msg("Status")}: ${statusLabel(value)}`);
    menu.update?.({ items: items() });
  }
  function set(next, user = false) {
    if (!props.statuses.includes(next) || next === value) return;
    value = next;
    paint();
    if (user) props.onChange?.(value);
  }
  disposer.add(() => menu.destroy?.());
  paint();
  return defineComponent(root, "presence", disposer, {
    getValue: () => value,
    setValue: (next) => set(next),
    update(patch) { assignOptions(props, patch); if (patch.value) value = patch.value; paint(); },
    open: () => menu.open?.(),
    trigger,
  });
}

/**
 * An avatar with a status dot or a count on its corner ("3 unread"). The badge is part of the avatar's name ("Ana Ortiz, online",
 * "Ana Ortiz, 3 unread"), so it is not a separate, unlabelled spot. Counts above `max` show as "max+".
 * @param {{ name: string, src?: string, size?: string, status?: "online"|"away"|"busy"|"offline", count?: number, max?: number,
 *   countLabel?: (count: number) => string, className?: string }} options
 */
export function AvatarBadge(options) {
  const props = withDefaults({ max: 99 }, options);
  const root = h("span", { class: ["vui-avatar-badge", props.className].filter(Boolean).join(" "), role: "img" });
  let avatar = null;
  const render = () => {
    avatar?.destroy?.();
    avatar = Avatar({ name: props.name, src: props.src, size: props.size ?? "md" });
    avatar.removeAttribute("role");
    avatar.removeAttribute("aria-label");
    avatar.setAttribute("aria-hidden", "true");
    const parts = [props.name];
    let badge = null;
    if (props.count > 0) {
      const shown = props.count > props.max ? `${props.max}+` : String(props.count);
      badge = h("span", { class: "vui-avatar-badge__count", "aria-hidden": "true" }, shown);
      parts.push(props.countLabel?.(props.count) ?? msg("{count} unread", { count: props.count }));
    } else if (props.status) {
      badge = h("span", { class: "vui-avatar-badge__status", "data-status": props.status, "aria-hidden": "true" });
      parts.push(statusLabel(props.status));
    }
    root.dataset.size = props.size ?? "md";
    root.setAttribute("aria-label", parts.join(", "));
    root.replaceChildren(avatar, ...(badge ? [badge] : []));
  };
  render();
  return defineComponent(root, "avatar-badge", new Disposer(), {
    update(patch) { assignOptions(props, patch); render(); },
  });
}

/**
 * A person at a glance: avatar, name (a heading at `headingLevel`), job title, email (a mailto link) and your actions (Message, Follow).
 * With `href` the name links to their profile; the actions stay separate buttons, never inside the link.
 * @param {{ name: string, src?: string, title?: string, email?: string, meta?: any, href?: string, status?: "online"|"away"|"busy"|"offline",
 *   actions?: any, headingLevel?: number, className?: string }} options
 */
export function UserCard(options) {
  const props = withDefaults({ headingLevel: 3 }, options);
  warnUnless(props.name, "UserCard needs a `name`");
  const disposer = new Disposer();
  const root = h("article", { class: ["vui-user-card", props.className].filter(Boolean).join(" ") });
  let badge = null;
  const render = () => {
    badge?.destroy?.();
    badge = AvatarBadge({ name: props.name, src: props.src, status: props.status, size: "lg" });
    const href = safeUrl(props.href);
    const mail = props.email && safeUrl(`mailto:${props.email}`);
    const level = Math.min(6, Math.max(2, props.headingLevel));
    const nameEl = h(`h${level}`, { class: "vui-user-card__name" }, href ? h("a", { href, class: "vui-link", "data-tone": "inherit" }, props.name) : props.name);
    root.setAttribute("aria-label", props.name);
    root.replaceChildren(badge, h("div", { class: "vui-user-card__body" }, nameEl,
      ...(props.title ? [h("p", { class: "vui-user-card__title" }, props.title)] : []),
      ...(mail ? [h("a", { class: "vui-link vui-user-card__email", "data-tone": "muted", href: mail }, props.email)] : []),
      ...(props.meta != null ? [h("div", { class: "vui-user-card__meta" }, ...nodes(props.meta))] : []),
      ...(props.actions != null ? [h("div", { class: "vui-user-card__actions" }, ...nodes(props.actions))] : [])));
  };
  disposer.add(() => badge?.destroy?.());
  render();
  return defineComponent(root, "user-card", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * One member of a team or project: avatar, name and email, a role select named after the person ("Role for Ana Ortiz") and a remove
 * button ("Remove Ana Ortiz"). Your own row (`you`) shows "(you)" and cannot remove itself; `locked` turns both controls off.
 * @param {{ name: string, email?: string, src?: string, role?: string, roles?: { value: string, label: string }[], you?: boolean, locked?: boolean,
 *   onRoleChange?: (role: string) => void, onRemove?: () => void, className?: string }} options
 */
export function MemberRow(options) {
  const props = withDefaults({ roles: [] }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-member-row", props.className].filter(Boolean).join(" "), role: "group" });
  let parts = [];
  const render = () => {
    for (const p of parts) p.destroy?.();
    const avatar = Avatar({ name: props.name, src: props.src, size: "sm" });
    avatar.setAttribute("aria-hidden", "true");
    avatar.removeAttribute("role");
    avatar.removeAttribute("aria-label");
    const select = props.roles.length ? NativeSelect({ label: msg("Role for {name}", { name: props.name }), hideLabel: true, size: "sm", options: props.roles,
      defaultValue: props.role, disabled: props.locked, onChange: (role) => { props.role = role; props.onRoleChange?.(role); } }) : null;
    const remove = props.onRemove ? IconButton({ icon: "trash", label: msg("Remove {name}", { name: props.name }), variant: "ghost", size: "sm", onClick: () => props.onRemove() }) : null;
    if (remove) remove.disabled = Boolean(props.you || props.locked);
    parts = [avatar, select, remove].filter(Boolean);
    root.setAttribute("aria-label", props.name);
    root.replaceChildren(avatar, h("div", { class: "vui-member-row__who" },
      h("span", { class: "vui-member-row__name" }, props.name, ...(props.you ? [h("span", { class: "vui-member-row__you" }, ` ${msg("(you)")}`)] : [])),
      ...(props.email ? [h("span", { class: "vui-member-row__email" }, props.email)] : [])),
    ...(select ? [h("div", { class: "vui-member-row__role" }, select)] : []), ...(remove ? [remove] : []));
  };
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  return defineComponent(root, "member-row", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    getRole: () => props.role,
  });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Invite people by email: type or paste addresses (each becomes a chip; invalid ones are refused with a message), pick a role and press
 * Send. `onInvite(emails, role)` may return a promise: the button is busy meanwhile, success clears the list and says how many were
 * invited, a rejection shows its message and keeps the list. Duplicates and existing members (`existing`) are refused.
 * @param {{ label?: string, roles?: { value: string, label: string }[], defaultRole?: string, existing?: string[], maxInvites?: number,
 *   onInvite: (emails: string[], role: string|undefined) => any, className?: string }} options
 */
export function InviteForm(options) {
  const props = withDefaults({ label: msg("Invite people"), roles: [], existing: [], maxInvites: 20 }, options);
  const disposer = new Disposer();
  const statusId = uid("invite");
  const status = h("p", { id: statusId, class: "vui-invite__status", role: "status" });
  let role = props.defaultRole ?? props.roles[0]?.value;
  const emails = TagInput({ label: msg("Email addresses"), placeholder: msg("name@example.com, …"), maxTags: props.maxInvites,
    validateTag: (tag, tags) => (!EMAIL.test(tag) ? msg("{tag} is not an email address.", { tag })
      : props.existing.some((e) => e.toLowerCase() === tag.toLowerCase()) ? msg("{tag} is already a member.", { tag })
        : tags.some((t) => t.toLowerCase() === tag.toLowerCase()) ? msg("{tag} is already in the list.", { tag }) : null) });
  const roleSelect = props.roles.length ? NativeSelect({ label: msg("Role"), options: props.roles, defaultValue: role, onChange: (v) => { role = v; } }) : null;
  const send = Button({ label: msg("Send invites"), type: "submit", iconStart: "send" });
  const form = h("form", { class: ["vui-invite", props.className].filter(Boolean).join(" "), novalidate: true, "aria-label": props.label },
    h("div", { class: "vui-invite__fields" }, emails, ...(roleSelect ? [roleSelect] : [])), h("div", { class: "vui-invite__foot" }, send, status));
  let busy = false;
  async function submit() {
    if (busy) return false;
    const list = emails.getValue();
    if (!list.length) { emails.setError?.(msg("Add at least one email address.")); emails.focus?.(); return false; }
    busy = true;
    send.setLoading?.(true);
    status.textContent = "";
    try {
      await props.onInvite?.(list, role);
      emails.setValue([]);
      status.dataset.tone = "success";
      status.textContent = list.length === 1 ? msg("Invited {email}.", { email: list[0] }) : msg("Invited {count} people.", { count: list.length });
      return true;
    } catch (error) {
      status.dataset.tone = "error";
      status.textContent = String(error?.message ?? error ?? msg("Could not send the invites."));
      return false;
    } finally {
      busy = false;
      send.setLoading?.(false);
    }
  }
  listen(disposer, form, "submit", (event) => { event.preventDefault(); submit(); });
  disposer.add(() => { emails.destroy?.(); roleSelect?.destroy?.(); send.destroy?.(); });
  return defineComponent(form, "invite-form", disposer, {
    update(patch) { assignOptions(props, patch); form.setAttribute("aria-label", props.label); },
    getValue: () => ({ emails: emails.getValue(), role }),
    submit,
    reset() { emails.setValue([]); status.textContent = ""; },
  });
}

/** Offset of a time zone at `date`, as minutes east of UTC (Intl only; no tables). */
export function timeZoneOffset(zone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(date);
    const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
    const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
  } catch {
    return 0;
  }
}
const QUARTER_HOUR = 15 * 60_000;
let offsetsAt = NaN;
let offsets = new Map();
function cachedOffset(zone, date) {
  const slot = Math.floor(date.getTime() / QUARTER_HOUR);
  if (slot !== offsetsAt) { offsetsAt = slot; offsets = new Map(); }
  if (!offsets.has(zone)) offsets.set(zone, timeZoneOffset(zone, date));
  return offsets.get(zone);
}
const formatOffset = (minutes) => `UTC${minutes < 0 ? "−" : "+"}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, "0")}:${String(Math.abs(minutes) % 60).padStart(2, "0")}`;
const FALLBACK_ZONES = ["UTC", "Europe/London", "Europe/Berlin", "Europe/Paris", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Asia/Tokyo", "Asia/Kolkata", "Australia/Sydney"];

/**
 * Pick a time zone by city or offset: a searchable list of the IANA zones the browser knows (Intl), each labelled with its current UTC
 * offset ("UTC+01:00 Berlin, Europe"), sorted by offset. Defaults to the browser's own zone. The value is the IANA name ("Europe/Berlin").
 * @param {{ label?: string, value?: string, defaultValue?: string, zones?: string[], date?: Date, required?: boolean, disabled?: boolean,
 *   onChange?: (zone: string) => void, className?: string }} [options]
 */
export function TimezoneSelect(options = {}) {
  const props = withDefaults({ label: msg("Time zone") }, options);
  const disposer = new Disposer();
  const here = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } })();
  const zones = () => {
    let list = props.zones;
    if (!list) { try { list = Intl.supportedValuesOf("timeZone"); } catch { list = FALLBACK_ZONES; } }
    if (!list.includes("UTC")) list = ["UTC", ...list];
    const date = props.date ?? new Date();
    return list.map((zone) => {
      const offset = cachedOffset(zone, date);
      const [region, ...rest] = zone.split("/");
      const city = (rest.at(-1) ?? region).replace(/_/g, " ");
      return { value: zone, offset, label: `${formatOffset(offset)} ${rest.length ? `${city}, ${region.replace(/_/g, " ")}` : city}` };
    }).sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label));
  };
  let combo = null;
  const root = h("div", { class: ["vui-timezone", props.className].filter(Boolean).join(" ") });
  const render = () => {
    const current = combo?.getValue?.() ?? props.value ?? props.defaultValue ?? here;
    combo?.destroy?.();
    combo = Combobox({ label: props.label, options: zones().map(({ value, label }) => ({ value, label })), defaultValue: current, required: props.required, disabled: props.disabled,
      placeholder: msg("Search by city or offset"), onChange: (zone) => props.onChange?.(zone) });
    root.replaceChildren(combo);
  };
  disposer.add(() => combo?.destroy?.());
  render();
  return defineComponent(root, "timezone-select", disposer, {
    getValue: () => combo.getValue(),
    setValue: (zone) => combo.setValue(zone),
    validate: () => combo.validate(),
    focus: (o) => combo.focus?.(o),
    update(patch) { assignOptions(props, patch); render(); },
    offsetOf: (zone) => timeZoneOffset(zone, props.date ?? new Date()),
  });
}
