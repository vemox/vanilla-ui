export const TIERS = { individual: "Individual", team: "Team", enterprise: "Enterprise" };
export const money = (value) => `€${value}`;
export const priceLine = (one) => (one.price === null ? "Custom pricing" : `${money(one.price)} per year`);

export function offer(pricing, tier) {
  const id = `${pricing.product}-${tier}`;
  return { id, tier, title: `${pricing.name}, ${TIERS[tier]}`, price: tier === "enterprise" ? null : pricing[tier], checkout: pricing.checkout?.[id] ?? "" };
}

export const recommend = (pricing, developers) => offer(pricing, developers > pricing.teamSize ? "enterprise" : developers > 1 ? "team" : "individual");

export function message(one, { name = "", company = "", developers = "" } = {}) {
  return [
    "Hello Vemox,",
    "",
    "I would like a commercial license.",
    "",
    `License: ${one.title}`,
    `Plan: ${one.id}`,
    `Listed price: ${priceLine(one)}`,
    "",
    `Developers: ${developers}`,
    `Name: ${name}`,
    `Company: ${company}`,
    "",
  ].join("\n");
}

export const mailto = (address, subject, body = "") => `mailto:${address}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;
