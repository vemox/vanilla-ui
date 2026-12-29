import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleOf, gotoComponent, newPage, setTheme, start } from "./helpers.js";
import { startUploadServer } from "./upload-server.js";

let env;
let api;
beforeAll(async () => { env = await start(); api = await startUploadServer(); });
afterAll(async () => { await api.close(); await env.stop(); });

const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const MB = 1024 * 1024;
const CARDS = '#sandbox [data-file-id]:not([aria-hidden="true"])';

const open = async (options) => {
  const page = await newPage(env.browser, options);
  await gotoComponent(page, env, "Uploader");
  await page.evaluate(() => { document.querySelector("main").append(Object.assign(document.createElement("div"), { id: "sandbox" })); });
  return page;
};
/** Mount an Uploader wired to the REAL xhr adapter pointing at the local test server. */
const mountUploader = (page, path, options = {}) => page.evaluate(({ base, path, options }) => {
  const adapter = window.vui.createXhrAdapter({ url: base + path });
  document.querySelector("#sandbox").append(window.vui.Uploader({ adapter, label: "Test files", ...options }));
}, { base: api.url, path, options });
/** Drop real File objects through real DragEvent/DataTransfer instances. */
const dropFiles = (page, specs) => page.evaluate((specs) => {
  const transfer = new DataTransfer();
  for (const spec of specs) transfer.items.add(new File([new Uint8Array(spec.size)], spec.name, { type: spec.type ?? "", lastModified: spec.lastModified ?? Date.now() }));
  const zone = document.querySelector("#sandbox [data-vui=drop-zone] label");
  for (const type of ["dragenter", "dragover", "drop"]) zone.dispatchEvent(new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }));
}, specs);
const shot = async (page, name) => {
  await page.evaluate(() => document.querySelector("#sandbox").scrollIntoView({ block: "center" }));
  await page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 4000 });
  await page.screenshot({ path: `/tmp/shots/${name}.png` });
};
const status = (page, name) => page.locator(`#sandbox [data-file-id]:has-text("${name}") [data-status-text]`);
const uploadButton = (page) => page.locator("#sandbox").getByRole("button", { name: /^Upload \d+ files?$/ });

