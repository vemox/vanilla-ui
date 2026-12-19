/**
 * Allow-list HTML sanitiser for rich text: the result contains only the elements the editor itself writes, with vetted URLs and
 * a few `data-*` values from fixed lists. No event handlers, `style`, `id` or `class` survive.
 * This protects the browser. A server that stores or serves the HTML must sanitise it again itself.
 */
import { parseHtml, toHtml } from "./html.js";
export { safeUrl, safeImageSrc } from "./url.js";

/** @param {string} html @returns {string} */
export function sanitizeHtml(html) {
  const doc = parseHtml(html);
  return doc.length ? toHtml(doc) : "";
}
