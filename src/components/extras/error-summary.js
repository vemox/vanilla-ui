import { h, uid } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Summary of form errors with links to the fields. Call `show(invalid)` with the list `validateForm` returns.
 * It takes focus so keyboard and screen-reader users hear what went wrong.
 * @param {{ title?: string, headingLevel?: number }} [options]
 */
export function ErrorSummary({ title = msg("Please fix these problems"), headingLevel = 2 } = {}) {
  const disposer = new Disposer();
  const headingId = uid("errors");
  const list = h("ul", { class: "vui-errorsummary__list" });
  const root = h("div", { class: "vui-errorsummary", tabindex: "-1", role: "group", "aria-labelledby": headingId, hidden: true },
    h(`h${headingLevel}`, { id: headingId, class: "vui-errorsummary__title" }, title), list);
  let fields = [];
  listen(disposer, list, "click", (event) => {
    const button = event.target.closest("[data-index]");
    if (!button) return;
    const field = fields[Number(button.dataset.index)];
    field?.focus?.();
  });
  const clear = () => { fields = []; list.replaceChildren(); root.hidden = true; };
  return defineComponent(root, "error-summary", disposer, {
    show(invalid = []) {
      if (!invalid.length) return clear();
      fields = [...invalid];
      list.replaceChildren(...fields.map((field, i) => {
        const name = field.querySelector("legend, label")?.textContent?.replace(/\*$/, "").trim() || field.control?.getAttribute("aria-label") || msg("Field");
        const message = field.querySelector("[aria-live]")?.textContent || msg("Invalid value.");
        return h("li", {}, h("button", { type: "button", class: "vui-textbutton", "data-index": String(i) }, `${name}: ${message}`));
      }));
      root.hidden = false;
      root.focus();
    },
    clear,
  });
}
