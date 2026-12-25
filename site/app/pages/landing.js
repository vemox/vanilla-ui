/*
 * Landing, "night foundry": a full-viewport field with a one-point perspective floor, a floating pill nav, one
 * announcement, a large headline, two actions, the group names and a footer bar. Three live specimens (Button, Switch,
 * Badge) sit on the floor, joined by one primary hairline. Below the fold: the team plate, the index and install.
 * The route leaves the catalog shell (main.js sets html[data-landing]); every colour is a --vui-* token, so the landing
 * follows the theme picked in the docs (light, dark or a named theme).
 */
import pkg from "virtual:vui-pkg";
import { destroyWithin } from "../examples.js";
import { createMenu } from "../header.js";
import { schemeSwitch } from "../scheme.js";

/** Published to npm and JSR under the same name. */
const INSTALL = `npm install ${pkg.name}`;
const SVG = "http://www.w3.org/2000/svg";

const PEOPLE = [
  { id: 1, name: "Ada Lovelace", role: "Engineer", team: "Analytics" },
  { id: 2, name: "Grace Hopper", role: "Admin", team: "Compilers" },
  { id: 3, name: "Katherine Johnson", role: "Engineer", team: "Navigation" },
  { id: 4, name: "Hedy Lamarr", role: "Designer", team: "Radio" },
  { id: 5, name: "Alan Turing", role: "Engineer", team: "Research" },
  { id: 6, name: "Margaret Hamilton", role: "Admin", team: "Flight software" },
  { id: 7, name: "Dorothy Vaughan", role: "Engineer", team: "Computing" },
];

const reduced = () => Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const finePointer = () => Boolean(globalThis.matchMedia?.("(pointer: fine)").matches);

/** A small team screen made of real components that talk to each other (unchanged behaviour from the previous landing). */
function teamPlate(lib) {
  const { h, Tabs, DataTable, Select, Switch, Button, Badge, toast, AppIcon } = lib;
  let role = "all";
  const visible = () => PEOPLE.filter((p) => role === "all" || p.role === role);
  const tone = { Admin: "primary", Engineer: "neutral", Designer: "info" };
  const columns = [
    { key: "name", header: "Name", sortable: true },
    { key: "role", header: "Role", sortable: true, cell: (value) => Badge({ label: value, variant: tone[value] ?? "neutral", size: "sm" }) },
    { key: "team", header: "Team", sortable: true },
  ];
  const table = DataTable({ label: "Team members", columns, rows: visible(), searchable: false, columnToggle: false, pageSizeOptions: [10], density: "normal" });
  const invites = [];
  const inviteTable = DataTable({ label: "Pending invites", columns: [{ key: "email", header: "Email" }, { key: "role", header: "Role" }], rows: [], searchable: false, columnToggle: false,
    emptyMessage: "No pending invites. Send one with the button above." });
  const count = Badge({ label: `${PEOPLE.length}`, variant: "neutral", size: "sm" });
  const roleSelect = Select({ label: "Role", size: "sm", defaultValue: "all", options: [{ value: "all", label: "All roles" }, { value: "Admin", label: "Admin" }, { value: "Engineer", label: "Engineer" }, { value: "Designer", label: "Designer" }],
    onChange: (value) => { role = value; table.update({ rows: visible() }); count.update?.({ label: String(visible().length) }); } });
  const compact = Switch({ label: "Compact rows", size: "sm", onChange: (on) => { table.setView?.({ density: on ? "compact" : "normal" }); } });
  let n = 0;
  const invite = Button({ label: "Invite", size: "sm", iconStart: "send", onClick: () => {
    const email = ["lin@example.com", "sam@example.com", "noor@example.com", "kai@example.com"][n++ % 4];
    invites.unshift({ id: `${email}-${n}`, email, role: role === "all" ? "Engineer" : role });
    inviteTable.update({ rows: [...invites] });
    toast({ title: "Invite sent", description: `${email} can join as ${invites[0].role}.`, variant: "success" });
  } });
  const tabs = Tabs({ label: "Team", defaultValue: "members", tabs: [{ id: "members", label: "Members", content: table }, { id: "invites", label: "Invites", content: inviteTable }] });
  return h("div", { class: "site-window", role: "region", "aria-label": "Live example: a team screen built from Tabs, DataTable, Select, Switch, Button and toast" },
    h("div", { class: "site-window__body" },
      h("div", { class: "site-window__head" }, h("div", { class: "site-window__title" }, AppIcon({ name: "users", size: 18 }), h("strong", {}, "Team"), count), invite),
      h("div", { class: "site-window__filters" }, roleSelect, compact),
      tabs));
}

