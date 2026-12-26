import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless, assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button, IconButton } from "../actions/button.js";
import { safeImageSrc, safeUrl } from "../editor/url.js";
import { DropdownMenu } from "../overlays/menu.js";
import { Popover } from "../overlays/popover.js";
import { nodes } from "./shared.js";

const money = (amount, currency, locale, digits) => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: digits ?? (Number.isInteger(amount) ? 0 : 2) }).format(amount);

/* ------------------------------------------------------------------ PlaybackRate */

/**
 * Playback speed for audio or video: a button showing the speed ("1.5×") that opens a menu of speeds (radio items). It sets
 * `media.playbackRate` when you pass the element, and follows changes made elsewhere (the media's ratechange).
 * @param {{ media?: HTMLMediaElement, value?: number, rates?: number[], label?: string, onChange?: (rate: number) => void, className?: string }} [options]
 */
export function PlaybackRate(options = {}) {
  const props = withDefaults({ rates: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], label: msg("Playback speed") }, options);
  const disposer = new Disposer();
  const wanted = Number(props.value ?? props.media?.playbackRate);
  let rate = wanted > 0 ? wanted : 1;
  const trigger = h("button", { type: "button", class: "vui-rate__trigger" });
  const format = (r) => `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(r)}×`;
  const items = () => props.rates.map((r) => ({ type: "radio", group: "rate", label: r === 1 ? msg("{rate} (normal)", { rate: format(r) }) : format(r), checked: r === rate, onSelect: () => set(r, true) }));
  const menu = DropdownMenu({ trigger, items: items(), label: props.label });
  const root = h("span", { class: ["vui-rate", props.className].filter(Boolean).join(" ") }, menu);
  function paint() {
    trigger.textContent = format(rate);
    trigger.setAttribute("aria-label", `${props.label}: ${format(rate)}`);
    menu.update?.({ items: items() });
  }
  function set(next, user = false) {
    rate = Number(next) > 0 ? Number(next) : 1;
    if (props.media && props.media.playbackRate !== rate) props.media.playbackRate = rate;
    paint();
    if (user) props.onChange?.(rate);
  }
  let unlisten = null;
  function bind() {
    unlisten?.();
    if (!props.media) return;
    const sync = () => { if (props.media.playbackRate !== rate) { rate = props.media.playbackRate; paint(); } };
    props.media.addEventListener("ratechange", sync);
    unlisten = () => props.media?.removeEventListener("ratechange", sync);
    props.media.playbackRate = rate;
  }
  disposer.add(() => { unlisten?.(); menu.destroy?.(); });
  bind();
  paint();
  return defineComponent(root, "playback-rate", disposer, {
    getValue: () => rate,
    setValue: (r) => set(r),
    update(patch) { assignOptions(props, patch); if ("media" in patch) bind(); paint(); },
    trigger,
  });
}

/* ------------------------------------------------------------------ VolumeControl */

/**
 * Volume for audio or video: a mute toggle (its name says what it will do: "Mute" / "Unmute") and a slider read as a percentage. It
 * sets the media's `volume` and `muted` when you pass the element and follows the media's volumechange. Unmuting at zero volume
 * restores the last level. Arrow keys on the slider change it in 5% steps.
 * @param {{ media?: HTMLMediaElement, value?: number, muted?: boolean, label?: string, onChange?: (state: { volume: number, muted: boolean }) => void, className?: string }} [options]
 */
