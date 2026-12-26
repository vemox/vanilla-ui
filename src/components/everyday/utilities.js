import { h, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { confirm } from "../overlays/modal.js";
import { Switch } from "../selection/boolean-control.js";
import { NativeSelect } from "../selection/select.js";
import { nodes, prefersReducedMotion, readStored, writeStored } from "./shared.js";

/* ------------------------------------------------------------------ LiveRegion */

/**
 * Says things to screen-reader users without moving focus: `announce("3 results")`. Polite waits for a pause, assertive interrupts
 * (keep that for errors). The same text twice is announced twice (the region is cleared first). Hidden by default; `visible` shows the
 * last message too, for everyone.
 * @param {{ politeness?: "polite"|"assertive", visible?: boolean, clearAfter?: number, className?: string }} [options]
 */
export function LiveRegion(options = {}) {
  const props = withDefaults({ politeness: "polite", visible: false, clearAfter: 0 }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-live-region", props.className].filter(Boolean).join(" ") });
  let timer = 0;
  let clearTimer = 0;
  function paint() {
    root.setAttribute("role", props.politeness === "assertive" ? "alert" : "status");
    root.setAttribute("aria-live", props.politeness === "assertive" ? "assertive" : "polite");
    root.dataset.visible = String(Boolean(props.visible));
  }
  function announce(text) {
    clearTimeout(timer);
    clearTimeout(clearTimer);
    root.textContent = "";
    timer = setTimeout(() => {
      root.textContent = String(text ?? "");
      if (props.clearAfter > 0) clearTimer = setTimeout(() => { root.textContent = ""; }, props.clearAfter);
    }, 50);
  }
  disposer.add(() => { clearTimeout(timer); clearTimeout(clearTimer); });
  paint();
  return defineComponent(root, "live-region", disposer, {
    announce,
    clear() { clearTimeout(timer); root.textContent = ""; },
    update(patch) { assignOptions(props, patch); paint(); },
  });
}

/* ------------------------------------------------------------------ RetryAction */

/**
 * What to show when loading failed: the message, "Try again", and (with `auto`) automatic retries after growing pauses ("Retrying in
 * 4 s…", which a button can skip or cancel). After `maxAttempts` failed tries it stops retrying by itself and only offers the button.
 * `onRetry()` may return a promise; resolving it means success (the component then reports "Loaded" and `onSuccess` runs).
 * @param {{ message?: string, onRetry: () => any, auto?: boolean, maxAttempts?: number, delays?: number[], onSuccess?: () => void, className?: string }} options
 */
export function RetryAction(options) {
  const props = withDefaults({ auto: false, maxAttempts: 3, delays: [2, 4, 8] }, options);
  const disposer = new Disposer();
  const text = h("p", { class: "vui-retry__text" });
  const status = h("p", { class: "vui-retry__status", role: "status" });
  const actions = h("div", { class: "vui-retry__actions" });
  const root = h("div", { class: ["vui-retry", props.className].filter(Boolean).join(" ") }, h("span", { class: "vui-retry__icon", "aria-hidden": "true" }, AppIcon({ name: "warning" })), h("div", { class: "vui-retry__body" }, text, status, actions));
  let attempts = 0;
  let busy = false;
  let timer = 0;
  let wait = 0;
  let state = "failed";
  let parts = [];
  function paint() {
    const focused = actions.contains(document.activeElement);
    for (const p of parts) p.destroy?.();
    parts = [];
    root.dataset.state = state;
    text.textContent = state === "done" ? msg("Loaded.") : props.message ?? msg("Couldn't load this.");
    const retry = Button({ label: wait > 0 ? msg("Retry now") : msg("Try again"), size: "sm", variant: "outline", onClick: () => run() });
    if (busy) retry.setLoading?.(true);
    parts.push(retry);
    if (wait > 0) parts.push(Button({ label: msg("Cancel"), size: "sm", variant: "ghost", onClick: () => { clearInterval(timer); wait = 0; status.textContent = ""; paint(); } }));
    actions.replaceChildren(...(state === "done" ? [] : parts));
    if (!focused) return;
    root.tabIndex = -1;
    (state === "done" ? root : retry).focus({ preventScroll: true });
  }
  function schedule() {
    if (!props.auto || attempts >= props.maxAttempts) {
      status.textContent = attempts >= props.maxAttempts && props.auto ? msg("Still not working after {count} tries.", { count: attempts }) : status.textContent;
      return;
    }
    wait = props.delays[Math.min(attempts - 1, props.delays.length - 1)] ?? 5;
    status.textContent = msg("Retrying in {seconds} s…", { seconds: wait });
    paint();
    clearInterval(timer);
    timer = setInterval(() => {
      wait -= 1;
      if (wait <= 0) { clearInterval(timer); run(); } else status.textContent = msg("Retrying in {seconds} s…", { seconds: wait });
    }, 1000);
  }
  async function run() {
    if (busy || state === "done") return false;
    clearInterval(timer);
    wait = 0;
    busy = true;
    attempts += 1;
    status.textContent = msg("Trying again…");
    paint();
    try {
      await props.onRetry?.();
      state = "done";
      busy = false;
      status.textContent = msg("Loaded.");
      paint();
      props.onSuccess?.();
      return true;
    } catch (error) {
      busy = false;
      status.textContent = String(error?.message ?? error ?? msg("Still failing."));
      paint();
      schedule();
      return false;
    }
  }
  disposer.add(() => { clearInterval(timer); for (const p of parts) p.destroy?.(); });
  paint();
  return defineComponent(root, "retry-action", disposer, {
    retry: run,
    getAttempts: () => attempts,
    getState: () => state,
    update(patch) { assignOptions(props, patch); paint(); },
    /** Show the failure again (after new trouble) and start counting tries from zero. */
    reset(message) { clearInterval(timer); wait = 0; if (message) props.message = message; attempts = 0; state = "failed"; status.textContent = ""; paint(); },
  });
}

/* ------------------------------------------------------------------ UnsavedGuard */

/**
 * Keeps people from losing unsaved work: while there are changes (`markDirty()`, or your `isDirty()`), leaving or reloading the page asks
 * first (the browser's own beforeunload prompt), a small "Unsaved changes" status shows, and `confirmLeave()` asks in a dialog before an
 * in-app navigation (resolving true to leave). `markSaved()` ends it.
 * @param {{ isDirty?: () => boolean, message?: string, title?: string, leaveLabel?: string, stayLabel?: string, className?: string }} [options]
 */
export function UnsavedGuard(options = {}) {
  const props = { ...options };
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-unsaved", props.className].filter(Boolean).join(" "), role: "status" });
  let dirty = false;
  const isDirty = () => Boolean(props.isDirty ? props.isDirty() : dirty);
  function paint() {
    const on = isDirty();
    root.dataset.dirty = String(on);
    root.replaceChildren(...(on ? [h("span", { class: "vui-unsaved__dot", "aria-hidden": "true" }), h("span", {}, props.message ?? msg("Unsaved changes"))] : []));
  }
  listen(disposer, window, "beforeunload", (event) => { if (isDirty()) { event.preventDefault(); event.returnValue = ""; } });
  paint();
  return defineComponent(root, "unsaved-guard", disposer, {
    markDirty() { dirty = true; paint(); },
    markSaved() { dirty = false; paint(); },
    isDirty,
    refresh: paint,
    async confirmLeave() {
      if (!isDirty()) return true;
      return confirm({ title: props.title ?? msg("Leave without saving?"), description: msg("Your changes will be lost."), confirmLabel: props.leaveLabel ?? msg("Leave"), cancelLabel: props.stayLabel ?? msg("Stay"), destructive: true });
    },
    update(patch) { assignOptions(props, patch); paint(); },
  });
}

/* ------------------------------------------------------------------ LocaleSelect */

const LOCALES = ["en-US", "en-GB", "de-DE", "de-AT", "de-CH", "fr-FR", "es-ES", "es-MX", "it-IT", "nl-NL", "pt-BR", "pt-PT", "pl-PL", "sv-SE", "da-DK", "nb-NO", "fi-FI", "cs-CZ", "tr-TR", "ru-RU", "uk-UA", "ja-JP", "ko-KR", "zh-CN", "zh-TW", "hi-IN", "ar-EG", "he-IL"];
const autonym = (locale) => { try { const name = new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale; return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1); } catch { return locale; } };

/**
 * Choose the language and region for formats: each locale is listed in its own language ("Deutsch (Deutschland)", "日本語 (日本)"), and a
 * line below shows what numbers and dates look like in the chosen one. The value is the BCP 47 tag ("de-DE").
 * @param {{ label?: string, value?: string, defaultValue?: string, locales?: string[], onChange?: (locale: string) => void, className?: string }} [options]
 */
export function LocaleSelect(options = {}) {
  const props = withDefaults({ label: msg("Language and region"), locales: LOCALES }, options);
  const disposer = new Disposer();
  const sample = h("p", { class: "vui-locale__sample", "aria-live": "polite" });
  const root = h("div", { class: ["vui-locale", props.className].filter(Boolean).join(" ") });
  let value = props.value ?? props.defaultValue ?? (props.locales.includes(globalThis.navigator?.language) ? navigator.language : props.locales[0]);
  let select = null;
  const preview = (locale) => {
    try {
      const n = new Intl.NumberFormat(locale).format(1234567.89);
      const d = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(2026, 11, 24));
      return msg("Numbers: {number} · Dates: {date}", { number: n, date: d });
    } catch { return ""; }
  };
  function render() {
    select?.destroy?.();
    select = NativeSelect({ label: props.label, options: props.locales.map((l) => ({ value: l, label: autonym(l) })), defaultValue: value, onChange: (v) => { value = v; sample.textContent = preview(v); sample.lang = v; props.onChange?.(v); } });
    for (const option of select.querySelectorAll("option")) if (option.value) option.lang = option.value;
    sample.textContent = preview(value);
    sample.lang = value;
    root.replaceChildren(select, sample);
  }
  disposer.add(() => select?.destroy?.());
  render();
  return defineComponent(root, "locale-select", disposer, {
    getValue: () => value,
    setValue(next) { if (props.locales.includes(next)) { value = next; render(); } },
    update(patch) { assignOptions(props, patch); if (patch.value) value = patch.value; render(); },
  });
}

