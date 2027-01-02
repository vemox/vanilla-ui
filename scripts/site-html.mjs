/* global process */
/**
 * Writes docs/index.html for the built site: site/index.html with the dev module script swapped for the bundle that
 * `vite build --mode site` wrote to docs/assets. Classic script and relative URLs, so the page opens from GitHub
 * Pages under any subpath and straight from the file system.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { seoFiles } from "../site/docs-kit/seo.js";

export function siteHtml(source) {
  const icon = `data:image/svg+xml,${encodeURIComponent(readFileSync("site/brand/logo.svg", "utf8").trim())}`;
  const boot = readFileSync("site/docs-kit/boot.js", "utf8").trim();
  const fonts = `<script>if (location.protocol !== "file:") for (const name of ["instrument-sans", "ibm-plex-mono-400"]) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "", href: "./assets/" + name + ".woff2" }));</script>`;
  const out = source
    .replace('href="./brand/logo.svg"', `href="${icon}"`)
    .replace("<!-- site:fonts -->", fonts)
    .replace(/<!-- site:boot -->[\s\S]*?<!-- \/site:boot -->/, () => `<script>${boot}</script>`)
    .replace("<!-- site:styles -->", '<link rel="stylesheet" href="./assets/site.css" />')
    .replace(/<!-- site:script -->[\s\S]*?<!-- \/site:script -->/, '<script src="./assets/site.js"></script>');
  if (out.includes("app/main.js") || !out.includes("./assets/site.js") || !out.includes(icon) || !out.includes(boot)) throw new Error("site/index.html lost its build markers");
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const page = siteHtml(readFileSync("site/index.html", "utf8"));
  writeFileSync("docs/index.html", page);
  for (const [file, text] of seoFiles(page, { name: "Vanilla UI", base: "https://vemox.github.io/vanilla-ui/" })) writeFileSync(`docs/${file}`, text);
  for (const name of ["instrument-sans", "ibm-plex-mono"]) copyFileSync(`site/docs-kit/fonts/OFL-${name}.txt`, `docs/assets/OFL-${name}.txt`);
  console.log("docs/index.html written");
}
