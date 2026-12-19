/**
 * Turn untrusted SVG text into an inert, allow-listed element tree. The text is parsed as XML (never as HTML), the
 * result is checked, and a NEW tree is built from the permitted parts, so nothing unexpected can travel along.
 *
 * Kept: svg, g, path, circle, ellipse, line, polyline, polygon, rect, defs, linearGradient, radialGradient, stop, mask,
 * clipPath, plus their geometry and paint attributes and references to ids inside the same file.
 * Refused (the whole file): script, foreignObject, style rules that load things, event-handler attributes, links,
 * images, use, animation elements, and any URL that points outside the file.
 * Silently dropped: title, desc, metadata, comments, editor namespaces, `class`, `style`.
 */
const NS = "http://www.w3.org/2000/svg";
const MAX_LENGTH = 200_000;
const MAX_NODES = 2_000;

const ELEMENTS = new Set(["svg", "g", "path", "circle", "ellipse", "line", "polyline", "polygon", "rect", "defs", "linearGradient", "radialGradient", "stop", "mask", "clipPath"]);
const DROPPED = new Set(["title", "desc", "metadata"]);
const ATTRIBUTES = new Set([
  "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "fx", "fy", "points", "width", "height", "viewBox",
  "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit",
  "stroke-dasharray", "stroke-dashoffset", "stroke-opacity", "opacity", "color", "transform", "offset", "stop-color",
  "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod", "id", "mask", "clip-path", "clip-rule",
  "maskUnits", "maskContentUnits", "clipPathUnits", "preserveAspectRatio", "vector-effect",
]);
const BLACK = /^(#000|#000000|black|rgb\(0,\s*0,\s*0\))$/i;

const refuse = (why) => {
  throw new Error(`Unsafe or invalid SVG: ${why}`);
};

function checkValue(name, value) {
  const compact = value.replace(/[\s]+/g, "").toLowerCase();
  if (/javascript:|vbscript:|data:|expression\(|@import|&#|\\/.test(compact)) refuse(`"${name}" holds executable or external content`);
  const urls = compact.match(/url\([^)]*\)?/g) ?? [];
  if (urls.some((url) => !/^url\(['"]?#[\w.-]+['"]?\)$/.test(url))) refuse(`"${name}" refers to something outside the file`);
}

/**
 * @param {string} source SVG markup
 * @param {{ currentColor?: boolean }} [options] `currentColor` (default true) recolours black paint so the icon follows the text colour
 * @returns {SVGSVGElement} a detached, safe `<svg>`
 */
export function sanitizeSvg(source, { currentColor = true } = {}) {
  if (typeof source !== "string" || !source.trim()) refuse("empty");
  if (source.length > MAX_LENGTH) refuse("too large");
  if (/<!ENTITY|<!DOCTYPE[^>]*\[|<\?xml-stylesheet/i.test(source)) refuse("document type declarations and stylesheets are not allowed");
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
  const origin = parsed.documentElement;
  if (parsed.getElementsByTagName("parsererror").length) refuse("not well formed");
  if (origin?.namespaceURI !== NS || origin.localName !== "svg") refuse("the root element is not <svg>");
  let count = 0;

  const copy = (node) => {
    if (++count > MAX_NODES) refuse("too many elements");
    const out = document.createElementNS(NS, node.localName);
    for (const { name, localName, namespaceURI, value } of [...node.attributes]) {
      if (/^on/i.test(localName)) refuse("event handlers are not allowed");
      if (/(^|:)href$/i.test(name)) refuse("links are not allowed");
      if (namespaceURI || !ATTRIBUTES.has(name)) continue;
      checkValue(name, value);
      const recolour = currentColor && (name === "fill" || name === "stroke" || name === "stop-color") && BLACK.test(value.trim()) && !node.closest("mask");
      out.setAttribute(name, recolour ? "currentColor" : value);
    }
    for (const child of node.children) {
      if (child.namespaceURI !== NS) {
        if (/script|foreignObject|iframe|object|embed/i.test(child.localName)) refuse(`<${child.localName}> is not allowed`);
        continue;
      }
      if (DROPPED.has(child.localName)) continue;
      if (!ELEMENTS.has(child.localName)) refuse(`<${child.localName}> is not allowed`);
      out.append(copy(child));
    }
    return out;
  };
  const safe = /** @type {SVGSVGElement} */ (/** @type {unknown} */ (copy(origin)));
  if (!safe.hasAttribute("viewBox")) {
    const width = parseFloat(safe.getAttribute("width") ?? "");
    const height = parseFloat(safe.getAttribute("height") ?? "");
    safe.setAttribute("viewBox", width > 0 && height > 0 ? `0 0 ${width} ${height}` : "0 0 24 24");
  }
  return safe;
}
