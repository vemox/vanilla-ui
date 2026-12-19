import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DropZone, FileInput, FileList, Uploader, describeStatus, validateForm } from "../src/index.js";
import { __resetAnimationsForTests, setAnimationsEnabled } from "../src/animation/animate-children.js";

const mount = (el) => document.body.appendChild(el);
const tick = () => new Promise((r) => setTimeout(r, 0));
const file = (name, size = 10, type = "text/plain", lastModified = 1000) => new File([new Uint8Array(size)], name, { type, lastModified });
const setFiles = (input, files) => { Object.defineProperty(input, "files", { value: files, configurable: true, writable: true }); input.dispatchEvent(new Event("change", { bubbles: true })); };
const dragEvent = (type, types = ["Files"], extra = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); e.dataTransfer = { types, ...extra }; return e; };
const dropWith = (files, extra = {}) => dragEvent("drop", ["Files"], { files, items: files.map((f) => ({ kind: "file", getAsFile: () => f, webkitGetAsEntry: () => ({ isDirectory: false, name: f.name }) })), ...extra });

let revoked;
beforeEach(() => {
  setAnimationsEnabled(false);
  revoked = [];
  URL.createObjectURL = vi.fn(() => `blob:fake-${Math.random().toString(36).slice(2)}`);
  URL.revokeObjectURL = vi.fn((u) => revoked.push(u));
  globalThis.DataTransfer = class { constructor() { const list = []; this.items = { add: (f) => list.push(f) }; Object.defineProperty(this, "files", { get: () => list }); } };
});
afterEach(() => {
  for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.();
  document.body.replaceChildren();
  __resetAnimationsForTests();
  delete globalThis.DataTransfer;
});

