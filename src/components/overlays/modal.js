import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { append, cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { rememberFocus } from "../../core/focus.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { lockScroll, pushLayer } from "../../core/overlay.js";
import { Button, IconButton } from "../actions/button.js";

const SIZES = ["sm", "md", "lg", "xl", "full"];
const SIDES = ["right", "left", "bottom"];

/**
 * Shared implementation for Modal, Drawer and AlertDialog, built on the native `<dialog>` + `showModal()`:
 * the browser provides the focus trap, makes the rest of the page inert and renders in the top layer.
 * This adds: scroll locking, focus restoration, an Escape stack shared with other overlays (so a popup open inside a
 * dialog closes first), backdrop-click rules, and a `reason` for every close.
 */
function createDialogComponent(options, kind) {
  const props = withDefaults({ size: "md", closeOnBackdrop: true, closeOnEscape: true, showClose: true, side: "right" }, options);
  const isAlert = kind === "alert-dialog";
  warnUnless(props.title || props.ariaLabel, "Dialog without `title` or `ariaLabel` has no accessible name");

  const disposer = new Disposer();
  const id = props.id ?? uid("dialog");
  let pendingReason = "api";
  let release = null; // { layer, unlock, focus }
  let ownsMount = false;

  const titleEl = h("h2", { id: `${id}-title`, class: "vui-dialog__title" });
  const closeBtn = IconButton({ icon: AppIcon({ name: "close" }), label: msg("Close"), variant: "ghost", size: "sm", onClick: () => requestClose("close-button") });
  const header = h("div", { class: "vui-dialog__header" }, titleEl, closeBtn);
  const descEl = h("p", { id: `${id}-desc`, class: "vui-dialog__desc" });
  const body = h("div", { class: "vui-dialog__body", "data-part": "body" });
  const footer = h("div", { class: "vui-dialog__footer", "data-part": "footer" });
  const panel = h("div", { class: "vui-dialog__panel" }, header, descEl, body, footer);
  const dialog = h("dialog", { id, class: "" }, panel);
  if (isAlert) dialog.setAttribute("role", "alertdialog");
  const root = h("div", { class: "vui-contents" }, dialog);

  function sync() {
    dialog.className = cx("vui-dialog", kind === "drawer" && "vui-drawer", props.className);
    if (kind === "drawer") dialog.dataset.side = SIDES.includes(props.side) ? props.side : "right";
    else dialog.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    titleEl.textContent = props.title ?? "";
    titleEl.hidden = !props.title;
    descEl.textContent = props.description ?? "";
    descEl.hidden = !props.description;
    closeBtn.hidden = !props.showClose || isAlert;
    header.hidden = !props.title && closeBtn.hidden;
    footer.hidden = footer.childElementCount === 0;
    if (props.title) dialog.setAttribute("aria-labelledby", titleEl.id); else dialog.removeAttribute("aria-labelledby");
    if (props.ariaLabel) dialog.setAttribute("aria-label", props.ariaLabel); else dialog.removeAttribute("aria-label");
    if (props.description) dialog.setAttribute("aria-describedby", descEl.id); else dialog.removeAttribute("aria-describedby");
  }
  function setSlot(slot, content) {
    slot.replaceChildren();
    append(slot, typeof content === "function" ? content() : content);
    sync();
  }

  function focusInitial() {
    const target = typeof props.initialFocus === "function" ? props.initialFocus(dialog) : typeof props.initialFocus === "string" ? dialog.querySelector(props.initialFocus) : props.initialFocus;
    (target ?? dialog.querySelector("[data-autofocus]"))?.focus();
  }

  function letGo() {
    const held = release;
    release = null;
    if (dialog.open) dialog.close();
    held?.layer?.();
    held?.unlock?.();
    held?.focus.restore();
  }
  function finishClose() {
    const reason = pendingReason;
    pendingReason = "api";
    letGo();
    props.onClose?.(reason);
  }

  function open() {
    if (dialog.open) return;
    if (release) finishClose();
    if (!root.isConnected) {
      document.body.append(root);
      ownsMount = true;
    }
    release = { focus: rememberFocus(), unlock: lockScroll(), layer: null };
    release.layer = pushLayer({
      onEscape(event) {
        event.preventDefault(); // keeps the browser from also running its own cancel handling
        if (props.closeOnEscape) requestClose("escape");
      },
    });
    pendingReason = "api";
    dialog.showModal();
    dialog.dispatchEvent(new CustomEvent("vui:dialog-open", { bubbles: true })); // lets the toaster climb above it
    focusInitial();
    props.onOpen?.();
  }
  function requestClose(reason = "api") {
    if (!dialog.open) return;
    pendingReason = reason;
    dialog.close();
  }
  // Fires for every close path (dialog.close(), native form method=dialog, etc.).
  listen(disposer, dialog, "close", () => {
    if (release && !dialog.open) finishClose();
  });
  // The browser's own Escape handling: we always take over so closeOnEscape and the layer stack decide.
  listen(disposer, dialog, "cancel", (event) => {
    event.preventDefault();
    if (props.closeOnEscape) requestClose("escape");
  });
  // Backdrop: the <dialog> itself is the target only when the press began AND ended outside the panel (a drag that starts inside
  // a text field and ends on the backdrop must not close the dialog).
  let pressedBackdrop = false;
  listen(disposer, dialog, "pointerdown", (event) => { pressedBackdrop = event.target === dialog; });
  listen(disposer, dialog, "click", (event) => {
    if (event.target === dialog && pressedBackdrop && props.closeOnBackdrop && !isAlert) requestClose("backdrop");
    pressedBackdrop = false;
  });

  setSlot(body, props.children);
  setSlot(footer, props.footer);
  sync();
  disposer.add(() => {
    if (dialog.open) letGo();
    else if (release) finishClose();
    closeBtn.destroy();
    if (ownsMount) root.remove();
  });

  return defineComponent(root, kind, disposer, {
    /** The native <dialog> element. */
    dialog,
    /** Content areas, for imperative updates. */
    body,
    footer,
    open,
    /** @param {string} [reason] passed to onClose (default "api") */
    close: (reason = "api") => requestClose(reason),
    isOpen: () => dialog.open,
    setContent: (content) => setSlot(body, content),
    setFooter: (content) => setSlot(footer, content),
    update(patch = {}) {
      assignOptions(props, patch);
      if ("children" in patch) setSlot(body, patch.children);
      if ("footer" in patch) setSlot(footer, patch.footer);
      sync();
    },
  });
}

/**
 * Modal dialog.
 * @param {Object} [options]
 * @param {string} [options.title] heading and accessible name (or give `ariaLabel`) @param {string} [options.description] linked with aria-describedby
 * @param {any} [options.children] body content (Node, string, array or function) @param {any} [options.footer] footer content, usually buttons
 * @param {"sm"|"md"|"lg"|"xl"|"full"} [options.size="md"] @param {boolean} [options.closeOnBackdrop=true] @param {boolean} [options.closeOnEscape=true] @param {boolean} [options.showClose=true]
 * @param {string|HTMLElement|((dialog: HTMLDialogElement) => HTMLElement|null)} [options.initialFocus] what to focus on open (default: an element marked data-autofocus, else the browser default)
 * @param {() => void} [options.onOpen] @param {(reason: string) => void} [options.onClose] reason: "escape" | "backdrop" | "close-button" | "api" | whatever you pass to close(reason)
 * @returns wrapper (display: contents) with dialog, body, footer, open(), close(reason?), isOpen(), setContent(), setFooter(), update(patch), destroy().
 *   If the wrapper is not in the document when open() is called it is appended to <body> (and removed again on destroy()).
 */
export const Modal = (options = {}) => createDialogComponent(options, "modal");

/** Side panel. Same API as Modal plus `side: "right" | "left" | "bottom"` (default "right"). */
export const Drawer = (options = {}) => createDialogComponent(options, "drawer");

/**
 * Dialog that demands a decision: role="alertdialog", the backdrop never closes it, no close button; focus the safest action with `data-autofocus`.
 * Prefer `confirm()` for the common yes/no case.
 */
export const AlertDialog = (options = {}) => createDialogComponent(options, "alert-dialog");

/**
 * Ask a yes/no question. Resolves `true` when confirmed and `false` for cancel, Escape or any other dismissal. The dialog removes itself.
 * Focus starts on the cancel button (the least destructive choice).
 * @param {{ title: string, description?: string, confirmLabel?: string, cancelLabel?: string, destructive?: boolean }} options
 * @returns {Promise<boolean>}
 */
export function confirm({ title, description, confirmLabel = msg("Confirm"), cancelLabel = msg("Cancel"), destructive = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const dialog = AlertDialog({
      title,
      description,
      onClose() {
        resolve(result);
        queueMicrotask(() => dialog.destroy());
      },
    });
    const cancel = Button({ label: cancelLabel, variant: "outline", onClick: () => dialog.close("cancel") });
    cancel.setAttribute("data-autofocus", "");
    const ok = Button({ label: confirmLabel, variant: destructive ? "destructive" : "primary", onClick: () => { result = true; dialog.close("confirm"); } });
    dialog.setFooter([cancel, ok]);
    dialog.open();
  });
}
