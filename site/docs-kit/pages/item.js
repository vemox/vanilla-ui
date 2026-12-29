import { select, textField, toggle } from "../controls.js";
import { h, icon } from "../dom.js";
import { codeBlock } from "../code.js";
import { onTheme } from "../theme.js";

export function optionTable(rows, label) {
  const heads = ["Option", "Type", "Default", "What it does"];
  return h("table", { class: "dk-table dk-table--stack", "aria-label": label }, h("thead", {}, h("tr", {}, heads.map((head) => h("th", { scope: "col" }, head)))),
    h("tbody", {}, rows.map((row) => h("tr", {}, h("th", { scope: "row" }, h("code", {}, row.name), row.required ? h("span", { class: "dk-required" }, "required") : null),
      h("td", { "data-label": "Type" }, h("code", {}, row.type || "any")), h("td", { "data-label": "Default" }, row.def ? h("code", {}, row.def) : "none"), h("td", { "data-label": "What it does" }, row.text || "")))));
}

function stageFrame(label) {
  const MIN = 240;
  const host = h("div", { class: "dk-stage__host" });
  const width = h("output", { class: "dk-stage__width" });
  const handle = h("div", { class: "dk-stage__handle", role: "separator", tabindex: "0", "aria-orientation": "vertical", "aria-label": "Stage width", "aria-valuemin": MIN }, icon("grip"));
  const box = h("div", { class: "dk-stage__box" }, host, handle);
  const frame = h("div", { class: "dk-stage", role: "group", "aria-label": label }, box);
  const full = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "true" }, "Full width");
  const phone = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "false" }, "Phone");
  let size = null;
  const most = () => frame.clientWidth;
  const show = () => {
    const now = Math.round(box.getBoundingClientRect().width);
    width.textContent = `${now} px`;
    handle.setAttribute("aria-valuenow", String(now));
    handle.setAttribute("aria-valuemax", String(most()));
    handle.setAttribute("aria-valuetext", `${now} pixels`);
    full.setAttribute("aria-pressed", String(size === null));
    phone.setAttribute("aria-pressed", String(size === 390));
  };
  const put = (next) => {
    size = next === null || next >= most() ? null : Math.max(MIN, Math.round(next));
    box.style.width = size === null ? "" : `${size}px`;
    show();
  };
  let start = null;
  handle.addEventListener("pointerdown", (event) => {
    start = { x: event.clientX, width: box.getBoundingClientRect().width };
    handle.setPointerCapture(event.pointerId);
    frame.toggleAttribute("data-dragging", true);
  });
  handle.addEventListener("pointermove", (event) => { if (start) put(start.width + event.clientX - start.x); });
  for (const name of ["pointerup", "pointercancel"]) handle.addEventListener(name, () => { start = null; frame.removeAttribute("data-dragging"); });
  handle.addEventListener("dblclick", () => put(null));
  handle.addEventListener("keydown", (event) => {
    const now = box.getBoundingClientRect().width;
    const by = { ArrowLeft: -8, ArrowRight: 8, PageDown: -80, PageUp: 80 }[event.key];
    if (by) put(now + by);
    else if (event.key === "Home") put(MIN);
    else if (event.key === "End") put(null);
    else return;
    event.preventDefault();
  });
  full.addEventListener("click", () => put(null));
  phone.addEventListener("click", () => put(390));
  const watch = new ResizeObserver(show);
  watch.observe(frame);
  return { frame, host, width, controls: [full, phone], destroy: () => watch.disconnect() };
}

function control(knob, change) {
  if (knob.kind === "boolean") return toggle({ label: knob.name, value: knob.value === true, onChange: change });
  if (knob.kind === "choice") return select({ label: knob.name, value: knob.value ?? "", options: [...(knob.value === undefined ? [{ id: "", label: "default" }] : []), ...knob.choices.map((choice) => ({ id: choice, label: choice }))], onChange: (value) => change(value || undefined) });
  const number = knob.kind === "number";
  return textField({ label: knob.name, type: number ? "number" : "text", value: knob.value === undefined ? "" : String(knob.value), onInput: (value) => change(value === "" ? undefined : number ? Number(value) : value) });
}

function playground(item, page) {
  const values = {};
  const stage = stageFrame(`${item.title}, live`);
  const code = codeBlock(page.code(values), { label: "Live code", bare: true });
  let clean = null;
  const failed = h("p", { class: "dk-stage__fail", role: "alert" });
  const draw = () => {
    clean?.();
    clean = null;
    stage.host.replaceChildren();
    try { clean = page.render(stage.host, values); } catch (error) { failed.textContent = `This combination does not work: ${error.message}`; stage.host.replaceChildren(failed); }
  };
  const fields = h("div", { class: "dk-options__fields" });
  const build = () => {
    const controls = page.knobs.map((knob) => control(knob, (value) => {
      if (value === undefined) delete values[knob.name];
      else values[knob.name] = value;
      const next = page.code(values);
      if (next === code.text) return;
      code.set(next, true);
      draw();
    }));
    const flags = controls.filter((_, i) => page.knobs[i].kind === "boolean");
    fields.replaceChildren(...controls.filter((one) => !flags.includes(one)), ...(flags.length ? [h("div", { class: "dk-options__flags" }, flags)] : []));
  };
  const reset = h("button", { type: "button", class: "dk-btn", "data-quiet": true, onclick: () => { for (const key of Object.keys(values)) delete values[key]; build(); code.set(page.code(values), true); draw(); } }, "Reset options");
  const replay = h("button", { type: "button", class: "dk-btn", "data-quiet": true, onclick: draw }, "Replay");
  build();
  draw();
  const root = h("div", { class: "dk-demo" },
    h("div", { class: "dk-demo__bar" }, stage.controls, stage.width, h("span", { class: "dk-spacer" }), replay, reset),
    stage.frame,
    h("div", { class: "dk-demo__desk", "data-plain": page.knobs.length === 0 }, page.knobs.length ? h("div", { class: "dk-options", role: "group", "aria-label": "Options" }, fields) : null, code.el));
  return { root, host: stage.host, destroy() { clean?.(); stage.destroy(); } };
}

