# Docs kit

One design for the two Vemox docs sites. Plain ES modules and CSS, no dependency. Both repositories hold the same files. **Never edit them there.**

**The kit imports from neither library.** It holds tokens, CSS, fonts, theme maths and plain HTML controls. Everything a library draws comes from the site, through `content` and its plugin, and only from the library of that repository. A shared look never needs a shared component.

## See it

```sh
node docs-design/serve.mjs
```

The address is printed. `#/load-error` shows the error page, `#/kit-fixture/item` and `#/kit-fixture/landing` show the pages for the comparison.

## Files

| File | Holds |
|---|---|
| `tokens.css` | Main colours, fonts, corners and layout sizes. The only place they are written |
| `derived.css` | The other shared values: hover states, tints, heights, motion |
| `layers.css` | Order of layers. Load it before the library's CSS |
| `base.css`, `shell.css`, `controls.css`, `pages.css`, `lens.css`, `studio/studio.css` | Fonts and element defaults, shell, controls, pages, X-ray, studio |
| `boot.js` | Applies the stored theme before the first paint. A classic script, not a module |
| `theme.js` | Light and dark, storage, other tabs, `onTheme(run)` |
| `plugin.js`, `plugin.d.ts` | The place where a site plugs in its library |
| `shell.js` | `createShell(config)`: header, menus, sidebar, outline, search, footer |
| `docs.js`, `pages/` | `createDocs(config, content)`: the router and every page type |
| `pages/pricing.js`, `pages/licensing.js`, `pages/inquiry.js`, `pages/plans.js` | Pricing page, licensing guide and license requests, driven by `config.pricing` |
| `seo.js` | `pricing.html`, `licensing.html` and `sitemap.xml` for a built site |
| `api.js` | The options tables of a component page: groups in tabs, a filter, rows that open |
| `controls.js` | Slider, select, segmented control, switch, checkbox, text field |
| `call.js`, `code.js`, `search.js`, `dom.js`, `icon.js` | The living call, code blocks, search, helpers, `<app-icon>` |
| `lens.js` | Unused by the shell. Kept so an older plugin lens still type-checks |
| `studio/` | Theme engine and studio frame |
| `verify/` | Sync script, kit test, boundary check, comparison of the two sites |

## Put it on a site

1. Nothing to install and no alias. Never add the other library.
2. Styles, in this order: `layers.css`, your library's CSS, then `tokens.css`, `derived.css`, `base.css`, `shell.css`, `controls.css`, `pages.css`, `lens.css`, `studio/studio.css`, then your own. If the library's JavaScript imports its own CSS, import all of them in your entry in this order instead of linking them, otherwise the library's colours win in a build.
3. `boot.js` in `<head>` as `<script src>` or inline, not as a module. Vite does not bundle it, so copy it to the public folder or inline it.
4. Preload `instrument-sans.woff2` and `ibm-plex-mono-400.woff2` with `crossorigin`. The fonts use `font-display: optional`, so without the preload a first visit shows the system font.
5. An IIFE build needs `cssCodeSplit: false`. Otherwise Vite puts the CSS into the script and the font addresses break.
6. Start it. Everything about your library stays in your own files:

```js
import { createDocs } from "./docs-kit/docs.js";
import { onTheme, theme } from "./docs-kit/theme.js";
import config from "./docs.config.js";
import { content } from "./content.js";
import { useScheme } from "./my-library.js";

useScheme(theme.scheme);
onTheme(() => useScheme(theme.scheme));
createDocs(config, content);
```

`docs.d.ts`, `shell.d.ts` and `plugin.d.ts` hold the exact types.

## Config

`product`, `mark`, `version`, `repo`, `sibling`, `nav`, `sidebar`, `search` and `footer` are required. The nav ids are `items`, `docs`, `studio` and `changelog`.

| Optional | Effect |
|---|---|
| `noun` | Word in the search field, such as `component` |
| `menu` | Groups in the header menu: `{ label, href, count }[]` |
| `suggested` | Results shown before someone types |
| `preview(entry, host)` | Draws the thumbnail in the search. Returns a clean-up function |
| `home`, `root` | Address of the brand link, element to mount in |

`createShell(config)` returns `{ main, rail, setCurrent(href, navId?), setOutline(items), destroy() }` and, on top of the agreed fields, `setLayout`, `setFooter`, `linkFor`, `search` and `near`. `createDocs` calls it for you.

## Content

| Field | Holds |
|---|---|
| `items`, `mount(item, host)` | Everything in the gallery, and how to draw one. `mount` returns a clean-up function |
| `page(item)` | Options, code, examples, tables and accessibility notes of one page |
| `calls` | Functions for the living call |
| `guides`, `releases()` | Articles and changelog. A guide with `page(context)` draws itself, such as a benchmark from `pages/bench.js` |
| `plugin` | What the studio, the check and X-ray need to know about your library |
| `sister` | Still on the type, so older content objects stay valid. The landing does not draw a sister band |
| `colourText` | The sentence beside the colour control |
| `facts` | Numbers with their source. Only what the repository can reproduce |
| `legacy(path)` | Old address to new address |

Page order is fixed in `pages/item.js`: title, lead, live demo, install, usage, variants, options, theming, accessibility, related. A section without content is left out.

## Plugin

All fields but `id`, `scenes`, `preview` and `exports` are optional. Two complete ones are in the prototypes.

| Field | Does |
|---|---|
| `scenes`, `preview` | Names of the preview pages, and `make`, `clear`, `paint`, `partAt`, `nameOf`, `tokensOf` to draw and inspect them |
| `exports` | `{ id, label, language, type, file(state), text(state, options) }`. Only for your own library |
| `tabs`, `panels(context)` | Extra studio tabs, drawn with `context.controls` |
| `engine` | `sanitize`, `audit`, `repair`, `repairs`, `surprise` for your own settings. They are stored in `state.parts[id]` |
| `variables`, `validVariable` | Extra CSS variables of the preview, and the allow-list for them |
| `checks`, `rows`, `changes`, `presets` | Extra check tables, lines beside the colour control, count of changes, starting points |
| `importJson`, `importVariable`, `old` | Reading your exports and your old links and storage |
| `lens` | Reading and editing what X-ray cannot see in the DOM, such as a canvas |

The kit keeps the `parts` of a plugin it does not know. A theme made on one site therefore survives a visit to the other, unread.

## Theme

| Function | In | Does |
|---|---|---|
| `derive(state)` | choices | Full light and dark theme, repaired, with the list of repairs |
| `wear(state)` | choices | Derives and stores it. Each site paints its components with it; the docs pages never change |
| `setScheme("light" \| "dark")` | | Stores only that choice. A first visit with no stored choice takes the system look once, writes it, and does not follow the system after that |
| `encode(state)`, `decode(code)` | | Links. New ones start with `v2-`. Each site opens the links of its own old studio |

Stored under `vemox-docs:theme`, with drafts in `vemox-docs:draft` and saved themes in `vemox-docs:themes`. On the first visit a site reads its own old keys once.

Links, pasted CSS and storage are untrusted. Every value passes `validValue` or the `validVariable` of the plugin, and the stored theme reaches component previews only.

## Known gaps

See the end of `DESIGN.md`: what was checked, what was found in the libraries, what was not verified.

## Change the kit

Change it in one place, run `node verify/write-manifest.mjs`, then sync both repositories. The kit test fails when a kit file names or imports a library.
