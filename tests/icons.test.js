import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetIconsForTests, AppIcon, clearIconCache, configureIcons, glyph, hasIcon, iconFrom, listIcons, preloadIcons, registerIconAlias, registerIcons } from "../src/core/icons.js";
import { CATEGORIES, PATHS } from "../src/core/icon-paths.js";
import { sanitizeSvg } from "../src/core/svg-sanitize.js";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M1 1h14v14H1z" fill="#000"/></svg>';
const ok = (body = SVG) => Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(body) });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24">${inner}</svg>`;

beforeEach(() => __resetIconsForTests());
afterEach(() => {
  delete (/** @type {any} */ (window).fetch_icons_url);
  vi.restoreAllMocks();
});

describe("registry", () => {
  it("has the promised names and puts every built-in icon in exactly one category", () => {
    const promised = "home settings search user users folder file file-text code terminal database server cloud menu close plus minus check chevron-down chevron-right arrow-left arrow-right play pause volume volume-off fullscreen maximize minimize layout-dashboard".split(" ");
    expect(promised.filter((name) => !hasIcon(name))).toEqual([]);
    const listed = Object.values(CATEGORIES).flat();
    expect(listed.slice().sort()).toEqual(Object.keys(PATHS).sort());
  });
  it("registers path data, markup and aliases", () => {
    registerIcons({ dash: "M4 12h16", box: SVG }, { namespace: "app" });
    registerIconAlias("separator", "app:dash");
    expect(AppIcon({ name: "separator" }).querySelector("path").getAttribute("d")).toBe("M4 12h16");
    expect(AppIcon({ name: "app:box" }).getAttribute("viewBox")).toBe("0 0 16 16");
    expect(listIcons()).toContainEqual({ name: "app:box", category: "Registered" });
    expect(() => registerIcons({ "../x": "M0 0" })).toThrow(/invalid icon name/);
  });
});

describe("AppIcon", () => {
  it("is one decorative svg by default and named when labelled", () => {
    const icon = AppIcon({ name: "home", size: 20, rotate: 90, strokeWidth: 2 });
    expect(icon.tagName).toBe("svg");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect([icon.style.width, icon.getAttribute("stroke-width")]).toEqual(["20px", "2"]);
    const named = AppIcon({ name: "home", label: "Home" });
    expect([named.getAttribute("role"), named.getAttribute("aria-label"), named.hasAttribute("aria-hidden")]).toEqual(["img", "Home", false]);
    expect(glyph("close").getAttribute("data-icon")).toBe("close");
  });
  it("shows the placeholder for an unknown name", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onError = vi.fn();
    const icon = AppIcon({ name: "nope-nothing", onError });
    expect(icon.getAttribute("data-state")).toBe("error");
    expect(icon.querySelector("path").getAttribute("d")).toBe(PATHS.missing);
    expect(onError).toHaveBeenCalled();
  });
  it("turns names into icons and leaves other strings alone", () => {
    expect(iconFrom("home")).toBeInstanceOf(SVGElement);
    expect(["★", "AB", "1", "x"].map(iconFrom)).toEqual(["★", "AB", "1", "x"]);
    expect(iconFrom(undefined)).toBeNull();
  });
});