describe("selecting is not uploading", () => {
  it("the picker and a drop only LIST files; the server receives nothing until Upload is pressed", async () => {
    const before = api.stats.requests.length;
    const page = await open();
    await mountUploader(page, "/upload");
    await page.locator("#sandbox input[type=file]").setInputFiles([{ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hello") }, { name: "b.txt", mimeType: "text/plain", buffer: Buffer.from("world!") }]);
    await dropFiles(page, [{ name: "c.txt", size: 10 }]);
    await page.waitForTimeout(600);
    expect(await page.locator(CARDS).count()).toBe(3);
    expect(await status(page, "a.txt").innerText()).toBe("Ready to upload");
    expect(await uploadButton(page).innerText()).toBe("Upload 3 files");
    expect(api.stats.requests.length).toBe(before);
    expect(page.problems).toEqual([]);
  });
});

describe("real uploads over HTTP", () => {
  it("shows REAL, increasing progress while the server reads the body, then success; the server received every byte", async () => {
    const size = 24 * MB;
    const page = await open();
    await mountUploader(page, "/upload?delay=4");
    await dropFiles(page, [{ name: "big.bin", size, type: "application/octet-stream" }]);
    await page.evaluate(() => {
      window.__samples = [];
      window.__timer = setInterval(() => window.__samples.push(document.querySelector("#sandbox [data-file-id] [role=progressbar]")?.getAttribute("aria-valuenow") ?? null), 25);
    });
    await uploadButton(page).click();
    await page.waitForFunction(() => document.querySelector("#sandbox [data-file-id] [data-status-text]")?.textContent === "Uploaded", null, { timeout: 30000 });
    const samples = (await page.evaluate(() => { clearInterval(window.__timer); return window.__samples; })).filter((v) => v !== null).map(Number);
    expect(samples.filter((v) => v > 0 && v < 100).length).toBeGreaterThanOrEqual(3); // genuinely observed mid-upload values, not a jump from 0 to 100
    expect(samples).toEqual([...samples].sort((a, b) => a - b)); // never goes backwards
    const record = api.stats.requests.findLast((r) => r.path === "/upload");
    expect([record.completed, record.received >= size, record.contentType.startsWith("multipart/form-data; boundary=")]).toEqual([true, true, true]);
    expect(record.head).toContain('filename="big.bin"');
    expect(await page.locator("#sandbox").innerText()).toContain("1 of 1 uploaded");
    expect(await page.locator("#sandbox .ui\\:sr-only[aria-live]").innerText()).toBe("big.bin uploaded");
    await page.getByRole("button", { name: "Clear finished" }).click();
    await page.waitForFunction(() => document.querySelectorAll('#sandbox [data-file-id]:not([aria-hidden="true"])').length === 0);
    expect(page.problems).toEqual([]);
  });

  it("a server error is shown with the server's own message, and Retry succeeds the second time", async () => {
    const page = await open();
    await mountUploader(page, "/fail-once?key=retry");
    await dropFiles(page, [{ name: "doc.txt", size: 2000, type: "text/plain" }]);
    await uploadButton(page).click();
    await page.waitForFunction(() => document.querySelector("#sandbox [data-status-text]")?.textContent.startsWith("Failed"));
    expect(await status(page, "doc.txt").innerText()).toBe("Failed: Upload failed (HTTP 500 Internal Server Error): Disk full.");
    expect(await page.locator("#sandbox").innerText()).toContain("1 failed");
    await shot(page, "upload-error");
    await page.getByRole("button", { name: "Retry upload of doc.txt" }).click();
    await page.waitForFunction(() => document.querySelector("#sandbox [data-status-text]")?.textContent === "Uploaded");
    expect(api.stats.requests.filter((r) => r.path === "/fail-once" && r.key === "retry")).toHaveLength(2);
    expect(page.problems.filter((p) => !/500/.test(p))).toEqual([]); // Chromium logs the failed request itself; nothing else
  });

  it("cancelling mid-upload really aborts the connection (the server sees it) and the item ends as Cancelled, not Failed", async () => {
    const page = await open();
    await mountUploader(page, "/upload?delay=25");
    await dropFiles(page, [{ name: "slow.bin", size: 30 * MB, type: "application/octet-stream" }]);
    await uploadButton(page).click();
    await page.waitForFunction(() => Number(document.querySelector("#sandbox [data-file-id] [role=progressbar]")?.getAttribute("aria-valuenow") ?? 0) > 0, null, { timeout: 20000 });
    const abortedBefore = api.stats.aborted;
    await page.getByRole("button", { name: "Cancel upload of slow.bin" }).click();
    expect(await status(page, "slow.bin").innerText()).toBe("Cancelled");
    await expect.poll(() => api.stats.aborted, { timeout: 5000 }).toBeGreaterThan(abortedBefore);
    await page.waitForTimeout(300);
    expect(await status(page, "slow.bin").innerText()).toBe("Cancelled"); // a late rejection must not flip it to Failed
    await shot(page, "upload-cancelled");
    expect(page.problems).toEqual([]);
  });

  it("a raw (presigned-style PUT) upload sends the file itself as the body", async () => {
    const page = await open();
    const sent = await page.evaluate(async ({ base }) => {
      const adapter = window.vui.createXhrAdapter({ url: base + "/upload", method: "PUT", body: "raw" });
      return adapter.upload(new File([new Uint8Array(5000)], "raw.png", { type: "image/png" }), { signal: new AbortController().signal, onProgress() {} });
    }, { base: api.url });
    expect(sent).toMatchObject({ ok: true, received: 5000 });
    const record = api.stats.requests.findLast((r) => r.method === "PUT");
    expect(record.contentType).toBe("image/png");
  });
});

describe("drag and drop, the picker and the keyboard", () => {
  it("dragging files over the zone highlights it and leaving removes it; dropping disallowed files explains exactly why", async () => {
    const page = await open();
    await mountUploader(page, "/upload", { accept: [".png"], maxSize: 1000 });
    const zone = page.locator("#sandbox [data-vui=drop-zone] label");
    await page.evaluate(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["x"], "a.png", { type: "image/png" }));
      window.__transfer = transfer;
      document.querySelector("#sandbox [data-vui=drop-zone] label").dispatchEvent(new DragEvent("dragenter", { dataTransfer: transfer, bubbles: true, cancelable: true }));
    });
    expect(await zone.getAttribute("data-drag-over")).toBe("true");
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#sandbox [data-vui=drop-zone] label")).borderTopColor === "rgb(31, 82, 230)"); // primary, once the colour transition ran
    await shot(page, "dropzone-over");
    await page.evaluate(() => document.querySelector("#sandbox [data-vui=drop-zone] label").dispatchEvent(new DragEvent("dragleave", { dataTransfer: window.__transfer, bubbles: true, cancelable: true })));
    expect(await zone.getAttribute("data-drag-over")).toBe("false");
    await dropFiles(page, [{ name: "virus.exe", size: 10 }, { name: "huge.png", size: 5000, type: "image/png" }, { name: "ok.png", size: 10, type: "image/png" }]);
    const alert = page.locator("#sandbox [role=alert]");
    expect(await alert.innerText()).toContain("2 files were not added:");
    expect(await alert.innerText()).toContain('"virus.exe" is not an accepted file type');
    expect(await alert.innerText()).toContain('"huge.png" is too large');
    expect(await page.locator(CARDS).count()).toBe(1);
    await shot(page, "dropzone-rejected");
  });

  it("a drag that carries text (not files) neither highlights nor is swallowed", async () => {
    const page = await open();
    await mountUploader(page, "/upload");
    const result = await page.evaluate(() => {
      const transfer = new DataTransfer();
      transfer.setData("text/plain", "hello");
      const zone = document.querySelector("#sandbox [data-vui=drop-zone] label");
      const enter = new DragEvent("dragenter", { dataTransfer: transfer, bubbles: true, cancelable: true });
      zone.dispatchEvent(enter);
      const drop = new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true });
      zone.dispatchEvent(drop);
      return { over: zone.dataset.dragOver, enterPrevented: enter.defaultPrevented, dropPrevented: drop.defaultPrevented };
    });
    expect(result).toEqual({ over: "false", enterPrevented: false, dropPrevented: false });
  });

  it("keyboard: the zone is reachable with Tab, shows a focus ring, and Enter opens the real file chooser", async () => {
    const page = await open();
    await mountUploader(page, "/upload");
    const input = page.locator("#sandbox input[type=file]");
    // Playwright enables file-chooser interception asynchronously after a listener is registered; pressing Enter in the same tick can open a real
    // (invisible) dialog that is never reported (7/12 flaky in isolation, 12/12 with this). A harness race, not a component bug.
    const chooserPromise = page.waitForEvent("filechooser");
    await page.waitForTimeout(250);
    await input.focus();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#sandbox [data-vui=drop-zone] label")).outlineStyle === "solid");
    await page.keyboard.press("Enter");
    const chooser = await chooserPromise;
    expect(chooser.isMultiple()).toBe(true);
    await chooser.setFiles([{ name: "kbd.txt", mimeType: "text/plain", buffer: Buffer.from("via keyboard") }]);
    await page.waitForSelector(CARDS);
    expect(await page.locator(CARDS).innerText()).toContain("kbd.txt");
  });

  it("adding the SAME file again (same name, size and modified time) reports a duplicate instead of listing it twice", async () => {
    const page = await open();
    await mountUploader(page, "/upload");
    const same = [{ name: "same.txt", size: 50, type: "text/plain", lastModified: 1700000000000 }];
    await dropFiles(page, same);
    await dropFiles(page, same);
    expect(await page.locator(CARDS).count()).toBe(1);
    expect(await page.locator("#sandbox [role=alert]").innerText()).toContain('"same.txt" has already been added.');
    await dropFiles(page, [{ name: "same.txt", size: 51, type: "text/plain", lastModified: 1700000000000 }]);
    expect(await page.locator(CARDS).count()).toBe(2);
  });
});

