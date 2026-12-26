import { h, withDefaults, assignOptions } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const nodes = (value) => (value == null || value === false ? [] : (Array.isArray(value) ? value : [value]).filter((v) => v != null && v !== false)
  .map((v) => (v instanceof Node ? v : document.createTextNode(String(v)))));

/**
 * The top of a page or of a section inside one: optional breadcrumbs above, the title (h1 for `size: "page"`, h2 for "section";
 * `level` overrides), an optional description, actions at the end of the title row and optional tabs underneath. Slots take nodes you
 * build (Breadcrumbs, Button, Tabs); the header only lays them out. Actions wrap under the title on narrow containers.
 * @param {{ title: string|Node, description?: string|Node, breadcrumbs?: Node, actions?: Node|Node[], tabs?: Node, meta?: Node|Node[],
 *   size?: "page"|"section", level?: 1|2|3|4|5|6, className?: string }} options `meta`: small items beside the title (a Badge, a date).
 */
export function PageHeader(options) {
  const props = withDefaults({ size: "page" }, options);
  warnUnless(props.title != null, "PageHeader needs a `title`");
  const disposer = new Disposer();
  const root = h("header", { class: ["vui-page-header", props.className].filter(Boolean).join(" ") });
  function render() {
    root.dataset.size = props.size;
    const level = props.level ?? (props.size === "section" ? 2 : 1);
    const heading = h(`h${level}`, { class: "vui-page-header__title" }, ...nodes(props.title));
    const meta = nodes(props.meta);
    const actions = nodes(props.actions);
    const main = h("div", { class: "vui-page-header__main" },
      h("div", { class: "vui-page-header__heading" }, heading, meta.length ? h("div", { class: "vui-page-header__meta" }, ...meta) : null),
      props.description != null ? h("p", { class: "vui-page-header__description" }, ...nodes(props.description)) : null);
    root.replaceChildren(...[
      props.breadcrumbs ? h("div", { class: "vui-page-header__breadcrumbs" }, props.breadcrumbs) : null,
      h("div", { class: "vui-page-header__row" }, main, actions.length ? h("div", { class: "vui-page-header__actions" }, ...actions) : null),
      props.tabs ? h("div", { class: "vui-page-header__tabs" }, props.tabs) : null,
    ].filter(Boolean));
  }
  render();
  return defineComponent(root, "page-header", disposer, {
    /** Change any option; slots you pass again replace the old ones. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}
