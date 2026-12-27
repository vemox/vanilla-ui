import { h, icon } from "./dom.js";

const fold = (text) => String(text).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let k = 1; k <= b.length; k += 1) next[k] = Math.min(next[k - 1] + 1, row[k] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

export function createIndex(entries) {
  const rows = entries.map((entry) => ({ entry, title: fold(entry.title), rest: fold([entry.group, ...(entry.keywords ?? [])].join(" ")) }));
  const find = (query, limit = 40) => {
    const words = fold(query).split(" ").filter(Boolean);
    if (!words.length) return [];
    const whole = words.join(" ");
    return rows.map((row) => {
      let score = 0;
      for (const word of words) {
        if (row.title.startsWith(word)) score += 8;
        else if (row.title.includes(` ${word}`)) score += 6;
        else if (row.title.includes(word)) score += 4;
        else if (` ${row.rest}`.includes(` ${word}`)) score += 2;
        else return null;
      }
      if (row.title === whole) score += 20;
      return { entry: row.entry, score: score - row.title.length / 100 };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, limit).map(({ entry }) => entry);
  };
  const near = (query, limit = 4) => {
    const text = fold(query);
    return rows.map((row) => ({ entry: row.entry, far: Math.min(distance(text, row.title), ...row.title.split(" ").map((word) => distance(text, word) + 0.5)) }))
      .sort((a, b) => a.far - b.far).slice(0, limit).map(({ entry }) => entry);
  };
  return { find, near, entries };
}

export function createPalette({ index, suggested, preview, noun = "page" }) {
  const input = h("input", { type: "search", role: "combobox", "aria-expanded": "true", "aria-controls": "dk-hits", "aria-autocomplete": "list", "aria-label": "Search", placeholder: `Search ${noun}s, guides and options`, autocomplete: "off", spellcheck: "false" });
  const list = h("ul", { class: "dk-palette__list", id: "dk-hits", role: "listbox", "aria-label": "Results" });
  const stage = h("div", { class: "dk-palette__stage", "aria-hidden": "true", inert: true });
  const note = h("p", { class: "dk-palette__note" });
  const status = h("span", { class: "dk-hidden", role: "status" });
  const cols = h("div", { class: "dk-palette__cols" });
  const view = h("div", { class: "dk-palette__view" }, stage, note);
  const close = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Close search" }, icon("close"));
  const dialog = h("dialog", { class: "dk-palette", "aria-label": "Search" }, h("div", { class: "dk-palette__head" }, icon("search"), input, status, close), cols);
  let hits = [];
  let at = 0;
  let clean = null;
  let timer = 0;

  const clear = () => {
    clearTimeout(timer);
    clean?.();
    clean = null;
    stage.replaceChildren();
  };
  const show = () => {
    clear();
    const entry = hits[at];
    if (!entry) return;
    note.textContent = entry.note ?? entry.group;
    timer = setTimeout(() => { clean = preview?.(entry, stage) ?? null; }, 60);
  };
  const mark = (next) => {
    at = (next + hits.length) % hits.length;
    [...list.children].forEach((item, i) => item.setAttribute("aria-selected", String(i === at)));
    const item = list.children[at];
    if (item) { input.setAttribute("aria-activedescendant", item.id); item.scrollIntoView({ block: "nearest" }); }
    show();
  };
  const go = () => {
    const entry = hits[at];
    if (!entry) return;
    dialog.close();
    if (entry.href.startsWith("#")) location.hash = entry.href;
    else location.href = entry.href;
  };
  const near = (query) => index.near(query).map((entry) => h("li", {}, h("a", { class: "dk-btn", href: entry.href, onclick: () => dialog.close() }, entry.title)));
  const draw = () => {
    const query = input.value.trim();
    hits = query ? index.find(query) : suggested;
    clear();
    if (!hits.length) {
      status.textContent = "No results";
      input.removeAttribute("aria-activedescendant");
      cols.replaceChildren(h("div", { class: "dk-palette__none" }, h("h2", {}, `Nothing is called “${query}”`), h("p", {}, "These names are closest:"), h("ul", { class: "dk-near" }, near(query))));
      return;
    }
    status.textContent = `${hits.length} results`;
    list.replaceChildren(...hits.map((entry, i) => h("li", { role: "option", id: `dk-hit-${i}`, "aria-selected": "false", onclick: () => { at = i; go(); }, onpointermove: () => { if (at !== i) mark(i); } }, h("span", {}, entry.title), h("span", {}, entry.group))));
    if (!list.isConnected) cols.replaceChildren(list, view);
    mark(0);
  };
  input.addEventListener("input", draw);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") mark(at + 1);
    else if (event.key === "ArrowUp") mark(at - 1);
    else if (event.key === "Enter") go();
    else return;
    event.preventDefault();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", clear);
  return {
    dialog,
    open(query = "") {
      if (dialog.open) return;
      input.value = query;
      dialog.showModal();
      draw();
      input.focus();
    },
  };
}
