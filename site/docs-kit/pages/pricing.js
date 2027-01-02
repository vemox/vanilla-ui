import { copyButton, h, icon } from "../dom.js";
import { licenseAction } from "./inquiry.js";
import { library, mailto, money, offer, savings } from "./plans.js";

const GUIDE = "#/guides/licensing";

export function notice(pricing) {
  return h("p", { class: "dk-notice" },
    h("b", {}, `New in ${pricing.since}`),
    h("span", {}, `${library(pricing).name} moved from ${pricing.legacy.license} to ${pricing.license}. Versions up to ${pricing.legacy.last} stay ${pricing.legacy.license}.`),
    h("a", { href: `${GUIDE}/the-change-in-${pricing.since.replace(/\./g, "-")}` }, "What changes for you"));
}

const plans = (pricing, start) => {
  const scope = pricing.product;
  return [
    { name: "Noncommercial", who: "For learning and noncommercial projects", price: "Free", unit: "for noncommercial use", action: h("a", { class: "dk-btn", href: start }, "Get started"),
      points: ["Personal, hobby and study projects", "Education and public research", "Charities and government institutions", "Every noncommercial purpose the license permits"] },
    { name: "Individual", who: "For one developer", price: money(library(pricing).individual), unit: "per year", action: licenseAction(pricing, [offer(pricing, scope, "individual")], { primary: true }),
      points: ["Commercial use", "Unlimited commercial projects", "Client projects permitted", "Updates during the active subscription"] },
    { name: "Team", who: `For up to ${pricing.teamSize} developers`, price: money(library(pricing).team), unit: "per year", action: licenseAction(pricing, [offer(pricing, scope, "team")], { primary: true }),
      points: ["Everything in Individual", `Up to ${pricing.teamSize} developers`, "Shared within one organization", "Unlimited commercial projects"] },
    { name: "Enterprise", who: "For larger organizations", price: "Custom", unit: "priced by agreement", action: licenseAction(pricing, [offer(pricing, scope, "enterprise")]),
      points: ["Custom developer count", "Custom licensing agreements", "Organization-wide options", "Custom support arrangements"] },
  ];
};

const compareRows = (pricing) => {
  const own = library(pricing);
  return [
    ["Price", "Free", `${money(own.individual)} a year`, `${money(own.team)} a year`, "Custom"],
    ["Covers", "Anyone with a noncommercial purpose", "One developer", `Up to ${pricing.teamSize} developers in one organization`, "A custom number of developers"],
    ["Commercial use", false, true, true, true],
    ["Client work", "Noncommercial only", true, true, true],
    ["Commercial projects", "None", "Unlimited", "Unlimited", "By agreement"],
    ["Updates", "Published releases", "While the subscription is active", "While the subscription is active", "By agreement"],
    ["Custom agreement", false, false, false, true],
    ["Custom support arrangements", false, false, false, true],
    ["Selling the library on its own", "No commercial use", "Separate permission", "Separate permission", "Separate permission"],
  ];
};

const cases = [
  ["A personal site or a hobby project that earns nothing", "Free", "free"],
  ["Course work, self-study and experiments", "Free", "free"],
  ["A research tool at a university", "Free", "free"],
  ["An internal dashboard of a charity or a government office", "Free", "free"],
  ["The website of a company", "Individual or Team", "paid"],
  ["A SaaS product built by one developer", "Individual", "paid"],
  ["A paid app built by a team of four", "Team", "paid"],
  ["A freelancer building a shop for a client", "Individual", "paid"],
  ["An agency of five developers building client sites", "Team", "paid"],
  ["An internal admin tool of a business", "Individual or Team", "paid"],
  ["A product built by twenty developers", "Enterprise", "paid"],
  ["A hobby site that shows advertising", "Ask Vemox", "ask"],
];

