import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";

afterEach(() => { document.body.innerHTML = ""; });
const mount = (node) => (document.body.append(node), node);
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const type = (input, value, name = "input") => {
  input.value = value;
  input.dispatchEvent(new Event(name, { bubbles: true }));
};

describe("LogViewer", () => {
  const entries = [{ message: "start", level: "info", time: 0 }, { message: "disk low", level: "warn", data: { free: 3 } }, { message: "<img src=x>", level: "error", source: "api" }];
  it("shows entries as text, filters by severity and search, and opens details", () => {
    const log = mount(ui.LogViewer({ label: "Log", entries }));
    expect(log.querySelector("img")).toBeNull();
    log.querySelector('.vui-log__chip[data-level="info"]').click();
    expect(log.getVisibleEntries().map((e) => e.level)).toEqual(["warn", "error"]);
    log.setFilter({ text: "free", levels: ["warn", "info"] });
    expect(log.getVisibleEntries().map((e) => e.message)).toEqual(["disk low"]);
    log.querySelector("[role=listitem]").click();
    expect(log.querySelector(".vui-log__json").textContent).toContain('"free": 3');
  });
  it("holds entries while paused, caps the buffer and exports what is visible", async () => {
    const onExport = vi.fn();
    const log = mount(ui.LogViewer({ label: "Log", maxEntries: 3, onExport }));
    log.pause();
    log.append(["a", "b"]);
    expect(log.getEntries()).toHaveLength(0);
    log.resume();
    log.append(["c", "d"]);
    await frame();
    expect(log.getEntries().map((e) => e.message)).toEqual(["b", "c", "d"]);
    log.exportAs("text");
    expect(onExport.mock.calls[0][0]).toBe("INFO  b\nINFO  c\nINFO  d");
    const circular = { level: "info", message: "loop", data: {} };
    circular.data.self = circular.data;
    log.append(circular);
    expect(JSON.parse(log.exportAs("json")).at(-1).data.self).toBe("[circular]");
  });
  it("reads a stream, reports its failure and stops on request", async () => {
    let closed = false;
    const log = mount(ui.LogViewer({ label: "Log", stream: (async function* () { yield "one"; throw new Error("socket closed"); })() }));
    await vi.waitFor(() => expect(log.getEntries()).toHaveLength(2));
    expect(log.getEntries()[1].message).toContain("socket closed");
    const stop = log.connect({ [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => {}), return: () => { closed = true; return Promise.resolve({ done: true }); } }) });
    stop();
    expect(closed).toBe(true);
  });
});