describe("DropZone", () => {
  it("wraps a visually hidden REAL file input in a label (keyboard and screen readers work natively); accept, multiple and the hint are applied", () => {
    const z = mount(DropZone({ accept: [".png", "image/jpeg"], maxSize: 2 * 1024 * 1024 }));
    expect([z.zone.tagName, z.input.type, z.input.className.includes("ui:sr-only"), z.input.closest("label") === z.zone, z.zone.htmlFor === z.input.id]).toEqual(["LABEL", "file", true, true, true]);
    expect([z.input.getAttribute("accept"), z.input.multiple, z.input.getAttribute("aria-describedby") === z.querySelector("[id$=-hint]").id]).toEqual([".png,image/jpeg", true, true]);
    expect(z.textContent).toContain("Accepted: .png, image/jpeg, up to 2 MB each");
    const click = vi.spyOn(z.input, "click");
    z.open();
    expect(click).toHaveBeenCalled();
  });
  it("picking files validates them: onFiles gets the accepted ones, the status says how many were added, each rejection is an alert with its reason", () => {
    const onFiles = vi.fn();
    const z = mount(DropZone({ accept: ".txt", maxSize: 100, onFiles }));
    setFiles(z.input, [file("ok.txt"), file("bad.png", 5, "image/png"), file("big.txt", 500)]);
    expect(onFiles.mock.calls[0][0].map((f) => f.name)).toEqual(["ok.txt"]);
    expect(z.querySelector("[role=status]").textContent).toBe("Added 1 file.");
    const alert = z.querySelector("[role=alert]");
    expect([alert.hidden, alert.textContent]).toContain(false);
    expect(alert.textContent).toContain("2 files were not added:");
    expect(alert.textContent).toContain('"bad.png" is not an accepted file type.');
    expect(alert.textContent).toContain('"big.txt" is too large (maximum 100 B).');
  });
  it("resets the input value after each pick so choosing the same file again fires change again; the alert clears after a clean pick", () => {
    const z = mount(DropZone({ accept: ".txt", onFiles: () => {} }));
    setFiles(z.input, [file("x.png", 1, "image/png")]);
    expect(z.querySelector("[role=alert]").hidden).toBe(false);
    setFiles(z.input, [file("y.txt")]);
    expect([z.querySelector("[role=alert]").hidden, z.input.value]).toEqual([true, ""]);
  });
  it("duplicates are checked against `existing`; delegated handleFiles receives the RAW files and its result drives the feedback", () => {
    const held = file("a.txt", 10, "text/plain", 5);
    const z = mount(DropZone({ existing: () => [held], onFiles: () => {} }));
    setFiles(z.input, [file("a.txt", 10, "text/plain", 5)]);
    expect(z.querySelector("[role=alert]").textContent).toContain('"a.txt" has already been added.');
    const handleFiles = vi.fn(() => ({ addedCount: 2, rejected: [{ message: "Queue says no." }] }));
    const d = mount(DropZone({ handleFiles, accept: ".nothing" }));
    setFiles(d.input, [file("1.txt"), file("2.txt")]);
    expect(handleFiles.mock.calls[0][0]).toHaveLength(2); // not pre-validated: the queue owns the rules
    expect([d.querySelector("[role=status]").textContent, d.querySelector("[role=alert]").textContent]).toEqual(["Added 2 files.", "1 file was not added:Queue says no."]);
  });
  it("highlights only for drags that carry FILES, with a depth counter so entering children does not flicker", () => {
    const z = mount(DropZone({ onFiles: () => {} }));
    const text = dragEvent("dragenter", ["text/plain"]);
    z.zone.dispatchEvent(text);
    expect([z.zone.dataset.dragOver, text.defaultPrevented]).toEqual(["false", false]);
    const enter = dragEvent("dragenter");
    z.zone.dispatchEvent(enter);
    z.zone.dispatchEvent(dragEvent("dragenter")); // a child element: second enter
    expect([z.zone.dataset.dragOver, enter.defaultPrevented]).toEqual(["true", true]);
    z.zone.dispatchEvent(dragEvent("dragleave"));
    expect(z.zone.dataset.dragOver).toBe("true"); // still inside the zone
    z.zone.dispatchEvent(dragEvent("dragleave"));
    expect(z.zone.dataset.dragOver).toBe("false");
  });
  it("dragover and drop are prevented (otherwise the browser navigates to the file); a drop delivers the files and clears the highlight", () => {
    const onFiles = vi.fn();
    const z = mount(DropZone({ onFiles }));
    const over = dragEvent("dragover");
    z.zone.dispatchEvent(over);
    expect([over.defaultPrevented, over.dataTransfer.dropEffect]).toEqual([true, "copy"]);
    z.zone.dispatchEvent(dragEvent("dragenter"));
    const drop = dropWith([file("a.txt"), file("b.txt")]);
    z.zone.dispatchEvent(drop);
    expect([drop.defaultPrevented, z.zone.dataset.dragOver, onFiles.mock.calls[0][0].map((f) => f.name)]).toEqual([true, "false", ["a.txt", "b.txt"]]);
    const ignored = dragEvent("drop", ["text/plain"]);
    z.zone.dispatchEvent(ignored);
    expect([ignored.defaultPrevented, onFiles.mock.calls.length]).toEqual([false, 1]);
  });
  it("rejects dropped FOLDERS with a clear message while still accepting the files dropped with them", () => {
    const onFiles = vi.fn();
    const z = mount(DropZone({ onFiles }));
    const f = file("a.txt");
    z.zone.dispatchEvent(dragEvent("drop", ["Files"], { items: [{ kind: "file", getAsFile: () => f, webkitGetAsEntry: () => ({ isDirectory: false }) }, { kind: "file", getAsFile: () => null, webkitGetAsEntry: () => ({ isDirectory: true, name: "photos" }) }] }));
    expect(onFiles.mock.calls[0][0]).toEqual([f]);
    expect(z.querySelector("[role=alert]").textContent).toContain('"photos" is a folder: folders cannot be uploaded.');
  });
  it("a disabled zone ignores drags and drops and disables the input; update() re-applies options", () => {
    const onFiles = vi.fn();
    const z = mount(DropZone({ disabled: true, onFiles }));
    z.zone.dispatchEvent(dragEvent("dragenter"));
    z.zone.dispatchEvent(dropWith([file("a.txt")]));
    expect([z.input.disabled, z.zone.dataset.dragOver, onFiles.mock.calls.length]).toEqual([true, "false", 0]);
    z.update({ disabled: false, multiple: false, accept: ".csv" });
    expect([z.input.disabled, z.input.multiple, z.input.getAttribute("accept")]).toEqual([false, false, ".csv"]);
  });
});

