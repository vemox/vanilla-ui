import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { safeImageSrc } from "../editor/url.js";
import { Input } from "../inputs/text-field.js";
import { Modal } from "../overlays/modal.js";
import { Popover } from "../overlays/popover.js";
import { Form } from "./forms.js";
import { nodes, prefersReducedMotion, readStored, writeStored } from "./shared.js";

/* ------------------------------------------------------------------ AnchorLinks */

/**
 * Jump links to the sections of a long page, in a row (or a column), that follow the reading: the section in view is marked with
 * aria-current="location" (IntersectionObserver). A click scrolls to the section (smoothly, unless reduced motion is asked for), moves
 * focus to it so keyboard and screen-reader users continue from there, and does not add history entries. `offset` leaves room for a
 * sticky header.
 * @param {{ label?: string, links: { href: string, label: string }[], orientation?: "horizontal"|"vertical", offset?: number, root?: HTMLElement,
 *   onNavigate?: (href: string) => void, className?: string }} options
 */
export function AnchorLinks(options) {
  const props = withDefaults({ label: msg("On this page"), links: [], orientation: "horizontal", offset: 0 }, options);
  const disposer = new Disposer();
  const list = h("ul", { class: "vui-anchors__list" });
  const root = h("nav", { class: ["vui-anchors", props.className].filter(Boolean).join(" ") }, list);
  let io = null;
  let current = null;
  const lookup = (href) => (href?.startsWith("#") ? (props.root ?? document).querySelector(`#${CSS.escape(decodeURIComponent(href.slice(1)))}`) : null);
  function mark(href) {
    current = href;
    for (const a of list.querySelectorAll("a")) { if (a.getAttribute("href") === href) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }
  }
  function go(href, event) {
    const target = lookup(href);
    if (!target) return;
    event?.preventDefault();
    const top = target.getBoundingClientRect().top + (globalThis.scrollY ?? 0) - props.offset;
    const scroller = target.closest("[data-anchor-scroller]");
    const behavior = prefersReducedMotion() ? "auto" : "smooth";
    if (scroller) scroller.scrollTo({ top: target.offsetTop - props.offset, behavior }); else globalThis.scrollTo?.({ top, behavior });
    if (!target.hasAttribute("tabindex") && !target.matches("a, button, input, select, textarea, summary")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    mark(href);
    props.onNavigate?.(href);
  }
  function watch() {
    io?.disconnect();
    if (typeof IntersectionObserver !== "function") return;
    const seen = new Map();
    io = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting ? entry.boundingClientRect.top : Infinity);
      const visible = [...seen].filter(([, top]) => top !== Infinity).sort((a, b) => a[1] - b[1])[0];
      if (visible) mark(`#${visible[0].id}`);
    }, { rootMargin: `-${props.offset}px 0px -55% 0px` });
    for (const link of props.links) { const el = lookup(link.href); if (el) io.observe(el); }
  }
  function render() {
    root.setAttribute("aria-label", props.label);
    root.dataset.orientation = props.orientation;
    list.replaceChildren(...props.links.filter((l) => /^#[^\s]+$/.test(l.href)).map((link) => {
      const a = h("a", { href: link.href, class: "vui-anchors__link" }, link.label);
      a.addEventListener("click", (event) => go(link.href, event));
      return h("li", {}, a);
    }));
    if (current) mark(current);
    requestAnimationFrame(watch);
  }
  disposer.add(() => io?.disconnect());
  render();
  return defineComponent(root, "anchor-links", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    go: (href) => go(href),
    getCurrent: () => current,
  });
}

/* ------------------------------------------------------------------ Coachmark */

/**
 * Points out one new or hidden feature in place: a small pulsing beacon next to `target` (still, under reduced motion) that opens a hint
 * (title, text, "Got it"). After "Got it" it does not come back for that `id` (remembered with `storageKey`). The beacon is a real
 * button named after the hint, so it can be reached and opened from the keyboard; Escape closes the hint.
 * @param {{ id: string, target: HTMLElement, title: string, body?: any, placement?: string, storageKey?: string, dismissLabel?: string, open?: boolean,
 *   onDismiss?: () => void, className?: string }} options
 */
