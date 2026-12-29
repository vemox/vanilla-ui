# Design plan

Rule: each site is built from its own library and this kit. The kit holds design, never a component of either library.

Subject: two libraries where one function call returns one real element and CSS variables decide how it looks. Reader: a developer choosing a library. Each page has one job: try the thing, copy the code.

| Part | Decision |
|---|---|
| Direction | A precise instrument: quiet chrome, hairlines, large type only for code you can operate |
| Structure | 12 columns, 110rem, one shared left edge for brand, sidebar text, title and tables |
| Opening | The living call, set at display size. Argument values are the only teal in it, because they are the only controls |
| Current place | A segment of an existing hairline turns teal: under the header link, in the outline rail. No pills, no extra line |
| Colour control | A ruler of 72 ticks, one per 5 degrees of hue, drawn by the theme engine at the lightness it would really use |
| Second signature | X-ray. A token is listed only after it was changed on that element and the paint changed |
| Motion | Answers to an action only: menus, header marker, stage, title width on page change |

## Test: would this fit any other library?

| First idea | Problem | Replaced by |
|---|---|---|
| Headline, two buttons, screenshot | Fits everything | The call is the headline and it runs |
| Grid of component cards | Fits everything | Every component live on one hairline grid, mounted only while on screen |
| "Themeable" feature text | A claim | One control that re-derives the page you are reading, with the derived values and repairs listed |
| Live specimen of the sister library | Mixes the two libraries | One sentence and a plain link |
| Friendly 404 picture | Fits everything | The failed lookup written as a call that returned `null`, with the nearest real names |
| Inspector listing all CSS variables | Fits any devtool | Tokens proven by experiment, and canvas charts read by their pixels |

## Conventional on purpose

Sidebar, outline rail, search palette on Ctrl K, options table, light and dark switch. Readers know them, so they stay where readers look.

## Changes to `input/`

| File | Change | Reason |
|---|---|---|
| `tokens.css` | none | All pairs pass |
| `base.css` | `a`, `code` and focus rules no longer reach into library components | Unlayered `a { color }` beat the layered button styles: a link button had teal text on teal |
| `base.css` | `font-display: optional` with preload, instead of `swap` | The brief asks for no layout shift from fonts |
| `base.css` | Chart adapter and series moved out, to `chart-theme.css` in vanilla-charts | Chart settings belong to one repository |
| `chart-theme.css` | `--charts-faint-color` added | Without it, chart statistics labels kept a grey of 3.4 : 1 |
| `base.css` | Element defaults moved to a layer below the library | A kit rule for `a` or `h2` must not reach into a component |
| new `derived.css`, `controls.css`, `controls.js` | Shared values and plain controls | The chrome no longer borrows anything from a library |
| `shell.css` | Same class names, rewritten values | Shared edges, density, motion and states |

## Distinctive and conventional

What I believe is distinctive: a landing page whose headline is an operable call, a token list proven by experiment on the element itself, chart tokens read from the pixels of the canvas, and one colour control that reports what it had to repair. I have not searched for prior work, so none of this is a claim to be first.

## Checked

| Check | Result |
|---|---|
| Every page of both prototypes, 310 and 131 | All load, no demo fails, no console error |
| Two boundary tests, on source, package.json, lockfile and a real Vite build in a copy of each repository | Pass. In each, six planted violations and a missing build are caught, a plain link passes |
| Parity of shell and layout, 12 pictures per site, demo areas masked | At most 0.002 % of the pixels, no computed style or position differs. The same for the two Vite builds |
| Screenshots | 88, every page type in both products at 1440 and 390 px, light and dark, looked at as contact sheets |
| axe, 56 page runs | No serious finding in the kit. Two in the libraries, listed below |
| 20 random themes on three pages, light and dark | No contrast finding |
| 200 random themes in each engine | All pairs pass after repair |
| Sideways scrolling, 320 to 1920 px | None |
| Layout shift on load | 0 on four pages |
| Dragging the hue, 2 cores, no GPU | 16.7 ms median, 33.4 ms at the 95th percentile |

## Found in the libraries, not changed

- `vanilla-ui`: a `DataTable` that is loading dims its rows to 50 %, which leaves text at 3.3 : 1.
- `vanilla-charts`: the zoom button shows "Reset" but is named "Show all rows", so voice control cannot find it by its visible text.

## Not verified

- Firefox and Safari. Everything ran in Chromium only.
- A real phone, a real touch screen and a screen reader.
- The move into the two repositories: the builds above used copies with the prototype as entry. No page of the old sites was moved, and the repositories' own test suites did not run against it.
- The published npm packages. The prototypes use builds of the repository source, vanilla-ui 0.1.3 (848c09a) and vanilla-charts 0.1.5 (b8dd8d9).
