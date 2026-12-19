/**
 * Upload model: pure logic, no DOM. File validation and the upload queue state machine.
 *
 * Adapter contract (anything that uploads a file):
 *   upload(file, { signal, onProgress(loaded, total?) }) => Promise<any>
 * Resolve with whatever your backend returned, reject with an Error (its message is shown to the user), stop when `signal` aborts.
 * The queue never talks to a network itself, and SELECTING a file never uploads it: nothing starts until you call `start()` (or opt into `autoStart`).
 * Progress is honest: a fraction is only reported once the adapter reports a real `total`; before that it stays null (indeterminate).
 */
import { msg } from "../../core/i18n.js";
import { formatFileSize } from "../../core/utilities.js";

/** @typedef {"idle"|"queued"|"uploading"|"success"|"error"|"cancelled"} UploadStatus */

/* ------------------------------------------------------------------ accept */

/**
 * Parse an `accept` value (".png,.jpg,image/*,application/pdf" or an array) into lookup sets.
 * @returns {{ extensions: Set<string>, mimes: Set<string>, wildcards: Set<string>, empty: boolean }}
 */
export function parseAccept(accept) {
  const tokens = (Array.isArray(accept) ? accept : String(accept ?? "").split(",")).map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  const result = { extensions: new Set(), mimes: new Set(), wildcards: new Set(), empty: tokens.length === 0 };
  for (const token of tokens) {
    if (token.startsWith(".")) result.extensions.add(token);
    else if (token.endsWith("/*")) result.wildcards.add(token.slice(0, -2));
    else if (token.includes("/")) result.mimes.add(token);
  }
  return result;
}

/** Does a file match an `accept` value? An empty accept matches everything; a file with an EMPTY mime type can only match by extension. */
export function matchesAccept(file, accept) {
  const parsed = typeof accept === "object" && accept && "extensions" in accept ? accept : parseAccept(accept);
  if (parsed.empty) return true;
  const name = String(file.name ?? "").toLowerCase();
  const dot = name.lastIndexOf(".");
  if (dot > 0 && parsed.extensions.has(name.slice(dot))) return true;
  const type = String(file.type ?? "").toLowerCase();
  if (!type) return false;
  return parsed.mimes.has(type) || parsed.wildcards.has(type.split("/")[0]);
}

/** Identity of a file for duplicate detection: name + size + last modified time. */
export const fileKey = (file) => `${file.name}\u0000${file.size}\u0000${file.lastModified}`;

/* ------------------------------------------------------------------ validation */

const DEFAULT_MESSAGES = {
  type: (file) => `"${file.name}" is not an accepted file type.`,
  "too-large": (file, rules) => `"${file.name}" is too large (maximum ${formatFileSize(rules.maxSize)}).`,
  "too-small": (file, rules) => `"${file.name}" is too small (minimum ${formatFileSize(rules.minSize)}).`,
  duplicate: (file) => `"${file.name}" has already been added.`,
  "too-many": (file, rules) => `"${file.name}" was not added: at most ${rules.multiple === false ? 1 : rules.maxFiles} ${(rules.multiple === false ? 1 : rules.maxFiles) === 1 ? "file is" : "files are"} allowed.`,
};

/**
 * Validate a batch of files against rules. Rules run in a fixed order per file: type, size, duplicate, count.
 * @param {File[]} files @param {File[]} [existing] files already in the list (duplicates and the count are checked against them)
 * @param {{ accept?: string|string[], maxSize?: number, minSize?: number, maxFiles?: number, multiple?: boolean, allowDuplicates?: boolean,
 *   messages?: Partial<Record<"type"|"too-large"|"too-small"|"duplicate"|"too-many", string | ((file: File, rules: object) => string)>> }} [rules]
 * @returns {{ accepted: File[], rejected: { file: File, code: string, message: string }[] }}
 */