describe("remote icons", () => {
  it("fills {icon_name}, fetches once for many icons and caches", async () => {
    const fetch = vi.fn(() => ok());
    configureIcons({ baseUrl: "/icons/{icon_name}.svg", fetch });
    const onLoad = vi.fn();
    const first = AppIcon({ name: "custom-dashboard", onLoad });
    const second = AppIcon({ name: "custom-dashboard" });
    expect(first.getAttribute("data-state")).toBe("loading");
    await tick();
    await tick();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/icons/custom-dashboard.svg");
    expect([first, second].map((i) => i.querySelector("path").getAttribute("fill"))).toEqual(["currentColor", "currentColor"]);
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(AppIcon({ name: "custom-dashboard" }).hasAttribute("data-state")).toBe(false);
  });
  it("uses window.fetch_icons_url, namespaces and overrides; local icons never fetch", async () => {
    const fetch = vi.fn(() => ok());
    configureIcons({ fetch });
    /** @type {any} */ (window).fetch_icons_url = "/global/{icon_name}.svg";
    AppIcon({ name: "home" });
    AppIcon({ name: "one-off" });
    configureIcons({ namespaces: { brand: "/brand/{icon_name}.svg" }, overrides: { special: "/special.svg" } });
    await preloadIcons(["brand:logo", "special", "home"]);
    expect(fetch.mock.calls.map((call) => call[0])).toEqual(["/global/one-off.svg", "/brand/logo.svg", "/special.svg"]);
    AppIcon({ name: "other-one" });
    await tick();
    expect(fetch.mock.calls.at(-1)[0]).toBe("/global/other-one.svg");
  });
  it("falls back when the file is missing and remembers the failure", async () => {
    const fetch = vi.fn(() => Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve("") }));
    configureIcons({ baseUrl: "/i/{icon_name}.svg", fetch, fallback: "help" });
    const icon = AppIcon({ name: "gone-away" });
    expect((await preloadIcons(["gone-away"])).failed).toEqual(["gone-away"]);
    expect(icon.getAttribute("data-state")).toBe("error");
    expect(icon.querySelector("path").getAttribute("d")).toBe(PATHS.help);
    AppIcon({ name: "gone-away" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("refuses dangerous templates and names that could change the path", async () => {
    expect(() => configureIcons({ baseUrl: "javascript:{icon_name}" })).toThrow();
    expect(() => configureIcons({ baseUrl: "/no-placeholder.svg" })).toThrow();
    const fetch = vi.fn(() => ok());
    configureIcons({ baseUrl: "/i/{icon_name}.svg", fetch });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    AppIcon({ name: "../../secret" });
    AppIcon({ name: "a?b=1" });
    await tick();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not draw into a destroyed icon and aborts on cache clear", async () => {
    let signal;
    configureIcons({ baseUrl: "/i/{icon_name}.svg", fetch: (url, init) => { signal = init.signal; return ok(); } });
    const icon = AppIcon({ name: "late-one" });
    icon.destroy();
    await tick();
    await tick();
    expect(icon.getAttribute("data-state")).toBe("loading");
    AppIcon({ name: "another-one" });
    await tick();
    clearIconCache();
    expect(signal.aborted).toBe(true);
  });
});

describe("sanitizeSvg", () => {
  it.each([
    ["script", "<script>alert(1)</script>"],
    ["event handler", '<path onload="alert(1)" d="M0 0"/>'],
    ["foreignObject", "<foreignObject><body xmlns='http://www.w3.org/1999/xhtml'/></foreignObject>"],
    ["link", '<a href="https://evil.example"><path d="M0 0"/></a>'],
    ["use href", '<use xlink:href="https://evil.example/x.svg#a"/>'],
    ["image", '<image href="https://evil.example/x.png"/>'],
    ["external paint", '<path fill="url(https://evil.example/x)" d="M0 0"/>'],
    ["javascript value", '<path fill="javascript:alert(1)" d="M0 0"/>'],
    ["style element", "<style>@import url(x)</style>"],
    ["animation", '<set attributeName="href" to="javascript:alert(1)"/>'],
    ["html in svg", "<iframe xmlns='http://www.w3.org/1999/xhtml'/>"],
  ])("refuses %s", (_, inner) => {
    expect(() => sanitizeSvg(wrap(inner))).toThrow(/Unsafe or invalid SVG/);
  });
  it("refuses non-SVG, broken and entity-laden input", () => {
    for (const bad of ["", "<div/>", "<svg><path></svg>", '<!DOCTYPE svg [<!ENTITY a "b">]><svg xmlns="http://www.w3.org/2000/svg"/>']) expect(() => sanitizeSvg(bad)).toThrow();
  });
  it("keeps shapes, gradients, masks and local references; drops noise; derives a viewBox", () => {
    const out = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20" class="x" style="color:red"><title>t</title><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient><mask id="m"><rect width="10" height="20" fill="#000"/></mask></defs><rect width="10" height="20" fill="url(#g)" mask="url(#m)" stroke="black"/></svg>');
    expect(out.getAttribute("viewBox")).toBe("0 0 10 20");
    expect(out.querySelector("title")).toBeNull();
    expect(out.hasAttribute("style")).toBe(false);
    expect(out.querySelector("mask rect").getAttribute("fill")).toBe("#000");
    expect(out.querySelector(":scope > rect").getAttribute("stroke")).toBe("currentColor");
    registerIcons({ grad: out });
    const [a, b] = [AppIcon({ name: "grad" }), AppIcon({ name: "grad" })];
    const id = (icon) => icon.querySelector("linearGradient").id;
    expect(id(a)).not.toBe(id(b));
    expect(a.querySelector(":scope > rect").getAttribute("fill")).toBe(`url(#${id(a)})`);
  });
});