describe("describeStatus", () => {
  it("describes every state; progress shows a percentage only when a fraction is known", () => {
    expect([
      describeStatus({ status: "idle" }), describeStatus({ status: "queued" }), describeStatus({ status: "uploading", fraction: null }), describeStatus({ status: "uploading", fraction: 0.426 }),
      describeStatus({ status: "success" }), describeStatus({ status: "error", error: "Disk full" }), describeStatus({ status: "error" }), describeStatus({ status: "cancelled" }),
    ]).toEqual(["Ready to upload", "Waiting…", "Uploading…", "Uploading… 43%", "Uploaded", "Failed: Disk full", "Failed: Upload failed.", "Cancelled"]);
  });
});

describe("FileList", () => {
  const item = (name, status = "idle", extra = {}) => ({ id: `id-${name}`, file: file(name, 2048, name.endsWith(".png") ? "image/png" : "application/pdf"), status, fraction: null, error: null, ...extra });
  const visibleButtons = (li) => [...li.querySelectorAll("button")].filter((b) => !b.hidden).map((b) => b.getAttribute("aria-label"));
  it("renders a labelled list of cards with name, size and status; buttons are named per file", () => {
    const l = mount(FileList({ items: [item("report.pdf")], label: "Chosen files" }));
    const li = l.querySelector("li");
    expect([l.getAttribute("aria-label"), li.textContent.includes("report.pdf"), li.textContent.includes("2.0 KB"), li.querySelector("[data-status-text]").textContent, li.querySelector("span").textContent]).toEqual(["Chosen files", true, true, "Ready to upload", "PDF"]);
    expect(visibleButtons(li)).toEqual(["Remove report.pdf"]);
  });
  it("shows only the actions that make sense per state, and the progress bar only while uploading (determinate or indeterminate)", () => {
    const l = mount(FileList({ items: [] }));
    const expectations = { idle: ["Remove a.pdf"], queued: ["Cancel upload of a.pdf", "Remove a.pdf"], uploading: ["Cancel upload of a.pdf"], success: ["Remove a.pdf"], error: ["Retry upload of a.pdf", "Remove a.pdf"], cancelled: ["Retry upload of a.pdf", "Remove a.pdf"] };
    for (const [status, labels] of Object.entries(expectations)) {
      l.setItems([item("a.pdf", status, { fraction: status === "uploading" ? 0.4 : null })]);
      const li = l.querySelector("li");
      expect(visibleButtons(li).sort(), status).toEqual([...labels].sort());
      expect(li.querySelector("[data-vui=progress]").hidden, status).toBe(status !== "uploading"); // the ProgressBar ROOT is what gets hidden
    }
    l.setItems([item("a.pdf", "uploading", { fraction: 0.4 })]);
    expect(l.querySelector("[role=progressbar]").getAttribute("aria-valuenow")).toBe("40");
    l.setItems([item("a.pdf", "uploading", { fraction: null })]);
    expect(l.querySelector("[role=progressbar]").hasAttribute("aria-valuenow")).toBe(false);
  });
  it("updates cards IN PLACE: the same <li> and buttons survive progress updates (focus is kept) and the list follows the new order", () => {
    const l = mount(FileList({ items: [item("a.pdf", "uploading", { fraction: 0.1 }), item("b.pdf", "idle")] }));
    const [liA, liB] = [...l.querySelectorAll("li")];
    const cancel = liA.querySelector("[data-action=cancel]");
    cancel.focus();
    l.setItems([item("a.pdf", "uploading", { fraction: 0.6 }), item("b.pdf", "idle")]);
    expect([l.querySelector("li") === liA, liA.querySelector("[data-action=cancel]") === cancel, document.activeElement === cancel, liA.querySelector("[data-status-text]").textContent]).toEqual([true, true, true, "Uploading… 60%"]);
    l.setItems([item("b.pdf", "idle"), item("a.pdf", "uploading", { fraction: 0.6 })]);
    expect([...l.querySelectorAll("li")].map((li) => li.dataset.fileId)).toEqual(["id-b.pdf", "id-a.pdf"]);
    expect(l.querySelectorAll("li")[0]).toBe(liB);
  });
  it("calls onRemove / onCancel / onRetry with the item", () => {
    const [onRemove, onCancel, onRetry] = [vi.fn(), vi.fn(), vi.fn()];
    const l = mount(FileList({ items: [item("a.pdf", "error", { error: "x" })], onRemove, onCancel, onRetry }));
    l.querySelector("[data-action=retry]").click();
    l.querySelector("[data-action=remove]").click();
    l.setItems([item("a.pdf", "uploading")]);
    l.querySelector("[data-action=cancel]").click();
    expect([onRetry.mock.calls[0][0].id, onRemove.mock.calls[0][0].id, onCancel.mock.calls[0][0].id]).toEqual(["id-a.pdf", "id-a.pdf", "id-a.pdf"]);
  });
  it("image files get a decorative thumbnail from an object URL, and the URL is REVOKED when the card is removed or the list destroyed", () => {
    const l = mount(FileList({ items: [item("pic.png"), item("doc.pdf")] }));
    const img = l.querySelector("img[data-preview]");
    expect([img.getAttribute("alt"), img.src.startsWith("blob:"), URL.createObjectURL.mock.calls.length]).toEqual(["", true, 1]);
    l.setItems([item("doc.pdf")]);
    expect(revoked).toHaveLength(1);
    l.setItems([item("doc.pdf"), item("pic.png")]);
    l.destroy();
    expect(revoked).toHaveLength(2);
    const noPreview = mount(FileList({ items: [item("pic.png")], previews: false }));
    expect(noPreview.querySelector("img")).toBeNull();
  });
});

