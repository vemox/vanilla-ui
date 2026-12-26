import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { cx, h, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { getPageItems } from "../data-display/data-table-model.js";

/**
 * Pagination (a <nav> of buttons). The slot count is constant for long ranges so the control never changes width while paging
 * (see getPageItems). The current page has aria-current="page"; Previous/Next are disabled at the ends. Focus stays on the logical
 * control when the list re-renders (clicking page 5 keeps focus on page 5's button).
 *
 * @param {Object} options
 * @param {number} options.pageCount @param {number} [options.page] controlled @param {number} [options.defaultPage=1] uncontrolled
 * @param {number} [options.siblings=1] pages shown each side of the current one @param {string} [options.label="Pagination"] @param {boolean} [options.disabled]
 * @param {(page: number, event: Event) => void} [options.onChange] @param {string} [options.className]
 * @returns <nav> with getValue(), setValue(page), setPageCount(n), update(patch), destroy()
 */
export function Pagination(options = {}) {
  const props = withDefaults({ siblings: 1, label: msg("Pagination"), pageCount: 1 }, options);
  const disposer = new Disposer();
  const state = createValueState({ value: props.page, defaultValue: props.defaultPage, fallback: 1 });
  const list = h("ul", { class: "vui-pagination__list" });
  const root = h("nav", { "aria-label": props.label, class: cx("vui-pagination", props.className) }, list);
  const total = () => Math.max(1, Math.trunc(props.pageCount) || 1);
  const current = () => Math.min(Math.max(1, Math.trunc(state.get()) || 1), total());

  function render() {
    const focusedKey = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const page = current();
    const button = (key, label, text, extra = {}) => {
      const el = h("button", { type: "button", "data-key": key, "aria-label": label, class: "vui-pagination__btn", ...extra }, text);
      el.disabled = Boolean(props.disabled || extra.disabled);
      return h("li", {}, el);
    };
    list.replaceChildren(
      button("prev", msg("Previous page"), AppIcon({ name: "chevron-left" }), { "data-page": String(page - 1), disabled: page <= 1 }),
      ...getPageItems(page, total(), props.siblings).map((item) => (item === "…"
        ? h("li", { "aria-hidden": "true", class: "vui-pagination__gap" }, "…") // same footprint as a button: the pager must not change width while paging
        : button(`page-${item}`, msg("Page {n}", { n: item }), String(item), { "data-page": String(item), ...(item === page ? { "aria-current": "page" } : {}) }))),
      button("next", msg("Next page"), AppIcon({ name: "chevron-right" }), { "data-page": String(page + 1), disabled: page >= total() }),
    );
    if (focusedKey) {
      const target = list.querySelector(`[data-key="${focusedKey}"]:not(:disabled)`) ?? list.querySelector("[aria-current=page]");
      target?.focus({ preventScroll: true });
    }
  }
  listen(disposer, list, "click", (event) => {
    const el = event.target.closest("button[data-page]");
    if (!el || el.disabled) return;
    const next = Number(el.dataset.page);
    if (next === current()) return;
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    render();
  });

  render();
  return defineComponent(root, "pagination", disposer, {
    getValue: current,
    /** Programmatic change; no callback. */
    setValue(page) {
      state.set(page);
      render();
    },
    setPageCount(count) {
      props.pageCount = count;
      render();
    },
    update(patch = {}) {
      const { page, ...rest } = patch;
      assignOptions(props, rest);
      if (page !== undefined) state.set(page);
      root.setAttribute("aria-label", props.label);
      render();
    },
  });
}
