import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { validateFiles } from "./upload-model.js";

const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes("Files");

/** Files from a drop, rejecting folders (browsers expose them as directory entries) with a message instead of failing silently. */
function readDrop(dataTransfer) {
  const files = [];
  const folders = [];
  const items = [...(dataTransfer?.items ?? [])].filter((i) => i.kind === "file");
  if (items.length) {
    for (const item of items) {
      const entry = item.webkitGetAsEntry?.();
      if (entry?.isDirectory) folders.push(entry.name);
      else { const f = item.getAsFile(); if (f) files.push(f); }
    }
  } else files.push(...(dataTransfer?.files ?? []));
  return { files, folders };
}

/**
 * Drop zone: click, keyboard or drag-and-drop file selection. A visually hidden but REAL `<input type="file">` sits inside a `<label>`, so Tab focuses it
 * (the zone shows the focus ring), Enter/Space open the picker and screen readers get the label natively. Drag highlighting reacts only to drags that
 * carry files. Results are announced: what was added, and each rejection with its reason (role=alert).
 *
 * Two ways to use it: standalone (`onFiles(accepted)` receives the files that passed validation) or delegated (`handleFiles(files)` receives the raw
 * files and returns `{ addedCount, rejected }`, which is how Uploader lets its queue own the rules).
 *
 * @param {Object} [options]
 * @param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {boolean} [options.multiple=true]
 * @param {object} [options.messages] @param {() => File[]} [options.existing] files already held, for duplicate and count rules (standalone mode)
 * @param {(files: File[]) => void} [options.onFiles] @param {(files: File[]) => { addedCount: number, rejected: { message: string }[] }} [options.handleFiles]
 * @param {string} [options.label="Drop files here or"] @param {string} [options.browseLabel="browse"] @param {string} [options.hint] @param {boolean} [options.disabled] @param {string} [options.className]
 * @returns with input, open(), update(patch), destroy()
 */
export function DropZone(options = {}) {
  const props = withDefaults({ multiple: true, label: msg("Drop files here or"), browseLabel: msg("browse") }, options);
  warnUnless(props.label, "DropZone needs a label");
  const disposer = new Disposer();
  const id = props.id ?? uid("dropzone");
  const input = h("input", { type: "file", id, class: "ui:sr-only", "aria-describedby": `${id}-hint` });
  const hint = h("span", { id: `${id}-hint`, class: "vui-dropzone__hint" });
  const zone = h("label", { for: id, "data-drag-over": "false", class: "vui-dropzone" },
    input, h("span", { "aria-hidden": "true", class: "vui-dropzone__icon" }, AppIcon({ name: "upload" })), h("span", {}, props.label, " ", h("span", { "data-part": "browse", class: "vui-link" }, props.browseLabel)), hint);
  const status = h("p", { role: "status", "aria-live": "polite", class: "vui-dropzone__status" });
  const alert = h("div", { role: "alert", class: "vui-field__error", hidden: true });
  const root = h("div", { class: cx("vui-field", props.className) }, zone, status, alert);
  let depth = 0;

  function rules() {
    return { accept: props.accept, maxSize: props.maxSize, minSize: props.minSize, maxFiles: props.maxFiles, multiple: props.multiple, messages: props.messages };
  }
  function describeHint() {
    const parts = [];
    if (props.hint) parts.push(props.hint);
    else {
      const accept = Array.isArray(props.accept) ? props.accept.join(", ") : props.accept;
      if (accept) parts.push(msg("Accepted: {types}", { types: accept }));
      if (props.maxSize) parts.push(`up to ${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(props.maxSize / 1024 / 1024)} MB each`);
    }
    hint.textContent = parts.join(", ");
    hint.hidden = !hint.textContent;
  }
  function showFeedback(addedCount, rejected, folders = []) {
    status.textContent = addedCount > 0 ? msg(addedCount === 1 ? "Added {n} file." : "Added {n} files.", { n: addedCount }) : "";
    const messages = [...rejected.map((r) => r.message), ...folders.map((n) => `"${n}" is a folder: folders cannot be uploaded.`)];
    alert.hidden = messages.length === 0;
    alert.replaceChildren(...(messages.length ? [h("p", { class: "vui-dropzone__error-title" }, `${messages.length} ${messages.length === 1 ? "file was" : "files were"} not added:`), h("ul", { class: "vui-dropzone__errors" }, ...messages.map((m) => h("li", {}, m)))] : []));
  }
  function receive(files, folders = []) {
    if (props.disabled || (!files.length && !folders.length)) return;
    if (props.handleFiles) {
      const result = props.handleFiles(files) ?? { addedCount: files.length, rejected: [] };
      showFeedback(result.addedCount, result.rejected ?? [], folders);
      return;
    }
    const { accepted, rejected } = validateFiles(files, props.existing?.() ?? [], rules());
    if (accepted.length) props.onFiles?.(accepted);
    showFeedback(accepted.length, rejected, folders);
  }

  listen(disposer, input, "change", () => {
    receive([...input.files]);
    input.value = ""; // picking the same file again must fire `change` again
  });
  listen(disposer, zone, "dragenter", (event) => {
    if (!hasFiles(event) || props.disabled) return;
    event.preventDefault();
    depth += 1;
    zone.dataset.dragOver = "true";
  });
  listen(disposer, zone, "dragover", (event) => {
    if (!hasFiles(event) || props.disabled) return;
    event.preventDefault(); // required, or the browser navigates to the dropped file
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  });
  listen(disposer, zone, "dragleave", (event) => {
    if (!hasFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) zone.dataset.dragOver = "false";
  });
  listen(disposer, zone, "drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth = 0;
    zone.dataset.dragOver = "false";
    const { files, folders } = readDrop(event.dataTransfer);
    receive(files, folders);
  });

  function sync() {
    input.multiple = Boolean(props.multiple);
    input.disabled = Boolean(props.disabled);
    zone.dataset.disabled = String(Boolean(props.disabled));
    const accept = Array.isArray(props.accept) ? props.accept.join(",") : props.accept;
    if (accept) input.setAttribute("accept", accept); else input.removeAttribute("accept");
    describeHint();
  }
  sync();

  return defineComponent(root, "drop-zone", disposer, {
    input,
    zone,
    /** Open the file picker programmatically. */
    open: () => input.click(),
    update(patch = {}) {
      assignOptions(props, patch);
      sync();
    },
  });
}
