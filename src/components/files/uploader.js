import { msg } from "../../core/i18n.js";
import { cx, h, withDefaults } from "../../core/element.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { ProgressBar } from "../feedback/progress.js";
import { DropZone } from "./drop-zone.js";
import { FileList } from "./file-list.js";
import { createUploadQueue } from "./upload-model.js";

/**
 * Complete uploader: drop zone + file cards + overall progress + actions, driven by an upload queue and YOUR adapter. Selecting files only lists them;
 * nothing is sent until the user presses "Upload" (or you opt into `autoUpload`). Completions and failures are announced through a live region.
 *
 * @param {Object} options
 * @param {{ upload: Function }} options.adapter see upload-model.js; createXhrAdapter({ url }) is a ready-made real transport
 * @param {string} [options.label="Files"] accessible name of the file list @param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize]
 * @param {number} [options.maxFiles] @param {boolean} [options.multiple=true] @param {object} [options.messages] @param {string} [options.hint]
 * @param {boolean} [options.autoUpload=false] @param {number} [options.concurrency=2] @param {boolean} [options.previews=true]
 * @param {(items: any[]) => void} [options.onChange] every queue change @param {(item: any) => void} [options.onSuccess] @param {(item: any) => void} [options.onError]
 * @returns with queue, dropZone, list, getItems(), start(), clear(), setAdapter(adapter), destroy()
 */
export function Uploader(options = {}) {
  const props = withDefaults({ label: msg("Files"), multiple: true, autoUpload: false, concurrency: 2, previews: true }, options);
  const disposer = new Disposer();
  const queue = createUploadQueue({ adapter: props.adapter, accept: props.accept, maxSize: props.maxSize, minSize: props.minSize, maxFiles: props.maxFiles, multiple: props.multiple,
    messages: props.messages, autoStart: props.autoUpload, concurrency: props.concurrency });

  const dropZone = DropZone({ accept: props.accept, maxSize: props.maxSize, minSize: props.minSize, multiple: props.multiple, hint: props.hint, label: msg(props.multiple ? "Drop files here or" : "Drop a file here or"),
    handleFiles: (files) => {
      const { items, rejected } = queue.add(files);
      return { addedCount: items.length, rejected };
    } });
  const list = FileList({ label: props.label, previews: props.previews, onRemove: (item) => queue.remove(item.id), onCancel: (item) => queue.cancel(item.id), onRetry: (item) => queue.retry(item.id) });
  const overall = ProgressBar({ label: msg("Overall upload progress"), size: "md" });
  const summaryText = h("p", { class: "vui-uploader__summary", "aria-hidden": "true" });
  const uploadButton = Button({ label: msg("Upload"), onClick: () => queue.start() });
  const clearButton = Button({ label: msg("Clear finished"), variant: "ghost", onClick: () => queue.clear() });
  const footer = h("div", { class: "vui-uploader__footer", hidden: true }, summaryText, h("div", { class: "vui-spacer" }), clearButton, uploadButton);
  const announcer = h("div", { class: "ui:sr-only", role: "status", "aria-live": "polite" });
  const root = h("div", { class: cx("vui-uploader", props.className) }, dropZone, list, overall, footer, announcer);

  const seen = new Map();
  function render(items) {
    list.setItems(items);
    const s = queue.summary();
    const finished = s.counts.success + s.counts.error + s.counts.cancelled;
    footer.hidden = items.length === 0;
    overall.hidden = !s.active;
    if (s.active) overall.setValue(s.fraction == null ? null : s.fraction * 100);
    uploadButton.hidden = s.counts.idle === 0;
    uploadButton.update({ label: msg(s.counts.idle === 1 ? "Upload 1 file" : "Upload {n} files", { n: s.counts.idle }), disabled: s.counts.idle === 0 });
    clearButton.hidden = finished === 0;
    const parts = [msg("{done} of {total} uploaded", { done: s.counts.success, total: s.total })];
    if (s.counts.error) parts.push(msg("{n} failed", { n: s.counts.error }));
    summaryText.textContent = parts.join(", ");
    // announce transitions to success/error once
    for (const item of items) {
      const before = seen.get(item.id);
      if (before !== item.status) {
        if (item.status === "success") { announcer.textContent = msg("{name} uploaded", { name: item.file.name }); props.onSuccess?.(item); }
        if (item.status === "error") { announcer.textContent = msg("{name} failed: {error}", { name: item.file.name, error: item.error }); props.onError?.(item); }
        seen.set(item.id, item.status);
      }
    }
    for (const id of [...seen.keys()]) if (!items.some((i) => i.id === id)) seen.delete(id);
    props.onChange?.(items);
  }
  const unsubscribe = queue.subscribe(render);
  disposer.add(() => { unsubscribe(); queue.destroy(); dropZone.destroy(); list.destroy(); overall.destroy(); uploadButton.destroy(); clearButton.destroy(); });
  render(queue.getItems());

  return defineComponent(root, "uploader", disposer, {
    queue,
    dropZone,
    list,
    getItems: () => queue.getItems(),
    start: () => queue.start(),
    clear: () => queue.clear(),
    setAdapter: (adapter) => queue.setAdapter(adapter),
  });
}
