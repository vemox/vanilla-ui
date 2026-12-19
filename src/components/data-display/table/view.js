/** The user's column preferences: order, widths, visibility, pinning and density. Pure state plus optional persistence. */

const DENSITIES = ["compact", "normal", "comfortable"];

/** localStorage under one key; private windows and blocked storage simply do not persist. */
export function localViewStorage(key) {
  return {
    load() {
      try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
    },
    save(view) {
      try {
        if (view) localStorage.setItem(key, JSON.stringify(view));
        else localStorage.removeItem(key);
      } catch { /* storage is a convenience */ }
    },
  };
}

/**
 * @param {{ columns: () => any[], storage?: { load(): any, save(view: any): void }, density?: string, onChange?: (view: any) => void }} options
 */
export function createViewState({ columns, storage, density = "normal", onChange }) {
  const defaults = () => ({
    order: [],
    widths: {},
    hidden: columns().filter((c) => c.hidden).map((c) => c.key),
    pinned: Object.fromEntries(columns().filter((c) => c.pinned).map((c) => [c.key, c.pinned])),
    density,
    pageSize: null,
  });
  /** Stored data is untrusted: keep only what has the right shape. */
  function clean(saved) {
    const view = defaults();
    if (!saved || typeof saved !== "object") return view;
    if (Array.isArray(saved.order)) view.order = saved.order.filter((k) => typeof k === "string");
    if (saved.widths && typeof saved.widths === "object") view.widths = Object.fromEntries(Object.entries(saved.widths).filter(([, w]) => Number.isFinite(w) && w > 0));
    if (Array.isArray(saved.hidden)) view.hidden = saved.hidden.filter((k) => typeof k === "string");
    if (saved.pinned && typeof saved.pinned === "object") view.pinned = Object.fromEntries(Object.entries(saved.pinned).filter(([, side]) => side === "start" || side === "end"));
    if (DENSITIES.includes(saved.density)) view.density = saved.density;
    if (Number.isInteger(saved.pageSize) && saved.pageSize > 0) view.pageSize = saved.pageSize;
    return view;
  }
  let view = clean(storage?.load());

  function commit() {
    storage?.save(view);
    onChange?.(structuredClone(view));
  }
  const ordered = () => {
    const position = new Map(view.order.map((key, i) => [key, i]));
    return columns().map((column, i) => ({ column, at: position.get(column.key) ?? view.order.length + i })).sort((a, b) => a.at - b.at).map((e) => e.column);
  };
  return {
    get: () => structuredClone(view),
    density: () => view.density,
    pageSize: () => view.pageSize,
    setPageSize(size) { view.pageSize = size; commit(); },
    setDensity(next) { if (DENSITIES.includes(next)) { view.density = next; commit(); } },
    ordered,
    /** Visible columns in display order: pinned-start first, pinned-end last. */
    visible() {
      const rank = (c) => (view.pinned[c.key] === "start" ? 0 : view.pinned[c.key] === "end" ? 2 : 1);
      const list = ordered().filter((c) => !view.hidden.includes(c.key)).sort((a, b) => rank(a) - rank(b));
      return list.length ? list : columns().slice(0, 1);
    },
    isHidden: (key) => view.hidden.includes(key),
    setHidden(key, hidden) {
      const next = hidden ? [...new Set([...view.hidden, key])] : view.hidden.filter((k) => k !== key);
      if (columns().every((c) => next.includes(c.key))) return false; // one column always stays
      view.hidden = next;
      commit();
      return true;
    },
    pinned: (key) => view.pinned[key] ?? null,
    pin(key, side) {
      if (side === "start" || side === "end") view.pinned[key] = side;
      else delete view.pinned[key];
      commit();
    },
    width: (key) => view.widths[key],
    widths: () => ({ ...view.widths }),
    /** @param {Record<string, number>} widths @param {boolean} [final] false while a drag is in progress */
    setWidths(widths, final = true) {
      view.widths = { ...view.widths, ...widths };
      if (final) commit();
    },
    resetWidth(key) { delete view.widths[key]; commit(); },
    /** Move a column so that it sits where `target` is now. */
    move(key, toIndex) {
      const keys = ordered().map((c) => c.key);
      const from = keys.indexOf(key);
      if (from < 0 || toIndex < 0 || toIndex >= keys.length || from === toIndex) return false;
      keys.splice(from, 1);
      keys.splice(toIndex, 0, key);
      view.order = keys;
      commit();
      return true;
    },
    set(patch) { view = clean({ ...view, ...patch }); commit(); },
    reset() {
      view = defaults();
      storage?.save(null);
      onChange?.(structuredClone(view));
    },
  };
}

/** Width limits of a column in pixels. */
export const widthLimits = (column) => ({ min: column.minWidth ?? 64, max: column.maxWidth ?? 800 });
