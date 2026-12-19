/** Addresses a media element may load: http(s), blob, relative, and inline audio/video/raster images. */
export function mediaUrl(value) {
  const url = String(value ?? "").trim();
  if (!url) return null;
  // eslint-disable-next-line no-control-regex
  const compact = url.replace(/[\u0000- ]+/g, "");
  if (/^data:(?:audio|video)\/[\w.+-]+[;,]|^data:image\/(?:png|jpe?g|gif|webp|avif);/i.test(compact)) return url;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact)?.[1].toLowerCase();
  return !scheme || ["http", "https", "blob"].includes(scheme) ? url : null;
}
