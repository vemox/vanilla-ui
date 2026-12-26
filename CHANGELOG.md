# Changelog

All notable changes to `@vemox/vanilla-ui` are recorded here. The project follows [Semantic Versioning](https://semver.org/);
before 1.0.0 a minor version may change the API, and the notes say how.

## 0.1.1 — 2026-12-25

A visual pass over all 300 components in the light and the dark theme, on desktop and phone widths. No API was removed or
renamed.

### Added

- **Theme studio** on the documentation site (`#/studio`): twelve starting points, one brand colour that becomes a light and a
  dark palette, greys, type, corners, size, depth and motion, every `--vui-*` token with what it does, a contrast report that
  repairs what fails, a live preview at real phone, tablet and desktop widths, undo, links to share a theme, import, and
  export as CSS, setup code, Tailwind theme or JSON.
- The documentation site switches between light and dark only; a first visit follows the system setting.
- `Popover({ anchor })`: line the panel up with another element than its trigger.
- `Combobox`, `MultiSelect`, `TagInput`, `MaskedInput` and `OtpInput` follow `size` ("sm", "md", "lg").
- `NotificationCenter` shows an ISO date as "5 minutes ago"; any other text is shown as given.

### Changed

- One chevron, one checkbox and radio geometry, one disabled look and one error edge for every form control. `disabled` now
  covers every control inside a component, and `update({ disabled: false })` gives them back.
- Panels line up with the whole field, edge to edge, and a long option list stops at nine rows and scrolls.
- Highlights inside dialogs, menus and cards are mixed for the surface they sit on, so they stay visible in dark themes.
- Hovering changes colours only; nothing moves or zooms. The coloured side stripes became an even tint and border.
- Narrow layouts for `InboxRow`, `MemberRow`, `ConfirmField`, `Pagination`, `Stepper`, `TransferList`, `MediaPlayer`,
  `VideoPlayer`, `LogViewer` and `EnvironmentVariableEditor`.

### Fixed

- `CodeEditor`: after "Replace all" the focus was lost and Escape no longer closed the search; it now moves to the search field.
- `Rating` broke its last star onto a second line beside other content, and `SegmentedControl` sat 3 px too high beside a button.
- Menus, popovers and tours used the browser's button font and default margins instead of the theme's.
- `SignaturePad` drew blurred lines on high-density screens.
- `RichTextEditor` showed "null" in the tooltip of a tool without a shortcut; its task list uses the kit's checkbox.
- `ConfirmPopover` drew a second box inside its panel.
- `SkeletonTable` was almost invisible in dark themes.
- A panel opened while its button was pressed sat a pixel or two off.
- A `DataTable` without search or menus left an empty strip above the table, and its checkboxes sat above the text line.
- The per-component stylesheets now contain rules that components share through `:is()`.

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