export function VolumeControl(options = {}) {
  const props = withDefaults({ label: msg("Volume") }, options);
  const disposer = new Disposer();
  const level = (value, fallback) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback);
  let volume = level(props.value ?? props.media?.volume, 1);
  let muted = props.muted ?? props.media?.muted ?? false;
  let last = volume || 1;
  const toggle = h("button", { type: "button", class: "vui-volume__mute" });
  const range = h("input", { type: "range", min: "0", max: "100", step: "5", class: "vui-volume__range" });
  const root = h("div", { class: ["vui-volume", props.className].filter(Boolean).join(" "), role: "group" }, toggle, range);
  function paint() {
    root.setAttribute("aria-label", props.label);
    const silent = muted || volume === 0;
    toggle.replaceChildren(AppIcon({ name: silent ? "volume-off" : "volume" }));
    toggle.setAttribute("aria-label", silent ? msg("Unmute") : msg("Mute"));
    toggle.setAttribute("aria-pressed", String(silent));
    range.value = String(Math.round((muted ? 0 : volume) * 100));
    range.setAttribute("aria-label", props.label);
    range.setAttribute("aria-valuetext", muted ? msg("Muted") : `${Math.round(volume * 100)}%`);
    range.style.setProperty("--vui-progress", `${muted ? 0 : volume * 100}%`);
  }
  function apply(user) {
    if (props.media) { props.media.volume = volume; props.media.muted = muted; }
    paint();
    if (user) props.onChange?.({ volume, muted });
  }
  listen(disposer, toggle, "click", () => {
    if (muted || volume === 0) { muted = false; if (volume === 0) volume = last; } else { muted = true; }
    apply(true);
  });
  listen(disposer, range, "input", () => {
    volume = Number(range.value) / 100;
    muted = volume === 0;
    if (volume > 0) last = volume;
    apply(true);
  });
  let unlisten = null;
  function bind() {
    unlisten?.();
    if (!props.media) return;
    const sync = () => { volume = props.media.volume; muted = props.media.muted; if (volume > 0) last = volume; paint(); };
    props.media.addEventListener("volumechange", sync);
    unlisten = () => props.media?.removeEventListener("volumechange", sync);
    apply(false);
  }
  disposer.add(() => unlisten?.());
  bind();
  paint();
  return defineComponent(root, "volume-control", disposer, {
    getValue: () => ({ volume, muted }),
    setValue(next) { if (typeof next === "number") volume = level(next, volume); else { volume = level(next?.volume, volume); muted = next?.muted ?? muted; } apply(false); },
    update(patch) { assignOptions(props, patch); if ("media" in patch) bind(); paint(); },
  });
}

/* ------------------------------------------------------------------ CoverImage */

/**
 * A wide header picture (a profile, a project, an event) that keeps its subject in view at every width: `focal` ({ x, y } in percent)
 * becomes the image's object-position. Text laid over it (`children`) sits on a solid scrim so it stays readable. With `onFocalChange`,
 * the picture becomes adjustable: a click sets the focal point, and arrow keys move it in 5% steps while it has focus.
 * @param {{ src: string, alt: string, focal?: { x: number, y: number }, height?: string, children?: any, onFocalChange?: (focal: { x: number, y: number }) => void,
 *   className?: string }} options
 */
export function CoverImage(options) {
  const props = withDefaults({ focal: { x: 50, y: 50 }, height: "12rem" }, options);
  warnUnless(typeof props.alt === "string", "CoverImage needs `alt` (\"\" when decorative)");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-cover", props.className].filter(Boolean).join(" ") });
  let img = null;
  const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)));
  function place() {
    if (img) img.style.objectPosition = `${props.focal.x}% ${props.focal.y}%`;
    if (props.onFocalChange) {
      root.setAttribute("aria-valuetext", msg("Focus point {x}% across, {y}% down", { x: props.focal.x, y: props.focal.y }));
      root.style.setProperty("--vui-focal-x", `${props.focal.x}%`);
      root.style.setProperty("--vui-focal-y", `${props.focal.y}%`);
    }
  }
  function render() {
    const src = safeImageSrc(props.src);
    root.style.setProperty("--vui-cover-height", props.height);
    img = src ? h("img", { class: "vui-cover__img", src, alt: props.alt, decoding: "async" }) : null;
    const editable = Boolean(props.onFocalChange);
    root.dataset.editable = String(editable);
    if (editable) { root.tabIndex = 0; root.setAttribute("role", "slider"); root.setAttribute("aria-label", msg("Picture focus point")); }
    else { root.removeAttribute("tabindex"); root.removeAttribute("role"); root.removeAttribute("aria-label"); root.removeAttribute("aria-valuetext"); }
    const overlay = props.children != null ? h("div", { class: "vui-cover__overlay" }, ...nodes(props.children)) : null;
    root.replaceChildren(...(img ? [img] : [h("div", { class: "vui-cover__missing", role: "img", "aria-label": props.alt })]), ...(editable ? [h("span", { class: "vui-cover__focal", "aria-hidden": "true" })] : []), ...(overlay ? [overlay] : []));
    place();
  }
  function move(x, y) {
    props.focal = { x: clamp(x), y: clamp(y) };
    place();
    props.onFocalChange?.({ ...props.focal });
  }
  listen(disposer, root, "click", (event) => {
    if (!props.onFocalChange || /** @type {Element} */ (event.target).closest?.(".vui-cover__overlay a, .vui-cover__overlay button")) return;
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    move(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
  });
  listen(disposer, root, "keydown", (event) => {
    if (!props.onFocalChange || event.target !== root) return;
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
    if (!step) return;
    event.preventDefault();
    move(props.focal.x + step[0], props.focal.y + step[1]);
  });
  render();
  return defineComponent(root, "cover-image", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    getFocal: () => ({ ...props.focal }),
  });
}

