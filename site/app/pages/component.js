/*
 * One documentation page per component, filled from data: the options and types come from the JSDoc in the source
 * (virtual:vui-api), descriptions and examples from site/meta, methods and CSS from the live instance.
 */
import { destroyWithin, exampleCode, knobsFor, markBlocks, run, variantExamples } from "../examples.js";
import { href, slug } from "../router.js";
import { readMember } from "../../source.js";

const code = (h, text) => h("code", {}, text);

/** A tokened surface that can show light or dark on its own, independent of the page theme. */
function stage(h, { label, wide } = {}) {
  return h("div", { class: "site-stage", "data-wide": wide ? "" : null, role: "group", "aria-label": label ?? "Preview" });
}

/** Methods and properties the instance carries (own keys), with descriptions where site/meta/methods.js has them. */
function methodRows(h, instance, METHODS) {
  if (!(instance instanceof Node)) return [];
  const kebab = /** @type {Element} */ (instance).getAttribute?.("data-vui") ?? "";
  return Object.keys(instance).filter((key) => !key.startsWith("_")).map((key) => {
    const value = instance[key];
    const signature = typeof value === "function" ? `${key}(${/^[^(]*\(([^)]*)\)/.exec(String(value))?.[1] ? "…" : ""})` : key;
    return [code(h, signature), typeof value === "function" ? "Method" : "Property", METHODS[`${kebab}.${key}`] ?? METHODS[key] ?? ""];
  }).sort((a, b) => a[0].textContent.localeCompare(b[0].textContent));
}

/** Class names used by the live instances, and the custom properties their style rules read. */
function styling(nodes) {
  const classes = new Set();
  for (const node of nodes) for (const el of [node, ...node.querySelectorAll("*")]) for (const name of el.classList) if (name.startsWith("vui-")) classes.add(name);
  const variables = new Set();
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText && [...rule.selectorText.matchAll(/\.(vui-[\w-]+)/g)].some(([, name]) => classes.has(name))) {
        for (const [, name] of rule.cssText.matchAll(/var\((--vui-[\w-]+)/g)) variables.add(name);
      }
      if (rule.cssRules) visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { visit(sheet.cssRules); } catch { /* a sheet from another origin refuses */ } }
  return { classes: [...classes].sort(), variables: [...variables].sort() };
}