const questions = (pricing) => {
  const name = library(pricing).name;
  return [
    [`Is ${name} open source?`, `No. It is source-available: you can read the source, and noncommercial use is free under ${pricing.license}, which is not an OSI-approved open source license. Commercial use needs a paid license.`],
    ["What counts as commercial use?", "Commercial websites, SaaS platforms, paid applications, commercial software products, internal business applications, freelance and agency client projects and commercial integrations."],
    ["Is it free for students, schools, charities and public bodies?", "Yes. Personal study and hobby projects are permitted, and so is use by educational institutions, charitable organizations, public research organizations and government institutions. The license text is what counts."],
    ["Can I try it before I buy?", "The free license covers noncommercial purposes. No separate trial terms are published. If you want to evaluate it for a commercial product, ask Vemox first."],
    ["Can I use it in client projects?", "Yes, with an Individual, Team or Enterprise license. Free noncommercial use does not cover paid client work."],
    ["How many projects does a license cover?", "Individual and Team licenses cover unlimited commercial projects."],
    ["Who is covered by a Team license?", `Up to ${pricing.teamSize} developers in one organization. For more developers, ask for an Enterprise license.`],
    ["Do I need a license for each library?", "Each library is licensed on its own. The Vanilla Complete Bundle covers Vanilla UI, Vanilla Charts and Vanilla 3D in one license."],
    ["Can I ship the library inside my product?", "Yes. A commercial license permits integration into your end products. Reselling, sublicensing or redistributing the library on its own, or as a competing product, needs separate permission."],
    ["What happens when a subscription ends?", "Updates are included while the subscription is active. This page publishes nothing about the time after it ends, so ask Vemox before you order."],
    ["Where are the terms for invoices, VAT, refunds and support?", "They are not published on this page. Ask for them in your request; they are agreed with the license."],
    ["Can I pay online?", "Not yet. You request a license by email and Vemox provides it directly."],
    [`I use a version before ${pricing.since}. Do I have to pay now?`, `No. Versions up to ${pricing.legacy.last} stay under ${pricing.legacy.license}. Updating to ${pricing.since} or later puts your use under the new terms.`],
  ];
};

const mark = (value) => (value === true ? [icon("check"), h("span", { class: "dk-hidden" }, "Yes")] : value === false ? [h("span", { "aria-hidden": "true" }, "—"), h("span", { class: "dk-hidden" }, "No")] : value);

const band = (id, title, text, ...body) => h("section", { class: "dk-price__band", "aria-labelledby": id },
  h("div", { class: "dk-price__head" }, h("h2", { class: "dk-h2", id, tabindex: "-1" }, title), text ? h("p", {}, text) : null), ...body);

function bundleBand(pricing) {
  const tile = (tier) => {
    const one = offer(pricing, "complete", tier);
    const math = tier === "enterprise" ? null : savings(pricing, tier);
    return h("div", { class: "dk-bundle__tile" },
      h("h3", {}, tier === "individual" ? "Individual" : tier === "team" ? "Team" : "Enterprise"),
      h("p", { class: "dk-price__sum" }, h("strong", {}, math ? money(one.price) : "Custom"), h("span", {}, math ? "per year" : "priced by agreement")),
      h("p", { class: "dk-bundle__save" }, math ? [h("s", {}, money(math.separate)), h("b", {}, `Save ${money(math.saved)} (${math.percent}%)`)] : "All three libraries across your organization"),
      licenseAction(pricing, [one], { primary: tier !== "enterprise" }));
  };
  return h("div", { class: "dk-bundle" },
    h("ul", { class: "dk-bundle__parts" }, pricing.products.map((one) => h("li", { "data-current": one.id === pricing.product },
      one.id === pricing.product ? h("b", {}, one.name) : h("a", { href: `${one.href}#/pricing` }, one.name),
      h("span", {}, `${money(one.individual)} · Team ${money(one.team)}`)))),
    h("div", { class: "dk-bundle__tiles" }, tile("individual"), tile("team"), tile("enterprise")));
}