/* ------------------------------------------------------------------ SeatCounter */

/**
 * How many seats (licences, members) to pay for: minus and plus buttons around the number, the price per seat and the total, kept up
 * to date. It cannot go below the seats already `used` (and says so) or above `max`. The total is announced politely as it changes.
 * @param {{ value?: number, min?: number, max?: number, used?: number, pricePerSeat?: number, currency?: string, period?: string, locale?: string, label?: string,
 *   onChange?: (seats: number) => void, className?: string }} [options]
 */
export function SeatCounter(options = {}) {
  const props = withDefaults({ min: 1, max: 999, used: 0, currency: "EUR", label: msg("Seats") }, options);
  const disposer = new Disposer();
  const id = uid("seats");
  let seats = Math.max(props.value ?? props.min, props.min, props.used);
  const input = h("input", { id, type: "number", class: "vui-seats__input", inputmode: "numeric" });
  const minus = IconButton({ icon: "minus", label: msg("Remove a seat"), variant: "outline", size: "sm", onClick: () => set(seats - 1, true) });
  const plus = IconButton({ icon: "plus", label: msg("Add a seat"), variant: "outline", size: "sm", onClick: () => set(seats + 1, true) });
  const label = h("label", { for: id, class: "vui-seats__label" });
  const note = h("p", { class: "vui-seats__note" });
  const total = h("p", { class: "vui-seats__total", role: "status" });
  const root = h("div", { class: ["vui-seats", props.className].filter(Boolean).join(" ") }, label, h("div", { class: "vui-seats__row" }, minus, input, plus), note, total);
  const floor = () => Math.max(props.min, props.used);
  function paint() {
    label.textContent = props.label;
    input.min = String(floor());
    input.max = String(props.max);
    input.value = String(seats);
    minus.disabled = seats <= floor();
    plus.disabled = seats >= props.max;
    note.textContent = props.used ? msg("{count} in use — remove members before going lower.", { count: props.used }) : "";
    note.hidden = !props.used;
    total.textContent = props.pricePerSeat != null ? msg("{seats} × {price} = {total}{period}", { seats, price: money(props.pricePerSeat, props.currency, props.locale), total: money(props.pricePerSeat * seats, props.currency, props.locale), period: props.period ? ` / ${props.period}` : "" }) : "";
  }
  function set(next, user = false) {
    const value = Math.min(props.max, Math.max(floor(), Math.round(Number(next) || floor())));
    const changed = value !== seats;
    seats = value;
    paint();
    if (changed && user) props.onChange?.(seats);
  }
  listen(disposer, input, "change", () => set(input.value, true));
  listen(disposer, input, "keydown", (event) => { if (event.key === "Enter") set(input.value, true); });
  disposer.add(() => { minus.destroy?.(); plus.destroy?.(); });
  paint();
  return defineComponent(root, "seat-counter", disposer, {
    getValue: () => seats,
    setValue: (n) => set(n),
    update(patch) { assignOptions(props, patch); set(seats); },
    focus: (o) => input.focus(o),
  });
}

/* ------------------------------------------------------------------ LicenseBadge */

