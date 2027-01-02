const PAGES = [
  { file: "pricing.html", route: "/pricing", title: "Pricing", text: (name) => `${name} pricing: free for noncommercial use, Individual, Team and Enterprise licenses for commercial use, and the Vanilla Complete Bundle from Vemox.` },
  { file: "licensing.html", route: "/guides/licensing", title: "Licensing", text: (name) => `Which license you need for ${name}: PolyForm Noncommercial for noncommercial use, or a commercial license from Vemox.` },
];

const content = (html, key, value) => html.replace(new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`), (_, open, close) => `${open}${value}${close}`);

export function seoFiles(html, { name, base }) {
  const pages = PAGES.map(({ file, route, title, text }) => {
    const heading = `${title} · ${name}`;
    let out = html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${heading}</title>`)
      .replace(/(<link rel="canonical" href=")[^"]*(")/, (_, open, close) => `${open}${base}${file}${close}`)
      .replace("</head>", () => `<script>if (!location.hash) history.replaceState(null, "", "#${route}");</script>\n  </head>`);
    for (const [key, value] of [["description", text(name)], ["og:title", heading], ["og:description", text(name)], ["og:url", `${base}${file}`]]) out = content(out, key, value);
    return [file, out];
  });
  const urls = ["", ...PAGES.map((page) => page.file)].map((file) => `  <url><loc>${base}${file}</loc></url>`).join("\n");
  return [...pages, ["sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`]];
}
