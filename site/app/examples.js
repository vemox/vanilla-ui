/*
 * Running the examples. Example code is first-party text bundled at build time (site/meta); it runs with
 * `new Function` and the library in scope. Nothing from the URL, storage or the network is ever run.
 */
import { withMembers } from "../source.js";
import { sample } from "../samples.js";

/** Failures seen while running examples, for the page's alert and the browser check that lists them. */
export const failures = [];

/**
 * Run example source with the library in scope; `mount` is where it appends. Returns the elements the named component
 * created and the error, if it threw.
 */
export function run(lib, code, mount, name) {
  const created = [];
  const scope = { ...lib, mount, sample };
  if (name && typeof lib[name] === "function") scope[name] = (...args) => { const result = lib[name](...args); created.push(result); return result; };
  try {
    new Function(...Object.keys(scope), `"use strict";\n${code}`)(...Object.values(scope));
    return { created, error: null };
  } catch (error) {
    failures.push({ name, message: String(error?.message ?? error) });
    console.warn(`Example for ${name} failed: ${error?.message ?? error}`);
    return { created, error };
  }
}

/** Destroy every library component inside `node` (innermost first), so listeners and floating parts go with them. */
export function destroyWithin(node) {
  for (const el of [...node.querySelectorAll("[data-vui]")].reverse()) /** @type {any} */ (el).destroy?.();
}

/** The code of the basic example with some options changed. `meta.t` is the template ($ = the options literal). */
export function exampleCode(name, meta, overrides = {}) {
  const template = meta.t ?? `mount.append(${name}($));`;
  const literal = withMembers(meta.o, overrides);
  return template.replace("...$", () => literal.trim().slice(1, -1).trim().replace(/,$/, "")).replace("$", () => literal);
}

/** Options that make poor controls: callbacks, ids, class names, data and content. */
const NO_KNOB = new Set(["id", "name", "className", "ariaLabel", "storageKey", "persistKey", "value", "checked", "pressed", "open", "page", "rowOrder",
  "expandedIds", "selectedIds", "sort", "query", "filters", "pageSize", "current", "storage", "container", "target", "rules", "fallback"]);
const TEXT_KNOBS = new Set(["label", "title", "description", "placeholder", "error", "text", "message", "hint", "caption", "heading", "confirmLabel", "cancelLabel"]);

/** Knobs for the basic example: choices, booleans, short text and numbers, choices first. At most ten. */
export function knobsFor(entry) {
  const list = [];
  for (const option of entry.options) {
    if (NO_KNOB.has(option.name) || /^on[A-Z]/.test(option.name) || /^default[A-Z]/.test(option.name)) continue;
    // `type` is the native input type, inherited by every text-like field; only Input itself is meant to switch it
    if (option.name === "type" && entry.name !== "Input") continue;
    if (option.choices?.length > 1) list.push({ ...option, kind: "choice" });
    else if (option.type === "boolean") list.push({ ...option, kind: "boolean" });
    else if (option.type === "string" && TEXT_KNOBS.has(option.name)) list.push({ ...option, kind: "text" });
    else if (option.type === "number") list.push({ ...option, kind: "number" });
  }
  const rank = { choice: 0, boolean: 1, text: 2, number: 3 };
  return list.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, 10);
}

/** The editors inherit `size` from the shared field options but have their own text-size control: no row of three equal editors. */
const FIXED_SIZE = new Set(["CodeEditor", "RichTextEditor"]);

/**
 * Variant examples from the option metadata: one row per size, per variant or tone, and single examples for
 * disabled, loading and error, when the component has those options. Nothing is invented: an option that does not
 * exist gets no example.
 */
export function variantExamples(entry) {
  const byName = new Map(entry.options.map((o) => [o.name, o]));
  const out = [];
  for (const key of ["variant", "tone", "size"]) {
    const option = byName.get(key);
    if (key === "size" && FIXED_SIZE.has(entry.name)) continue;
    if (option?.choices?.length > 1) out.push({ title: key === "size" ? "Sizes" : key === "tone" ? "Tones" : "Variants", each: option.choices.map((choice) => ({ [key]: choice })), labels: option.choices });
  }
  const states = [];
  if (byName.get("disabled")?.type === "boolean") states.push(["Disabled", { disabled: true }]);
  if (byName.get("loading")?.type === "boolean") states.push(["Loading", { loading: true }]);
  if (byName.has("error") && /string|any/.test(byName.get("error").type ?? "")) states.push(["Error", { error: "Something needs fixing." }]);
  if (byName.get("readOnly")?.type === "boolean") states.push(["Read only", { readOnly: true }]);
  if (states.length) out.push({ title: "States", each: states.map(([, o]) => o), labels: states.map(([l]) => l) });
  return out;
}

/**
 * Stages lay their children out in a wrapping row. Components that render as blocks (fields, tables, cards) take
 * the full row; inline ones (buttons, badges) sit side by side. Needs the stage in the document to read styles.
 */
export function markBlocks(stage) {
  if (!stage.isConnected) return;
  // Children of a flex container are blockified; read their own display with the stage briefly laid out as a block.
  const before = stage.style.display;
  stage.style.display = "block";
  const blocks = [...stage.children].map((child) => { const display = getComputedStyle(child).display; return !display.startsWith("inline") && display !== "contents" && display !== "none" && !child.matches(".vui-bubble"); });
  stage.style.display = before;
  [...stage.children].forEach((child, i) => child.toggleAttribute("data-block", blocks[i]));
}
