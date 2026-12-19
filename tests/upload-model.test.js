import { describe, expect, it, vi } from "vitest";
import { createUploadQueue, fileKey, matchesAccept, parseAccept, summarize, validateFiles } from "../src/components/files/upload-model.js";

const file = (name, size = 10, type = "text/plain", lastModified = 1000) => {
  const f = new File([new Uint8Array(size)], name, { type, lastModified });
  return f;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("parseAccept / matchesAccept", () => {
  it("parses extensions, mime types and wildcards from strings or arrays, ignoring blanks and case", () => {
    const p = parseAccept(" .PNG, image/jpeg ,application/*, ,video/*");
    expect([[...p.extensions], [...p.mimes], [...p.wildcards], p.empty]).toEqual([[".png"], ["image/jpeg"], ["application", "video"], false]);
    expect(parseAccept([".pdf", "text/csv"]).extensions.has(".pdf")).toBe(true);
    expect([parseAccept("").empty, parseAccept(undefined).empty, parseAccept(" , ").empty]).toEqual([true, true, true]);
  });
  it("matches by extension (case-insensitive), exact mime, or wildcard; an empty accept matches everything", () => {
    expect(matchesAccept(file("A.PNG", 1, ""), ".png")).toBe(true);
    expect(matchesAccept(file("a.jpg", 1, "image/jpeg"), "image/jpeg")).toBe(true);
    expect(matchesAccept(file("a.webp", 1, "image/webp"), "image/*")).toBe(true);
    expect(matchesAccept(file("a.txt", 1, "text/plain"), "image/*,.pdf")).toBe(false);
    expect(matchesAccept(file("anything", 1, ""), "")).toBe(true);
  });
  it("a file with an EMPTY mime type matches only by extension; dotfiles have no extension; double extensions use the last one", () => {
    expect(matchesAccept(file("data.csv", 1, ""), "text/csv")).toBe(false);
    expect(matchesAccept(file("data.csv", 1, ""), "text/csv,.csv")).toBe(true);
    expect(matchesAccept(file(".png", 1, ""), ".png")).toBe(false);
    expect(matchesAccept(file("archive.tar.gz", 1, ""), ".gz")).toBe(true);
    expect(matchesAccept(file("archive.tar.gz", 1, ""), ".tar")).toBe(false);
  });
  it("accepts an already-parsed accept object", () => {
    expect(matchesAccept(file("a.png", 1, "image/png"), parseAccept("image/*"))).toBe(true);
  });
});

describe("validateFiles", () => {
  it("accepts valid files and reports each rejection with a code and a message naming the file", () => {
    const { accepted, rejected } = validateFiles([file("ok.png", 10, "image/png"), file("bad.exe", 10, "application/x-msdownload"), file("big.png", 5000, "image/png")], [], { accept: "image/*", maxSize: 1000 });
    expect(accepted.map((f) => f.name)).toEqual(["ok.png"]);
    expect(rejected.map((r) => [r.file.name, r.code])).toEqual([["bad.exe", "type"], ["big.png", "too-large"]]);
    expect(rejected[0].message).toBe('"bad.exe" is not an accepted file type.');
    expect(rejected[1].message).toBe('"big.png" is too large (maximum 1000 B).');
  });
  it("runs rules in a fixed order per file: type, then size, then duplicate, then count", () => {
    const dup = file("dup.png", 5000, "image/png");
    expect(validateFiles([file("a.txt", 5000)], [], { accept: "image/*", maxSize: 10 }).rejected[0].code).toBe("type");
    expect(validateFiles([dup], [dup], { maxSize: 10 }).rejected[0].code).toBe("too-large");
    expect(validateFiles([file("dup.png", 5, "image/png")], [file("dup.png", 5, "image/png")], { maxFiles: 1 }).rejected[0].code).toBe("duplicate");
  });
  it("reports files that are too small", () => {
    expect(validateFiles([file("tiny.txt", 2)], [], { minSize: 10 }).rejected[0]).toMatchObject({ code: "too-small", message: '"tiny.txt" is too small (minimum 10 B).' });
  });
  it("detects duplicates against existing files AND within the same batch (name + size + modified time); allowDuplicates disables it", () => {
    const a = file("a.txt", 10, "text/plain", 1);
    expect(validateFiles([file("a.txt", 10, "text/plain", 1)], [a]).rejected[0].code).toBe("duplicate");
    expect(validateFiles([file("a.txt", 10, "text/plain", 1), file("a.txt", 10, "text/plain", 1)], []).rejected).toHaveLength(1);
    expect(validateFiles([file("a.txt", 11, "text/plain", 1)], [a]).accepted).toHaveLength(1); // different size
    expect(validateFiles([file("a.txt", 10, "text/plain", 2)], [a]).accepted).toHaveLength(1); // different modified time
    expect(validateFiles([file("a.txt", 10, "text/plain", 1)], [a], { allowDuplicates: true }).accepted).toHaveLength(1);
    expect(fileKey(a)).not.toBe(fileKey(file("a.txt", 10, "text/plain", 2)));
  });
  it("maxFiles counts files already in the list and rejects the LATER files of a batch", () => {
    const existing = [file("e1.txt"), file("e2.txt")];
    const { accepted, rejected } = validateFiles([file("n1.txt"), file("n2.txt"), file("n3.txt")], existing, { maxFiles: 4 });
    expect([accepted.map((f) => f.name), rejected.map((r) => [r.file.name, r.code])]).toEqual([["n1.txt", "n2.txt"], [["n3.txt", "too-many"]]]);
    expect(rejected[0].message).toBe('"n3.txt" was not added: at most 4 files are allowed.');
  });
  it("multiple: false accepts only the first valid file of a batch", () => {
    const { accepted, rejected } = validateFiles([file("1.txt"), file("2.txt")], [], { multiple: false });
    expect([accepted.length, rejected[0].code, rejected[0].message]).toEqual([1, "too-many", '"2.txt" was not added: at most 1 file is allowed.']);
  });
  it("custom messages may be strings or functions of (file, rules)", () => {
    const { rejected } = validateFiles([file("x.exe"), file("big.txt", 5000)], [], { accept: ".txt", maxSize: 100, messages: { type: "Only text files, please.", "too-large": (f, r) => `${f.name} > ${r.maxSize}` } });
    expect(rejected.map((r) => r.message)).toEqual(["Only text files, please.", "big.txt > 100"]);
  });
});

describe("summarize", () => {
  const item = (status, size, loaded = 0, total = null) => ({ status, file: file("f", size), loaded, total });
  it("counts statuses; idle and cancelled items do not take part in the fraction", () => {
    const s = summarize([item("idle", 100), item("cancelled", 100), item("success", 100), item("uploading", 100, 50, 100)]);
    expect(s.counts).toEqual({ idle: 1, queued: 0, uploading: 1, success: 1, error: 0, cancelled: 1 });
    expect(s.fraction).toBeCloseTo(150 / 200);
    expect(s.active).toBe(true);
  });
  it("is size-weighted (a big file counts more than a small one)", () => {
    expect(summarize([item("uploading", 900, 900, 900), item("uploading", 100, 0, 100)]).fraction).toBeCloseTo(0.9);
  });
  it("is null (indeterminate) while a running upload has no known total; 1 when all finished; 0 when nothing started", () => {
    expect(summarize([item("uploading", 100, 30, null)]).fraction).toBeNull();
    expect(summarize([item("success", 100), item("success", 50)]).fraction).toBe(1);
    expect(summarize([item("idle", 100)]).fraction).toBe(0);
    expect(summarize([]).fraction).toBe(0);
  });
});

/** A controllable adapter: each upload() call returns a handle the test resolves/rejects/reports on. */
function fakeAdapter() {
  const calls = [];
  return {
    calls,
    upload(f, ctx) {
      const call = { file: f, ...ctx };
      call.promise = new Promise((resolve, reject) => { call.resolve = resolve; call.reject = reject; });
      calls.push(call);
      return call.promise;
    },
  };
}

describe("createUploadQueue", () => {
  it("SELECTING never uploads: add() lists idle items and the adapter is not called until start()", () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    const { items } = q.add([file("a.txt"), file("b.txt")]);
    expect(items.map((i) => i.status)).toEqual(["idle", "idle"]);
    expect(adapter.calls).toHaveLength(0);
    q.start();
    expect(adapter.calls).toHaveLength(2);
    q.destroy();
  });
  it("autoStart is opt-in and starts immediately", () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter, autoStart: true });
    q.add([file("a.txt")]);
    expect(adapter.calls).toHaveLength(1);
    q.destroy();
  });
  it("respects concurrency: extra files wait as 'queued' and start when a slot frees up", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter, concurrency: 2 });
    q.add([file("1.txt"), file("2.txt"), file("3.txt")]);
    q.start();
    expect(q.getItems().map((i) => i.status)).toEqual(["uploading", "uploading", "queued"]);
    adapter.calls[0].resolve({ ok: 1 });
    await tick();
    expect(q.getItems().map((i) => i.status)).toEqual(["success", "uploading", "uploading"]);
    expect(adapter.calls).toHaveLength(3);
    expect(q.getItems()[0].result).toEqual({ ok: 1 });
    q.destroy();
  });
  it("progress is INDETERMINATE (fraction null) until a real total is reported, then a clamped fraction; success sets 1", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("a.txt", 100)]);
    q.start();
    expect(q.getItems()[0].fraction).toBeNull();
    adapter.calls[0].onProgress(10);
    expect(q.getItems()[0].fraction).toBeNull(); // loaded without a total: still unknown
    adapter.calls[0].onProgress(25, 100);
    expect(q.getItems()[0].fraction).toBe(0.25);
    adapter.calls[0].onProgress(500, 100);
    expect(q.getItems()[0].fraction).toBe(1); // clamped
    adapter.calls[0].resolve("done");
    await tick();
    expect(q.getItems()[0]).toMatchObject({ status: "success", fraction: 1 });
    q.destroy();
  });
  it("an adapter rejection becomes an error with the message; retry runs it again and can succeed", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("a.txt")]);
    q.start();
    adapter.calls[0].reject(new Error("Disk full"));
    await tick();
    expect(q.getItems()[0]).toMatchObject({ status: "error", error: "Disk full" });
    q.retry(q.getItems()[0].id);
    expect([q.getItems()[0].status, q.getItems()[0].error, adapter.calls.length]).toEqual(["uploading", null, 2]);
    adapter.calls[1].resolve("ok");
    await tick();
    expect(q.getItems()[0].status).toBe("success");
    q.destroy();
  });
  it("cancel() aborts the signal and ends as 'cancelled', never 'error', even if the adapter rejects with a plain Error afterwards", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("a.txt")]);
    q.start();
    const signal = adapter.calls[0].signal;
    q.cancel(q.getItems()[0].id);
    expect([signal.aborted, q.getItems()[0].status]).toEqual([true, "cancelled"]);
    adapter.calls[0].reject(new Error("socket hang up"));
    await tick();
    expect(q.getItems()[0].status).toBe("cancelled"); // a late rejection must not flip it to an error
    q.retry(q.getItems()[0].id);
    expect(q.getItems()[0].status).toBe("uploading");
    q.destroy();
  });
  it("an AbortError from the adapter is a cancellation, not an error", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("a.txt")]);
    q.start();
    adapter.calls[0].reject(new DOMException("aborted", "AbortError"));
    await tick();
    expect(q.getItems()[0].status).toBe("cancelled");
    q.destroy();
  });
  it("ignores STALE callbacks: progress or results from a cancelled/retried run never touch the new run", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("a.txt", 100)]);
    q.start();
    const first = adapter.calls[0];
    q.cancel(q.getItems()[0].id);
    q.retry(q.getItems()[0].id);
    const second = adapter.calls[1];
    first.onProgress(90, 100); // from the dead run
    first.resolve("stale result");
    await tick();
    expect(q.getItems()[0]).toMatchObject({ status: "uploading", fraction: null });
    second.onProgress(10, 100);
    expect(q.getItems()[0].fraction).toBe(0.1);
    second.resolve("fresh");
    await tick();
    expect(q.getItems()[0]).toMatchObject({ status: "success", result: "fresh" });
    q.destroy();
  });
  it("cancelling a QUEUED item dequeues it without starting it; the next queued file takes its slot", () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter, concurrency: 1 });
    q.add([file("1.txt"), file("2.txt"), file("3.txt")]);
    q.start();
    q.cancel(q.getItems()[1].id);
    expect(q.getItems().map((i) => i.status)).toEqual(["uploading", "cancelled", "queued"]);
    adapter.calls[0].resolve("x");
    return tick().then(() => {
      expect(adapter.calls.map((c) => c.file.name)).toEqual(["1.txt", "3.txt"]);
      q.destroy();
    });
  });
  it("a missing adapter and a synchronously throwing adapter produce clear errors instead of crashing", async () => {
    const none = createUploadQueue();
    none.add([file("a.txt")]);
    none.start();
    expect(none.getItems()[0]).toMatchObject({ status: "error", error: "No upload adapter is configured." });
    const throwing = createUploadQueue({ adapter: { upload() { throw new Error("boom"); } } });
    throwing.add([file("a.txt")]);
    throwing.start();
    await tick();
    expect(throwing.getItems()[0]).toMatchObject({ status: "error", error: "boom" });
    const late = createUploadQueue();
    late.setAdapter(fakeAdapter());
    late.add([file("a.txt")]);
    late.start();
    expect(late.getItems()[0].status).toBe("uploading");
    for (const q of [none, throwing, late]) q.destroy();
  });
  it("multiple: false REPLACES the current file (aborting it if uploading); a rejected replacement keeps the old one", () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter, multiple: false, accept: ".txt" });
    q.add([file("first.txt")]);
    q.start();
    const signal = adapter.calls[0].signal;
    const { rejected } = q.add([file("nope.png", 1, "image/png")]);
    expect([rejected[0].code, q.getItems().map((i) => i.file.name)]).toEqual(["type", ["first.txt"]]);
    q.add([file("second.txt")]);
    expect([q.getItems().map((i) => i.file.name), signal.aborted]).toEqual([["second.txt"], true]);
    q.destroy();
  });
  it("add() returns accepted items and rejections; limits apply across calls", () => {
    const q = createUploadQueue({ maxFiles: 2, accept: ".txt" });
    const first = q.add([file("a.txt"), file("b.png", 1, "image/png"), file("c.txt")]);
    expect([first.items.length, first.rejected.map((r) => r.code)]).toEqual([2, ["type"]]);
    expect(q.add([file("d.txt")]).rejected[0].code).toBe("too-many");
    q.destroy();
  });
  it("remove() aborts a running upload and forgets the item; clear() drops finished ones by default or by predicate", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    q.add([file("1.txt"), file("2.txt"), file("3.txt")]);
    q.start();
    const [first] = q.getItems();
    q.remove(first.id);
    expect([adapter.calls[0].signal.aborted, q.getItems().length]).toEqual([true, 2]);
    adapter.calls[1].resolve("ok");
    await tick();
    q.clear();
    expect(q.getItems().map((i) => i.file.name)).toEqual(["3.txt"]);
    q.clear(() => true);
    expect(q.getItems()).toEqual([]);
    q.destroy();
  });
  it("subscribers are notified on every change and can unsubscribe; snapshots are copies", () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter });
    const listener = vi.fn();
    const off = q.subscribe(listener);
    q.add([file("a.txt")]);
    expect(listener).toHaveBeenCalled();
    expect(listener.mock.calls.at(-1)[0][0].status).toBe("idle");
    const copy = q.getItems();
    copy[0].status = "hacked";
    expect(q.getItems()[0].status).toBe("idle");
    off();
    listener.mockClear();
    q.start();
    expect(listener).not.toHaveBeenCalled();
    q.destroy();
  });
  it("summary() reflects the queue; configure() can change concurrency; destroy() aborts everything and silences callbacks", async () => {
    const adapter = fakeAdapter();
    const q = createUploadQueue({ adapter, concurrency: 1 });
    q.add([file("1.txt", 100), file("2.txt", 100)]);
    q.start();
    expect(q.summary().counts).toMatchObject({ uploading: 1, queued: 1 });
    q.configure({ concurrency: 2 });
    expect(q.getItems().map((i) => i.status)).toEqual(["uploading", "uploading"]);
    const listener = vi.fn();
    q.subscribe(listener);
    q.destroy();
    expect(adapter.calls.every((c) => c.signal.aborted)).toBe(true);
    adapter.calls[0].resolve("late");
    await tick();
    expect(listener).not.toHaveBeenCalled();
  });
});
