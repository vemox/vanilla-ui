import { assertProp } from "../../core/events.js";

const abortError = () => new DOMException("The upload was aborted.", "AbortError");

/** The server's own explanation, if the response body is JSON with `error` or `message` (or a short plain-text body). */
function serverMessage(xhr) {
  const text = String(xhr.responseText ?? "").trim();
  if (!text) return "";
  try {
    const data = JSON.parse(text);
    const found = typeof data === "string" ? data : data?.error ?? data?.message;
    return typeof found === "string" ? found : "";
  } catch {
    return text.length <= 200 && !text.startsWith("<") ? text : "";
  }
}

function defaultParse(xhr) {
  const type = String(xhr.getResponseHeader?.("content-type") ?? "").toLowerCase();
  const text = xhr.responseText ?? "";
  if (type.includes("json") || /^\s*[{[]/.test(text)) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Upload adapter over XMLHttpRequest, the only browser API that reports upload progress. There is NO default URL: files only ever go where you say.
 *
 * @param {Object} options
 * @param {string | ((file: File) => string | Promise<string>)} options.url destination; a function lets you sign or vary it per file (e.g. presigned URLs)
 * @param {string} [options.method="POST"] @param {"form"|"raw"} [options.body="form"] form: multipart/form-data with the file under `fieldName`; raw: the file itself is the request body
 *   (typical for presigned PUT uploads), sent with its own Content-Type
 * @param {string} [options.fieldName="file"] @param {Record<string,string> | ((file: File) => Record<string,string>)} [options.fields] extra form fields (form body only)
 * @param {Record<string,string> | ((file: File) => Record<string,string>)} [options.headers] @param {boolean} [options.withCredentials] @param {number} [options.timeout] ms, 0 = none
 * @param {(xhr: XMLHttpRequest) => any} [options.parseResponse] default: JSON when the body is JSON, otherwise text
 * @param {typeof XMLHttpRequest} [options.XMLHttpRequestImpl] for tests
 * @returns {{ upload(file: File, context: { signal?: AbortSignal, onProgress?: (loaded: number, total?: number) => void }): Promise<any> }}
 */
export function createXhrAdapter(options = {}) {
  assertProp(options.url, "createXhrAdapter requires a `url` (there is no default upload destination)");
  const { url, method = "POST", body = "form", fieldName = "file", fields, headers, withCredentials = false, timeout = 0, parseResponse = defaultParse, XMLHttpRequestImpl } = options;
  assertProp(body === "form" || body === "raw", `body must be "form" or "raw"`);
  const read = (value, file) => (typeof value === "function" ? value(file) : value) ?? {};

  return {
    upload(file, { signal, onProgress } = {}) {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(abortError());
        const Impl = XMLHttpRequestImpl ?? globalThis.XMLHttpRequest;
        let xhr = null;
        let settled = false;
        const finish = (fn, value) => { if (!settled) { settled = true; signal?.removeEventListener("abort", onAbort); fn(value); } };
        function onAbort() {
          xhr?.abort();
          finish(reject, abortError());
        }
        signal?.addEventListener("abort", onAbort, { once: true });

        Promise.resolve(typeof url === "function" ? url(file) : url).then((target) => {
          if (settled) return; // aborted while the URL was being resolved
          xhr = new Impl();
          xhr.open(method, target, true);
          xhr.withCredentials = withCredentials;
          if (timeout > 0) xhr.timeout = timeout;
          for (const [name, value] of Object.entries(read(headers, file))) xhr.setRequestHeader(name, value);
          xhr.upload.onprogress = (event) => (event.lengthComputable ? onProgress?.(event.loaded, event.total) : onProgress?.(event.loaded));
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                finish(resolve, parseResponse(xhr));
              } catch (error) {
                finish(reject, error);
              }
              return;
            }
            const reason = serverMessage(xhr);
            const status = `HTTP ${xhr.status}${xhr.statusText ? ` ${xhr.statusText}` : ""}`;
            finish(reject, new Error(`Upload failed (${status})${reason ? `: ${reason.replace(/\.+$/, "")}.` : "."}`));
          };
          xhr.onerror = () => finish(reject, new Error("Network error: the upload could not reach the server."));
          xhr.ontimeout = () => finish(reject, new Error("The upload timed out."));
          xhr.onabort = () => finish(reject, abortError());
          if (body === "raw") {
            if (file.type) xhr.setRequestHeader("Content-Type", file.type);
            else xhr.setRequestHeader("Content-Type", "application/octet-stream");
            xhr.send(file);
          } else {
            const form = new FormData();
            for (const [name, value] of Object.entries(read(fields, file))) form.append(name, value);
            form.append(fieldName, file, file.name);
            xhr.send(form);
          }
        }, (error) => finish(reject, error));
      });
    },
  };
}