describe("previews, actions and forms", () => {
  it("only the actions that make sense for each state are actually VISIBLE, and idle cards show no progress bar (regression: [hidden] vs display utilities)", async () => {
    const page = await open();
    await mountUploader(page, "/fail-once?key=visibility");
    await dropFiles(page, [{ name: "a.txt", size: 100, type: "text/plain" }]);
    const visible = async () => (await page.locator("#sandbox [data-file-id]").first().getByRole("button").evaluateAll((bs) => bs.filter((b) => b.offsetParent !== null).map((b) => b.getAttribute("aria-label")))).sort();
    expect(await visible()).toEqual(["Remove a.txt"]);
    expect(await page.locator("#sandbox [data-file-id] [role=progressbar]").isVisible()).toBe(false);
    await uploadButton(page).click();
    await page.waitForFunction(() => document.querySelector("#sandbox [data-status-text]")?.textContent.startsWith("Failed"));
    expect(await visible()).toEqual(["Remove a.txt", "Retry upload of a.txt"]);
  });

  it("images get a real decoded thumbnail; removing the card revokes the object URL", async () => {
    const page = await open();
    await mountUploader(page, "/upload");
    await page.evaluate(() => { window.__revoked = 0; const original = URL.revokeObjectURL.bind(URL); URL.revokeObjectURL = (u) => { window.__revoked += 1; original(u); }; });
    await page.locator("#sandbox input[type=file]").setInputFiles([{ name: "dot.png", mimeType: "image/png", buffer: PNG_1X1 }]);
    await page.waitForSelector("#sandbox img[data-preview]");
    await page.waitForFunction(() => document.querySelector("#sandbox img[data-preview]").naturalWidth === 1);
    expect(await page.locator("#sandbox img[data-preview]").getAttribute("src")).toMatch(/^blob:/);
    await page.getByRole("button", { name: "Remove dot.png" }).click();
    await page.waitForFunction(() => window.__revoked >= 1);
  });

  it("FileInput is a native input in a plain form: FormData carries exactly the ACCEPTED file, and a rejected pick is cleared from the form", async () => {
    const page = await open();
    await page.evaluate(() => {
      const form = document.createElement("form");
      form.id = "cvform";
      form.append(window.vui.FileInput({ label: "Resume", name: "resume", accept: [".pdf"], maxSize: 1000 }));
      document.querySelector("#sandbox").append(form);
    });
    const input = page.locator("#cvform input[type=file]");
    await input.setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(500, 1) });
    const upload = () => page.evaluate(async ({ base }) => (await fetch(base + "/upload", { method: "POST", body: new FormData(document.querySelector("#cvform")) })).json(), { base: api.url });
    expect(await upload()).toMatchObject({ ok: true, filename: "cv.pdf" });
    await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a pdf") });
    expect(await page.locator("#cvform [aria-live]").innerText()).toContain('"notes.txt" is not an accepted file type');
    expect(await input.evaluate((el) => el.files.length)).toBe(0); // the rejected file is no longer part of the form
    expect((await upload()).filename).toBe(""); // an empty file part: nothing was submitted
  });
});

