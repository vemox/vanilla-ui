/** Attachments in the editor: a placeholder block per file while the app's adapter uploads it. Built on the shared upload queue. */
import { msg } from "../../core/i18n.js";
import { h } from "../../core/element.js";
import { AppIcon } from "../../core/icons.js";
import { createUploadQueue } from "../files/upload-model.js";
import { block } from "./model.js";
import { safeImageSrc, safeUrl } from "./url.js";
import { formatSize } from "./view.js";

/**
 * @param {{ adapter: any, accept?: string|string[], maxSize?: number, maxFiles?: number, concurrency?: number }} options
 * @param {{ onDone(uploadId: string, result: any): void, onRemove(uploadId: string): void, announce(text: string): void }} hooks
 */
export function createUploads(options, hooks) {
  const queue = createUploadQueue({ adapter: options.adapter, accept: options.accept, maxSize: options.maxSize, concurrency: options.concurrency ?? 3, autoStart: true, multiple: true });
  const views = new Map(); // upload id -> { node, bar, status, retry, preview }
  let total = 0;

  function viewFor(item) {
    let view = views.get(item.uploadId);
    if (view) return view.node;
    const bar = h("progress", { class: "vui-rte__progress", max: "1", "aria-label": msg("Uploading {name}", { name: item.name }) });
    const status = h("span", { class: "vui-rte__uploadstatus" });
    const action = (part, label) => h("button", { type: "button", class: "vui-rte__smallbutton", "data-upload": part, "data-id": item.uploadId }, label);
    const retry = action("retry", msg("Retry"));
    const cancel = action("cancel", msg("Cancel"));
    retry.hidden = true;
    const node = h("div", { "data-block": item.id, "data-object": "upload", contenteditable: "false", class: "vui-rte__object vui-rte__upload" },
      item.preview ? h("img", { src: item.preview, alt: "", class: "vui-rte__thumb" }) : AppIcon({ name: "file" }),
      h("span", { class: "vui-rte__uploadbody" }, h("span", { class: "vui-rte__filename" }, item.name), h("span", { class: "vui-rte__filesize" }, formatSize(item.size)), bar, status),
      retry, cancel);
    view = { node, bar, status, retry, cancel, preview: item.preview };
    views.set(item.uploadId, view);
    return node;
  }

  function drop(id) {
    const view = views.get(id);
    if (view?.preview) URL.revokeObjectURL(view.preview);
    views.delete(id);
    queue.remove(id, { silent: true });
  }

  function finish(item) {
    const view = views.get(item.id);
    const result = item.result;
    const url = typeof result === "string" ? result : result?.url;
    const image = item.file.type.startsWith("image/");
    const safe = image ? safeImageSrc(url) : safeUrl(url);
    if (!safe) {
      if (view) fail(view, msg("The upload did not return a usable address."));
      return;
    }
    const replacement = image
      ? block("image", { src: safe, alt: result?.alt ?? item.file.name, caption: null })
      : block("file", { href: safe, name: result?.name ?? item.file.name, size: item.file.size, mime: item.file.type });
    hooks.onDone(item.id, replacement);
    drop(item.id);
    hooks.announce(msg("{name} uploaded.", { name: item.file.name }));
  }

  function fail(view, message) {
    view.node.dataset.state = "error";
    view.status.textContent = message;
    view.bar.hidden = true;
    view.retry.hidden = false;
    view.cancel.textContent = msg("Remove");
  }

  const unsubscribe = queue.subscribe(() => {
    for (const item of queue.getItems()) {
      const view = views.get(item.id);
      if (item.status === "success") { finish(item); continue; }
      if (!view) continue;
      if (item.status === "error") {
        if (view.node.dataset.state !== "error") hooks.announce(`${item.file.name}: ${item.error}`);
        fail(view, item.error);
      } else {
        view.node.dataset.state = item.status;
        view.retry.hidden = true;
        view.cancel.textContent = msg("Cancel");
        view.bar.hidden = false;
        view.status.textContent = item.fraction == null ? "" : `${Math.round(item.fraction * 100)}%`;
        if (item.fraction == null) view.bar.removeAttribute("value");
        else view.bar.value = item.fraction;
      }
    }
  });

  return {
    node: viewFor,
    has: (id) => views.has(id),
    /** Validate and start. @returns {any[]} placeholder blocks to put into the document */
    add(files) {
      const list = [...files];
      const room = options.maxFiles === undefined ? list.length : Math.max(0, options.maxFiles - total);
      if (list.length > room) hooks.announce(msg("At most {n} files are allowed.", { n: options.maxFiles }));
      // autoStart may finish synchronously in tests, so the views must exist before the queue reports
      const { items, rejected } = queue.add(list.slice(0, room));
      for (const r of rejected) hooks.announce(r.message);
      total += items.length;
      return items.map((item) => block("upload", { uploadId: item.id, name: item.file.name, size: item.file.size, mime: item.file.type,
        preview: item.file.type.startsWith("image/") && typeof URL.createObjectURL === "function" ? URL.createObjectURL(item.file) : null }));
    },
    retry: (id) => queue.retry(id),
    cancel(id) {
      total -= 1;
      hooks.onRemove(id);
      drop(id);
    },
    pending: () => queue.getItems().filter((i) => i.status === "uploading" || i.status === "queued").length,
    destroy() {
      unsubscribe();
      for (const id of [...views.keys()]) drop(id);
      queue.destroy();
    },
  };
}
