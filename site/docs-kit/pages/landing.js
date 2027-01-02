import { copyButton, h, icon } from "../dom.js";
import { codeBlock } from "../code.js";
import { livingCall } from "../call.js";
import { getPlugin } from "../plugin.js";
import { notice, priceTeaser } from "./pricing.js";
import { onTheme, theme } from "../theme.js";

const FIRST = 16;
let shipSerial = 0;

function installBoard(install, use) {
  const name = String(install).replace(/^(?:npm|pnpm|yarn|bun|deno)\s+(?:install|add|i)\s+(?:npm:)?/, "").trim();
  const managers = [
    ["npm", `npm install ${name}`],
    ["pnpm", `pnpm add ${name}`],
    ["yarn", `yarn add ${name}`],
    ["bun", `bun add ${name}`],
    ["deno", `deno add npm:${name}`],
  ];
  const serial = shipSerial += 1;
  let current = 0;
  const line = (command) => {
    const [tool, verb, ...rest] = command.split(" ");
    return [h("b", {}, tool), ` ${verb} `, h("em", {}, rest.join(" "))];
  };
  const code = h("code", {}, line(managers[0][1]));
  const tabs = managers.map(([label], index) => h("button", {
    type: "button",
    role: "tab",
    id: `dk-ship-${serial}-${label}`,
    "aria-selected": index === 0 ? "true" : "false",
    "aria-controls": `dk-ship-panel-${serial}`,
    tabindex: index === 0 ? "0" : "-1",
  }, label));
  const select = (index) => {
    current = index;
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    code.replaceChildren(...line(managers[index][1]));
  };
  tabs.forEach((tab, index) => tab.addEventListener("click", () => { select(index); tab.focus(); }));
  const list = h("div", { class: "dk-ship__tabs", role: "tablist", "aria-label": "Package manager" }, ...tabs);
  list.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "Home" ? -current : event.key === "End" ? managers.length - 1 - current : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = (current + step + managers.length) % managers.length;
    select(next);
    tabs[next].focus();
  });
  const panel = h("div", { class: "dk-ship__line", id: `dk-ship-panel-${serial}`, role: "tabpanel", "aria-labelledby": tabs[0].id }, h("span", { class: "dk-ship__prompt", "aria-hidden": "true" }, "$"), code, copyButton(() => managers[current][1], { name: "install command", quiet: true }));
  tabs.forEach((tab) => tab.addEventListener("click", () => panel.setAttribute("aria-labelledby", tab.id)));
  const first = String(use).split("\n").filter((text) => /^import\s/.test(text)).slice(0, 2).join("\n");
  return h("div", { class: "dk-ship", "data-theme": "dark" },
    list,
    panel,
    first ? h("div", { class: "dk-ship__use" }, codeBlock(first, { label: "Import lines", bare: true }).el) : null);
}

function startSection({ config, content }) {
  const guide = content.guides[0];
  const points = ["No runtime dependencies", "ES modules with TypeScript types", config.pricing ? "Free for noncommercial use" : null].filter(Boolean);
  return h("div", { class: "dk-start" },
    h("div", { class: "dk-start__lead" },
      h("p", { class: "dk-start__kicker" }, `Version ${config.version}`),
      h("h2", { class: "dk-start__title", id: "dk-start" }, "Install it in one line"),
      h("ul", { class: "dk-start__points" }, points.map((point) => h("li", {}, point))),
      h("div", { class: "dk-start__actions" }, guide ? h("a", { class: "dk-btn", "data-primary": true, href: `#/guides/${guide.id}` }, guide.title) : null, config.pricing ? h("a", { class: "dk-btn", href: "#/pricing" }, "Pricing") : null, h("a", { class: "dk-btn", href: "#/guides/speed" }, "Benchmark"), h("a", { class: "dk-btn", "data-quiet": true, href: "#/changelog" }, "Changelog"))),
    installBoard(content.install, content.usage.code));
}

export function fit(host, least = 0.5) {
  const style = getComputedStyle(host);
  const room = { wide: host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), high: host.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) };
  let [wide, high] = [0, 0];
  for (const node of host.children) { wide = Math.max(wide, node.scrollWidth, node.offsetWidth); high += Math.max(node.offsetHeight, node.scrollHeight > node.offsetHeight + 1 && getComputedStyle(node).overflowY === "visible" ? node.scrollHeight : 0); }
  const over = Math.max(wide / room.wide, high / room.high);
  if (over > 1.01) for (const node of host.children) node.style.zoom = String(Math.max(least, Math.floor(100 / over) / 100));
}

