import { h, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { safeUrl } from "../editor/url.js";

const asNode = (value) => (value == null || value === false ? null : value instanceof Node ? value : document.createTextNode(String(value)));

/**
 * One row of a list: optional media (an Avatar, a FeaturedIcon, an image), an overline, a title, a description and a trailing node
 * (a Badge, a time, a button). With `href` the row is a link, with `onClick` a button, else a plain row. It sets no tabindex of its own
 * beyond that: a list that moves focus between rows (roving tabindex) owns that, and can pass `tabIndex`.
 * A trailing button stays a separate target: put interactive trailing content only on plain rows, never inside a link or button row.
 * @param {{ title: string|Node, description?: string|Node, overline?: string, media?: Node, trailing?: string|Node, href?: string, target?: string,
 *   onClick?: (event: MouseEvent) => void, selected?: boolean, disabled?: boolean, size?: "sm"|"md", tabIndex?: number, className?: string }} options
 *   `href` must be http(s), mailto or relative; anything else renders a plain row.
 */
export function Item(options) {
  const props = withDefaults({ size: "md" }, options);
  warnUnless(props.title != null, "Item needs a `title`");
  const disposer = new Disposer();
  const href = props.href ? safeUrl(props.href) : null;
  const tag = href ? "a" : props.onClick ? "button" : "div";
  const root = h(tag, { class: ["vui-item", props.className].filter(Boolean).join(" ") });
  if (href) { root.setAttribute("href", href); if (props.target) { root.setAttribute("target", props.target); root.setAttribute("rel", "noopener noreferrer"); } }
  if (tag === "button") root.setAttribute("type", "button");
  const media = h("span", { class: "vui-item__media" });
  const body = h("span", { class: "vui-item__body" });
  const trailing = h("span", { class: "vui-item__trailing" });
  function render() {
    root.dataset.size = props.size;
    root.dataset.selected = String(Boolean(props.selected));
    if (props.selected) root.setAttribute(tag === "a" ? "aria-current" : "aria-pressed", tag === "a" ? "page" : "true");
    else root.removeAttribute(tag === "a" ? "aria-current" : "aria-pressed");
    if (tag === "div") root.removeAttribute("aria-pressed");
    if (tag === "button") root.toggleAttribute("disabled", Boolean(props.disabled));
    else if (props.disabled) root.setAttribute("aria-disabled", "true"); else root.removeAttribute("aria-disabled");
    if (typeof props.tabIndex === "number") root.tabIndex = props.tabIndex;
    media.replaceChildren(...[asNode(props.media)].filter(Boolean));
    body.replaceChildren(...[
      props.overline ? h("span", { class: "vui-item__overline" }, props.overline) : null,
      h("span", { class: "vui-item__title" }, asNode(props.title)),
      props.description != null ? h("span", { class: "vui-item__description" }, asNode(props.description)) : null,
    ].filter(Boolean));
    trailing.replaceChildren(...[asNode(props.trailing)].filter(Boolean));
    root.replaceChildren(...[props.media ? media : null, body, props.trailing != null ? trailing : null].filter(Boolean));
  }
  render();
  if (props.onClick || href) {
    listen(disposer, root, "click", (event) => {
      if (props.disabled) { event.preventDefault(); return; }
      props.onClick?.(/** @type {MouseEvent} */ (event));
    });
  }
  return defineComponent(root, "item", disposer, {
    /** Change title, description, overline, media, trailing, selected, disabled, size or tabIndex (not href/onClick: they choose the element). */
    update(patch) { assignOptions(props, patch); render(); },
  });
}
