import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { DropdownMenu } from "../overlays/menu.js";
import { Popover } from "../overlays/popover.js";
import { Switch } from "../selection/boolean-control.js";
import { NativeSelect } from "../selection/select.js";
import { nodes } from "./shared.js";

/* ------------------------------------------------------------------ InfiniteScroll */

/**
 * Loads more of any list or grid as its end scrolls into view (an IntersectionObserver on a sentinel after the content, inside `root`
 * when the list scrolls in its own box). `onLoadMore()` returns the new nodes (appended to the content) or `false` when there are no more.
 * The content is aria-busy while loading and a polite status says "Loading more…" and, at the end, "No more items". A "Load more"
 * button stays available after an error and where scrolling is not possible, so keyboard and switch users are never stuck.
 * @param {{ children?: any, onLoadMore: () => any, root?: HTMLElement, rootMargin?: string, endLabel?: string, loadMoreLabel?: string, label?: string,
 *   className?: string }} options
 */
export function InfiniteScroll(options) {
  const props = withDefaults({ rootMargin: "240px" }, options);
  const disposer = new Disposer();
  const content = h("div", { class: "vui-infinite__content" });
  const sentinel = h("div", { class: "vui-infinite__sentinel", "aria-hidden": "true" });
  const status = h("p", { class: "vui-infinite__status", role: "status" });
  const more = h("button", { type: "button", class: "vui-feed__more", hidden: true });
  const root = h("div", { class: ["vui-infinite", props.className].filter(Boolean).join(" ") }, content, sentinel, more, status);
  let loading = false;
  let done = false;
  let io = null;
  let alive = true;
  async function loadMore() {
    if (loading || done) return [];
    loading = true;
    content.setAttribute("aria-busy", "true");
    status.textContent = msg("Loading more…");
    more.disabled = true;
    try {
      const next = await props.onLoadMore?.();
      if (next === false || (Array.isArray(next) && !next.length) || next == null) {
        done = true;
        status.textContent = props.endLabel ?? msg("No more items");
        more.hidden = true;
        io?.disconnect();
        return [];
      }
      const added = nodes(next);
      content.append(...added);
      status.textContent = "";
      return added;
    } catch (error) {
      status.textContent = String(error?.message ?? error ?? msg("Could not load more."));
      more.hidden = false;
      return [];
    } finally {
      loading = false;
      content.setAttribute("aria-busy", "false");
      more.disabled = false;
      more.textContent = props.loadMoreLabel ?? msg("Load more");
      if (!done) requestAnimationFrame(check);
    }
  }
  /** Keep loading while the sentinel is still visible (a short first page should fill the space): observing again reports it afresh. */
  function check() {
    if (!alive || done || loading || !io) return;
    io.unobserve(sentinel);
    io.observe(sentinel);
  }
  function watch() {
    io?.disconnect();
    if (!alive) return;
    if (typeof IntersectionObserver !== "function") { more.hidden = false; return; }
    io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); }, { root: props.root ?? null, rootMargin: props.rootMargin });
    io.observe(sentinel);
  }
  listen(disposer, more, "click", () => loadMore());
  disposer.add(() => { alive = false; io?.disconnect(); io = null; });
  if (props.label) content.setAttribute("aria-label", props.label);
  content.append(...nodes(props.children));
  more.textContent = props.loadMoreLabel ?? msg("Load more");
  watch();
  return defineComponent(root, "infinite-scroll", disposer, {
    update(patch) { assignOptions(props, patch); if ("onLoadMore" in patch) done = false; watch(); },
    loadMore,
    isDone: () => done,
    /** The element the items go into. */
    content,
    reset(children) { done = false; content.replaceChildren(...nodes(children)); status.textContent = ""; watch(); },
  });
}

/* ------------------------------------------------------------------ LoadMore */

/**
 * "Show more" for a paged list: the button says how much is left ("Show 20 more · 40 of 120"), is busy while `onLoad()` runs, announces
 * the result ("Showing 60 of 120") and moves focus to the first new item (the element `onLoad` resolves with, or `focusTarget()`), so
 * keyboard users continue where the new items start. It disappears when everything is shown.
 * @param {{ loaded: number, total?: number, pageSize?: number, onLoad: () => any, label?: string, className?: string }} options
 */
