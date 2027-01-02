import { h, icon, copyText, toast } from "../dom.js";

const FRAME = 16.7;
const kept = new Map();
const whole = new Intl.NumberFormat("en-US");

export function formatValue(value, unit = "ms") {
  if (value === undefined || value === null || Number.isNaN(value)) return "–";
  if (unit === "fps") return `${Math.round(value)} fps`;
  if (unit === "count") return whole.format(Math.round(value));
  if (value < 0.1) return "< 0.1 ms";
  return `${value.toFixed(value < 10 ? 1 : 0)} ms`;
}

export const frame = () => new Promise((done) => requestAnimationFrame(() => done()));

export function time(run) {
  const start = performance.now();
  run();
  return performance.now() - start;
}

export function average(times, run) {
  return time(() => {
    for (let i = 0; i < times; i++) run(i);
  }) / times;
}

export function median(times, run) {
  const spent = Array.from({ length: times }, (_, i) => time(() => run(i)));
  return spent.sort((a, b) => a - b)[spent.length >> 1];
}

function graphics() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "No WebGL 2";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const parts = name.replace(/^ANGLE \((.*)\)$/, "$1").split(", ");
    const one = (parts[1] ?? parts[0]).replace(/\s*\(0x[0-9a-f]+\)/gi, "").replace(/ Direct3D.*$/, "");
    return (one.match(/^Vulkan [\d.]+ \((.*)\)$/)?.[1] ?? one).slice(0, 48);
  } catch {
    return "Graphics unknown";
  }
}

function device() {
  const brand = navigator.userAgentData?.brands?.find((one) => !/Not|Chromium/.test(one.brand)) ?? navigator.userAgentData?.brands?.find((one) => one.brand === "Chromium");
  const agent = navigator.userAgent.match(/(Firefox|Edg|Chrome|Version)\/(\d+)/);
  const browser = brand ? `${brand.brand} ${brand.version}` : agent ? `${agent[1] === "Version" ? "Safari" : agent[1] === "Edg" ? "Edge" : agent[1]} ${agent[2]}` : "This browser";
  return [
    ["Browser", browser],
    ["CPU threads", String(navigator.hardwareConcurrency ?? "unknown")],
    ["Screen", `${innerWidth} × ${innerHeight} at ${Number(devicePixelRatio.toFixed(2))}x`],
    ["Graphics", graphics()],
  ];
}

