/* The end of a docs page: where to go next, in the order of the sidebar. */
import { href } from "./router.js";

/** Pages in reading order. */
const orderOf = (catalog) => [...catalog.guides.map((g) => ({ key: `guide:${g.id}`, title: g.title, group: "Guides", url: g.href })),
  ...catalog.groups.flatMap((g) => g.items.map((c) => ({ key: `component:${c.name}`, title: c.title, group: g.category, url: c.href }))),
  ...catalog.pages.filter((p) => p.id !== "studio").map((p) => ({ key: `page:${p.id}`, title: p.title, group: "Reference", url: p.href }))];

export function pageFoot(ctx, key) {
  const { lib: { h, AppIcon }, catalog } = ctx;
  const order = orderOf(catalog);
  const at = order.findIndex((p) => p.key === key);
  const card = (page, side) => (page ? h("a", { class: "site-next", href: page.url, "data-side": side, rel: side }, side === "prev" ? AppIcon({ name: "arrow-left", size: 16 }) : null,
    h("span", { class: "site-next__text" }, h("span", { class: "site-next__group" }, `${side === "prev" ? "Previous" : "Next"} · ${page.group}`), h("span", { class: "site-next__title" }, page.title)), side === "next" ? AppIcon({ name: "arrow-right", size: 16 }) : null) : h("span", {}));
  return h("footer", { class: "site-foot" },
    at < 0 ? null : h("nav", { class: "site-foot__nav", "aria-label": "Next and previous page" }, card(order[at - 1], "prev"), card(order[at + 1], "next")),
    h("p", { class: "site-foot__line" }, h("span", {}, "Want it in your colours?"), h("a", { href: href("studio") }, "Open the theme studio")));
}
