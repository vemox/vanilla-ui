export const TIERS = { individual: "Individual", team: "Team", enterprise: "Enterprise" };
export const money = (value) => `€${value}`;
export const total = (offers) => offers.reduce((sum, one) => sum + one.price, 0);
export const priceLine = (one) => (one.price === null ? "Custom pricing" : `${money(one.price)} per year`);
export const library = (pricing) => pricing.products.find((one) => one.id === pricing.product);

export function offer(pricing, scope, tier) {
  const source = scope === "complete" ? pricing.bundle : pricing.products.find((one) => one.id === scope);
  const id = `${scope}-${tier}`;
  return { id, scope, tier, title: `${source.name}, ${TIERS[tier]}`, price: tier === "enterprise" ? null : source[tier], checkout: pricing.checkout?.[id] ?? "" };
}

export function savings(pricing, tier) {
  const separate = pricing.products.reduce((sum, one) => sum + one[tier], 0);
  const saved = separate - pricing.bundle[tier];
  return { separate, saved, percent: Math.round(saved / separate * 100) };
}

export function recommend(pricing, ids, developers) {
  const tier = developers > pricing.teamSize ? "enterprise" : developers > 1 ? "team" : "individual";
  if (tier === "enterprise") return [offer(pricing, ids.length > 1 ? "complete" : ids[0], tier)];
  const separate = ids.map((id) => offer(pricing, id, tier));
  return ids.length > 1 && pricing.bundle[tier] < total(separate) ? [offer(pricing, "complete", tier)] : separate;
}

export function message(offers, { name = "", company = "", developers = "" } = {}) {
  return [
    "Hello Vemox,",
    "",
    "I would like a commercial license.",
    "",
    ...offers.flatMap((one) => [`License: ${one.title}`, `Plan: ${one.id}`, `Listed price: ${priceLine(one)}`, ""]),
    `Developers: ${developers}`,
    `Name: ${name}`,
    `Company: ${company}`,
    "",
  ].join("\n");
}

export const mailto = (address, subject, body = "") => `mailto:${address}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;
