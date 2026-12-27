# Changelog

All notable changes to `@vemox/vanilla-ui` are recorded here. The project follows [Semantic Versioning](https://semver.org/);
before 1.0.0 a minor version may change the API, and the notes say how.

## Unreleased

The documentation site has a new design. The components work and look as before.

### Changed

- The documentation site, its landing page and the theme studio are rebuilt on a design kit made for both libraries of vemox. The
  site wears its own theme; the package keeps its blue. Export the untouched theme from the studio to get the look of the site.
- Addresses of the old site, links from the old theme studio and themes stored in the browser keep working.
- Icons and utilities are guides now. Every component page shows all examples of its component.

### Added

- X-ray on every page of the site: press X, point at something, and see and change the design tokens that paint it.
- Themes can be saved, duplicated and compared in the theme studio.

### Fixed

- The descriptions of many options in the documentation held leftovers of source comments. They are clean, and every option has one.

## 0.1.3 — 2026-12-26

Vanilla UI has its own logo and colour. The components work as before.

### Added

- The Vanilla UI logo on the documentation site, in the browser tab and in the README, and a preview picture for shared links.

### Changed

- The light and the dark theme use the blue of the logo as `--vui-primary` (`#1f52e6` and `#3fa2ff`) and for the focus ring. Before, it
  was indigo. The contrast is the same. To keep indigo, set `--vui-primary: #4f46e5` for light and `#818cf8` for dark in your own CSS.
- The theme studio starts from the new colour and offers Indigo as a starting point in place of Ocean.

## 0.1.2 — 2026-12-26

Robustness: every component was run with missing, wrong and hostile options, and used from the keyboard. No API was removed or
renamed.

### Added

- A changelog page on the documentation site, with a filter by kind of change and links to the components it names.

### Changed

- `Tooltip`, `Popover`, `DropdownMenu`, `ContextMenu`, `Field` and `KbdChord` throw an error that names the missing option. Before,
  they failed with the browser's "Cannot read properties of undefined".

### Fixed

- A dialog that was closed and destroyed in one step left the page unable to scroll. This applies to `Modal`, `AlertDialog`, `Drawer`
  and everything built on them. Destroying an open dialog now also gives the focus back.
- A list option that is `null`, as an API without results returns it, counts as an empty list. About 60 components failed on it, both
  when created and in `update()`.
- An option that is `undefined` keeps its default. Before, `Popover({ placement: undefined })` lost its placement.
- `update()` keeps the keyboard focus on the same control when it redraws the component, for example when `AppBar` opens its menu.
- The focus moves on instead of falling back to the top of the page when a control is disabled or hidden while it is used:
  `NumberStepper` at its limit, `RankingList` at either end, `RetryAction`, `Feed`, `FileList`, `VideoPlayer` and `FullscreenButton`.
- `FilterBuilder` kept every replaced row in memory for as long as it was on the page. The shared event helper no longer holds parts
  that a redraw has replaced.
- `VolumeControl` and `PlaybackRate` bring a value out of range into range; `Skeleton` and `SkeletonTable` limit their number of lines,
  which could freeze the page. `Calendar` ignores a value that is not a date.
- Small text buttons in `ActivityItem`, `FilePreview`, `VersionBadge`, `DataInspector`, `LegalLinks` and `EmptySearch` can be hit within
  24 pixels, without looking different.

### Performance

- `TimezoneSelect` is ready in under 2 ms instead of 22 ms once the offsets of the current quarter hour are known.
- Selecting a row in a `DataTable` with 1,000 visible rows takes 6 ms instead of 10 ms: the headers are measured and redrawn only when
  they change.

### Security

- An address that would run script (`javascript:`, `vbscript:`) is never put into a link, form or frame, whatever the component.
  `List`, `Breadcrumbs`, `NavigationMenu`, `Sidebar`, `BottomNavigation` and others passed it on from their data.

## 0.1.1 — 2026-12-26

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
