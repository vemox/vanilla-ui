import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { animateChildren } from "../../animation/animate-children.js";

// Offsets are applied as INLINE styles (see Toaster): they must beat the popover UA defaults (inset: 0; margin: auto), and utility-class
// ordering between the `inset` shorthand and `top/right/bottom/left` is not something to rely on.
const POSITIONS = {
  "top-right": { css: { top: "1rem", right: "1rem" }, stack: "down" },
  "top-left": { css: { top: "1rem", left: "1rem" }, stack: "down" },
  "top-center": { css: { top: "1rem", left: "50%", transform: "translateX(-50%)" }, stack: "down" },
  "bottom-right": { css: { bottom: "1rem", right: "1rem" }, stack: "up" },
  "bottom-left": { css: { bottom: "1rem", left: "1rem" }, stack: "up" },
  "bottom-center": { css: { bottom: "1rem", left: "50%", transform: "translateX(-50%)" }, stack: "up" },
};
const VARIANTS = ["info", "success", "warning", "error"];

/**
 * Toast container. Each toast is its own live region (role="alert" for errors and warnings, role="status" otherwise), so assistive
 * technology announces it; toasts pause their timer while hovered or while focus is inside them, then continue with the REMAINING time.
 * At most `max` toasts are visible; the rest wait in a queue. The stack animates with animateChildren (reduced motion respected).
 *
 * @param {Object} [options]
 * @param {"top-right"|"top-left"|"top-center"|"bottom-right"|"bottom-left"|"bottom-center"} [options.position="bottom-right"]
 * @param {number} [options.max=4] visible toasts @param {number} [options.duration=5000] default auto-dismiss in ms (0 = stay until dismissed)
 * @param {string} [options.label="Notifications"] accessible name of the region @param {HTMLElement} [options.container=document.body] where the toaster mounts
 * @returns with show(toast), update(id, patch), dismiss(id), clear(), getToasts(), destroy().
 *   show({ title, description, variant, duration, action: { label, onClick }, dismissible, id }) returns the toast id.
 */
