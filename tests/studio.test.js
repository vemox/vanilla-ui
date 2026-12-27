/** What this site adds to the theme studio of the docs kit (the kit itself is tested by site/docs-kit/verify). */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { SITE } from "../site/docs-kit/studio/defaults.js";
import { importText } from "../site/docs-kit/studio/codec.js";
import { build, DEFAULTS, fromPreset, PRESETS, sanitize, SCHEMES, SLATE_DEFAULTS, valueOf, withOverride } from "../site/docs-kit/studio/model.js";
import { BASES, readBlocks, TOKENS, validValue } from "../site/docs-kit/studio/tokens.js";
import { toCss, toJson, toSetup } from "../site/app/studio/export.js";
import { libraryDefaults } from "../site/theme-defaults.js";

const LIBRARY = libraryDefaults();
const harbour = () => withOverride(fromPreset(PRESETS.find((preset) => preset.id === "harbour"), "Dock 7"), "--vui-radius-full", "0.5rem");

describe("the library's own values", () => {
  it("are read from the stylesheets the package ships", () => {
    expect(LIBRARY.light["--vui-primary"]).toBe("#1f52e6");
    expect(LIBRARY.dark["--vui-primary"]).toBe("#3fa2ff");
    expect(LIBRARY.shared["--vui-radius-md"]).toBe("0.5625rem");
    expect(Object.keys(LIBRARY.light).sort()).toEqual(Object.keys(LIBRARY.dark).sort());
    const known = { ...LIBRARY.shared, ...LIBRARY.light };
    expect(TOKENS.filter((token) => !(token.name in known)).map((token) => token.name)).toEqual([]);
  });
  it("are the ones the kit knows as the library default", () => {
    const wrong = [];
    for (const scope of ["shared", ...SCHEMES]) for (const [name, value] of Object.entries(BASES.slate[scope])) if (name in LIBRARY[scope] && LIBRARY[scope][name] !== value) wrong.push(`${scope} ${name}: ${LIBRARY[scope][name]}, the kit says ${value}`);
    expect(wrong).toEqual([]);
  });
});

describe("exports", () => {
  it("of the untouched theme turn the library's look into the look of the docs", () => {
    const built = build(importText(SLATE_DEFAULTS, toCss(DEFAULTS)).state);
    for (const scheme of SCHEMES) for (const [name, value] of Object.entries(SITE[scheme])) expect(valueOf(built, name, scheme), `${name} in ${scheme}`).toBe(value);
  });
  it("read back as the same theme, also as a named one", () => {
    for (const options of [{}, { complete: true }, { named: true }]) {
      const { state, refused } = importText({ ...SLATE_DEFAULTS, name: "Dock 7" }, toCss(harbour(), options));
      expect(refused).toEqual([]);
      const [wanted, got] = [build(harbour()), build(state)];
      for (const scheme of SCHEMES) for (const token of TOKENS) if (!token.short.startsWith("code-") && token.name !== "--vui-motion-scale") expect(valueOf(got, token.name, scheme), `${JSON.stringify(options)} ${scheme} ${token.name}`).toBe(valueOf(wanted, token.name, scheme));
    }
  });
  it("replace light and dark, or add two named themes; motion stays behind the reader's setting", () => {
    const css = toCss(sanitize({ name: "Quick", primary: "#0369a1", speed: 50 }));
    expect(readBlocks(css).filter((block) => block.media).map((block) => block.media)).toEqual(["@media (prefers-reduced-motion: no-preference)"]);
    expect(css).toContain('[data-theme="dark"] {');
    expect(toCss(harbour(), { named: true })).toContain('[data-theme="dock-7-dark"] {');
    expect(toSetup(harbour(), { named: true })).toContain('registerTheme("dock-7-dark", { label: "Dock 7 dark", category: "Brand" })');
    expect(JSON.parse(toJson(harbour())).light.primary.$value).toBe(build(harbour()).light["--vui-primary"]);
  });
});

describe("untrusted themes", () => {
  it("values that load, run or close something are refused", () => {
    for (const value of ["url(x)", "red;", "red}", "expression(1)", "image-set(x)", "attr(title)", "/* x */ red", "\\75rl(x)", "#12345", ""]) expect(validValue("--vui-primary", value), value).toBe(false);
    for (const value of ["#123", "oklch(0.7 0.1 200)", "rgb(1 2 3 / 0.5)"]) expect(validValue("--vui-primary", value), value).toBe(true);
    expect(validValue("--vui-not-a-token", "#123")).toBe(false);
  });
});

describe("links of the old studio", () => {
  let decode;
  beforeAll(async () => {
    window.matchMedia ??= () => ({ matches: false, addEventListener() {} });
    new Function(readFileSync("site/docs-kit/boot.js", "utf8"))();
    const [{ setPlugin }, { plugin }] = await Promise.all([import("../site/docs-kit/plugin.js"), import("../site/app/studio/plugin.js")]);
    setPlugin(plugin);
    ({ decode } = await import("../site/docs-kit/studio/codec.js"));
  });
  const pack = (value) => btoa(JSON.stringify(value)).replace(/=/g, "");

  it("start from the library's look and keep every choice", () => {
    const state = decode(pack({ name: "Berry", primary: "#a13d63", radius: 0, overrides: { dark: { "--vui-border": "#445566" } } }));
    expect(state).toEqual({ ...SLATE_DEFAULTS, name: "Berry", primary: "#a13d63", radius: 0, overrides: { shared: {}, light: {}, dark: { "--vui-border": "#445566" } } });
  });
  it("lose everything hostile", () => {
    const hostile = decode(pack({ name: "</style><script>", primary: "red;}", radius: 1e9, font: "evil", overrides: { light: { "--vui-background": "url(https://evil.example/x)", "--evil": "1" }, shared: { "--vui-font-sans": 'x"; } * { color: red' } } }));
    expect(hostile.name).not.toMatch(/[<>/]/);
    expect(hostile).toEqual({ ...SLATE_DEFAULTS, name: hostile.name, radius: 20 });
    for (const bad of ["", "%%%", "bnVsbA", pack([1]), "x".repeat(20000)]) expect(decode(bad)).toBeNull();
  });
});
