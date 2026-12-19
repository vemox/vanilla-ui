import { msg } from "./i18n.js";
/**
 * Validation rules. A rule is `(value, ctx) => string | null`: an error message or null when valid.
 * Rules other than `required` skip empty values, so "optional but if present must be an email" works.
 * Rules are synchronous; server-side errors are applied with `component.setError(message)`.
 * @typedef {(value: unknown, ctx?: object) => string | null} Rule
 */

const isEmpty = (v) => v == null || v === "" || (Array.isArray(v) && v.length === 0) || v === false;

/** @param {string} [message] @returns {Rule} */
export const required = (message = msg("This field is required.")) => (v) => (isEmpty(v) ? message : null);
/** @param {number} n @param {string} [message] @returns {Rule} */
export const minLength = (n, message = msg("Enter at least {n} characters.", { n })) => (v) => (isEmpty(v) || String(v).length >= n ? null : message);
/** @param {number} n @param {string} [message] @returns {Rule} */
export const maxLength = (n, message = msg("Enter at most {n} characters.", { n })) => (v) => (isEmpty(v) || String(v).length <= n ? null : message);
/** @param {RegExp} re @param {string} [message] @returns {Rule} */
export const pattern = (re, message = msg("Enter a value in the expected format.")) => (v) => {
  if (isEmpty(v)) return null;
  re.lastIndex = 0; // global/sticky regexes are stateful
  return re.test(String(v)) ? null : message;
};
/** @param {string} [message] @returns {Rule} */
export const email = (message = msg("Enter a valid email address.")) => pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, message);
/** @param {string} [message] @param {string[]} [protocols] @returns {Rule} */
export const url = (message = msg("Enter a valid URL."), protocols = ["http:", "https:"]) => (v) => {
  if (isEmpty(v)) return null;
  try {
    return protocols.includes(new URL(String(v)).protocol) ? null : message;
  } catch {
    return message;
  }
};

/** Parse strictly: "", "Infinity", "12.5.5" are rejected instead of becoming 0/Infinity/NaN. */
export function parseNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** @param {number} n @param {string} [message] @returns {Rule} */
export const min = (n, message = msg("Enter a value of at least {n}.", { n })) => (v) => {
  if (isEmpty(v)) return null;
  const x = parseNumber(v);
  return x === null ? msg("Enter a valid number.") : x >= n ? null : message;
};
/** @param {number} n @param {string} [message] @returns {Rule} */
export const max = (n, message = msg("Enter a value of at most {n}.", { n })) => (v) => {
  if (isEmpty(v)) return null;
  const x = parseNumber(v);
  return x === null ? msg("Enter a valid number.") : x <= n ? null : message;
};
/** Wrap any predicate. @param {(value: unknown, ctx?: object) => boolean} predicate @param {string} message @returns {Rule} */
export const custom = (predicate, message) => (v, ctx) => (predicate(v, ctx) ? null : message);

/**
 * Run rules in order and return the first error message, or null.
 * A rule that throws is reported as a failure with the thrown message, never ignored.
 * @param {unknown} value @param {Rule[]} rules @param {object} [ctx]
 * @returns {string | null}
 */
export function validate(value, rules = [], ctx) {
  for (const rule of rules) {
    let result;
    try {
      result = rule(value, ctx);
    } catch (error) {
      console.error("[vanilla-ui] validation rule threw", error);
      return error instanceof Error ? error.message : msg("Validation failed.");
    }
    if (result) return result;
  }
  return null;
}