describe("FileInput", () => {
  const input = (o = {}) => mount(FileInput({ label: "Resume", name: "resume", ...o }));
  it("is a labelled NATIVE file input with a name (so a plain form submits it); accept and multiple are applied", () => {
    const f = input({ accept: [".pdf"], multiple: true, description: "PDF only" });
    expect([f.control.type, f.control.name, f.control.getAttribute("accept"), f.control.multiple, f.querySelector("label").htmlFor === f.control.id]).toEqual(["file", "resume", ".pdf", true, true]);
    expect(f.control.getAttribute("aria-describedby")).toBeTruthy();
  });
  it("rejects invalid picks with a message, rewrites the native input's files to the ACCEPTED ones only, and reports them through onChange", () => {
    const onChange = vi.fn();
    const f = input({ accept: ".pdf", maxSize: 100, multiple: true, onChange });
    setFiles(f.control, [file("cv.pdf", 50, "application/pdf"), file("notes.txt", 5)]);
    expect([f.control.files.map((x) => x.name), onChange.mock.calls[0][0].map((x) => x.name)]).toEqual([["cv.pdf"], ["cv.pdf"]]);
    expect(document.getElementById(f.control.getAttribute("aria-describedby").split(" ").at(-1)).textContent).toBe('"notes.txt" is not an accepted file type.');
    expect(f.control.getAttribute("aria-invalid")).toBe("true");
    setFiles(f.control, [file("cv.pdf", 50, "application/pdf")]);
    expect(f.control.hasAttribute("aria-invalid")).toBe(false);
  });
  it("single-file mode accepts only one; required validates; setError/clearError/reset; works with validateForm", () => {
    const f = input({ required: true });
    expect(f.validate()).toBe(false);
    expect(document.getElementById(f.control.getAttribute("aria-describedby")).textContent).toBe("Choose a file.");
    setFiles(f.control, [file("a.txt"), file("b.txt")]);
    expect(f.getFiles().map((x) => x.name)).toEqual(["a.txt"]);
    f.setError("Virus detected");
    expect(f.isValid()).toBe(false);
    f.clearError();
    expect(f.isValid()).toBe(true);
    const form = mount(document.createElement("form"));
    const g = FileInput({ label: "Doc", required: true });
    form.append(g);
    expect(validateForm(form).invalid).toEqual([g]);
  });
});