export function Toaster(options = {}) {
  const props = withDefaults({ position: "bottom-right", max: 4, duration: 5000, label: msg("Notifications") }, options);
  assertProp(props.position in POSITIONS, `unknown toast position "${props.position}"`);
  const disposer = new Disposer();
  // `popover="manual"` puts the region in the browser's TOP LAYER, the only way to paint above an open modal <dialog> (z-index cannot). The
  // popover UA defaults (inset 0, margin auto, border, padding, background) are neutralised so it behaves like a plain fixed corner stack.
  const usesPopover = typeof HTMLElement.prototype.showPopover === "function";
  const list = h("div", { role: "region", "aria-label": props.label, tabindex: "-1",
    class: "vui-toaster", "data-stack": POSITIONS[props.position].stack, "data-position": props.position });
  Object.assign(list.style, { inset: "auto", margin: "0", zIndex: "var(--vui-z-toast)", ...POSITIONS[props.position].css });
  if (usesPopover) list.setAttribute("popover", "manual");
  const popoverIsOpen = () => { try { return list.matches(":popover-open"); } catch { return false; } };
  /**
   * Put the region where it can be seen AND used. An open modal <dialog> renders in the top layer and makes everything outside it inert (even
   * top-layer popovers), so while one is open the region moves INTO it (like every floating layer here) and moves back when it closes.
   */
  function raise(opened) {
    const dialog = opened ?? document.querySelector("dialog[open]");
    const home = dialog ?? mountTarget;
    if (list.parentNode !== home) {
      home.append(list);
      if (dialog) dialog.addEventListener("close", () => raise(), { once: true });
    }
    if (!usesPopover || !list.isConnected) return;
    try {
      if (popoverIsOpen()) list.hidePopover();
      list.showPopover();
    } catch {
      /* not allowed right now: the fixed fallback still works outside modals */
    }
  }
  const animation = animateChildren(list);
  /** @type {Map<string, { data: object, el: HTMLElement, timer: any, remaining: number, startedAt: number, paused: boolean, hover: boolean, focus: boolean }>} */
  const active = new Map();
  const queue = [];
  const mountTarget = props.container ?? document.body;

  function build(data) {
    const role = data.variant === "error" || data.variant === "warning" ? "alert" : "status";
    const icon = AppIcon({ name: VARIANTS.includes(data.variant) ? data.variant : "info", className: "vui-toast__icon", strokeWidth: 2 });
    const body = h("div", { class: "vui-toast__body" },
      data.title ? h("p", { class: "vui-toast__title" }, data.title) : null,
      data.description ? h("p", { class: "vui-toast__desc" }, data.description) : null,
      data.action ? h("button", { type: "button", "data-part": "action", class: "vui-toast__action" }, data.action.label) : null);
    const close = data.dismissible === false ? null : h("button", { type: "button", "data-part": "dismiss", "aria-label": msg("Dismiss notification"), class: "vui-dismiss" }, AppIcon({ name: "close" }));
    return h("div", { role, "aria-atomic": "true", "data-toast": data.id, "data-variant": VARIANTS.includes(data.variant) ? data.variant : "info",
      class: "vui-toast" }, icon, body, close);
  }

  function startTimer(entry) {
    clearTimeout(entry.timer);
    if (!(entry.remaining > 0) || entry.paused) return;
    entry.startedAt = Date.now();
    entry.timer = setTimeout(() => dismiss(entry.data.id), entry.remaining);
  }
  function pause(entry) {
    if (entry.paused) return;
    entry.paused = true;
    clearTimeout(entry.timer);
    if (entry.remaining > 0) entry.remaining = Math.max(0, entry.remaining - (Date.now() - entry.startedAt));
  }
  function resume(entry) {
    if (!entry.paused || entry.hover || entry.focus) return;
    entry.paused = false;
    startTimer(entry);
  }

  /** Hover/focus pausing, the dismiss button and the action button, for the toast element currently held by `entry`. */
  function wire(entry) {
    const { el } = entry;
    el.addEventListener("pointerenter", () => { entry.hover = true; pause(entry); });
    el.addEventListener("pointerleave", () => { entry.hover = false; resume(entry); });
    el.addEventListener("focusin", () => { entry.focus = true; pause(entry); });
    el.addEventListener("focusout", (event) => { if (!el.contains(event.relatedTarget)) { entry.focus = false; resume(entry); } });
    el.querySelector("[data-part=dismiss]")?.addEventListener("click", () => dismiss(entry.data.id));
    el.querySelector("[data-part=action]")?.addEventListener("click", (event) => {
      entry.data.action.onClick?.(event);
      dismiss(entry.data.id);
    });
  }
  function reveal(data) {
    const entry = { data, el: build(data), timer: null, remaining: data.duration, startedAt: 0, paused: false, hover: false, focus: false };
    active.set(data.id, entry);
    wire(entry);
    list.append(entry.el);
    if (!list.isConnected || list.parentNode !== (document.querySelector("dialog[open]") ?? mountTarget) || (usesPopover && !popoverIsOpen()) || document.querySelector("dialog[open]")) raise(); // follow modals in and out; climb above ones opened after the region
    startTimer(entry);
  }
  function fillFromQueue() {
    while (queue.length && active.size < props.max) reveal(queue.shift());
  }
  function dismiss(id) {
    const entry = active.get(id);
    if (!entry) {
      const i = queue.findIndex((q) => q.id === id);
      if (i >= 0) queue.splice(i, 1);
      return;
    }
    clearTimeout(entry.timer);
    active.delete(id);
    const hadFocus = entry.el.contains(document.activeElement);
    entry.el.remove();
    if (hadFocus) list.focus({ preventScroll: true }); // keep focus from falling to <body>
    entry.data.onDismiss?.();
    fillFromQueue();
  }

  const root = list;
  disposer.add(() => { for (const entry of active.values()) clearTimeout(entry.timer); active.clear(); queue.length = 0; animation.destroy(); });
  mountTarget.append(root);
  raise();
  // A dialog opened AFTER a toast appeared would cover it and make it inert: move into it.
  const follow = (event) => { if (active.size) raise(event.target); };
  document.addEventListener("vui:dialog-open", follow);
  disposer.add(() => document.removeEventListener("vui:dialog-open", follow));
  return defineComponent(root, "toaster", disposer, {
    /** @returns {string} the toast id */
    show(toastOptions = {}) {
      const data = { variant: "info", duration: props.duration, dismissible: true, ...toastOptions, id: toastOptions.id ?? uid("toast") };
      assertProp(data.title || data.description, "a toast needs a `title` or a `description`");
      if (active.has(data.id)) dismiss(data.id);
      active.size < props.max ? reveal(data) : queue.push(data);
      return data.id;
    },
    dismiss,
    clear() {
      for (const id of [...active.keys()]) dismiss(id);
      queue.length = 0;
    },
    /** Replace title/description/variant/action of a visible toast (e.g. "Saving…" -> "Saved"); restarts its timer. */
    update(id, patch = {}) {
      const entry = active.get(id);
      if (!entry) return false;
      const data = { ...entry.data, ...patch, id };
      clearTimeout(entry.timer);
      const el = build(data);
      entry.el.replaceWith(el);
      Object.assign(entry, { data, el, remaining: data.duration, paused: false, hover: false, focus: false });
      wire(entry);
      startTimer(entry);
      return true;
    },
    getToasts: () => [...active.values()].map((e) => ({ ...e.data })),
    get queued() { return queue.length; },
  });
}

let shared = null;
/**
 * Show a toast through a shared Toaster (created on first use, bottom-right). Returns the toast id.
 * `toast.success(title, options?)`, `toast.error`, `toast.warning`, `toast.info` set the variant; `toast.dismiss(id)`, `toast.clear()`.
 * @param {{ title?: string, description?: string, variant?: "info"|"success"|"warning"|"error", duration?: number, action?: { label: string, onClick?: Function }, dismissible?: boolean }} options
 */
export function toast(options) {
  if (!shared || !shared.isConnected) shared = Toaster();
  return shared.show(options);
}
const variantToast = (/** @type {"info"|"success"|"warning"|"error"} */ variant) =>
  (/** @type {string} */ title, /** @type {{ description?: string, duration?: number, action?: { label: string, onClick?: Function }, dismissible?: boolean }} */ options = {}) => toast({ ...options, title, variant });
toast.info = variantToast("info");
toast.success = variantToast("success");
toast.warning = variantToast("warning");
toast.error = variantToast("error");
toast.dismiss = (id) => shared?.dismiss(id);
toast.clear = () => shared?.clear();
/** The shared toaster element (null until the first toast). Mainly for tests. */
toast.toaster = () => shared;