/* ------------------------------------------------------------------ Stopwatch */

const clock = (ms) => {
  const total = Math.max(0, Math.floor(ms / 10));
  const cs = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000) % 60;
  const hrs = Math.floor(total / 360000);
  return `${hrs ? `${hrs}:` : ""}${String(m).padStart(hrs ? 2 : 1, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
};

/**
 * Measures elapsed time: Start / Pause, Lap and Reset, with the laps listed (newest first, with the split). The running display is a
 * timer that screen readers do not read every tick; each lap and each pause is announced instead. It keeps counting correctly when the
 * tab is in the background (it measures, it does not count ticks).
 * @param {{ label?: string, laps?: boolean, onLap?: (ms: number) => void, className?: string }} [options]
 */
export function Stopwatch(options = {}) {
  const props = withDefaults({ label: msg("Stopwatch"), laps: true }, options);
  const disposer = new Disposer();
  const display = h("p", { class: "vui-stopwatch__time", role: "timer", "aria-live": "off" });
  const status = h("p", { class: "ui:sr-only", role: "status" });
  const actions = h("div", { class: "vui-stopwatch__actions" });
  const list = h("ol", { class: "vui-stopwatch__laps", reversed: true });
  const root = h("section", { class: ["vui-stopwatch", props.className].filter(Boolean).join(" ") }, display, actions, list, status);
  let started = 0;
  let acc = 0;
  let running = false;
  let tick = 0;
  let laps = [];
  let parts = [];
  const elapsed = () => acc + (running ? performance.now() - started : 0);
  function show() { display.textContent = clock(elapsed()); }
  function paint() {
    for (const p of parts) p.destroy?.();
    root.setAttribute("aria-label", props.label);
    const toggle = Button({ label: running ? msg("Pause") : elapsed() ? msg("Resume") : msg("Start"), iconStart: running ? "pause" : "play", size: "sm", onClick: () => (running ? pause() : start()) });
    const lap = Button({ label: msg("Lap"), size: "sm", variant: "outline", onClick: () => addLap() });
    lap.disabled = !running;
    lap.hidden = !props.laps;
    const reset = Button({ label: msg("Reset"), size: "sm", variant: "ghost", onClick: () => resetAll() });
    reset.disabled = running || !elapsed();
    parts = [toggle, lap, reset];
    actions.replaceChildren(...parts);
    list.replaceChildren(...laps.map((l, i) => h("li", { class: "vui-stopwatch__lap" }, h("span", {}, msg("Lap {n}", { n: laps.length - i })), h("span", { class: "vui-stopwatch__split" }, `+${clock(l.split)}`), h("span", {}, clock(l.at)))));
    show();
  }
  function start() { if (running) return; started = performance.now(); running = true; clearInterval(tick); tick = setInterval(show, 50); paint(); root.querySelector("button")?.focus(); }
  function pause() { if (!running) return; acc = elapsed(); running = false; clearInterval(tick); paint(); status.textContent = msg("Paused at {time}", { time: clock(acc) }); root.querySelector("button")?.focus(); }
  function addLap() {
    if (!running) return;
    const at = elapsed();
    laps = [{ at, split: at - (laps[0]?.at ?? 0) }, ...laps];
    status.textContent = msg("Lap {n}: {time}", { n: laps.length, time: clock(laps[0].split) });
    props.onLap?.(at);
    paint();
    actions.children[1]?.focus();
  }
  function resetAll() { running = false; clearInterval(tick); acc = 0; laps = []; status.textContent = msg("Reset"); paint(); root.querySelector("button")?.focus(); }
  disposer.add(() => { clearInterval(tick); for (const p of parts) p.destroy?.(); });
  paint();
  return defineComponent(root, "stopwatch", disposer, {
    start, pause, lap: addLap, reset: resetAll,
    elapsed,
    getLaps: () => laps.map((l) => ({ ...l })),
    isRunning: () => running,
    update(patch) { assignOptions(props, patch); paint(); },
  });
}

/* ------------------------------------------------------------------ Clock */

/**
 * The time now in a place: a `<time>` in the given IANA `timeZone` and locale ("14:05"), labelled with the place, with the offset from
 * the reader's own time ("+1 h"). It updates on the minute (or each second with `seconds`), aligned to the clock, and is not a live
 * region: screen readers read it when they reach it.
 * @param {{ timeZone?: string, label?: string, locale?: string, seconds?: boolean, hour12?: boolean, showOffset?: boolean, className?: string }} [options]
 */
export function Clock(options = {}) {
  const props = withDefaults({ showOffset: true }, options);
  const disposer = new Disposer();
  const time = h("time", { class: "vui-clock__time" });
  const place = h("span", { class: "vui-clock__place" });
  const offset = h("span", { class: "vui-clock__offset" });
  const root = h("span", { class: ["vui-clock", props.className].filter(Boolean).join(" ") }, place, time, offset);
  let timer = 0;
  const zoneOffset = (zone, date) => {
    try {
      const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
      const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
      return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
    } catch { return 0; }
  };
  function paint() {
    const now = new Date();
    let zone = props.timeZone;
    try { new Intl.DateTimeFormat(undefined, { timeZone: zone }); } catch { zone = undefined; }
    const format = new Intl.DateTimeFormat(props.locale, { timeZone: zone, hour: "numeric", minute: "2-digit", second: props.seconds ? "2-digit" : undefined, hour12: props.hour12 });
    time.textContent = format.format(now);
    time.dateTime = now.toISOString();
    place.textContent = props.label ?? (zone ? zone.split("/").pop().replace(/_/g, " ") : msg("Local time"));
    const diff = zone ? (zoneOffset(zone, now) + now.getTimezoneOffset()) / 60 : 0;
    offset.textContent = props.showOffset && zone ? (diff === 0 ? msg("same time") : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} h`) : "";
    offset.hidden = !offset.textContent;
    root.setAttribute("title", new Intl.DateTimeFormat(props.locale, { timeZone: zone, dateStyle: "full", timeStyle: "long" }).format(now));
  }
  function schedule() {
    clearTimeout(timer);
    const step = props.seconds ? 1000 : 60000;
    timer = setTimeout(() => { paint(); schedule(); }, step - (Date.now() % step) + 5);
  }
  disposer.add(() => clearTimeout(timer));
  paint();
  schedule();
  return defineComponent(root, "clock", disposer, { update(patch) { assignOptions(props, patch); paint(); schedule(); }, text: () => time.textContent });
}