export function Coachmark(options) {
  const props = withDefaults({ placement: "bottom-start", storageKey: "vui-coachmarks" }, options);
  warnUnless(props.id && props.title, "Coachmark needs an `id` and a `title`");
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-coachmark", props.className].filter(Boolean).join(" ") });
  let pop = null;
  let got = null;
  const seen = () => { try { return JSON.parse(readStored(props.storageKey) ?? "[]"); } catch { return []; } };
  function dismiss() {
    writeStored(props.storageKey, JSON.stringify([...new Set([...seen(), props.id])]));
    pop?.close?.();
    root.hidden = true;
    props.target?.focus?.();
    props.onDismiss?.();
  }
  function render() {
    pop?.destroy?.();
    got?.destroy?.();
    const beacon = h("button", { type: "button", class: "vui-coachmark__beacon", "aria-label": msg("Tip: {title}", { title: props.title }) }, h("span", { class: "vui-coachmark__dot", "aria-hidden": "true" }));
    got = Button({ label: props.dismissLabel ?? msg("Got it"), size: "sm", onClick: () => dismiss() });
    const titleId = uid("coach");
    const content = h("div", { class: "vui-coachmark__panel", role: "group", "aria-labelledby": titleId },
      h("p", { id: titleId, class: "vui-coachmark__title" }, props.title), ...(props.body != null ? [h("div", { class: "vui-coachmark__body" }, ...nodes(props.body))] : []),
      h("div", { class: "vui-coachmark__actions" }, got));
    pop = Popover({ trigger: beacon, content, label: props.title, placement: props.placement, defaultOpen: Boolean(props.open) });
    root.replaceChildren(pop);
    root.hidden = seen().includes(props.id);
    root.dataset.motion = String(!prefersReducedMotion());
  }
  disposer.add(() => { pop?.destroy?.(); got?.destroy?.(); });
  render();
  return defineComponent(root, "coachmark", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    open: () => pop?.open?.(),
    close: () => pop?.close?.(),
    dismiss,
    isDismissed: () => seen().includes(props.id),
    reset() { writeStored(props.storageKey, JSON.stringify(seen().filter((x) => x !== props.id))); render(); },
  });
}

/* ------------------------------------------------------------------ Hotspot */

/**
 * A picture with numbered points on it (parts of a product, places on a floor plan): each point is a button at `x`/`y` (percent of the
 * picture) named by its label; it opens a small panel with the content, Escape closes it. Arrow keys move between points in their
 * order. A list of the same points follows the picture for people who cannot see it.
 * @param {{ src: string, alt: string, spots: { x: number, y: number, label: string, content?: any }[], ratio?: string, list?: boolean, className?: string }} options
 */
