import { h, icon } from "./dom.js";

const LONG = 14;
let serial = 0;

const wrap = (key, row) => {
  const value = row[key];
  if (value instanceof Node) return value;
  if (key === "text") return value || "";
  if (!value) return h("span", { class: "dk-api__none" }, "–");
  return h("code", {}, value);
};

const words = (row) => [row.name, row.type, row.def, row.find, row.text instanceof Node ? row.text.textContent : [row.text].flat(3).map((part) => part?.textContent ?? part ?? "").join("")].join(" ").toLowerCase();

const OPTION_COLUMNS = [["name", "Name"], ["type", "Type"], ["def", "Default"], ["text", "What it does"]];

export function apiReference(groups, { label = "Options", columns = OPTION_COLUMNS } = {}) {
  const id = `dk-api-${serial += 1}`;
  const views = groups.map((group, i) => {
    const title = group.title ?? label;
    const shown = columns.filter(([key]) => key === "name" || key === "text" || group.rows.some((row) => row[key]));
    const rows = group.rows.map((row) => {
      const open = h("button", { type: "button", class: "dk-api__name", "aria-expanded": "false" }, icon("chevron"), h("code", {}, row.name));
      const tr = h("tr", {}, shown.map(([key, head]) => key === "name"
        ? h("th", { scope: "row" }, open, row.required ? h("span", { class: "dk-required" }, "required") : null)
        : h("td", { "data-key": key, "data-label": head }, h("div", {}, wrap(key, row)))));
      const set = (on) => {
        tr.toggleAttribute("data-open", on);
        open.setAttribute("aria-expanded", String(on));
      };
      return { tr, set, open, text: words(row) };
    });
    const table = h("table", { class: "dk-api__table", "data-columns": shown.map(([key]) => key).join(" "), "aria-label": title },
      h("thead", {}, h("tr", {}, shown.map(([key, head]) => h("th", { scope: "col", "data-key": key }, head)))),
      h("tbody", {}, rows.map((row) => row.tr)));
    table.addEventListener("click", (event) => {
      const tr = event.target.closest("tbody tr");
      if (!tr || event.target.closest("a") || String(getSelection()).length) return;
      const row = rows.find((one) => one.tr === tr);
      row.set(!tr.hasAttribute("data-open"));
    });
    return { title, rows, table, count: group.rows.length, id: `${id}-${i}` };
  });

  let current = 0;
  let query = "";
  let full = false;
  const many = views.length > 1;
  const tabs = views.map((view, i) => h("button", { type: "button", class: "dk-api__tab", role: many ? "tab" : null, id: `${view.id}-t`, "aria-controls": many ? `${id}-p` : null, "aria-selected": many ? String(i === 0) : null, tabindex: many ? (i === 0 ? "0" : "-1") : null }, view.title, h("span", {}, view.count)));
  const head = many ? h("div", { class: "dk-api__tabs", role: "tablist", "aria-label": label }, tabs) : h("p", { class: "dk-api__title" }, views[0].title, h("span", {}, views[0].count));
  const input = h("input", { type: "search", "aria-label": `Filter ${label.toLowerCase()}`, placeholder: "Filter", autocomplete: "off", spellcheck: "false" });
  const panel = h("div", { class: "dk-api__scroll", id: `${id}-p`, role: many ? "tabpanel" : "region", "aria-label": many ? null : views[0].title, tabindex: "0" });
  const none = h("p", { class: "dk-api__none dk-api__empty", role: "status", hidden: true });
  const count = h("p", { class: "dk-api__count", role: "status" });
  const details = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "false" }, "Full text");
  const more = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "false" }, "Show all");
  const root = h("div", { class: "dk-api" },
    h("div", { class: "dk-api__bar" }, head, h("div", { class: "dk-field dk-api__filter" }, icon("search"), input)),
    panel, none,
    h("div", { class: "dk-api__foot" }, count, details, more));

  const filter = () => {
    const view = views[current];
    const parts = query.split(/\s+/).filter(Boolean);
    let left = 0;
    for (const row of view.rows) {
      const hit = parts.every((word) => row.text.includes(word));
      row.tr.hidden = !hit;
      row.tr.toggleAttribute("data-over", hit && left >= LONG);
      if (hit) left += 1;
    }
    view.table.hidden = left === 0;
    none.hidden = left > 0;
    none.textContent = left ? "" : `Nothing matches “${input.value.trim()}” in ${view.title.toLowerCase()}.`;
    count.textContent = parts.length ? `${left} of ${view.count}` : `${view.count} ${view.count === 1 ? "entry" : "entries"}`;
    more.hidden = left <= LONG;
    more.textContent = full ? "Show less" : `Show all ${left}`;
    more.setAttribute("aria-pressed", String(full));
    root.toggleAttribute("data-capped", !full && left > LONG);
    details.setAttribute("aria-pressed", String(view.rows.every((row) => row.tr.hasAttribute("data-open"))));
  };
  const select = (index, focus = false) => {
    current = index;
    full = false;
    tabs.forEach((tab, i) => {
      if (!many) return;
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      if (i === index && focus) tab.focus();
    });
    if (many) panel.setAttribute("aria-labelledby", `${views[index].id}-t`);
    panel.replaceChildren(views[index].table);
    panel.scrollTop = 0;
    filter();
  };
  if (many) {
    tabs.forEach((tab, i) => tab.addEventListener("click", () => select(i)));
    head.addEventListener("keydown", (event) => {
      const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: views.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select((next + views.length) % views.length, true);
    });
  }
  input.addEventListener("input", () => { query = input.value.trim().toLowerCase(); panel.scrollTop = 0; filter(); });
  details.addEventListener("click", () => {
    const on = details.getAttribute("aria-pressed") !== "true";
    for (const row of views[current].rows) row.set(on);
    details.setAttribute("aria-pressed", String(on));
  });
  more.addEventListener("click", () => { full = !full; filter(); if (!full) root.scrollIntoView({ block: "nearest" }); });
  select(0);
  return root;
}
