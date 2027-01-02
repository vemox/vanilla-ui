<div align="center">

<a href="https://vemox.github.io/vanilla-ui/"><img src="https://raw.githubusercontent.com/vemox/.github/main/packages/vanilla-ui/png/banner.png" width="900" alt="Vanilla UI: thoughtful components for the modern web"></a>

# vanilla-ui

**300 UI components that are just functions.**<br>
Call one, get a real DOM element back. No framework, no virtual DOM, no dependencies.

[![npm](https://img.shields.io/npm/v/%40vemox%2Fvanilla-ui?color=1f52e6&label=npm)](https://www.npmjs.com/package/@vemox/vanilla-ui)
[![JSR](https://img.shields.io/jsr/v/%40vemox/vanilla-ui?color=1f52e6&label=jsr)](https://jsr.io/@vemox/vanilla-ui)
[![License: PolyForm Noncommercial or commercial](https://img.shields.io/badge/license-PolyForm--NC%20%2F%20commercial-1f52e6)](LICENSING.md)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=flat&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/p1mo)

[Live docs](https://vemox.github.io/vanilla-ui/) · [Components](https://vemox.github.io/vanilla-ui/#/components/button) · [API reference](docs/API.md) · [Changelog](CHANGELOG.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/gallery-dark.svg">
  <img src="docs/media/gallery-light.svg" width="900" alt="vanilla-ui components: buttons, a stat, a form with input, select and checkbox, switches, a segmented control, radio buttons, a data table, a range calendar, a progress bar, keyboard keys, tabs, a rating, an alert, badges, a tag and an avatar group">
</picture>

</div>

> **Licensing change in 1.0.0.** Vanilla UI is source-available: free for noncommercial use, and commercial use needs a license.
> Versions up to 0.1.3 stay available under Apache 2.0. [What changes for you](LICENSING.md)

## Install

```bash
npm install @vemox/vanilla-ui      # npm
npx jsr add @vemox/vanilla-ui      # JSR
deno add jsr:@vemox/vanilla-ui     # Deno
```

Add the styles once. From npm:

```js
import "@vemox/vanilla-ui/styles.css";
```

JSR ships the JavaScript and its types only, so with JSR load the stylesheet from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@vemox/vanilla-ui@1.0.0/dist/vanilla-ui.css">
```

<details>
<summary>Without a build step</summary>

The package is plain ES modules with no bare imports, so a browser can load it straight from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@vemox/vanilla-ui@1.0.0/dist/vanilla-ui.css">
<script type="module">
  import { Button, toast } from "https://cdn.jsdelivr.net/npm/@vemox/vanilla-ui@1.0.0/dist/index.js";

  document.body.append(Button({ label: "Hello", onClick: () => toast.success("Hi!") }));
</script>
```

</details>

## Use

```js
import { Button, Modal, toast } from "@vemox/vanilla-ui";
import "@vemox/vanilla-ui/styles.css";

const dialog = Modal({ title: "Delete project?", children: "This cannot be undone." });

document.body.append(
  Button({ label: "Delete", variant: "destructive", onClick: () => dialog.open() }),
  dialog,
);
toast.success("Saved");

dialog.destroy(); // when it leaves the page
```

All 300 components work this way: a function, an options object, and an `HTMLElement` you append, move and style like
any other. There is nothing to mount and no render cycle.

### Import only what you use

Every component has its own entry and its own stylesheet:

```js
import { Input } from "@vemox/vanilla-ui/input";
import { Button } from "@vemox/vanilla-ui/button";

import "@vemox/vanilla-ui/styles/base.css";    // tokens, light theme, base styles
import "@vemox/vanilla-ui/input/styles.css";
import "@vemox/vanilla-ui/button/styles.css";
```

Entries are the component name in kebab-case (`data-table`, `date-range-picker`, `video-player`). Helpers live in
`theme`, `config`, `motion`, `forms`, `i18n` and `dom`. The [API reference](docs/API.md) lists the entry of every export.

## API

### Options

`Input(options)`. Every form field takes these; the [docs](https://vemox.github.io/vanilla-ui/) list the rest for each component.

| Option | Effect |
|---|---|
| `label`, `ariaLabel` | Visible label, or the accessible name when there is none. Give every control one |
| `value` / `defaultValue` | Controlled value / starting value the component keeps itself |
| `onChange`, `onInput` | `(value, event) => void` |
| `name` | A native `<form>` submits the value under this name |
| `required`, `rules`, `validateOn` | Validation, on `"blur"` or `"submit"` |
| `description`, `error` | Help text and error text under the field |
| `size` | `"sm"`, `"md"` or `"lg"` |
| `disabled`, `className`, `id` | As on any element |

### Methods

| Method | Effect |
|---|---|
| `destroy()` | Remove listeners, observers, timers and floating panels |
| `update(patch)` | Change options, on components that offer it |
| `getValue()`, `setValue(value)` | Read and set the value. `setValue` never calls your callbacks |
| `reset()`, `focus()` | Back to the default value / move focus to the control |
| `validate()`, `isValid()` | Run the rules and show the message / check without showing it |
| `setError(message)`, `clearError()` | Show your own error, from the server for example |

### Forms

```js
import { EmailInput, Button, validateForm } from "@vemox/vanilla-ui";

const form = document.createElement("form");
form.noValidate = true;
form.append(
  EmailInput({ label: "Email", name: "email", required: true }),
  Button({ label: "Send", type: "submit" }),
);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const { valid, invalid } = validateForm(form);
  if (!valid) return invalid[0].focus();
  fetch("/subscribe", { method: "POST", body: new FormData(form) });
});
document.body.append(form);
```

Validation in the browser helps the person filling in the form. Validate again on the server.

### Data table

```js
import { DataTable } from "@vemox/vanilla-ui/data-table";

document.body.append(DataTable({
  label: "Orders",
  rows: [{ id: 1, ref: "A-100", status: "Open" }],
  columns: [
    { key: "ref", header: "Order", sortable: true, filter: { type: "text" } },
    { key: "status", header: "Status", filter: { type: "select" } },
  ],
  selectable: "multiple",
  bulkActions: [{ label: "Archive", onClick: (ids) => archive(ids) }],
  maxHeight: "24rem",
}));
```

For server data, set `mode: "server"`, pass `total`, and load each page in `onStateChange`.

### Configuration and translation

```js
import { configure } from "@vemox/vanilla-ui/config";

configure({
  components: { defaults: { size: "sm" }, "data-table": { pageSizeOptions: [25, 50] } },
  locale: { locale: "de-DE", messages: { Close: "Schließen" } },
  icons: { baseUrl: "/icons/{icon_name}.svg" },
  theme: { defaultTheme: "system", transition: "circle" },
});
```

The built-in text is English and the English sentence is the key; [docs/MESSAGES.md](docs/MESSAGES.md) lists every one.
Dates and numbers follow each component's `locale`.

### Other exports

| Export | What it is |
|---|---|
| `toast`, `confirm` | Notifications and a promise-based confirm dialog |
| `validateForm`, `resetForm` | Check or reset every field inside a form |
| `initTheme`, `setTheme`, `transitionTheme`, `registerTheme`, `getThemeInitScript` | Themes, below |
| `AppIcon`, `configureIcons`, `registerIcons` | Built-in icons, or your own SVG from your server (allow-list checked, cached) |
| `sanitizeHtml`, `safeUrl` | The allow-list HTML sanitiser and the URL check the components use |

## Themes

Light, dark and system are built in. Nord, Midnight, Dracula and Solarized are one import away.

```js
import { initTheme, setTheme } from "@vemox/vanilla-ui/theme";
import "@vemox/vanilla-ui/themes/nord.css";   // optional

initTheme();         // light, dark or system, remembered across visits
setTheme("dark");
```

<img src="docs/media/themes.svg" width="900" alt="The same buttons, switch and progress bar in the light, dark, Nord, Midnight, Dracula and Solarized themes">

The quickest way to your own look is the [theme studio](https://vemox.github.io/vanilla-ui/#/studio): pick a colour, watch real
screens change, check the contrast and download the CSS. By hand it works like this:

Every colour, radius, shadow and duration is a `--vui-*` custom property, and `data-theme` works on any element. A theme
of your own is one CSS block:

```css
[data-theme="forest"] {
  color-scheme: dark;
  --vui-primary: #4ade80;
  --vui-background: #0c1a12;
  /* every token: see themes/dark.css */
}
```

```js
import { registerTheme } from "@vemox/vanilla-ui/theme";

registerTheme("forest", { label: "Forest" });   // ThemeSwitcher lists it from now on
```

`transitionTheme("dark", { transition: "circle", origin: button })` animates the switch (circle, circle-push, anime-cut,
wipe or fade). On a server-rendered page, put `getThemeInitScript()` in `<head>` to avoid a flash of the wrong theme.
The stylesheet ships no reset and its utility classes carry a `ui:` prefix, so it leaves the rest of your page alone.

## All components

| Group | | Some of them |
|---|--:|---|
| Actions | 18 | `Button`, `IconButton`, `ButtonGroup`, `AsyncButton`, `HoldButton`, `CopyButton`, `SpeedDial`, `ThemeSwitcher`, `QRCode` |
| Inputs | 43 | `Input`, `Textarea`, `PasswordInput`, `NumberInput`, `MaskedInput`, `OTPInput`, `Combobox`, `MultiSelect`, `PhoneInput`, `IBANInput`, `TagInput` |
| Selection | 28 | `Select`, `CountrySelect`, `TreeSelect`, `Cascader`, `Checkbox`, `Switch`, `RadioCards`, `EmojiPicker`, `TransferList` |
| Dates and time | 10 | `Calendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `Scheduler`, `TimezoneSelect` |
| Files | 6 | `FileInput`, `DropZone`, `Uploader` with a pluggable upload adapter, `FileList`, `FilePreview` |
| Data display | 35 | `DataTable`, `TreeTable`, `PivotTable`, `VirtualList`, `Kanban`, `Timeline`, `ChatThread`, `JsonViewer`, `DiffViewer` |
| Developer | 5 | `Terminal`, `LogViewer`, `EnvironmentVariableEditor`, `DataInspector`, `Trace` |
| Editors | 3 | `RichTextEditor`, `CodeEditor`, `CodeBlock` |
| Media | 12 | `AudioPlayer`, `VideoPlayer`, `MediaTimeline`, `ImageCropper`, `MediaGallery`, `CompareSlider` |
| Navigation | 18 | `Tabs`, `Sidebar`, `NavigationMenu`, `Breadcrumbs`, `Pagination`, `Stepper`, `Wizard`, `Menubar` |
| Overlays | 17 | `Modal`, `Drawer`, `BottomSheet`, `Popover`, `Tooltip`, `DropdownMenu`, `ContextMenu`, `CommandPalette`, `Tour` |
| Feedback | 28 | `Toaster` and `toast()`, `Alert`, `Banner`, `Badge`, `ProgressBar`, `Skeleton`, `EmptyState`, `NotificationCenter` |
| Layout | 23 | `AppShell`, `Card`, `Stack`, `Grid`, `SplitPane`, `ScrollArea`, `Masonry`, `Sticky` |
| Content | 39 | `Avatar`, `AppIcon`, `Tag`, `Kbd`, `PricingCard`, `UserCard`, `ChangelogList`, `RelativeTime` |
| Motion | 15 | `Reveal`, `AnimatedNumber`, `Marquee`, `FlipCard`, `SpotlightCard`, `ScrollProgress`, `PerspectiveGrid` |

Each one has a live, adjustable preview in the [docs](https://vemox.github.io/vanilla-ui/), with its options, events,
methods, keyboard behaviour and accessibility notes.

## Good to know

- **Browsers.** Current evergreen browsers. Checked in Chromium; not yet tested in Firefox or Safari.
- **Accessibility.** Native elements first, a keyboard path for every pointer action, visible focus, and
  `prefers-reduced-motion` respected. Every component page passes axe-core in light and dark; no screen-reader testing yet.
- **Security.** Text you pass is inserted as text, never parsed as HTML. `RichTextEditor` sanitises HTML with an
  allow-list; sanitise it again on the server. Addresses that would run script (`javascript:`) are dropped. `Terminal` runs only the commands you register.
- **Server rendering.** Importing the package is safe in Node. Create the components in the browser.
- **TypeScript.** Declarations ship with the package.
- **Size.** About 11 kB of JavaScript and 6 kB of CSS gzipped with `Input` alone; the complete stylesheet is about 58 kB.

## License

Vanilla UI is source-available software by [Vemox](https://vemox.de).

- **Noncommercial use is free** under the [PolyForm Noncommercial License 1.0.0](LICENSE).
- **Commercial use needs a license**: commercial websites, SaaS, paid applications, commercial products, internal business
  applications, client projects and commercial integrations. See [plans and terms](COMMERCIAL.md) and the
  [pricing page](https://vemox.github.io/vanilla-ui/pricing.html).
- Versions up to 0.1.3 were released under Apache 2.0 and [stay available under it](LICENSING.md).

The Vanilla UI logo and banner are brand assets of vemox and are
[not part of either license](https://github.com/vemox/.github/blob/main/LICENSE-MEDIA.md).