export function LoadMore(options) {
  const props = withDefaults({ pageSize: 20 }, options);
  const disposer = new Disposer();
  const status = h("p", { class: "vui-load-more__status", role: "status" });
  const button = Button({ label: "", variant: "outline" });
  const root = h("div", { class: ["vui-load-more", props.className].filter(Boolean).join(" ") }, button, status);
  let busy = false;
  const left = () => (props.total == null ? props.pageSize : Math.max(0, props.total - props.loaded));
  function paint() {
    const next = Math.min(props.pageSize, left());
    const label = props.label ?? (props.total == null ? msg("Show more") : msg("Show {count} more", { count: next }));
    button.update({ label, iconEnd: "chevron-down" });
    button.setAttribute("aria-describedby", status.id ||= uid("load-more"));
    root.hidden = props.total != null && left() === 0;
    root.dataset.progress = props.total == null ? "" : msg("{loaded} of {total}", { loaded: props.loaded, total: props.total });
  }
  async function load() {
    if (busy || root.hidden) return null;
    busy = true;
    button.setLoading?.(true);
    try {
      const result = await props.onLoad?.();
      const count = typeof result === "number" ? result : Array.isArray(result) ? result.length : Math.min(props.pageSize, left());
      props.loaded += count;
      status.textContent = props.total == null ? msg("Loaded {count} more", { count }) : msg("Showing {loaded} of {total}", { loaded: props.loaded, total: props.total });
      const target = result instanceof HTMLElement ? result : Array.isArray(result) && result[0] instanceof HTMLElement ? result[0] : props.focusTarget?.();
      if (target) { if (!target.matches("a, button, input, select, textarea, [tabindex]")) target.setAttribute("tabindex", "-1"); target.focus(); }
      return result;
    } catch (error) {
      status.textContent = String(error?.message ?? error ?? msg("Could not load more."));
      return null;
    } finally {
      busy = false;
      button.setLoading?.(false);
      paint();
    }
  }
  button.addEventListener("click", () => load());
  disposer.add(() => button.destroy?.());
  paint();
  return defineComponent(root, "load-more", disposer, {
    update(patch) { assignOptions(props, patch); paint(); },
    load,
    getLoaded: () => props.loaded,
  });
}

/* ------------------------------------------------------------------ SkeletonTable */

/**
 * A placeholder shaped like the table that is coming: a header and `rows` × `columns` bars of varied width. It is one polite status
 * ("Loading people…") for assistive technology; the bars are hidden from it. The shimmer stops under reduced motion.
 * @param {{ rows?: number, columns?: number, label?: string, header?: boolean, className?: string }} [options]
 */
export function SkeletonTable(options = {}) {
  const props = withDefaults({ rows: 5, columns: 4, header: true }, options);
  const root = h("div", { class: ["vui-skeleton-table", props.className].filter(Boolean).join(" "), role: "status", "aria-live": "polite" });
  const render = () => {
    const widths = [72, 48, 88, 60, 40, 80, 56];
    const count = (value, most) => Math.min(most, Math.max(1, Math.floor(value) || 1));
    const [rows, columns] = [count(props.rows, 100), count(props.columns, 50)];
    const bar = (i, j) => h("span", { class: "vui-skeleton-table__bar", style: { inlineSize: `${widths[(i * 3 + j) % widths.length]}%` } });
    const grid = h("div", { class: "vui-skeleton-table__grid", "aria-hidden": "true", style: { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } },
      ...(props.header ? Array.from({ length: columns }, (_, j) => h("span", { class: "vui-skeleton-table__cell vui-skeleton-table__cell--head" }, bar(0, j + 2))) : []),
      ...Array.from({ length: rows * columns }, (_, k) => h("span", { class: "vui-skeleton-table__cell" }, bar(Math.floor(k / columns) + 1, k % columns))));
    root.replaceChildren(h("span", { class: "ui:sr-only" }, props.label ?? msg("Loading table…")), grid);
  };
  render();
  return defineComponent(root, "skeleton-table", new Disposer(), { update(patch) { assignOptions(props, patch); render(); } });
}

/* ------------------------------------------------------------------ ColumnVisibility */

/**
 * Choose which columns of a table are shown: a "Columns" button with a checkbox item per column (locked columns cannot be hidden, and
 * the last visible one cannot be either), plus "Show all". `onChange(keys)` receives the visible keys in column order: hand it to your
 * table. The menu stays open while toggling with Space.
 * @param {{ columns: { key: string, label: string, visible?: boolean, locked?: boolean }[], label?: string, size?: string, onChange?: (visible: string[]) => void,
 *   className?: string }} options
 */
