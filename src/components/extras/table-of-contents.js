import { h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * "On this page" links built from the headings inside `target`; the section being read is marked.
 * Links scroll and focus the heading without changing the URL hash, so it is safe with hash routing.
 * @param {{ target: HTMLElement, levels?: string, label?: string }} options `levels` is a selector such as "h2, h3"
 */
export function TableOfContents({ target, levels = "h2, h3", label = msg("On this page") } = {}) {
  assertProp(target instanceof Element, "TableOfContents needs a `target` element");
  const disposer = new Disposer();
  const list = h("ul", { class: "vui-toc__list" });
  const root = h("nav", { class: "vui-toc", "aria-label": label }, list);
  let headings = [];
  let observer = null;
  const visible = new Set();
  const mark = (heading) => {
    for (const a of list.querySelectorAll("a")) {
      if (a.hash === `#${heading?.id}`) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  };
  function refresh() {
    observer?.disconnect();
    visible.clear();
    headings = [...target.querySelectorAll(levels)];
    for (const heading of headings) heading.id ||= uid("section");
    // indent by depth below the highest level present, so a list that starts at h3 is not pushed in
    const top = Math.min(...headings.map((heading) => Number(heading.tagName.slice(1))));
    list.replaceChildren(...headings.map((heading) => {
      const level = Number(heading.tagName.slice(1));
      const item = h("li", { "data-level": String(level) }, h("a", { href: `#${heading.id}` }, heading.textContent));
      item.style.setProperty("--vui-toc-depth", String(level - top));
      return item;
    }));
    mark(headings[0]);
    if (typeof IntersectionObserver !== "function") return;
    observer = new IntersectionObserver((records) => {
      for (const r of records) if (r.isIntersecting) visible.add(r.target); else visible.delete(r.target);
      const first = headings.find((heading) => visible.has(heading));
      if (first) mark(first);
    }, { rootMargin: "0px 0px -60% 0px" });
    headings.forEach((heading) => observer.observe(heading));
  }
  listen(disposer, list, "click", (event) => {
    const a = event.target.closest("a");
    if (!a) return;
    event.preventDefault();
    const heading = headings.find((x) => `#${x.id}` === a.hash);
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({ block: "start" });
    mark(heading);
  });
  disposer.add(() => observer?.disconnect());
  refresh();
  return defineComponent(root, "table-of-contents", disposer, { refresh });
}
