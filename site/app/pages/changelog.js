import { releaseType } from "../../changelog/parse.js";

const TYPE_LABEL = { next: "Next release", first: "First release", major: "Major", minor: "Minor", patch: "Patch" };
const TONES = { Added: "success", Changed: "info", Fixed: "warning", Performance: "primary", Security: "error", "Breaking Changes": "error", Removed: "error", Deprecated: "warning" };
const FILTERS = Object.keys(TONES);
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const spokenDate = (iso) => dateFormat.format(new Date(`${iso}T00:00:00Z`));

export function changelogPage(ctx, releases) {
  const { lib, catalog, pkg } = ctx;
  const { h, AppIcon, Badge } = lib;

  const inline = (parts) => parts.map((part) => {
    if (part.kind === "strong") return h("strong", {}, part.text);
    if (part.kind === "link") return h("a", { class: "vui-link", href: part.href }, part.text);
    if (part.kind !== "code") return part.text;
    if (part.text.startsWith("#/")) return h("a", { class: "site-log__component", href: part.text }, h("code", {}, part.text));
    const component = catalog.byName.get(part.text.replace(/\(.*$/s, ""));
    return component ? h("a", { class: "site-log__component", href: component.href }, h("code", {}, part.text)) : h("code", {}, part.text);
  });
  const external = (label, url) => h("a", { href: url, rel: "noreferrer" }, label, AppIcon({ name: "external-link", size: 12 }));

  const latest = releases.find((release) => release.version !== "Unreleased");
  const sections = [];
  const blocks = releases.map((release, i) => {
    const previous = releases[i + 1]?.version;
    const type = releaseType(release.version, previous);
    const title = release.version === "Unreleased" ? "Unreleased" : release.version;
    sections.push({ id: release.version, title });
    const links = release.date ? [
      previous ? external("Compare", `${pkg.repository}/compare/${previous}...${release.version}`) : external("Source", `${pkg.repository}/tree/${release.version}`),
      external("npm", `https://www.npmjs.com/package/${pkg.name}/v/${release.version}`),
    ] : [];
    return h("section", { class: "site-section site-log", "data-release": release.version },
      h("div", { class: "site-log__aside" },
        h("h2", { id: `s-${release.version}`, "data-section": release.version, tabindex: "-1" }, title),
        release.date ? h("time", { class: "site-log__date", datetime: release.date }, spokenDate(release.date)) : h("p", { class: "site-log__date" }, "Not published yet"),
        h("div", { class: "site-log__badges" }, release === latest ? Badge({ label: "Latest", variant: "primary", size: "sm" }) : null, Badge({ label: TYPE_LABEL[type], size: "sm" })),
        links.length ? h("p", { class: "site-log__links" }, links) : null),
      h("div", { class: "site-log__body" },
        release.intro.length ? h("p", { class: "site-log__intro" }, inline(release.intro)) : null,
        release.groups.map((group) => h("section", { class: "site-log__group", "data-kind": group.title },
          h("h3", {}, Badge({ label: group.title, variant: TONES[group.title] ?? "neutral", size: "sm" }), h("span", { class: "site-log__count" }, String(group.items.length))),
          h("ul", {}, group.items.map((item) => h("li", {}, h("span", {}, inline(item)))))))));
  });

  const count = (kind) => releases.flatMap((r) => r.groups).filter((g) => g.title === kind).reduce((sum, g) => sum + g.items.length, 0);
  const kinds = FILTERS.filter(count);
  const status = h("p", { class: "st-hidden", role: "status" });
  const chips = [["", "Everything"], ...kinds.map((kind) => [kind, kind])].map(([kind, label]) => {
    const chip = h("button", { type: "button", class: "site-log__filter", "aria-pressed": String(!kind) }, label, kind ? h("span", { class: "site-log__count" }, String(count(kind))) : null);
    chip.addEventListener("click", () => {
      for (const other of chips) other.setAttribute("aria-pressed", String(other === chip));
      for (const block of blocks) {
        const groups = [...block.querySelectorAll(".site-log__group")];
        for (const group of groups) group.hidden = Boolean(kind) && group.dataset.kind !== kind;
        block.hidden = groups.every((group) => group.hidden);
      }
      status.textContent = kind ? `${count(kind)} changes: ${kind}` : "All changes";
    });
    return chip;
  });

  const node = h("article", { class: "site-page site-page--log" },
    h("header", { class: "site-page__head" }, h("p", { class: "site-kicker" }, "Reference"), h("h1", { tabindex: "-1" }, "Changelog"),
      h("p", { class: "site-lead" }, "What changed in every version. Before 1.0.0 a minor version may change the API, and the notes say how."),
      h("div", { class: "site-log__filters", role: "group", "aria-label": "Show changes" }, chips), status),
    blocks);
  return { node, sections, title: "Changelog" };
}
