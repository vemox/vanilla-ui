import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installMatchMedia } from "./setup.js";
import { __resetThemesForTests, cancelThemePreview, commitThemePreview, contrastingColor, createTheme, getTheme, getThemeInfo, getThemeInitScript, getThemePreview, getThemes, hasTheme, initTheme, isThemeInstalled, listThemes, onThemeChange, onThemesChange, previewTheme, registerTheme, setTheme, unregisterTheme } from "../src/themes/theme-manager.js";
import { __resetConfigForTests, configure } from "../src/core/config.js";

const DARK = "(prefers-color-scheme: dark)";
const root = document.documentElement;
let media;
const memoryStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

beforeEach(() => { media = installMatchMedia(); });
afterEach(() => {
  __resetThemesForTests();
  __resetConfigForTests();
  for (const a of ["data-theme", "data-theme-base", "data-theme-pref", "data-theme-mode", "data-theme-preview"]) root.removeAttribute(a);
  localStorage.clear();
});

describe("setTheme / getTheme", () => {
  it("applies light and dark to the root and reports selection and result", () => {
    setTheme("dark");
    expect([root.dataset.theme, root.dataset.themeMode, root.dataset.themeBase]).toEqual(["dark", "dark", "dark"]);
    setTheme("light");
    expect([root.dataset.theme, root.dataset.themeBase]).toEqual(["light", "light"]);
    expect(getTheme()).toMatchObject({ preference: "light", mode: "light", name: "light", theme: "light", resolved: "light", base: "light", scheme: "light", previewing: null });
  });
  it("system is a mode: it resolves from the media query, follows live changes and stays selected", () => {
    setTheme("system");
    expect(getTheme()).toMatchObject({ mode: "system", theme: "light" });
    media.set(DARK, true);
    expect([root.dataset.theme, root.dataset.themeMode, root.dataset.themePref]).toEqual(["dark", "system", "system"]);
    expect(getTheme()).toMatchObject({ mode: "system", resolved: "dark" });
    media.set(DARK, false);
    expect(root.dataset.theme).toBe("light");
    setTheme("dark");
    expect(media.listenerCount(DARK)).toBe(0);
    media.set(DARK, false);
    expect(root.dataset.theme).toBe("dark");
  });
  it("rejects unknown themes with a helpful error; notifies subscribers and supports unsubscribe", () => {
    expect(() => setTheme("nope")).toThrow(/registerTheme\("nope"\)/);
    const fn = vi.fn();
    const off = onThemeChange(fn);
    setTheme("dark");
    expect(fn).toHaveBeenLastCalledWith(expect.objectContaining({ preference: "dark", name: "dark" }));
    off();
    setTheme("light");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("registerTheme (names only)", () => {
  it("adds a name without creating any CSS", () => {
    const sheets = document.styleSheets.length;
    const info = registerTheme("nord", { label: "Nord", category: "Cool" });
    expect(info).toMatchObject({ name: "nord", label: "Nord", category: "Cool", builtin: false, mode: false });
    expect(document.styleSheets.length).toBe(sheets);
    expect(document.querySelector("style")).toBeNull();
    setTheme("nord");
    expect([root.dataset.theme, root.dataset.themeMode]).toEqual(["nord", "nord"]);
    expect(root.getAttribute("style")).toBeNull();
  });
  it("lists built-ins first, then by order, then by registration; metadata defaults", () => {
    registerTheme("b");
    registerTheme("a", { order: -5 });
    registerTheme("c");
    expect(listThemes()).toEqual(["light", "dark", "system", "a", "b", "c"]);
    expect(getThemes().map((t) => [t.name, t.label])).toEqual([["light", "Light"], ["dark", "Dark"], ["system", "System"], ["a", "A"], ["b", "B"], ["c", "C"]]);
    expect(getThemeInfo("system")).toMatchObject({ builtin: true, mode: true });
    expect([hasTheme("a"), hasTheme("zzz")]).toEqual([true, false]);
  });
  it("re-registering updates the metadata in place and keeps the position", () => {
    registerTheme("x", { label: "X" });
    registerTheme("y");
    registerTheme("x", { category: "Later" });
    expect(listThemes().slice(3)).toEqual(["x", "y"]);
    expect(getThemeInfo("x")).toMatchObject({ label: "X", category: "Later" });
  });
  it("refuses invalid names, built-ins and anything that looks like appearance", () => {
    for (const bad of ["Nord", "has space", "1st", "", "a".repeat(80), "x;y"]) expect(() => registerTheme(bad)).toThrow(/invalid theme name/);
    for (const builtin of ["light", "dark", "system"]) expect(() => registerTheme(builtin)).toThrow(/built in/);
    expect(() => registerTheme("t", { colors: { primary: "#fff" } })).toThrow(/belongs in CSS/);
    expect(() => registerTheme("t", { colorScheme: "dark" })).toThrow(/belongs in CSS/);
    expect(() => createTheme("t", { colors: { primary: "#fff" } })).toThrow(/was removed/);
    expect(createTheme("legacy", { label: "Legacy" })).toMatchObject({ name: "legacy", label: "Legacy" });
  });
  it("unregisters application themes; the selection falls back to the configured default", () => {
    registerTheme("temp");
    setTheme("temp");
    const seen = vi.fn();
    onThemesChange(seen);
    expect(unregisterTheme("temp")).toBe(true);
    expect(unregisterTheme("temp")).toBe(false);
    expect(getTheme().mode).toBe("system");
    expect(seen).toHaveBeenCalledWith(expect.not.arrayContaining([expect.objectContaining({ name: "temp" })]));
    expect(() => unregisterTheme("dark")).toThrow(/built in/);
    configure({ theme: { defaultTheme: "dark" } });
    registerTheme("temp2");
    setTheme("temp2");
    unregisterTheme("temp2");
    expect(getTheme().mode).toBe("dark");
  });
  it("tells an installed theme from a name without CSS", () => {
    registerTheme("styled");
    registerTheme("bare");
    const style = document.createElement("style");
    style.textContent = '[data-theme="styled"] { color-scheme: dark; --vui-primary: red; }';
    document.head.append(style);
    expect([isThemeInstalled("styled"), isThemeInstalled("bare"), isThemeInstalled("light")]).toEqual([true, false, true]);
    expect(getThemeInfo("bare").installed).toBe(false);
    style.remove();
  });
  it("warns once the page has loaded when a selected theme has no CSS", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    registerTheme("ghost");
    setTheme("ghost");
    await Promise.resolve();
    await new Promise((r) => setTimeout(r));
    expect(warn.mock.calls.flat().join(" ")).toMatch(/theme "ghost" is registered but no loaded stylesheet/);
    warn.mockRestore();
  });
});

describe("previews", () => {
  it("shows a theme without selecting or storing it, then cancels cleanly", () => {
    const store = memoryStore();
    initTheme({ storage: store, defaultTheme: "light" });
    registerTheme("nord");
    previewTheme("nord");
    expect([root.dataset.theme, root.dataset.themeMode, root.dataset.themePreview]).toEqual(["nord", "light", "nord"]);
    expect(getTheme()).toMatchObject({ mode: "light", theme: "nord", previewing: "nord" });
    expect(store.m.get("vui-theme")).toBe("light");
    cancelThemePreview();
    expect(root.hasAttribute("data-theme-preview")).toBe(false);
    expect(getTheme()).toMatchObject({ mode: "light", theme: "light", previewing: null });
  });
  it("commits a preview, and setTheme ends one", () => {
    const store = memoryStore();
    initTheme({ storage: store, defaultTheme: "light" });
    previewTheme("dark");
    commitThemePreview();
    expect([getTheme().mode, store.m.get("vui-theme"), root.hasAttribute("data-theme-preview")]).toEqual(["dark", "dark", false]);
    previewTheme("system");
    setTheme("light");
    expect([getThemePreview(), root.dataset.theme]).toEqual([null, "light"]);
  });
  it("previewing system follows the media query until cancelled", () => {
    setTheme("light");
    previewTheme("system");
    media.set(DARK, true);
    expect(root.dataset.theme).toBe("dark");
    cancelThemePreview();
    expect([root.dataset.theme, media.listenerCount(DARK)]).toEqual(["light", 0]);
  });
});

describe("persistence and init", () => {
  it("restores a stored preference and persists changes (preference + resolved base)", () => {
    const store = memoryStore();
    store.setItem("vui-theme", "dark");
    initTheme({ storage: store });
    expect(root.dataset.theme).toBe("dark");
    setTheme("light");
    expect(store.m.get("vui-theme")).toBe("light");
    expect(store.m.get("vui-theme:base")).toBe("light");
  });
  it("storage: null disables persistence; an unknown stored value falls back to the default", () => {
    initTheme({ storage: null, defaultTheme: "dark" });
    setTheme("light");
    expect(localStorage.getItem("vui-theme")).toBeNull();
    const store = memoryStore();
    store.setItem("vui-theme", "deleted-theme");
    initTheme({ storage: store, defaultTheme: "light" });
    expect(getTheme().preference).toBe("light");
  });
  it("persistence: none, a custom adapter, and the configured default", () => {
    initTheme({ persistence: "none", defaultTheme: "dark" });
    setTheme("light");
    expect(localStorage.getItem("vui-theme")).toBeNull();
    const saved = [];
    initTheme({ persistence: { load: () => "dark", save: (name) => saved.push(name) } });
    expect(getTheme().mode).toBe("dark");
    setTheme("system");
    expect(saved).toEqual(["dark", "system"]);
    configure({ theme: { persistence: "none", defaultTheme: "dark" } });
    initTheme();
    expect(getTheme().mode).toBe("dark");
    expect(() => configure({ theme: { persistence: "cookies" } })).toThrow(/persistence/);
  });
  it("stores the selection, not the resolved system appearance", () => {
    media.set(DARK, true);
    initTheme({ defaultTheme: "system" });
    expect([root.dataset.theme, localStorage.getItem("vui-theme")]).toEqual(["dark", "system"]);
  });
  it("a throwing storage does not crash", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
    expect(() => initTheme({ storage: broken, defaultTheme: "dark" })).not.toThrow();
    expect(root.dataset.theme).toBe("dark");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
  it("the pre-paint init script sets attributes from storage without the library loaded", () => {
    localStorage.setItem("vui-theme", "dark");
    new Function(getThemeInitScript())();
    expect(root.dataset.themeBase).toBe("dark");
    localStorage.setItem("vui-theme", "ocean");
    localStorage.setItem("vui-theme:base", "dark");
    new Function(getThemeInitScript())();
    expect([root.dataset.theme, root.dataset.themeBase, root.dataset.themeMode]).toEqual(["ocean", "dark", "ocean"]);
    localStorage.clear();
    media.set(DARK, true);
    new Function(getThemeInitScript())();
    expect(root.dataset.themeBase).toBe("dark");
  });
  it("contrastingColor returns light/dark text for hex colours and null for other formats", () => {
    expect([contrastingColor("#000"), contrastingColor("#ffffff"), contrastingColor("rgb(0,0,0)")]).toEqual(["#ffffff", "#0b1120", null]);
  });
});
