import { describe, expect, it, vi } from "vitest";
import { createXhrAdapter } from "../src/components/files/xhr-adapter.js";

/** A minimal XMLHttpRequest stand-in the test drives by hand. */
function makeFakeXhr() {
  const instances = [];
  class FakeXhr {
    constructor() {
      this.headers = {};
      this.upload = {};
      this.status = 0;
      this.statusText = "";
      this.responseText = "";
      this.responseHeaders = {};
      instances.push(this);
    }
    open(method, url, async) { Object.assign(this, { method, url, async }); }
    setRequestHeader(name, value) { this.headers[name] = value; }
    getResponseHeader(name) { return this.responseHeaders[name.toLowerCase()] ?? null; }
    send(body) { this.body = body; }
    abort() { this.aborted = true; this.onabort?.(); }
    // test helpers
    respond(status, text = "", { statusText = "", type } = {}) { Object.assign(this, { status, statusText, responseText: text }); if (type) this.responseHeaders["content-type"] = type; this.onload?.(); }
    progress(loaded, total, computable = total != null) { this.upload.onprogress?.({ loaded, total, lengthComputable: computable }); }
  }
  return { Impl: FakeXhr, instances };
}
const file = (name = "a.png", size = 10, type = "image/png") => new File([new Uint8Array(size)], name, { type });
const setup = (options = {}) => {
  const { Impl, instances } = makeFakeXhr();
  const adapter = createXhrAdapter({ url: "/up", XMLHttpRequestImpl: Impl, ...options });
  return { adapter, instances, xhr: () => instances.at(-1) };
};
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("createXhrAdapter configuration", () => {
  it("REQUIRES a url: there is no default upload destination", () => {
    expect(() => createXhrAdapter()).toThrow(/requires a `url`/);
    expect(() => createXhrAdapter({ url: "" })).toThrow(/url/);
    expect(() => createXhrAdapter({ url: "/x", body: "weird" })).toThrow(/body/);
  });
  it("sends a multipart form by default: the file under `fieldName` with its name, plus extra fields (static or per file)", async () => {
    const { adapter, xhr } = setup({ fieldName: "document", fields: (f) => ({ originalName: f.name, folder: "inbox" }), method: "POST" });
    const f = file("report.pdf", 5, "application/pdf");
    const p = adapter.upload(f, {});
    await tick();
    expect([xhr().method, xhr().url, xhr().async]).toEqual(["POST", "/up", true]);
    const form = xhr().body;
    expect(form).toBeInstanceOf(FormData);
    expect([form.get("originalName"), form.get("folder"), form.get("document").name, form.get("document").size]).toEqual(["report.pdf", "inbox", "report.pdf", 5]);
    xhr().respond(200, "{}");
    await p;
  });
  it("raw mode sends the FILE ITSELF as the body with its own content type (presigned PUT), or octet-stream when unknown", async () => {
    const { adapter, xhr } = setup({ method: "PUT", body: "raw" });
    const f = file("pic.png", 3, "image/png");
    const p = adapter.upload(f, {});
    await tick();
    expect([xhr().method, xhr().body, xhr().headers["Content-Type"]]).toEqual(["PUT", f, "image/png"]);
    xhr().respond(200);
    await p;
    const q = adapter.upload(new File([new Uint8Array(1)], "blob.bin", { type: "" }), {});
    await tick();
    expect(xhr().headers["Content-Type"]).toBe("application/octet-stream");
    xhr().respond(200);
    await q;
  });
  it("applies headers (object or function), withCredentials and timeout", async () => {
    const { adapter, xhr } = setup({ headers: (f) => ({ Authorization: "Bearer t", "X-Name": f.name }), withCredentials: true, timeout: 5000 });
    const p = adapter.upload(file("n.png"), {});
    await tick();
    expect([xhr().headers, xhr().withCredentials, xhr().timeout]).toEqual([{ Authorization: "Bearer t", "X-Name": "n.png" }, true, 5000]);
    xhr().respond(200);
    await p;
  });
  it("the url may be a function, even an async one (presigned URLs fetched per file)", async () => {
    const { adapter, xhr } = setup({ url: async (f) => `https://storage.example/${f.name}?sig=abc` });
    const p = adapter.upload(file("x.png"), {});
    await tick();
    expect(xhr().url).toBe("https://storage.example/x.png?sig=abc");
    xhr().respond(200);
    await p;
    const failing = createXhrAdapter({ url: async () => { throw new Error("could not sign"); }, XMLHttpRequestImpl: makeFakeXhr().Impl });
    await expect(failing.upload(file(), {})).rejects.toThrow("could not sign");
  });
});