describe("layout and the file examples", () => {
  it("at phone width the uploader fits the page without horizontal overflow, and a long file name is truncated", async () => {
    const page = await open({ viewport: { width: 375, height: 800 } });
    await mountUploader(page, "/upload");
    await dropFiles(page, [{ name: "a-very-long-file-name-that-should-never-break-the-layout-of-the-card-when-shown-on-a-phone.pdf", size: 3 * MB, type: "application/pdf" }]);
    await page.waitForSelector(CARDS);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await shot(page, "uploader-mobile");
  });

  it("dark theme: the zone and cards stay readable", async () => {
    const page = await open();
    await setTheme(page, "dark");
    await mountUploader(page, "/upload");
    await dropFiles(page, [{ name: "notes.pdf", size: 1234, type: "application/pdf" }, { name: "pic.png", size: 99, type: "image/png" }]);
    await page.waitForSelector(CARDS);
    await shot(page, "uploader-dark");
  });

  it("the file examples render without console problems; the form example validates through validateForm", async () => {
    const page = await newPage(env.browser);
    for (const name of ["FileList", "Uploader"]) {
      await gotoComponent(page, env, name);
      expect(await page.locator(".dk-example__stage[data-demo=example]").count()).toBe(1);
    }
    await gotoComponent(page, env, "FileInput");
    const ex = exampleOf(page, "File input in a plain HTML form");
    await ex.getByRole("button", { name: "Submit" }).click();
    expect(await ex.locator("[aria-live=polite]").first().innerText()).toBe("Choose a file.");
    await ex.locator("input[type=file]").setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(300) });
    await ex.getByRole("button", { name: "Submit" }).click();
    expect(await ex.locator(".ex-output").innerText()).toBe("cv.pdf (300 bytes) would be submitted");
    expect(page.problems).toEqual([]);
  });
});
