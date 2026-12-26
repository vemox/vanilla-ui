import { h, uid } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";

/**
 * One plan in a pricing table. `featured` gives it an animated gradient edge.
 * @param {{ name: string, price: string, period?: string, description?: string, features?: string[], action?: {label: string, onSelect?: () => void}, featured?: boolean, badge?: string, headingLevel?: number }} options
 */
export function PricingCard({ name, price, period, description, features = [], action, featured = false, badge, headingLevel = 3 } = {}) {
  features ??= [];
  assertProp(name && price, "PricingCard needs `name` and `price`");
  const disposer = new Disposer();
  const titleId = uid("plan");
  const button = action ? Button({ label: action.label, variant: featured ? "primary" : "outline", onClick: () => action.onSelect?.() }) : null;
  const root = h("article", { class: "vui-plan", "data-featured": String(featured), "aria-labelledby": titleId },
    h("div", { class: "vui-plan__header" }, h(`h${headingLevel}`, { id: titleId, class: "vui-plan__name" }, name), badge ? h("span", { class: "vui-plan__badge" }, badge) : null),
    h("p", { class: "vui-plan__price" }, h("span", { class: "vui-plan__amount" }, price), period ? h("span", { class: "vui-plan__period" }, ` ${period}`) : null),
    description ? h("p", { class: "vui-plan__desc" }, description) : null,
    h("ul", { class: "vui-plan__features" }, ...features.map((f) => h("li", {}, AppIcon({ name: "check" }), h("span", {}, f)))),
    button);
  disposer.add(() => button?.destroy());
  return defineComponent(root, "pricing-card", disposer, {});
}