describe("progress and responses", () => {
  it("reports real progress with the total when it is computable, and loaded-only when it is not", async () => {
    const { adapter, xhr } = setup();
    const onProgress = vi.fn();
    const p = adapter.upload(file(), { onProgress });
    await tick();
    xhr().progress(25, 100);
    xhr().progress(40, undefined, false);
    expect(onProgress.mock.calls).toEqual([[25, 100], [40]]);
    xhr().respond(200);
    await p;
  });
  it("resolves with parsed JSON when the body is JSON (by header or by shape), otherwise the text; parseResponse overrides", async () => {
    const run = async (opts, respond) => { const s = setup(opts); const p = s.adapter.upload(file(), {}); await tick(); s.xhr().respond(...respond); return p; };
    expect(await run({}, [200, '{"id":7}', { type: "application/json" }])).toEqual({ id: 7 });
    expect(await run({}, [201, '{"id":8}'])).toEqual({ id: 8 });
    expect(await run({}, [200, "plain text"])).toBe("plain text");
    expect(await run({}, [200, "{broken", { type: "application/json" }])).toBe("{broken");
    expect(await run({ parseResponse: (x) => x.status }, [204, ""])).toBe(204);
  });
  it("a parseResponse that throws rejects the upload with that error", async () => {
    const { adapter, xhr } = setup({ parseResponse: () => { throw new Error("bad body"); } });
    const p = adapter.upload(file(), {});
    await tick();
    xhr().respond(200, "x");
    await expect(p).rejects.toThrow("bad body");
  });
});

describe("failures", () => {
  const fail = async (status, text, extra) => {
    const { adapter, xhr } = setup();
    const p = adapter.upload(file(), {});
    await tick();
    xhr().respond(status, text, extra);
    return p.catch((e) => e);
  };
  it("a non-2xx response is an error that includes the status and the server's own message (JSON error/message or short text)", async () => {
    expect((await fail(500, '{"error":"Disk full"}', { statusText: "Internal Server Error" })).message).toBe("Upload failed (HTTP 500 Internal Server Error): Disk full.");
    expect((await fail(422, '{"message":"File is corrupt."}', { statusText: "Unprocessable" })).message).toBe("Upload failed (HTTP 422 Unprocessable): File is corrupt.");
    expect((await fail(413, "Payload too large", { statusText: "Payload Too Large" })).message).toBe("Upload failed (HTTP 413 Payload Too Large): Payload too large.");
  });
  it("never shows HTML error pages or long bodies to the user; works without a statusText (HTTP/2)", async () => {
    expect((await fail(502, "<html><body>Bad gateway</body></html>", { statusText: "Bad Gateway" })).message).toBe("Upload failed (HTTP 502 Bad Gateway).");
    expect((await fail(500, "x".repeat(500))).message).toBe("Upload failed (HTTP 500).");
    expect((await fail(404, "")).message).toBe("Upload failed (HTTP 404).");
  });
  it("network errors and timeouts have their own clear messages", async () => {
    const a = setup();
    const p = a.adapter.upload(file(), {});
    await tick();
    a.xhr().onerror();
    expect((await p.catch((e) => e)).message).toMatch(/^Network error/);
    const b = setup({ timeout: 100 });
    const q = b.adapter.upload(file(), {});
    await tick();
    b.xhr().ontimeout();
    expect((await q.catch((e) => e)).message).toBe("The upload timed out.");
  });
});

describe("abort and settling", () => {
  it("aborting the signal aborts the request and rejects with an AbortError", async () => {
    const { adapter, xhr } = setup();
    const controller = new AbortController();
    const p = adapter.upload(file(), { signal: controller.signal });
    await tick();
    controller.abort();
    expect(xhr().aborted).toBe(true);
    const error = await p.catch((e) => e);
    expect([error.name, error instanceof DOMException]).toEqual(["AbortError", true]);
  });
  it("an already-aborted signal never creates a request; aborting while the URL is still being resolved prevents it", async () => {
    const { adapter, instances } = setup();
    const done = new AbortController();
    done.abort();
    expect((await adapter.upload(file(), { signal: done.signal }).catch((e) => e)).name).toBe("AbortError");
    expect(instances).toHaveLength(0);
    let release;
    const slow = setup({ url: () => new Promise((resolve) => { release = () => resolve("/late"); }) });
    const c = new AbortController();
    const p = slow.adapter.upload(file(), { signal: c.signal });
    c.abort();
    release();
    expect((await p.catch((e) => e)).name).toBe("AbortError");
    await tick();
    expect(slow.instances).toHaveLength(0);
  });
  it("settles exactly once: events after a result or an abort are ignored, and the abort listener is removed", async () => {
    const { adapter, xhr } = setup();
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const p = adapter.upload(file(), { signal: controller.signal });
    await tick();
    xhr().respond(200, '{"ok":true}');
    expect(await p).toEqual({ ok: true });
    xhr().onerror?.();
    xhr().onabort?.();
    controller.abort();
    expect(xhr().aborted).not.toBe(true); // an upload that already finished is not "aborted" afterwards
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  });
});