export function validateFiles(files, existing = [], rules = {}) {
  const accept = parseAccept(rules.accept);
  const taken = new Set(existing.map(fileKey));
  const accepted = [];
  const rejected = [];
  const limit = rules.multiple === false ? 1 : rules.maxFiles;
  const reject = (file, code) => {
    const custom = rules.messages?.[code];
    const message = typeof custom === "function" ? custom(file, rules) : custom ?? DEFAULT_MESSAGES[code](file, rules);
    rejected.push({ file, code, message });
  };
  for (const file of files) {
    if (!matchesAccept(file, accept)) reject(file, "type");
    else if (rules.maxSize != null && file.size > rules.maxSize) reject(file, "too-large");
    else if (rules.minSize != null && file.size < rules.minSize) reject(file, "too-small");
    else if (!rules.allowDuplicates && taken.has(fileKey(file))) reject(file, "duplicate");
    else if (limit != null && existing.length + accepted.length >= limit) reject(file, "too-many");
    else {
      accepted.push(file);
      taken.add(fileKey(file));
    }
  }
  return { accepted, rejected };
}

/* ------------------------------------------------------------------ progress summary */

/**
 * Aggregate view of a list of items. `fraction` is size-weighted over uploads that have started, null when any running upload has no
 * known total (indeterminate), and 1 when everything finished.
 * @returns {{ total: number, counts: Record<UploadStatus, number>, fraction: number|null, active: boolean, loaded: number, size: number }}
 */
export function summarize(items) {
  const counts = { idle: 0, queued: 0, uploading: 0, success: 0, error: 0, cancelled: 0 };
  let loaded = 0;
  let size = 0;
  let unknown = false;
  for (const item of items) {
    counts[item.status] += 1;
    if (item.status === "cancelled" || item.status === "idle") continue;
    const total = item.status === "success" ? item.file.size : item.total ?? null;
    if (item.status === "uploading" && !(total > 0)) unknown = true;
    const weight = total > 0 ? total : item.file.size;
    size += weight;
    loaded += item.status === "success" ? weight : Math.min(item.loaded ?? 0, weight);
  }
  const started = counts.queued + counts.uploading + counts.success + counts.error;
  return {
    total: items.length,
    counts,
    loaded,
    size,
    active: counts.queued + counts.uploading > 0,
    fraction: started === 0 ? 0 : unknown ? null : size > 0 ? loaded / size : 1,
  };
}

/* ------------------------------------------------------------------ queue */

let counter = 0;
const isAbort = (error) => error?.name === "AbortError";

/**
 * Upload queue: holds files, validates them, runs uploads through an adapter with limited concurrency, and notifies subscribers.
 * Items: `{ id, file, status, loaded, total, fraction, error, result }`.
 *
 * @param {Object} options
 * @param {{ upload: Function }} [options.adapter] can be set later with setAdapter()
 * @param {number} [options.concurrency=2] @param {boolean} [options.autoStart=false] start uploads as soon as files are added (off by default: selecting is not uploading)
 * @param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {boolean} [options.multiple=true]
 * @param {boolean} [options.allowDuplicates] @param {object} [options.messages]
 */