export function gallery(content, { onCount } = {}) {
  const grid = h("div", { class: "dk-gallery__grid" });
  const live = new Map();
  const drop = (cell) => {
    live.get(cell)?.();
    live.delete(cell);
    cell.firstElementChild.replaceChildren();
  };
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) { if (live.has(target)) drop(target); continue; }
      if (live.has(target)) continue;
      const host = target.firstElementChild;
      let clean = null;
      try { clean = content.mount(target.item, host, { compact: true }); } catch (error) { host.replaceChildren(h("p", { class: "dk-gallery__fail" }, `Could not draw: ${error.message}`)); }
      live.set(target, clean ?? (() => {}));
      requestAnimationFrame(() => fit(host));
    }
  }, { rootMargin: "240px 0px" });
  const cells = content.items.map((item) => {
    const cell = h("article", { class: "dk-gallery__cell" }, h("div", { class: "dk-gallery__stage", role: "group", "aria-label": `${item.title}, live` }), h("a", { href: item.href }, h("span", {}, item.title), h("span", {}, item.group)));
    cell.item = item;
    return cell;
  });
  const byGroup = new Map();
  for (const cell of cells) byGroup.set(cell.item.group, [...(byGroup.get(cell.item.group) ?? []), cell]);
  const first = content.featured?.length ? content.featured.map((id) => cells.find((cell) => cell.item.id === id)).filter(Boolean)
    : Array.from({ length: Math.ceil(FIRST / byGroup.size) + FIRST }, (_, i) => [...byGroup.values()].flatMap((list) => list[i] ?? [])).flat();
  let all = false;
  const show = (query = "") => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = words.length ? cells.filter(({ item }) => { const text = `${item.title} ${item.name} ${item.group} ${(item.keywords ?? []).join(" ")}`.toLowerCase(); return words.every((word) => text.includes(word)); }) : all ? cells : first.slice(0, FIRST);
    for (const cell of [...grid.children]) { watch.unobserve(cell); if (live.has(cell) && !hits.includes(cell)) drop(cell); }
    grid.replaceChildren(...hits);
    for (const cell of hits) watch.observe(cell);
    onCount?.(hits.length, words.length > 0 || all);
    return hits.length;
  };
  return {
    grid, show,
    showAll() { all = true; return show(); },
    destroy() { watch.disconnect(); for (const cell of [...live.keys()]) drop(cell); },
  };
}

const TICKS = 72;
const pad = (value) => (value === null ? "" : value.toFixed(1));