export function ColumnVisibility(options) {
  const props = withDefaults({ label: msg("Columns"), size: "sm" }, options);
  const disposer = new Disposer();
  let state = (props.columns ?? []).map((c) => ({ ...c, visible: c.visible !== false }));
  const trigger = Button({ label: props.label, variant: "outline", size: props.size, iconStart: "columns" });
  const visible = () => state.filter((c) => c.visible).map((c) => c.key);
  const items = () => [
    ...state.map((c) => ({ type: "checkbox", label: c.label, checked: c.visible, disabled: c.locked || (c.visible && visible().length === 1),
      onChange: (on) => set(c.key, on) })),
    { type: "separator" },
    { label: msg("Show all"), icon: "eye", disabled: visible().length === state.length, onSelect: () => { state = state.map((c) => ({ ...c, visible: true })); emit(); } },
  ];
  const menu = DropdownMenu({ trigger, items: items(), label: props.label });
  const root = h("span", { class: ["vui-column-visibility", props.className].filter(Boolean).join(" ") }, menu);
  function emit() {
    const shown = visible();
    trigger.update({ label: shown.length === state.length ? props.label : msg("{label} ({shown} of {total})", { label: props.label, shown: shown.length, total: state.length }) });
    menu.update?.({ items: items() });
    props.onChange?.(shown);
  }
  function set(key, on) {
    const col = state.find((c) => c.key === key);
    if (!col || col.locked || (!on && visible().length === 1 && col.visible)) return;
    state = state.map((c) => (c.key === key ? { ...c, visible: Boolean(on) } : c));
    emit();
  }
  disposer.add(() => menu.destroy?.());
  return defineComponent(root, "column-visibility", disposer, {
    getValue: visible,
    setVisible: set,
    update(patch) { assignOptions(props, patch); if (patch.columns) state = patch.columns.map((c) => ({ ...c, visible: c.visible !== false })); menu.update?.({ items: items() }); },
    trigger,
  });
}

/* ------------------------------------------------------------------ DisplayMenu */

/**
 * How a list is shown, in one panel (as in issue trackers): "Grouping" and "Ordering" selects and the properties shown on each row as
 * switches, with "Reset to default". The value is `{ group, order, properties }`; every change calls `onChange`. The panel is a labelled
 * popover dialog opened from a "Display" button.
 * @param {{ label?: string, groupOptions?: { value: string, label: string }[], orderOptions?: { value: string, label: string }[], properties?: { value: string, label: string }[],
 *   value?: { group?: string, order?: string, properties?: string[] }, defaultValue?: { group?: string, order?: string, properties?: string[] },
 *   onChange?: (value: { group: string, order: string, properties: string[] }) => void, className?: string }} [options]
 */
export function DisplayMenu(options = {}) {
  const props = withDefaults({ label: msg("Display"), groupOptions: [], orderOptions: [], properties: [] }, options);
  const disposer = new Disposer();
  const initial = () => ({ group: props.groupOptions[0]?.value ?? "", order: props.orderOptions[0]?.value ?? "", properties: props.properties.map((p) => p.value), ...(props.defaultValue ?? {}) });
  let value = { ...initial(), ...(props.value ?? {}) };
  const trigger = Button({ label: props.label, variant: "outline", size: "sm", iconStart: "settings" });
  const panel = h("div", { class: "vui-display-menu__panel" });
  const pop = Popover({ trigger, content: panel, label: props.label, placement: "bottom-end" });
  const root = h("span", { class: ["vui-display-menu", props.className].filter(Boolean).join(" ") }, pop);
  let parts = [];
  function emit() { props.onChange?.({ ...value, properties: [...value.properties] }); }
  function render() {
    for (const p of parts) p.destroy?.();
    const group = props.groupOptions.length ? NativeSelect({ label: msg("Grouping"), size: "sm", options: props.groupOptions, defaultValue: value.group, onChange: (v) => { value = { ...value, group: v }; emit(); } }) : null;
    const order = props.orderOptions.length ? NativeSelect({ label: msg("Ordering"), size: "sm", options: props.orderOptions, defaultValue: value.order, onChange: (v) => { value = { ...value, order: v }; emit(); } }) : null;
    const switches = props.properties.map((p) => Switch({ label: p.label, size: "sm", defaultChecked: value.properties.includes(p.value),
      onChange: (on) => { value = { ...value, properties: on ? props.properties.map((x) => x.value).filter((v) => v === p.value || value.properties.includes(v)) : value.properties.filter((v) => v !== p.value) }; emit(); } }));
    const reset = Button({ label: msg("Reset to default"), size: "sm", variant: "ghost", onClick: () => { value = initial(); render(); emit(); panel.querySelector("select, input")?.focus(); } });
    parts = [group, order, ...switches, reset].filter(Boolean);
    const headingId = uid("display");
    panel.replaceChildren(
      h("div", { class: "vui-display-menu__selects" }, ...[group, order].filter(Boolean)),
      ...(switches.length ? [h("div", { class: "vui-display-menu__props", role: "group", "aria-labelledby": headingId }, h("p", { id: headingId, class: "vui-display-menu__heading" }, msg("Properties")), ...switches)] : []),
      h("div", { class: "vui-display-menu__foot" }, reset));
  }
  disposer.add(() => { for (const p of parts) p.destroy?.(); pop.destroy?.(); });
  render();
  return defineComponent(root, "display-menu", disposer, {
    getValue: () => ({ ...value, properties: [...value.properties] }),
    setValue(next) { value = { ...value, ...next }; render(); },
    update(patch) { assignOptions(props, patch); if (patch.value) value = { ...value, ...patch.value }; render(); },
    open: () => pop.open?.(),
    close: () => pop.close?.(),
    trigger,
  });
}

