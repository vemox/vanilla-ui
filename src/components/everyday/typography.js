import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { safeImageSrc, safeUrl } from "../editor/url.js";
import { nodes } from "./shared.js";

const SIZES = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"];

/**
 * Text that only assistive technology reads: an icon button's extra context, a table's caption, a status word. With `focusable`, it
 * becomes visible while it holds focus (for a link or button that sighted keyboard users must see when they reach it).
 * @param {{ children?: any, focusable?: boolean, as?: "span"|"div"|"p", className?: string }} [options]
 */
export function VisuallyHidden(options = {}) {
  const props = withDefaults({ as: "span" }, options);
  const root = h(props.as, { class: ["vui-vh", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.focusable = String(Boolean(props.focusable));
    root.replaceChildren(...nodes(props.children));
  };
  render();
  return defineComponent(root, "visually-hidden", new Disposer(), {
    /** Change the text or `focusable`. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}

/**
 * A heading with the kit's type scale. `level` (1-6) decides the element and the document outline and is fixed once created; `size`
 * decides only how big it looks, so a section can keep h2 in the outline and still read small. `eyebrow` adds a short line above, inside
 * the heading's group, that is not part of the heading's name.
 * @param {{ level?: 1|2|3|4|5|6, size?: "xs"|"sm"|"md"|"lg"|"xl"|"2xl"|"3xl", children?: any, eyebrow?: string, align?: "start"|"center"|"end",
 *   balance?: boolean, id?: string, className?: string }} [options]
 */
export function Heading(options = {}) {
  const props = withDefaults({ level: 2, balance: true }, options);
  const level = Math.min(6, Math.max(1, Math.round(Number(props.level) || 2)));
  const root = h(`h${level}`, { id: props.id, class: ["vui-heading", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.size = SIZES.includes(props.size) ? props.size : ["2xl", "xl", "lg", "md", "sm", "xs"][level - 1];
    root.dataset.align = props.align ?? "start";
    root.dataset.balance = String(props.balance !== false);
    const eyebrow = props.eyebrow ? h("span", { class: "vui-heading__eyebrow", "aria-hidden": "true" }, props.eyebrow) : null;
    root.replaceChildren(...(eyebrow ? [eyebrow] : []), ...nodes(props.children));
    if (props.eyebrow) root.setAttribute("aria-label", root.textContent.slice(props.eyebrow.length).trim());
    else root.removeAttribute("aria-label");
  };
  render();
  return defineComponent(root, "heading", new Disposer(), {
    level,
    /** Change text, size, eyebrow or alignment. The level stays: it is part of the page outline. */
    update(patch) {
      warnUnless(patch.level === undefined || Number(patch.level) === level, "Heading level is fixed once created; create a new Heading for another level");
      Object.assign(props, patch, { level });
      render();
    },
  });
}

/**
 * Body text with the kit's sizes and tones. `lines` clamps to that many lines (the full text stays in the DOM and is read whole).
 * Tones never carry meaning alone: say "Overdue", don't only colour it.
 * @param {{ children?: any, as?: "p"|"span"|"div"|"small"|"strong"|"em", size?: "xs"|"sm"|"md"|"lg", tone?: "default"|"muted"|"primary"|"success"|"warning"|"danger",
 *   weight?: "regular"|"medium"|"semibold", lines?: number, mono?: boolean, align?: "start"|"center"|"end", className?: string }} [options]
 */
export function Text(options = {}) {
  const props = withDefaults({ as: "p" }, options);
  const root = h(props.as, { class: ["vui-text", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.size = props.size ?? "md";
    root.dataset.tone = props.tone ?? "default";
    root.dataset.weight = props.weight ?? "regular";
    root.dataset.align = props.align ?? "start";
    root.dataset.mono = String(Boolean(props.mono));
    if (props.lines > 0) { root.dataset.clamp = ""; root.style.setProperty("--vui-clamp-lines", String(Math.round(props.lines))); } else { delete root.dataset.clamp; root.style.removeProperty("--vui-clamp-lines"); }
    root.replaceChildren(...nodes(props.children));
  };
  render();
  return defineComponent(root, "text", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * A text link. Only http(s), mailto and relative addresses are linked; anything else (javascript:, data:) renders as plain text with a
 * console warning. `external` opens a new tab with rel="noopener noreferrer" and says so to screen readers; `current` marks the link of
 * the page being shown (aria-current="page").
 * @param {{ href: string, children?: any, external?: boolean, current?: boolean, tone?: "default"|"muted"|"inherit", underline?: "always"|"hover",
 *   download?: string|boolean, onClick?: (event: MouseEvent) => void, className?: string }} options
 */
export function Link(options) {
  const props = withDefaults({ underline: "always" }, options);
  const disposer = new Disposer();
  const root = h("a", { class: ["vui-link", props.className].filter(Boolean).join(" ") });
  listen(disposer, root, "click", (event) => props.onClick?.(event));
  const render = () => {
    const href = safeUrl(props.href);
    warnUnless(href || props.href == null, `Link: "${String(props.href).slice(0, 40)}" is not a safe address, so it is not linked`);
    if (href) root.setAttribute("href", href); else root.removeAttribute("href");
    root.dataset.tone = props.tone ?? "default";
    root.dataset.underline = props.underline;
    if (props.current) root.setAttribute("aria-current", "page"); else root.removeAttribute("aria-current");
    if (props.download) root.setAttribute("download", props.download === true ? "" : String(props.download)); else root.removeAttribute("download");
    const external = Boolean(props.external && href);
    if (external) { root.target = "_blank"; root.rel = "noopener noreferrer"; } else { root.removeAttribute("target"); root.removeAttribute("rel"); }
    root.replaceChildren(...nodes(props.children ?? props.href),
      ...(external ? [AppIcon({ name: "external-link", size: 14, className: "vui-link__icon" }), h("span", { class: "ui:sr-only" }, ` (${msg("opens in a new tab")})`)] : []));
  };
  render();
  return defineComponent(root, "link", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * A quotation with its attribution. The quote is a `<blockquote>` (its `cite` attribute only when `href` is a safe address); the person
 * and the source go in a `<figcaption>` so they are read with it, not inside the quote.
 * @param {{ children: any, author?: string, source?: string, href?: string, size?: "md"|"lg", className?: string }} options
 */
export function Blockquote(options) {
  const props = withDefaults({ size: "md" }, options);
  const root = h("figure", { class: ["vui-quote", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.size = props.size;
    const href = safeUrl(props.href);
    const quote = h("blockquote", { class: "vui-quote__text", cite: href ?? undefined }, ...nodes(props.children));
    const source = props.source ? (href ? h("cite", {}, h("a", { href, class: "vui-link" }, props.source)) : h("cite", {}, props.source)) : null;
    const caption = props.author || source ? h("figcaption", { class: "vui-quote__by" }, ...[props.author ? h("span", { class: "vui-quote__author" }, props.author) : null,
      props.author && source ? h("span", { "aria-hidden": "true" }, ", ") : null, source].filter(Boolean)) : null;
    root.replaceChildren(quote, ...(caption ? [caption] : []));
  };
  render();
  return defineComponent(root, "blockquote", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * An image (or any node) with a caption. `alt` is required for an image that carries meaning; pass `alt: ""` for a decorative one.
 * Unsafe sources (javascript:, SVG data) are not loaded. Width and height reserve the space so the page does not jump.
 * @param {{ src?: string, alt?: string, caption?: any, children?: Node, width?: number, height?: number, ratio?: string, fit?: "cover"|"contain",
 *   loading?: "lazy"|"eager", className?: string }} options
 */
export function Figure(options = {}) {
  const props = withDefaults({ loading: "lazy", fit: "cover" }, options);
  const disposer = new Disposer();
  const root = h("figure", { class: ["vui-figure", props.className].filter(Boolean).join(" ") });
  const render = () => {
    warnUnless(props.children || typeof props.alt === "string", "Figure: pass `alt` (\"\" for a decorative picture)");
    let media = props.children ?? null;
    if (!media) {
      const src = safeImageSrc(props.src);
      media = src ? h("img", { class: "vui-figure__img", src, alt: props.alt ?? "", width: props.width, height: props.height, loading: props.loading, decoding: "async" })
        : h("div", { class: "vui-figure__missing", role: "img", "aria-label": props.alt || msg("Picture not available") });
    }
    root.style.setProperty("--vui-figure-ratio", props.ratio ?? "auto");
    root.dataset.fit = props.fit;
    const caption = props.caption != null ? h("figcaption", { class: "vui-figure__caption" }, ...nodes(props.caption)) : null;
    root.replaceChildren(h("div", { class: "vui-figure__media" }, media), ...(caption ? [caption] : []));
  };
  render();
  return defineComponent(root, "figure", disposer, { update(patch) { assignOptions(props, patch); render(); } });
}

/**
 * Text cut to `lines` lines with an ellipsis. A "Show more" button appears only when the text really overflows (measured, and again
 * when the width changes) and expands it in place; "Show less" folds it again and keeps focus on the button. Without `expandable` the
 * full text is still in the DOM, so screen readers read it all, and it is the element's title.
 * @param {{ text?: string, children?: any, lines?: number, expandable?: boolean, moreLabel?: string, lessLabel?: string, onToggle?: (open: boolean) => void,
 *   className?: string }} [options]
 */
export function Truncate(options = {}) {
  const props = withDefaults({ lines: 1, expandable: true }, options);
  const disposer = new Disposer();
  const id = uid("truncate");
  const body = h("span", { id, class: "vui-truncate__text" });
  const toggle = h("button", { type: "button", class: "vui-truncate__toggle", "aria-controls": id, "aria-expanded": "false", hidden: true });
  const root = h("div", { class: ["vui-truncate", props.className].filter(Boolean).join(" ") }, body, toggle);
  let open = false;
  const measure = () => {
    if (open) return;
    const over = body.scrollHeight - body.clientHeight > 1 || body.scrollWidth - body.clientWidth > 1;
    toggle.hidden = !(props.expandable && over);
    if (!props.expandable && over) root.title = body.textContent; else root.removeAttribute("title");
  };
  const paint = () => {
    root.dataset.open = String(open);
    root.style.setProperty("--vui-truncate-lines", String(Math.max(1, Math.round(props.lines))));
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? (props.lessLabel ?? msg("Show less")) : (props.moreLabel ?? msg("Show more"));
  };
  const render = () => { body.replaceChildren(...nodes(props.children ?? props.text)); paint(); requestAnimationFrame(measure); };
  listen(disposer, toggle, "click", () => { open = !open; paint(); if (!open) measure(); props.onToggle?.(open); });
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    disposer.add(() => ro.disconnect());
  }
  render();
  return defineComponent(root, "truncate", disposer, {
    /** Re-measures after the change. */
    update(patch) { assignOptions(props, patch); render(); },
    isOpen: () => open,
    setOpen(next) { open = Boolean(next); paint(); measure(); },
    /** Measure again (after fonts load, or when the container changed without resizing the component). */
    measure,
  });
}

/**
 * Highlighted text: a `<mark>`, so the highlight is in the document, not only in the colour. `label` adds words read before the
 * marked text by screen readers that do not announce marks ("Match:", "Changed:").
 * @param {{ children: any, tone?: "accent"|"success"|"warning"|"danger", label?: string, className?: string }} options
 */
export function Mark(options) {
  const props = withDefaults({ tone: "accent" }, options);
  const root = h("mark", { class: ["vui-mark", props.className].filter(Boolean).join(" ") });
  const render = () => {
    root.dataset.tone = props.tone;
    root.replaceChildren(...(props.label ? [h("span", { class: "ui:sr-only" }, `${props.label} `)] : []), ...nodes(props.children));
  };
  render();
  return defineComponent(root, "mark", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}
