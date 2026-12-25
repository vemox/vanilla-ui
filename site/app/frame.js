/* The frame every page of the site sits in: top bar, sidebar, outline, router. */
import apiList from "virtual:vui-api";
import { META } from "../meta/index.js";
import { METHODS } from "../meta/methods.js";
import { OPTIONS } from "../meta/options.js";
import { GUIDES } from "../guides.js";
import { RECIPES } from "../meta/recipes.js";
import { EXAMPLES } from "../meta/examples.js";
import { sample } from "../samples.js";
import { buildCatalog } from "./catalog.js";
import { href, pageKey, parseRoute } from "./router.js";
import { buildIndex, createRecent } from "./search.js";
import { createNav, createPalette, isMac } from "./shell.js";
import { destroyWithin, failures } from "./examples.js";
import { componentPage } from "./pages/component.js";
import { guidePage, iconsPage, utilitiesPage } from "./pages/reference.js";
import { landingPage } from "./pages/landing.js";
import pkg from "virtual:vui-pkg";
import { createMenu } from "./header.js";
import { pageFoot } from "./foot.js";
import { studioPage } from "./pages/studio.js";
import { restore as restoreTheme } from "../studio/site-theme.js";

/** Build the site into #app. @param {typeof import("../../src/index.js")} lib */
export function startSite(lib) {
  const { h, AppIcon, Drawer, ErrorState, IconButton, ScrollProgress, SkipLink, ThemeSwitcher, registerTheme, initTheme } = lib;

  for (const [name, label] of [["nord", "Nord"], ["midnight", "Midnight"], ["dracula", "Dracula"], ["solarized", "Solarized"]]) registerTheme(name, { label, category: "Bundled" });
  restoreTheme(lib); // the reader's own theme from the studio, before a stored choice of it is applied
  initTheme({ defaultTheme: "system" });

  const api = new Map(apiList.map((entry) => [entry.name, entry]));
  const catalog = buildCatalog(apiList, META, GUIDES);
  const index = buildIndex(catalog);
  const recent = createRecent();
  const ctx = { lib, api, META, METHODS, OPTIONS, GUIDES, RECIPES, EXAMPLES, catalog, index, openSearch: () => palette.open() };

  /* ---------------------------------------------------------------- frame ---------------------------------------------------------------- */

  const main = h("main", { id: "main", class: "site-main", tabindex: "-1" });
  const content = h("div", { class: "site-content" });
  const rail = h("aside", { class: "site-rail", "aria-label": "On this page" });
  main.append(content, rail);

  const palette = createPalette(lib, index, recent);
  const sideNav = createNav(lib, catalog, index, { onNavigate: (entry) => entry && recent.push(entry.key), onSearchShortcut: () => palette.open() });
  const sidebar = h("aside", { class: "site-sidebar", "aria-label": "Documentation" }, h("div", { class: "site-sidebar__scroll" }, sideNav.root));

  let drawer = null;
  let drawerNav = null;
  const menu = IconButton({ icon: "menu", label: "Open navigation", className: "site-top__menu", onClick: () => {
    drawerNav = createNav(lib, catalog, index, { onNavigate: (entry) => { if (entry) recent.push(entry.key); drawer?.close(); } });
    drawerNav.setCurrent(currentKey);
    const drawerThemes = h("div", { class: "site-drawer-themes" }, ThemeSwitcher({ label: "Theme", maxButtons: 3, transition: "circle", duration: 420, showTransitions: false }));
    drawer = Drawer({ title: "vanilla-ui", side: "left", size: "sm", children: [drawerNav.root, drawerThemes], initialFocus: drawerNav.field,
      onOpen: () => requestAnimationFrame(() => drawerNav?.reveal()),
      onClose: () => { const old = drawer; drawer = null; setTimeout(() => old?.destroy(), 320); } });
    drawer.open();
  } });
  const current = h("span", { class: "site-top__current", "aria-hidden": "true" });
  const searchButton = h("button", { type: "button", class: "site-top__search", "aria-keyshortcuts": isMac() ? "Meta+K" : "Control+K" },
    AppIcon({ name: "search", size: 16 }), h("span", { class: "site-top__search-text" }, "Search"), h("kbd", { class: "site-kbd", "aria-hidden": "true" }, isMac() ? "⌘K" : "Ctrl K"));
  searchButton.addEventListener("click", () => palette.open());
  const themes = ThemeSwitcher({ label: "Theme", iconOnly: true, maxButtons: 3, transition: "circle", duration: 420, showTransitions: false });
  const brand = h("a", { class: "site-brand", href: href("landing"), "aria-label": "vanilla-ui, home" }, h("span", { class: "site-brand__mark", "aria-hidden": "true" }), h("span", { class: "site-brand__name" }, "vanilla-ui"));
  const version = h("a", { class: "hd-version", href: `${pkg.repository}/releases`, rel: "noreferrer", "aria-label": `v${pkg.version}, release notes` }, `v${pkg.version}`);
  const source = h("a", { class: "hd-source", href: pkg.repository, rel: "noreferrer", "aria-label": "Source on GitHub", title: "Source on GitHub" }, AppIcon({ name: "code", size: 18 }));
  const siteMenu = createMenu(lib, catalog);
  const progress = ScrollProgress({ label: "Reading progress" });
  const top = h("header", { class: "site-top" }, menu, brand, version, h("nav", { class: "site-top__nav", "aria-label": "Site" }, siteMenu.list, siteMenu.panel), current, h("span", { class: "site-top__spacer" }), searchButton, source, themes, progress);
  const skip = SkipLink({ target: main, label: "Skip to content" });

  document.getElementById("app").replaceChildren(skip, top, h("div", { class: "site-body" }, sidebar, main), palette);

  /* ---------------------------------------------------------------- outline rail ---------------------------------------------------------------- */

  let spy = null;
  function buildRail(route, view) {
    spy?.disconnect();
    const sections = view.rail === false ? [] : view.sections ?? [];
    if (sections.length < 3) { rail.replaceChildren(); main.removeAttribute("data-rail"); return; }
    main.setAttribute("data-rail", "");
    const links = sections.map((s) => h("a", { href: href(route.view, route.id, s.id), "data-for": s.id }, s.title));
    rail.replaceChildren(h("p", { class: "site-rail__title" }, "On this page"), h("ul", { role: "list" }, links.map((a) => h("li", {}, a))));
    const heads = sections.map((s) => content.querySelector(`[data-section="${CSS.escape(s.id)}"]`)).filter(Boolean);
    const mark = () => {
      let at = 0;
      heads.forEach((head, i) => { if (head.getBoundingClientRect().top < 140) at = i; });
      links.forEach((a, i) => (i === at ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
    };
    if (typeof IntersectionObserver === "function") {
      spy = new IntersectionObserver(mark, { rootMargin: "-120px 0px -55% 0px", threshold: [0, 1] });
      for (const head of heads) spy.observe(head);
    }
    mark();
  }

  /* ---------------------------------------------------------------- router ---------------------------------------------------------------- */

  let shown = "";
  let view = null;
  let currentKey = "page:landing";

  function missingPage(route) {
    const node = h("article", { class: "site-page site-page--missing" },
      ErrorState({ title: "No page here", description: `Nothing lives at “#${route.raw}”. Search for the component you were after, or start from the overview.`, headingLevel: 1,
        action: lib.Button({ label: "Search components", iconStart: "search", onClick: () => palette.open() }) }),
      h("p", { class: "site-center" }, h("a", { class: "vui-link", href: href("landing") }, "Go to the overview")));
    return { node, sections: [], title: "Not found", rail: false };
  }

  function build(route) {
    if (route.view === "landing") return { key: "page:landing", make: () => landingPage(ctx) };
    if (route.view === "component") {
      const component = catalog.byId.get(route.id) ?? catalog.byName.get(route.id);
      if (component) return { key: `component:${component.name}`, make: () => componentPage(ctx, component) };
    }
    if (route.view === "guide") {
      const guide = catalog.guides.find((g) => g.id === route.id);
      if (guide) return { key: `guide:${guide.id}`, make: () => guidePage(ctx, guide) };
    }
    if (route.view === "icons") return { key: "page:icons", make: () => iconsPage(ctx) };
    if (route.view === "studio") return { key: "page:studio", make: () => studioPage(ctx, route) };
    if (route.view === "utilities") return { key: "page:utilities", make: () => utilitiesPage(ctx) };
    return { key: "", make: () => missingPage(route) };
  }

  function scrollToSection(section, focus) {
    const head = section ? content.querySelector(`[data-section="${CSS.escape(section)}"]`) : null;
    if (!head) return false;
    head.scrollIntoView({ block: "start" });
    if (focus) head.focus({ preventScroll: true });
    return true;
  }

  function render(userNavigation) {
    const route = parseRoute(location.hash);
    const key = pageKey(route);
    if (key !== shown) {
      const target = build(route);
      if (view) { view.destroy?.(); destroyWithin(content); }
      try {
        view = target.make();
      } catch (error) {
        console.error(error);
        view = { node: h("article", { class: "site-page" }, ErrorState({ title: "This page failed to load", description: String(error?.message ?? error), headingLevel: 1,
          action: lib.Button({ label: "Reload", iconStart: "refresh", onClick: () => location.reload() }) })), sections: [], title: "Error", rail: false };
      }
      content.replaceChildren(view.node);
      if (!view.app && route.view !== "landing" && target.key) {
      view.node.append(pageFoot(ctx, target.key));
      for (const head of view.node.querySelectorAll(".site-section > h2[data-section]")) head.after(h("a", { class: "site-anchor", href: href(route.view, route.view === "icons" || route.view === "utilities" ? head.dataset.section : route.id, head.dataset.section), "aria-label": `Link to ${head.textContent}` }, AppIcon({ name: "link", size: 14 })));
    }
      view.ready?.();
      shown = key;
      currentKey = target.key;
      document.title = route.view === "landing" ? "vanilla-ui: components for plain JavaScript" : `${view.title} · vanilla-ui`;
      current.textContent = route.view === "landing" ? "" : view.title;
      document.documentElement.toggleAttribute("data-landing", route.view === "landing");
      document.documentElement.toggleAttribute("data-app", Boolean(view.app)); // a tool page: no sidebar, the whole window
      siteMenu.setCurrent(target.key);
      // the landing uses the site theme like every other page: the picker in the docs sets it for both
      sideNav.setCurrent(target.key);
      if (!userNavigation) requestAnimationFrame(() => sideNav.reveal());
      buildRail(route, view);
      if (!scrollToSection(route.section, false)) window.scrollTo(0, 0);
      if (userNavigation) (content.querySelector("h1") ?? main).focus({ preventScroll: true });
    } else if (view.route) view.route(route);
    else if (!scrollToSection(route.section, userNavigation)) window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", () => render(true));
  render(false);

  /* Read by the browser checks: page list, example failures. Not an API. */
  window.vuiSite = { sample, catalog, index, failures, routes: catalog.components.map((c) => c.href), iconCount: lib.listIcons().length };
}