export function priceTeaser(pricing) {
  const own = library(pricing);
  const tile = (name, price, note) => h("li", {}, h("h3", {}, name), h("p", { class: "dk-price__sum" }, h("strong", {}, price), h("span", {}, note)));
  return h("div", { class: "dk-teaser" },
    h("ul", {}, tile("Noncommercial", "Free", "learning and hobby"), tile("Individual", money(own.individual), "per year"), tile("Team", money(own.team), "per year"), tile("All three libraries", money(pricing.bundle.individual), "per year, one developer")),
    h("div", { class: "dk-teaser__actions" }, h("a", { class: "dk-btn", "data-primary": true, href: "#/pricing" }, "See pricing"), h("a", { class: "dk-btn", href: GUIDE }, "Which license do I need?")));
}

export function pricingPage({ config, content }) {
  const pricing = config.pricing;
  const own = library(pricing);
  const title = h("h1", { class: "dk-title", tabindex: "-1", id: "dk-price-title" }, "Pricing");
  const columns = ["Noncommercial", "Individual", "Team", "Enterprise"];
  const start = content.guides[0] ? `#/guides/${content.guides[0].id}` : "#/";
  const node = h("article", { class: "dk-price" },
    notice(pricing),
    h("header", { class: "dk-price__intro" }, title, h("p", { class: "dk-lead" }, `${own.name} is free for noncommercial use. Commercial work needs a license from ${pricing.vendor.name}, billed by the year.`)),
    h("section", { "aria-label": `${own.name} plans` }, h("ul", { class: "dk-plans" }, plans(pricing, start).map((plan) => h("li", { class: "dk-plan" },
      h("h2", {}, plan.name),
      h("p", { class: "dk-plan__who" }, plan.who),
      h("p", { class: "dk-price__sum" }, h("strong", {}, plan.price), h("span", {}, plan.unit)),
      plan.action,
      h("ul", {}, plan.points.map((point) => h("li", {}, icon("check"), h("span", {}, point))))))),
      pricing.taxNote ? h("p", { class: "dk-price__fine" }, pricing.taxNote) : null),
    band("bundle", pricing.bundle.name, "Vanilla UI, Vanilla Charts and Vanilla 3D in one license. Each library can still be licensed on its own.", bundleBand(pricing)),
    band("compare", "Compare licenses", null, h("table", { class: "dk-compare" },
      h("caption", { class: "dk-hidden" }, `${own.name} licenses compared`),
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, h("span", { class: "dk-hidden" }, "Term")), columns.map((name) => h("th", { scope: "col" }, name)))),
      h("tbody", {}, compareRows(pricing).map(([label, ...cells]) => h("tr", {}, h("th", { scope: "row" }, label), cells.map((cell, i) => h("td", { "data-label": columns[i] }, h("span", {}, mark(cell))))))))),
    band("examples", "Which license fits", "Typical cases. The license text decides, so ask when yours is not clear.",
      h("ul", { class: "dk-cases" }, cases.map(([what, plan, kind]) => h("li", {}, h("span", {}, what), h("b", { "data-kind": kind }, plan))))),
    band("faq", "Questions", null, h("div", { class: "dk-faq" }, questions(pricing).map(([question, answer]) => h("details", {}, h("summary", {}, h("span", {}, question), icon("chevron")), h("p", {}, answer))))),
    band("contact", "Talk to Vemox", `${pricing.vendor.name} provides every commercial license and answers licensing questions.`, h("div", { class: "dk-contact" },
      h("p", {}, h("a", { href: mailto(pricing.contact, `Licensing question: ${own.name}`) }, pricing.contact), copyButton(() => pricing.contact, { name: "email address" })),
      h("ul", {}, [["Commercial license summary", pricing.termsUrl], ["License text", pricing.licenseUrl], ["About PolyForm Noncommercial", "https://polyformproject.org/licenses/noncommercial/1.0.0"], [pricing.vendor.name, pricing.vendor.href]].map(([label, href]) => h("li", {}, h("a", { class: "dk-btn", href, rel: "noreferrer" }, label)))),
      h("a", { class: "dk-btn", "data-quiet": true, href: GUIDE }, "Licensing guide"))));
  return { node, title: "Pricing", side: false, outline: [], heading: title };
}
