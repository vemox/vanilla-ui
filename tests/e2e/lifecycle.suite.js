/**
 * Every documented component, in a real browser: it is built with the shared component API (a root tagged data-vui with
 * destroy()), its popups are opened, and destroying it releases everything it took: listeners on window/document/body,
 * intervals, observers, nodes it added outside its root, scroll locks and inert/aria-hidden marks.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { META } from "../../site/meta/index.js";
import { newPage, start, half } from "./helpers.js";

let env;
let page;
beforeAll(async () => {
  env = await start();
  page = await newPage(env.browser);
  await page.goto(`${env.url}/#/guides/install`); // a guide: a quiet page to build components on
  await page.waitForSelector("main h1");
  await page.evaluate(() => {
    const live = { listeners: new Map(), intervals: new Set(), observers: new Set() };
    window.__vuiLive = live;
    const globalTarget = (t) => t === window || t === document || t === document.documentElement || t === document.body;
    const key = (t, type, fn, options) => [t === window ? "window" : t === document ? "document" : t.tagName, type, typeof options === "boolean" ? options : Boolean(options?.capture)].join(":");
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, options) {
      if (globalTarget(this) && fn && !options?.once) {
        const k = key(this, type, fn, options);
        const set = live.listeners.get(fn) ?? live.listeners.set(fn, new Set()).get(fn);
        set.add(k);
      }
      return add.call(this, type, fn, options);
    };
    EventTarget.prototype.removeEventListener = function (type, fn, options) {
      if (globalTarget(this) && fn) live.listeners.get(fn)?.delete(key(this, type, fn, options));
      return remove.call(this, type, fn, options);
    };
    const setI = window.setInterval;
    const clearI = window.clearInterval;
    window.setInterval = (...args) => { const id = setI(...args); live.intervals.add(id); return id; };
    window.clearInterval = (id) => { live.intervals.delete(id); clearI(id); };
    for (const name of ["ResizeObserver", "IntersectionObserver", "MutationObserver"]) {
      const Original = window[name];
      window[name] = class extends Original {
        observe(...args) { live.observers.add(this); return super.observe(...args); }
        disconnect() { live.observers.delete(this); return super.disconnect(); }
      };
    }
    window.__vuiSnapshot = () => ({
      listeners: [...live.listeners.values()].flatMap((s) => [...s]).sort(),
      intervals: live.intervals.size,
      observers: live.observers.size,
      bodyChildren: document.body.children.length,
      overflow: document.body.style.overflow,
      marked: document.querySelectorAll("[inert], body > [aria-hidden='true']").length,
      rootAttributes: [...document.documentElement.attributes].map((a) => a.name).filter((n) => !n.startsWith("data-theme") && n !== "lang" && n !== "style").sort().join(","),
    });
  });
});
afterAll(async () => { await env?.stop(); });

const exampleOf = (name, m) => (m.t ?? `mount.append(${name}($));`).replace("...$", () => m.o.trim().slice(1, -1)).replace("$", () => m.o);

describe("component lifecycle", () => {
  it.each(half(Object.keys(META).sort()))("%s: built with the component API and leaves nothing behind", async (name) => {
    const code = exampleOf(name, META[name]);
    const result = await page.evaluate(async ([component, source]) => {
      const before = window.__vuiSnapshot();
      const mount = document.createElement("div");
      document.body.append(mount);
      const created = [];
      const lib = window.vui;
      const scope = { ...lib, mount, sample: window.vuiSite.sample, [component]: (...args) => { const made = lib[component](...args); created.push(made); return made; } };
      new Function(...Object.keys(scope), `"use strict";\n${source}`)(...Object.values(scope));
      await new Promise((r) => setTimeout(r, 30));
      const roots = created.filter((c) => c instanceof Element);
      const api = roots.map((root) => [root.hasAttribute("data-vui"), typeof root.destroy === "function", "destroyed" in root]);
      // open what opens: popups, menus, disclosure buttons (no submits, links or downloads)
      for (const trigger of [...mount.querySelectorAll("button[aria-haspopup], button[aria-expanded='false']")].slice(0, 3)) {
        trigger.click();
        await new Promise((r) => setTimeout(r, 30));
      }
      for (const root of roots) root.destroy?.();
      for (const el of [...mount.querySelectorAll("[data-vui]")].reverse()) el.destroy?.();
      mount.remove();
      await new Promise((r) => setTimeout(r, 400));
      const after = window.__vuiSnapshot();
      return { created: roots.length, api, before, after, destroyed: roots.map((root) => root.destroyed === true) };
    }, [name, code]);
    expect(result.created, `${name} example creates the component`).toBeGreaterThan(0);
    expect(result.api.every(([tagged, destroy, flag]) => tagged && destroy && flag), "data-vui root with destroy() and destroyed").toBe(true);
    expect(result.destroyed.every(Boolean)).toBe(true);
    const leftovers = result.after.listeners.filter((l) => !result.before.listeners.includes(l) || result.after.listeners.filter((x) => x === l).length > result.before.listeners.filter((x) => x === l).length);
    expect({ listeners: leftovers, intervals: result.after.intervals - result.before.intervals, observers: result.after.observers - result.before.observers, bodyChildren: result.after.bodyChildren - result.before.bodyChildren, overflow: result.after.overflow, marked: result.after.marked - result.before.marked, rootAttributes: result.after.rootAttributes })
      .toEqual({ listeners: [], intervals: 0, observers: 0, bodyChildren: 0, overflow: result.before.overflow, marked: 0, rootAttributes: result.before.rootAttributes });
  });
});
