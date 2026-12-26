import { afterEach, describe, expect, it, vi } from "vitest";
import * as lib from "../src/index.js";
import { assignOptions, setAttr, withDefaults } from "../src/core/element.js";
import { listen } from "../src/core/events.js";
import { Disposer, defineComponent } from "../src/core/lifecycle.js";
import { META } from "../site/meta/index.js";

const { h } = lib;
const exampleOf = (name, meta) => (meta.t ?? `mount.append(${name}($));`).replace("...$", () => meta.o.trim().slice(1, -1)).replace("$", () => meta.o);

function run(name, change = (args) => args) {
  const mount = h("div");
  document.body.append(mount);
  const made = [];
  let given;
  const factory = (...args) => {
    given ??= args[0];
    const element = lib[name](...change(args));
    made.push(element);
    return element;
  };
  new Function("mount", "sample", ...Object.keys(lib), "factory", `{ const ${name} = factory; ${exampleOf(name, META[name])} }`)(mount, sample, ...Object.values(lib), factory);
  return { mount, made, given, end: () => { made.forEach((element) => element?.destroy?.()); mount.remove(); } };
}
const sample = { image: () => "data:image/png;base64,iVBORw0KGgo=", audio: () => "data:audio/wav;base64,UklGRg==", video: () => "data:video/mp4;base64,AAAA" };
const names = Object.keys(META).filter((name) => /^[A-Z]/.test(name) && typeof lib[name] === "function");

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe("options that are missing", () => {
  it("withDefaults keeps a default for undefined, and for null where the default is a list or an object", () => {
    expect(withDefaults({ size: "md", items: [], value: "a" }, { size: undefined, items: null, value: null })).toEqual({ size: "md", items: [], value: null });
    expect(assignOptions({ items: [1], label: "x" }, { items: null, label: undefined })).toEqual({ items: [], label: undefined });
  });

  it("no component fails with a vague error when a list is null or an option is undefined", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failures = [];
    let checked = 0;
    for (const name of names) {
      let first;
      try { first = run(name); } catch { continue; }
      first.end();
      if (!first.given || Object.getPrototypeOf(first.given) !== Object.prototype) continue;
      for (const [key, value] of Object.entries(first.given)) {
        for (const missing of Array.isArray(value) ? [null, undefined] : [undefined]) {
          checked += 1;
          try { run(name, ([options, ...rest]) => [{ ...options, [key]: missing }, ...rest]).end(); } catch (error) {
            if (/Cannot read|is not iterable|is not a function|undefined|null/.test(error.message) && !error.message.startsWith("[vanilla-ui]")) failures.push(`${name} ${key}: ${missing}: ${error.message}`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(800);
    expect(failures).toEqual([]);
  }, 60000);
});

describe("addresses that run script", () => {
  it("setAttr drops them however they are spelled, and keeps every other address", () => {
    const link = h("a");
    for (const value of ["javascript:alert(1)", " JavaScript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)", "vbscript:x"]) {
      setAttr(link, "href", "/before");
      setAttr(link, "href", value);
      expect([value, link.hasAttribute("href")]).toEqual([value, false]);
    }
    for (const value of ["/a?next=javascript:x", "#top", "tel:+49123", "mailto:a@b.c", "blob:https://x/1", "data:text/plain,hi"]) {
      setAttr(link, "href", value);
      expect(link.getAttribute("href")).toBe(value);
    }
  });

  it("no component puts one into the page", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const poison = (value, key, depth = 0) => {
      if (typeof value === "string") return /href|url|link|src/i.test(key) ? "javascript:alert(1)" : value;
      if (depth > 5 || !value || typeof value !== "object") return value;
      if (Array.isArray(value)) return value.map((entry) => poison(entry, key, depth + 1));
      return Object.getPrototypeOf(value) === Object.prototype ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, poison(v, k, depth + 1)])) : value;
    };
    const found = [];
    for (const name of names) {
      try {
        const result = run(name, ([options, ...rest]) => [poison(options, ""), ...rest]);
        for (const el of document.querySelectorAll("a[href], form[action], [formaction], iframe[src]")) {
          if (["href", "action", "formaction", "src"].some((attribute) => /^\s*javascript:/i.test(el.getAttribute(attribute) ?? ""))) found.push(`${name}: ${el.outerHTML.slice(0, 80)}`);
        }
        result.end();
      } catch { document.body.replaceChildren(); }
    }
    expect(found).toEqual([]);
  }, 60000);
});

describe("focus and memory", () => {
  it("an update that redraws the focused control gives the focus back to the same one", () => {
    const root = h("div");
    const draw = (labels) => root.replaceChildren(...labels.map((label) => h("button", { type: "button", "aria-label": label })));
    draw(["One", "Two"]);
    const element = defineComponent(root, "probe", new Disposer(), { update: ({ labels }) => draw(labels) });
    document.body.append(element);
    root.children[1].focus();
    element.update({ labels: ["Zero", "One", "Two"] });
    expect(document.activeElement.getAttribute("aria-label")).toBe("Two");
    const outside = h("input");
    document.body.append(outside);
    outside.focus();
    element.update({ labels: ["Two"] });
    expect(document.activeElement).toBe(outside);
  });

  it("a disposer removes the listeners of every part, also of parts added later", () => {
    const disposer = new Disposer();
    const heard = [];
    const parts = Array.from({ length: 200 }, (_, i) => h("button", { "data-i": String(i) }));
    for (const part of parts) listen(disposer, part, "click", () => heard.push(part.dataset.i));
    parts[150].click();
    expect([heard, disposer.size]).toEqual([["150"], 200]);
    disposer.dispose();
    parts.forEach((part) => part.click());
    expect([heard, disposer.size]).toEqual([["150"], 0]);
  });
});

describe("values out of range", () => {
  it("are brought into range instead of failing in the browser", () => {
    const media = document.createElement("audio");
    const volume = lib.VolumeControl({ media, value: 7 });
    expect(volume.getValue().volume).toBe(1);
    volume.setValue(-3);
    volume.setValue(NaN);
    volume.setValue(null);
    expect(volume.getValue().volume).toBe(0);
    expect(lib.PlaybackRate({ media, value: -1 }).getValue()).toBe(1);
    expect(lib.Skeleton({ lines: 1e9 }).querySelectorAll(".vui-skeleton__bar").length).toBe(100);
    expect(lib.SkeletonTable({ rows: Infinity, columns: 1e9 }).querySelectorAll(".vui-skeleton-table__cell").length).toBeLessThanOrEqual(5050);
  });

  it("required elements are named in the error", () => {
    for (const [factory, option] of [[lib.Tooltip, "trigger"], [lib.Popover, "trigger"], [lib.DropdownMenu, "trigger"], [lib.ContextMenu, "target"], [lib.Field, "control"], [lib.KbdChord, "keys"]]) {
      expect(() => factory({ label: "x" })).toThrow(new RegExp(`\\[vanilla-ui\\] .*\`${option}\``));
    }
  });
});
