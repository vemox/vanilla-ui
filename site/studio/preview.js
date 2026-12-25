/*
 * The page inside the theme studio's preview frame (#/studio-preview). It shows one scene, takes token values from the studio and
 * can report which tokens a component reads. Values are checked again here and set one by one, never as CSS text.
 */
import { destroyWithin } from "../app/examples.js";
import { humanize } from "../app/catalog.js";
import { listen, send } from "./bridge.js";
import { SCENES } from "./scenes.js";
import { TOKEN, validValue } from "./tokens.js";
import { tokensOf, usage } from "./usage.js";

export function startPreview(lib) {
  const { h, initTheme } = lib;
  const root = document.documentElement;
  const app = document.getElementById("app");
  initTheme({ defaultTheme: "light", persistence: "none" });
  root.setAttribute("data-studio-preview", "");
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [sheet];
  // the frame's own rule wins over [data-theme]: whatever theme the kit put on <html>, the studio's values show
  const rule = sheet.cssRules[sheet.insertRule("html[data-studio-preview] {}")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = h("main", { class: "sp", tabindex: "-1" });
  const frame = h("div", { class: "sp-find", hidden: true, "aria-hidden": "true" }, h("span", {}));
  app.replaceChildren(stage, frame);
  let shown = "";

  function theme({ values, motion, scheme }) {
    root.style.colorScheme = "";
    for (const [name, value] of Object.entries(values ?? {})) {
      if (name === "color-scheme") rule.style.setProperty(name, value === "dark" ? "dark" : "light");
      else if (name === "--vui-state-mix") rule.style.setProperty(name, value === "white" ? "white" : "black");
      else if (TOKEN.has(name) && validValue(name, value)) rule.style.setProperty(name, value);
    }
    if (!calm.matches && validValue("--vui-motion-scale", motion ?? "")) rule.style.setProperty("--vui-motion-scale", motion);
    else rule.style.removeProperty("--vui-motion-scale");
    root.dataset.scheme = scheme === "dark" ? "dark" : "light";
    label();
  }
  const label = () => { for (const el of stage.querySelectorAll("[data-token]")) el.textContent = rule.style.getPropertyValue(el.dataset.token).trim(); };

  function scene(id) {
    const next = SCENES.find((s) => s.id === id) ?? SCENES[0];
    if (next.id === shown) return;
    destroyWithin(stage);
    shown = next.id;
    stage.dataset.scene = next.id;
    const screen = next.make(lib);
    if (!screen.querySelector("h1")) screen.prepend(h("h1", { class: "st-hidden" }, next.label));
    stage.replaceChildren(screen);
    window.scrollTo(0, 0);
    label();
  }

  /* ---- find: point at a component to see its tokens ---- */
  let finding = false;
  let over = null;
  const componentAt = (el) => { let found = el?.closest?.("[data-vui]"); while (found && ["icon", "popup"].includes(found.dataset.vui)) found = found.parentElement?.closest("[data-vui]"); return found && stage.contains(found) ? found : null; };
  const nameOf = (el) => humanize(el.dataset.vui.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(""));
  function point(el) {
    over = el;
    frame.hidden = !el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    Object.assign(frame.style, { left: `${Math.round(r.left + scrollX)}px`, top: `${Math.round(r.top + scrollY)}px`, width: `${Math.round(r.width)}px`, height: `${Math.round(r.height)}px` });
    frame.toggleAttribute("data-low", r.top < 24);
    frame.firstChild.textContent = nameOf(el);
  }
  function find(on) { finding = Boolean(on); root.toggleAttribute("data-finding", finding); if (!finding) point(null); }
  document.addEventListener("pointermove", (event) => { if (finding) { const el = componentAt(event.target); if (el !== over) point(el); } });
  document.documentElement.addEventListener("pointerleave", () => { if (finding) point(null); });
  document.addEventListener("click", (event) => {
    if (finding) {
      event.preventDefault();
      event.stopPropagation();
      const el = componentAt(event.target);
      if (el) send(window.parent, "picked", { name: nameOf(el), tokens: tokensOf(el) });
    } else if (event.target.closest?.("a[href]")) event.preventDefault(); // links in a scene lead nowhere
  }, true);
  document.addEventListener("submit", (event) => event.preventDefault(), true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && finding) { find(false); send(window.parent, "found", {}); } }, true);

  listen(() => window.parent, (type, data) => {
    if (type === "theme") theme(data);
    else if (type === "scene") scene(data.scene);
    else if (type === "find") find(data.on);
  });
  scene(SCENES[0].id);
  send(window.parent, "ready", { usage: usage() });
}
