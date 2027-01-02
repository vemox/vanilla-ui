import { segmented, select } from "../controls.js";
import { getPlugin } from "../plugin.js";
import { h, icon, toast } from "../dom.js";
import { theme } from "../theme.js";
import { listen, send } from "./bridge.js";
import { createExport } from "./export.js";
import { build, countChanges, DEFAULTS, derive, fullValues, surprise, valueOf } from "./model.js";
import { decode } from "./codec.js";
import { createPanels, tabs as listTabs } from "./panels.js";
import { createStore, draft, oldDraft } from "./store.js";
import { currentState, wear } from "./wear.js";

export function studioPage(context, code) {
  const shared = code ? decode(code) : null;
  const plugin = getPlugin();
  const sceneList = plugin?.scenes ?? [];
  const store = createStore(shared ?? draft() ?? oldDraft() ?? currentState());
  if (code && !shared) setTimeout(() => toast("This link holds no readable theme. Your last one is open."), 400);
  let scheme = theme.scheme;
  let used = Boolean(theme.code);
  let tab = "start";
  let filter = null;
  let comparing = false;
  const locks = { colour: false, type: false, shape: false };
  const off = [];

  const probe = h("span", { hidden: true });
  const resolve = (value) => {
    if (/^#[0-9a-f]{6}$/i.test(value ?? "")) return value;
    probe.style.color = "";
    probe.style.color = value ?? "";
    const text = getComputedStyle(probe).color;
    const canvas = resolve.pixel ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = text;
    canvas.fillRect(0, 0, 1, 1);
    return `#${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };

  const panels = createPanels({ store, scheme: () => scheme, resolve, focusToken: (next) => { filter = next; open("tokens"); } });
  const body = h("div", { class: "st-panel", role: "tabpanel", id: "st-panel", tabindex: "0" });
  const tabs = listTabs().map(({ group, items }, i) => h("div", { class: "st-nav__group", "data-own": i > 0 }, h("h2", {}, group), h("div", { role: "tablist", "aria-orientation": "vertical", "aria-label": group }, items.map(([id, label]) => h("button", { type: "button", role: "tab", id: `st-t-${id}`, "data-id": id, "aria-controls": "st-panel" }, label)))));
  const nav = h("div", { class: "st-nav" }, tabs);
  const buttons = [...nav.querySelectorAll("[role='tab']")];
  function open(id, focus = false) {
    tab = id;
    for (const button of buttons) {
      const on = button.dataset.id === id;
      button.setAttribute("aria-selected", String(on));
      button.tabIndex = on ? 0 : -1;
      if (on) { button.scrollIntoView({ block: "nearest", inline: "center" }); if (focus) button.focus(); }
    }
    body.setAttribute("aria-labelledby", `st-t-${id}`);
    body.replaceChildren(...panels.make(id, filter));
    body.scrollTop = 0;
  }
  nav.addEventListener("click", (event) => { const button = event.target.closest("[role='tab']"); if (button) { filter = null; open(button.dataset.id); } });
  nav.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    filter = null;
    open(buttons[(buttons.findIndex((one) => one.dataset.id === tab) + step + buttons.length) % buttons.length].dataset.id, true);
  });

  const frames = ["one", "two"].map((id) => {
    const frame = h("iframe", { class: "st-frame", title: id === "one" ? "Preview" : "Preview, dark", src: `${location.pathname}#/studio-preview` });
    const one = { frame, ready: false, scheme: () => (split ? (id === "one" ? "light" : "dark") : scheme) };
    off.push(listen(() => frame.contentWindow, (type, data) => {
      if (type === "ready") { one.ready = true; paint(one); send(frame.contentWindow, "scene", { scene }); if (finding) send(frame.contentWindow, "find", { on: true }); }
      if (type === "picked") { find(false); const known = buttons.some((button) => button.dataset.id === data.tab); filter = known ? null : { name: String(data.name).slice(0, 60), tokens: Array.isArray(data.tokens) ? data.tokens.filter((name) => typeof name === "string") : [] }; open(known ? data.tab : "tokens"); }
      if (type === "found") find(false);
    }));
    return one;
  });
  let split = false;
  let scene = sceneList[0]?.id ?? "";
  let finding = false;
  let derived = derive(store.state);
  const paint = (one) => {
    if (!one.ready) return;
    const state = comparing ? DEFAULTS : derived.state;
    const own = comparing ? build(DEFAULTS) : derived.built;
    const which = one.scheme();
    send(one.frame.contentWindow, "theme", { values: fullValues(own, which), extra: plugin?.variables?.(state, own, which) ?? {}, motion: valueOf(own, "--vui-motion-scale"), scheme: which });
  };
  let frame = 0;
  const paintAll = () => { frame ||= requestAnimationFrame(() => { frame = 0; frames.forEach(paint); }); };

  const undo = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Undo", title: "Undo (Ctrl Z)", onclick: () => store.undo() }, icon("undo"));
  const redo = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": true, "aria-label": "Redo", title: "Redo (Ctrl Shift Z)", onclick: () => store.redo() }, icon("redo"));
  const lock = (key, label) => { const button = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "false", title: `Keep ${label.toLowerCase()} when you press Surprise me`, onclick: () => { locks[key] = !locks[key]; button.setAttribute("aria-pressed", String(locks[key])); button.firstChild.setAttribute("name", locks[key] ? "lock" : "unlock"); } }, icon("unlock"), label); return button; };
  const chance = h("button", { type: "button", class: "dk-btn", onclick: () => store.set(surprise(store.state, locks), "", "replace") }, "Surprise me");
  const reset = h("button", { type: "button", class: "dk-btn", "data-quiet": true, onclick: () => store.set(DEFAULTS, "", "replace") }, "Start over");
  const compare = h("button", { type: "button", class: "dk-btn", "data-quiet": true, title: "Hold to see the default theme" }, "Hold to compare");
  const holdOn = (on) => { if (comparing === on) return; comparing = on; compare.setAttribute("aria-pressed", String(on)); paintAll(); };
  compare.addEventListener("pointerdown", (event) => { compare.setPointerCapture(event.pointerId); holdOn(true); });
  for (const name of ["pointerup", "pointercancel", "blur"]) compare.addEventListener(name, () => holdOn(false));
  compare.addEventListener("keydown", (event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); holdOn(true); } });
  compare.addEventListener("keyup", () => holdOn(false));
  const press = (label, glyph, run) => { const button = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "aria-pressed": "false", onclick: () => { const on = button.getAttribute("aria-pressed") !== "true"; button.setAttribute("aria-pressed", String(on)); run(on); } }, icon(glyph), label); return button; };
  const shells = frames.map((one) => h("div", { class: "st-device" }, h("div", { class: "st-device__bezel" }, h("span", { class: "st-device__island", "aria-hidden": "true" }), one.frame, h("span", { class: "st-device__home", "aria-hidden": "true" }))));
  const seen = h("div", { class: "st-frames" }, shells[0]);
  const splitter = press("Light and dark", "split", (on) => { split = on; seen.toggleAttribute("data-split", on); frames[1].ready = false; if (on) seen.append(shells[1]); else shells[1].remove(); paintAll(); schemes.hidden = on; fitPhone(); });
  const PHONES = [
    { id: "se", label: "iPhone SE · 375×667", w: 375, h: 667 },
    { id: "14", label: "iPhone 14 · 390×844", w: 390, h: 844 },
    { id: "16", label: "iPhone 16 · 393×852", w: 393, h: 852 },
    { id: "16pro", label: "iPhone 16 Pro · 402×874", w: 402, h: 874 },
    { id: "16max", label: "iPhone 16 Pro Max · 440×956", w: 440, h: 956 },
    { id: "pixel", label: "Pixel 8 · 412×915", w: 412, h: 915 },
    { id: "galaxy", label: "Galaxy S24 · 360×780", w: 360, h: 780 },
  ];
  let phoneId = "14";
  let phone;
  const phones = select({ label: "Phone size", hidden: true, value: phoneId, options: PHONES, onChange: (id) => { phoneId = id; fitPhone(); } });
  phones.classList.add("st-phone");
  phones.hidden = true;
  const fitPhone = () => {
    const on = phone.getAttribute("aria-pressed") === "true";
    const spec = PHONES.find((item) => item.id === phoneId) ?? PHONES[0];
    seen.toggleAttribute("data-phone", on);
    phones.hidden = !on;
    if (!on) {
      seen.style.removeProperty("--st-phone-w");
      seen.style.removeProperty("--st-phone-h");
      seen.style.removeProperty("--st-phone-scale");
      return;
    }
    seen.style.setProperty("--st-phone-w", String(spec.w));
    seen.style.setProperty("--st-phone-h", String(spec.h));
    const box = seen.getBoundingClientRect();
    const count = seen.hasAttribute("data-split") ? 2 : 1;
    const gap = count > 1 ? 24 : 0;
    const scale = Math.min(1, Math.max(160, box.width - 40 - gap) / count / (spec.w + 28), Math.max(200, box.height - 28) / (spec.h + 48));
    seen.style.setProperty("--st-phone-scale", String(Math.max(0.28, scale)));
  };
  phone = press("Phone", "phone", () => fitPhone());
  const phoneWatch = new ResizeObserver(() => { if (seen.hasAttribute("data-phone")) fitPhone(); });
  phoneWatch.observe(seen);
  const finder = press("Find", "pick", (on) => find(on));
  function find(on) { finding = on; finder.setAttribute("aria-pressed", String(on)); for (const one of frames) if (one.ready) send(one.frame.contentWindow, "find", { on }); if (on) toast("Point at a part of the preview and click it. Its tokens open on the left."); }
  const schemes = segmented({ label: "Theme to edit", hidden: true, value: scheme, options: [{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }], onChange: (value) => { scheme = value; paintAll(); if (tab !== "check") open(tab); else panels.refresh(); } });
  const scenes = select({ label: "Scene", hidden: true, value: scene, options: sceneList, onChange: (value) => { scene = value; for (const one of frames) if (one.ready) send(one.frame.contentWindow, "scene", { scene }); } });
  const exporter = createExport(store);
  const use = h("button", { type: "button", class: "dk-btn", "data-primary": true });
  const showUse = () => { use.textContent = used ? "Stop using it on components" : "Use on components"; };
  use.addEventListener("click", () => { used = !used; wear(used ? store.state : DEFAULTS); showUse(); toast(used ? "Components on these pages now wear this theme, in every open tab." : "Components are back to the default theme."); });
  showUse();

  const status = h("p", { class: "st-status", role: "status" });
  const showStatus = () => {
    const { repairs, failing } = derived;
    const changes = countChanges(derived.built) + (plugin?.changes?.(derived.state, derived.built) ?? 0);
    const first = repairs[0];
    status.replaceChildren(changes ? `${changes} ${changes === 1 ? "value differs" : "values differ"} from the default. ` : "This is the default theme. ", ...(first ? [`${repairs.length} repaired: ${first.token.replace(/^--\w+-/, "")} in ${first.scheme}, ${first.from} to ${first.to}`, repairs.length > 1 ? ` and ${repairs.length - 1} more. ` : ". ", h("button", { type: "button", class: "st-link", onclick: () => { open("check"); } }, "See the check")] : changes && !failing ? ["Nothing had to be repaired."] : []), ...(failing ? [` The main colour is kept as you gave it, so ${failing} ${failing === 1 ? "pair fails" : "pairs fail"} the check.`] : []));
  };

  const onChange = (state, source) => {
    derived = derive(state);
    undo.disabled = !store.canUndo;
    redo.disabled = !store.canRedo;
    paintAll();
    showStatus();
    if (used) wear(state);
    if (source === "control") panels.refresh();
    else open(tab);
  };
  store.listen(onChange);
  undo.disabled = true;
  redo.disabled = true;
  showStatus();

  const keys = (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.target.closest?.("input[type='text'], textarea")) return;
    event.preventDefault();
    if (event.shiftKey) store.redo();
    else store.undo();
  };
  document.addEventListener("keydown", keys);
  const title = h("h1", { class: "st-title", tabindex: "-1" }, "Theme studio");
  const node = h("div", { class: "st" }, probe,
    h("div", { class: "st-bar" }, h("div", { class: "st-line" }, title, undo, redo, chance, lock("colour", "Colour"), lock("type", "Type"), lock("shape", "Shape"), reset), h("div", { class: "st-line" }, use, h("button", { type: "button", class: "dk-btn", onclick: () => exporter.open() }, "Export"), h("button", { type: "button", class: "dk-btn", onclick: () => exporter.open("import") }, "Import"))),
    h("div", { class: "st-side" }, nav, body),
    h("div", { class: "st-view" }, h("div", { class: "st-view__bar" }, scenes, schemes, splitter, phone, phones, finder, compare), seen, status),
    exporter.dialog);
  requestAnimationFrame(() => open(tab));
  return {
    node, app: true, title: "Theme studio", heading: title, side: false, outline: [],
    route(target) { const next = target.code ? decode(target.code) : null; if (next) store.set(next, "", "replace"); },
    destroy() {
      phoneWatch.disconnect();
      document.removeEventListener("keydown", keys);
      for (const stop of off) stop();
      cancelAnimationFrame(frame);
    },
  };
}