function lazyStage(label, render) {
  const host = h("div", { class: "dk-example__stage", role: "group", "aria-label": label });
  let clean = null;
  const draw = () => {
    clean?.();
    host.replaceChildren();
    try { clean = render(host) ?? null; } catch (error) { host.replaceChildren(h("p", { class: "dk-stage__fail", role: "alert" }, `This example failed: ${error.message}`)); }
  };
  const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { watch.disconnect(); draw(); } }, { rootMargin: "300px" });
  watch.observe(host);
  return { host, destroy() { watch.disconnect(); clean?.(); } };
}

function tokenTable(tokens) {
  const values = [];
  const body = h("tbody", {}, tokens.map((token) => {
    const value = h("span", { class: "dk-token" });
    values.push([token.name, value]);
    return h("tr", {}, h("th", { scope: "row" }, h("code", {}, token.name)), h("td", { "data-label": "Now" }, value), h("td", { "data-label": "What it does" }, token.text));
  }));
  const show = () => {
    const style = getComputedStyle(document.documentElement);
    for (const [name, slot] of values) {
      const text = style.getPropertyValue(name).trim();
      slot.replaceChildren(...(/^(#|rgb|okl|color)/.test(text) ? [h("span", { class: "dk-swatch", style: { background: `var(${name})` } })] : []), h("code", {}, text.length > 44 ? `${text.slice(0, 42)}…` : text || "not set"));
    }
  };
  show();
  return { table: h("table", { class: "dk-table dk-table--stack" }, h("thead", {}, h("tr", {}, ["Variable", "Now", "What it does"].map((text) => h("th", { scope: "col" }, text)))), body), stop: onTheme(show) };
}

export function itemPage({ content }, item) {
  const page = content.page(item);
  const parts = [];
  const outline = [];
  const section = (id, title, ...body) => {
    outline.push({ id, text: title });
    return h("section", { class: "dk-section", "aria-labelledby": id }, h("h2", { id, tabindex: "-1" }, title), ...body);
  };
  const example = (one) => {
    const stage = lazyStage(one.title, one.render);
    parts.push(stage);
    return h("div", { class: "dk-example" }, h("h3", {}, one.title), one.text ? h("p", { class: "dk-prose" }, one.text) : null, h("div", { class: "dk-demo" }, stage.host, codeBlock(one.code, { label: `${one.title} code`, bare: true }).el));
  };
  const demo = playground(item, page);
  parts.push(demo);
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, item.title);
  const install = h("div", { class: "dk-installs" }, page.install.map((one) => h("div", {}, h("p", { class: "dk-label" }, one.label), codeBlock(one.code, { language: one.lang ?? "js", label: one.label }).el)));
  const tokens = page.tokens(demo.host);
  const list = tokens.length ? tokenTable(tokens) : null;
  if (list) parts.push({ destroy: list.stop });
  const node = h("article", { class: "dk-page" },
    h("header", { class: "dk-page__head" }, title, h("p", { class: "dk-lead" }, item.summary)),
    demo.root,
    section("install", "Install and import", install),
    page.usage ? section("usage", "Usage", page.usage.text ? h("p", { class: "dk-prose" }, page.usage.text) : null, page.usage.render ? example({ ...page.usage, title: page.usage.title ?? "In context", text: null }) : codeBlock(page.usage.code, { label: "Usage code" }).el) : null,
    page.variants.length ? section("variants", "Variants", page.variants.map(example)) : null,
    page.api.length ? section("options", "Options", page.api.map((group) => [group.title ? h("h3", {}, group.title) : null, optionTable(group.rows, group.title ?? "Options")])) : null,
    list ? section("theming", "Theming", h("p", { class: "dk-prose" }, page.themingText, " ", h("a", { href: "#/studio" }, "Change them in the studio"), "."), list.table) : null,
    section("accessibility", "Accessibility", h("p", { class: "dk-prose" }, page.a11y.text), page.a11y.keys?.length ? h("table", { class: "dk-table" }, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Keys"), h("th", { scope: "col" }, "What happens"))), h("tbody", {}, page.a11y.keys.map(([keys, what]) => h("tr", {}, h("th", { scope: "row" }, keys), h("td", {}, what))))) : null),
    page.related?.length ? section("related", "Related", h("ul", { class: "dk-near" }, page.related.map((one) => h("li", {}, h("a", { class: "dk-btn", href: one.href }, one.title))))) : null);
  return { node, title: item.title, heading: title, side: true, outline, destroy() { for (const part of parts) part.destroy(); } };
}
