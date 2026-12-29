import { h, icon } from "./dom.js";
import { contrast, parseRgb, toHex } from "./studio/colour.js";
import { getPlugin } from "./plugin.js";
import { derive, setToken } from "./studio/model.js";
import { sourcesOf, TOKEN, validValue } from "./studio/tokens.js";
import { currentState, siteCss, wear } from "./studio/wear.js";
import { onTheme, theme } from "./theme.js";

const WATCHED = ["color", "background-color", "background-image", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-top-left-radius", "border-bottom-right-radius", "box-shadow", "outline-color", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "min-height", "height", "width", "padding-top", "padding-left", "gap", "fill", "stroke", "text-decoration-color"];
const LABELS = { color: "text", "background-color": "fill", "background-image": "fill", "box-shadow": "shadow", "font-family": "font", "font-size": "text size", "font-weight": "weight", "line-height": "line height", height: "height", "min-height": "height", fill: "icon", stroke: "icon", "outline-color": "outline" };
const labelOf = (name) => LABELS[name] ?? (name.includes("radius") ? "corners" : name.startsWith("border") ? "line" : name.replace(/-.*/, ""));
const PROBES = { color: "rgb(1, 2, 3)", length: "7.77px", number: "333", percent: "77%", font: "monospace", shadow: "0 0 7px rgb(1, 2, 3)", image: "linear-gradient(rgb(1, 2, 3), rgb(3, 2, 1))", easing: "linear" };

let sheet = null;
function readRules() {
  const rules = [];
  const walk = (list) => {
    for (const rule of list) {
      if (rule.selectorText && rule.style && rule.cssText.includes("var(--")) rules.push(rule);
      if (rule.cssRules?.length) walk(rule.cssRules);
    }
  };
  for (const one of document.styleSheets) { try { walk(one.cssRules); } catch { continue; } }
  return rules;
}

function namesIn(text) { return [...text.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name]) => name); }

function fits(el, selector) {
  try { return el.matches(selector.replace(/::(?:before|after)\b/g, "")); } catch { return false; }
}

function candidates(el) {
  const names = new Map();
  for (const rule of sheet) {
    if (!fits(el, rule.selectorText)) continue;
    for (const name of namesIn(rule.cssText)) names.set(name, true);
  }
  for (const name of namesIn(el.getAttribute("style") ?? "")) names.set(name, true);
  return [...names.keys()];
}

const look = (el) => [null, "::before", "::after"].flatMap((part) => {
  const style = getComputedStyle(el, part);
  if (part && style.content === "none") return [];
  return WATCHED.map((name) => [name, style.getPropertyValue(name)]);
});

const rank = ({ name, uses }) => ((TOKEN.get(name)?.type ?? getPlugin()?.lens?.type(name)) !== "color" ? 3 : uses.includes("fill") ? 0 : uses.includes("text") ? 1 : 2);

function painted(el) {
  const found = new Map();
  const before = el.getAttribute("style");
  el.style.setProperty("transition", "none", "important");
  el.style.setProperty("animation", "none", "important");
  const seen = new Set();
  const own = getPlugin()?.lens;
  const probe = (name, depth) => {
    if (seen.has(name) || depth > 4) return;
    seen.add(name);
    const type = TOKEN.get(name)?.type ?? own?.type(name) ?? "color";
    const base = look(el);
    const old = el.style.getPropertyValue(name);
    el.style.setProperty(name, PROBES[type]);
    const next = look(el);
    if (old) el.style.setProperty(name, old);
    else el.style.removeProperty(name);
    const uses = new Set(base.flatMap(([property, value], i) => (next[i] && value !== next[i][1] ? [labelOf(property)] : [])));
    if (!uses.size) return;
    const sources = TOKEN.has(name) ? [name] : sourcesOf(name);
    if (!sources.length) {
      const inside = [...sheet].flatMap((rule) => (rule.style.getPropertyValue(name) && el.matches(rule.selectorText) ? namesIn(rule.style.getPropertyValue(name)) : []));
      for (const inner of inside) probe(inner, depth + 1);
      if (!inside.length && own?.type(name)) found.set(name, { uses, through: null });
      return;
    }
    for (const source of sources) found.set(source, { uses: new Set([...(found.get(source)?.uses ?? []), ...uses]), through: source === name ? found.get(source)?.through ?? null : name });
  };
  for (const name of candidates(el)) probe(name, 0);
  if (before === null) el.removeAttribute("style");
  else el.setAttribute("style", before);
  return [...found].map(([name, { uses, through }]) => ({ name, uses: [...uses].slice(0, 3).join(", "), through }))
    .sort((a, b) => rank(a) - rank(b));
}

