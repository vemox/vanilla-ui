import { select } from "../controls.js";
import { copyButton, h, icon } from "../dom.js";
import { TIERS, mailto, message, offer, priceLine } from "./plans.js";

let serial = 0;

export function openInquiry(pricing, offers) {
  const id = `dk-ask-${serial += 1}`;
  const all = [...pricing.products.map((one) => one.id), "complete"].flatMap((scope) => Object.keys(TIERS).map((tier) => offer(pricing, scope, tier)));
  let chosen = offers;
  const values = { name: "", company: "", developers: offers[0].tier === "individual" ? "1" : "" };
  const preview = h("pre", { class: "dk-ask__preview", tabindex: "0", "aria-label": "Your message" });
  const send = h("a", { class: "dk-btn", "data-primary": true }, "Open email app");
  const draw = () => {
    const body = message(chosen, values);
    preview.textContent = body;
    send.href = mailto(pricing.contact, `Commercial license: ${chosen.map((one) => one.title).join(" and ")}`, body);
  };
  const field = (key, label, props) => {
    const input = h("input", { id: `${id}-${key}`, type: "text", autocomplete: "off", ...props });
    input.value = values[key];
    input.addEventListener("input", () => { values[key] = input.value.trim(); draw(); });
    return h("div", { class: "dk-control" }, h("label", { for: input.id }, label), input);
  };
  const plan = offers.length === 1
    ? select({ label: "License", value: offers[0].id, options: all.map((one) => ({ id: one.id, label: `${one.title} · ${priceLine(one)}` })), onChange: (next) => { chosen = [all.find((one) => one.id === next)]; draw(); } })
    : h("ul", { class: "dk-ask__plans" }, offers.map((one) => h("li", {}, h("span", {}, one.title), h("b", {}, priceLine(one)))));
  const close = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Close" }, icon("close"));
  const dialog = h("dialog", { class: "dk-ask", "aria-labelledby": `${id}-title` },
    h("div", { class: "dk-ask__head" }, h("h2", { id: `${id}-title` }, "Request a license"), close),
    h("div", { class: "dk-ask__body" },
      plan,
      h("div", { class: "dk-ask__fields" }, field("name", "Name", { autocomplete: "name" }), field("company", "Company", { autocomplete: "organization" }), field("developers", "Developers", { inputmode: "numeric" })),
      preview,
      h("p", { class: "dk-ask__note" }, "This page sends nothing. Open the message in your email app, or copy it and send it to ", h("b", {}, pricing.contact), ". Vemox provides the license.")),
    h("div", { class: "dk-ask__foot" }, send, copyButton(() => message(chosen, values), { name: "message" }), h("a", { class: "dk-btn", "data-quiet": true, href: pricing.licenseUrl, rel: "noreferrer" }, "License text")));
  const done = () => dialog.close();
  close.addEventListener("click", done);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) done(); });
  dialog.addEventListener("close", () => { removeEventListener("hashchange", done); dialog.remove(); });
  addEventListener("hashchange", done);
  draw();
  document.body.append(dialog);
  dialog.showModal();
}

export function licenseAction(pricing, offers, { primary = false, label } = {}) {
  const [first] = offers;
  if (offers.length === 1 && first.checkout.startsWith("https://")) return h("a", { class: "dk-btn", "data-primary": primary, href: first.checkout, rel: "noreferrer" }, `Buy ${TIERS[first.tier]}`);
  const text = label ?? (first.tier === "enterprise" ? "Contact Vemox" : "Request license");
  return h("button", { type: "button", class: "dk-btn", "data-primary": primary, "aria-haspopup": "dialog", "aria-label": `${text}: ${offers.map((one) => one.title).join(" and ")}`, onclick: () => openInquiry(pricing, offers) }, text);
}
