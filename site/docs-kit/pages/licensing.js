import { codeBlock } from "../code.js";
import { check, segmented } from "../controls.js";
import { h } from "../dom.js";
import { licenseAction } from "./inquiry.js";
import { library, money, recommend, total } from "./plans.js";

const list = (items) => h("div", { class: "dk-prose" }, h("ul", {}, items.map((item) => h("li", {}, item))));
const p = (...text) => h("p", { class: "dk-prose" }, ...text);
const table = (head, rows) => h("table", { class: "dk-table" }, h("thead", {}, h("tr", {}, head.map((text) => h("th", { scope: "col" }, text)))), h("tbody", {}, rows.map(([first, ...rest]) => h("tr", {}, h("th", { scope: "row" }, first), rest.map((cell) => h("td", {}, cell))))));
const out = (href, text) => h("a", { href, rel: "noreferrer" }, text);

function finder(pricing) {
  const state = { commercial: "yes", developers: "1", ids: new Set([pricing.product]) };
  const result = h("div", { class: "dk-find__result", role: "status" });
  const draw = () => {
    const ids = pricing.products.map((one) => one.id).filter((id) => state.ids.has(id));
    const answer = (title, price, note, action) => result.replaceChildren(h("p", { class: "dk-find__title" }, title), h("p", { class: "dk-price__sum" }, h("strong", {}, price)), h("p", { class: "dk-find__note" }, note), action ?? "");
    if (state.commercial === "no") return answer(pricing.license, "Free", "For every noncommercial purpose the license permits.", h("a", { class: "dk-btn", href: pricing.licenseUrl, rel: "noreferrer" }, "Read the license"));
    if (!ids.length) return answer("Pick a library", "—", "Choose at least one library.");
    const developers = state.developers === "many" ? pricing.teamSize + 1 : Number(state.developers);
    const offers = recommend(pricing, ids, developers);
    const bundled = offers[0].scope === "complete";
    const note = offers[0].price === null ? "Enterprise licenses are priced by agreement."
      : bundled ? (ids.length < pricing.products.length ? "The bundle costs less than these licenses bought separately, and includes all three libraries." : "The bundle costs less than three separate licenses.")
        : ids.length > 1 ? "Separate licenses cost less than the bundle here." : "Billed by the year.";
    return answer(offers.map((one) => one.title).join(" and "), offers[0].price === null ? "Custom" : `${money(total(offers))} a year`, note, licenseAction(pricing, offers, { primary: true }));
  };
  const developers = segmented({ label: "Developers", value: state.developers, options: [{ id: "1", label: "1" }, { id: String(pricing.teamSize), label: `2 to ${pricing.teamSize}` }, { id: "many", label: `More than ${pricing.teamSize}` }], onChange: (next) => { state.developers = next; draw(); } });
  const purpose = segmented({ label: "Your use", value: state.commercial, options: [{ id: "no", label: "Noncommercial" }, { id: "yes", label: "Commercial" }], onChange: (next) => { state.commercial = next; draw(); } });
  const libraries = h("fieldset", { class: "dk-control dk-find__libs" }, h("legend", {}, "Libraries"), pricing.products.map((one) => check({ label: one.name, value: state.ids.has(one.id), onChange: (on) => { state.ids[on ? "add" : "delete"](one.id); draw(); } })));
  draw();
  return h("div", { class: "dk-find" }, h("div", { class: "dk-find__ask" }, purpose, developers, libraries), result);
}

export function licensingGuide(pricing) {
  const name = library(pricing).name;
  return {
    id: "licensing",
    title: "Licensing",
    lead: `${name} is source-available: free for noncommercial use, licensed by ${pricing.vendor.name} for commercial use.`,
    sections: () => [
      { title: "Two licenses", body: [
        table(["Your use", "License", "Price"], [["Noncommercial", out(pricing.licenseUrl, pricing.license), "Free"], ["Commercial", out(pricing.termsUrl, `Commercial license from ${pricing.vendor.name}`), h("a", { href: "#/pricing" }, `From ${money(library(pricing).individual)} a year`)]]),
        p("The question that decides it is what the software is for, not who pays you or how large the project is."),
      ] },
      { title: "Find your license", body: finder(pricing) },
      { title: "Free noncommercial use", body: [
        p("The free license permits use for any noncommercial purpose, including:"),
        list(["Personal study, experiments and private projects", "Hobby and amateur projects without an expected commercial use", "Use by charitable organizations and educational institutions", "Use by public research, public safety, health and environmental protection organizations", "Use by government institutions"]),
        p("If you pass on copies, pass on the license text and its required notice with them."),
      ] },
      { title: "When you need a commercial license", body: list(["Commercial websites", "SaaS platforms", "Paid applications", "Commercial software products", "Internal business applications", "Freelance and agency client projects", "Commercial integrations"]) },
      { title: "What a commercial license allows", body: [
        list(["Integrating the library into your end products", "Unlimited commercial projects with Individual and Team licenses", "Client projects", "Updates while the subscription is active"]),
        p("It does not allow reselling, sublicensing or redistributing the library on its own or as a competing product without separate permission."),
      ] },
      { title: `The change in ${pricing.since}`, body: [
        table(["Versions", "License"], [[`Up to ${pricing.legacy.last}`, pricing.legacy.license], [`${pricing.since} and later`, `${pricing.license} or a commercial license`]]),
        list([
          `Rights already granted under ${pricing.legacy.license} stay. Versions up to ${pricing.legacy.last} can still be used under it, also commercially.`,
          `${pricing.vendor.name} also offers those versions under ${pricing.license}, in addition to ${pricing.legacy.license}.`,
          `Updating to ${pricing.since} or later puts your use under the new terms.`,
          `A range such as ^${pricing.legacy.last} does not include ${pricing.since}, so an update does not change your license on its own.`,
        ]),
        p("To stay on the last release under the old license:"),
        codeBlock(`npm install ${pricing.package}@${pricing.legacy.last}`, { language: "sh", label: "Install the last legacy release" }).el,
      ] },
      { title: "Full terms", body: list([out(pricing.licenseUrl, `${pricing.license} (the LICENSE file)`), out(pricing.termsUrl, "Commercial license summary"), out(pricing.legacyUrl, `${pricing.legacy.license}, for versions up to ${pricing.legacy.last}`), out(pricing.vendor.href, `${pricing.vendor.name}, the licensing provider`)]) },
    ],
  };
}
