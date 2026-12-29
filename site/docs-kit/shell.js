import "./icon.js";
import { calm, h, icon, isMac } from "./dom.js";
import { createIndex, createPalette } from "./search.js";
import { onTheme, setScheme, theme } from "./theme.js";

const SCHEMES = [["light", "sun", "Light"], ["dark", "moon", "Dark"], ["system", "screen", "Same as the system"]];

function schemeSwitch() {
  const buttons = SCHEMES.map(([id, glyph, label]) => h("button", { type: "button", role: "radio", class: "dk-btn", "data-quiet": true, "data-icon": true, "data-choice": id, "aria-label": label, title: label }, icon(glyph)));
  const root = h("div", { class: "dk-scheme", role: "radiogroup", "aria-label": "Colour scheme" }, buttons);
  const mark = () => {
    for (const button of buttons) {
      const on = button.dataset.choice === theme.choice;
      button.setAttribute("aria-checked", String(on));
      button.tabIndex = on ? 0 : -1;
    }
  };
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) { setScheme(button.dataset.choice); mark(); }
  });
  root.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length];
    next.focus();
    next.click();
  });
  mark();
  return { root, stop: onTheme(mark) };
}

export function createShell(config) {
  const off = new AbortController();
  const { signal } = off;
  const stops = [];
  const base = config.nav.find((item) => item.id === "items") ?? config.nav[0];
  const index = createIndex(config.search);
  const palette = createPalette({ index, suggested: config.suggested ?? config.search.slice(0, 8), preview: config.preview, noun: config.noun ?? "page" });

  const glide = h("span", { class: "dk-glide", "aria-hidden": "true" });
  const links = config.nav.map((item) => h("a", { class: "dk-link", href: item.href, "data-id": item.id }, item.label));
  const nav = h("nav", { class: "dk-nav", "aria-label": "Site" });
  let panel = null;
  let opener = null;
  if (config.menu?.length) {
    opener = h("button", { type: "button", class: "dk-link", "aria-expanded": "false", "aria-controls": "dk-groups", "aria-label": `${base.label} by group` }, icon("chevron"));
    opener.style.setProperty("padding-inline", "0 0.75rem");
    links[config.nav.indexOf(base)].style.setProperty("padding-inline-end", "0.25rem");
    panel = h("div", { class: "dk-panel", id: "dk-groups", hidden: true }, h("ul", {}, config.menu.map((item) => h("li", {}, h("a", { href: item.href }, item.label, h("span", {}, item.count))))));
  }
  nav.append(...links.flatMap((link, i) => (config.nav[i] === base && opener ? [link, opener] : [link])), glide, ...(panel ? [panel] : []));

  const toggle = (open) => {
    if (!panel) return;
    panel.hidden = !open;
    opener.setAttribute("aria-expanded", String(open));
  };
  opener?.addEventListener("click", () => toggle(panel.hidden));
  panel?.addEventListener("click", (event) => { if (event.target.closest("a")) toggle(false); });
  nav.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel && !panel.hidden) { toggle(false); opener.focus(); }
    if (event.key === "ArrowDown" && document.activeElement === opener) { event.preventDefault(); toggle(true); panel.querySelector("a").focus(); }
  });
  nav.addEventListener("focusout", (event) => { if (event.relatedTarget && !nav.contains(event.relatedTarget)) toggle(false); });
  document.addEventListener("pointerdown", (event) => { if (!nav.contains(event.target)) toggle(false); }, { signal });

  let glideRun = null;
  const place = (link) => {
    if (!link || !link.offsetWidth) { glide.style.opacity = "0"; return; }
    const inset = 12;
    const x = link.offsetLeft + inset;
    const scale = Math.max(1, link.offsetWidth - inset - (link.style.paddingInlineEnd ? 4 : inset));
    const next = `translateX(${x}px) scaleX(${scale})`;
    glide.style.opacity = "1";
    const from = getComputedStyle(glide).transform;
    glideRun?.cancel();
    glideRun = null;
    if (calm()) { glide.style.transform = next; return; }
    glide.style.transform = next;
    glideRun = glide.animate([{ transform: from && from !== "none" ? from : "translateX(0px) scaleX(1)" }, { transform: next }], { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" });
    glideRun.addEventListener("finish", () => { glideRun = null; });
  };
  const current = () => links.find((link) => link.hasAttribute("aria-current"));
  nav.addEventListener("pointerover", (event) => { const link = event.target.closest("a.dk-link"); if (link) place(link); });
  nav.addEventListener("pointerleave", () => place(current()));

  const scheme = schemeSwitch();
  const second = schemeSwitch();
  stops.push(scheme.stop, second.stop, onTheme(() => requestAnimationFrame(() => place(current()))));
  const search = h("button", { type: "button", class: "dk-btn dk-search", "aria-keyshortcuts": isMac() ? "Meta+K" : "Control+K", onclick: () => palette.open() }, icon("search"), h("span", {}, "Search"), h("kbd", { "aria-hidden": "true" }, isMac() ? "⌘K" : "Ctrl K"));
  let lens = null;
  let loading = null;
  const xrays = [];
  const setXray = async (on) => {
    if (on && !lens) {
      loading ??= import("./lens.js").then(({ createLens }) => createLens({ onClose: () => markXray(false) }));
      lens = await loading;
    }
    if (on) lens.start();
    else lens?.stop();
    markXray(on);
  };
  const markXray = (on) => { for (const button of xrays) button.setAttribute("aria-pressed", String(on)); };
  const flipXray = () => setXray(xrays[0].getAttribute("aria-pressed") !== "true");
  const xray = (wide) => {
    const button = h("button", { type: "button", class: "dk-btn", "data-quiet": true, "data-icon": !wide, "aria-pressed": "false", "aria-keyshortcuts": "X", "aria-label": wide ? null : "X-ray: show the tokens behind this page", title: wide ? null : "X-ray (X)", onclick: () => { openDrawer(false); flipXray(); } }, icon("xray"), wide ? "X-ray" : null);
    xrays.push(button);
    return button;
  };
  const sibling = () => h("a", { class: "dk-btn dk-wide", "data-quiet": true, href: config.sibling.href }, config.sibling.label);
  const source = () => h("a", { class: "dk-btn dk-wide", "data-quiet": true, href: config.repo, rel: "noreferrer" }, "GitHub");

  const menu = h("button", { type: "button", class: "dk-btn dk-menu", "data-quiet": true, "data-icon": true, "aria-expanded": "false", "aria-controls": "dk-side", "aria-label": "Menu" }, icon("menu"));
  const mark = config.mark ? h("img", { class: "dk-mark", src: config.mark, alt: "", width: 24, height: 24 }) : null;
  const bar = h("header", { class: "dk-bar" }, menu,
    h("a", { class: "dk-brand", href: config.home ?? "#/", "aria-label": `Vanilla ${config.product}, start page` }, mark, h("span", {}, "Vanilla ", h("b", {}, config.product))),
    h("a", { class: "dk-version", href: config.nav.find((item) => item.id === "changelog")?.href ?? config.repo, "aria-label": `Version ${config.version}, changelog` }, config.version), nav, h("span", { class: "dk-spacer" }),
    h("div", { class: "dk-tools" }, search, h("span", { class: "dk-wide dk-tools" }, xray(false), scheme.root), sibling(), source()));

  const filter = h("input", { type: "search", "aria-label": `Filter ${base.label.toLowerCase()}`, placeholder: "Filter", autocomplete: "off", spellcheck: "false" });
  const sideLinks = new Map();
  const groups = config.sidebar.map(({ group, items }) => {
    const list = h("ul", {}, items.map((item) => {
      const link = h("a", { href: item.href }, item.label);
      sideLinks.set(item.href, link);
      return h("li", {}, link);
    }));
    return h("details", { class: "dk-group" }, h("summary", {}, group, h("span", {}, items.length)), list);
  });
  const none = h("p", { class: "dk-side__none", hidden: true }, "Nothing matches.");
  const extra = h("div", { class: "dk-side__extra" }, config.nav.map((item) => h("a", { href: item.href, "data-id": item.id }, item.label)), h("a", { href: config.sibling.href }, config.sibling.label), h("a", { href: config.repo, rel: "noreferrer" }, "GitHub"), h("div", { class: "dk-tools" }, second.root, xray(true)));
  const side = h("nav", { class: "dk-side", id: "dk-side", "aria-label": "Documentation" }, extra, h("div", { class: "dk-field" }, icon("search"), filter), groups, none);
  let opened = [];
  filter.addEventListener("input", () => {
    const query = filter.value.trim().toLowerCase();
    if (query && !opened.length) opened = groups.map((group) => group.open);
    let left = 0;
    groups.forEach((group, i) => {
      let count = 0;
      for (const item of group.querySelectorAll("li")) {
        const hit = !query || item.textContent.toLowerCase().includes(query);
        item.hidden = !hit;
        if (hit) count += 1;
      }
      left += count;
      group.hidden = count === 0;
      group.open = query ? true : opened[i] ?? group.open;
    });
    if (!query) opened = [];
    none.hidden = left > 0;
  });

  const openDrawer = (open) => {
    side.toggleAttribute("data-open", open);
    menu.setAttribute("aria-expanded", String(open));
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (open) (side.querySelector("[aria-current]") ?? side.querySelector("a")).focus();
  };
  menu.addEventListener("click", () => openDrawer(!side.hasAttribute("data-open")));
  side.addEventListener("click", (event) => { if (event.target.closest("a")) openDrawer(false); });
  side.addEventListener("keydown", (event) => { if (event.key === "Escape" && side.hasAttribute("data-open")) { openDrawer(false); menu.focus(); } });
  document.addEventListener("pointerdown", (event) => { if (side.hasAttribute("data-open") && !side.contains(event.target) && !menu.contains(event.target)) openDrawer(false); }, { signal });

  const content = h("div", { class: "dk-content" });
  const rail = h("aside", { class: "dk-rail", "aria-label": "On this page" });
  const main = h("main", { class: "dk-main", id: "main", tabindex: "-1" }, content, rail);
  const body = h("div", { class: "dk-body" }, side, main);
  const foot = h("footer", { class: "dk-foot" }, config.footer.map((group) => h("div", {}, h("h2", {}, group.title), h("ul", {}, group.links.map((link) => h("li", {}, h("a", { href: link.href }, link.label)))))));
  const skip = h("a", { class: "dk-skip", href: "#main", onclick: (event) => { event.preventDefault(); main.focus(); } }, "Skip to content");
  const mounted = [skip, bar, body, foot, palette.dialog];
  (config.root ?? document.body).prepend(...mounted);

  const typing = (target) => target.closest?.("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='spinbutton']");
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); palette.open(); return; }
    if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || document.querySelector("dialog[open]")) return;
    if (event.key === "/") { event.preventDefault(); palette.open(); }
    if (event.key.toLowerCase() === "x" && !event.repeat) { event.preventDefault(); flipXray(); }
  }, { signal });
  addEventListener("resize", () => place(current()), { signal });
  document.fonts?.ready.then(() => place(current()));

  let spy = null;
  function setOutline(items) {
    spy?.();
    spy = null;
    body.toggleAttribute("data-rail", items.length > 1);
    if (items.length < 2) { rail.replaceChildren(); return; }
    const marker = h("span", { class: "dk-rail__mark", "aria-hidden": "true" });
    const anchors = items.map((item) => h("a", { href: item.href ?? `#${item.id}` }, item.text));
    rail.replaceChildren(h("p", {}, "On this page"), h("ul", {}, marker, anchors.map((anchor) => h("li", {}, anchor))));
    let now = -1;
    const look = () => {
      const heads = items.map((item) => document.getElementById(item.id));
      let at = 0;
      heads.forEach((head, i) => { if (head && head.getBoundingClientRect().top < innerHeight * 0.3) at = i; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) at = items.length - 1;
      if (at === now) return;
      now = at;
      anchors.forEach((anchor, i) => (i === at ? anchor.setAttribute("aria-current", "location") : anchor.removeAttribute("aria-current")));
      marker.style.transform = `translateY(${anchors[at].offsetTop}px)`;
    };
    let frame = 0;
    const onScroll = () => { frame ||= requestAnimationFrame(() => { frame = 0; look(); }); };
    addEventListener("scroll", onScroll, { passive: true });
    spy = () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
    look();
  }

  function setCurrent(href, id) {
    const section = id ?? config.nav.find((item) => item.href === href)?.id;
    for (const link of [...links, ...extra.querySelectorAll("a[data-id]")]) {
      if (link.dataset.id === section) link.setAttribute("aria-current", link.getAttribute("href") === href ? "page" : "true");
      else link.removeAttribute("aria-current");
    }
    for (const [target, link] of sideLinks) {
      if (target === href) {
        link.setAttribute("aria-current", "page");
        link.closest("details").open = true;
        const box = link.getBoundingClientRect();
        const frame = side.getBoundingClientRect();
        if (box.top < frame.top + 40 || box.bottom > frame.bottom - 40) side.scrollTop += box.top - frame.top - frame.height / 3;
      } else link.removeAttribute("aria-current");
    }
    place(current());
  }

  return {
    main: content,
    rail,
    setCurrent,
    setOutline,
    setLayout({ side: on }) { body.toggleAttribute("data-side", on); },
    setFooter(on) { foot.hidden = !on; },
    linkFor: (href) => sideLinks.get(href) ?? null,
    search: (query) => palette.open(query),
    near: index.near,
    destroy() {
      off.abort();
      spy?.();
      lens?.stop();
      for (const stop of stops) stop();
      for (const el of mounted) el.remove();
    },
  };
}
