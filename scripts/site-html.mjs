/* global process */
/**
 * Writes docs/index.html for the built site: site/index.html with the dev module script swapped for the bundle that
 * `vite build --mode site` wrote to docs/assets. Classic script and relative URLs, so the page opens from GitHub
 * Pages under any subpath and straight from the file system.
 */
import { readFileSync, writeFileSync } from "node:fs";

export function siteHtml(source) {
  const icon = `data:image/svg+xml,${encodeURIComponent(readFileSync("site/brand/logo.svg", "utf8").trim())}`;
  const out = source
    .replace('href="./brand/logo.svg"', `href="${icon}"`)
    .replace("<!-- site:styles -->", '<link rel="stylesheet" href="./assets/site.css" />')
    .replace(/<!-- site:script -->[\s\S]*?<!-- \/site:script -->/, '<script src="./assets/site.js"></script>');
  if (out.includes("app/main.js") || !out.includes("./assets/site.js") || !out.includes(icon)) throw new Error("site/index.html lost its build markers");
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync("docs/index.html", siteHtml(readFileSync("site/index.html", "utf8")));
  console.log("docs/index.html written");
}
