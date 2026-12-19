/** Small general-purpose helpers. */

/**
 * Debounce with `cancel()` and `flush()`. With `ms <= 0` the function runs synchronously (no timer).
 * @template {(...args: any[]) => void} F
 * @param {F} fn @param {number} ms
 * @returns {F & { cancel(): void, flush(): void }}
 */
export function debounce(fn, ms) {
  let timer = null;
  let pending = null;
  const run = () => {
    timer = null;
    const args = pending;
    pending = null;
    if (args) fn(...args);
  };
  const debounced = (...args) => {
    if (!(ms > 0)) return fn(...args);
    pending = args;
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
    pending = null;
  };
  debounced.flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      run();
    }
  };
  return /** @type {any} */ (debounced);
}

/** Clamp `n` into [lo, hi]. */
export const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

/** Format a byte count: 1536 -> "1.5 KB". */
export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${i === 0 ? n : n.toFixed(n < 10 ? 1 : 0)} ${units[i]}`;
}
