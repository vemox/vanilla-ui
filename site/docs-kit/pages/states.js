import { h } from "../dom.js";

const statement = (code, result) => h("p", { class: "dk-statement" }, h("span", {}, code), h("span", { class: "dk-statement__result" }, result));

export function missingPage({ content, shell }, path) {
  const wanted = path.split("/").filter(Boolean).at(-1) ?? path;
  const near = shell.near(wanted.replace(/-/g, " "));
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, "No page at this address");
  return {
    node: h("article", { class: "dk-page dk-state" }, statement(`open("${path.slice(0, 60)}")`, "returned null"), title, h("p", { class: "dk-lead" }, `The address may have a typo, or the ${content.noun.one} has another name. These are closest:`),
      h("ul", { class: "dk-near" }, near.map((entry) => h("li", {}, h("a", { class: "dk-btn", href: entry.href }, entry.title)))),
      h("div", { class: "dk-state__actions" }, h("button", { type: "button", class: "dk-btn", "data-primary": true, onclick: () => shell.search("") }, "Search"), h("a", { class: "dk-btn", href: "#/" }, "Go to the start page"))),
    title: "Not found", heading: title, side: true, outline: [],
  };
}

export function failedPage(path, error, retry) {
  const title = h("h1", { class: "dk-title", tabindex: "-1" }, "This page did not load");
  const again = h("button", { type: "button", class: "dk-btn", "data-primary": true, onclick: () => { again.setAttribute("aria-busy", "true"); again.textContent = "Loading"; retry(); } }, "Load again");
  return {
    node: h("article", { class: "dk-page dk-state" }, statement(`open("${path.slice(0, 60)}")`, "threw an error"), title, h("p", { class: "dk-lead" }, "Your theme and settings are safe. Load it again, and if it still fails, check your connection."), h("pre", { class: "dk-state__error", tabindex: "0", role: "region", "aria-label": "Error message" }, String(error?.message ?? error)), h("div", { class: "dk-state__actions" }, again, h("a", { class: "dk-btn", href: "#/" }, "Go to the start page"))),
    title: "Not loaded", heading: title, side: true, outline: [],
  };
}

export function loadingPage() {
  return { node: h("div", { class: "dk-page dk-loading", role: "status", "aria-label": "Loading" }, h("span"), h("span"), h("span")), title: "Loading", heading: null, side: true, outline: [] };
}