export function benchPage(context, spec) {
  const state = kept.get(spec.id) ?? { results: {}, suite: spec.suites[0].id, source: "here" };
  kept.set(spec.id, state);
  const all = spec.suites.flatMap((suite) => suite.cases.map((one) => ({ ...one, suite })));
  const rows = new Map();
  let running = 0;
  let closed = false;

  const title = h("h1", { class: "dk-title", tabindex: "-1" }, spec.title);
  const status = h("p", { class: "dk-perf__status", role: "status" });
  const meter = h("progress", { class: "dk-perf__progress", max: "1", value: "0", "aria-label": "Benchmark progress" });
  const quick = h("button", { type: "button", class: "dk-btn", "data-primary": true, onclick: () => run(all.filter((one) => !one.heavy)) }, "Run quick test");
  const full = h("button", { type: "button", class: "dk-btn", onclick: () => run(all) }, "Run full test");
  const stop = h("button", { type: "button", class: "dk-btn", "data-quiet": true, hidden: true, onclick: () => { running += 1; finish("Stopped"); } }, "Stop");
  const stage = h("div", { class: "dk-perf__stage", "aria-hidden": "true", inert: true });

  const tiles = spec.headlines.map((headline) => {
    const value = h("dd", {}, "–");
    const note = h("p", {}, headline.note);
    return { headline, value, node: h("div", { class: "dk-perf__tile" }, h("dt", {}, headline.label), value, h("dd", { class: "dk-perf__note" }, note)) };
  });

  const panelId = `dk-perf-panel-${spec.id}`;
  const tabs = spec.suites.map((suite) => h("button", { type: "button", role: "tab", class: "dk-api__tab", id: `dk-perf-tab-${suite.id}`, "aria-controls": panelId, onclick: () => open(suite.id) }, suite.title));
  const tablist = h("div", { class: "dk-api__tabs", role: "tablist", "aria-label": "Test suites" }, tabs);
  tablist.addEventListener("keydown", (event) => {
    const at = tabs.indexOf(event.target);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (at < 0 || next === undefined) return;
    event.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    tab.focus();
    tab.click();
  });

  const sources = spec.reference ? [["here", "This browser"], ["reference", "Reference machine"]].map(([id, text]) => h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-source": id, onclick: () => { state.source = id; paint(); } }, text)) : [];
  const body = h("div", { class: "dk-perf__table", role: "tabpanel", id: panelId, tabindex: "0" });
  const note = h("p", { class: "dk-perf__hint" });
  const copy = h("button", { type: "button", class: "dk-btn", "data-quiet": true, onclick: copyResults }, "Copy results");

  const values = (one) => (state.source === "reference" ? spec.reference.values[one.id] : state.results[one.id]);

  function open(id) {
    state.suite = id;
    const suite = spec.suites.find((one) => one.id === id);
    tabs.forEach((tab, i) => {
      const on = spec.suites[i].id === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    body.setAttribute("aria-labelledby", `dk-perf-tab-${id}`);
    rows.clear();
    const lines = suite.cases.map((one) => {
      const cells = suite.columns.map((column) => h("td", { "data-label": column.label, "data-primary": column.primary }, h("span", {}, "–"), column.primary ? h("i", { "aria-hidden": "true" }) : null));
      const tr = h("tr", {}, h("th", { scope: "row" }, one.label, one.heavy ? h("small", {}, "full test") : null), cells);
      rows.set(one.id, { tr, cells, one });
      return tr;
    });
    body.replaceChildren(h("table", { "aria-label": suite.title }, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, suite.caseLabel ?? "Test"), suite.columns.map((column) => h("th", { scope: "col" }, column.label)))), h("tbody", {}, lines)));
    note.textContent = suite.note ?? "";
    paint();
  }

  function paint() {
    const suite = spec.suites.find((one) => one.id === state.suite);
    const primary = suite.columns.findIndex((column) => column.primary);
    const top = Math.max(0, ...suite.cases.map((one) => values(one)?.[suite.columns[primary]?.id] ?? 0));
    for (const { tr, cells, one } of rows.values()) {
      const found = values(one);
      suite.columns.forEach((column, i) => {
        const cell = cells[i];
        const value = found?.[column.id];
        cell.firstChild.textContent = found?.failed ? (i ? "–" : found.failed) : formatValue(value, column.unit);
        cell.toggleAttribute("data-fast", column.unit === "ms" && value !== undefined && value <= FRAME);
        if (column.primary) cell.lastChild.style.setProperty("--share", String(value && top ? Math.max(0.02, value / top) : 0));
      });
      tr.toggleAttribute("data-busy", one.id === state.busy);
    }
    for (const { headline, value } of tiles) {
      const one = all.find((entry) => entry.id === headline.case);
      const found = values(one)?.[headline.metric];
      value.textContent = formatValue(found, one.suite.columns.find((column) => column.id === headline.metric)?.unit);
    }
    for (const button of sources) button.setAttribute("aria-pressed", String(button.dataset.source === state.source));
    copy.disabled = !Object.keys(state.results).length;
  }

  function finish(text) {
    state.busy = null;
    status.textContent = text;
    stop.hidden = true;
    meter.value = 0;
    meter.hidden = true;
    quick.disabled = false;
    full.disabled = false;
    stage.replaceChildren();
    paint();
  }

  async function run(list) {
    const job = ++running;
    const stopped = () => closed || job !== running;
    quick.disabled = true;
    full.disabled = true;
    stop.hidden = false;
    meter.hidden = false;
    state.source = "here";
    const warmed = new Set();
    for (const [index, one] of list.entries()) {
      state.busy = one.id;
      status.textContent = `Running ${index + 1} of ${list.length}: ${one.suite.title}, ${one.label}`;
      meter.value = index / list.length;
      paint();
      await frame();
      await frame();
      if (stopped()) return;
      try {
        stage.replaceChildren();
        if (one.suite.warmup && !warmed.has(one.suite.id)) {
          warmed.add(one.suite.id);
          await one.suite.warmup({ stage, stopped });
          stage.replaceChildren();
        }
        const result = await one.run({ stage, stopped });
        if (stopped()) return;
        state.results[one.id] = result;
      } catch (error) {
        console.warn(error);
        state.results[one.id] = { failed: error instanceof RangeError ? "Not enough memory" : "Did not run" };
      }
    }
    finish(`Done. ${list.length} tests ran in this browser.`);
  }

  async function copyResults() {
    const lines = [`${spec.title}: ${context.config.product} ${context.config.version}`, ...device().map(([name, value]) => `${name}: ${value}`)];
    for (const suite of spec.suites) {
      const done = suite.cases.filter((one) => state.results[one.id]);
      if (!done.length) continue;
      lines.push("", suite.title);
      for (const one of done) lines.push(`${one.label}: ${state.results[one.id].failed ?? suite.columns.map((column) => `${column.label} ${formatValue(state.results[one.id][column.id], column.unit)}`).join(", ")}`);
    }
    toast((await copyText(lines.join("\n"))) ? "Results copied" : "The browser blocked the clipboard.");
  }

  const node = h("article", { class: "dk-page dk-perf" },
    h("header", { class: "dk-page__head" }, title, h("p", { class: "dk-lead" }, spec.lead)),
    h("section", { class: "dk-perf__run", "aria-label": "Run the benchmark", "data-stage": spec.stage },
      h("div", { class: "dk-perf__control" },
        h("div", { class: "dk-perf__actions" }, quick, full, stop),
        status,
        meter,
        h("dl", { class: "dk-perf__device" }, device().map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value))))),
      stage),
    h("dl", { class: "dk-perf__tiles" }, tiles.map((tile) => tile.node)),
    h("section", { class: "dk-api dk-perf__results", "aria-label": "Results" },
      h("div", { class: "dk-api__bar" }, tablist, sources.length ? h("div", { class: "dk-perf__source", role: "group", "aria-label": "Numbers shown" }, sources) : null),
      body,
      h("div", { class: "dk-api__foot dk-perf__foot" }, note, copy)),
    spec.method?.length ? h("section", { class: "dk-perf__method", "aria-label": "How it is measured" }, spec.method.map(({ title: name, body: content }) => h("details", {}, h("summary", {}, icon("chevron"), name), h("div", {}, content)))) : null,
    spec.reference ? h("p", { class: "dk-perf__reference" }, `Reference machine: ${spec.reference.label}.`) : null);

  open(state.suite);
  const done = Object.keys(state.results).length;
  finish(done ? "Results from your last run on this visit." : "The quick test starts on its own.");
  const timer = done ? 0 : setTimeout(() => run(all.filter((one) => !one.heavy)), 600);
  quick.addEventListener("click", () => clearTimeout(timer));
  full.addEventListener("click", () => clearTimeout(timer));

  return {
    node,
    title: spec.title,
    heading: title,
    side: true,
    outline: [],
    destroy() {
      closed = true;
      clearTimeout(timer);
      state.busy = null;
    },
  };
}
