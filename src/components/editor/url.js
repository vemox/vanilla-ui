/** @returns {string|null} the URL if it is safe to link to: http, https, mailto or relative */
export function safeUrl(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  try {
    return ["http:", "https:", "mailto:"].includes(new URL(text, "https://base.invalid/").protocol) ? text : null;
  } catch {
    return null;
  }
}

/** Image sources additionally allow embedded raster data (never SVG, which can carry script). */
export function safeImageSrc(value) {
  const text = String(value ?? "").trim();
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(text)) return text;
  const url = safeUrl(text);
  return url && !url.toLowerCase().startsWith("mailto:") ? url : null;
}