function table(h, label, heads, rows) {
  return h("div", { class: "site-table", tabindex: "0", role: "region", "aria-label": `${label} table` },
    h("table", {}, h("thead", {}, h("tr", {}, heads.map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, rows.map(([first, ...rest]) => h("tr", {}, h("th", { scope: "row" }, first), rest.map((cell) => h("td", {}, cell)))))));
}

/** JSDoc text is hard wrapped in the source: join the lines, keep paragraphs. */
const prose = (text) => text.replace(/`/g, "").replace(/(?<!\n)\n(?![\n-])/g, " ");

export function componentPage(ctx, component) {
  const { lib, api, META, METHODS, OPTIONS, catalog } = ctx;
  const { h, Alert, Badge, Button, CodeBlock, NativeSelect, SegmentedControl, Switch, Input, Tabs } = lib;
  const name = component.name;
  const entry = api.get(name);
  const meta = META[name];
  const describe = (option) => option.desc || OPTIONS[`${name}.${option.name}`] || OPTIONS[option.name] || "";
  const instances = [];
  const cleanups = [];
  const sections = [];
  const addSection = (title, ...body) => {
    const id = slug(title);
    sections.push({ id, title });
    return h("section", { class: "site-section" }, h("h2", { id: `s-${id}`, "data-section": id, tabindex: "-1" }, title), ...body);
  };

  /* ---- 1. title ---- */
  const formBadge = h("span", { class: "site-badges__slot" });
  const head = h("header", { class: "site-page__head" },
    h("p", { class: "site-kicker" }, h("a", { href: `#/components/${catalog.groups.find((g) => g.category === component.category).items[0].id}` }, component.category)),
    h("h1", { tabindex: "-1" }, component.title),
    h("p", { class: "site-lead" }, meta.d),
    h("div", { class: "site-badges" },
      h("code", { class: "site-signature" }, `${name}(options) → HTMLElement`),
      formBadge));

  /* ---- 2 + 3. live preview, knobs and the code that runs ---- */
  const knobs = knobsFor(entry);
  const overrides = {};
  const preview = stage(h, { label: `${component.title} preview` });
  const codeSlot = h("div", { class: "site-code-slot" });
  let liveCode = "";
  let basicInstance = null;
  function renderPreview() {
    destroyWithin(preview);
    preview.replaceChildren();
    liveCode = exampleCode(name, meta, overrides);
    const { created, error } = run(lib, liveCode, preview, name);
    basicInstance = created[0] ?? null;
    if (error) preview.replaceChildren(Alert({ variant: "error", title: "This example failed to run", description: String(error.message ?? error), className: "site-example-error" }));
    markBlocks(preview);
    destroyWithin(codeSlot);
    codeSlot.replaceChildren(CodeBlock({ code: liveCode, language: "javascript", label: `${component.title} example code` }));
  }
  const controls = knobs.map((knob) => {
    const written = readMember(meta.o, knob.name);
    let fallback;
    try { fallback = JSON.parse(knob.def); } catch { fallback = undefined; }
    const start = written ?? fallback;
    const set = (value) => {
      if (value === undefined || value === "") delete overrides[knob.name];
      else overrides[knob.name] = value;
      renderPreview();
    };
    let control;
    let reset;
    if (knob.kind === "boolean") {
      control = Switch({ label: knob.name, size: "sm", defaultChecked: start === true, onChange: (on) => set(on) });
      reset = () => control.setValue?.(start === true);
    } else if (knob.kind === "choice") {
      const options = [...(start === undefined ? [{ value: "", label: "default" }] : []), ...knob.choices.map((c) => ({ value: c, label: c }))];
      control = NativeSelect({ label: knob.name, size: "sm", options, defaultValue: start ?? "", onChange: (value) => set(value || undefined) });
      reset = () => control.setValue?.(start ?? "");
    } else {
      control = Input({ label: knob.name, size: "sm", type: knob.kind === "number" ? "number" : "text", defaultValue: start === undefined ? "" : String(start),
        onChange: (value) => set(value === "" ? undefined : knob.kind === "number" ? Number(value) : value) });
      reset = () => control.setValue?.(start === undefined ? "" : String(start));
    }
    control.dataset.option = knob.name;
    control.dataset.kind = knob.kind;
    return { control, reset };
  });
  const themeSegment = SegmentedControl({ label: "Preview theme", size: "sm", defaultValue: "page",
    options: [{ value: "page", label: "Page" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }],
    onChange: (value) => { for (const el of page.querySelectorAll(".site-stage")) { if (value === "page") el.removeAttribute("data-theme"); else el.setAttribute("data-theme", value); } } });
  const resetButton = Button({ label: "Reset", variant: "ghost", size: "sm", iconStart: "rotate-ccw", onClick: () => {
    for (const key of Object.keys(overrides)) delete overrides[key];
    for (const c of controls) c.reset();
    renderPreview();
  } });
  const playground = h("div", { class: "site-demo", "data-demo": "playground" },
    h("div", { class: "site-demo__bar" }, h("span", { class: "site-demo__title" }, "Live preview"), themeSegment, resetButton),
    preview,
    controls.length ? h("div", { class: "site-knobs", role: "group", "aria-label": "Change options" },
      h("div", { class: "site-knobs__fields" }, controls.filter((c) => c.control.dataset.kind !== "boolean").map((c) => c.control)),
      h("div", { class: "site-knobs__toggles" }, controls.filter((c) => c.control.dataset.kind === "boolean").map((c) => c.control))) : null,
    codeSlot);
  renderPreview();

  /* ---- 4. examples ---- */
  const exampleNodes = [];
  for (const group of variantExamples(entry)) {
    const cells = group.each.map((over, i) => {
      // Disabled and loading examples are inactive on purpose (WCAG 1.4.3 exempts them); the browser check skips their contrast.
      const inactive = over.disabled === true || over.loading === true;
      const cell = h("div", { class: "site-variant", "data-inactive": inactive ? "" : null }, h("span", { class: "site-variant__label" }, group.labels[i]));
      const target = h("div", { class: "site-variant__body" });
      cell.append(target);
      const { created, error } = run(lib, exampleCode(name, meta, over), target, name);
      instances.push(...created);
      if (error) target.replaceChildren(Alert({ variant: "error", title: "Example failed", description: String(error.message ?? error), className: "site-example-error" }));
      return cell;
    });
    const source = group.each.map((over) => exampleCode(name, meta, over)).join("\n");
    exampleNodes.push(h("div", { class: "site-example" }, h("h3", {}, group.title),
      h("div", { class: "site-stage site-stage--row", role: "group", "aria-label": `${component.title}: ${group.title.toLowerCase()}` }, cells),
      CodeBlock({ code: source, language: "javascript", label: `${group.title} code` })));
  }
  // hand-written recipes (site/meta/recipes.js): real tasks for the pages people read most
  for (const recipe of ctx.RECIPES[name] ?? []) {
    const recipeStage = stage(h, { label: `${component.title}: ${recipe.title}`, wide: true });
    recipeStage.classList.add("site-stage--recipe");
    const runRecipe = () => {
      destroyWithin(recipeStage);
      recipeStage.replaceChildren();
      const { created, error } = run(lib, recipe.code, recipeStage, name);
      instances.push(...created);
      if (error) recipeStage.replaceChildren(Alert({ variant: "error", title: "This example failed to run", description: String(error.message ?? error), className: "site-example-error" }));
      markBlocks(recipeStage);
    };
    runRecipe();
    exampleNodes.push(h("div", { class: "site-example", "data-demo": "recipe" },
      h("div", { class: "site-example__head" }, h("h3", {}, recipe.title), Button({ label: "Run again", variant: "ghost", size: "sm", iconStart: "rotate-ccw", onClick: runRecipe })),
      h("p", { class: "site-example__text" }, recipe.text),
      recipeStage, CodeBlock({ code: recipe.code, language: "javascript", label: `${recipe.title} code` })));
  }
  // more live examples (site/meta/examples.js): complete tasks, each with its own stage and code
  for (const example of ctx.EXAMPLES[name] ?? []) {
    const exampleStage = stage(h, { label: `${component.title}: ${example.title}`, wide: true });
    exampleStage.classList.add("site-stage--example");
    const runExample = () => {
      destroyWithin(exampleStage);
      exampleStage.replaceChildren();
      const { created, error } = run(lib, example.code, exampleStage, name);
      instances.push(...created);
      if (error) exampleStage.replaceChildren(Alert({ variant: "error", title: "This example failed to run", description: String(error.message ?? error), className: "site-example-error" }));
      markBlocks(exampleStage);
    };
    runExample();
    exampleNodes.push(h("div", { class: "site-example", "data-demo": "example" },
      h("div", { class: "site-example__head" }, h("h3", {}, example.title), Button({ label: "Run again", variant: "ghost", size: "sm", iconStart: "rotate-ccw", onClick: runExample })),
      exampleStage, CodeBlock({ code: example.code, language: "javascript", label: `${example.title} code` })));
  }
  const advancedStage = stage(h, { label: `${component.title} advanced example`, wide: true });
  let advancedInstance = null;
  const runAdvanced = () => {
    destroyWithin(advancedStage);
    advancedStage.replaceChildren();
    const { created, error } = run(lib, meta.a, advancedStage, name);
    advancedInstance = created[0] ?? null;
    if (error) advancedStage.replaceChildren(Alert({ variant: "error", title: "This example failed to run", description: String(error.message ?? error), className: "site-example-error" }));
    markBlocks(advancedStage);
  };
  runAdvanced();
  exampleNodes.push(h("div", { class: "site-example", "data-demo": "advanced" },
    h("div", { class: "site-example__head" }, h("h3", {}, "In context"), Button({ label: "Run again", variant: "ghost", size: "sm", iconStart: "rotate-ccw", onClick: runAdvanced })),
    advancedStage, CodeBlock({ code: meta.a, language: "javascript", label: "Advanced example code" })));

  /* ---- 5 + 6. options, events, methods ---- */
  const events = entry.options.filter((o) => /^on[A-Z]/.test(o.name));
  const options = entry.options.filter((o) => !/^on[A-Z]/.test(o.name));
  const rows = (list) => list.map((o) => [h("span", {}, code(h, o.name), o.required ? h("span", { class: "site-required" }, " required") : null), code(h, o.type), o.def ? code(h, o.def) : h("span", { class: "site-muted" }, "—"), describe(o)]);
  const methodsAt = h("div", {});
  const stylingAt = h("div", {});

  /* ---- 7-10. keyboard, accessibility, theming, install ---- */
  const keyboard = meta.k
    ? table(h, "Keyboard", ["Keys", "What happens"], meta.k.map((line) => { const at = line.lastIndexOf(": "); return at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at + 2)]; }))
    : h("p", {}, "No keys of its own. Anything focusable inside it behaves like the native element.");
  const install = Tabs({ label: "Import", tabs: [
    { id: "entry", label: "This component", content: CodeBlock({ language: "javascript", label: "Import this component",
      code: `import { ${name} } from "@vemox/vanilla-ui/${component.id}";\nimport "@vemox/vanilla-ui/styles/base.css";\nimport "@vemox/vanilla-ui/${component.id}/styles.css";` }) },
    { id: "root", label: "Everything", content: CodeBlock({ language: "javascript", label: "Import from the root entry",
      code: `import { ${name} } from "@vemox/vanilla-ui";\nimport "@vemox/vanilla-ui/styles.css";` }) },
  ] });
  const valuePair = [["value", "defaultValue"], ["checked", "defaultChecked"], ["pressed", "defaultPressed"], ["open", "defaultOpen"], ["page", "defaultPage"]]
    .find(([a, b]) => entry.options.some((o) => o.name === a) && entry.options.some((o) => o.name === b));

  const page = h("article", { class: "site-page site-page--component", "data-component": name },
    head,
    addSection("Preview", playground),
    addSection("Examples", ...exampleNodes),
    entry.text ? addSection("Usage notes", h("div", { class: "site-prose" }, prose(entry.text).split(/\n\n+/).map((p) => h("p", {}, p)))) : null,
    addSection("Options", options.length ? table(h, "Options", ["Option", "Type", "Default", "Description"], rows(options)) : h("p", {}, "No options."),
      valuePair ? h("p", { class: "site-note" }, "Pass ", code(h, valuePair[0]), " to control it: input reports the change and the display moves when you pass the new value. Pass ", code(h, valuePair[1]), " (or nothing) and it keeps its own state.") : null),
    addSection("Events and methods", events.length ? table(h, "Callbacks", ["Callback", "Type", "Default", "Description"], rows(events)) : h("p", {}, "No callbacks."), methodsAt),
    addSection("Keyboard", keyboard),
    addSection("Accessibility", h("p", {}, meta.x)),
    addSection("Theming", stylingAt),
    addSection("Install", install),
    meta.r?.length ? addSection("Related", h("ul", { class: "site-related", role: "list" }, meta.r.map((r) => {
      const other = catalog.byName.get(r);
      return h("li", {}, h("a", { href: other ? other.href : href("utilities", r) }, other ? other.title : r));
    }))) : null);

  const ready = () => {
    // Several examples of one component can carry the same landmark name, and two code blocks can share a title ("Variants
    // code" for the variant group and for an example called Variants); number the repeats so landmarks stay unique.
    const seen = new Map();
    for (const el of page.querySelectorAll(".site-stage :is([role=region], nav, section, aside, form)[aria-label], pre[role=region][aria-label]")) {
      const name = el.getAttribute("aria-label");
      const n = (seen.get(name) ?? 0) + 1;
      seen.set(name, n);
      if (n > 1) el.setAttribute("aria-label", `${name} (example ${n})`);
    }
    for (const el of page.querySelectorAll(".site-stage:not(.site-stage--row), .site-variant__body")) markBlocks(el);
    const instance = basicInstance ?? advancedInstance;
    if (instance && typeof instance.getValue === "function") formBadge.replaceChildren(Badge({ label: "Form control", variant: "primary", size: "sm" }));
    const methods = methodRows(h, instance, METHODS);
    methodsAt.replaceChildren(methods.length ? table(h, "Methods and properties", ["Name", "Kind", "Description"], methods) : h("p", {}, "The returned element has no methods of its own."),
      h("p", { class: "site-note" }, "Every component has ", code(h, "destroy()"), ": it removes listeners, timers and floating parts and takes the element out of the page."));
    const { classes, variables } = styling([basicInstance, advancedInstance, ...instances].filter((n) => n instanceof Element));
    stylingAt.replaceChildren(
      h("p", {}, "Restyle it with theme tokens or its classes. Components read only semantic ", code(h, "--vui-*"), " tokens, so a theme file changes them all."),
      classes.length ? table(h, "Classes and tokens", ["Kind", "Names"], [["Classes", h("div", { class: "site-chips" }, classes.map((c) => code(h, `.${c}`)))],
        ...(variables.length ? [["Tokens", h("div", { class: "site-chips" }, variables.map((v) => code(h, v)))]] : [])]) : null);
  };
  const destroy = () => { destroyWithin(page); for (const fn of cleanups) fn(); };
  return { node: page, sections, ready, destroy, title: component.title };
}