const LICENSES = {
  MIT: { name: "MIT License", allows: ["Commercial use", "Modification", "Distribution", "Private use"], requires: ["Keep the licence and copyright notice"], limits: ["No liability", "No warranty"] },
  "Apache-2.0": { name: "Apache License 2.0", allows: ["Commercial use", "Modification", "Distribution", "Patent use", "Private use"], requires: ["Keep the licence and copyright notice", "State changes"], limits: ["No trademark use", "No liability", "No warranty"] },
  "BSD-3-Clause": { name: "BSD 3-Clause License", allows: ["Commercial use", "Modification", "Distribution", "Private use"], requires: ["Keep the licence and copyright notice"], limits: ["No liability", "No warranty"] },
  ISC: { name: "ISC License", allows: ["Commercial use", "Modification", "Distribution", "Private use"], requires: ["Keep the licence and copyright notice"], limits: ["No liability", "No warranty"] },
  "MPL-2.0": { name: "Mozilla Public License 2.0", allows: ["Commercial use", "Modification", "Distribution", "Patent use", "Private use"], requires: ["Disclose source of changed files", "Same licence for those files"], limits: ["No trademark use", "No liability", "No warranty"] },
  "GPL-3.0": { name: "GNU General Public License v3.0", allows: ["Commercial use", "Modification", "Distribution", "Patent use", "Private use"], requires: ["Disclose source", "Same licence", "State changes"], limits: ["No liability", "No warranty"] },
  "LGPL-3.0": { name: "GNU Lesser General Public License v3.0", allows: ["Commercial use", "Modification", "Distribution", "Patent use", "Private use"], requires: ["Disclose source of the library", "Same licence for the library"], limits: ["No liability", "No warranty"] },
  "AGPL-3.0": { name: "GNU Affero General Public License v3.0", allows: ["Commercial use", "Modification", "Distribution", "Patent use", "Private use"], requires: ["Disclose source", "Network use is distribution", "Same licence"], limits: ["No liability", "No warranty"] },
  Unlicense: { name: "The Unlicense", allows: ["Commercial use", "Modification", "Distribution", "Private use"], requires: [], limits: ["No liability", "No warranty"] },
  "CC0-1.0": { name: "Creative Commons Zero v1.0", allows: ["Commercial use", "Modification", "Distribution", "Private use"], requires: [], limits: ["No patent or trademark rights", "No warranty"] },
  "CC-BY-4.0": { name: "Creative Commons Attribution 4.0", allows: ["Commercial use", "Modification", "Distribution"], requires: ["Credit the author", "State changes"], limits: ["No warranty"] },
};
/** SPDX identifiers LicenseBadge describes. */
export const LICENSE_IDS = Object.freeze(Object.keys(LICENSES));

/**
 * A licence at a glance: a badge with the SPDX identifier ("MIT") that opens what the licence lets people do, what it asks of them and
 * what it does not give, for the common open-source licences. Unknown identifiers show as they are, with a link to the text when
 * `href` is given. Plain summaries, not legal advice.
 * @param {{ spdx: string, href?: string, label?: string, className?: string }} options
 */
export function LicenseBadge(options) {
  const props = { ...options };
  warnUnless(props.spdx, "LicenseBadge needs an `spdx` identifier");
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-license", props.className].filter(Boolean).join(" ") });
  let pop = null;
  function render() {
    pop?.destroy?.();
    const known = LICENSES[props.spdx];
    const href = safeUrl(props.href);
    const trigger = h("button", { type: "button", class: "vui-license__badge", "aria-label": msg("Licence: {name}", { name: known?.name ?? props.spdx }) }, AppIcon({ name: "file-text", size: 12 }), h("span", {}, props.spdx));
    const list = (title, items, icon) => (items.length ? [h("p", { class: "vui-license__heading" }, title), h("ul", { class: "vui-license__list", "data-kind": icon }, ...items.map((t) => h("li", {}, AppIcon({ name: icon, size: 12 }), h("span", {}, t))))] : []);
    const content = h("div", { class: "vui-license__panel" }, h("p", { class: "vui-license__name" }, known?.name ?? props.spdx),
      ...(known ? [...list(msg("Lets you"), known.allows, "check"), ...list(msg("Asks you to"), known.requires, "info"), ...list(msg("Does not give"), known.limits, "close")] : [h("p", { class: "vui-license__unknown" }, msg("No summary for this licence. Read its text."))]),
      ...(href ? [h("a", { href, class: "vui-link" }, msg("Read the licence"))] : []), h("p", { class: "vui-license__fine" }, msg("A summary, not legal advice.")));
    pop = Popover({ trigger, content, label: known?.name ?? props.spdx, placement: "bottom-start" });
    root.replaceChildren(pop);
  }
  disposer.add(() => pop?.destroy?.());
  render();
  return defineComponent(root, "license-badge", disposer, { update(patch) { assignOptions(props, patch); render(); }, isKnown: () => Boolean(LICENSES[props.spdx]) });
}

