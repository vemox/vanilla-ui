import { describe, expect, it } from "vitest";
import { contrast, ensure, fromOklch, mix, toOklch } from "../site/studio/colour.js";
import { KIT, TOKENS, readBlocks, validValue } from "../site/studio/tokens.js";
import { DEFAULTS, PRESETS, SCHEMES, audit, build, countChanges, decode, encode, fromPreset, fullValues, importCss, repair, repairAll, sanitize, slugOf, surprise, toCss, toJson, toSetup, valueOf, withOverride } from "../site/studio/model.js";

describe("theme studio: colour maths", () => {
  it("goes to OKLCH and back without changing a colour", () => {
    for (const color of ["#4f46e5", "#ffffff", "#000000", "#92400e", "#22c55e", "#0b1120"]) expect(fromOklch(toOklch(color))).toBe(color);
  });
  it("knows the WCAG ratios and mixes like color-mix(in oklab)", () => {
    expect(contrast("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(mix("#000000", "#ffffff", 1)).toBe("#000000");
    expect(contrast("nonsense", "#fff")).toBeNull();
  });
  it("moves a colour only as far as it has to, and keeps its hue", () => {
    const fixed = ensure("#facc15", ["#ffffff"], 4.5);
    expect(contrast(fixed, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(fixed, "#ffffff")).toBeLessThan(4.8);
    expect(Math.abs(toOklch(fixed)[2] - toOklch("#facc15")[2])).toBeLessThan(6);
    expect(ensure("#1e1b4b", ["#ffffff"], 4.5)).toBe("#1e1b4b");
  });
});

describe("theme studio: the model", () => {
  it("knows every token it offers from the kit's own stylesheets", () => {
    for (const token of TOKENS) for (const scheme of token.scheme ? SCHEMES : ["light"]) {
      const value = valueOf(build(sanitize({})), token.name, scheme);
      expect(value, token.name).toBeTruthy();
      expect(validValue(token.name, value), `${token.name}: ${value}`).toBe(true);
    }
  });
  it("changes nothing until something is changed", () => {
    expect(countChanges(build(sanitize({})))).toBe(0);
    expect(toCss(sanitize({}))).toContain("Nothing is changed yet");
    expect(fullValues(build(sanitize({})), "dark")["--vui-primary"]).toBe(KIT.dark["--vui-primary"]);
  });
  it("changes only what a choice is about", () => {
    const names = (set) => { const b = build(sanitize(set)); return [...new Set([...Object.keys(b.light), ...Object.keys(b.dark), ...Object.keys(b.shared), ...Object.keys(b.motion)])]; };
    expect(names({ radius: 4 })).toEqual(["--vui-radius-sm", "--vui-radius-md", "--vui-radius-lg", "--vui-radius-xl"]);
    expect(names({ speed: 50 })).toEqual(["--vui-motion-scale"]);
    expect(names({ primary: "#0369a1" }).sort()).toEqual(["--vui-focus-ring", "--vui-primary", "--vui-primary-foreground"]);
    expect(names({ paper: 50 }).some((n) => n.startsWith("--vui-shadow"))).toBe(false);
    expect(build(sanitize({ paper: 50 })).dark).toEqual({});
  });
  it("every starting point and 200 random themes pass the contrast report in light and dark", () => {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const states = [...PRESETS.map((p) => fromPreset(p)), ...Array.from({ length: 200 }, () => surprise(random))];
    for (const state of states) expect(audit(build(state)).filter((p) => !p.ok).map((p) => `${state.name} ${JSON.stringify(encode(state))} ${p.scheme} ${p.label} ${p.ratio?.toFixed(2)}`)).toEqual([]);
  });
  it("starting points use the colour they name, unmoved", () => {
    for (const preset of PRESETS) expect([preset.id, build(fromPreset(preset)).light["--vui-primary"] ?? KIT.light["--vui-primary"]]).toEqual([preset.id, preset.set.primary ?? KIT.light["--vui-primary"]]);
  });
  it("the extremes of every slider pass it too", () => {
    for (const tint of [0, 250]) for (const contrastLevel of [-50, 100]) for (const paper of [0, 100]) for (const depth of [-100, 100]) for (const primary of ["#facc15", "#111111", "#ffffff", "#ff00ff"]) {
      const bad = audit(build(sanitize({ tint, tintHue: 120, contrast: contrastLevel, paper, depth, primary }))).filter((p) => !p.ok);
      expect(bad.map((p) => `${tint}/${contrastLevel}/${paper}/${depth}/${primary} ${p.scheme} ${p.label} ${p.ratio?.toFixed(2)}`)).toEqual([]);
    }
  });
  it("reports an exact brand colour that cannot be read, and repairs it on request", () => {
    const state = sanitize({ primary: "#facc15", exact: true });
    expect(build(state).light["--vui-primary"]).toBe("#facc15");
    const bad = audit(build(state)).filter((p) => !p.ok);
    expect(bad.map((p) => `${p.scheme} ${p.label}`)).toContain("light Links and active tabs on the page");
    expect(audit(build(repairAll(state))).every((p) => p.ok)).toBe(true);
    const one = bad.find((p) => p.scheme === "light");
    expect(repair(state, one).overrides.dark).toEqual({});
  });
});

describe("theme studio: in and out", () => {
  const state = () => withOverride(fromPreset(PRESETS.find((p) => p.id === "harbour"), "Dock 7"), "--vui-radius-full", "0.5rem");
  it("a link carries the whole theme and nothing it should not", () => {
    expect(decode(encode(state()))).toEqual(state());
    expect(encode(sanitize({})).length).toBeLessThan(6);
    for (const bad of ["", "%%%", "bnVsbA", btoa("[1]").replace(/=/g, ""), "x".repeat(20000)]) expect(decode(bad)).toBeNull();
    const hostile = decode(btoa(JSON.stringify({ name: "</style><script>", primary: "red;}", radius: 1e9, font: "evil", overrides: { light: { "--vui-background": "url(https://evil.example/x)", "--vui-surface": "red;} body{display:none", "--evil": "1" }, shared: { "--vui-font-sans": 'x"; } * { color: red' } } })).replace(/=/g, ""));
    expect(hostile).toEqual({ ...DEFAULTS, name: "stylescript", radius: 20, overrides: { shared: {}, light: {}, dark: {} } });
  });
  it("refuses values that load, run or close something", () => {
    for (const value of ["url(x)", "red;", "red}", "expression(1)", "var(--x)", "image-set(x)", "attr(title)", "/* x */ red", "\\75rl(x)", "#12345", ""]) expect(validValue("--vui-primary", value), value).toBe(false);
    for (const value of ["#123", "oklch(0.7 0.1 200)", "rgb(1 2 3 / 0.5)", "var(--vui-accent)", "color-mix(in oklab, red 20%, white)", "tomato"]) expect(validValue("--vui-primary", value), value).toBe(true);
    expect(validValue("--vui-not-a-token", "#123")).toBe(false);
  });
  it("writes CSS that reads back as the same theme", () => {
    for (const target of ["replace", "named"]) {
      const { state: back, refused } = importCss(sanitize({ name: "Dock 7" }), toCss(state(), { target }));
      expect(refused).toEqual([]);
      const [a, b] = [build(state()), build(back)];
      for (const scheme of SCHEMES) for (const token of TOKENS) expect(valueOf(b, token.name, scheme), `${target} ${scheme} ${token.name}`).toBe(valueOf(a, token.name, scheme));
    }
  });
  it("replaces light and dark, or adds two named themes; motion stays behind the reader's setting", () => {
    const css = toCss(sanitize({ name: "Dark", primary: "#0369a1", speed: 50, radius: 4 }));
    expect(readBlocks(css).map((b) => [b.selector, b.media])).toEqual([[":root", ""], [":root", "@media (prefers-reduced-motion: no-preference)"], [':where(:root), [data-theme="light"]', ""], ['[data-theme="dark"]', ""]]);
    expect(slugOf("Dark")).toBe("my-dark");
    expect(toSetup(sanitize({ name: "Dock 7" }), { target: "named" })).toContain('registerTheme("dock-7-dark", { label: "Dock 7 dark", category: "Brand" })');
    const named = readBlocks(toCss(sanitize({ name: "Dock 7", primary: "#0369a1" }), { target: "named" }));
    expect(named.find((b) => b.selector === '[data-theme="dock-7-dark"]').values["--vui-background"]).toBe(KIT.dark["--vui-background"]);
    expect(JSON.parse(toJson(state())).light.primary.$value).toBe(build(state()).light["--vui-primary"]);
  });
});