export function Hotspot(options) {
  const props = withDefaults({ spots: [], list: true }, options);
  warnUnless(typeof props.alt === "string", "Hotspot needs `alt` for the picture");
  const disposer = new Disposer();
  const stage = h("div", { class: "vui-hotspot__stage" });
  const listEl = h("ol", { class: "vui-hotspot__list" });
  const root = h("figure", { class: ["vui-hotspot", props.className].filter(Boolean).join(" ") }, stage, listEl);
  let pops = [];
  function render() {
    for (const p of pops) p.destroy?.();
    pops = [];
    const src = safeImageSrc(props.src);
    stage.style.setProperty("--vui-hotspot-ratio", props.ratio ?? "auto");
    const img = src ? h("img", { class: "vui-hotspot__img", src, alt: props.alt, decoding: "async" }) : h("div", { class: "vui-hotspot__img vui-hotspot__missing", role: "img", "aria-label": props.alt });
    const buttons = props.spots.map((spot, i) => {
      const x = Math.min(100, Math.max(0, Number(spot.x) || 0));
      const y = Math.min(100, Math.max(0, Number(spot.y) || 0));
      const button = h("button", { type: "button", class: "vui-hotspot__point", "aria-label": `${i + 1}. ${spot.label}`, style: { insetInlineStart: `${x}%`, insetBlockStart: `${y}%` } }, h("span", { "aria-hidden": "true" }, String(i + 1)));
      const pop = Popover({ trigger: button, label: spot.label, content: h("div", { class: "vui-hotspot__panel" }, h("p", { class: "vui-hotspot__title" }, spot.label), ...nodes(spot.content)), placement: "top" });
      pop.classList.add("vui-hotspot__anchor");
      pop.style.insetInlineStart = `${x}%`;
      pop.style.insetBlockStart = `${y}%`;
      button.style.insetInlineStart = "";
      button.style.insetBlockStart = "";
      pops.push(pop);
      return pop;
    });
    stage.replaceChildren(img, ...buttons);
    listEl.hidden = !props.list;
    listEl.replaceChildren(...props.spots.map((spot) => h("li", {}, h("strong", {}, spot.label), ...(spot.content != null && typeof spot.content === "string" ? [`: ${spot.content}`] : []))));
  }
  listen(disposer, stage, "keydown", (event) => {
    const points = [...stage.querySelectorAll(".vui-hotspot__point")];
    const at = points.indexOf(/** @type {any} */ (document.activeElement));
    if (at < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    points[(at + step + points.length) % points.length].focus();
  });
  disposer.add(() => { for (const p of pops) p.destroy?.(); });
  render();
  return defineComponent(root, "hotspot", disposer, {
    update(patch) { assignOptions(props, patch); render(); },
    /** Open the panel of the point at this index. */
    openSpot: (index) => pops[index]?.open?.(),
  });
}

/* ------------------------------------------------------------------ PromptDialog */

/**
 * Ask for one piece of text in a dialog ("Name the new folder"): `ask()` opens it and resolves with the text, or `null` when cancelled
 * (Cancel, Escape, the close button). The field is required unless `required: false`; `validate(text)` may return a message to keep the
 * dialog open; Enter confirms. Focus starts in the field (its text selected) and goes back to where it was.
 * @param {{ title: string, label: string, description?: string, defaultValue?: string, placeholder?: string, confirmLabel?: string, cancelLabel?: string,
 *   required?: boolean, validate?: (text: string) => string|null, className?: string }} options
 */
export function PromptDialog(options) {
  const props = withDefaults({ confirmLabel: msg("OK"), cancelLabel: msg("Cancel"), required: true }, options);
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-contents", props.className].filter(Boolean).join(" ") });
  let dialog = null;
  let field = null;
  let settle = null;
  let pending = null;
  function build() {
    dialog?.destroy?.();
    field = Input({ label: props.label, description: props.description, placeholder: props.placeholder, defaultValue: props.defaultValue, required: props.required, autocomplete: "off",
      rules: props.validate ? [(v) => props.validate(String(v ?? ""))] : [] });
    const form = h("form", { class: "vui-prompt__form", novalidate: true }, field);
    form.addEventListener("submit", (event) => { event.preventDefault(); confirm(); });
    dialog = Modal({ title: props.title, size: "sm", children: form, footer: [Button({ label: props.cancelLabel, variant: "ghost", onClick: () => dialog.close("cancel") }), Button({ label: props.confirmLabel, onClick: () => confirm() })],
      onClose: () => { const done = settle; settle = null; pending = null; done?.(null); } });
    root.replaceChildren(dialog);
  }
  function confirm() {
    if (!field.validate()) { field.focus(); return; }
    const value = String(field.getValue() ?? "").trim();
    const done = settle;
    settle = null;
    pending = null;
    dialog.close("confirm");
    done?.(value);
  }
  function ask(overrides = {}) {
    if (pending) return pending;
    if (Object.keys(overrides).length) Object.assign(props, overrides);
    build();
    pending = new Promise((resolve) => { settle = resolve; });
    if (!root.isConnected) document.body.append(root);
    dialog.open();
    requestAnimationFrame(() => { field.focus(); field.control?.select?.(); });
    return pending;
  }
  disposer.add(() => { settle?.(null); dialog?.destroy?.(); });
  build();
  return defineComponent(root, "prompt-dialog", disposer, {
    ask,
    update(patch) { assignOptions(props, patch); if (!pending) build(); },
    isOpen: () => Boolean(pending),
  });
}

/* ------------------------------------------------------------------ FormDialog */

/**
 * A short form in a dialog (rename, invite, new project): `ask()` opens it and resolves with `{ name: value }` of its fields once they
 * are valid and `onSubmit` (if given; may return a promise, the form is busy meanwhile) has finished, or with `null` when cancelled. A
 * rejected `onSubmit` shows its message and keeps the dialog open. `fields` is a function that builds fresh fields for every opening.
 * @param {{ title: string, description?: string, fields: () => any, submitLabel?: string, cancelLabel?: string, size?: "sm"|"md"|"lg",
 *   onSubmit?: (values: Record<string, any>) => any, className?: string }} options
 */
export function FormDialog(options) {
  const props = withDefaults({ submitLabel: msg("Save"), cancelLabel: msg("Cancel"), size: "md" }, options);
  warnUnless(typeof props.fields === "function", "FormDialog needs `fields`: a function that returns the fields");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-contents", props.className].filter(Boolean).join(" ") });
  let dialog = null;
  let form = null;
  let settle = null;
  let pending = null;
  function build() {
    dialog?.destroy?.();
    let result = null;
    form = Form({ actions: false, children: props.fields?.() ?? [], onSubmit: async (values) => { await props.onSubmit?.(values); result = values; } });
    const submit = async () => { if (await form.submit()) { const done = settle; settle = null; pending = null; dialog.close("submit"); done?.(result); } };
    form.addEventListener("submit", (event) => { event.preventDefault(); event.stopImmediatePropagation(); submit(); }, { capture: true });
    dialog = Modal({ title: props.title, description: props.description, size: props.size, children: form,
      footer: [Button({ label: props.cancelLabel, variant: "ghost", onClick: () => dialog.close("cancel") }), Button({ label: props.submitLabel, onClick: () => submit() })],
      onClose: () => { const done = settle; settle = null; pending = null; done?.(null); } });
    root.replaceChildren(dialog);
  }
  function ask() {
    if (pending) return pending;
    build();
    pending = new Promise((resolve) => { settle = resolve; });
    if (!root.isConnected) document.body.append(root);
    dialog.open();
    return pending;
  }
  disposer.add(() => { settle?.(null); dialog?.destroy?.(); });
  build();
  return defineComponent(root, "form-dialog", disposer, {
    ask,
    update(patch) { assignOptions(props, patch); if (!pending) build(); },
    isOpen: () => Boolean(pending),
    getForm: () => form,
  });
}