/* ------------------------------------------------------------------ SearchHighlight */

const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Text with the words of a search marked: every word of `query` is found (ignoring case and accents, so "cafe" marks "Café") and
 * wrapped in `<mark>`, the rest stays plain text. Never parses HTML: the text is split, not injected. `getMatches()` says how many were
 * marked, for a "3 matches" line.
 * @param {{ text: string, query?: string, caseSensitive?: boolean, minLength?: number, as?: "span"|"p"|"div", className?: string }} options
 */
export function SearchHighlight(options) {
  const props = withDefaults({ query: "", minLength: 1, as: "span" }, options);
  const root = h(props.as, { class: ["vui-search-highlight", props.className].filter(Boolean).join(" ") });
  let matches = 0;
  function render() {
    const text = String(props.text ?? "");
    const words = String(props.query ?? "").trim().split(/\s+/).filter((w) => w.length >= props.minLength);
    matches = 0;
    if (!words.length) { root.replaceChildren(text); return; }
    const norm = (s) => (props.caseSensitive ? fold(s) : fold(s).toLowerCase());
    const hay = norm(text);
    const needles = words.map(norm).sort((a, b) => b.length - a.length);
    const out = [];
    let i = 0;
    let plain = 0;
    while (i < hay.length) {
      const hit = needles.find((n) => n && hay.startsWith(n, i));
      if (hit) {
        if (plain < i) out.push(text.slice(plain, i));
        out.push(h("mark", { class: "vui-mark", "data-tone": "accent" }, text.slice(i, i + hit.length)));
        matches += 1;
        i += hit.length;
        plain = i;
      } else i += 1;
    }
    if (plain < text.length) out.push(text.slice(plain));
    root.replaceChildren(...out);
  }
  render();
  return defineComponent(root, "search-highlight", new Disposer(), { update(patch) { assignOptions(props, patch); render(); }, getMatches: () => matches });
}

