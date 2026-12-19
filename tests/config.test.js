import { afterEach, describe, expect, it, vi } from "vitest";
import { __resetConfigForTests, componentKey, configure, createConfigScope, getConfig, onConfigChange, resetConfig, resolveOptions, withConfig } from "../src/core/config.js";
import { msg } from "../src/core/i18n.js";
import { areAnimationsEnabled, setAnimationsEnabled } from "../src/animation/animate-children.js";
import { prefersReducedMotion } from "../src/core/motion.js";
import { AppIcon, clearIconCache, configureIcons } from "../src/core/icons.js";

const root = document.documentElement;
afterEach(() => {
  __resetConfigForTests();
  clearIconCache();
});

describe("configure / getConfig / resetConfig", () => {
  it("has documented defaults and merges patches key by key", () => {
    expect(getConfig("motion")).toEqual({ enabled: true, duration: 200, easing: "standard", reducedMotion: "system" });
    expect(getConfig("theme")).toMatchObject({ defaultTheme: "system", persistence: "localStorage", transition: "circle" });
    configure({ components: { button: { size: "sm" } } });
    configure({ components: { button: { variant: "outline" }, input: { size: "lg" } } });
    expect(getConfig("components")).toEqual({ defaults: {}, button: { size: "sm", variant: "outline" }, input: { size: "lg" } });
  });
  it("returns frozen copies that cannot change the configuration", () => {
    const config = getConfig();
    expect(Object.isFrozen(config.motion)).toBe(true);
    expect(() => { "use strict"; config.motion.enabled = false; }).toThrow();
    expect(getConfig("motion").enabled).toBe(true);
  });
  it("rejects unknown sections, unknown options and wrong types", () => {
    expect(() => configure({ colours: {} })).toThrow(/unknown section/);
    expect(() => configure({ motion: { speed: 2 } })).toThrow(/unknown option "motion.speed"/);
    expect(() => configure({ motion: { enabled: "yes" } })).toThrow(/true or false/);
    expect(() => configure({ motion: { duration: -1 } })).toThrow(/milliseconds/);
    expect(() => configure({ motion: { easing: "ease;}body{" } })).toThrow(/timing function/);
    expect(() => configure({ overlays: { zIndex: { popup: 3 } } })).toThrow(/not a layer/);
    expect(() => configure({ components: { button: "big" } })).toThrow(/must be an object/);
    expect(() => configure(null)).toThrow(/expects an object/);
    expect(() => configure({ theme: { transition: "spin" } })).toThrow(/theme.transition/);
  });
  it("refuses theme appearance: colours belong in CSS", () => {
    for (const key of ["primary", "background", "surface", "colors", "tokens", "vars", "shadow", "borderColor", "textMuted"]) {
      expect(() => configure({ theme: { [key]: "#fff" } })).toThrow(/belong in a CSS theme file/);
    }
  });
  it("reset restores defaults and notifies listeners", () => {
    const fn = vi.fn();
    const off = onConfigChange(fn);
    configure({ motion: { enabled: false } });
    expect(fn).toHaveBeenLastCalledWith({ sections: ["motion"], scope: null });
    resetConfig();
    expect(getConfig("motion").enabled).toBe(true);
    off();
    configure({ motion: { enabled: false } });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe("option precedence", () => {
  const accepted = ["size", "variant", "locale", "placement", "label"];
  it("instance > component section > global defaults > component default", () => {
    const Button = withConfig("Button", (options = {}) => ({ size: "md", variant: "solid", ...options }), accepted);
    expect(Button()).toEqual({ size: "md", variant: "solid" });
    configure({ components: { defaults: { size: "sm", density: "compact" } } });
    expect(Button()).toEqual({ size: "sm", variant: "solid" });
    configure({ components: { button: { size: "lg", variant: "outline" } } });
    expect(Button()).toEqual({ size: "lg", variant: "outline" });
    expect(Button({ size: "xs" })).toEqual({ size: "xs", variant: "outline" });
    expect(Button({ size: undefined })).toEqual({ size: "lg", variant: "outline" });
  });
  it("global defaults only reach components that accept the option; locale and overlay defaults are shared", () => {
    configure({ components: { defaults: { size: "sm" } }, locale: { locale: "de-DE" }, overlays: { placement: "top" } });
    expect(resolveOptions("Thing", {}, ["label"])).toEqual({});
    expect(resolveOptions("Popover", {}, ["placement", "locale"])).toEqual({ placement: "top", locale: "de-DE" });
  });
  it("component names match in any case; unknown component options warn once", () => {
    expect([componentKey("DataTable"), componentKey("dataTable"), componentKey("data-table"), componentKey("OTPInput")]).toEqual(["data-table", "data-table", "data-table", "otp-input"]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ components: { "data-table": { sizee: 1 } } });
    resolveOptions("DataTable", {}, ["size"]);
    resolveOptions("DataTable", {}, ["size"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/components.data-table.sizee is not an option of DataTable/);
    warn.mockRestore();
  });
  it("wrapped components keep their name and static members and pass non-object arguments through", () => {
    function Kbd(text) { return text; }
    Kbd.extra = 1;
    const wrapped = withConfig("Kbd", Kbd);
    expect([wrapped.name, wrapped.extra, wrapped("Ctrl"), wrapped.component]).toEqual(["Kbd", 1, "Ctrl", "kbd"]);
  });
});

describe("scopes", () => {
  it("isolate parts of an application and inherit live global settings", () => {
    const Button = withConfig("Button", (options = {}) => ({ size: "md", ...options }), ["size"]);
    const admin = createConfigScope({ components: { button: { size: "sm" } } });
    const shop = createConfigScope({ components: { button: { size: "lg" } } });
    expect([admin.run(() => Button()), shop.run(() => Button()), Button()]).toEqual([{ size: "sm" }, { size: "lg" }, { size: "md" }]);
    configure({ components: { button: { variant: "x" } } });
    expect(admin.getConfig("components").button).toEqual({ variant: "x", size: "sm" });
    const nested = admin.createScope({ components: { button: { size: "xs" } } });
    expect(nested.run(() => admin.run(() => Button()))).toEqual({ size: "sm", variant: "x" });
    expect(nested.run(() => Button())).toEqual({ size: "xs", variant: "x" });
    admin.reset();
    expect(admin.run(() => Button())).toEqual({ size: "md", variant: "x" });
  });
  it("restore the outer configuration when run() throws, and refuse document-wide sections", () => {
    const scope = createConfigScope({ locale: { messages: { Close: "Zu" } } });
    expect(() => scope.run(() => { throw new Error("x"); })).toThrow("x");
    expect(msg("Close")).toBe("Close");
    expect(scope.run(() => msg("Close"))).toBe("Zu");
    expect(() => createConfigScope({ motion: { enabled: false } })).toThrow(/whole document/);
    expect(() => scope.configure({ theme: { defaultTheme: "dark" } })).toThrow(/whole document/);
  });
});

describe("runtime settings", () => {
  it("motion: switches animation off, scales durations and forces reduced motion", () => {
    configure({ motion: { enabled: false } });
    expect([areAnimationsEnabled(), root.getAttribute("data-vui-motion")]).toEqual([false, "off"]);
    setAnimationsEnabled(true);
    expect([getConfig("motion").enabled, root.hasAttribute("data-vui-motion")]).toEqual([true, false]);
    configure({ motion: { duration: 100, easing: "linear" } });
    expect([root.style.getPropertyValue("--vui-motion-scale"), root.style.getPropertyValue("--vui-ease")]).toEqual(["0.5", "linear"]);
    configure({ motion: { reducedMotion: "always" } });
    expect(prefersReducedMotion()).toBe(true);
    resetConfig();
    expect([root.style.getPropertyValue("--vui-motion-scale"), root.style.getPropertyValue("--vui-ease"), prefersReducedMotion()]).toEqual(["", "", false]);
  });
  it("overlays: z-index layers are set on the root and removed on reset", () => {
    configure({ overlays: { zIndex: { modal: 5000 } } });
    expect(root.style.getPropertyValue("--vui-z-modal")).toBe("5000");
    resetConfig();
    expect(root.style.getPropertyValue("--vui-z-modal")).toBe("");
  });
  it("locale messages translate built-in text and win over setMessages", () => {
    configure({ locale: { messages: { Close: "Schließen", "{n} selected": ({ n }) => `${n} gewählt` } } });
    expect([msg("Close"), msg("{n} selected", { n: 2 })]).toEqual(["Schließen", "2 gewählt"]);
  });
  it("icons: configureIcons and configure({ icons }) are the same setting; size is a default", () => {
    configureIcons({ baseUrl: "/a/{icon_name}.svg" });
    expect(getConfig("icons").baseUrl).toBe("/a/{icon_name}.svg");
    configure({ icons: { size: "lg" } });
    expect(AppIcon({ name: "check" }).getAttribute("data-size")).toBe("lg");
    expect(AppIcon({ name: "check", size: "sm" }).getAttribute("data-size")).toBe("sm");
  });
});