export function createUploadQueue(options = {}) {
  const config = { concurrency: 2, autoStart: false, multiple: true, ...options };
  /** @type {any[]} */
  let items = [];
  const listeners = new Set();
  const controllers = new Map();
  let destroyed = false;

  const snapshot = () => items.map((item) => ({ ...item }));
  const emit = () => { if (!destroyed) for (const fn of [...listeners]) fn(snapshot()); };
  const find = (id) => items.find((item) => item.id === id);
  const rules = () => ({ accept: config.accept, maxSize: config.maxSize, minSize: config.minSize, maxFiles: config.maxFiles, multiple: config.multiple, allowDuplicates: config.allowDuplicates, messages: config.messages });

  function pump() {
    let running = items.filter((i) => i.status === "uploading").length;
    for (const item of items) {
      if (running >= config.concurrency) break;
      if (item.status === "queued") {
        run(item);
        running += 1;
      }
    }
  }

  function run(item) {
    if (!config.adapter) {
      item.status = "error";
      item.error = msg("No upload adapter is configured.");
      return;
    }
    const controller = new AbortController();
    controllers.set(item.id, controller);
    item.status = "uploading";
    item.loaded = 0;
    item.total = null;
    item.fraction = null;
    item.error = null;
    const runId = ++item.run;
    const current = () => item.run === runId && item.status === "uploading";
    let promise;
    try {
      promise = Promise.resolve(config.adapter.upload(item.file, {
        signal: controller.signal,
        onProgress(loaded, total) {
          if (!current()) return;
          item.loaded = loaded;
          item.total = total > 0 ? total : null;
          item.fraction = item.total ? Math.min(1, loaded / item.total) : null;
          emit();
        },
      }));
    } catch (error) {
      promise = Promise.reject(error);
    }
    promise.then(
      (result) => {
        if (!current()) return;
        controllers.delete(item.id);
        item.status = "success";
        item.result = result;
        item.fraction = 1;
        item.loaded = item.total ?? item.file.size;
        emit();
        pump();
        emit();
      },
      (error) => {
        if (item.run !== runId) return;
        controllers.delete(item.id);
        if (item.status === "cancelled") return; // cancel() already updated and announced it
        if (isAbort(error) || controller.signal.aborted) item.status = "cancelled";
        else {
          item.status = "error";
          item.error = error?.message || msg("Upload failed.");
        }
        emit();
        pump();
        emit();
      },
    );
  }

  const api = {
    /**
     * Validate and add files. Nothing is uploaded unless `autoStart`.
     * With `multiple: false` a new file REPLACES the current one (cancelling it if it is uploading).
     * @returns {{ items: any[], rejected: { file: File, code: string, message: string }[] }}
     */
    add(files) {
      const list = [...files];
      let existing = items.map((i) => i.file);
      if (config.multiple === false && list.length) {
        const first = validateFiles(list, [], { ...rules(), maxFiles: undefined, multiple: true });
        if (first.accepted.length) for (const old of [...items]) api.remove(old.id, { silent: true });
        existing = [];
      }
      const { accepted, rejected } = validateFiles(list, existing, rules());
      const created = accepted.map((file) => ({ id: `upload-${++counter}`, file, status: "idle", loaded: 0, total: null, fraction: 0, error: null, result: undefined, run: 0 }));
      items.push(...created);
      if (config.autoStart) for (const item of created) item.status = "queued";
      emit();
      if (config.autoStart) { pump(); emit(); }
      return { items: created.map((i) => ({ ...i })), rejected };
    },
    /** Queue one item (or every idle/cancelled/errored one without an id) for upload. */
    start(id) {
      const targets = id ? [find(id)].filter(Boolean) : items.filter((i) => i.status === "idle");
      for (const item of targets) if (["idle", "cancelled", "error"].includes(item.status)) { item.status = "queued"; item.error = null; }
      emit();
      pump();
      emit();
    },
    /** Abort an upload (or dequeue a queued one). The item ends as "cancelled", never as an error. */
    cancel(id) {
      const item = find(id);
      if (!item || !["queued", "uploading"].includes(item.status)) return;
      item.status = "cancelled";
      item.fraction = 0;
      controllers.get(id)?.abort();
      controllers.delete(id);
      emit();
      pump();
      emit();
    },
    retry(id) {
      const item = find(id);
      if (item && ["error", "cancelled"].includes(item.status)) api.start(id);
    },
    remove(id, { silent = false } = {}) {
      const item = find(id);
      if (!item) return;
      controllers.get(id)?.abort();
      controllers.delete(id);
      item.run += 1; // anything the adapter reports from now on is stale
      items = items.filter((i) => i !== item);
      if (!silent) { emit(); pump(); emit(); }
    },
    /** Remove finished items (success/cancelled/error by default) or those matching a predicate. */
    clear(predicate = (item) => ["success", "cancelled", "error"].includes(item.status)) {
      for (const item of [...items]) if (predicate({ ...item })) api.remove(item.id, { silent: true });
      emit();
    },
    configure(patch = {}) {
      Object.assign(config, patch);
      pump();
    },
    setAdapter(adapter) {
      config.adapter = adapter;
    },
    getItems: snapshot,
    summary: () => summarize(items),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      destroyed = true;
      for (const controller of controllers.values()) controller.abort();
      controllers.clear();
      listeners.clear();
      for (const item of items) item.run += 1;
      items = [];
    },
  };
  return api;
}
