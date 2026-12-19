# Changelog

All notable changes to `@vemox/vanilla-ui` are recorded here. The project follows [Semantic Versioning](https://semver.org/);
before 1.0.0 a minor version may change the API, and the notes say how.

## 0.1.0 — 2026-12-19

The first public release, on npm and JSR.

### Components

- 300 components in 15 groups: actions, inputs, selection, dates and time, files, data display, developer tools, editors,
  media, navigation, overlays, feedback, layout, content and motion.
- Every component is a function that returns a real DOM element, with `destroy()` and, where it makes sense, `update()`,
  `getValue()` / `setValue()`, validation and an `onChange`-style callback.
- Form components take part in native `<form>` submission and validation.
- `DataTable` with sorting, filters, search, selection, bulk and row actions, column resize, pinning, grouping, a context
  menu, cell-range copy and server mode.
- `RichTextEditor` and `CodeEditor` written from scratch, with allow-list sanitising for pasted and assigned HTML.

### Theming and styling

- Light, dark and "system", plus optional Nord, Midnight, Dracula and Solarized themes. Every colour is a `--vui-*` token.
- `ThemeSwitcher`, `ThemeToggle` and five animated theme transitions on the View Transition API.
- A prebuilt stylesheet (no Tailwind needed in your project, no CSS reset of your page) and one stylesheet per component.

### Package

- One entry per component (`@vemox/vanilla-ui/button`) and a root entry; every entry has its own stylesheet.
- TypeScript declarations generated from the JSDoc.
- Zero runtime dependencies. ES modules only.
- npm releases carry provenance; JSR has the JavaScript and the declarations (the stylesheets come from npm or a CDN).
- Files that ad and tracking blockers refuse by name (`beacon.js`, `cookie-notice.js`) are named so that they still load.

### Documentation

- A documentation site with a live, adjustable preview of every component, its options, events, methods, keyboard and
  accessibility notes, plus guides for installing, theming, configuration and translation.
- 230 complete, runnable examples across 204 component pages (forms with validation, server-side tables, uploads, editors,
  menus, overlays, media and more). The browser test suite drives these same examples.
