import { watchCode } from "./code.js";
import { calm } from "./dom.js";
import { setPlugin } from "./plugin.js";
import { createShell } from "./shell.js";
import { isUntouched } from "./theme.js";
import { landingPage } from "./pages/landing.js";
import { itemPage } from "./pages/item.js";
import { articlePage, changelogPage } from "./pages/article.js";
import { failedPage, loadingPage, missingPage } from "./pages/states.js";

export function createDocs(config, content) {
  setPlugin(content.plugin);
  if (location.hash === "#/studio-preview") {
    import("./studio/preview.js").then(({ startPreview }) => startPreview());
    return null;
  }
  if (isUntouched()) content.plugin?.old?.adopt?.();
  const shell = createShell(config);
  watchCode(shell.main);
  const context = { config, content, shell };
  const places = new Map();
  let shown = null;
  let view = null;
  let turn = 0;
  let back = false;
  globalThis.navigation?.addEventListener("navigate", (event) => { back = event.navigationType === "traverse"; });

  const split = () => {
    const raw = decodeURIComponent(location.hash.replace(/^#/, "")) || "/";
    const path = content.legacy?.(raw) ?? raw;
    return path.startsWith("/") ? path : `/${path}`;
  };

  function route(path) {
    const [kind = "", id = "", section = ""] = path.split("/").filter(Boolean);
    if (!kind) return { key: "/", nav: "", make: () => landingPage(context) };
    if (kind === content.path) {
      const item = id ? content.items.find((one) => one.id === id) : content.items[0];
      if (item) return { key: `/${kind}/${item.id}`, nav: "items", href: item.href, section, make: () => itemPage(context, item) };
    }
    if (kind === "guides") {
      const guide = id ? content.guides.find((one) => one.id === id) : content.guides[0];
      if (guide) return { key: `/guides/${guide.id}`, nav: "docs", href: `#/guides/${guide.id}`, section, make: () => (guide.page ? guide.page(context) : articlePage(guide)) };
    }
    if (kind === "pricing" && config.pricing) return { key: "/pricing", nav: "pricing", href: "#/pricing", section: id, make: async () => (await import("./pages/pricing.js")).pricingPage(context) };
    if (kind === "changelog") return { key: "/changelog", nav: "changelog", href: "#/changelog", section: id && `v${id.replace(/^v/, "").replace(/[^a-z0-9]+/gi, "-")}`, make: () => changelogPage(content.releases()) };
    if (kind === "studio") return { key: "/studio", nav: "studio", href: "#/studio", code: id, make: async () => (await import("./studio/studio.js")).studioPage(context, id) };
    if (kind === "kit-fixture") return { key: path, nav: "", make: async () => (await import("./pages/fixture.js")).fixturePage(context, id) };
    if (content.routes?.[kind]) return { key: path, nav: "", make: () => content.routes[kind](context, id) };
    return { key: path, nav: "", make: () => missingPage(context, path) };
  }

  const jump = (section, focus) => {
    const head = section ? document.getElementById(section) : null;
    if (!head) return false;
    head.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
    if (focus) head.focus({ preventScroll: true });
    return true;
  };

  function put(next, target, first) {
    view?.destroy?.();
    view = next;
    shell.main.replaceChildren(next.node);
    next.ready?.();
    shell.setLayout({ side: next.side });
    shell.setFooter(!next.app);
    document.documentElement.toggleAttribute("data-app", Boolean(next.app));
    shell.setCurrent(target.href ?? "#/", target.nav);
    shell.setOutline(next.outline.map((item) => ({ ...item, href: `#${target.key}/${item.id}` })));
    document.title = next.title ? `${next.title} · Vanilla ${config.product}` : `Vanilla ${config.product}: ${content.tagline}`;
    if (!first && next.heading?.classList.contains("dk-title")) next.heading.setAttribute("data-enter", "");
  }

  async function go(first = false) {
    const path = split();
    const target = route(path);
    if (target.key === shown) {
      if (view?.route) view.route(target);
      else if (!jump(target.section, true)) scrollTo({ top: 0 });
      return;
    }
    const mine = turn += 1;
    if (shown !== null) places.set(shown, scrollY);
    const top = back ? places.get(target.key) ?? 0 : 0;
    back = false;
    let next;
    const wait = setTimeout(() => { if (mine === turn) put(loadingPage(), target, true); }, 180);
    try { next = await target.make(); } catch (error) { console.error(error); next = failedPage(path, error, () => { shown = null; setTimeout(go, 300); }); }
    clearTimeout(wait);
    if (mine !== turn) { next.destroy?.(); return; }
    shown = target.key;
    const settle = () => { if (!jump(target.section, !first)) scrollTo({ top, behavior: "instant" }); };
    if (first || calm() || !document.startViewTransition || !next.heading) {
      put(next, target, first);
      settle();
      if (!first && !target.section) next.heading?.focus({ preventScroll: true });
      return;
    }
    const link = target.href && innerWidth >= 1024 ? shell.linkFor(target.href) : null;
    if (link) link.style.viewTransitionName = "dk-title";
    const move = document.startViewTransition(() => {
      if (link) link.style.viewTransitionName = "";
      put(next, target, false);
      settle();
      if (link) next.heading.style.viewTransitionName = "dk-title";
      if (!target.section) next.heading.focus({ preventScroll: true });
    });
    move.ready.catch(() => {});
    move.finished.finally(() => { next.heading.style.viewTransitionName = ""; });
  }

  addEventListener("hashchange", () => go());
  const fonts = document.fonts ? Promise.all(['600 16px "Instrument Sans"', '400 16px "IBM Plex Mono"'].map((font) => document.fonts.load(font))).catch(() => {}) : null;
  Promise.race([fonts, new Promise((done) => setTimeout(done, 200))]).then(() => go(true));
  return { shell, go };
}
