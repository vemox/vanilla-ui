/** Small helpers shared by the everyday components (fix mission, phase 4). */

/** Children as nodes: strings and numbers become text, null/false are dropped, arrays are flattened one level. */
export const nodes = (value) => (value == null || value === false ? [] : (Array.isArray(value) ? value.flat() : [value]).filter((v) => v != null && v !== false)
  .map((v) => (v instanceof Node ? v : document.createTextNode(String(v)))));

/** Read a stored string without throwing (storage can be missing, full or blocked). */
export function readStored(key) {
  if (!key) return null;
  try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
}

/** Store a string without throwing; `null` removes it. */
export function writeStored(key, value) {
  if (!key) return;
  try {
    if (value == null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
  } catch { /* storage unavailable: the component still works for this visit */ }
}

export { prefersReducedMotion } from "../../core/motion.js";