/** The floating navigation. At narrow widths the text links move into a menu. */
function pillNav(lib, catalog, openSearch) {
  const { h, AppIcon, IconButton, DropdownMenu, Button } = lib;
  const first = catalog.byName.get("Button").href;
  const siteMenu = createMenu(lib, catalog, { className: "lf-nav__links" });
  const menuButton = IconButton({ icon: "menu", label: "Menu", variant: "ghost", className: "lf-nav__menu" });
  const small = DropdownMenu({ trigger: menuButton, label: "Site sections",
    items: [["Components", first, "grid"], ["Guides", "#/guides/install", "file-text"], ["Icons", "#/icons", "star"], ["Theme studio", "#/studio", "palette"]].map(([label, href, icon]) => ({ id: href, label, icon })),
    onSelect: (item) => { location.hash = item.id; } });
  const nav = h("nav", { class: "lf-nav", "aria-label": "Site" },
    h("a", { class: "lf-mark", href: "#/", "aria-label": "vanilla-ui, home" }, h("span", { class: "site-brand__mark", "aria-hidden": "true" }), h("span", { class: "lf-mark__name" }, "vanilla-ui")),
    h("a", { class: "hd-version", href: `${pkg.repository}/releases`, rel: "noreferrer", "aria-label": `v${pkg.version}, release notes` }, `v${pkg.version}`),
    siteMenu.list,
    h("div", { class: "lf-nav__tools" },
      IconButton({ icon: "search", label: "Search the documentation", variant: "ghost", className: "lf-nav__search", onClick: openSearch }),
      h("a", { class: "hd-source", href: pkg.repository, rel: "noreferrer", "aria-label": "Source on GitHub", title: "Source on GitHub" }, AppIcon({ name: "code", size: 18 })),
      h("span", { class: "lf-nav__theme" }, schemeSwitch(lib)),
      small,
      Button({ label: "Browse components", href: first, size: "sm", className: "lf-nav__cta" })),
    siteMenu.panel);
  nav.stop = siteMenu.destroy;
  return nav;
}

/** Plus-ticks and 2px squares at fixed spots; they brighten when the pointer comes within ~140px. */
const MARKS = [
  ["plus", 8, 18], ["square", 23, 31], ["plus", 91, 22], ["square", 76, 14], ["plus", 6, 63], ["square", 94, 57], ["plus", 38, 9], ["square", 63, 83],
];

/** One primary hairline that joins the three specimens, drawn as right angles with rounded corners. */
function tracePath(points, r = 14) {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    const inLen = Math.hypot(x - px, y - py);
    const outLen = Math.hypot(nx - x, ny - y);
    const k = Math.min(r, inLen / 2, outLen / 2);
    const ax = x - ((x - px) / (inLen || 1)) * k;
    const ay = y - ((y - py) / (inLen || 1)) * k;
    const bx = x + ((nx - x) / (outLen || 1)) * k;
    const by = y + ((ny - y) / (outLen || 1)) * k;
    d += ` L ${ax} ${ay} Q ${x} ${y} ${bx} ${by}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d} L ${lx} ${ly}`;
}

