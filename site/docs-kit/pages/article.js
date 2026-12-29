import { h, slug } from "../dom.js";

export function articlePage(guide) {
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, guide.title);
  const outline = [];
  const sections = guide.sections().map(({ title: name, body }) => {
    const id = slug(name);
    outline.push({ id, text: name });
    return h("section", { class: "dk-section dk-article", "aria-labelledby": id }, h("h2", { id, tabindex: "-1" }, name), h("div", { class: "dk-article__body" }, body));
  });
  return { node: h("article", { class: "dk-page" }, h("header", { class: "dk-page__head" }, title, guide.lead ? h("p", { class: "dk-lead" }, guide.lead) : null), sections), title: guide.title, heading: title, side: true, outline };
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function changelogPage(releases) {
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, "Changelog");
  const kinds = [...new Set(releases.flatMap((release) => release.groups.map((group) => group.title)))];
  const buttons = ["All changes", ...kinds].map((kind, i) => h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": String(i === 0), "data-kind": i ? kind : "" }, kind));
  const outline = [];
  const blocks = releases.map((release) => {
    const id = `v${slug(release.version)}`;
    outline.push({ id, text: release.version });
    return h("section", { class: "dk-section dk-release", "aria-labelledby": id }, h("div", { class: "dk-release__side" }, h("h2", { id, tabindex: "-1" }, release.version), release.date ? h("time", { datetime: release.date }, DATE.format(new Date(release.date))) : h("span", {}, "Not published yet")),
      h("div", { class: "dk-release__body" }, release.intro?.length ? h("p", { class: "dk-prose" }, release.intro) : null, release.groups.map((group) => h("div", { "data-group": group.title }, h("h3", {}, group.title), h("ul", { class: "dk-prose" }, group.items.map((item) => h("li", {}, item)))))));
  });
  const bar = h("div", { class: "dk-filter", role: "group", "aria-label": "Kind of change" }, buttons);
  bar.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    for (const one of buttons) one.setAttribute("aria-pressed", String(one === button));
    const kind = button.dataset.kind;
    for (const block of blocks) {
      let left = 0;
      for (const group of block.querySelectorAll("[data-group]")) { group.hidden = Boolean(kind) && group.dataset.group !== kind; if (!group.hidden) left += 1; }
      block.hidden = left === 0;
    }
  });
  return { node: h("article", { class: "dk-page" }, h("header", { class: "dk-page__head" }, title, h("p", { class: "dk-lead" }, "What was added, changed and fixed, newest first.")), bar, blocks), title: "Changelog", heading: title, side: true, outline };
}