describe("Uploader", () => {
  const fakeAdapter = () => { const calls = []; return { calls, upload(f, ctx) { const call = { file: f, ...ctx }; call.promise = new Promise((res, rej) => { call.resolve = res; call.reject = rej; }); calls.push(call); return call.promise; } }; };
  const up = (o = {}) => { const adapter = fakeAdapter(); return { adapter, u: mount(Uploader({ adapter, ...o })) }; };
  const cards = (u) => [...u.querySelectorAll("[data-file-id]")];
  const button = (u, text) => [...u.querySelectorAll("button")].find((b) => !b.hidden && b.textContent === text);
  it("selecting files LISTS them and uploads NOTHING; the footer offers 'Upload N files'", () => {
    const { adapter, u } = up();
    setFiles(u.dropZone.input, [file("a.txt"), file("b.txt")]);
    expect([cards(u).length, adapter.calls.length, cards(u)[0].dataset.status, button(u, "Upload 2 files") !== undefined]).toEqual([2, 0, "idle", true]);
    expect(u.querySelector("[aria-label='Overall upload progress']").closest("[data-vui=progress]").hidden).toBe(true);
  });
  it("Upload starts the queue; real progress drives the card and the overall bar; success is announced and counted", async () => {
    const onSuccess = vi.fn();
    const { adapter, u } = up({ onSuccess });
    setFiles(u.dropZone.input, [file("a.txt", 100)]);
    button(u, "Upload 1 file").click();
    expect(adapter.calls).toHaveLength(1);
    adapter.calls[0].onProgress(25, 100);
    expect([cards(u)[0].querySelector("[role=progressbar]").getAttribute("aria-valuenow"), u.querySelector("[aria-label='Overall upload progress']").getAttribute("aria-valuenow")]).toEqual(["25", "25"]);
    adapter.calls[0].resolve({ ok: true });
    await tick();
    expect([cards(u)[0].dataset.status, u.textContent.includes("1 of 1 uploaded"), onSuccess.mock.calls.length, u.querySelector("[role=status].ui\\:sr-only").textContent]).toEqual(["success", true, 1, "a.txt uploaded"]);
    expect(button(u, "Upload 1 file")).toBeUndefined();
  });
  it("a failure shows the message with Retry, is announced, and Retry succeeds; Clear finished empties the list", async () => {
    const onError = vi.fn();
    const { adapter, u } = up({ onError });
    setFiles(u.dropZone.input, [file("a.txt")]);
    button(u, "Upload 1 file").click();
    adapter.calls[0].reject(new Error("Server said no"));
    await tick();
    expect([cards(u)[0].querySelector("[data-status-text]").textContent, u.textContent.includes("1 failed"), onError.mock.calls.length, u.querySelector("[role=status].ui\\:sr-only").textContent]).toEqual(["Failed: Server said no", true, 1, "a.txt failed: Server said no"]);
    u.querySelector("[data-action=retry]").click();
    adapter.calls[1].resolve("ok");
    await tick();
    expect(cards(u)[0].dataset.status).toBe("success");
    button(u, "Clear finished").click();
    expect(cards(u)).toHaveLength(0);
  });
  it("Cancel aborts the request and the card ends 'Cancelled'; Remove drops idle items; rejections from the queue's rules are shown", async () => {
    const { adapter, u } = up({ accept: ".txt" });
    setFiles(u.dropZone.input, [file("a.txt"), file("img.png", 5, "image/png")]);
    expect(u.dropZone.querySelector("[role=alert]").textContent).toContain('"img.png" is not an accepted file type.');
    button(u, "Upload 1 file").click();
    u.querySelector("[data-action=cancel]").click();
    expect([adapter.calls[0].signal.aborted, cards(u)[0].querySelector("[data-status-text]").textContent]).toEqual([true, "Cancelled"]);
    adapter.calls[0].reject(new Error("socket hang up"));
    await tick();
    expect(cards(u)[0].dataset.status).toBe("cancelled");
    u.querySelector("[data-action=remove]").click();
    expect(cards(u)).toHaveLength(0);
  });
  it("autoUpload starts immediately; multiple: false replaces the file; destroy aborts running uploads", () => {
    const { adapter, u } = up({ autoUpload: true, multiple: false });
    setFiles(u.dropZone.input, [file("first.txt")]);
    expect(adapter.calls).toHaveLength(1);
    setFiles(u.dropZone.input, [file("second.txt")]);
    expect([cards(u).length, adapter.calls[0].signal.aborted, adapter.calls.length]).toEqual([1, true, 2]);
    u.destroy();
    expect(adapter.calls[1].signal.aborted).toBe(true);
  });
});