function colourControl() {
  const ticks = h("div", { class: "dk-ruler__ticks", "aria-hidden": "true" }, Array.from({ length: TICKS }, () => h("span")));
  const range = h("input", { type: "range", min: 0, max: 359, step: 1, "aria-label": "Main colour, hue in degrees" });
  const field = h("input", { type: "text", "aria-label": "Main colour as hex", maxlength: 7, spellcheck: "false", autocomplete: "off" });
  const box = h("div", { class: "dk-field" }, field);
  const reset = h("button", { type: "button", class: "dk-btn" }, "Reset");
  const rows = h("tbody");
  const report = h("p", { class: "dk-ruler__report", role: "status" });
  const table = h("table", { class: "dk-table dk-derived" }, h("caption", { class: "dk-hidden" }, "Values derived from the main colour"), h("thead", {}, h("tr", {}, ["Role", "Light", "Dark", "Weakest contrast"].map((text) => h("th", { scope: "col" }, text)))), rows);
  const root = h("div", { class: "dk-ruler" }, h("div", { class: "dk-ruler__scale" }, ticks, range), h("div", { class: "dk-ruler__side" }, box, reset, h("a", { class: "dk-btn", href: "#/studio" }, "Open the studio")), report, h("div", { class: "dk-derived__wrap", tabindex: "0", role: "region", "aria-label": "Derived values" }, table));
  let kit = null;
  let state = null;

  const swatch = (value) => h("span", { class: "dk-swatch", style: { background: value } });
  const load = async () => {
    if (kit) return kit;
    const [model, wear, colour] = await Promise.all([import("../studio/model.js"), import("../studio/wear.js"), import("../studio/colour.js")]);
    kit = { ...model, ...wear, ...colour };
    return kit;
  };
  const cell = (built, name, scheme) => {
    const value = kit.valueOf(built, name, scheme);
    return h("td", {}, swatch(value), h("code", {}, value));
  };
  const draw = (derived) => {
    const { built, repairs, state: fixed } = derived;
    const checks = kit.audit(built);
    const weakest = (test) => Math.min(...checks.filter(test).map((row) => row.ratio));
    const line = (label, name) => h("tr", {}, h("th", { scope: "row" }, label), cell(built, name, "light"), cell(built, name, "dark"), h("td", { "data-label": "Weakest contrast" }, `${pad(weakest((row) => row.fg === name || (row.bg === name && row.fg === `${name}-foreground`)))} : 1`));
    const list = (colours) => h("td", {}, h("span", { class: "dk-swatches" }, colours.map(swatch)));
    const own = getPlugin()?.rows?.(fixed, built) ?? [];
    rows.replaceChildren(line("Main colour", "--vui-primary"), line("Quiet text", "--vui-text-muted"), line("Field edges", "--vui-border-strong"), line("Focus ring", "--vui-focus-ring"),
      ...own.map((row) => h("tr", {}, h("th", { scope: "row" }, row.label), list(row.light), list(row.dark), h("td", { "data-label": "Weakest contrast" }, `${pad(row.contrast)} : 1`))));
    const [move] = repairs.filter((one) => one.token === "--vui-primary");
    const others = repairs.length - repairs.filter((one) => one.token === "--vui-primary").length;
    report.replaceChildren(...(repairs.length ? [`Repaired so it stays readable: ${move ? `main colour ${move.from} became ${move.to} in ${move.scheme} (${pad(move.was)} to ${pad(move.now)} : 1)` : ""}${move && others ? ", and " : ""}${others ? `${others} other ${others === 1 ? "value" : "values"}` : ""}.`] : ["Every pair passes as derived. Nothing had to be repaired."]));
    const [, , hue] = kit.toOklch(fixed.primary);
    range.value = String(Math.round(hue));
    [...ticks.children].forEach((tick, i) => tick.toggleAttribute("data-on", i === Math.round(hue / 360 * TICKS) % TICKS));
    if (document.activeElement !== field) field.value = state.primary;
    box.toggleAttribute("data-invalid", false);
  };
  const colourTicks = () => [...ticks.children].forEach((tick, i) => { tick.style.background = kit.fromOklch([theme.scheme === "dark" ? 0.78 : 0.52, 0.15, i / TICKS * 360]); });
  const change = (primary) => {
    state = kit.sanitize({ ...state, primary, primaryDark: null, tintHue: Math.round(kit.toOklch(primary)[2]) });
    draw(kit.wear(state));
  };
  let frame = 0;
  range.addEventListener("input", () => {
    if (!kit) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => change(kit.fromOklch([0.5, 0.15, Number(range.value)])));
  });
  field.addEventListener("input", () => {
    const text = field.value.trim().replace(/^#?/, "#");
    const good = /^#[0-9a-f]{6}$/i.test(text);
    box.toggleAttribute("data-invalid", !good);
    if (good && kit) change(text.toLowerCase());
  });
  reset.addEventListener("click", () => { state = kit.DEFAULTS; draw(kit.wear(state)); });
  const start = async () => {
    await load();
    state = kit.currentState();
    colourTicks();
    draw(kit.derive(state));
  };
  const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { watch.disconnect(); start(); } }, { rootMargin: "400px" });
  watch.observe(root);
  let last = theme.scheme;
  const stop = onTheme(() => {
    if (!kit || last === theme.scheme) return;
    last = theme.scheme;
    colourTicks();
  });
  return { root, destroy() { watch.disconnect(); stop(); } };
}