/* ------------------------------------------------------------------ UsageBar */

/**
 * How much of a plan is used ("8.2 GB of 15 GB"): a meter whose fill can be split into parts (photos, documents, other), with the parts
 * listed in words beside it, so the numbers do not live only in colour. At `warnAt` (default 80%) it turns to the warning tone and says
 * how much is left; at the limit it says it is full.
 * @param {{ label: string, used: number, limit: number, unit?: string, segments?: { label: string, value: number }[], warnAt?: number, locale?: string,
 *   format?: (value: number) => string, className?: string }} options
 */
export function UsageBar(options) {
  const props = withDefaults({ unit: "", warnAt: 0.8, segments: [] }, options);
  warnUnless(props.label, "UsageBar needs a `label`");
  const disposer = new Disposer();
  const labelId = uid("usage");
  const root = h("div", { class: ["vui-usage", props.className].filter(Boolean).join(" ") });
  const fmt = (v) => props.format?.(v) ?? `${new Intl.NumberFormat(props.locale, { maximumFractionDigits: 1 }).format(v)}${props.unit ? ` ${props.unit}` : ""}`;
  function render() {
    const used = Math.max(0, Number(props.used) || 0);
    const limit = Math.max(0, Number(props.limit) || 0);
    const share = limit ? Math.min(1, used / limit) : 0;
    const state = share >= 1 ? "full" : share >= props.warnAt ? "warn" : "ok";
    root.dataset.state = state;
    const text = msg("{used} of {limit} used", { used: fmt(used), limit: fmt(limit) });
    const extra = state === "full" ? msg("Full") : state === "warn" ? msg("{left} left", { left: fmt(Math.max(0, limit - used)) }) : "";
    const parts = props.segments.length ? props.segments : [{ label: props.label, value: used }];
    const track = h("div", { class: "vui-usage__track", role: "meter", "aria-labelledby": labelId, "aria-valuemin": "0", "aria-valuemax": String(limit), "aria-valuenow": String(Math.min(used, limit)), "aria-valuetext": extra ? `${text}, ${extra}` : text },
      ...parts.map((seg, i) => h("span", { class: "vui-usage__fill", "data-index": String(i % 4), style: { inlineSize: `${limit ? Math.min(100, (seg.value / limit) * 100) : 0}%` } })));
    root.replaceChildren(h("div", { class: "vui-usage__head" }, h("span", { id: labelId, class: "vui-usage__label" }, props.label), h("span", { class: "vui-usage__text" }, text, ...(extra ? [h("span", { class: "vui-usage__extra" }, ` · ${extra}`)] : []))),
      track, ...(props.segments.length ? [h("ul", { class: "vui-usage__legend" }, ...props.segments.map((seg, i) => h("li", {}, h("span", { class: "vui-usage__swatch", "data-index": String(i % 4), "aria-hidden": "true" }), `${seg.label} `, h("span", { class: "vui-usage__value" }, fmt(seg.value)))))] : []));
  }
  render();
  return defineComponent(root, "usage-bar", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/* ------------------------------------------------------------------ Price */

/**
 * A price, formatted for the reader's locale and currency (Intl.NumberFormat): "€16 / month". With `compareAt`, the old price is shown
 * struck through and both are read in words ("was €20, now €16"), since a line through text is not announced. `free` shows "Free"
 * for a zero amount.
 * @param {{ amount: number, currency?: string, period?: string, compareAt?: number, locale?: string, digits?: number, size?: "sm"|"md"|"lg", free?: boolean, className?: string }} options
 */
export function Price(options) {
  const props = withDefaults({ currency: "EUR", size: "md", free: true }, options);
  const root = h("span", { class: ["vui-price", props.className].filter(Boolean).join(" ") });
  function render() {
    root.dataset.size = props.size;
    const now = props.free && Number(props.amount) === 0 ? msg("Free") : money(Number(props.amount) || 0, props.currency, props.locale, props.digits);
    const was = props.compareAt != null ? money(props.compareAt, props.currency, props.locale, props.digits) : null;
    const period = props.period && !(props.free && Number(props.amount) === 0) ? props.period : null;
    root.replaceChildren(
      ...(was ? [h("span", { class: "ui:sr-only" }, msg("was {was}, now {now}", { was, now }) + (period ? ` / ${period}` : "")), h("s", { class: "vui-price__was", "aria-hidden": "true" }, was)] : []),
      h("span", { class: "vui-price__now", "aria-hidden": was ? "true" : undefined }, now), ...(period ? [h("span", { class: "vui-price__period", "aria-hidden": was ? "true" : undefined }, ` / ${period}`)] : []));
  }
  render();
  return defineComponent(root, "price", new Disposer(), {
    update(patch) { assignOptions(props, patch); render(); },
    /** The price as one string ("€16 / month"). */
    text: () => root.querySelector(".ui\\:sr-only")?.textContent ?? root.textContent,
  });
}

/* ------------------------------------------------------------------ PlanPicker */

/**
 * Choose a plan and how to pay: a Monthly / Yearly switch (with the yearly saving when there is one) above a radio group of plan cards;
 * the prices on the cards follow the period. The value is `{ plan, period }`. Arrow keys move between plans, like any radio group.
 * @param {{ plans: { id: string, name: string, monthly: number, yearly?: number, description?: string, features?: string[], badge?: string }[], value?: string,
 *   period?: "monthly"|"yearly", currency?: string, locale?: string, label?: string, onChange?: (value: { plan: string, period: string }) => void, className?: string }} options
 */
export function PlanPicker(options) {
  const props = withDefaults({ plans: [], period: "monthly", currency: "EUR", label: msg("Plan") }, options);
  const disposer = new Disposer();
  const name = uid("plan");
  let plan = props.value ?? props.plans[0]?.id;
  let period = props.period;
  const root = h("div", { class: ["vui-plans", props.className].filter(Boolean).join(" ") });
  let prices = [];
  const saving = () => {
    const ratios = props.plans.filter((p) => p.yearly != null && p.monthly > 0).map((p) => 1 - p.yearly / (p.monthly * 12));
    return ratios.length ? Math.round(Math.max(...ratios) * 100) : 0;
  };
  function emit() { props.onChange?.({ plan, period }); }
  function render() {
    for (const p of prices) p.destroy?.();
    prices = [];
    const periodName = uid("period");
    const save = saving();
    const periods = h("div", { class: "vui-plans__period", role: "radiogroup", "aria-label": msg("Billing period") }, ...["monthly", "yearly"].map((p) => {
      const input = h("input", { type: "radio", name: periodName, value: p, class: "vui-view-switcher__input" });
      input.checked = p === period;
      input.disabled = p === "yearly" && !props.plans.some((x) => x.yearly != null);
      input.addEventListener("change", () => { period = p; render(); emit(); root.querySelector(`input[name="${periodName}"]:checked`)?.focus(); });
      return h("label", { class: "vui-view-switcher__option" }, input, h("span", {}, p === "monthly" ? msg("Monthly") : msg("Yearly")),
        ...(p === "yearly" && save > 0 ? [h("span", { class: "vui-plans__save" }, msg("save {percent}%", { percent: save }))] : []));
    }));
    const cards = h("div", { class: "vui-plans__cards", role: "radiogroup", "aria-label": props.label }, ...props.plans.map((p) => {
      const input = h("input", { type: "radio", name, value: p.id, class: "vui-radio vui-plans__input" });
      input.checked = p.id === plan;
      input.addEventListener("change", () => { plan = p.id; root.querySelectorAll(".vui-plans__card").forEach((c) => { c.dataset.checked = String(c.querySelector("input").checked); }); emit(); });
      const amount = period === "yearly" && p.yearly != null ? p.yearly / 12 : p.monthly;
      const price = Price({ amount, currency: props.currency, locale: props.locale, period: msg("month"), size: "lg" });
      prices.push(price);
      const billed = period === "yearly" && p.yearly != null && p.yearly > 0 ? h("span", { class: "vui-plans__billed" }, msg("billed {amount} yearly", { amount: money(p.yearly, props.currency, props.locale) })) : null;
      return h("label", { class: "vui-plans__card", "data-checked": String(p.id === plan) }, input,
        h("span", { class: "vui-plans__head" }, h("span", { class: "vui-plans__name" }, p.name), ...(p.badge ? [h("span", { class: "vui-plans__badge" }, p.badge)] : [])),
        price, ...(billed ? [billed] : []), ...(p.description ? [h("span", { class: "vui-plans__desc" }, p.description)] : []),
        ...(p.features?.length ? [h("ul", { class: "vui-plans__features" }, ...p.features.map((f) => h("li", {}, AppIcon({ name: "check", size: 14 }), h("span", {}, f))))] : []));
    }));
    root.replaceChildren(periods, cards);
  }
  disposer.add(() => { for (const p of prices) p.destroy?.(); });
  render();
  return defineComponent(root, "plan-picker", disposer, {
    getValue: () => ({ plan, period }),
    setValue(next) { plan = next?.plan ?? plan; period = next?.period ?? period; render(); },
    update(patch) { assignOptions(props, patch); if (patch.value) plan = patch.value; if (patch.period) period = patch.period; render(); },
  });
}

/* ------------------------------------------------------------------ CouponInput */

/**
 * A discount code: type it (upper-cased, spaces dropped) and press Apply. `onApply(code)` checks it (your server) and returns what it
 * gives ({ label: "20% off" }) or throws/rejects with the reason, which is shown. An applied code becomes a chip with "Remove". Busy
 * while checking; results are announced.
 * @param {{ label?: string, value?: string, applied?: { code: string, label?: string }, onApply: (code: string) => any, onRemove?: (code: string) => void,
 *   applyLabel?: string, className?: string }} options
 */
export function CouponInput(options) {
  const props = withDefaults({ label: msg("Discount code") }, options);
  const disposer = new Disposer();
  const id = uid("coupon");
  const root = h("div", { class: ["vui-coupon", props.className].filter(Boolean).join(" ") });
  const status = h("p", { id: `${id}-status`, class: "vui-coupon__status", role: "status" });
  let applied = props.applied ? { ...props.applied } : null;
  let busy = false;
  let parts = [];
  async function apply(code) {
    const clean = String(code ?? "").toUpperCase().replace(/\s+/g, "");
    if (!clean || busy) return false;
    busy = true;
    parts.find((p) => p.dataset.role === "apply")?.setLoading?.(true);
    status.textContent = "";
    delete status.dataset.tone;
    try {
      const result = await props.onApply?.(clean);
      applied = { code: clean, label: result?.label };
      render();
      status.dataset.tone = "success";
      status.textContent = result?.label ? msg("{code} applied: {label}", { code: clean, label: result.label }) : msg("{code} applied", { code: clean });
      root.querySelector(".vui-coupon__remove")?.focus();
      return true;
    } catch (error) {
      status.dataset.tone = "error";
      status.textContent = String(error?.message ?? error ?? msg("This code does not work."));
      root.querySelector("input")?.setAttribute("aria-invalid", "true");
      root.querySelector("input")?.focus();
      return false;
    } finally {
      busy = false;
      parts.find((p) => p.dataset.role === "apply")?.setLoading?.(false);
    }
  }
  function remove() {
    const code = applied?.code;
    applied = null;
    render();
    status.dataset.tone = "";
    status.textContent = msg("Code removed");
    root.querySelector("input")?.focus();
    if (code) props.onRemove?.(code);
  }
  function render() {
    for (const p of parts) p.destroy?.();
    parts = [];
    if (applied) {
      const removeButton = h("button", { type: "button", class: "vui-coupon__remove", "aria-label": msg("Remove code {code}", { code: applied.code }) }, AppIcon({ name: "close", size: 14 }));
      removeButton.addEventListener("click", () => remove());
      root.replaceChildren(h("p", { class: "vui-coupon__label" }, props.label),
        h("span", { class: "vui-coupon__chip" }, AppIcon({ name: "check", size: 14 }), h("span", { class: "vui-coupon__code" }, applied.code), ...(applied.label ? [h("span", { class: "vui-coupon__gives" }, `· ${applied.label}`)] : []), removeButton), status);
      return;
    }
    const input = h("input", { id, type: "text", class: "vui-input__control vui-coupon__input", autocomplete: "off", spellcheck: "false", autocapitalize: "characters", "aria-describedby": `${id}-status` });
    input.addEventListener("input", () => { const pos = input.selectionStart; input.value = input.value.toUpperCase().replace(/\s+/g, ""); input.setSelectionRange(pos, pos); input.removeAttribute("aria-invalid"); });
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); apply(input.value); } });
    const applyButton = Button({ label: props.applyLabel ?? msg("Apply"), variant: "outline", onClick: () => apply(input.value) });
    applyButton.dataset.role = "apply";
    parts.push(applyButton);
    root.replaceChildren(h("label", { for: id, class: "vui-field__label" }, props.label), h("div", { class: "vui-coupon__row" }, h("div", { class: "vui-input" }, input), applyButton), status);
  }
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  return defineComponent(root, "coupon-input", disposer, {
    getValue: () => applied?.code ?? null,
    apply,
    removeCode: remove,
    update(patch) { assignOptions(props, patch); if ("applied" in patch) applied = patch.applied ? { ...patch.applied } : null; render(); },
  });
}

