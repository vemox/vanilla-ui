import { handOnFocus } from "../../core/focus.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { animateChildren } from "../../animation/animate-children.js";
import { cx, h, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createReconciler } from "../../core/reconcile.js";
import { formatFileSize } from "../../core/utilities.js";
import { ProgressBar } from "../feedback/progress.js";

const BADGE_TONES = { pdf: "danger", doc: "info", docx: "info", png: "info", jpg: "info", jpeg: "info", gif: "info", webp: "info", zip: "warning", csv: "success", xls: "success", xlsx: "success" };
const canPreview = (file) => file.type.startsWith("image/") && file.size < 20 * 1024 * 1024 && typeof URL !== "undefined" && typeof URL.createObjectURL === "function";

/**
 * Human-readable status of an upload item: "Ready to upload", "Waiting…", "Uploading… 42%" (just "Uploading…" while the total is unknown),
 * "Uploaded", "Failed: <reason>", "Cancelled".
 */
export function describeStatus(item) {
  switch (item.status) {
    case "idle": return msg("Ready to upload");
    case "queued": return msg("Waiting…");
    case "uploading": return item.fraction == null ? msg("Uploading…") : msg("Uploading… {percent}%", { percent: Math.round(item.fraction * 100) });
    case "success": return msg("Uploaded");
    case "error": return msg("Failed: {error}", { error: item.error ?? msg("Upload failed.") });
    case "cancelled": return msg("Cancelled");
    default: return "";
  }
}

/**
 * List of selected/uploading files as cards. Cards are updated IN PLACE (focus and animations survive progress updates), image files get a
 * thumbnail (an object URL that is revoked when the card goes away), and every button names its file ("Remove report.pdf").
 *
 * @param {Object} [options]
 * @param {{ id: string, file: File, status: string, fraction?: number|null, error?: string|null }[]} [options.items]
 * @param {(item) => void} [options.onRemove] @param {(item) => void} [options.onCancel] @param {(item) => void} [options.onRetry]
 * @param {boolean} [options.previews=true] @param {string} [options.label="Selected files"] @param {string} [options.className]
 * @returns with setItems(items), update(patch), destroy()
 */
export function FileList(options = {}) {
  const props = withDefaults({ items: [], previews: true, label: msg("Selected files") }, options);
  const disposer = new Disposer();
  const root = h("ul", { "aria-label": props.label, class: cx("vui-files", props.className) });
  const animation = animateChildren(root);
  disposer.add(() => animation.destroy());
  const reconciler = createReconciler(root, { animation });
  /** @type {Map<string, any>} */
  const cards = new Map();

  function createCard(item) {
    const ext = item.file.name.includes(".") ? item.file.name.split(".").pop().toLowerCase() : "";
    const thumb = h("div", { class: "vui-file__thumb" });
    let objectUrl = null;
    if (props.previews && canPreview(item.file)) {
      objectUrl = URL.createObjectURL(item.file);
      thumb.append(h("img", { src: objectUrl, alt: "", "data-preview": "", class: "vui-file__img" }));
    } else {
      thumb.append(h("span", { "data-tone": BADGE_TONES[ext] ?? "muted" }, (ext || "FILE").slice(0, 4).toUpperCase()));
    }
    const name = h("p", { class: "vui-file__name", title: item.file.name }, item.file.name);
    const statusText = h("span", { "data-status-text": "", class: "vui-file__status" });
    const meta = h("p", { class: "vui-file__meta" }, formatFileSize(item.file.size), h("span", { "aria-hidden": "true" }, "·"), statusText);
    const bar = ProgressBar({ label: msg("Upload progress of {name}", { name: item.file.name }), size: "sm", className: "vui-file__bar" });
    const cancel = h("button", { type: "button", "data-action": "cancel", "aria-label": msg("Cancel upload of {name}", { name: item.file.name }), class: "vui-file__action" }, msg("Cancel"));
    const retry = h("button", { type: "button", "data-action": "retry", "aria-label": msg("Retry upload of {name}", { name: item.file.name }), class: "vui-file__action" }, msg("Retry"));
    const remove = h("button", { type: "button", "data-action": "remove", "aria-label": msg("Remove {name}", { name: item.file.name }), class: "vui-dismiss" }, AppIcon({ name: "close" }));
    const el = h("li", { "data-file-id": item.id, class: "vui-file" },
      thumb, h("div", { class: "vui-file__info" }, name, meta, bar), h("div", { class: "vui-file__actions" }, cancel, retry, remove));
    return { el, statusText, bar, cancel, retry, remove, objectUrl, item };
  }

  function fill(card, item) {
    card.item = item;
    card.el.dataset.status = item.status;
    card.statusText.textContent = describeStatus(item);
    card.statusText.dataset.tone = item.status === "error" ? "danger" : item.status === "success" ? "success" : "muted";
    const running = item.status === "uploading" || item.status === "queued";
    card.bar.hidden = !(item.status === "uploading");
    if (item.status === "uploading") card.bar.setValue(item.fraction == null ? null : item.fraction * 100); // ProgressBar is 0-100; the queue reports a 0-1 fraction
    card.retry.hidden = !(item.status === "error" || item.status === "cancelled");
    card.remove.hidden = item.status === "uploading";
    if (!running) handOnFocus(card.cancel, card.retry.hidden ? card.remove : card.retry);
    card.cancel.hidden = !running;
  }

  function setItems(items) {
    props.items = items;
    const alive = new Set(items.map((i) => i.id));
    for (const [id, card] of cards) {
      if (alive.has(id)) continue;
      if (card.objectUrl) URL.revokeObjectURL(card.objectUrl);
      card.bar.destroy();
      cards.delete(id);
    }
    const ordered = items.map((item) => {
      let card = cards.get(item.id);
      if (!card) { card = createCard(item); cards.set(item.id, card); }
      fill(card, item);
      return card.el;
    });
    reconciler.reconcile(ordered);
  }

  listen(disposer, root, "click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const card = cards.get(button.closest("li")?.dataset.fileId);
    if (!card) return;
    const handler = { cancel: props.onCancel, retry: props.onRetry, remove: props.onRemove }[button.dataset.action];
    handler?.(card.item);
  });
  disposer.add(() => {
    for (const card of cards.values()) { if (card.objectUrl) URL.revokeObjectURL(card.objectUrl); card.bar.destroy(); }
    cards.clear();
    reconciler.destroy();
  });

  setItems(props.items);
  return defineComponent(root, "file-list", disposer, {
    setItems,
    update(patch = {}) {
      assignOptions(props, patch);
      root.setAttribute("aria-label", props.label);
      setItems(props.items);
    },
  });
}