/* ------------------------------------------------------------------ PropertyTable */

/**
 * The properties of one thing (an issue, a file, a server) as a two-column table you can edit in place: Enter or a click on a value
 * edits it with a control for its type (text, number, date, a select, or a switch for yes/no); Enter or leaving the field saves, Escape
 * cancels and returns focus to the value. Read-only properties are plain text. `onChange(key, value, all)` runs on every save.
 * @param {{ label: string, properties: { key: string, label: string, value?: any, type?: "text"|"number"|"date"|"select"|"boolean", options?: { value: string, label: string }[],
 *   readOnly?: boolean, format?: (value: any) => string }[], onChange?: (key: string, value: any, values: Record<string, any>) => void, className?: string }} options
 */
export function PropertyTable(options) {
  const props = withDefaults({ properties: [] }, options);
  warnUnless(props.label, "PropertyTable needs a `label` (the table caption)");
  const disposer = new Disposer();
  const body = h("tbody");
  const caption = h("caption", { class: "ui:sr-only" });
  const root = h("table", { class: ["vui-props", props.className].filter(Boolean).join(" ") }, caption, body);
  let values = Object.fromEntries(props.properties.map((p) => [p.key, p.value]));
  let editing = null;
  let parts = [];
  const show = (p) => {
    const v = values[p.key];
    if (p.format) return p.format(v);
    if (p.type === "select") return p.options?.find((o) => o.value === v)?.label ?? (v ?? "");
    if (p.type === "date" && v) { const d = new Date(v); return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(d) : String(v); }
    return v == null || v === "" ? "—" : String(v);
  };
  function save(p, next) {
    values = { ...values, [p.key]: next };
    props.onChange?.(p.key, next, { ...values });
  }
  function render(focusKey) {
    for (const part of parts) part.destroy?.();
    parts = [];
    caption.textContent = props.label;
    body.replaceChildren(...props.properties.map((p) => {
      const cell = h("td", { class: "vui-props__value" });
      if (p.type === "boolean") {
        const sw = Switch({ ariaLabel: p.label, defaultChecked: Boolean(values[p.key]), disabled: p.readOnly, size: "sm", onChange: (on) => save(p, on) });
        parts.push(sw);
        cell.append(sw);
      } else if (editing === p.key) {
        let control;
        if (p.type === "select") {
          control = h("select", { class: "vui-control vui-props__control", "aria-label": p.label }, ...(p.options ?? []).map((o) => h("option", { value: o.value }, o.label)));
          control.value = values[p.key] ?? "";
        } else {
          control = h("input", { class: "vui-control vui-props__control", "aria-label": p.label, type: p.type === "number" ? "number" : p.type === "date" ? "date" : "text" });
          control.value = values[p.key] ?? "";
        }
        let finished = false;
        const finish = (commit) => {
          if (finished) return;
          finished = true;
          if (commit) save(p, p.type === "number" ? (control.value === "" ? null : Number(control.value)) : control.value);
          editing = null;
          render(p.key);
        };
        control.addEventListener("keydown", (event) => {
          if (event.key === "Enter") { event.preventDefault(); finish(true); }
          else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(false); }
        });
        control.addEventListener("blur", () => finish(true));
        if (p.type === "select") control.addEventListener("change", () => finish(true));
        cell.append(control);
        requestAnimationFrame(() => { control.focus(); control.select?.(); });
      } else if (p.readOnly) {
        cell.append(h("span", { class: "vui-props__text" }, show(p)));
      } else {
        const button = h("button", { type: "button", class: "vui-props__edit", "data-key": p.key, "aria-label": msg("{label}: {value}. Edit", { label: p.label, value: show(p) }) },
          h("span", {}, show(p)), AppIcon({ name: "edit", size: 14, className: "vui-props__pen" }));
        button.addEventListener("click", () => { editing = p.key; render(); });
        cell.append(button);
      }
      return h("tr", {}, h("th", { scope: "row", class: "vui-props__label" }, p.label), cell);
    }));
    if (focusKey) body.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
  }
  disposer.add(() => { for (const part of parts) part.destroy?.(); });
  render();
  return defineComponent(root, "property-table", disposer, {
    getValue: () => ({ ...values }),
    setValue(next) { values = { ...values, ...next }; render(); },
    edit(key) { editing = key; render(); },
    update(patch) { assignOptions(props, patch); if (patch.properties) values = { ...values, ...Object.fromEntries(patch.properties.map((p) => [p.key, p.value])) }; render(); },
  });
}
