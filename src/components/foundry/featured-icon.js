import { h, withDefaults, assignOptions } from "../../core/element.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const SIZES = { sm: 16, md: 20, lg: 24, xl: 28 };

/**
 * An AppIcon in a tinted, rounded square: the mark beside a section title, an empty state or a settings row. Decorative by default
 * (aria-hidden); pass `label` when the icon carries meaning on its own, and it becomes role="img" with that name.
 * Tones use the theme's semantic colours (subtle fill, full-strength glyph).
 * @param {{ name: string, tone?: "neutral"|"primary"|"success"|"warning"|"danger"|"info", size?: "sm"|"md"|"lg"|"xl",
 *   variant?: "soft"|"outline", label?: string, className?: string }} options
 */
export function FeaturedIcon(options) {
  const props = withDefaults({ tone: "neutral", size: "md", variant: "soft" }, options);
  const disposer = new Disposer();
  const root = h("span", { class: ["vui-featured-icon", props.className].filter(Boolean).join(" ") });
  function render() {
    root.dataset.tone = props.tone;
    root.dataset.size = props.size;
    root.dataset.variant = props.variant;
    if (props.label) { root.setAttribute("role", "img"); root.setAttribute("aria-label", props.label); root.removeAttribute("aria-hidden"); }
    else { root.removeAttribute("role"); root.removeAttribute("aria-label"); root.setAttribute("aria-hidden", "true"); }
    root.replaceChildren(AppIcon({ name: props.name, size: SIZES[props.size] ?? SIZES.md }));
  }
  render();
  return defineComponent(root, "featured-icon", disposer, {
    /** Change name, tone, size, variant or label. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}