/* ------------------------------------------------------------------ KbdChord */

/**
 * A key sequence shortcut ("G then I" to go to the inbox), shown as keys with "then" between them, that runs `onTrigger` when the keys
 * are pressed one after another within `timeout` milliseconds. Pressed keys are ignored while typing in a field and while a modifier
 * (Ctrl, Alt, Meta) is held, so it never fights the browser's own shortcuts. With `for`, that control gets aria-keyshortcuts.
 * @param {{ keys: string[], onTrigger?: () => void, timeout?: number, for?: HTMLElement, target?: HTMLElement|Document, disabled?: boolean, className?: string }} options
 */
export function KbdChord(options) {
  const props = withDefaults({ timeout: 1200 }, options);
  assertProp(Array.isArray(props.keys) && props.keys.length > 1, "KbdChord needs `keys`: two or more keys pressed one after another");
  const disposer = new Disposer();
  const root = h("kbd", { class: ["vui-kbd vui-hotkey vui-chord", props.className].filter(Boolean).join(" ") });
  let at = 0;
  let timer = 0;
  const show = (k) => (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
  function render() {
    root.replaceChildren(...props.keys.flatMap((k, i) => [i ? h("span", { class: "vui-chord__then" }, ` ${msg("then")} `) : null, h("kbd", { class: "vui-kbd__key" }, show(k))]).filter(Boolean));
    props.for?.setAttribute?.("aria-keyshortcuts", props.keys.map(show).join(" "));
  }
  const reset = () => { at = 0; clearTimeout(timer); root.removeAttribute("data-progress"); };
  const onKey = (event) => {
    if (props.disabled || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (/** @type {HTMLElement} */ (event.target)?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])")) { reset(); return; }
    const key = (event.key ?? "").toLowerCase();
    if (key === String(props.keys[at]).toLowerCase()) {
      at += 1;
      clearTimeout(timer);
      if (at === props.keys.length) { reset(); event.preventDefault(); props.onTrigger?.(); return; }
      root.dataset.progress = String(at);
      timer = setTimeout(reset, props.timeout);
    } else if (key.length === 1) {
      reset();
      if (key === String(props.keys[0]).toLowerCase()) { at = 1; root.dataset.progress = "1"; timer = setTimeout(reset, props.timeout); }
    }
  };
  let bound = props.target ?? document;
  bound.addEventListener("keydown", onKey);
  disposer.add(() => { bound.removeEventListener("keydown", onKey); clearTimeout(timer); });
  render();
  return defineComponent(root, "kbd-chord", disposer, {
    update(patch) {
      assignOptions(props, patch);
      const next = props.target ?? document;
      if (next !== bound) { bound.removeEventListener("keydown", onKey); bound = next; bound.addEventListener("keydown", onKey); }
      reset();
      render();
    },
  });
}
