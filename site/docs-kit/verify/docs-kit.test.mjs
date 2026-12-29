import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { hashAll, problems } from "./manifest.mjs";
import { SITE } from "../studio/defaults.js";
import { audit, build, DEFAULTS, derive, surprise, valueOf } from "../studio/model.js";
import { decode, difference, encode, importText } from "../studio/codec.js";

const kit = join(dirname(fileURLToPath(import.meta.url)), "..");

test("no kit file was changed", () => assert.deepEqual(problems(kit), []));

test("the lock names this kit", (t) => {
  let lock;
  try { lock = JSON.parse(readFileSync(`${kit}.lock`, "utf8")); } catch { return t.skip("no lock beside this copy"); }
  assert.equal(lock.manifest, createHash("sha256").update(readFileSync(join(kit, "MANIFEST.sha256"))).digest("hex"));
});

test("the untouched theme is tokens.css", () => {
  const css = readFileSync(join(kit, "tokens.css"), "utf8");
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const built = build(DEFAULTS);
  let count = 0;
  for (const [, selector, body] of blocks) {
    const scheme = /dark/.test(selector) ? "dark" : "light";
    for (const [, raw, value] of body.matchAll(/(--dk-[\w-]+):\s*([^;]+);/g)) {
      const name = `--vui-${raw.slice(5)}`;
      if (!(name in SITE.light || name in SITE.dark || name in SITE.shared)) continue;
      assert.equal(valueOf(built, name, scheme), value.trim(), `${raw} in ${scheme}`);
      count += 1;
    }
  }
  assert.equal(count, Object.keys(SITE.light).length + Object.keys(SITE.dark).length + Object.keys(SITE.shared).length);
  assert.deepEqual(difference(built).light, {});
});

test("the untouched theme passes every check", () => assert.deepEqual(audit(build(DEFAULTS)).filter((row) => row.ok === false), []));

test("200 surprise themes pass every check after repair", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i += 1) assert.deepEqual(audit(derive(surprise(DEFAULTS, {}, random)).built).filter((row) => row.ok === false), []);
});

test("a theme can be packed and pasted", () => {
  const state = { ...DEFAULTS, primary: "#a13d63", radius: 10, parts: { other: { size: 3, colours: { one: "#123456" } } } };
  assert.deepEqual(decode(encode(state)), state);
  const css = ':root { --vui-radius-md: 0.5rem } [data-theme="dark"] { --vui-primary: #ff00aa }';
  const pasted = importText(DEFAULTS, css).state;
  assert.equal(valueOf(build(pasted), "--vui-primary", "dark"), "#ff00aa");
  assert.equal(valueOf(build(pasted), "--vui-primary", "light"), valueOf(build(DEFAULTS), "--vui-primary", "light"));
});

test("unsafe values are refused", () => {
  const { refused, state } = importText(DEFAULTS, ":root{--vui-primary:url(x);--vui-shadow-sm:url(//x)}");
  assert.ok(refused.includes("--vui-primary"));
  assert.ok(refused.includes("--vui-shadow-sm"));
  assert.deepEqual(state.overrides.light, {});
  assert.equal(decode("not a link"), null);
});

test("chrome stylesheets do not declare library tokens", () => {
  for (const [name] of hashAll(kit)) {
    if (!name.endsWith(".css")) continue;
    const text = readFileSync(join(kit, name), "utf8");
    assert.equal(text.includes("--vui-") || text.includes("--charts-"), false, name);
  }
});

test("the kit knows neither library", () => {
  for (const [name] of hashAll(kit)) {
    if (!/\.(?:js|css|ts|mjs|html)$/.test(name) || name.startsWith("verify/")) continue;
    const text = readFileSync(join(kit, name), "utf8");
    for (const word of [/#kit-/, /@vemox\//, /vanilla-(?:ui|charts)/, new RegExp(["data", "vui"].join("-")), /(?<![-\w])vui-[a-z]/, /--charts-/, /\bcc-[a-z]/]) assert.ok(!word.test(text), `${name} holds ${word}`);
    for (const [, one, two] of text.matchAll(/^(?:import|export)\b(?:[^;"()]*\bfrom)?\s*"([^"]+)"|\bimport\("([^"]+)"\)/gm)) assert.match(one ?? two, /^\.\.?\//, `${name} imports ${one ?? two}`);
  }
});