export function createLens({ onClose }) {
  const box = h("div", { class: "dk-lens__box", hidden: true }, h("span", { class: "dk-lens__size" }));
  const name = h("code");
  const list = h("ul", { class: "dk-lens__list" });
  const foot = h("div", { class: "dk-lens__foot", role: "status" });
  const release = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Close token list" }, icon("close"));
  const panel = h("div", { class: "dk-lens__panel", role: "group", "aria-label": "Tokens of this element", hidden: true }, h("div", { class: "dk-lens__head" }, name, release), list, foot);
  const reset = h("button", { type: "button", class: "dk-btn" }, "Undo changes");
  const leave = h("button", { type: "button", class: "dk-btn" }, "Close X-ray");
  const text = h("span");
  const root = h("div", { class: "dk-lens" }, box, panel, h("div", { class: "dk-lens__hint" }, text, reset, leave));
  let over = null;
  let aim = null;
  let pinned = false;
  let frame = 0;
  let started = null;
  let off = null;
  let stop = null;

  const targetAt = (event) => {
    const el = event.composedPath?.()[0] ?? event.target;
    if (!(el instanceof Element) || root.contains(el)) return null;
    if (el.getRootNode() !== document) return el.getRootNode().host;
    return el === document.documentElement ? document.body : el;
  };
  const SPECIMEN = ".dk-stage__host, .dk-call__stage, .dk-gallery__stage, .dk-example__stage, .dk-bench__host, .dk-hero__host, .dk-specimen, .sp";
  const componentAt = (node) => {
    if (!(node instanceof Element) || root.contains(node)) return null;
    const part = getPlugin()?.preview?.partAt?.(node);
    if (!(part instanceof Element) || part.closest(".dk-lens")) return null;
    return part.closest(SPECIMEN) ? part : null;
  };
  const follow = () => {
    if (!over?.isConnected) return;
    const r = over.getBoundingClientRect();
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
    box.style.transform = `translate(${r.left}px, ${r.top}px)`;
    box.toggleAttribute("data-low", r.top < 24);
    box.firstChild.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`;
    if (pinned && panel.dataset.placed) return;
    const { offsetWidth: w, offsetHeight: tall } = panel;
    const right = r.right + 12 + w < innerWidth;
    const left = r.left - 12 - w > 0;
    const x = right ? r.right + 12 : left ? r.left - 12 - w : Math.min(Math.max(8, r.left), innerWidth - w - 8);
    const y = right || left ? r.top : r.bottom + 12 + tall < innerHeight ? r.bottom + 12 : r.top - tall - 12;
    Object.assign(panel.style, { left: `${x}px`, top: `${Math.min(Math.max(8, y), Math.max(8, innerHeight - tall - 8))}px` });
    if (pinned) panel.dataset.placed = "yes";
  };
  const change = (token, value) => {
    const state = currentState();
    const known = TOKEN.has(token.name);
    const next = known ? setToken(state, token.name, value, theme.scheme) : getPlugin().lens.set(state, token.name, value, theme.scheme);
    const { repairs } = wear(next, { chrome: !known });
    const mine = repairs.find((one) => one.token === token.name && one.scheme === theme.scheme);
    foot.textContent = mine ? `Shown as ${mine.to}, because ${mine.from} reaches only ${mine.was.toFixed(1)} : 1. It needs ${mine.min} : 1.` : repairs.length ? `${repairs.length} other values were moved so everything stays readable.` : "";
  };
  let changed = new Set();
  const row = (token) => {
    const type = TOKEN.get(token.name)?.type ?? getPlugin()?.lens?.type(token.name);
    const now = getComputedStyle(over).getPropertyValue(token.name).trim();
    const field = h("input", { type: "text", value: now, "aria-label": `${token.name} in ${theme.scheme}`, spellcheck: "false", autocomplete: "off" });
    const pick = type === "color" ? h("input", { type: "color", value: parseRgb(now) ? toHex(parseRgb(now)) : "#000000", "aria-label": `Pick ${token.name}` }) : h("span");
    const good = (value) => (TOKEN.has(token.name) ? validValue(token.name, value) : Boolean(getPlugin()?.lens?.valid(token.name, value)));
    const put = (value) => {
      const okay = good(value) && (type !== "color" || CSS.supports("color", value));
      field.setAttribute("aria-invalid", String(!okay));
      if (okay) change(token, value);
      else foot.textContent = `This is not a value for ${token.name}.`;
    };
    field.addEventListener("change", () => { put(field.value.trim()); if (/^#[0-9a-f]{6}$/i.test(field.value)) pick.value = field.value; });
    pick.addEventListener?.("input", () => { field.value = pick.value; put(pick.value); });
    return h("li", {}, pick, h("div", { class: "dk-lens__name" }, h("code", {}, token.name), h("span", {}, token.uses, token.through ? ` through ${token.through.replace(/^--\w+-/, "")}` : "", changed.has(token.name) ? ", changed" : "")), field);
  };
  const show = (start, exact = false) => {
    if (!start) return;
    const read = (one) => getPlugin()?.lens?.read(one) ?? painted(one);
    let el = start;
    let tokens = read(el);
    for (let i = 0; i < 4 && !exact && !tokens.length && el.parentElement && el !== document.body; i += 1) { el = el.parentElement; tokens = read(el); }
    if (!tokens.length) el = start;
    over = el;
    aim = start;
    delete panel.dataset.placed;
    box.hidden = false;
    panel.hidden = false;
    const canvas = el instanceof HTMLCanvasElement;
    const part = el.classList?.[0] ? `.${el.classList[0]}` : "";
    name.textContent = `${el.localName}${part}`;
    foot.textContent = "";
    const css = siteCss(derive(currentState()).built);
    changed = new Set([...Object.keys(css.shared), ...Object.keys(css[theme.scheme])]);
    list.replaceChildren(...(tokens.length ? tokens.map(row) : [h("li", { style: { display: "block" } }, "No token paints this element. It takes its look from the element around it.")]));
    if (!canvas && tokens.length) {
      const style = getComputedStyle(el);
      const ratio = el.textContent.trim() && contrast(style.color, ground(el));
      if (ratio) foot.textContent = `Text contrast here: ${ratio.toFixed(1)} : 1`;
    }
    follow();
  };
  const pin = (on) => {
    pinned = on;
    panel.toggleAttribute("data-pinned", on);
    delete panel.dataset.placed;
    follow();
    text.textContent = on ? "Pinned. Specimens follow. The shell does not." : "Point at a component. Click to edit its tokens.";
    if (!on) { panel.hidden = !over; }
  };
  const close = () => { api.stop(); onClose?.(); };
  release.addEventListener("click", () => { pin(false); panel.hidden = true; over?.focus?.({ preventScroll: true }); });
  leave.addEventListener("click", close);
  reset.addEventListener("click", () => { wear(started); if (over) show(over); });

  const api = {
    start() {
      if (off) return;
      sheet = readRules();
      started = currentState();
      off = new AbortController();
      const options = { signal: off.signal, capture: true };
      document.documentElement.toggleAttribute("data-xray", true);
      document.body.append(root);
      over = null;
      box.hidden = true;
      panel.hidden = true;
      pin(false);
      const hide = () => { over = null; aim = null; box.hidden = true; if (!pinned) panel.hidden = true; };
      document.addEventListener("pointermove", (event) => {
        if (pinned || event.pointerType === "touch") return;
        const el = targetAt(event);
        const hit = componentAt(el);
        if (!hit) { if (over) hide(); return; }
        if (hit === over || hit === aim) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => show(hit, true));
      }, options);
      document.addEventListener("pointerdown", (event) => { if (componentAt(targetAt(event))) { event.preventDefault(); event.stopPropagation(); } }, options);
      document.addEventListener("click", (event) => {
        const hit = componentAt(targetAt(event));
        if (!hit) return;
        event.preventDefault();
        event.stopPropagation();
        show(hit, true);
        pin(true);
        list.querySelector("input")?.focus();
      }, options);
      document.addEventListener("focusin", (event) => {
        if (pinned || root.contains(event.target)) return;
        const hit = componentAt(event.target);
        if (hit) show(hit, true);
        else hide();
      }, options);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (pinned) { pin(false); over?.focus?.({ preventScroll: true }); }
          else close();
          return;
        }
        if (root.contains(event.target)) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          show(over ?? document.activeElement);
          pin(true);
          list.querySelector("input")?.focus();
        } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && over) {
          event.preventDefault();
          event.stopPropagation();
          show(event.key === "ArrowUp" ? over.parentElement ?? over : over.firstElementChild ?? over, true);
        }
      }, options);
      addEventListener("scroll", () => { delete panel.dataset.placed; follow(); }, { ...options, passive: true });
      addEventListener("resize", () => { delete panel.dataset.placed; follow(); }, options);
      addEventListener("hashchange", () => { over = null; box.hidden = true; panel.hidden = true; pin(false); }, options);
      stop = onTheme(() => {
        if (!over || !pinned) return;
        for (const field of list.querySelectorAll("input[type='text']")) {
          if (field === document.activeElement) continue;
          field.value = getComputedStyle(over).getPropertyValue(field.getAttribute("aria-label").split(" ")[0]).trim();
        }
        requestAnimationFrame(follow);
      });
    },
    stop() {
      off?.abort();
      off = null;
      stop?.();
      cancelAnimationFrame(frame);
      document.documentElement.removeAttribute("data-xray");
      root.remove();
      sheet = null;
      over = null;
    },
  };
  return api;
}

function ground(el) {
  for (let node = el; node; node = node.parentElement) {
    const fill = getComputedStyle(node).backgroundColor;
    if (fill !== "transparent" && !/, 0\)$/.test(fill)) return fill;
  }
  return getComputedStyle(document.body).backgroundColor;
}