export function landingPage(ctx) {
  const { lib, catalog, openSearch } = ctx;
  const { h, Button, CopyButton, CodeBlock, Tabs, Switch, Badge, toast, PerspectiveGrid, PointerHighlight, AppIcon } = lib;
  const total = catalog.components.length;
  const cleanups = [];

  /* ---- field: floor, marks, trace, specimens ---- */
  const grid = PerspectiveGrid({ horizon: 0.42, density: 18, fade: 0.9, strength: 0.11, className: "lf-grid" });
  const marks = MARKS.map(([kind, x, y]) => h("span", { class: "lf-reg", "data-kind": kind, style: `inset-inline-start:${x}%;inset-block-start:${y}%` }));

  const badge = Badge({ label: "Draft", variant: "neutral" });
  const live = Switch({ label: "Publish", size: "sm", onChange: (on) => badge.update?.({ label: on ? "Live" : "Draft", variant: on ? "primary" : "neutral" }) });
  const ship = Button({ label: "Deploy", size: "sm", variant: "outline", iconStart: "upload", onClick: () => toast({ title: "Deployed", description: "A real Button, Switch and Badge from the kit." }) });
  const specimen = (name, node, x, y) => h("div", { class: "lf-specimen", "data-name": name, style: `inset-inline-start:${x}%;inset-block-start:${y}%` }, node, h("code", { class: "lf-specimen__cap" }, `${name}()`));
  const specimens = [specimen("Badge", badge, 10, 57), specimen("Switch", live, 17, 80), specimen("Button", ship, 82, 66)];

  const traceBase = document.createElementNS(SVG, "path");
  const traceRun = document.createElementNS(SVG, "path");
  traceBase.setAttribute("class", "lf-trace__base");
  traceRun.setAttribute("class", "lf-trace__run");
  for (const p of [traceBase, traceRun]) p.setAttribute("pathLength", "1");
  const trace = document.createElementNS(SVG, "svg");
  trace.setAttribute("class", "lf-trace");
  trace.setAttribute("aria-hidden", "true");
  trace.append(traceBase, traceRun);

  /* ---- copy ---- */
  const announce = h("a", { class: "lf-announce", href: "#/guides/install" },
    h("span", { class: "lf-announce__dot", "aria-hidden": "true" }),
    h("span", {}, `${pkg.dependencies} runtime dependencies · ${total} components`),
    AppIcon({ name: "arrow-right", size: 14 }));
  const title = h("h1", { id: "hero-title", class: "lf-title", tabindex: "-1" }, "Components are just ", PointerHighlight({ text: "functions" }), ".");
  const support = h("p", { class: "lf-support" }, "Each one takes options and returns a real DOM element. No framework, no runtime dependencies, nothing to hydrate.");
  const actions = h("div", { class: "lf-actions" },
    Button({ label: "Browse components", href: catalog.byName.get("Button").href, iconEnd: "arrow-right" }),
    CopyButton({ text: INSTALL, label: INSTALL, copiedLabel: "Copied", variant: "outline", size: "md", className: "lf-copy" }));
  const groups = h("nav", { class: "lf-groups", "aria-label": "Component groups" },
    h("ul", { role: "list" }, catalog.groups.map((g) => h("li", {}, h("a", { href: g.items[0].href }, g.category)))));
  const footer = h("div", { class: "lf-bar" },
    h("span", { class: "lf-bar__mark" }, h("span", { class: "site-brand__mark", "aria-hidden": "true" }), "vanilla-ui"),
    h("span", { class: "lf-bar__facts" }, h("span", {}, `v${pkg.version}`), h("span", { "aria-hidden": "true" }, "·"), h("span", {}, "No runtime dependencies")));

  const field = h("div", { class: "lf-field", "aria-hidden": "true" }, grid, marks);
  const stage = h("div", { class: "lf-specimens", role: "group", "aria-label": "Three live components: a Badge, a Switch that changes it, and a Button" }, specimens);
  const center = h("div", { class: "lf-center" }, announce, title, support, actions);
  const hero = h("section", { class: "lf-hero", "aria-labelledby": "hero-title" },
    field, trace, stage, center, groups, footer);
  // The bar is portalled to #app, outside .lf-hero (isolation + overflow) and .site-page (translate on entry): inside them a
  // fixed element only stacks within its ancestor, and the team table's sticky cells painted through it. Before #app keeps it first
  // in the tab order (after the skip link).
  const nav = pillNav(lib, catalog, openSearch);

  /* ---- below the fold ---- */
  const head = (no, label, text) => h("header", { class: "lf-head" }, h("span", { class: "lf-head__no" }, no), h("h2", {}, label), text ? h("p", {}, text) : null);
  const plate = h("section", { class: "lf-section", "aria-labelledby": "lf-team" },
    head("01", "Team", "A real screen from the kit: the role filter drives the table, the switch changes density, Invite adds a row and a toast."),
    h("div", { class: "lf-plate" }, teamPlate(lib)));
  plate.querySelector("h2").id = "lf-team";
  const index = h("section", { class: "lf-section", "aria-labelledby": "lf-index" },
    head("02", "Index", `${total} components in ${catalog.groups.length} groups. Each has a page with a live preview, its options from the source, and keyboard notes.`),
    h("ul", { class: "lf-index", role: "list" }, catalog.groups.map((g) => h("li", { class: "lf-index__row" },
      h("a", { class: "lf-index__name", href: g.items[0].href }, g.category),
      h("span", { class: "lf-index__count", "aria-label": `${g.items.length} components` }, String(g.items.length).padStart(2, "0")),
      h("span", { class: "lf-index__items" }, g.items.slice(0, 6).map((c, i) => [i ? ", " : "", h("a", { href: c.href }, c.title)]), g.items.length > 6 ? h("span", {}, ` +${g.items.length - 6}`) : null)))));
  index.querySelector("h2").id = "lf-index";
  const button = catalog.byName.get("Button");
  const install = h("section", { class: "lf-section", "aria-labelledby": "lf-install" },
    head("03", "Install", `Version ${pkg.version} on npm and JSR. The npm package carries the stylesheets; from JSR, load them from a CDN.`),
    CodeBlock({ code: `${INSTALL}\n\n# or from JSR (JavaScript only)\nnpx jsr add ${pkg.name}`, language: "bash", label: "Install commands" }),
    h("div", { class: "lf-install" },
      h("div", {}, h("h3", {}, "Root entry"), CodeBlock({ language: "javascript", label: "Root import", code: `import { Button, toast } from "@vemox/vanilla-ui";\nimport "@vemox/vanilla-ui/styles.css";\n\ndocument.body.append(Button({\n  label: "Save",\n  onClick: () => toast({ title: "Saved" }),\n}));` })),
      h("div", {}, h("h3", {}, "One component"), Tabs({ label: "Per-component import", tabs: [
        { id: "button", label: "Button", content: CodeBlock({ language: "javascript", label: "Button import", code: `import { Button } from "@vemox/vanilla-ui/${button.id}";\nimport "@vemox/vanilla-ui/styles/base.css";\nimport "@vemox/vanilla-ui/${button.id}/styles.css";` }) },
        { id: "table", label: "DataTable", content: CodeBlock({ language: "javascript", label: "DataTable import", code: `import { DataTable } from "@vemox/vanilla-ui/data-table";\nimport "@vemox/vanilla-ui/styles/base.css";\nimport "@vemox/vanilla-ui/data-table/styles.css";` }) },
      ] }))));
  install.querySelector("h2").id = "lf-install";

  const node = h("article", { class: "site-page site-page--landing lf" }, hero, h("div", { class: "lf-below" }, plate, index, install));
  // first after the skip link (which must stay the first link on the page), as a direct child of #app: no transformed,
  // isolated or clipping ancestor between the bar and the viewport
  const app = document.getElementById("app");
  const skip = app?.querySelector(":scope > .vui-skiplink");
  if (skip) skip.after(nav);
  else if (app) app.prepend(nav);
  else document.body.prepend(nav);

  /* ---- layout-dependent pieces: vanishing point on the headline, the trace between the specimens ---- */
  let traceAnimations = [];
  function layout() {
    const box = hero.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const t = title.getBoundingClientRect();
    const horizon = Math.min(0.55, Math.max(0.3, (t.top + t.height * 0.45 - box.top) / box.height));
    grid.update({ horizon });
    trace.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };
    const [b, s, d] = specimens.map(rect);
    if (!b.w || !s.w || !d.w) { traceBase.removeAttribute("d"); traceRun.removeAttribute("d"); return; }
    const y = s.y + s.h / 2;
    const points = [[b.x + b.w / 2, b.y + b.h + 6], [b.x + b.w / 2, y], [s.x - 10, y]];
    const right = [[s.x + s.w + 10, y], [d.x + d.w / 2, y], [d.x + d.w / 2, d.y + d.h + 6]];
    const path = `${tracePath(points)} ${tracePath(right)}`; // two runs: into the Switch, and out of it to the Button
    traceBase.setAttribute("d", path);
    traceRun.setAttribute("d", path);
  }
  function animateTrace() {
    for (const a of traceAnimations) a.cancel();
    traceAnimations = [];
    if (reduced() || typeof traceBase.animate !== "function") return;
    traceAnimations.push(traceBase.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, delay: 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }));
    traceAnimations.push(traceRun.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], { duration: 14000, delay: 1900, iterations: Infinity, fill: "backwards" }));
  }
  const onVisibility = () => { for (const a of traceAnimations) if (document.hidden) a.pause(); else a.play(); };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => requestAnimationFrame(layout));
    observer.observe(hero);
    cleanups.push(() => observer.disconnect());
  }

  /* ---- marks near the pointer brighten (fine pointers only, not under reduced motion) ---- */
  let pending = 0;
  hero.addEventListener("pointermove", (event) => {
    if (reduced() || !finePointer() || pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      for (const mark of marks) {
        const r = mark.getBoundingClientRect();
        mark.toggleAttribute("data-near", Math.hypot(r.left + r.width / 2 - event.clientX, r.top + r.height / 2 - event.clientY) < 140);
      }
    });
  });
  hero.addEventListener("pointerleave", () => { for (const mark of marks) mark.removeAttribute("data-near"); });
  cleanups.push(() => cancelAnimationFrame(pending));

  return {
    node, sections: [], title: "vanilla-ui", rail: false,
    ready: () => { layout(); animateTrace(); },
    destroy: () => { for (const fn of cleanups) fn(); for (const a of traceAnimations) a.cancel(); destroyWithin(nav); nav.stop(); nav.remove(); },
  };
}