export function landingPage({ config, content }) {
  const call = livingCall(content.calls);
  const more = h("button", { type: "button", class: "dk-btn" }, `Show all ${content.items.length}`);
  const count = h("p", { class: "dk-gallery__count", role: "status" });
  const none = h("p", { class: "dk-gallery__none", hidden: true });
  const wall = gallery(content, { onCount(shown, whole) {
    count.textContent = whole ? `${shown} ${shown === 1 ? content.noun.one : content.noun.many}` : `${shown} of ${content.items.length} ${content.noun.many}`;
    more.hidden = whole;
  } });
  const filter = h("input", { type: "search", "aria-label": `Filter ${content.noun.many}`, placeholder: "Filter by name or use", autocomplete: "off", spellcheck: "false" });
  filter.addEventListener("input", () => {
    const left = wall.show(filter.value);
    none.hidden = left > 0;
    none.textContent = left ? "" : `No ${content.noun.one} matches “${filter.value.trim()}”.`;
  });
  more.addEventListener("click", () => { wall.showAll(); wall.grid.children[FIRST]?.querySelector("a").focus({ preventScroll: true }); });
  wall.show();

  const colour = colourControl();
  const usage = codeBlock(content.usage.code, { label: "Usage code" });
  const bench = content.bench?.() ?? null;
  const spotlight = content.spotlight?.() ?? null;
  const callOnly = h("div", { class: "dk-hero__call" }, call.line, h("div", { class: "dk-hero__returns" }, h("p", {}, content.verb ?? "returns"), call.returned), call.stage);
  const example = spotlight && bench
    ? h("div", { class: "dk-hero__pair" }, spotlight.node, bench.node)
    : bench
      ? h("div", { class: "dk-hero__feature" }, ...(content.benchTitle ? [h("h2", { class: "dk-h2", id: "dk-bench-title" }, content.benchTitle)] : []), bench.node)
      : (spotlight?.node ?? callOnly);

  const node = h("div", { class: "dk-landing" },
    h("section", { class: "dk-hero", "aria-labelledby": "dk-claim" },
      config.pricing ? notice(config.pricing) : null,
      h("div", { class: "dk-hero__lead" }, h("h1", { id: "dk-claim", tabindex: "-1" }, content.claim)),
      h("div", { class: "dk-hero__stage" }, example),
      h("section", { class: "dk-hero__install", "aria-labelledby": "dk-start" }, startSection({ config, content }))),
    h("section", { class: "dk-band", "aria-labelledby": "dk-all" },
      h("div", { class: "dk-band__head" }, h("h2", { class: "dk-h2", id: "dk-all" }, content.galleryTitle), h("div", { class: "dk-field dk-gallery__filter" }, icon("search"), filter), count, h("a", { class: "dk-skip dk-skip--in", href: "#dk-colour", onclick: (event) => { event.preventDefault(); document.getElementById("dk-colour").focus(); } }, "Skip the gallery")),
      wall.grid, none, h("div", { class: "dk-band__foot" }, more)),
    config.pricing ? h("section", { class: "dk-band", "aria-labelledby": "dk-plans" },
      h("div", { class: "dk-band__head" }, h("h2", { class: "dk-h2", id: "dk-plans" }, "Free to learn. Licensed for business."), h("p", {}, `Noncommercial use costs nothing. Commercial work needs a yearly license from ${config.pricing.vendor.name}.`)),
      priceTeaser(config.pricing)) : null,
    h("section", { class: "dk-band", "aria-labelledby": "dk-colour" },
      h("div", { class: "dk-band__head" }, h("h2", { class: "dk-h2", id: "dk-colour", tabindex: "-1" }, "Drag the hue. The components follow"), h("p", {}, content.colourText)),
      colour.root),
    h("section", { class: "dk-band dk-band--split", "aria-labelledby": "dk-use" },
      h("div", { class: "dk-facts" }, h("h2", { class: "dk-h2" }, "Measured"), h("dl", {}, content.facts.map((fact) => h("div", {}, h("dt", {}, fact.label), h("dd", {}, h("strong", {}, fact.value), h("span", {}, fact.source)))))),
      h("div", {}, h("h2", { class: "dk-h2", id: "dk-use" }, content.usage.title), h("p", { class: "dk-band__text" }, content.usage.text), usage.el)));
  return { node, title: "", side: false, outline: [], heading: node.querySelector("h1"), ready: call.fit, destroy() { call.destroy(); wall.destroy(); colour.destroy(); bench?.destroy(); spotlight?.destroy?.(); } };
}
