import { check, select, textField } from "../controls.js";
import { copyButton, h, icon } from "../dom.js";
import { codeBlock } from "../code.js";
import { getPlugin } from "../plugin.js";
import { MODES, validSelector } from "./model.js";
import { encode, importText } from "./codec.js";

export function createExport(store) {
  const formats = getPlugin()?.exports ?? [];
  const VIEWS = [...formats.map(({ id, label }) => [id, label]), ["link", "Link"], ["import", "Import"]];
  const options = {};
  let view = VIEWS[0][0];
  const format = () => formats.find(({ id }) => id === view);
  const code = codeBlock("", { label: "Export", language: "css" });
  const body = h("div", { class: "st-export__body" });
  const settings = h("div", { class: "st-export__settings" });
  const close = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Close" }, icon("close"));
  const tabs = h("div", { class: "st-tabs", role: "tablist", "aria-label": "Format" }, VIEWS.map(([id, label]) => h("button", { type: "button", role: "tab", id: `st-x-${id}`, "aria-controls": "st-x-panel", "data-id": id }, label)));
  const panel = h("div", { role: "tabpanel", id: "st-x-panel" }, settings, body);
  const dialog = h("dialog", { class: "st-export", "aria-labelledby": "st-x-title" }, h("header", {}, h("h2", { class: "dk-h2", id: "st-x-title" }, "Export"), close), tabs, panel);
  const download = (name, text, type) => {
    const link = h("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const text = () => format()?.text(store.state, options) ?? "";
  const refresh = () => { if (code.el.isConnected) code.set(text()); };
  const drawSettings = () => {
    const now = format();
    if (!now) { settings.replaceChildren(); return; }
    const parts = [];
    if (now.scoped) {
      const selector = textField({ label: "Selector", value: store.state.selector, onChange: (value) => {
        const good = validSelector(value);
        selector.fail(good ? null : "Use a plain CSS selector.");
        if (good) { store.set({ ...store.state, selector: value.trim() }); refresh(); }
      } });
      parts.push(select({ label: "Light and dark", value: store.state.mode, options: MODES, onChange: (value) => { store.set({ ...store.state, mode: value }); refresh(); } }), selector);
    }
    for (const one of now.options ?? []) parts.push(check({ label: one.label, value: Boolean(options[one.id]), onChange: (on) => { options[one.id] = on; refresh(); } }));
    settings.replaceChildren(...parts);
  };
  const show = (id) => {
    view = id;
    for (const tab of tabs.children) { const on = tab.dataset.id === id; tab.setAttribute("aria-selected", String(on)); tab.tabIndex = on ? 0 : -1; }
    panel.setAttribute("aria-labelledby", `st-x-${id}`);
    drawSettings();
    if (id === "link") {
      const link = `${location.origin}${location.pathname}#/studio/${encode(store.state)}`;
      body.replaceChildren(h("p", { class: "st-note" }, "The link holds the whole theme. Nothing is uploaded."), h("div", { class: "st-line" }, h("input", { class: "st-text", type: "text", readonly: true, value: link, "aria-label": "Link", onfocus: (event) => event.target.select() }), copyButton(() => link, { name: "link" })));
      return;
    }
    if (id === "import") {
      const area = h("textarea", { class: "st-text", rows: 10, "aria-label": "CSS, JSON or a studio link", placeholder: ":root { --vui-primary: #087a71; }", spellcheck: "false" });
      const report = h("p", { class: "st-note", role: "status" });
      const take = h("button", { type: "button", class: "dk-btn", "data-primary": true, onclick: () => {
        const found = importText(store.state, area.value);
        if (found.error || !found.taken) { report.textContent = found.error ?? "No theme values found. Paste CSS with theme variables, the JSON export, or a studio link."; return; }
        store.set(found.state, "", "replace");
        report.textContent = `${found.taken} ${found.taken === 1 ? "value" : "values"} taken.${found.ignored ? ` ${found.ignored} not used here.` : ""}${found.refused.length ? ` Refused: ${found.refused.slice(0, 6).join(", ")}.` : ""}`;
      } }, "Import");
      body.replaceChildren(h("p", { class: "st-note" }, "Only variables are read. Everything else in the text is ignored."), area, h("div", { class: "st-line" }, take, report));
      return;
    }
    const now = format();
    const name = now.file(store.state);
    code.set(text());
    body.replaceChildren(code.el, h("div", { class: "st-line" }, h("button", { type: "button", class: "dk-btn", onclick: () => download(name, text(), now.type) }, `Download ${name}`)));
  };
  tabs.addEventListener("click", (event) => { const tab = event.target.closest("[role='tab']"); if (tab) show(tab.dataset.id); });
  tabs.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const list = [...tabs.children];
    const next = list[(list.indexOf(document.activeElement) + step + list.length) % list.length];
    next.focus();
    show(next.dataset.id);
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  return { dialog, open(id = view) { show(id); dialog.showModal(); } };
}