/* ------------------------------------------------------------------ Beacon */

/**
 * A small dot that draws the eye to something new or waiting ("New", "3 unread"): it carries words for screen readers (`label`), pulses
 * gently, and stands still under reduced motion. Not interactive by itself; put it next to or inside the thing it marks.
 * @param {{ label: string, tone?: "accent"|"success"|"warning"|"danger", pulse?: boolean, className?: string }} options
 */
export function Beacon(options) {
  const props = withDefaults({ tone: "accent", pulse: true }, options);
  warnUnless(props.label, "Beacon needs a `label` (what it marks, for screen readers)");
  const root = h("span", { class: ["vui-beacon", props.className].filter(Boolean).join(" "), role: "img" });
  const render = () => {
    root.setAttribute("aria-label", props.label);
    root.dataset.tone = props.tone;
    root.dataset.pulse = String(Boolean(props.pulse) && !prefersReducedMotion());
  };
  render();
  return defineComponent(root, "beacon", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/* ------------------------------------------------------------------ ConsentBanner */

/**
 * Asks for consent to optional cookies or tracking, with real choices: "Accept all", "Reject all" (equally prominent) and "Choose",
 * which shows a switch per category (required ones are on and locked). The choice is stored with the date (`storageKey`) and the
 * banner stays away until `open()` (for a "Cookie settings" link). `onSave(consent)` receives `{ [id]: boolean }`. A named region,
 * never a blocking dialog.
 * @param {{ categories: { id: string, label: string, description?: string, required?: boolean }[], message?: any, policyHref?: string, storageKey?: string,
 *   onSave?: (consent: Record<string, boolean>) => void, className?: string }} options
 */
export function ConsentBanner(options) {
  const props = withDefaults({ storageKey: "vui-consent", categories: [] }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-consent", props.className].filter(Boolean).join(" "), role: "region" });
  let choosing = false;
  let parts = [];
  const stored = () => { try { return JSON.parse(readStored(props.storageKey) ?? "null"); } catch { return null; } };
  let draft = {};
  function save(consent) {
    const full = Object.fromEntries(props.categories.map((c) => [c.id, c.required ? true : Boolean(consent[c.id])]));
    writeStored(props.storageKey, JSON.stringify({ consent: full, at: new Date().toISOString() }));
    root.hidden = true;
    choosing = false;
    props.onSave?.(full);
    return full;
  }
  function render() {
    for (const p of parts) p.destroy?.();
    parts = [];
    root.setAttribute("aria-label", msg("Privacy choices"));
    const all = Button({ label: msg("Accept all"), size: "sm", onClick: () => save(Object.fromEntries(props.categories.map((c) => [c.id, true]))) });
    const none = Button({ label: msg("Reject all"), size: "sm", onClick: () => save({}) });
    const choose = Button({ label: choosing ? msg("Save choices") : msg("Choose"), size: "sm", variant: "outline", onClick: () => { if (choosing) save(draft); else { choosing = true; draft = Object.fromEntries(props.categories.map((c) => [c.id, Boolean(c.required || stored()?.consent?.[c.id])])); render(); root.querySelector("[role=switch]:not(:disabled)")?.focus(); } } });
    parts.push(all, none, choose);
    const switches = choosing ? props.categories.map((c) => {
      const sw = Switch({ label: c.label, description: c.required ? (c.description ? `${c.description} ${msg("Always on.")}` : msg("Always on.")) : c.description, defaultChecked: draft[c.id], disabled: c.required, onChange: (on) => { draft[c.id] = on; } });
      parts.push(sw);
      return sw;
    }) : [];
    const policy = props.policyHref && /^(https?:|\/|#|\.)/.test(props.policyHref) ? h("a", { href: props.policyHref, class: "vui-link" }, msg("Privacy policy")) : null;
    root.replaceChildren(h("p", { class: "vui-consent__text" }, ...nodes(props.message ?? msg("We'd like to use optional cookies to understand how the site is used. You choose.")), ...(policy ? [" ", policy] : [])),
      ...(switches.length ? [h("div", { class: "vui-consent__choices", role: "group", "aria-label": msg("Cookie categories") }, ...switches)] : []),
      h("div", { class: "vui-consent__actions" }, none, all, choose));
  }
  disposer.add(() => { for (const p of parts) p.destroy?.(); });
  render();
  root.hidden = Boolean(stored());
  return defineComponent(root, "consent-banner", disposer, {
    getConsent: () => stored()?.consent ?? null,
    open() { root.hidden = false; choosing = true; draft = Object.fromEntries(props.categories.map((c) => [c.id, Boolean(c.required || stored()?.consent?.[c.id])])); render(); root.querySelector("[role=switch]:not(:disabled)")?.focus(); },
    save,
    update(patch) { assignOptions(props, patch); render(); },
    reset() { writeStored(props.storageKey, null); choosing = false; render(); root.hidden = false; },
  });
}
