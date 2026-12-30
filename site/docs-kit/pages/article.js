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
const count = (groups) => groups.reduce((sum, group) => sum + group.items.length, 0);
const changes = (n) => `${n} ${n === 1 ? "change" : "changes"}`;
const tag = (text, tone) => h("span", { class: "dk-log__tag", "data-tone": tone }, text);

/** Major, minor or patch, read from the two version numbers. */
function step(version, previous) {
  if (!previous) return "First release";
  const [a, b] = [version, previous].map((v) => v.split(/[.-]/).map(Number));
  return a[0] !== b[0] ? "Major" : a[1] !== b[1] ? "Minor" : "Patch";
}

/** A release either has `parts` (library, docs site) or is one unnamed part. */
const partsOf = (release) => release.parts ?? [{ id: "components", label: "Changes", intro: release.intro, groups: release.groups }];

function switcher(label, options, choose) {
  const buttons = options.map(([value, text], i) => h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": String(i === 0), "data-value": value }, text));
  const node = h("div", { class: "dk-filter", role: "group", "aria-label": label }, buttons);
  node.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    for (const one of buttons) one.setAttribute("aria-pressed", String(one === button));
    choose(button.dataset.value);
  });
  return node;
}

export function changelogPage(releases) {
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, "Changelog");
  const every = releases.flatMap(partsOf);
  const kinds = [...new Set(every.flatMap((part) => part.groups.map((group) => group.title)))];
  const areas = [...new Map(every.map((part) => [part.id, part.label])).entries()].sort(([a]) => (a === "components" ? -1 : 1));
  const latest = releases.find((release) => release.date);
  const coming = releases.find((release) => !release.date);
  const stat = (name, value) => h("div", {}, h("dt", {}, name), h("dd", {}, value));
  const summary = h("dl", { class: "dk-log__summary" }, latest ? stat("Latest", latest.version) : null, coming ? stat("Coming next", coming.version) : null,
    stat("Releases", releases.filter((release) => release.date).length), stat("Changes", every.reduce((sum, part) => sum + count(part.groups), 0)));

  const outline = [];
  const blocks = releases.map((release, index) => {
    const id = `v${slug(release.version)}`;
    outline.push({ id, text: release.version });
    const parts = partsOf(release);
    const side = h("div", { class: "dk-release__side" },
      h("h2", { id, tabindex: "-1" }, release.version),
      release.date ? h("time", { datetime: release.date }, DATE.format(new Date(release.date))) : h("span", {}, "Not published yet"),
      h("p", { class: "dk-log__tags" }, release.date ? [release === latest ? tag("Latest", "latest") : null, tag(step(release.version, releases[index + 1]?.version))] : tag("Coming next", "next")),
      h("p", { class: "dk-log__count" }, changes(parts.reduce((sum, part) => sum + count(part.groups), 0))));
    const cards = parts.map((part) => h("div", { class: "dk-log__part", "data-area": part.id },
      h("h3", {}, part.label, h("span", {}, changes(count(part.groups)))),
      part.intro?.length ? h("p", { class: "dk-prose" }, part.intro) : null,
      part.groups.map((group) => h("div", { "data-group": group.title },
        h("h4", { "data-kind": group.title.split(" ")[0].toLowerCase() }, group.title),
        h("ul", { class: "dk-prose" }, group.items.map((item) => h("li", {}, item)))))));
    return h("section", { class: "dk-section dk-release", "aria-labelledby": id, "data-next": release.date ? undefined : "" }, side, h("div", { class: "dk-release__body" }, cards));
  });

  let area = "";
  let kind = "";
  const none = h("p", { class: "dk-log__none", role: "status" });
  const filter = () => {
    for (const block of blocks) {
      for (const part of block.querySelectorAll("[data-area]")) {
        let left = 0;
        for (const group of part.querySelectorAll("[data-group]")) { group.hidden = Boolean(kind) && group.dataset.group !== kind; if (!group.hidden) left += 1; }
        part.hidden = left === 0 || (Boolean(area) && part.dataset.area !== area);
      }
      block.hidden = !block.querySelector("[data-area]:not([hidden])");
    }
    none.textContent = blocks.every((block) => block.hidden) ? "Nothing of this kind here yet." : "";
  };
  const bar = h("div", { class: "dk-log__bar" },
    areas.length > 1 ? switcher("Part of the project", [["", "Everything"], ...areas], (value) => { area = value; filter(); }) : null,
    switcher("Kind of change", [["", "All changes"], ...kinds.map((name) => [name, name])], (value) => { kind = value; filter(); }));

  return { node: h("article", { class: "dk-page dk-log" }, h("header", { class: "dk-page__head" }, title, h("p", { class: "dk-lead" }, "What was added, changed and fixed, newest first.")), summary, bar, blocks, none), title: "Changelog", heading: title, side: true, outline };
}
