import { h } from "../dom.js";
import { getPlugin } from "../plugin.js";
import { listen, send } from "./bridge.js";
import { TOKEN, validValue } from "./tokens.js";

export function startPreview() {
  const root = document.documentElement;
  const plugin = getPlugin();
  const { preview, scenes = [] } = plugin ?? {};
  document.getElementById("dk-theme")?.remove();
  root.setAttribute("data-studio-preview", "");
  let scheme = "light";
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  const rule = sheet.cssRules[sheet.insertRule(":root[data-studio-preview][data-studio-preview], :root[data-studio-preview] [data-theme] {}")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = h("main", { class: "sp", tabindex: "-1" });
  const frame = h("div", { class: "sp-find", hidden: true, "aria-hidden": "true" }, h("span"));
  document.body.prepend(stage, frame);
  let shown = "";
  let extras = [];

  function theme({ values, extra, motion, scheme: next }) {
    scheme = next === "dark" ? "dark" : "light";
    root.dataset.theme = scheme;
    for (const [name, value] of Object.entries(values ?? {})) {
      if (name === "color-scheme") rule.style.setProperty(name, scheme);
      else if (name === "--vui-state-mix") {
        const mix = value === "white" ? "white" : "black";
        rule.style.setProperty(name, mix);
        rule.style.setProperty("--dk-state-mix", mix);
      } else if (TOKEN.has(name) && validValue(name, value)) {
        rule.style.setProperty(name, value);
        if (name.startsWith("--vui-")) rule.style.setProperty(name.replaceAll("--vui-", "--dk-"), String(value).replaceAll("--vui-", "--dk-"));
      }
    }
    for (const name of extras) rule.style.removeProperty(name);
    extras = [];
    for (const [name, value] of Object.entries(extra ?? {})) {
      if (!plugin?.validVariable?.(name, value)) continue;
      extras.push(name);
      rule.style.setProperty(name, value);
    }
    if (!calm.matches && validValue("--vui-motion-scale", motion ?? "")) {
      rule.style.setProperty("--vui-motion-scale", motion);
      rule.style.setProperty("--dk-motion-scale", motion);
    } else {
      rule.style.removeProperty("--vui-motion-scale");
      rule.style.removeProperty("--dk-motion-scale");
    }
    preview?.paint?.(scheme);
  }

  function scene(id) {
    const next = scenes.find((one) => one.id === id) ?? scenes[0];
    if (!next || next.id === shown) return;
    preview.clear?.(stage);
    shown = next.id;
    const screen = preview.make(next.id, { scheme: () => scheme });
    if (!screen.querySelector("h1")) screen.prepend(h("h1", { class: "dk-hidden" }, next.label));
    stage.replaceChildren(screen);
    scrollTo(0, 0);
  }

  let finding = false;
  let over = null;
  const point = (el) => {
    over = el;
    frame.hidden = !el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    Object.assign(frame.style, { left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
    frame.toggleAttribute("data-low", r.top < 24);
    frame.firstChild.textContent = preview.nameOf(el);
  };
  const partAt = (target) => { const el = preview?.partAt?.(target); return el && stage.contains(el) ? el : null; };
  const find = (on) => { finding = Boolean(on); root.toggleAttribute("data-finding", finding); if (!finding) point(null); };
  document.addEventListener("pointermove", (event) => { if (!finding) return; const el = partAt(event.target); if (el !== over) point(el); });
  document.addEventListener("click", (event) => {
    if (finding) {
      event.preventDefault();
      event.stopPropagation();
      const el = partAt(event.target);
      if (el) send(parent, "picked", { name: preview.nameOf(el), ...preview.tokensOf(el) });
    } else if (event.target.closest?.("a[href]")) event.preventDefault();
  }, true);
  document.addEventListener("submit", (event) => event.preventDefault(), true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && finding) { find(false); send(parent, "found"); } }, true);

  listen(() => parent, (type, data) => {
    if (type === "theme") theme(data);
    else if (type === "scene") scene(data.scene);
    else if (type === "find") find(data.on);
  });
  send(parent, "ready");
}