describe("EnvironmentVariableEditor", () => {
  it("parses and writes .env text both ways", () => {
    const text = '# c\nexport A=1\nB="two\\nlines # not a comment"\nC=\'$x\'\nD=plain # comment\nbad line';
    expect(ui.parseEnv(text)).toEqual([{ key: "A", value: "1" }, { key: "B", value: "two\nlines # not a comment" }, { key: "C", value: "$x" }, { key: "D", value: "plain" }]);
    const variables = [{ key: "Q", value: 'a "b" \\ c\n' }, { key: "E", value: "" }];
    expect(ui.parseEnv(ui.serializeEnv(variables))).toEqual(variables);
    expect(ui.serializeEnv([{ key: "S", value: null }])).toBe("# S=");
  });
  it("masks secrets, leaves them out of exports and validates names", () => {
    const changes = vi.fn();
    const env = mount(ui.EnvironmentVariableEditor({ label: "Env", variables: [{ key: "API_TOKEN", value: "s3cret" }, { key: "PORT", value: "80" }, { key: "DB_PASSWORD", value: null }], onChange: changes }));
    const rows = () => env.querySelectorAll(".vui-env__row");
    const value = (i) => rows()[i].querySelector('[data-field="value"]');
    expect([value(0).type, value(1).type, value(2).value]).toEqual(["password", "text", ""]);
    expect(env.exportText()).toBe("# API_TOKEN=\nPORT=80\n# DB_PASSWORD=");
    expect(env.exportText({ includeSecrets: true })).toContain("API_TOKEN=s3cret");
    rows()[0].querySelector('[data-act="reveal"]').click();
    expect(value(0).type).toBe("text");
    type(rows()[1].querySelector('[data-field="key"]'), "API_TOKEN");
    expect(env.isValid()).toBe(false);
    expect(env.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
    type(rows()[1].querySelector('[data-field="key"]'), "1BAD");
    expect(rows()[1].querySelector(".vui-env__problem").textContent).toMatch(/digit/);
    rows()[1].querySelector('[data-act="remove"]').click();
    expect(env.getVariables().map((v) => v.key)).toEqual(["API_TOKEN", "DB_PASSWORD"]);
    expect(env.getVariables()[1].value).toBeNull();
    expect(changes).toHaveBeenCalled();
    env.importText("PORT=8080\nSECRET_KEY=abc");
    expect(rows()[3].querySelector('[data-field="value"]').type).toBe("password");
  });
  it("is inert when read only", () => {
    const env = mount(ui.EnvironmentVariableEditor({ label: "Env", readOnly: true, variables: [{ key: "A", value: "1" }] }));
    expect(env.querySelector('[data-act="remove"], [data-action="add"], textarea')).toBeNull();
    expect(env.querySelector("input[data-field]").readOnly).toBe(true);
    expect(env.importText("B=2")).toBe(0);
  });
});

describe("DataInspector", () => {
  const data = { name: "api", replicas: 2, tags: ["a", "b"], meta: { up: true, when: null } };
  const row = (inspector, path) => [...inspector.querySelectorAll("[data-path]")].find((li) => li.dataset.path === JSON.stringify(path));
  it("shows types, searches with ancestors and formats paths", () => {
    const inspector = mount(ui.DataInspector({ label: "Data", data }));
    expect(row(inspector, ["tags"]).textContent).toContain("[2]");
    inspector.search("up");
    expect(row(inspector, ["meta", "up"])).toBeTruthy();
    expect(row(inspector, ["name"])).toBeUndefined();
    inspector.search("zzz");
    expect(inspector.textContent).toContain("Nothing matches");
    expect(ui.formatPath(["a", "0", "b c"])).toBe('a[0]["b c"]');
    const circular = { self: null };
    circular.self = circular;
    expect(mount(ui.DataInspector({ label: "c", data: circular, expandDepth: 5 })).textContent).toContain("[circular]");
  });
  it("edits a copy, keeps the type, removes and adds", () => {
    const changes = vi.fn();
    const inspector = mount(ui.DataInspector({ label: "Data", data, editable: true, onChange: changes, expandDepth: 2 }));
    const edit = (path, value) => {
      row(inspector, path).querySelector('[data-act="edit"]').click();
      const input = inspector.querySelector(".vui-inspect__input");
      input.value = value;
      input.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    };
    edit(["replicas"], "many");
    expect(inspector.querySelector("[role=status]").textContent).toBe("Enter a number");
    inspector.querySelector(".vui-inspect__input").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    edit(["replicas"], "5");
    expect([inspector.getData().replicas, data.replicas]).toEqual([5, 2]);
    row(inspector, ["tags", "0"]).querySelector('[data-act="remove"]').click();
    expect(inspector.getData().tags).toEqual(["b"]);
    row(inspector, ["meta"]).querySelector('[data-act="add"]').click();
    const input = inspector.querySelector(".vui-inspect__input");
    input.value = "[1]";
    input.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(inspector.getData().meta.key).toEqual([1]);
    expect(changes.mock.calls.map((c) => c[1].type)).toEqual(["set", "remove", "add", "set"]);
    expect(data.meta).toEqual({ up: true, when: null });
  });
});

describe("ImageCropper geometry and safety", () => {
  it("fits, moves and resizes inside the picture with and without an aspect", () => {
    expect(ui.fitRect(400, 200, 1)).toEqual({ x: 100, y: 0, width: 200, height: 200 });
    expect(ui.moveRect({ x: 10, y: 10, width: 50, height: 50 }, -100, 500, 200, 200)).toEqual({ x: 0, y: 150, width: 50, height: 50 });
    expect(ui.resizeRect({ x: 0, y: 0, width: 100, height: 100 }, "se", 500, 20, 300, 200, null)).toEqual({ x: 0, y: 0, width: 300, height: 120 });
    const square = ui.resizeRect({ x: 100, y: 50, width: 100, height: 100 }, "e", 500, 0, 400, 200, 1);
    expect(square.width).toBeCloseTo(square.height);
    expect(square.y).toBeGreaterThanOrEqual(0);
    expect(square.y + square.height).toBeLessThanOrEqual(200);
    const corner = ui.resizeRect({ x: 100, y: 100, width: 100, height: 100 }, "nw", -500, -500, 400, 400, 1);
    expect(corner).toEqual({ x: 0, y: 0, width: 200, height: 200 });
  });
  it("refuses an unsafe address and releases object URLs", () => {
    const onError = vi.fn();
    mount(ui.ImageCropper({ label: "c", src: "javascript:alert(1)", onError }));
    expect(onError).toHaveBeenCalled();
    URL.createObjectURL = vi.fn(() => "blob:one");
    URL.revokeObjectURL = vi.fn();
    const cropper = mount(ui.ImageCropper({ label: "c", src: new Blob(["x"], { type: "image/png" }) }));
    cropper.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:one");
  });
});
