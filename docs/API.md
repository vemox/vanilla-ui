# API reference

Generated from the source by `npm run docs`. Do not edit by hand.

## Actions

### Button

```js
function Button(options = {})
```

```text
Button (renders `<a>` when `href` is given, otherwise `<button>`).

Loading keeps the element focusable (aria-disabled + aria-busy) and swallows clicks, including
form submission, so double-submits are impossible. `disabled` uses the native attribute for buttons.

- [options.label] visible text (or pass `children`)
- [options.children] Node/string/array, alternative to `label`
- [options.variant="primary"]
- [options.size="md"]
- [options.type="button"] ignored for links
- [options.href] renders a link button
- [options.disabled]
- [options.loading]
- [options.fullWidth]
- [options.iconStart]
- [options.iconEnd]
- [options.ariaLabel]
- [options.name]
- [options.value]
- [options.id]
- [options.className]
- [options.onClick] not called while disabled/loading
Returns with `update(patch)`, `setLoading(bool)`, `destroy()`
[options]: { label?: string, children?: any, variant?: ButtonVariant, size?: Size, type?: "button"|"submit"|"reset", href?: string, disabled?: boolean, loading?: boolean, fullWidth?: boolean, iconStart?: string|Node, iconEnd?: string|Node, ariaLabel?: string, title?: string, name?: string, value?: string, id?: string, className?: string, iconOnly?: boolean, pressed?: boolean, onClick?: (event: MouseEvent) => void }
```

Import: `import { Button } from "@vemox/vanilla-ui/button"` (or from `"@vemox/vanilla-ui"`).

### IconButton

```js
function IconButton({ icon, label, variant = "ghost", ...rest } = {})
```

```text
Icon-only button. `label` is required: it becomes the accessible name and tooltip.
- options same as Button, plus `icon` (string glyph or Node) and required `label`
options: { icon: string|Node, label: string, variant?: ButtonVariant, size?: Size, type?: "button"|"submit"|"reset", href?: string, disabled?: boolean, loading?: boolean, id?: string, className?: string, onClick?: (event: MouseEvent) => void }
```

Import: `import { IconButton } from "@vemox/vanilla-ui/icon-button"` (or from `"@vemox/vanilla-ui"`).

### ToggleButton

```js
function ToggleButton({ pressed, defaultPressed = false, onChange, variant = "outline", pressedVariant = "subtle", onClick, ...rest } = {})
```

```text
A button that toggles between pressed and not pressed (aria-pressed).
Controlled with `pressed`, uncontrolled with `defaultPressed`. Callback: `onChange(pressed, event)`.
[options]: { label?: string, children?: any, pressed?: boolean, defaultPressed?: boolean, onChange?: (pressed: boolean, event: Event) => void, variant?: ButtonVariant, pressedVariant?: ButtonVariant, size?: Size, disabled?: boolean, iconStart?: string|Node, ariaLabel?: string, className?: string, onClick?: (event: MouseEvent) => void }
```

Import: `import { ToggleButton } from "@vemox/vanilla-ui/toggle-button"` (or from `"@vemox/vanilla-ui"`).

### ButtonGroup

```js
function ButtonGroup({ children, label, orientation = "horizontal", attached = true, className } = {})
```

```text
Group related buttons. Attached groups share borders/corners.
[props]: { children?: any, label?: string, orientation?: "horizontal"|"vertical", attached?: boolean, className?: string }
```

Import: `import { ButtonGroup } from "@vemox/vanilla-ui/button-group"` (or from `"@vemox/vanilla-ui"`).

## Overlays

### Modal

```js
const Modal = (options = {})
```

```text
Modal dialog.
[options]: Object
@param {string} [options.title] heading and accessible name (or give `ariaLabel`) @param {string} [options.description] linked with aria-describedby
@param {any} [options.children] body content (Node, string, array or function) @param {any} [options.footer] footer content, usually buttons
@param {"sm"|"md"|"lg"|"xl"|"full"} [options.size="md"] @param {boolean} [options.closeOnBackdrop=true] @param {boolean} [options.closeOnEscape=true] @param {boolean} [options.showClose=true]
@param {string|HTMLElement|((dialog: HTMLDialogElement) => HTMLElement|null)} [options.initialFocus] what to focus on open (default: an element marked data-autofocus, else the browser default)
@param {() => void} [options.onOpen] @param {(reason: string) => void} [options.onClose] reason: "escape" | "backdrop" | "close-button" | "api" | whatever you pass to close(reason)
@returns wrapper (display: contents) with dialog, body, footer, open(), close(reason?), isOpen(), setContent(), setFooter(), update(patch), destroy().
  If the wrapper is not in the document when open() is called it is appended to <body> (and removed again on destroy()).
```

Import: `import { Modal } from "@vemox/vanilla-ui/modal"` (or from `"@vemox/vanilla-ui"`).

### Drawer

```js
const Drawer = (options = {})
```

```text
Side panel. Same API as Modal plus `side: "right" | "left" | "bottom"` (default "right").
```

Import: `import { Drawer } from "@vemox/vanilla-ui/drawer"` (or from `"@vemox/vanilla-ui"`).

### AlertDialog

```js
const AlertDialog = (options = {})
```

```text
Dialog that demands a decision: role="alertdialog", the backdrop never closes it, no close button; focus the safest action with `data-autofocus`.
Prefer `confirm()` for the common yes/no case.
```

Import: `import { AlertDialog } from "@vemox/vanilla-ui/alert-dialog"` (or from `"@vemox/vanilla-ui"`).

### confirm

```js
function confirm({ title, description, confirmLabel = msg("Confirm"), cancelLabel = msg("Cancel"), destructive = false } = {})
```

```text
Ask a yes/no question. Resolves `true` when confirmed and `false` for cancel, Escape or any other dismissal. The dialog removes itself.
Focus starts on the cancel button (the least destructive choice).
options: { title: string, description?: string, confirmLabel?: string, cancelLabel?: string, destructive?: boolean }
@returns {Promise<boolean>}
```

Import: `import { confirm } from "@vemox/vanilla-ui/alert-dialog"` (or from `"@vemox/vanilla-ui"`).

### Popover

```js
function Popover(options = {})
```

```text
Popover: a trigger element and a floating panel (role=dialog) that is portaled to <body> (or into the open <dialog> that contains the
trigger), positioned beside the trigger and flipped/shifted to stay on screen.

Behaviour: click toggles; Escape closes (through the shared overlay stack, so only the topmost overlay reacts) and focus returns to
the trigger; a press outside closes; Tab out of the panel closes it and continues from the trigger's place in the page (the panel
lives elsewhere in the DOM). Focus moves into the panel on open (`autoFocus`).

options: Object
@param {HTMLElement} options.trigger the element that opens it (gets aria-haspopup, aria-expanded, aria-controls)
@param {any} [options.content] panel content (Node, string, array or function) @param {string} [options.label] accessible name of the panel
@param {string} [options.placement="bottom"] side[-align], e.g. "bottom-start" @param {number} [options.offset=8] @param {boolean} [options.padded=true] false: no padding/max-width, for content that brings its own frame
@param {Element | { getBoundingClientRect(): DOMRect }} [options.anchor] what the panel lines up with, when that is not the trigger (a calendar button inside a field: the field)
@param {boolean} [options.open] controlled @param {boolean} [options.defaultOpen] uncontrolled initial state
@param {boolean} [options.autoFocus=true] move focus into the panel on open @param {boolean} [options.closeOnEscape=true] @param {boolean} [options.closeOnOutsidePress=true]
@param {(open: boolean, reason: string) => void} [options.onOpenChange] reason: "trigger" | "escape" | "outside" | "tab" | "api"
@returns wrapper around the trigger with panel, open(), close(), toggle(), isOpen(), setContent(), update(patch), destroy()
```

Import: `import { Popover } from "@vemox/vanilla-ui/popover"` (or from `"@vemox/vanilla-ui"`).

### Tooltip

```js
function Tooltip(options = {})
```

```text
Tooltip for a trigger element, meeting WCAG 1.4.13 (content on hover or focus):
 - dismissible: Escape hides it without moving focus or pointer,
 - hoverable: the pointer can move from the trigger onto the tooltip without it disappearing,
 - persistent: it stays until the pointer/focus leaves, Escape is pressed or the trigger is activated... nothing else hides it.
It appears on hover (after `delay`) and on keyboard focus (immediately); the trigger gets `aria-describedby`. Tooltips only
supplement a control's own accessible name; they are not shown on touch (no hover) and must not carry essential information.

options: Object
@param {HTMLElement} options.trigger @param {string|Node} options.content @param {string} [options.placement="top"]
@param {number} [options.delay=400] hover show delay (ms) @param {number} [options.hideDelay=120] grace period for moving onto the tooltip (ms)
@returns wrapper around the trigger with tip, show(), hide(), isOpen(), setContent(), destroy()
```

Import: `import { Tooltip } from "@vemox/vanilla-ui/tooltip"` (or from `"@vemox/vanilla-ui"`).

### DropdownMenu

```js
function DropdownMenu(options = {})
```

```text
Dropdown menu opened by a trigger button.
options: Object
@param {HTMLElement} options.trigger @param {MenuItem[]} options.items @param {string} [options.label] accessible name of the menu
@param {string} [options.placement="bottom-start"] @param {(item: MenuItem, event: Event) => void} [options.onSelect] called for every selection, after the item's own onSelect
@param {(open: boolean) => void} [options.onOpenChange]
@returns wrapper around the trigger with panel, open(), close(), isOpen(), update(patch), destroy()
```

Import: `import { DropdownMenu } from "@vemox/vanilla-ui/dropdown-menu"` (or from `"@vemox/vanilla-ui"`).

### OverflowMenu

```js
function OverflowMenu({ items, label = msg("More actions"), size = "md", variant = "ghost", placement = "bottom-end", onSelect } = {})
```

```text
Menu behind a AppIcon({ name: "more" }) icon button, for rows of secondary actions. Options: items, label (default "More actions"), size, variant, placement (default "bottom-end"), onSelect.
[options]: { items?: MenuItem[], label?: string, size?: Size, variant?: ButtonVariant, placement?: string, onSelect?: (item: MenuItem, event: Event) => void }
```

Import: `import { OverflowMenu } from "@vemox/vanilla-ui/overflow-menu"` (or from `"@vemox/vanilla-ui"`).

### SplitButton

```js
function SplitButton({ label, onClick, items, variant = "primary", size = "md", menuLabel = msg("More options"), disabled = false, onSelect } = {})
```

```text
Primary action plus a menu of alternatives. The main button runs `onClick`; the chevron opens the menu.
options: { label: string, onClick?: (event: Event) => void, items: MenuItem[], variant?: string, size?: string, menuLabel?: string, disabled?: boolean, onSelect?: Function }
```

Import: `import { SplitButton } from "@vemox/vanilla-ui/split-button"` (or from `"@vemox/vanilla-ui"`).

### ContextMenu

```js
function ContextMenu(options = {})
```

```text
Context menu for a target element: opens at the pointer on right click, and on the keyboard (ContextMenu key / Shift+F10) next to the element.
The native menu is suppressed only on the target.
options: { target: HTMLElement, items: MenuItem[], label?: string, onSelect?: Function }
@returns wrapper around the target with panel, openAt(x, y), close(), isOpen(), destroy()
```

Import: `import { ContextMenu } from "@vemox/vanilla-ui/context-menu"` (or from `"@vemox/vanilla-ui"`).

## Navigation

### Tabs

```js
function Tabs(options = {})
```

```text
Tabs (WAI-ARIA tabs pattern): role=tablist/tab/tabpanel, roving tabindex, aria-selected/aria-controls/aria-labelledby.
Arrow keys move between tabs (skipping disabled), Home/End jump; with `activation: "automatic"` (default) focus selects,
with "manual" Enter/Space selects. Panel content may be a function: it is called once, the first time the tab is shown.

options: Object
@param {{ id: string, label: string, content?: any, disabled?: boolean }[]} options.tabs ids must be unique strings
@param {string} [options.value] controlled selected id @param {string} [options.defaultValue] uncontrolled (default: first enabled tab)
@param {"horizontal"|"vertical"} [options.orientation="horizontal"] @param {"automatic"|"manual"} [options.activation="automatic"]
@param {string} [options.label] accessible name of the tablist @param {(id: string, event: Event) => void} [options.onChange] @param {string} [options.className]
@returns with getValue(), setValue(id), getPanel(id), update(patch), destroy()
```

Import: `import { Tabs } from "@vemox/vanilla-ui/tabs"` (or from `"@vemox/vanilla-ui"`).

### Accordion

```js
function Accordion(options = {})
```

```text
Accordion: headings containing native buttons (aria-expanded / aria-controls) and region panels (aria-labelledby).
Headers stay in the normal Tab order; Arrow Up/Down, Home and End additionally move between headers. Opening and closing animates
the height unless animations are disabled or the user prefers reduced motion (then it toggles instantly).

options: Object
@param {{ id: string, title: string, content?: any, disabled?: boolean }[]} options.items ids must be unique strings
@param {"single"|"multiple"} [options.type="single"] @param {boolean} [options.collapsible=true] single mode only: allow closing the open item
@param {string[]} [options.value] controlled open ids @param {string[]} [options.defaultValue] uncontrolled open ids
@param {2|3|4|5|6} [options.headingLevel=3] @param {(open: string[], event: Event) => void} [options.onChange] @param {string} [options.className]
@returns with getValue(), setValue(ids), toggle(id), update(patch), destroy()
```

Import: `import { Accordion } from "@vemox/vanilla-ui/accordion"` (or from `"@vemox/vanilla-ui"`).

### Pagination

```js
function Pagination(options = {})
```

```text
Pagination (a <nav> of buttons). The slot count is constant for long ranges so the control never changes width while paging
(see getPageItems). The current page has aria-current="page"; Previous/Next are disabled at the ends. Focus stays on the logical
control when the list re-renders (clicking page 5 keeps focus on page 5's button).

options: Object
@param {number} options.pageCount @param {number} [options.page] controlled @param {number} [options.defaultPage=1] uncontrolled
@param {number} [options.siblings=1] pages shown each side of the current one @param {string} [options.label="Pagination"] @param {boolean} [options.disabled]
@param {(page: number, event: Event) => void} [options.onChange] @param {string} [options.className]
@returns <nav> with getValue(), setValue(page), setPageCount(n), update(patch), destroy()
```

Import: `import { Pagination } from "@vemox/vanilla-ui/pagination"` (or from `"@vemox/vanilla-ui"`).

### DataTable

```js
function DataTable(options = /** @type {any} */ ({}))
```

```text
Data table: single or multi-column sorting, search, operator filters, selection, pagination or virtual scrolling, grouping, tree rows,
detail rows, inline editing, row reordering (pointer, touch, keyboard), column resizing / reordering / pinning / hiding with saved
preferences, context menus, CSV export and copy, loading / empty / error states and screen-reader announcements.

Two modes. "client" (default): give it all `rows`; it filters, searches, sorts and paginates them (see data-table-model.js).
"server": give it only the CURRENT PAGE as `rows` plus `total`; it never filters or sorts locally and reports the requested state through
`onStateChange({ sort, query, filters, page, pageSize })` so you can fetch; use `loading` while you do.

Every piece of state follows the library's convention: `sort`/`query`/`filters`/`page`/`pageSize`/`selectedIds`/`expandedIds`/`rowOrder`
are controlled, `defaultSort`/... are uncontrolled.

Columns can be grouped one level deep: `{ header: "Address", columns: [...] }` puts a spanning header over its columns (resize,
pin and hide still work per column). A column's `aggregate: "sum" | "avg" | "min" | "max" | "count"` adds a footer row with that
summary over every matching row, and the same summary on group rows when `groupBy` is set (empty cells are skipped).
`pinnedRows: { top, bottom }` (row ids) keeps rows above / below the others on every page: they are not sorted, filtered, paged,
selected, reordered or summarised. With cell navigation, Shift+arrows or a pointer drag select a range of cells; Ctrl/Cmd+C copies it
as tab-separated text, and paste writes into the focused editable cell only.

options: Object
@param {(TableColumn|{ header: string, id?: string, columns: TableColumn[] })[]} options.columns
@param {{ top?: (string|number)[], bottom?: (string|number)[] }} [options.pinnedRows]
@param {any[]} options.rows @param {(row: any, index: number) => string|number} [options.getRowId] default: row.id
@param {string} options.label accessible caption of the table
@param {"client"|"server"} [options.mode="client"] @param {number} [options.total] server mode: total number of rows across pages
@param {false|"multiple"|"single"} [options.selectable=false] @param {(row: any) => string} [options.getRowLabel] name used for a row's controls
@param {number[]} [options.pageSizeOptions=[10,25,50]] @param {boolean} [options.searchable=true] @param {string} [options.searchPlaceholder] @param {number} [options.searchDebounce=200]
@param {boolean} [options.multiSort] Shift-click (or the header menu) adds columns to the sort
@param {(row: any) => boolean} [options.predicate] extra client-side filter, e.g. from a FilterBuilder
@param {boolean} [options.reorderable] drag handles; disabled while the table is sorted, filtered or grouped
@param {(string|number)[]} [options.rowOrder] @param {(string|number)[]} [options.defaultRowOrder]
@param {(order: (string|number)[], info: { id: any, from: number, to: number }) => void} [options.onRowOrderChange] save the order here
@param {boolean} [options.resizableColumns] @param {boolean} [options.reorderableColumns] drag a header, or use its menu
@param {boolean} [options.columnToggle=true] the "Columns" popover
@param {string} [options.storageKey] remember column order, widths, visibility, pinning, density and page size in localStorage
@param {{ load(): any, save(view: any): void }} [options.storage] or keep them yourself @param {(view: object) => void} [options.onViewChange]
@param {boolean | { header?: false | Function, row?: false | Function, cell?: false | Function, selection?: false | Function }} [options.contextMenu]
  true for the built-in menus; a function receives (context, defaultItems) and returns the items
@param {boolean} [options.cellNavigation] arrow-key grid navigation (implied by contextMenu and editable columns)
@param {(row: any, key: string, value: any) => any} [options.onCellEdit] return false (or reject) to refuse an edit
@param {string} [options.groupBy] column key to group rows by @param {(row: any) => any[]} [options.getSubRows] makes the rows a tree
@param {(row: any) => any} [options.renderDetail] content of an expandable detail row
@param {(string|number)[]} [options.expandedIds] @param {(string|number)[]} [options.defaultExpandedIds] @param {(ids: any[]) => void} [options.onExpandedChange]
@param {boolean | { rowHeight?: number, overscan?: number }} [options.virtual] render only the rows in view (needs `maxHeight`; replaces pagination)
@param {boolean | { filename?: string }} [options.exportable] "Export" menu: CSV of the matching or selected rows
@param {"compact"|"normal"|"comfortable"} [options.density="normal"] @param {boolean} [options.densityToggle] @param {boolean} [options.striped] @param {boolean} [options.bordered]
@param {(row: any) => string} [options.rowClass] @param {(tr: HTMLTableRowElement, row: any) => void} [options.onRowRender]
@param {string} [options.maxHeight] scroll vertically inside the table with a sticky header
@param {boolean} [options.loading] @param {string|null} [options.error] @param {() => void} [options.onRetry]
@param {string} [options.emptyMessage] @param {string} [options.noResultsMessage] @param {Node | (() => Node)} [options.emptyContent]
@param {(state: object, info: { changed: string }) => void} [options.onStateChange] @param {(ids: any[]) => void} [options.onSelectionChange]
@param {{ label: string, variant?: ButtonVariant, onClick: (ids: any[]) => void }[]} [options.bulkActions] buttons shown while rows are selected
@param {(row: any) => object[]} [options.rowActions] menu items (see DropdownMenu) for each row's "more actions" button
Columns with `filter: { type }` get a control above the table: "select" (options from `filter.options` or the data), "text",
"number" and "date" (with operators), or "text" plus `operators`.
@returns with getState(), setState(patch), getSelectedIds(), setSelectedIds(ids), clearSelection(), getRowOrder(), setRowOrder(ids), moveRow(id, to),
  setReorderable(on), getView(), setView(patch), resetView(), expandAll(), collapseAll(), getCsv(scope), update(patch), refresh(), scroll, destroy()
```

Import: `import { DataTable } from "@vemox/vanilla-ui/data-table"` (or from `"@vemox/vanilla-ui"`).

### getPageItems

```js
function getPageItems(page, pageCount, siblings = 1)
```

```text
Page buttons for a pager, with a CONSTANT number of slots (2 * siblings + 5) so the pager never changes width while you page through:
  near the start  [1, 2, 3, 4, 5, "…", 20]
  in the middle   [1, "…", 9, 10, 11, "…", 20]
  near the end    [1, "…", 16, 17, 18, 19, 20]
An ellipsis never stands for fewer than two pages. With few pages every page is listed.
@param {number} page current page @param {number} pageCount @param {number} [siblings=1] pages shown on each side of the current one
```

Import: `import { getPageItems } from "@vemox/vanilla-ui/data-table"` (or from `"@vemox/vanilla-ui"`).

### tableModel

Namespace of pure functions: see `src/components/data-display/data-table-model.js`.

Import: `import { tableModel } from "@vemox/vanilla-ui/data-table"` (or from `"@vemox/vanilla-ui"`).

### TreeTable

```js
function TreeTable(options)
```

```text
A DataTable over hierarchical rows: rows open and close, sorting applies between siblings and search keeps each match's ancestors.
Takes every DataTable option except `groupBy`, `reorderable` and server mode.
options: Parameters<typeof DataTable>[0] & { getSubRows?: (row: any) => any[] }
```

Import: `import { TreeTable } from "@vemox/vanilla-ui/tree-table"` (or from `"@vemox/vanilla-ui"`).

## Dates

### calendarModel

Namespace of pure functions: see `src/components/dates/calendar-model.js`.

Import: `import { calendarModel } from "@vemox/vanilla-ui/calendar"` (or from `"@vemox/vanilla-ui"`).

### Calendar

```js
function Calendar(options = {})
```

```text
Month calendar (ARIA grid). Single-date or range selection, min/max/disabled dates, localised month and weekday names, and full
keyboard operation: arrows move by day/week, Home/End jump to the start/end of the week, PageUp/PageDown change month
(with Shift: year), Enter/Space select. Disabled dates are skipped by keyboard navigation, never focused. The heading is a live region,
so month changes are announced.

Dates are ISO strings ("YYYY-MM-DD"); all arithmetic is timezone-independent (see calendar-model.js).

- [options.mode="single"]
- [options.value] controlled (a string, or `{ start, end }` in range mode)
- [options.defaultValue] uncontrolled initial value
- [options.min]
- [options.max]
- [options.disabledDates]
- [options.isDateDisabled]
- [options.locale] default: the browser language
- [options.firstDay] 0 = Sunday ... 6 (default: from the locale)
- [options.showOutsideDays=true] show days of neighbouring months (selectable when enabled)
- [options.fixedWeeks=false] always six rows
- [options.captionLayout="label"] dropdown: month and year selects
- [options.bordered=true] false: no border/radius (when placed inside a framed container such as a popover)
- [options.showToday=false] a "Today" button
- [options.minLength]
- [options.maxLength] range length limits (days, inclusive)
- [options.defaultMonth] ISO date or month ("2026-03") shown initially
- [options.label="Calendar"]
- [options.today] ISO date to treat as today (tests)
- [options.onChange] user selections (range: after every pick; `end` is null until the second)
- [options.onMonthChange]
Returns with getValue(), setValue(value), getView(), setView(year, month), focusDate(iso?), update(patch), destroy()
[options]: { mode?: "single"|"range", value?: any, defaultValue?: any, onChange?: (value: any, event?: Event) => void, locale?: string, firstDay?: number, min?: string, max?: string, disabledDates?: string[]|Set<string>, isDateDisabled?: (date: string) => boolean, showOutsideDays?: boolean, fixedWeeks?: boolean, captionLayout?: "label"|"dropdown", showToday?: boolean, label?: string, today?: string, defaultMonth?: string, minLength?: number, maxLength?: number, bordered?: boolean, className?: string }
```

Import: `import { Calendar } from "@vemox/vanilla-ui/calendar"` (or from `"@vemox/vanilla-ui"`).

### DatePicker

```js
function DatePicker(options = {})
```

```text
Date picker: the browser's NATIVE date input (typed entry with localised segments, mobile pickers, correct screen-reader semantics)
plus a button that opens a Calendar in a popover. Choosing a day sets the input and fires the same `input`/`change` events as typing,
so `onInput`/`onChange`, validation, forms and controlled mode behave exactly like DateInput. Typing while the calendar is open updates it.
Same field API as Input (value / defaultValue, getValue, setValue, validate, setError, reset, ...), plus `calendar`, `popover`,
`openCalendar()`, `closeCalendar()`.

- options all DateInput options (label, description, error, name, value, defaultValue, required, disabled, min, max, size, onInput, onChange, ...) plus:
- [options.locale] calendar language (default: the browser's)
- [options.firstDay]
- [options.disabledDates]
- [options.isDateDisabled]
- [options.showToday]
- [options.captionLayout]
- [options.calendarLabel="Choose date"] accessible name of the button and the popover
[options]: InputOptions & { locale?: string, firstDay?: number, disabledDates?: string[]|Set<string>, isDateDisabled?: (date: string) => boolean, showToday?: boolean, captionLayout?: "label"|"dropdown", calendarLabel?: string }
```

Import: `import { DatePicker } from "@vemox/vanilla-ui/date-picker"` (or from `"@vemox/vanilla-ui"`).

### DateRangePicker

```js
function DateRangePicker(options = {})
```

```text
Date range picker: two native date inputs (start, end) and one Calendar popover in range mode. The same value convention as the other
inputs: `value` = controlled, `defaultValue` = uncontrolled, as `{ start, end }` ISO strings (empty string when unset). Selecting in the
calendar fills the inputs (the popover closes when the range is complete); typing updates the calendar. An end before the start is reported
as an error on the end input.

[options]: Object
@param {string} [options.label] group label (legend) @param {string} [options.description] @param {string} [options.startLabel="Start date"] @param {string} [options.endLabel="End date"]
@param {{ start?: string, end?: string }} [options.value] controlled @param {{ start?: string, end?: string }} [options.defaultValue] uncontrolled
@param {string} [options.name] form name prefix: fields are submitted as `${name}-start` and `${name}-end`
@param {string} [options.min] @param {string} [options.max] @param {boolean} [options.required] @param {boolean} [options.disabled]
@param {number} [options.minLength] @param {number} [options.maxLength] range length limits in days (inclusive)
@param {string} [options.locale] @param {number} [options.firstDay] @param {string[]|Set<string>} [options.disabledDates] @param {(date: string) => boolean} [options.isDateDisabled] gets the ISO date
@param {(range: { start: string, end: string }, event: Event) => void} [options.onChange]
@returns with getValue(), setValue(range), reset(), validate(), isValid(), setError(), clearError(), focus(), calendar, update(patch), destroy()
```

Import: `import { DateRangePicker } from "@vemox/vanilla-ui/date-range-picker"` (or from `"@vemox/vanilla-ui"`).

### TimePicker

```js
function TimePicker(options = {})
```

```text
Time picker: a native select of times at a fixed step, labelled in the user's locale (12 or 24 hour). The value is always "HH:MM" (24-hour),
whatever the display. A current value that is not on the step (e.g. "09:10" with a 30 minute step) is kept as an extra option rather than dropped.
Same field API as NativeSelect (value / defaultValue, getValue, validate, ...). For free typing use TimeInput.

- [options] NativeSelect options (label, description, error, name, value, defaultValue, required, disabled, size, onChange, placeholder ...) plus:
- [options.step=30] minutes between options
- [options.min="00:00"]
- [options.max="23:59"]
- [options.locale]
- [options.hour12] force 12 or 24 hour display (default: the locale's)
[options]: FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, step?: number, min?: string, max?: string, locale?: string, hour12?: boolean, onChange?: (value: string, event: Event) => void }
```

Import: `import { TimePicker } from "@vemox/vanilla-ui/time-picker"` (or from `"@vemox/vanilla-ui"`).

### ColorInput

```js
function ColorInput(options = {})
```

```text
Colour input: the browser's native colour control (OS picker, keyboard operable) synced with a typed hex field and optional preset swatches.
The value is always "#rrggbb" in lower case, or "" when unset (a native colour input can never be empty, so this component owns that state).
Typing accepts "#abc", "abc" and "#aabbcc". Presets are toggle buttons named by their colour. Same value convention as the other inputs
(`value` = controlled, `defaultValue` = uncontrolled) and the same field API. Submitted in a plain form as `name` (the hex field).

[options]: Object
@param {string} [options.label] @param {string} [options.description] @param {string} [options.error] @param {string} [options.name]
@param {string} [options.value] @param {string} [options.defaultValue] @param {string[]} [options.presets] @param {boolean} [options.required] @param {boolean} [options.disabled]
@param {(value: string, event: Event) => void} [options.onInput] while picking/typing (valid colours only) @param {(value: string, event: Event) => void} [options.onChange] on commit
@returns with control (the hex text input), picker (the native colour input), getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
```

Import: `import { ColorInput } from "@vemox/vanilla-ui/color-input"` (or from `"@vemox/vanilla-ui"`).

### normalizeHex

```js
function normalizeHex(value)
```

```text
"#abc", "abc", "#AABBCC", "aabbcc" -> "#aabbcc"; anything else -> null.
```

Import: `import { normalizeHex } from "@vemox/vanilla-ui/color-input"` (or from `"@vemox/vanilla-ui"`).

## Files

### createUploadQueue

```js
function createUploadQueue(options = {})
```

```text
Upload queue: holds files, validates them, runs uploads through an adapter with limited concurrency, and notifies subscribers.
Items: `{ id, file, status, loaded, total, fraction, error, result }`.

options: Object
@param {{ upload: Function }} [options.adapter] can be set later with setAdapter()
@param {number} [options.concurrency=2] @param {boolean} [options.autoStart=false] start uploads as soon as files are added (off by default: selecting is not uploading)
@param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {boolean} [options.multiple=true]
@param {boolean} [options.allowDuplicates] @param {object} [options.messages]
```

Import: `import { createUploadQueue } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### validateFiles

```js
function validateFiles(files, existing = [], rules = {})
```

```text
Validate a batch of files against rules. Rules run in a fixed order per file: type, size, duplicate, count.
@param {File[]} files @param {File[]} [existing] files already in the list (duplicates and the count are checked against them)
@param {{ accept?: string|string[], maxSize?: number, minSize?: number, maxFiles?: number, multiple?: boolean, allowDuplicates?: boolean,
  messages?: Partial<Record<"type"|"too-large"|"too-small"|"duplicate"|"too-many", string | ((file: File, rules: object) => string)>> }} [rules]
@returns {{ accepted: File[], rejected: { file: File, code: string, message: string }[] }}
```

Import: `import { validateFiles } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### matchesAccept

```js
function matchesAccept(file, accept)
```

```text
Does a file match an `accept` value? An empty accept matches everything; a file with an EMPTY mime type can only match by extension.
```

Import: `import { matchesAccept } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### parseAccept

```js
function parseAccept(accept)
```

```text
Parse an `accept` value (".png,.jpg,image/*,application/pdf" or an array) into lookup sets.
@returns {{ extensions: Set<string>, mimes: Set<string>, wildcards: Set<string>, empty: boolean }}
```

Import: `import { parseAccept } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### summarizeUploads

```js
function summarize(items)
```

```text
Aggregate view of a list of items. `fraction` is size-weighted over uploads that have started, null when any running upload has no
known total (indeterminate), and 1 when everything finished.
@returns {{ total: number, counts: Record<UploadStatus, number>, fraction: number|null, active: boolean, loaded: number, size: number }}
```

Import: `import { summarizeUploads } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### createXhrAdapter

```js
function createXhrAdapter(options = {})
```

```text
Upload adapter over XMLHttpRequest, the only browser API that reports upload progress. There is NO default URL: files only ever go where you say.

options: Object
@param {string | ((file: File) => string | Promise<string>)} options.url destination; a function lets you sign or vary it per file (e.g. presigned URLs)
@param {string} [options.method="POST"] @param {"form"|"raw"} [options.body="form"] form: multipart/form-data with the file under `fieldName`; raw: the file itself is the request body
  (typical for presigned PUT uploads), sent with its own Content-Type
@param {string} [options.fieldName="file"] @param {Record<string,string> | ((file: File) => Record<string,string>)} [options.fields] extra form fields (form body only)
@param {Record<string,string> | ((file: File) => Record<string,string>)} [options.headers] @param {boolean} [options.withCredentials] @param {number} [options.timeout] ms, 0 = none
@param {(xhr: XMLHttpRequest) => any} [options.parseResponse] default: JSON when the body is JSON, otherwise text
@param {typeof XMLHttpRequest} [options.XMLHttpRequestImpl] for tests
@returns {{ upload(file: File, context: { signal?: AbortSignal, onProgress?: (loaded: number, total?: number) => void }): Promise<any> }}
```

Import: `import { createXhrAdapter } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

### DropZone

```js
function DropZone(options = {})
```

```text
Drop zone: click, keyboard or drag-and-drop file selection. A visually hidden but REAL `<input type="file">` sits inside a `<label>`, so Tab focuses it
(the zone shows the focus ring), Enter/Space open the picker and screen readers get the label natively. Drag highlighting reacts only to drags that
carry files. Results are announced: what was added, and each rejection with its reason (role=alert).

Two ways to use it: standalone (`onFiles(accepted)` receives the files that passed validation) or delegated (`handleFiles(files)` receives the raw
files and returns `{ addedCount, rejected }`, which is how Uploader lets its queue own the rules).

[options]: Object
@param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {boolean} [options.multiple=true]
@param {object} [options.messages] @param {() => File[]} [options.existing] files already held, for duplicate and count rules (standalone mode)
@param {(files: File[]) => void} [options.onFiles] @param {(files: File[]) => { addedCount: number, rejected: { message: string }[] }} [options.handleFiles]
@param {string} [options.label="Drop files here or"] @param {string} [options.browseLabel="browse"] @param {string} [options.hint] @param {boolean} [options.disabled] @param {string} [options.className]
@returns with input, open(), update(patch), destroy()
```

Import: `import { DropZone } from "@vemox/vanilla-ui/drop-zone"` (or from `"@vemox/vanilla-ui"`).

### FileInput

```js
function FileInput(options = {})
```

```text
File input for plain HTML forms: a NATIVE `<input type="file" name>` (so it submits with the form) with a label, description, error and the same
validation rules as the uploader (type, size, count). After validation the input's own `files` is rewritten with the accepted files only, so a rejected pick is
never submitted. Nothing is uploaded: this only selects.

[options]: Object
@param {string} [options.label] @param {string} [options.name] @param {string|string[]} [options.accept] @param {boolean} [options.multiple]
@param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {object} [options.messages]
@param {boolean} [options.required] @param {boolean} [options.disabled] @param {string} [options.description] @param {string} [options.error]
@param {(files: File[]) => void} [options.onChange]
@returns with control, getFiles(), validate(), isValid(), setError(), clearError(), reset(), update(patch), destroy()
```

Import: `import { FileInput } from "@vemox/vanilla-ui/file-input"` (or from `"@vemox/vanilla-ui"`).

### FileList

```js
function FileList(options = {})
```

```text
List of selected/uploading files as cards. Cards are updated IN PLACE (focus and animations survive progress updates), image files get a
thumbnail (an object URL that is revoked when the card goes away), and every button names its file ("Remove report.pdf").

[options]: Object
@param {{ id: string, file: File, status: string, fraction?: number|null, error?: string|null }[]} [options.items]
@param {(item) => void} [options.onRemove] @param {(item) => void} [options.onCancel] @param {(item) => void} [options.onRetry]
@param {boolean} [options.previews=true] @param {string} [options.label="Selected files"] @param {string} [options.className]
@returns with setItems(items), update(patch), destroy()
```

Import: `import { FileList } from "@vemox/vanilla-ui/file-list"` (or from `"@vemox/vanilla-ui"`).

### describeStatus

```js
function describeStatus(item)
```

```text
Human-readable status of an upload item: "Ready to upload", "Waiting…", "Uploading… 42%" (just "Uploading…" while the total is unknown),
"Uploaded", "Failed: <reason>", "Cancelled".
```

Import: `import { describeStatus } from "@vemox/vanilla-ui/file-list"` (or from `"@vemox/vanilla-ui"`).

### Uploader

```js
function Uploader(options = {})
```

```text
Complete uploader: drop zone + file cards + overall progress + actions, driven by an upload queue and YOUR adapter. Selecting files only lists them;
nothing is sent until the user presses "Upload" (or you opt into `autoUpload`). Completions and failures are announced through a live region.

options: Object
@param {{ upload: Function }} options.adapter see upload-model.js; createXhrAdapter({ url }) is a ready-made real transport
@param {string} [options.label="Files"] accessible name of the file list @param {string|string[]} [options.accept] @param {number} [options.maxSize] @param {number} [options.minSize]
@param {number} [options.maxFiles] @param {boolean} [options.multiple=true] @param {object} [options.messages] @param {string} [options.hint]
@param {boolean} [options.autoUpload=false] @param {number} [options.concurrency=2] @param {boolean} [options.previews=true]
@param {(items: any[]) => void} [options.onChange] every queue change @param {(item: any) => void} [options.onSuccess] @param {(item: any) => void} [options.onError]
@returns with queue, dropZone, list, getItems(), start(), clear(), setAdapter(adapter), destroy()
```

Import: `import { Uploader } from "@vemox/vanilla-ui/uploader"` (or from `"@vemox/vanilla-ui"`).

## Inputs

### Input

```js
const Input = (options = {})
```

```text
Text-like input with label, description, error, optional prefix/suffix, clear and counter.

[options]: Object
@param {"text"|"email"|"password"|"search"|"number"|"tel"|"url"|"date"|"time"|"datetime-local"|"month"|"week"} [options.type="text"]
  Date/time types use the browser's native control (localised editing, mobile pickers); `min`/`max` become validation rules.
@param {string} [options.label] visible label (or give `ariaLabel`)
@param {string} [options.description] helper text @param {string} [options.error] initial error message
@param {string} [options.value] controlled value @param {string} [options.defaultValue] uncontrolled initial value
@param {string} [options.name] @param {string} [options.placeholder] @param {string} [options.id]
@param {string} [options.autocomplete] @param {string} [options.inputMode] @param {string} [options.ariaLabel] @param {boolean} [options.hideLabel] @param {string} [options.className]
@param {boolean} [options.required] @param {boolean} [options.disabled] @param {boolean} [options.readOnly]
@param {number} [options.minLength] @param {number} [options.maxLength] @param {number|string} [options.min] @param {number|string} [options.max]
@param {string|RegExp} [options.pattern] string patterns follow HTML semantics (whole-value match)
@param {import("../../core/validation.js").Rule[]} [options.rules] extra validation rules, run after the built-in ones
@param {"blur"|"input"|"submit"} [options.validateOn="blur"] once an error is shown it re-validates on every input
@param {"sm"|"md"|"lg"} [options.size="md"] @param {string|Node} [options.prefix] @param {string|Node} [options.suffix]
@param {boolean} [options.clearable] @param {boolean} [options.showCounter] needs `maxLength`
@param {(value: string, event: Event) => void} [options.onInput] every keystroke
@param {(value: string, event: Event) => void} [options.onChange] on commit (blur/Enter)
@returns root with: control, getValue, getNumber, setValue, reset, validate, isValid, setError, clearError, focus, update, destroy
```

Import: `import { Input } from "@vemox/vanilla-ui/input"` (or from `"@vemox/vanilla-ui"`).

### Textarea

```js
const Textarea = (options = {})
```

```text
Multi-line input. Extra options: `rows`, `autoResize`. Same API as Input.
```

Import: `import { Textarea } from "@vemox/vanilla-ui/textarea"` (or from `"@vemox/vanilla-ui"`).

### EmailInput

```js
const EmailInput = (o = {})
```

```text
Input preset: type=email, email keyboard and autofill; the address format is validated. Takes the same options as Input.
```

Import: `import { EmailInput } from "@vemox/vanilla-ui/email-input"` (or from `"@vemox/vanilla-ui"`).

### PasswordInput

```js
const PasswordInput = (o = {})
```

```text
Input preset: type=password with current-password autofill (pass autocomplete: "new-password" when setting one). Takes the same options as Input.
```

Import: `import { PasswordInput } from "@vemox/vanilla-ui/password-input"` (or from `"@vemox/vanilla-ui"`).

### SearchInput

```js
const SearchInput = (o = {})
```

```text
Input preset: type=search, clearable. Takes the same options as Input.
```

Import: `import { SearchInput } from "@vemox/vanilla-ui/search-input"` (or from `"@vemox/vanilla-ui"`).

### NumberInput

```js
const NumberInput = (o = {})
```

```text
Input preset: type=number with a decimal keyboard; supports min, max and step. Takes the same options as Input.
```

Import: `import { NumberInput } from "@vemox/vanilla-ui/number-input"` (or from `"@vemox/vanilla-ui"`).

### TelInput

```js
const TelInput = (o = {})
```

```text
Input preset: type=tel with phone keyboard and autofill. Takes the same options as Input.
```

Import: `import { TelInput } from "@vemox/vanilla-ui/tel-input"` (or from `"@vemox/vanilla-ui"`).

### UrlInput

```js
const UrlInput = (o = {})
```

```text
Input preset: type=url; the address is validated. Takes the same options as Input.
```

Import: `import { UrlInput } from "@vemox/vanilla-ui/url-input"` (or from `"@vemox/vanilla-ui"`).

### DateInput

```js
const DateInput = (o = {})
```

```text
Native date input (value: "YYYY-MM-DD"). `min`/`max` are ISO dates and also validate typed values.
```

Import: `import { DateInput } from "@vemox/vanilla-ui/date-input"` (or from `"@vemox/vanilla-ui"`).

### TimeInput

```js
const TimeInput = (o = {})
```

```text
Native time input (value: "HH:MM", or "HH:MM:SS" when `step` < 60).
```

Import: `import { TimeInput } from "@vemox/vanilla-ui/time-input"` (or from `"@vemox/vanilla-ui"`).

### DateTimeInput

```js
const DateTimeInput = (o = {})
```

```text
Native date-and-time input (value: "YYYY-MM-DDTHH:MM").
```

Import: `import { DateTimeInput } from "@vemox/vanilla-ui/date-time-input"` (or from `"@vemox/vanilla-ui"`).

### Field

```js
function Field({ control, label, description, error, required, hideLabel, id, className } = {})
```

```text
Wrap any control element with a label, description and error.
props: { control: HTMLElement, label?: string, description?: string, error?: string, required?: boolean, hideLabel?: boolean, id?: string, className?: string }
```

Import: `import { Field } from "@vemox/vanilla-ui/field"` (or from `"@vemox/vanilla-ui"`).

### Slider

```js
function Slider(options = {})
```

```text
Slider: a NATIVE `<input type="range">` (keyboard, touch and form semantics from the browser) restyled with tokens, with a visible, formatted value.
Arrow keys change by `step`, PageUp/PageDown by 10x, Home/End jump to the ends. `value` controls it, `defaultValue` leaves it uncontrolled.

- [options.label] (or `ariaLabel`)
- [options.min=0]
- [options.max=100]
- [options.step=1]
- [options.value] controlled
- [options.defaultValue] uncontrolled (default: min)
- [options.name]
- [options.formatValue] display and aria-valuetext, e.g. (v) => `${v}%`
- [options.showValue=true]
- [options.disabled]
- [options.description]
- [options.onInput] while dragging
- [options.onChange] on release/commit
Returns with control, getValue(): number, setValue(n), reset(), focus(), update(patch), destroy()
[options]: { label?: string, ariaLabel?: string, className?: string, min?: number, max?: number, step?: number, showValue?: boolean, disabled?: boolean, description?: string, value?: number, defaultValue?: number, name?: string, formatValue?: (value: number) => string, onInput?: (value: number, event: Event) => void, onChange?: (value: number, event: Event) => void }
```

Import: `import { Slider } from "@vemox/vanilla-ui/slider"` (or from `"@vemox/vanilla-ui"`).

### RangeSlider

```js
function RangeSlider(options = {})
```

```text
Range slider with two thumbs: two NATIVE range inputs (each keyboard accessible and named "Minimum <label>" / "Maximum <label>") that can never cross;
`minGap` keeps them at least that far apart. Value is `[low, high]`.

- [options] like Slider, plus:
- [options.value] controlled
- [options.defaultValue] uncontrolled (default: [min, max])
- [options.minGap=0]
- [options.names] form names for the two thumbs
- [options.formatRange] display text, default "low – high"
- [options.onInput]
- [options.onChange]
Returns with controls: [low, high], getValue(): [number, number], setValue([lo, hi]), reset(), focus(), update(patch), destroy()
[options]: { label?: string, ariaLabel?: string, className?: string, min?: number, max?: number, step?: number, showValue?: boolean, disabled?: boolean, description?: string, value?: [number, number], defaultValue?: [number, number], minGap?: number, names?: [string, string], formatValue?: (value: number) => string, formatRange?: (low: number, high: number) => string, onInput?: (range: [number, number], event: Event) => void, onChange?: (range: [number, number], event: Event) => void }
```

Import: `import { RangeSlider } from "@vemox/vanilla-ui/range-slider"` (or from `"@vemox/vanilla-ui"`).

### Rating

```js
function Rating(options = {})
```

```text
Star rating. Interactive: a `<fieldset role="radiogroup">` of NATIVE radios (arrow keys, form submission and announcements come from the browser;
each radio is named "3 stars"), with hover preview. Clicking the selected star again (or pressing Delete/Backspace) clears it when `allowClear`.
Read-only: a single `role="img"` named "3.5 out of 5 stars" that can show fractional values.
Value 0 means "no rating". `value` controls it, `defaultValue` leaves it uncontrolled.

- [options.label] (or `ariaLabel`)
- [options.max=5]
- [options.value] controlled
- [options.defaultValue=0] uncontrolled
- [options.readOnly]
- [options.allowClear=true]
- [options.size="md"]
- [options.name]
- [options.disabled]
- [options.onChange]
Returns with getValue(): number, setValue(n), reset(), focus(), update(patch), destroy()
[options]: { label?: string, ariaLabel?: string, max?: number, value?: number, defaultValue?: number, readOnly?: boolean, allowClear?: boolean, size?: Size, name?: string, disabled?: boolean, className?: string, onChange?: (value: number, event: Event) => void }
```

Import: `import { Rating } from "@vemox/vanilla-ui/rating"` (or from `"@vemox/vanilla-ui"`).

## Selection

### Checkbox

```js
const Checkbox = (options = {})
```

```text
Checkbox (native). Callback: `onChange(checked: boolean, event)`.
Options: label, description, error, checked | defaultChecked, indeterminate, value ("on"), name, required,
disabled, size ("sm"|"md"|"lg"), ariaLabel, id, className, onChange, onFocus, onBlur.
Returns the root element with: control, getValue, setValue, reset, validate, isValid, setError, clearError, focus, update, destroy.
```

Import: `import { Checkbox } from "@vemox/vanilla-ui/checkbox"` (or from `"@vemox/vanilla-ui"`).

### Switch

```js
const Switch = (options = {})
```

```text
Switch: same API and semantics as Checkbox, rendered as a toggle with role="switch" (sizes: "sm"|"md").
```

Import: `import { Switch } from "@vemox/vanilla-ui/switch"` (or from `"@vemox/vanilla-ui"`).

### SegmentedControl

```js
function SegmentedControl(options = {})
```

```text
Segmented control: a row of mutually exclusive options. Built from native radio inputs (so arrow keys, form submission and screen-reader
announcements are native) inside a `<fieldset role="radiogroup">`; the selected segment is highlighted with `has-[:checked]`.

options: Object
@param {{ value: string, label: string, disabled?: boolean }[]} options.options values must be unique strings
@param {string|null} [options.value] controlled @param {string|null} [options.defaultValue] uncontrolled @param {string} [options.name]
@param {string} [options.label] group label (or `ariaLabel`) @param {"sm"|"md"|"lg"} [options.size="md"] @param {boolean} [options.fullWidth] @param {boolean} [options.required] @param {boolean} [options.disabled]
@param {string} [options.description] @param {string} [options.error] @param {(value: string, event: Event) => void} [options.onChange]
@returns with getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
```

Import: `import { SegmentedControl } from "@vemox/vanilla-ui/segmented-control"` (or from `"@vemox/vanilla-ui"`).

### CheckboxGroup

```js
function CheckboxGroup(options = {})
```

```text
Checkbox group: several native checkboxes sharing one `name` (so a plain form submits every checked value) in a `<fieldset role="group">`.
Value is an array of strings. `required` means at least one; `minSelected` / `maxSelected` add count rules (maxSelected disables the
unchecked boxes once reached, so the limit can never be exceeded).

options: Object
@param {{ value: string, label: string, description?: string, disabled?: boolean }[]} options.options
@param {string[]} [options.value] controlled @param {string[]} [options.defaultValue] uncontrolled @param {string} [options.name] @param {string} [options.label]
@param {"vertical"|"horizontal"} [options.orientation="vertical"] @param {boolean} [options.required] @param {number} [options.minSelected] @param {number} [options.maxSelected] @param {boolean} [options.disabled]
@param {string} [options.description] @param {string} [options.error] @param {(values: string[], event: Event) => void} [options.onChange]
@returns with getValue(): string[], setValue(values), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
```

Import: `import { CheckboxGroup } from "@vemox/vanilla-ui/checkbox-group"` (or from `"@vemox/vanilla-ui"`).

### RadioGroup

```js
function RadioGroup(options = {})
```

```text
Radio group built from native `<input type="radio">` elements sharing one `name`, so arrow-key
navigation, single selection, label clicks and form submission are all native.
The container is `<fieldset role="radiogroup">` with a `<legend>`.

options: Object
@param {string} [options.label] group label (legend). One of label/ariaLabel is needed.
@param {{ value: string, label: string, description?: string, disabled?: boolean }[]} options.options values must be unique strings
@param {string|null} [options.value] controlled (null = nothing selected) @param {string|null} [options.defaultValue] uncontrolled
@param {string} [options.name] form field name (default: generated)
@param {"vertical"|"horizontal"} [options.orientation="vertical"]
@param {boolean} [options.required] @param {boolean} [options.disabled]
@param {string} [options.description] @param {string} [options.error] @param {string} [options.ariaLabel]
@param {(value: string, event: Event) => void} [options.onChange]
@returns with getValue(), setValue(v), reset(), validate(), isValid(), setError(), clearError(), focus(), update(patch), destroy()
```

Import: `import { RadioGroup } from "@vemox/vanilla-ui/radio-group"` (or from `"@vemox/vanilla-ui"`).

### NativeSelect

```js
function NativeSelect(options = {})
```

```text
Styled native `<select>`: the most robust choice (mobile pickers, form semantics, accessibility for free).
Same API and value semantics as Input (value / defaultValue, getValue, validate, setError, ...).

options: Object
@param {{value: string, label: string, disabled?: boolean}[] | {group: string, options: {value: string, label: string, disabled?: boolean}[]}[]} options.options
@param {string} [options.placeholder] adds a leading empty, unselectable option with this text
@param {string} [options.label] @param {string} [options.description] @param {string} [options.error] @param {string} [options.name]
@param {string} [options.value] controlled @param {string} [options.defaultValue] uncontrolled
@param {boolean} [options.required] @param {boolean} [options.disabled] @param {"sm"|"md"|"lg"} [options.size]
@param {(value: string, event: Event) => void} [options.onChange] @param {"blur"|"submit"} [options.validateOn]
```

Import: `import { NativeSelect } from "@vemox/vanilla-ui/native-select"` (or from `"@vemox/vanilla-ui"`).

### Select

```js
function Select(options = {})
```

```text
Custom select (ARIA select-only combobox + listbox). Prefer NativeSelect unless you need custom option rendering.
Focus stays on the trigger; `aria-activedescendant` follows the highlighted option. A hidden input carries
`name`/value so plain `<form>` submission works. The list is portaled (works inside modals) and flips/shifts.

Keys: closed - Down/Up/Enter/Space open; typing selects a matching option. Open - Down/Up/Home/End move, Enter/Space
choose, Escape closes, Tab chooses the highlighted option then moves on (APG), typing jumps.
Same options (including `{ group, options }` groups) and API as NativeSelect; single selection.
```

Import: `import { Select } from "@vemox/vanilla-ui/select"` (or from `"@vemox/vanilla-ui"`).

## Layout

### Card

```js
function Card({ title, description, headingLevel = 3, children, footer, padded = true, interactive = false, className } = {})
```

```text
Card container.
@param {{ title?: string, description?: string, headingLevel?: 2|3|4|5|6, children?: any, footer?: any, padded?: boolean,
  interactive?: boolean, className?: string }} [props]
  `children` may be a Node, string, or array of those. `card.body` is the content element.
```

Import: `import { Card } from "@vemox/vanilla-ui/card"` (or from `"@vemox/vanilla-ui"`).

## Feedback

### Alert

```js
function Alert({ variant = "info", title, description, dismissible = false, onDismiss, className } = {})
```

```text
Inline alert. Errors and warnings use role="alert" (assertive); info/success use role="status" (polite).
@param {{ variant?: "info"|"success"|"warning"|"error", title?: string, description?: string|Node, dismissible?: boolean,
  onDismiss?: () => void, className?: string }} [props]
```

Import: `import { Alert } from "@vemox/vanilla-ui/alert"` (or from `"@vemox/vanilla-ui"`).

### Badge

```js
function Badge({ label = "", variant = "neutral", size = "md", dot = false, className } = {})
```

```text
Small status label.
[props]: { label?: string, variant?: "neutral"|"primary"|"success"|"warning"|"error"|"info", size?: "sm"|"md", dot?: boolean, className?: string }
```

Import: `import { Badge } from "@vemox/vanilla-ui/badge"` (or from `"@vemox/vanilla-ui"`).

### StatusIndicator

```js
function StatusIndicator({ status = "neutral", label, className } = {})
```

```text
Status indicator: a coloured dot with a text label (colour is never the only signal).
[options]: { status?: "neutral"|"success"|"warning"|"error"|"info", label?: string, className?: string }
```

Import: `import { StatusIndicator } from "@vemox/vanilla-ui/status-indicator"` (or from `"@vemox/vanilla-ui"`).

### Spinner

```js
function Spinner({ size = "md", label = msg("Loading"), decorative = false, className } = {})
```

```text
Circular spinner.
[props]: { size?: "sm"|"md"|"lg", label?: string, decorative?: boolean, className?: string }
  `decorative: true` hides it from assistive tech (use when nearby text already says "Loading").
```

Import: `import { Spinner } from "@vemox/vanilla-ui/spinner"` (or from `"@vemox/vanilla-ui"`).

### Toaster

```js
function Toaster(options = {})
```

```text
Toast container. Each toast is its own live region (role="alert" for errors and warnings, role="status" otherwise), so assistive
technology announces it; toasts pause their timer while hovered or while focus is inside them, then continue with the REMAINING time.
At most `max` toasts are visible; the rest wait in a queue. The stack animates with animateChildren (reduced motion respected).

[options]: Object
@param {"top-right"|"top-left"|"top-center"|"bottom-right"|"bottom-left"|"bottom-center"} [options.position="bottom-right"]
@param {number} [options.max=4] visible toasts @param {number} [options.duration=5000] default auto-dismiss in ms (0 = stay until dismissed)
@param {string} [options.label="Notifications"] accessible name of the region @param {HTMLElement} [options.container=document.body] where the toaster mounts
@returns with show(toast), update(id, patch), dismiss(id), clear(), getToasts(), destroy().
  show({ title, description, variant, duration, action: { label, onClick }, dismissible, id }) returns the toast id.
```

Import: `import { Toaster } from "@vemox/vanilla-ui/toaster"` (or from `"@vemox/vanilla-ui"`).

### toast

```js
function toast(options)
```

```text
Show a toast through a shared Toaster (created on first use, bottom-right). Returns the toast id.
`toast.success(title, options?)`, `toast.error`, `toast.warning`, `toast.info` set the variant; `toast.dismiss(id)`, `toast.clear()`.
options: { title?: string, description?: string, variant?: "info"|"success"|"warning"|"error", duration?: number, action?: { label: string, onClick?: Function }, dismissible?: boolean }
```

Import: `import { toast } from "@vemox/vanilla-ui/toaster"` (or from `"@vemox/vanilla-ui"`).

### ProgressBar

```js
function ProgressBar(options = {})
```

```text
Progress bar (role="progressbar"). With a numeric `value` it reports aria-valuenow; with `indeterminate: true` (or no value)
it omits aria-valuenow, which is how assistive technology is told that the amount is unknown: no percentage is invented.

@param {{ value?: number|null, max?: number, label?: string, labelledby?: string, showValue?: boolean, indeterminate?: boolean, size?: "sm"|"md"|"lg",
  variant?: "primary"|"success"|"error"|"warning", className?: string }} [options]
  `label` is the accessible name (or use `labelledby`).
@returns with track, setValue(value | null), update(patch), destroy()
```

Import: `import { ProgressBar } from "@vemox/vanilla-ui/progress-bar"` (or from `"@vemox/vanilla-ui"`).

## Theming

### registerTheme

```js
function registerTheme(name, details = {})
```

```text
Make a theme name available. Its look comes from CSS loaded separately; nothing is generated.
Registering a name again updates its label, category and order.
@param {string} name lower-case letters, digits and hyphens, starting with a letter
@param {{ label?: string, category?: string, order?: number }} [details] for menus only; never appearance
@returns {ThemeInfo}
```

Import: `import { registerTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### unregisterTheme

```js
function unregisterTheme(name)
```

```text
Forget a name registered by the application. If it is selected, the configured default theme is selected instead.
name: string
@returns {boolean} whether the name was registered
```

Import: `import { unregisterTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### hasTheme

```js
const hasTheme = (name)
```

```text
@param {string} name
```

Import: `import { hasTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### getThemes

```js
function getThemes()
```

```text
Every selectable theme in menu order: built-ins first, then registered themes by `order`, then registration. @returns {ThemeInfo[]}
```

Import: `import { getThemes } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### getThemeInfo

```js
function getThemeInfo(name)
```

```text
@param {string} name @returns {ThemeInfo|undefined}
```

Import: `import { getThemeInfo } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### isThemeInstalled

```js
function isThemeInstalled(name)
```

```text
Whether a stylesheet in the document defines the theme. Light is always available (it is the fallback in the base
tokens). Returns null when a stylesheet cannot be read (another origin) and none of the readable ones mentions the theme.
name: string
@returns {boolean|null}
```

Import: `import { isThemeInstalled } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### onThemesChange

```js
function onThemesChange(fn)
```

```text
Be told when themes are registered or unregistered. Returns a function that stops listening.
```

Import: `import { onThemesChange } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### previewTheme

```js
function previewTheme(name)
```

```text
Show a theme without selecting it: nothing is stored and `getTheme().mode` stays the same.
Finish with commitThemePreview() or cancelThemePreview(); setTheme() also ends it.
name: string
```

Import: `import { previewTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### cancelThemePreview

```js
function cancelThemePreview()
```

```text
Go back to the selected theme; removes every preview attribute.
```

Import: `import { cancelThemePreview } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### commitThemePreview

```js
function commitThemePreview()
```

```text
Select the previewed theme (and store it). Without a preview nothing changes.
```

Import: `import { commitThemePreview } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### getThemePreview

```js
const getThemePreview = ()
```

```text
@returns {string|null} the theme being previewed
```

Import: `import { getThemePreview } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### createTheme

```js
function createTheme(name, { label, colors, vars } = {})
```

```text
Removed: themes are no longer defined in JavaScript. Write the theme in CSS and call `registerTheme(name)`.
Kept so old calls fail with instructions; a call with only `label` still works.
@deprecated
[definition]: string} name @param {{ label?: string, base?: string, colors?: object, vars?: object }
```

Import: `import { createTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### setTheme

```js
function setTheme(name, { persist: save = true } = {})
```

```text
Select a theme: "light", "dark", "system" or a registered name. Ends a preview. The selection (not the resolved theme)
is stored, so "system" stays "system".
name: string
@param {{ persist?: boolean }} [options] `persist: false` changes the page without storing the choice
```

Import: `import { setTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### getTheme

```js
function getTheme()
```

```text
The current selection and what it resolved to.
@returns {{ preference: string, mode: string, name: string, theme: string, resolved: string, base: "light"|"dark", scheme: "light"|"dark", previewing: string|null }}
  `mode`/`preference`: what was selected; `theme`/`name`/`resolved`: the CSS theme in use; `scheme`/`base`: its colour scheme
```

Import: `import { getTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### initTheme

```js
function initTheme({ defaultTheme, persistence, storageKey: key, target, storage } = {})
```

```text
Initialise theming: read the stored selection, apply it and follow the system setting while "system" is selected.
Options not given come from `configure({ theme })`.
@param {{ defaultTheme?: string, persistence?: "localStorage"|"none"|{ load(): string|null|undefined, save(name: string): void },
  storageKey?: string, target?: HTMLElement, storage?: Storage|null|{ getItem(k: string): string|null, setItem(k: string, v: string): void } }} [options]
  `storage` is the older way to choose a store (`null` = do not store).
```

Import: `import { initTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### onThemeChange

```js
function onThemeChange(fn)
```

```text
Subscribe to theme changes (selection, previews and system changes). Returns an unsubscribe function.
```

Import: `import { onThemeChange } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### listThemes

```js
function listThemes()
```

```text
Names of every selectable theme, in menu order.
```

Import: `import { listThemes } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### getThemeInitScript

```js
function getThemeInitScript({ defaultTheme = "system", storageKey: key = "vui-theme" } = {})
```

```text
Inline-script source that applies the stored selection before first paint (prevents a flash of the wrong theme).
Put `<script>${getThemeInitScript()}</script>` in <head>. It only sets attributes; the look comes from your CSS.
```

Import: `import { getThemeInitScript } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### contrastingColor

```js
function contrastingColor(color)
```

```text
Pick black/white text for a #rgb/#rrggbb background (WCAG relative luminance). Returns null for other formats.
```

Import: `import { contrastingColor } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

## Configuration

### configure

```js
function configure(patch)
```

```text
Change the global configuration. Settings merge with earlier calls; objects merge key by key.
patch: Partial<{ [K in keyof VuiConfig]: Partial<VuiConfig[K]> }>
@returns {Readonly<VuiConfig>} the configuration now in effect
```

Import: `import { configure } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### getConfig

```js
function getConfig(section)
```

```text
The configuration in effect: inside `scope.run()` the scope's, otherwise the global one. Returns a frozen copy.
@template {keyof VuiConfig} K
[section]: K
@returns {any}
```

Import: `import { getConfig } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### resetConfig

```js
function resetConfig(section)
```

```text
Back to the defaults (also removes what configure() set on the root element).
@param {keyof VuiConfig} [section] reset only this section
```

Import: `import { resetConfig } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### onConfigChange

```js
function onConfigChange(fn)
```

```text
Be told when the configuration changes. Returns a function that stops listening.
fn: (change: { sections: string[], scope: ConfigScope|null }) => void
```

Import: `import { onConfigChange } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### createConfigScope

```js
function createConfigScope(patch = {}, parent)
```

```text
A configuration for one part of an application. It inherits the global configuration (live) and overrides parts of it.
Components read their defaults when they are created, so create them inside `scope.run(() => ...)`.
`motion` and `theme` belong to the whole document and cannot be scoped.
[patch]: object
[parent]: ConfigScope
@returns {ConfigScope}
```

Import: `import { createConfigScope } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### resolveOptions

```js
function resolveOptions(name, options, accepted = [])
```

```text
The options a component receives: global defaults it accepts, then its component section, then the instance options.
Instance options that are `undefined` do not hide a configured default.
@param {string} name component name (any case)
[options]: Record<string, unknown>
@param {readonly string[]} [accepted] option names the component documents; global defaults apply only to these
```

Import: `import { resolveOptions } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

### withConfig

```js
function withConfig(name, component, accepted = [])
```

```text
Wrap a component so it receives configured defaults. The public entry points use this; the wrapped function keeps its
name and static members. Calls whose first argument is not an options object (a string, a node) are passed through.
@template {(...args: any[]) => any} F
[accepted]: string} name @param {F} component @param {readonly string[]
@returns {F}
```

Import: `import { withConfig } from "@vemox/vanilla-ui/config"` (or from `"@vemox/vanilla-ui"`).

## Animation

### animateChildren

```js
function animateChildren(parent, options = {})
```

```text
Animate additions and moves of `parent`'s direct children. Idempotent per parent.
parent: HTMLElement
[options]: { duration?: number, easing?: string, enabled?: boolean }
@returns {{ enable(): void, disable(): void, isEnabled(): boolean, destroy(): void }} `destroy()` stops observing the parent
```

Import: `import { animateChildren } from "@vemox/vanilla-ui/motion"` (or from `"@vemox/vanilla-ui"`).

### setAnimationsEnabled

```js
function setAnimationsEnabled(enabled)
```

```text
Enable or disable animation everywhere; the same as `configure({ motion: { enabled } })`. (existing and future parents).
```

Import: `import { setAnimationsEnabled } from "@vemox/vanilla-ui/motion"` (or from `"@vemox/vanilla-ui"`).

### areAnimationsEnabled

```js
const areAnimationsEnabled = ()
```

```text
@returns {boolean} false when switched off globally or the user prefers reduced motion
```

Import: `import { areAnimationsEnabled } from "@vemox/vanilla-ui/motion"` (or from `"@vemox/vanilla-ui"`).

### configureAnimations

```js
function configureAnimations(options = {})
```

```text
Change defaults used for parents registered afterwards.
```

Import: `import { configureAnimations } from "@vemox/vanilla-ui/motion"` (or from `"@vemox/vanilla-ui"`).

## Forms and validation

### validateForm

```js
function validateForm(formOrRoot)
```

```text
Validate every component inside a form that exposes `validate()`.
Returns the invalid components so callers can build an error summary or focus the first.
Components are validated in DOM order; all are validated (no early exit) so every error shows.
formOrRoot: HTMLElement
@returns {{ valid: boolean, invalid: HTMLElement[] }}
```

Import: `import { validateForm } from "@vemox/vanilla-ui/forms"` (or from `"@vemox/vanilla-ui"`).

### resetForm

```js
function resetForm(formOrRoot)
```

```text
Reset every component inside a form that exposes `reset()`.
```

Import: `import { resetForm } from "@vemox/vanilla-ui/forms"` (or from `"@vemox/vanilla-ui"`).

### createValueState

```js
function createValueState({ value, defaultValue, fallback })
```

```text
Controlled/uncontrolled convention (identical for every input component):
 - pass `value`        -> controlled: user input never changes the displayed value by itself;
                         the app must call `setValue()` (typically inside onInput/onChange).
 - pass `defaultValue` -> uncontrolled: the component owns the value.
The mode is fixed at creation. `setValue()` always works in both modes.
```

Import: `import { createValueState } from "@vemox/vanilla-ui/forms"` (or from `"@vemox/vanilla-ui"`).

### msg

```js
function msg(english, vars)
```

```text
@param {string} english @param {Record<string, unknown>} [vars]
```

Import: `import { msg } from "@vemox/vanilla-ui/i18n"` (or from `"@vemox/vanilla-ui"`).

### setMessages

```js
function setMessages(table = {})
```

```text
Replace the translation table (`setMessages()` with no argument returns to English).
```

Import: `import { setMessages } from "@vemox/vanilla-ui/i18n"` (or from `"@vemox/vanilla-ui"`).

### validators

Namespace of pure functions: see `src/core/validation.js`.

Import: `import { validators } from "@vemox/vanilla-ui/forms"` (or from `"@vemox/vanilla-ui"`).

### validate

```js
function validate(value, rules = [], ctx)
```

```text
Run rules in order and return the first error message, or null.
A rule that throws is reported as a failure with the thrown message, never ignored.
[ctx]: unknown} value @param {Rule[]} rules @param {object
@returns {string | null}
```

Import: `import { validate } from "@vemox/vanilla-ui/forms"` (or from `"@vemox/vanilla-ui"`).

## Focus / overlay / positioning helpers

### getTabbable

```js
function getTabbable(root)
```

```text
Elements inside `root` that Tab can reach, in DOM order. @param {Element} root @returns {HTMLElement[]}
```

Import: `import { getTabbable } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### trapFocus

```js
function trapFocus(container, disposer)
```

```text
Keep Tab/Shift+Tab inside `container` and pull stray focus back in.
(Native <dialog>.showModal() already does this; use it for non-dialog surfaces.)
disposer: HTMLElement} container @param {import("./lifecycle.js").Disposer
@returns {() => void} release
```

Import: `import { trapFocus } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### rememberFocus

```js
function rememberFocus()
```

```text
Remember the focused element now; `restore()` returns focus to it if it is still in the document.
```

Import: `import { rememberFocus } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### focusAdjacent

```js
function focusAdjacent(from, backwards = false, skip)
```

```text
Move focus to the next (or previous) tabbable element after `from` in document order, ignoring anything inside `skip`.
Used when a portaled popup closes on Tab: focus should continue from the trigger's place in the page, not from the end of <body>.
[skip]: Element} from @param {boolean} [backwards] @param {Element
```

Import: `import { focusAdjacent } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### rovingTabindex

```js
function rovingTabindex(container, { selector, orientation: orientationOption = "horizontal", loop = true, manageTabindex = true, onMove }, disposer)
```

```text
Roving tabindex (WAI-ARIA composite widgets: tabs, toolbars, menus).
Exactly one item has tabindex=0; arrows/Home/End move focus (and optionally call `onMove`).
Disabled items (aria-disabled="true" or :disabled) are skipped.
container: HTMLElement
opts: Object
@param {string} opts.selector items, relative to container
@param {"horizontal"|"vertical"|"both"|(() => "horizontal"|"vertical"|"both")} [opts.orientation="horizontal"] a function is re-read on every key press
@param {boolean} [opts.loop=true]
@param {boolean} [opts.manageTabindex=true] set false to keep every item in the normal Tab order (e.g. accordion headers)
@param {(item: HTMLElement, event: KeyboardEvent) => void} [opts.onMove] called after focus moved
disposer: import("./lifecycle.js").Disposer
@returns {{ setActive(item: HTMLElement): void, items(): HTMLElement[] }}
```

Import: `import { rovingTabindex } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### lockScroll

```js
function lockScroll()
```

```text
Prevent page scrolling (reference counted, compensates for the scrollbar width). Returns an idempotent unlock.
```

Import: `import { lockScroll } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### isScrollLocked

```js
const isScrollLocked = ()
```

```text
@returns {boolean} true while at least one lockScroll() is active
```

Import: `import { isScrollLocked } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### onOutsidePress

```js
function onOutsidePress(elements, handler, disposer)
```

```text
Call `handler` when a pointer press lands outside every element in `elements()`.
Uses the capture phase on `pointerdown`, so it still fires if inner code stops propagation.
@param {() => (Element|null|undefined)[]} elements evaluated at press time (so portaled/updated nodes are included)
handler: (event: PointerEvent) => void
disposer: Disposer
```

Import: `import { onOutsidePress } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### computePosition

```js
function computePosition(anchor, size, { placement = "bottom", offset = 8, padding = 8, flip = true, shift = true, viewport = { width: window.innerWidth, height: window.innerHeight } } = {})
```

```text
Pure geometry. Coordinates are viewport (fixed-position) pixels.
anchor: {left:number, top:number, right:number, bottom:number, width:number, height:number}
@param {{width:number, height:number}} size floating element size
[options]: Object
@param {string} [options.placement="bottom"] side[-align]: top|bottom|left|right, optional start|end (default centred)
@param {number} [options.offset=8] @param {number} [options.padding=8] @param {boolean} [options.flip=true] @param {boolean} [options.shift=true]
@param {{width:number, height:number}} [options.viewport]
@returns {{ x: number, y: number, placement: string, maxHeight: number, maxWidth: number }}
```

Import: `import { computePosition } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### createFloating

```js
function createFloating({ anchor, floating, placement = "bottom", offset = 8, padding = 8, matchWidth = false, constrainHeight = false, portalContext, boundary })
```

```text
Show/hide a floating element anchored to an element (or any `{ getBoundingClientRect() }`, e.g. a pointer position).
The element is portaled (see getPortalRoot), positioned with `position: fixed`, kept in place on scroll/resize,
and tagged with `data-placement`. All listeners exist only while it is shown.

@param {{ anchor: Element | { getBoundingClientRect(): DOMRect }, floating: HTMLElement, placement?: string, offset?: number, padding?: number,
  matchWidth?: boolean, constrainHeight?: boolean, portalContext?: Element, boundary?: Element | (() => DOMRect) }} options
  `portalContext`: element used to choose the portal root when `anchor` is virtual (defaults to `anchor`).
  `boundary`: flip and shift inside this box (intersected with the viewport) instead of the whole viewport, e.g. so a
  bar above a selection flips below it rather than cover a toolbar above the text.
@returns {{ show(): void, hide(): void, update(): void, isShown(): boolean, destroy(): void }}
```

Import: `import { createFloating } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### createReconciler

```js
function createReconciler(parent, { animation = null } = {})
```

```text
Keyed list reconciliation for animated containers (see animation/animate-children.js).

`reconcile(desired)` makes the container's children equal `desired` (an ordered array of elements you built or reused) with
the fewest DOM moves, so the animator sees real adds, moves and removals. Focus inside a reused element that had to MOVE is
restored afterwards (a DOM move blurs the element).


parent: HTMLElement
[options]: { animation?: { enable(): void, disable(): void } | null }
  `animation` is the controller returned by animateChildren(parent) (omit when the parent is not animated).
@returns {{ reconcile(desired: HTMLElement[]): void, destroy(): void }}
```

Import: `import { createReconciler } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### debounce

```js
function debounce(fn, ms)
```

```text
Debounce with `cancel()` and `flush()`. With `ms <= 0` the function runs synchronously (no timer).
@template {(...args: any[]) => void} F
ms: F} fn @param {number
@returns {F & { cancel(): void, flush(): void }}
```

Import: `import { debounce } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### clamp

```js
const clamp = (n, lo, hi)
```

```text
Clamp `n` into [lo, hi].
```

Import: `import { clamp } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### formatFileSize

```js
function formatFileSize(bytes)
```

```text
Format a byte count: 1536 -> "1.5 KB".
```

Import: `import { formatFileSize } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

## DOM helpers (for building custom components)

### h

```js
function h(tag, props = {}, ...children)
```

```text
Create an HTML element.
@template {string} K
children: K} tag @param {Object} [props] @param {...any
@returns {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement}
```

Import: `import { h } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### svg

```js
function svg(tag, props = {}, ...children)
```

```text
Create an SVG element (namespaced).
```

Import: `import { svg } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### cx

```js
function cx(...parts)
```

```text
Compose class names from strings, arrays and `{ name: condition }` objects.
parts: ...(string|false|null|undefined|Array|Object<string, any>)
@returns {string}
```

Import: `import { cx } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### uid

```js
function uid(prefix = "vui")
```

```text
Generate a document-unique id. @param {string} [prefix]
```

Import: `import { uid } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### Disposer

```js
class Disposer
```

```text
Cleanup management. Every component that registers global listeners/observers owns a Disposer.
```

Import: `import { Disposer } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

### defineComponent

```js
function defineComponent(root, name, disposer, api = {})
```

```text
Finish a component: tag the root, attach its public API and `destroy()`.
Public API names must not shadow native HTMLElement members except `focus`.
Property descriptors are copied (not values), so getters in `api` stay live.
@template {Element} T
@template {object} A
[api]: T} root @param {string} name @param {Disposer} disposer @param {A
@returns {T & A & { destroy(): void, readonly destroyed: boolean }}
```

Import: `import { defineComponent } from "@vemox/vanilla-ui/dom"` (or from `"@vemox/vanilla-ui"`).

## Combobox family and specialised inputs

### Combobox

```js
const Combobox = (options = {})
```

```text
Editable combobox with filtering (a searchable select). The value is the chosen option's `value` ("" = none).
- [options.options] static options
- [options.loadOptions] async options; stale requests are aborted
- [options.label]
- [options.name]
- [options.value]
- [options.defaultValue]
- [options.required]
- [options.disabled]
- [options.onChange]
[options]: FieldOptions & { options?: Option[], loadOptions?: (query: string, ctx: { signal: AbortSignal }) => Promise<Option[]>, placeholder?: string, debounce?: number, emptyText?: string, loadingText?: string, errorText?: string, value?: string, defaultValue?: string, onChange?: (value: string, event: Event) => void }
```

Import: `import { Combobox } from "@vemox/vanilla-ui/combobox"` (or from `"@vemox/vanilla-ui"`).

### MultiSelect

```js
const MultiSelect = (options = {})
```

```text
Like Combobox, but the value is an array shown as removable chips. Backspace in the empty input removes the last one.
[options]: FieldOptions & { options?: Option[], loadOptions?: (query: string, ctx: { signal: AbortSignal }) => Promise<Option[]>, placeholder?: string, debounce?: number, emptyText?: string, loadingText?: string, errorText?: string, value?: string[], defaultValue?: string[], onChange?: (value: string[], event: Event) => void }
```

Import: `import { MultiSelect } from "@vemox/vanilla-ui/multi-select"` (or from `"@vemox/vanilla-ui"`).

### TagInput

```js
function TagInput(options = {})
```

```text
Free-text tags. Enter or comma adds, pasting a list splits it, Backspace removes the last one. Duplicates are ignored case-insensitively.
- [options.validateTag] return a message to reject a tag
- [options.maxTags] plus the usual label / name / value / defaultValue / required / onChange
[options]: FieldOptions & { value?: string[], defaultValue?: string[], placeholder?: string, maxTags?: number, validateTag?: (tag: string, tags: string[]) => string|null, onChange?: (value: string[], event: Event) => void }
```

Import: `import { TagInput } from "@vemox/vanilla-ui/tag-input"` (or from `"@vemox/vanilla-ui"`).

### InlineEdit

```js
function InlineEdit(options = {})
```

```text
Text that turns into an input. Enter saves, Escape cancels. `onSave` may return a promise; if it rejects the editor stays open and shows the error.
- options label (required), value, placeholder, onSave(next), required
options: { label: string, value?: string, placeholder?: string, required?: boolean, id?: string, className?: string, onSave?: (value: string) => unknown }
```

Import: `import { InlineEdit } from "@vemox/vanilla-ui/inline-edit"` (or from `"@vemox/vanilla-ui"`).

### MaskedInput

```js
function MaskedInput(options = {})
```

```text
Text input that formats while typing. The value is the formatted text; `getRawValue()` returns only the typed characters.
An incomplete entry is invalid. - options `mask` (see applyMask) plus the usual input options
options: InputOptions & { mask: string, incompleteMessage?: string }
```

Import: `import { MaskedInput } from "@vemox/vanilla-ui/masked-input"` (or from `"@vemox/vanilla-ui"`).

### applyMask

```js
function applyMask(text, mask)
```

```text
Format `text` with a mask: `0` digit, `A` letter, `*` letter or digit, anything else is a literal inserted automatically.
Characters that do not fit are dropped. @returns {{ value: string, raw: string, complete: boolean }}
```

Import: `import { applyMask } from "@vemox/vanilla-ui/masked-input"` (or from `"@vemox/vanilla-ui"`).

### OTPInput

```js
function OTPInput(options = {})
```

```text
One-time code as separate boxes. Typing advances, Backspace goes back, arrows move, pasting or SMS autofill fills all boxes.
- [options] length (default 6), label, name, value, defaultValue, required, onChange, onComplete
[options]: FieldOptions & { length?: number, value?: string, defaultValue?: string, incompleteMessage?: string, onChange?: (value: string, event: Event) => void, onComplete?: (value: string) => void }
```

Import: `import { OTPInput } from "@vemox/vanilla-ui/otp-input"` (or from `"@vemox/vanilla-ui"`).

### RichTextEditor

```js
function RichTextEditor(options = {})
```

```text
WYSIWYG editor with its own document model: headings, lists and task lists, quotes, code blocks, tables, images and
attachments, with undo, Markdown and a sanitised HTML value ("" when empty). Show saved values inside `.vui-rich`.
- [options] label, value, defaultValue, name, placeholder, required, disabled, readOnly, onChange(html), onAutosave(html),
  autosaveDelay, upload { adapter, accept, maxSize, maxFiles, concurrency }, toolbar, bubbleMenu, slashMenu, showCount
@param {FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, readOnly?: boolean,
  onChange?: (html: string, event?: Event) => void, onAutosave?: (html: string) => unknown, autosaveDelay?: number,
  upload?: { adapter: any, accept?: string|string[], maxSize?: number, maxFiles?: number, concurrency?: number },
  toolbar?: boolean, bubbleMenu?: boolean, slashMenu?: boolean, showCount?: boolean }} [options]
```

Import: `import { RichTextEditor } from "@vemox/vanilla-ui/rich-text-editor"` (or from `"@vemox/vanilla-ui"`).

### sanitizeHtml

```js
function sanitizeHtml(html)
```

```text
@param {string} html @returns {string}
```

Import: `import { sanitizeHtml } from "@vemox/vanilla-ui/rich-text-editor"` (or from `"@vemox/vanilla-ui"`).

### safeUrl

```js
function safeUrl(value)
```

```text
@returns {string|null} the URL if it is safe to link to: http, https, mailto or relative
```

Import: `import { safeUrl } from "@vemox/vanilla-ui/rich-text-editor"` (or from `"@vemox/vanilla-ui"`).

### CodeEditor

```js
function CodeEditor(options = {})
```

```text
Code editor with its own highlighting engine (languages load on demand), line numbers, folding, search and
replace, bracket matching, indentation, completion, minimap and fullscreen. The value is plain text.
- [options] label, ariaLabel, description, value, defaultValue, name, language, languages, languageSelector,
  onChange(code), onLanguageChange(id), readOnly, disabled, toolbar, statusBar, lineNumbers, folding, wrap, minimap,
  fontSize, tabSize, insertSpaces, autoClose, highlightLines, theme ("auto"|"light"|"dark"), height, filename,
  completions(context), suggestOnType
@param {FieldOptions & { value?: string, defaultValue?: string, language?: string,
  languages?: string[], languageSelector?: boolean, onChange?: (code: string) => void, onLanguageChange?: (id: string) => void,
  readOnly?: boolean, toolbar?: boolean, statusBar?: boolean, lineNumbers?: boolean, folding?: boolean, wrap?: boolean,
  minimap?: boolean, fontSize?: number, tabSize?: number, insertSpaces?: boolean, autoClose?: boolean,
  highlightLines?: (number|string)[], theme?: "auto"|"light"|"dark", height?: string, filename?: string,
  completions?: (context: { prefix: string, language: string, line: number, column: number, code: string }) => (string|{ label: string, insert?: string })[],
  suggestOnType?: boolean }} [options]
```

Import: `import { CodeEditor } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

### FilterBuilder

```js
function FilterBuilder(options)
```

```text
Build nested AND / OR conditions over your fields. The value is plain data; test rows with `evaluateFilter`.
- [options] label, fields, value, defaultValue, onChange(query), maxDepth (default 3), disabled
@param {{ fields: FilterField[], label?: string, value?: FilterGroup, defaultValue?: FilterGroup, onChange?: (query: FilterGroup) => void,
  maxDepth?: number, disabled?: boolean, className?: string }} options
```

Import: `import { FilterBuilder } from "@vemox/vanilla-ui/filter-builder"` (or from `"@vemox/vanilla-ui"`).

### evaluateFilter

```js
function evaluateFilter(row, query, fields = [])
```

```text
Does `row` satisfy a FilterBuilder query? Unfinished conditions and empty groups are ignored.
[fields]: object} row @param {FilterGroup|null|undefined} query @param {FilterField[]
@returns {boolean}
```

Import: `import { evaluateFilter } from "@vemox/vanilla-ui/filter-builder"` (or from `"@vemox/vanilla-ui"`).

### PivotTable

```js
function PivotTable(options)
```

```text
Pivot table: groups rows by the `rows` fields, spreads them over the `columns` fields and aggregates `values`, with
totals and collapsible groups.
- [options] label, data, rows, columns, values [{ key, label, aggregate, format }], fieldLabels, totals, collapsed
@param {{ label: string, data?: object[], rows: string[], columns?: string[], values: PivotValue[],
  fieldLabels?: Record<string, string>, totals?: boolean, collapsed?: boolean, maxHeight?: string, className?: string }} options
```

Import: `import { PivotTable } from "@vemox/vanilla-ui/pivot-table"` (or from `"@vemox/vanilla-ui"`).

### pivot

```js
function pivot(data, { rows, columns = [], values })
```

```text
Cross-tabulate rows. Pure: the component below renders this.
config: object[]} data @param {{ rows: string[], columns?: string[], values: PivotValue[] }
@returns {{ columns: string[][], tree: PivotNode[], totals: (number|null)[][], grand: (number|null)[] }}
  `columns` are the distinct column paths; a node's `cells[c][v]` is value `v` in column `c`, `total[v]` its row total.
```

Import: `import { pivot } from "@vemox/vanilla-ui/pivot-table"` (or from `"@vemox/vanilla-ui"`).

### Scheduler

```js
function Scheduler(options)
```

```text
Calendar of events with month, week and day views; the day view can have one column per resource. Events can be
dragged, resized and moved with the keyboard.
- [options] label, events, view, views, date ("YYYY-MM-DD"), resources [{ id, title }], hours { start, end },
  slotMinutes, firstDay, locale, editable, today, onEventClick(event), onSlotSelect({ start, end, resourceId, allDay }),
  onEventChange(event, previous) (return false to refuse), onDateChange(date), onViewChange(view)
@param {{ label: string, events?: SchedulerEvent[], view?: "month"|"week"|"day", views?: ("month"|"week"|"day")[], date?: string,
  resources?: { id: string, title: string }[], hours?: { start: number, end: number }, slotMinutes?: number, firstDay?: number,
  locale?: string, editable?: boolean, today?: string, onEventClick?: (event: SchedulerEvent) => void,
  onSlotSelect?: (slot: { start: string, end: string, resourceId?: string, allDay: boolean }) => void,
  onEventChange?: (event: SchedulerEvent, previous: SchedulerEvent) => unknown, onDateChange?: (date: string) => void,
  onViewChange?: (view: string) => void, className?: string }} options
```

Import: `import { Scheduler } from "@vemox/vanilla-ui/scheduler"` (or from `"@vemox/vanilla-ui"`).

### MediaPlayer

```js
function MediaPlayer(options)
```

```text
The small general-purpose player for audio or video: play, seek, volume, speed, captions, fullscreen. For music
with a waveform and playlist use `AudioPlayer`; for a full video interface use `VideoPlayer`. Never plays on its own.
- [options] label, src or sources [{ src, type }], kind, poster, tracks [{ src, srclang, label, kind, default }], loop,
  onPlay, onPause, onEnded, onTimeUpdate(seconds)
@param {{ label: string, src?: string, sources?: { src: string, type?: string }[], kind?: "video"|"audio", poster?: string,
  tracks?: { src: string, srclang?: string, label?: string, kind?: string, default?: boolean }[], loop?: boolean,
  onPlay?: () => void, onPause?: () => void, onEnded?: () => void, onTimeUpdate?: (seconds: number) => void, className?: string }} options
```

Import: `import { MediaPlayer } from "@vemox/vanilla-ui/media-player"` (or from `"@vemox/vanilla-ui"`).

### FilePreview

```js
function FilePreview(options)
```

```text
Preview of one file or attachment: images, audio, video, PDF and text (highlighted by file name); anything else is
shown as a card with a download link. File contents are never run as markup.
- [options] file (File or Blob) or src, name, type, size, maxTextBytes (default 200 000), height
options: { file?: Blob, src?: string, name?: string, type?: string, size?: number, maxTextBytes?: number, height?: string, className?: string }
```

Import: `import { FilePreview } from "@vemox/vanilla-ui/file-preview"` (or from `"@vemox/vanilla-ui"`).

### previewKind

```js
function previewKind(type = "", name = "")
```

```text
"image" | "video" | "audio" | "pdf" | "text" | "file" for a media type and file name.
```

Import: `import { previewKind } from "@vemox/vanilla-ui/file-preview"` (or from `"@vemox/vanilla-ui"`).

### MediaGallery

```js
function MediaGallery(options)
```

```text
Thumbnail grid that opens a viewer with previous and next, arrow keys, swipe and captions.
- [options] label, items [{ src, alt, type, thumbnail, poster, caption }], onOpen(index)
options: { label: string, items?: GalleryItem[], onOpen?: (index: number) => void, className?: string }
```

Import: `import { MediaGallery } from "@vemox/vanilla-ui/media-gallery"` (or from `"@vemox/vanilla-ui"`).

### registerLanguage

```js
function registerLanguage(id, definition)
```

```text
Add or replace a language.
id: string
@param {{ label?: string, aliases?: string[], extensions?: string[], support?: LanguageSupport, note?: string,
  grammar?: object, load?: () => Promise<Record<string, object>|object>, lineComment?: string, blockComment?: [string, string],
  indent?: number, insertSpaces?: boolean, fold?: "brackets"|"indent"|"markdown", keywords?: string }} definition
  `grammar` is used directly; `load` resolves to a grammar (or an object of grammars keyed by language id).
```

Import: `import { registerLanguage } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

### getLanguage

```js
function getLanguage(name)
```

```text
Look a language up by id or alias. Unknown names resolve to plain text.
[name]: string
```

Import: `import { getLanguage } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

### listLanguages

```js
function listLanguages()
```

```text
Every registered language, in registration order.
```

Import: `import { listLanguages } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

### loadLanguage

```js
async function loadLanguage(name)
```

```text
Load the grammar of a language (a no-op for plain text). Rejects if the loader fails, and can be retried.
name: string
```

Import: `import { loadLanguage } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

### tokenize

```js
async function tokenize(code, name)
```

```text
Tokens of a whole text, one array of [start, type] per line. Loads the language first.
name: string} code @param {string
@returns {Promise<[number, string|null][][]>}
```

Import: `import { tokenize } from "@vemox/vanilla-ui/code-editor"` (or from `"@vemox/vanilla-ui"`).

## Navigation (continued)

### Breadcrumbs

```js
function Breadcrumbs({ items = [], label = msg("Breadcrumb"), maxItems, onNavigate, className } = {})
```

```text
Breadcrumb trail. The last item is the current page. With `maxItems` the middle collapses behind an expand button.
[options]: { items?: { label: string, href?: string, icon?: string|Node, badge?: string|number, id?: string, items?: any[] }[], label?: string, maxItems?: number, onNavigate?: (item: any, event: Event) => void, className?: string }
```

Import: `import { Breadcrumbs } from "@vemox/vanilla-ui/breadcrumbs"` (or from `"@vemox/vanilla-ui"`).

### NavigationMenu

```js
function NavigationMenu({ items = [], label = msg("Main"), onNavigate, className } = {})
```

```text
Site navigation using the disclosure pattern: items are links, or buttons that show a panel of links (`items`).
One panel is open at a time; Escape and outside presses close it.
[options]: { items?: { label: string, href?: string, icon?: string|Node, badge?: string|number, id?: string, current?: boolean, items?: any[] }[], label?: string, onNavigate?: (item: any, event: Event) => void, className?: string }
```

Import: `import { NavigationMenu } from "@vemox/vanilla-ui/navigation-menu"` (or from `"@vemox/vanilla-ui"`).

### Stepper

```js
function Stepper({ steps = [], current = 0, label = msg("Progress"), orientation = "horizontal", onSelect, className } = {})
```

```text
Progress through ordered steps. `current` is a 0-based index. With `onSelect`, completed steps are buttons to go back.
options: { steps: {label: string, description?: string}[], current?: number, label?: string, orientation?: "horizontal"|"vertical", onSelect?: Function, className?: string }
```

Import: `import { Stepper } from "@vemox/vanilla-ui/stepper"` (or from `"@vemox/vanilla-ui"`).

### Sidebar

```js
function Sidebar(options = {})
```

```text
@param {{ items?: SidebarItem[], label?: string, current?: string, collapsible?: boolean, collapsed?: boolean,
  expand?: "multiple"|"single", match?: "exact"|"prefix", isActive?: (item: SidebarItem, current: string) => boolean,
  header?: Node|string, footer?: Node|string, width?: string, collapsedWidth?: string, persistKey?: string,
  pinnable?: boolean, pinned?: boolean, stagger?: boolean, mobileQuery?: string, mobile?: boolean,
  onNavigate?: (href: string, event: Event, item: SidebarItem) => void, onCollapse?: (collapsed: boolean) => void,
  onToggle?: (id: string, open: boolean) => void, onOpenChange?: (open: boolean) => void, className?: string }} [options]
```

Import: `import { Sidebar } from "@vemox/vanilla-ui/sidebar"` (or from `"@vemox/vanilla-ui"`).

### CommandPalette

```js
function CommandPalette({ commands = [], label = msg("Command palette"), placeholder = msg("Type a command…"), shortcut = true, onSelect, filter } = {})
```

```text
Searchable list of commands in a modal dialog. Ctrl+K / Cmd+K toggles it unless `shortcut: false`; with several palettes on a
page, the newest one answers the shortcut.
@param {{ commands: {id?: string, label: string, group?: string, keywords?: string, hint?: string, disabled?: boolean, run?: () => void}[],
  label?: string, placeholder?: string, shortcut?: boolean, onSelect?: Function,
  filter?: (query: string, commands: any[]) => any[] }} options
  `filter` replaces the built-in matching: it gets the typed text and every command and returns the commands to show, in order
  (groups appear in the order their first command does). Use it for ranking, recent picks or a list for the empty query.
```

Import: `import { CommandPalette } from "@vemox/vanilla-ui/command-palette"` (or from `"@vemox/vanilla-ui"`).

## Layout (continued)

### Panel

```js
function Panel({ title, description, actions, children, headingLevel = 2, className } = {})
```

```text
Titled section with optional header actions.
[options]: { title?: string, description?: string, actions?: any, children?: any, headingLevel?: number, className?: string }
```

Import: `import { Panel } from "@vemox/vanilla-ui/panel"` (or from `"@vemox/vanilla-ui"`).

### Container

```js
const Container = ({ children, size = "lg", className } = {})
```

```text
Centered max-width wrapper. size: sm | md | lg | xl | full
[options]: { children?: any, size?: Size|"xl"|"full", className?: string }
```

Import: `import { Container } from "@vemox/vanilla-ui/container"` (or from `"@vemox/vanilla-ui"`).

### Stack

```js
const Stack = ({ children, direction = "column", gap = 4, align, justify, wrap = false, className } = {})
```

```text
Flex stack. gap is in 0.25rem steps (or any CSS length).
[options]: { children?: any, direction?: "column"|"row", gap?: number|string, align?: string, justify?: string, wrap?: boolean, className?: string }
```

Import: `import { Stack } from "@vemox/vanilla-ui/stack"` (or from `"@vemox/vanilla-ui"`).

### Grid

```js
const Grid = ({ children, columns, minColumnWidth = "16rem", gap = 4, className } = {})
```

```text
Responsive grid: fixed `columns`, or as many `minColumnWidth` columns as fit.
[options]: { children?: any, columns?: number, minColumnWidth?: string, gap?: number|string, className?: string }
```

Import: `import { Grid } from "@vemox/vanilla-ui/grid"` (or from `"@vemox/vanilla-ui"`).

### Divider

```js
const Divider = ({ orientation = "horizontal", label, className } = {})
```

```text
Separator, optionally with a text label.
[options]: { orientation?: "horizontal"|"vertical", label?: string, className?: string }
```

Import: `import { Divider } from "@vemox/vanilla-ui/divider"` (or from `"@vemox/vanilla-ui"`).

### ScrollArea

```js
function ScrollArea({ children, label, maxHeight = "16rem", className } = {})
```

```text
Keyboard-scrollable region.
[options]: { children?: any, label?: string, maxHeight?: string, className?: string }
```

Import: `import { ScrollArea } from "@vemox/vanilla-ui/scroll-area"` (or from `"@vemox/vanilla-ui"`).

### AspectRatio

```js
const AspectRatio = ({ children, ratio = "16/9", className } = {})
```

```text
Keeps its single child at a fixed ratio, e.g. "16/9".
[options]: { children?: any, ratio?: string, className?: string }
```

Import: `import { AspectRatio } from "@vemox/vanilla-ui/aspect-ratio"` (or from `"@vemox/vanilla-ui"`).

### Collapsible

```js
function Collapsible({ title, children, open = false, onToggle, className } = {})
```

```text
Show/hide section on the native <details> element.
[options]: { title?: string, children?: any, open?: boolean, onToggle?: (open: boolean) => void, className?: string }
```

Import: `import { Collapsible } from "@vemox/vanilla-ui/collapsible"` (or from `"@vemox/vanilla-ui"`).

### SplitPane

```js
function SplitPane({ start, end, orientation = "horizontal", value = 50, min = 15, max = 85, step = 2, label = msg("Resize panes"), onChange, height = "16rem", className } = {})
```

```text
Two resizable panes with a keyboard-operable separator. `value` is the first pane's share in percent.
Arrows step, Home/End jump to the limits, pointer drag resizes.
[options]: { start?: any, end?: any, orientation?: "horizontal"|"vertical", value?: number, min?: number, max?: number, step?: number, label?: string, onChange?: (value: number) => void, height?: string, className?: string }
```

Import: `import { SplitPane } from "@vemox/vanilla-ui/split-pane"` (or from `"@vemox/vanilla-ui"`).

## Content and states

### Skeleton

```js
function Skeleton({ shape = "text", lines = 3, width, height, label = msg("Loading"), className } = {})
```

```text
Placeholder while content loads. shape: text | circle | rect
[options]: { shape?: "text"|"circle"|"rect", lines?: number, width?: string, height?: string, label?: string, className?: string }
```

Import: `import { Skeleton } from "@vemox/vanilla-ui/skeleton"` (or from `"@vemox/vanilla-ui"`).

### EmptyState

```js
const EmptyState = (options)
```

```text
Nothing to show yet. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options
```

Import: `import { EmptyState } from "@vemox/vanilla-ui/empty-state"` (or from `"@vemox/vanilla-ui"`).

### ErrorState

```js
const ErrorState = (options)
```

```text
Something failed; announced as an alert. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options
```

Import: `import { ErrorState } from "@vemox/vanilla-ui/error-state"` (or from `"@vemox/vanilla-ui"`).

### SuccessState

```js
const SuccessState = (options)
```

```text
A task finished. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options
```

Import: `import { SuccessState } from "@vemox/vanilla-ui/success-state"` (or from `"@vemox/vanilla-ui"`).

### Avatar

```js
function Avatar({ name, src, size = "md", className } = {})
```

```text
Image with an initials fallback (also used when the image fails to load).
options: { name: string, src?: string, size?: Size, className?: string }
```

Import: `import { Avatar } from "@vemox/vanilla-ui/avatar"` (or from `"@vemox/vanilla-ui"`).

### AvatarGroup

```js
function AvatarGroup({ people = [], max = 4, size = "md", label = msg("People"), className } = {})
```

```text
Overlapping avatars with a "+N" overflow.
[options]: { people?: { name: string, src?: string }[], max?: number, size?: Size, label?: string, className?: string }
```

Import: `import { AvatarGroup } from "@vemox/vanilla-ui/avatar-group"` (or from `"@vemox/vanilla-ui"`).

### LightboxImage

```js
function LightboxImage({ src, fullSrc = src, alt, caption, className } = {})
```

```text
Thumbnail that opens the full image in a modal.
options: { src: string, fullSrc?: string, alt: string, caption?: string, className?: string }
```

Import: `import { LightboxImage } from "@vemox/vanilla-ui/lightbox-image"` (or from `"@vemox/vanilla-ui"`).

### List

```js
function List({ items = [], label, className } = {})
```

```text
Rows with title, description, leading and trailing content. A row is a link (href) or a button (onClick) when interactive.
[options]: { items?: { title: string, description?: string, meta?: string, leading?: any, trailing?: any, href?: string, onClick?: (event: Event) => void }[], label?: string, className?: string }
```

Import: `import { List } from "@vemox/vanilla-ui/list"` (or from `"@vemox/vanilla-ui"`).

### Tag

```js
function Tag({ label, onRemove, className } = {})
```

```text
Small label; removable when `onRemove` is given.
options: { label: string, onRemove?: () => void, className?: string }
```

Import: `import { Tag } from "@vemox/vanilla-ui/tag"` (or from `"@vemox/vanilla-ui"`).

### CodeBlock

```js
function CodeBlock({ code = "", language, label = language ? msg("{language} code", { language }) : msg("Code"), lineNumbers = false, highlightLines = [], wrap = false, className } = {})
```

```text
Highlighted code with a copy button. The code is inserted as text, never as markup; the highlighting of
`language` is loaded on demand (see `listLanguages()`), and unknown languages stay plain.
@param {{ code?: string, language?: string, label?: string, lineNumbers?: boolean, highlightLines?: (number|string)[],
  wrap?: boolean, className?: string }} [options]
```

Import: `import { CodeBlock } from "@vemox/vanilla-ui/code-block"` (or from `"@vemox/vanilla-ui"`).

### KeyValue

```js
function KeyValue({ items = [], layout = "inline", className } = {})
```

```text
Description list of label/value pairs.
[options]: { items?: { label: string, value: any }[], layout?: "inline"|"stacked", className?: string }
```

Import: `import { KeyValue } from "@vemox/vanilla-ui/key-value"` (or from `"@vemox/vanilla-ui"`).

### NotificationItem

```js
function NotificationItem({ title, message, time, unread = false, actions, onDismiss, onRead, locale, className } = {})
```

```text
One entry of a notification centre.
options: { title: string, message?: string, time?: string|number|Date, unread?: boolean, actions?: any, onDismiss?: () => void, onRead?: () => void, locale?: string, className?: string }
```

Import: `import { NotificationItem } from "@vemox/vanilla-ui/notification-item"` (or from `"@vemox/vanilla-ui"`).

## Actions (continued)

### CopyButton

```js
function CopyButton({ text, getText, label = msg("Copy"), copiedLabel = msg("Copied"), failedLabel = msg("Copy failed"), variant = "outline", size = "sm", resetAfter = 2000, onCopy } = {})
```

```text
Button that copies text to the clipboard and says whether that worked.
options: { text?: string, getText?: () => string, label?: string, copiedLabel?: string, failedLabel?: string, variant?: string, size?: string, resetAfter?: number, onCopy?: (ok: boolean) => void }
```

Import: `import { CopyButton } from "@vemox/vanilla-ui/copy-button"` (or from `"@vemox/vanilla-ui"`).

### BackToTop

```js
function BackToTop({ target = window, threshold = 300, label = msg("Back to top"), fixed = true } = {})
```

```text
"Back to top" button, shown once the page (or `target`) has scrolled further than `threshold` pixels.
@param {{ target?: HTMLElement|Window, threshold?: number, label?: string, fixed?: boolean }} options `fixed: false` keeps it in the flow
```

Import: `import { BackToTop } from "@vemox/vanilla-ui/back-to-top"` (or from `"@vemox/vanilla-ui"`).

### ThemeToggle

```js
function ThemeToggle({ labels = { light: msg("Light"), dark: msg("Dark"), system: msg("System") }, variant = "outline", size = "md", transition, iconOnly = false, onChange } = {})
```

```text
Button that cycles the theme: light, dark, system. Stays in step when the theme is changed elsewhere.
@param {{ labels?: Record<string,string>, variant?: string, size?: string, transition?: string, iconOnly?: boolean, onChange?: (preference: string) => void }} options `transition` animates the change;
  `iconOnly` shows only the icon of the current mode, with "Theme: Dark" (and so on) as its accessible name
```

Import: `import { ThemeToggle } from "@vemox/vanilla-ui/theme-toggle"` (or from `"@vemox/vanilla-ui"`).

### FullscreenButton

```js
function FullscreenButton({ target = document.documentElement, label = msg("Enter fullscreen"), exitLabel = msg("Exit fullscreen"), variant = "outline", onError } = {})
```

```text
Toggles fullscreen for `target` (default: the whole page). Disabled where the browser does not allow it.
options: { target?: HTMLElement, label?: string, exitLabel?: string, variant?: string, onError?: (error: unknown) => void }
```

Import: `import { FullscreenButton } from "@vemox/vanilla-ui/fullscreen-button"` (or from `"@vemox/vanilla-ui"`).

## Inputs (continued)

### PasswordStrengthInput

```js
function PasswordStrengthInput(options = {})
```

```text
Password field with show/hide and a strength meter. The server must still enforce its own rules.
options: { label?: string, name?: string, value?: string, defaultValue?: string, required?: boolean, minLength?: number, autocomplete?: string, onChange?: Function }
```

Import: `import { PasswordStrengthInput } from "@vemox/vanilla-ui/password-strength-input"` (or from `"@vemox/vanilla-ui"`).

### passwordScore

```js
function passwordScore(value)
```

```text
Score 0-4 from length and character variety. A hint for people, not a security check. @param {string} value
```

Import: `import { passwordScore } from "@vemox/vanilla-ui/password-strength-input"` (or from `"@vemox/vanilla-ui"`).

### NumberStepper

```js
function NumberStepper(options = {})
```

```text
Number with − and + buttons. The value is a number, or null when empty. Results are rounded to the precision of `step`.
options: { label?: string, name?: string, min?: number, max?: number, step?: number, value?: number|null, defaultValue?: number|null, required?: boolean, onChange?: Function }
```

Import: `import { NumberStepper } from "@vemox/vanilla-ui/number-stepper"` (or from `"@vemox/vanilla-ui"`).

### CurrencyInput

```js
function CurrencyInput(options = {})
```

```text
Money input: formatted with the currency when not focused, plain while editing. The value is a number or null.
Use integer minor units or a decimal type for arithmetic on the server.
options: { label?: string, name?: string, currency?: string, locale?: string, value?: number|null, defaultValue?: number|null, required?: boolean, onChange?: Function }
```

Import: `import { CurrencyInput } from "@vemox/vanilla-ui/currency-input"` (or from `"@vemox/vanilla-ui"`).

### parseAmount

```js
function parseAmount(text, locale)
```

```text
Parse a localised amount ("1.234,5" in de-DE) into a number, or null. @param {string} text @param {string} [locale]
```

Import: `import { parseAmount } from "@vemox/vanilla-ui/currency-input"` (or from `"@vemox/vanilla-ui"`).

### DurationInput

```js
function DurationInput(options = {})
```

```text
Hours and minutes. The value is the total number of minutes, or null when both boxes are empty.
options: { label: string, name?: string, value?: number|null, defaultValue?: number|null, required?: boolean, maxHours?: number, onChange?: Function }
```

Import: `import { DurationInput } from "@vemox/vanilla-ui/duration-input"` (or from `"@vemox/vanilla-ui"`).

### ColorSwatchPicker

```js
function ColorSwatchPicker(props = {})
```

```text
Colour choice from fixed swatches (native radios). The value is the chosen option's `value`.
@param {{ label: string, options: {value: string, label: string, disabled?: boolean}[], value?: string, defaultValue?: string, name?: string, required?: boolean, onChange?: Function }} props each `value` is a CSS colour
```

Import: `import { ColorSwatchPicker } from "@vemox/vanilla-ui/color-swatch-picker"` (or from `"@vemox/vanilla-ui"`).

### RadioCards

```js
function RadioCards(props = {})
```

```text
Single choice shown as cards with a title and description (native radios).
props: { label: string, options: {value: string, label: string, description?: string, disabled?: boolean}[], value?: string, defaultValue?: string, name?: string, required?: boolean, onChange?: Function }
```

Import: `import { RadioCards } from "@vemox/vanilla-ui/radio-cards"` (or from `"@vemox/vanilla-ui"`).

### SignaturePad

```js
function SignaturePad(options = {})
```

```text
Signature field. Draw with a pointer, or type a name instead (the keyboard route). The value is a PNG data URL, or "".
options: { label: string, name?: string, required?: boolean, height?: number, onChange?: (dataUrl: string) => void }
```

Import: `import { SignaturePad } from "@vemox/vanilla-ui/signature-pad"` (or from `"@vemox/vanilla-ui"`).

### MonthPicker

```js
function MonthPicker(options = {})
```

```text
Month and year chosen with two native selects (works where `<input type="month">` does not). The value is "YYYY-MM" or "".
options: { label: string, name?: string, locale?: string, fromYear?: number, toYear?: number, value?: string, defaultValue?: string, required?: boolean, onChange?: Function }
```

Import: `import { MonthPicker } from "@vemox/vanilla-ui/month-picker"` (or from `"@vemox/vanilla-ui"`).

### DateTimePicker

```js
function DateTimePicker(options = {})
```

```text
A date picker and a time list together. The value is local "YYYY-MM-DDTHH:mm", or "" until both are chosen.
options: { label: string, name?: string, value?: string, defaultValue?: string, required?: boolean, step?: number, locale?: string, onChange?: Function }
```

Import: `import { DateTimePicker } from "@vemox/vanilla-ui/date-time-picker"` (or from `"@vemox/vanilla-ui"`).

### ListBox

```js
function ListBox(options = {})
```

```text
Always-visible list of options (ARIA listbox). Arrows move, Home/End jump, typing searches, Space/Enter select.
The value is a string, or an array with `multiple`.
options: { label: string, options: {value: string, label: string, disabled?: boolean}[], multiple?: boolean, value?: any, defaultValue?: any, name?: string, required?: boolean, onChange?: Function }
```

Import: `import { ListBox } from "@vemox/vanilla-ui/list-box"` (or from `"@vemox/vanilla-ui"`).

### TransferList

```js
function TransferList(options = {})
```

```text
Move items between "available" and "chosen" lists. The value is the array of chosen option values.
options: { label: string, options: {value: string, label: string}[], value?: string[], defaultValue?: string[], name?: string, availableLabel?: string, chosenLabel?: string, onChange?: Function }
```

Import: `import { TransferList } from "@vemox/vanilla-ui/transfer-list"` (or from `"@vemox/vanilla-ui"`).

### MentionInput

```js
function MentionInput(options = {})
```

```text
Text area that suggests people (or anything) after a trigger character. The value is the plain text.
options: { label: string, people: {value: string, label: string}[], trigger?: string, name?: string, value?: string, defaultValue?: string, rows?: number, onChange?: Function, onMention?: (person: {value: string, label: string}) => void }
```

Import: `import { MentionInput } from "@vemox/vanilla-ui/mention-input"` (or from `"@vemox/vanilla-ui"`).

## Form structure

### ErrorSummary

```js
function ErrorSummary({ title = msg("Please fix these problems"), headingLevel = 2 } = {})
```

```text
Summary of form errors with links to the fields. Call `show(invalid)` with the list `validateForm` returns.
It takes focus so keyboard and screen-reader users hear what went wrong.
[options]: { title?: string, headingLevel?: number }
```

Import: `import { ErrorSummary } from "@vemox/vanilla-ui/error-summary"` (or from `"@vemox/vanilla-ui"`).

### FormSection

```js
function FormSection({ title, description, children, disabled = false, className } = {})
```

```text
Titled group of fields (`<fieldset>`). `setDisabled(true)` disables every control inside.
options: { title: string, description?: string, children?: any, disabled?: boolean, className?: string }
```

Import: `import { FormSection } from "@vemox/vanilla-ui/form-section"` (or from `"@vemox/vanilla-ui"`).

## Navigation (more)

### Toolbar

```js
function Toolbar({ label, items = [], orientation = "horizontal", className } = {})
```

```text
Toolbar: one Tab stop, arrow keys move between its controls.
options: { label: string, items: Node[], orientation?: "horizontal"|"vertical", className?: string }
```

Import: `import { Toolbar } from "@vemox/vanilla-ui/toolbar"` (or from `"@vemox/vanilla-ui"`).

### Menubar

```js
function Menubar({ label, menus = [], onSelect } = {})
```

```text
Application menu bar. Left/Right move between menus (also while one is open), Down/Enter open.
@param {{ label: string, menus: {label: string, items: object[]}[], onSelect?: Function }} options `items` as for DropdownMenu
```

Import: `import { Menubar } from "@vemox/vanilla-ui/menubar"` (or from `"@vemox/vanilla-ui"`).

### TableOfContents

```js
function TableOfContents({ target, levels = "h2, h3", label = msg("On this page") } = {})
```

```text
"On this page" links built from the headings inside `target`; the section being read is marked.
Links scroll and focus the heading without changing the URL hash, so it is safe with hash routing.
@param {{ target: HTMLElement, levels?: string, label?: string }} options `levels` is a selector such as "h2, h3"
```

Import: `import { TableOfContents } from "@vemox/vanilla-ui/table-of-contents"` (or from `"@vemox/vanilla-ui"`).

### BottomNavigation

```js
function BottomNavigation({ items = [], current, label = msg("Primary"), fixed = false, onNavigate } = {})
```

```text
Bar of primary destinations for small screens.
options: { items: {id: string, label: string, href?: string, icon?: string|Node, badge?: string|number}[], current?: string, label?: string, fixed?: boolean, onNavigate?: (item: {id: string, label: string, href?: string, icon?: string|Node, badge?: string|number}, event: Event) => void }
```

Import: `import { BottomNavigation } from "@vemox/vanilla-ui/bottom-navigation"` (or from `"@vemox/vanilla-ui"`).

### SkipLink

```js
function SkipLink({ target, label = msg("Skip to content") } = {})
```

```text
Link that stays hidden until focused and jumps past repeated content.
options: { target: HTMLElement|string, label?: string }
```

Import: `import { SkipLink } from "@vemox/vanilla-ui/skip-link"` (or from `"@vemox/vanilla-ui"`).

### Wizard

```js
function Wizard({ steps = [], label = msg("Progress"), finishLabel = msg("Finish"), onFinish, onStepChange } = {})
```

```text
Multi-step form. "Next" validates the form controls of the current step, then the step's own `validate` (may be async).
options: { steps: {label: string, content: any, validate?: () => boolean|Promise<boolean>}[], label?: string, finishLabel?: string, onFinish?: () => void, onStepChange?: (index: number) => void }
```

Import: `import { Wizard } from "@vemox/vanilla-ui/wizard"` (or from `"@vemox/vanilla-ui"`).

## Data

### TreeView

```js
function TreeView({ label, items = [], expanded = [], selected, onSelect, onToggle } = {})
```

```text
Tree view (WAI-ARIA tree). Up/Down move, Right opens or enters, Left closes or goes to the parent, Home/End jump,
typing a letter jumps, Enter/Space selects.
options: { label: string, items: {id: string, label: string, children?: object[]}[], expanded?: string[], selected?: string, onSelect?: (id: string, item: {id: string, label: string, children?: object[]}) => void, onToggle?: (id: string, open: boolean) => void }
```

Import: `import { TreeView } from "@vemox/vanilla-ui/tree-view"` (or from `"@vemox/vanilla-ui"`).

### Timeline

```js
function Timeline({ items = [], label = msg("Timeline"), locale } = {})
```

```text
Events in order.
options: { items: {title: string, time?: string|Date, timeLabel?: string, description?: string, state?: "done"|"current"|"upcoming"}[], label?: string, locale?: string }
```

Import: `import { Timeline } from "@vemox/vanilla-ui/timeline"` (or from `"@vemox/vanilla-ui"`).

### Stat

```js
function Stat({ label, value, delta, deltaText, goodWhen = "up", description } = {})
```

```text
One headline figure with an optional change. The direction is written out, not shown by colour alone.
options: { label: string, value: string|number, delta?: number, deltaText?: string, goodWhen?: "up"|"down", description?: string }
```

Import: `import { Stat } from "@vemox/vanilla-ui/stat"` (or from `"@vemox/vanilla-ui"`).

### Meter

```js
function Meter({ label, value = 0, min = 0, max = 100, low, high, optimum = "low", formatValue = (v)
```

```text
A level within a known range (disk space, quota). For task progress use ProgressBar.
options: { label: string, value: number, min?: number, max?: number, low?: number, high?: number, optimum?: "low"|"high", formatValue?: (value: number) => string }
```

Import: `import { Meter } from "@vemox/vanilla-ui/meter"` (or from `"@vemox/vanilla-ui"`).

### Table

```js
function Table({ caption, columns = [], rows = [], rowHeader = columns[0]?.key, hideCaption = false, striped = false, emptyMessage = msg("No data.") } = {})
```

```text
Plain semantic table for read-only data. For sorting, search and selection use DataTable.
options: { caption: string, columns: {key: string, header: string, align?: "start"|"center"|"end", cell?: (value: any, row: object) => any}[], rows: object[], rowHeader?: string, hideCaption?: boolean, striped?: boolean, emptyMessage?: string }
```

Import: `import { Table } from "@vemox/vanilla-ui/table"` (or from `"@vemox/vanilla-ui"`).

### VirtualList

```js
function VirtualList({ label = msg("List"), items = [], rowHeight = 36, height = 288, render = (item)
```

```text
Long list that only renders the rows on screen. Rows have a fixed height.
options: { label: string, items: any[], rowHeight?: number, height?: number, render?: (item: any, index: number) => any, overscan?: number }
```

Import: `import { VirtualList } from "@vemox/vanilla-ui/virtual-list"` (or from `"@vemox/vanilla-ui"`).

### SortableList

```js
function SortableList({ label, items = [], onReorder } = {})
```

```text
Reorderable list. Drag the handle, or focus it and press Space, then the arrow keys; Space drops, Escape puts it back.
options: { label: string, items: {id: string, label: string}[], onReorder?: (ids: string[]) => void }
```

Import: `import { SortableList } from "@vemox/vanilla-ui/sortable-list"` (or from `"@vemox/vanilla-ui"`).

### moveItem

```js
function moveItem(list, from, to)
```

```text
@returns a copy of `list` with the element at `from` moved to `to`
```

Import: `import { moveItem } from "@vemox/vanilla-ui/sortable-list"` (or from `"@vemox/vanilla-ui"`).

### Kanban

```js
function Kanban({ label, columns = [], onMove } = {})
```

```text
Board of columns and cards. Cards can be dragged; every card also has a "Move" menu, which is the keyboard route.
options: { label: string, columns: {id: string, title: string, cards: {id: string, title: string, description?: string}[]}[], onMove?: (move: {cardId: string, from: string, to: string, index: number}) => void }
```

Import: `import { Kanban } from "@vemox/vanilla-ui/kanban"` (or from `"@vemox/vanilla-ui"`).

### Carousel

```js
function Carousel({ label, slides = [], onChange } = {})
```

```text
Horizontally scrolling slides with previous/next buttons and position dots. It never advances by itself.
options: { label: string, slides: any[], onChange?: (index: number) => void }
```

Import: `import { Carousel } from "@vemox/vanilla-ui/carousel"` (or from `"@vemox/vanilla-ui"`).

### ChatThread

```js
function ChatThread({ label, messages = [], onSend, placeholder = msg("Write a message"), locale, height = 280 } = {})
```

```text
Message list with a composer. Enter sends, Shift+Enter adds a line. Show what your server accepted with `addMessage`.
options: { label: string, messages?: {author: string, text: string, time?: string|Date, own?: boolean}[], onSend?: (text: string) => void, placeholder?: string, locale?: string, height?: number }
```

Import: `import { ChatThread } from "@vemox/vanilla-ui/chat-thread"` (or from `"@vemox/vanilla-ui"`).

### JsonViewer

```js
function JsonViewer({ data, label = msg("JSON"), expandDepth = 1 } = {})
```

```text
Expandable view of JSON-like data. All keys and values are inserted as text.
options: { data: any, label?: string, expandDepth?: number }
```

Import: `import { JsonViewer } from "@vemox/vanilla-ui/json-viewer"` (or from `"@vemox/vanilla-ui"`).

### DiffViewer

```js
function DiffViewer({ before = "", after = "", label = msg("Changes") } = {})
```

```text
Unified line diff of two texts. Added and removed lines are marked with a sign and hidden words, not just colour.
options: { before: string, after: string, label?: string }
```

Import: `import { DiffViewer } from "@vemox/vanilla-ui/diff-viewer"` (or from `"@vemox/vanilla-ui"`).

### diffLines

```js
function diffLines(before, after)
```

```text
Line diff by longest common subsequence. @returns {{ type: "same"|"add"|"remove", text: string }[]}
```

Import: `import { diffLines } from "@vemox/vanilla-ui/diff-viewer"` (or from `"@vemox/vanilla-ui"`).

## Small displays

### Kbd

```js
function Kbd({ keys = [] } = {})
```

```text
Keyboard shortcut, e.g. `Kbd({ keys: ["Ctrl", "K"] })`.
options: { keys: string[] }
```

Import: `import { Kbd } from "@vemox/vanilla-ui/kbd"` (or from `"@vemox/vanilla-ui"`).

### RelativeTime

```js
function RelativeTime({ date, locale, interval = 30_000 } = {})
```

```text
A `<time>` that reads "5 minutes ago" and keeps itself current. The exact date is in the tooltip.
options: { date: string|number|Date, locale?: string, interval?: number }
```

Import: `import { RelativeTime } from "@vemox/vanilla-ui/relative-time"` (or from `"@vemox/vanilla-ui"`).

### formatRelative

```js
function formatRelative(date, now = Date.now(), locale)
```

```text
"3 minutes ago" for `date` seen from `now`.
```

Import: `import { formatRelative } from "@vemox/vanilla-ui/relative-time"` (or from `"@vemox/vanilla-ui"`).

### Countdown

```js
function Countdown({ until, seconds, label = msg("Time left"), onDone } = {})
```

```text
Counts down to `until`, or for `seconds`. Screen readers are told only when it finishes.
options: { until?: string|number|Date, seconds?: number, label?: string, onDone?: () => void }
```

Import: `import { Countdown } from "@vemox/vanilla-ui/countdown"` (or from `"@vemox/vanilla-ui"`).

## Feedback (more)

### Banner

```js
function Banner({ message, variant = "info", action, dismissible = true, onDismiss, label = msg("Announcement") } = {})
```

```text
Page-wide message strip.
options: { message: string, variant?: "info"|"success"|"warning"|"error", action?: {label: string, onClick?: Function}, dismissible?: boolean, onDismiss?: () => void, label?: string }
```

Import: `import { Banner } from "@vemox/vanilla-ui/banner"` (or from `"@vemox/vanilla-ui"`).

### ProgressRing

```js
function ProgressRing({ label, value = null, max = 100, size = 64, showValue = true } = {})
```

```text
Circular progress. Leave `value` out for an indeterminate ring.
options: { label: string, value?: number|null, max?: number, size?: number, showValue?: boolean }
```

Import: `import { ProgressRing } from "@vemox/vanilla-ui/progress-ring"` (or from `"@vemox/vanilla-ui"`).

### LoadingOverlay

```js
function LoadingOverlay({ children, active = false, label = msg("Loading") } = {})
```

```text
Covers a region while it is busy. The content underneath cannot be clicked or focused meanwhile.
options: { children?: any, active?: boolean, label?: string }
```

Import: `import { LoadingOverlay } from "@vemox/vanilla-ui/loading-overlay"` (or from `"@vemox/vanilla-ui"`).

### HoverCard

```js
function HoverCard({ trigger, content, openDelay = 350, closeDelay = 200 } = {})
```

```text
Card shown on hover or keyboard focus of a link or button. It is extra information only: keep the same content reachable elsewhere.
options: { trigger: HTMLElement, content: any, openDelay?: number, closeDelay?: number }
```

Import: `import { HoverCard } from "@vemox/vanilla-ui/hover-card"` (or from `"@vemox/vanilla-ui"`).

### ConfirmPopover

```js
function ConfirmPopover({ trigger, message, confirmLabel = msg("Confirm"), cancelLabel = msg("Cancel"), destructive = false, onConfirm, onCancel } = {})
```

```text
Asks "are you sure?" next to the button that was pressed. Focus starts on Cancel.
options: { trigger: HTMLElement, message: string, confirmLabel?: string, cancelLabel?: string, destructive?: boolean, onConfirm?: () => void, onCancel?: () => void }
```

Import: `import { ConfirmPopover } from "@vemox/vanilla-ui/confirm-popover"` (or from `"@vemox/vanilla-ui"`).

### Tour

```js
function Tour({ steps = [], onEnd } = {})
```

```text
Guided tour: a small dialog next to each target in turn. Escape or Skip ends it; focus returns to where it was.
options: { steps: {target: HTMLElement|string, title: string, body: string}[], onEnd?: (completed: boolean) => void }
@returns a hidden element with start(), next(), previous(), end()
```

Import: `import { Tour } from "@vemox/vanilla-ui/tour"` (or from `"@vemox/vanilla-ui"`).

## Page layout

### AppShell

```js
function AppShell({ header, sidebar, main, sidebarLabel = msg("Sidebar"), className } = {})
```

```text
Page frame with header, sidebar and main area. On narrow screens the sidebar is opened with a button.
options: { header?: any, sidebar: any, main: any, sidebarLabel?: string, className?: string }
```

Import: `import { AppShell } from "@vemox/vanilla-ui/app-shell"` (or from `"@vemox/vanilla-ui"`).

### Masonry

```js
function Masonry({ items = [], columnWidth = "14rem", gap = "1rem", className } = {})
```

```text
Cards of different heights packed into columns. Reading order runs down each column.
options: { items: any[], columnWidth?: string, gap?: string, className?: string }
```

Import: `import { Masonry } from "@vemox/vanilla-ui/masonry"` (or from `"@vemox/vanilla-ui"`).

## Motion

### AnimatedNumber

```js
function AnimatedNumber({ value = 0, from, label, locale, format, duration = 900 } = {})
```

```text
A number that counts to its new value. Screen readers get only the final value, never the frames in between.
@param {{ value: number, from?: number, label?: string, locale?: string, format?: Intl.NumberFormatOptions, duration?: number }} options `from` animates the first appearance
```

Import: `import { AnimatedNumber } from "@vemox/vanilla-ui/animated-number"` (or from `"@vemox/vanilla-ui"`).

### Reveal

```js
function Reveal({ children, effect = "up", stagger = false, delay = 0, once = true } = {})
```

```text
Content that fades and rises into place when it scrolls into view. It is hidden only visually, so assistive technology always has it.
@param {{ children?: any, effect?: "up"|"fade"|"scale", stagger?: boolean, delay?: number, once?: boolean }} options `stagger` animates each child in turn
```

Import: `import { Reveal } from "@vemox/vanilla-ui/reveal"` (or from `"@vemox/vanilla-ui"`).

### Marquee

```js
function Marquee({ label, items = [], speed = 40, reverse = false } = {})
```

```text
A strip that scrolls continuously, with a pause button (content moving for more than five seconds must be stoppable).
It also pauses on hover and focus, and becomes an ordinary scrolling row when the user prefers reduced motion.
@param {{ label: string, items: (Node|string)[], speed?: number, reverse?: boolean }} options `speed` in pixels per second
```

Import: `import { Marquee } from "@vemox/vanilla-ui/marquee"` (or from `"@vemox/vanilla-ui"`).

### SpotlightCard

```js
function SpotlightCard({ children } = {})
```

```text
Surface with a soft light that follows the pointer. Purely decorative.
options: { children?: any }
```

Import: `import { SpotlightCard } from "@vemox/vanilla-ui/spotlight-card"` (or from `"@vemox/vanilla-ui"`).

### FlipCard

```js
function FlipCard({ front, back, label, flipLabel = msg("Show details"), backLabel = msg("Show front"), onFlip } = {})
```

```text
Two-sided card turned over by a button. The hidden side is inert.
options: { front: any, back: any, label: string, flipLabel?: string, backLabel?: string, onFlip?: (flipped: boolean) => void }
```

Import: `import { FlipCard } from "@vemox/vanilla-ui/flip-card"` (or from `"@vemox/vanilla-ui"`).

### SuccessCheck

```js
function SuccessCheck({ label = msg("Success"), size = 64 } = {})
```

```text
A circle and check mark that draw themselves.
options: { label?: string, size?: number }
```

Import: `import { SuccessCheck } from "@vemox/vanilla-ui/success-check"` (or from `"@vemox/vanilla-ui"`).

### TypingIndicator

```js
function TypingIndicator({ label = msg("Typing…") } = {})
```

```text
Three dots meaning "someone is writing".
@param {{ label?: string }} options e.g. "Ada is typing"
```

Import: `import { TypingIndicator } from "@vemox/vanilla-ui/typing-indicator"` (or from `"@vemox/vanilla-ui"`).

### ScrollProgress

```js
function ScrollProgress({ target = window, label = msg("Reading progress"), fixed = true } = {})
```

```text
Thin bar showing how far the page (or `target`) has been scrolled.
@param {{ target?: HTMLElement|Window, label?: string, fixed?: boolean }} options `fixed: false` keeps it in the flow
```

Import: `import { ScrollProgress } from "@vemox/vanilla-ui/scroll-progress"` (or from `"@vemox/vanilla-ui"`).

### InputGroup

```js
function InputGroup(options = {})
```

```text
One text field frame with parts around the input: a leading addon (text or an element you pass, like "https://"), a leading
icon, a trailing addon ("@example.com") and a trailing button (a Button you pass). Clicking an addon or the icon focuses the input.
Disabled and invalid paint the whole group. Unlike Field, which only adds a label and messages around any control, this
owns the input and the frame. Value: the input's text.
@param {{ label?: string, ariaLabel?: string, hideLabel?: boolean, description?: string, error?: string, value?: string, defaultValue?: string,
  name?: string, id?: string, type?: string, placeholder?: string, inputMode?: string, autocomplete?: string, required?: boolean, disabled?: boolean,
  readOnly?: boolean, size?: "sm"|"md"|"lg", leading?: string|Node, trailing?: string|Node, icon?: string, action?: HTMLElement, rules?: any[],
  className?: string, onInput?: (value: string, event: Event) => void, onChange?: (value: string, event: Event) => void }} [options]
```

Import: `import { InputGroup } from "@vemox/vanilla-ui/input-group"` (or from `"@vemox/vanilla-ui"`).

### PhoneInput

```js
function PhoneInput(options = {})
```

```text
Phone number with a country button: the calling code comes from the country, the field takes the national number.
The value is an E.164 string ("+4915123456789") or "". Pasting or typing a number that starts with "+" or "00" picks
the country. The country list opens with Enter, Space or the arrow keys; in it, the arrows, Home and End move, typing
letters jumps to a country, Enter picks and Escape closes. TelInput stays the plain input.
@param {{ label?: string, ariaLabel?: string, hideLabel?: boolean, description?: string, error?: string, value?: string, defaultValue?: string,
  defaultCountry?: string, countries?: { code: string, name: string, dial: string, keepZero?: boolean }[], name?: string, id?: string,
  placeholder?: string, required?: boolean, disabled?: boolean, size?: "sm"|"md"|"lg", rules?: any[], className?: string,
  onChange?: (value: string, event?: Event) => void, onCountryChange?: (code: string) => void }} [options]
```

Import: `import { PhoneInput } from "@vemox/vanilla-ui/phone-input"` (or from `"@vemox/vanilla-ui"`).

### parsePhone

```js
function parsePhone(text, countries = PHONE_COUNTRIES, prefer)
```

```text
Split an international number ("+49 151 2345678", "0049...", "+1 (416) 555-0100") into a country and the national digits.
The longest matching calling code wins; for a shared code the `prefer` country is kept when it matches.
@returns {{ country: { code: string, name: string, dial: string } | null, national: string }}
```

Import: `import { parsePhone } from "@vemox/vanilla-ui/phone-input"` (or from `"@vemox/vanilla-ui"`).

### toE164

```js
function toE164(country, national)
```

```text
"+" + calling code + national digits (a leading trunk 0 dropped unless the country keeps it), or "" when there are no digits.
```

Import: `import { toE164 } from "@vemox/vanilla-ui/phone-input"` (or from `"@vemox/vanilla-ui"`).

### CreditCardInput

```js
function CreditCardInput(options = {})
```

```text
Card number, expiry and security code in one frame. The number is grouped as you type (4-4-4-4, American Express 4-6-5)
and the brand is read from its first digits (Visa, Mastercard, American Express, else unknown); the code takes 4 digits
for American Express, else 3. Value: `{ number, expiry, cvc }`, digits only (expiry "MMYY"). Validation: Luhn, a real
month that has not passed, code length. Focus moves on when a part is complete. The value is never logged.
@param {{ label?: string, ariaLabel?: string, description?: string, error?: string, value?: { number?: string, expiry?: string, cvc?: string },
  defaultValue?: { number?: string, expiry?: string, cvc?: string }, required?: boolean, disabled?: boolean, name?: string, id?: string,
  rules?: any[], now?: () => Date, className?: string, onChange?: (value: { number: string, expiry: string, cvc: string }, event?: Event) => void }} [options]
  `now` is for tests and for checking expiry against another clock.
```

Import: `import { CreditCardInput } from "@vemox/vanilla-ui/credit-card-input"` (or from `"@vemox/vanilla-ui"`).

### cardBrand

```js
function cardBrand(number)
```

```text
Card brand from the first digits (IIN): "visa", "mastercard", "amex" or "unknown".
```

Import: `import { cardBrand } from "@vemox/vanilla-ui/credit-card-input"` (or from `"@vemox/vanilla-ui"`).

### luhnValid

```js
function luhnValid(number)
```

```text
The Luhn checksum every card number carries.
```

Import: `import { luhnValid } from "@vemox/vanilla-ui/credit-card-input"` (or from `"@vemox/vanilla-ui"`).

### formatCardNumber

```js
function formatCardNumber(number)
```

```text
"4242424242424242" -> "4242 4242 4242 4242"; American Express groups 4-6-5.
```

Import: `import { formatCardNumber } from "@vemox/vanilla-ui/credit-card-input"` (or from `"@vemox/vanilla-ui"`).

### GradientPicker

```js
function GradientPicker(options = {})
```

```text
Linear gradient editor: a preview strip with one handle per stop, plus the selected stop's colour (ColorInput) and position.
The value is the stops `[{ offset, color }]` (offset 0–100, colour "#rrggbb"), sorted by offset; `getCss()` and onChange's second
argument give the `linear-gradient()` string. Click the strip to add a stop there (in the colour the gradient already has), drag a
handle or use the keyboard to move it. At least two stops always remain.
@param {{ label?: string, ariaLabel?: string, description?: string, error?: string, value?: GradientStop[], defaultValue?: GradientStop[],
  angle?: number, maxStops?: number, disabled?: boolean, name?: string, id?: string, className?: string,
  onChange?: (stops: GradientStop[], css: string) => void }} [options] `name` submits the CSS string in a hidden input.
```

Import: `import { GradientPicker } from "@vemox/vanilla-ui/gradient-picker"` (or from `"@vemox/vanilla-ui"`).

### normalizeStops

```js
function normalizeStops(stops)
```

```text
Stops sorted by offset, offsets clamped to 0–100 and rounded to 0.1, colours as "#rrggbb". Fewer than two valid stops gives [].
```

Import: `import { normalizeStops } from "@vemox/vanilla-ui/gradient-picker"` (or from `"@vemox/vanilla-ui"`).

### gradientCss

```js
function gradientCss(stops, angle = 90)
```

```text
`linear-gradient(<angle>deg, #a 0%, #b 100%)` for the stops; "" for fewer than two.
```

Import: `import { gradientCss } from "@vemox/vanilla-ui/gradient-picker"` (or from `"@vemox/vanilla-ui"`).

### colorAt

```js
function colorAt(stops, offset)
```

```text
The colour the gradient has at `offset` (sRGB interpolation, as browsers draw it).
```

Import: `import { colorAt } from "@vemox/vanilla-ui/gradient-picker"` (or from `"@vemox/vanilla-ui"`).

### ImagePicker

```js
function ImagePicker(options = {})
```

```text
Choose one or several images from a grid (a cover, an avatar, a template). A listbox of image options, not an uploader: it shows the
images you pass and nothing else. Sources go through the media URL check (http(s), blob, relative, raster data: images); anything else
(javascript:, data:image/svg+xml, ...) is not loaded and the option shows its label only.
Value: the chosen `value` (or null), or an array of values with `multiple`.
@param {{ label?: string, ariaLabel?: string, description?: string, error?: string, items?: ImageChoice[], multiple?: boolean,
  value?: string|null|string[], defaultValue?: string|null|string[], required?: boolean, disabled?: boolean, name?: string, id?: string,
  size?: string, ratio?: string, className?: string, onChange?: (value: any, event?: Event) => void }} [options]
  `size` is the smallest tile width (CSS length, default "7rem"); `ratio` the image aspect ratio (default "1 / 1").
```

Import: `import { ImagePicker } from "@vemox/vanilla-ui/image-picker"` (or from `"@vemox/vanilla-ui"`).

### Item

```js
function Item(options)
```

```text
One row of a list: optional media (an Avatar, a FeaturedIcon, an image), an overline, a title, a description and a trailing node
(a Badge, a time, a button). With `href` the row is a link, with `onClick` a button, else a plain row. It sets no tabindex of its own
beyond that: a list that moves focus between rows (roving tabindex) owns that, and can pass `tabIndex`.
A trailing button stays a separate target: put interactive trailing content only on plain rows, never inside a link or button row.
@param {{ title: string|Node, description?: string|Node, overline?: string, media?: Node, trailing?: string|Node, href?: string, target?: string,
  onClick?: (event: MouseEvent) => void, selected?: boolean, disabled?: boolean, size?: "sm"|"md", tabIndex?: number, className?: string }} options
  `href` must be http(s), mailto or relative; anything else renders a plain row.
```

Import: `import { Item } from "@vemox/vanilla-ui/item"` (or from `"@vemox/vanilla-ui"`).

### FilterBar

```js
function FilterBar(options)
```

```text
A row of filter buttons. Each opens a Popover with its choices (one of a list, several, or free text); active filters show as
removable chips with a Clear all button. It filters nothing itself: it reports `[{ id, value }]` (only active filters, in the order of
`filters`) and you apply them, for example as a DataTable `predicate`. For nested and/or conditions use FilterBuilder instead.
@param {{ filters: FilterDef[], value?: FilterValue[], defaultValue?: FilterValue[], label?: string, className?: string,
  onChange?: (value: FilterValue[]) => void }} options `label` names the group (default "Filters").
```

Import: `import { FilterBar } from "@vemox/vanilla-ui/filter-bar"` (or from `"@vemox/vanilla-ui"`).

### PageHeader

```js
function PageHeader(options)
```

```text
The top of a page or of a section inside one: optional breadcrumbs above, the title (h1 for `size: "page"`, h2 for "section";
`level` overrides), an optional description, actions at the end of the title row and optional tabs underneath. Slots take nodes you
build (Breadcrumbs, Button, Tabs); the header only lays them out. Actions wrap under the title on narrow containers.
@param {{ title: string|Node, description?: string|Node, breadcrumbs?: Node, actions?: Node|Node[], tabs?: Node, meta?: Node|Node[],
  size?: "page"|"section", level?: 1|2|3|4|5|6, className?: string }} options `meta`: small items beside the title (a Badge, a date).
```

Import: `import { PageHeader } from "@vemox/vanilla-ui/page-header"` (or from `"@vemox/vanilla-ui"`).

### FeaturedIcon

```js
function FeaturedIcon(options)
```

```text
An AppIcon in a tinted, rounded square: the mark beside a section title, an empty state or a settings row. Decorative by default
(aria-hidden); pass `label` when the icon carries meaning on its own, and it becomes role="img" with that name.
Tones use the theme's semantic colours (subtle fill, full-strength glyph).
@param {{ name: string, tone?: "neutral"|"primary"|"success"|"warning"|"danger"|"info", size?: "sm"|"md"|"lg"|"xl",
  variant?: "soft"|"outline", label?: string, className?: string }} options
```

Import: `import { FeaturedIcon } from "@vemox/vanilla-ui/featured-icon"` (or from `"@vemox/vanilla-ui"`).

### Prose

```js
function Prose(options = {})
```

```text
Typography for one subtree of ordinary HTML: headings, paragraphs, links, lists, quotes, code, tables, rules, figures. For rendered
markdown, docs and release notes. It styles what you put in it and parses nothing: build the nodes yourself (or pass the output of your
own sanitiser). Strings are added as text, never as HTML. Styles stop at nested `[data-vui]` components and at `.vui-not-prose`.
[options]: { children?: any, size?: "sm"|"md"|"lg", measure?: boolean, as?: string, className?: string }
  `measure` (default true) caps the line length at about 68 characters; `as` is the element (default "div", e.g. "article").
```

Import: `import { Prose } from "@vemox/vanilla-ui/prose"` (or from `"@vemox/vanilla-ui"`).

### Direction

```js
function Direction(options = {})
```

```text
Sets the writing direction for a subtree: `dir="rtl"` or `"ltr"` on a wrapper, children appended inside. Components made in this
release use logical CSS (inline-start / inline-end) and mirror; most older components are not certified for right-to-left yet.
@param {{ dir?: "ltr"|"rtl", lang?: string, children?: any, className?: string }} [options] `lang` sets the language of the subtree too.
```

Import: `import { Direction } from "@vemox/vanilla-ui/direction"` (or from `"@vemox/vanilla-ui"`).

### ResizablePanels

```js
function ResizablePanels(options)
```

```text
Three or more panes side by side (or stacked) with a separator between each pair. Sizes are percents that sum to 100. Each separator
works like SplitPane's: arrows step, Home / End push the pane before it to its smallest / largest, pointer drag resizes. Moving a
separator only trades space between its two neighbours. For two panes, SplitPane is the simpler API.
@param {{ panels: PanelDef[], sizes?: number[], defaultSizes?: number[], orientation?: "horizontal"|"vertical", step?: number,
  height?: string, label?: string, className?: string, onChange?: (sizes: number[]) => void }} options
  Each panel's `min`/`max` are percents (default 10 / 90). `label` names the panels for the separators ("Resize Files and Editor").
```

Import: `import { ResizablePanels } from "@vemox/vanilla-ui/resizable-panels"` (or from `"@vemox/vanilla-ui"`).

### normalizeSizes

```js
function normalizeSizes(sizes, count)
```

```text
Percent sizes that sum to 100: missing or bad lists split evenly; others are scaled. Rounded to 0.1, the last one takes the rest.
```

Import: `import { normalizeSizes } from "@vemox/vanilla-ui/resizable-panels"` (or from `"@vemox/vanilla-ui"`).

### Message

```js
function Message(options)
```

```text
One message in a conversation: avatar slot, author, time and its content (usually a Bubble). `align: "end"` for the reader's own
messages. A message that continues the previous one from the same author hides the repeated avatar and author line: set `continued`,
or let `groupMessages(container)` (MessageScroller calls it) work it out from `author`. Strings are text, never HTML.
@param {{ author: string, authorId?: string, avatar?: Node, time?: string|Date, align?: "start"|"end", continued?: boolean, children?: any,
  status?: string, className?: string }} options `authorId` groups by id when two people share a name; `status` is small text under it ("Sent", "Edited").
```

Import: `import { Message } from "@vemox/vanilla-ui/message"` (or from `"@vemox/vanilla-ui"`).

### groupMessages

```js
function groupMessages(container)
```

```text
Mark consecutive messages from the same author in `container` as continued (avatar and author line shown once). Markers break a run.
```

Import: `import { groupMessages } from "@vemox/vanilla-ui/message"` (or from `"@vemox/vanilla-ui"`).

### Bubble

```js
function Bubble(options = {})
```

```text
The surface of a message. `variant: "primary"` for the reader's own messages. Reactions are buttons you build (the bubble only lays
them out). A long body is clamped to `lines` and a "Show more" button (aria-expanded) opens it.
[options]: { children?: any, variant?: "neutral"|"primary", reactions?: Node|Node[], lines?: number, className?: string }
```

Import: `import { Bubble } from "@vemox/vanilla-ui/bubble"` (or from `"@vemox/vanilla-ui"`).

### Attachment

```js
function Attachment(options)
```

```text
A file in a conversation or a form: name, size, media type, an optional preview, an optional upload progress and actions you pass
(real buttons; the card itself is not one big click target). A preview image is shown only for an http(s) or blob: URL and an
image/* type; anything else gets an icon.
@param {{ name: string, size?: number, type?: string, url?: string, progress?: number|"indeterminate"|null, error?: string,
  actions?: Node|Node[], className?: string }} options `size` in bytes.
```

Import: `import { Attachment } from "@vemox/vanilla-ui/attachment"` (or from `"@vemox/vanilla-ui"`).

### Marker

```js
function Marker(options)
```

```text
A full-width line in a conversation: a date, a status ("Ana joined"), or a note ("Messages are end-to-end encrypted").
`kind: "divider"` (default) is a separator named by its text; `kind: "status"` is a polite live region, for lines that announce.
options: { text: string, kind?: "divider"|"status", icon?: string, className?: string }
```

Import: `import { Marker } from "@vemox/vanilla-ui/marker"` (or from `"@vemox/vanilla-ui"`).

### MessageScroller

```js
function MessageScroller(options)
```

```text
A scrolling log for a conversation or any stream of entries (role="log"). It sticks to the newest entry until the reader scrolls up;
then new entries and growing ones (streamed text) do not move the view, and a "Jump to latest" button (with a count of new entries)
brings the reader back. `prepend()` adds history above without moving what the reader is looking at. Messages are grouped with
groupMessages() as they arrive. `destroy()` disconnects its observers.
options: { label: string, children?: any, height?: string, threshold?: number, className?: string, onReachStart?: () => void }
  `threshold`: pixels from the bottom that still count as "at the latest" (default 32). `onReachStart` runs when the reader reaches
  the top (load older entries there, then prepend them); it runs again only after the next prepend.
```

Import: `import { MessageScroller } from "@vemox/vanilla-ui/message-scroller"` (or from `"@vemox/vanilla-ui"`).

### Trace

```js
function Trace(options)
```

```text
The steps an agent took (or is taking): each with a title, a status (pending, running, done, error), an optional duration, an
optional body and nested steps. Steps with a body or children collapse; running and failed ones start open. Status is shown by its
own icon shape and named in text, never by colour alone. Not a JavaScript stack trace and not a network waterfall.
options: { steps: TraceStep[], label?: string, expanded?: string[], className?: string, onToggle?: (id: string, open: boolean) => void }
  `expanded` (ids) overrides which steps start open. Ids default to their position ("0", "0.1").
```

Import: `import { Trace } from "@vemox/vanilla-ui/trace"` (or from `"@vemox/vanilla-ui"`).

### QRCode

```js
function QRCode(options)
```

```text
A QR code for a short text or URL, drawn as SVG squares with a 4-module quiet zone. Dark modules are black on white by default
(--vui-qr-dark / --vui-qr-light) because many readers cannot scan inverted codes. `label` is the accessible name ("QR code for
example.com"); the drawing itself is hidden from assistive tech. Up to 106 bytes of UTF-8 (version 6, level M); longer text
renders nothing and says so.
@param {{ value: string, label: string, size?: string, className?: string }} options `size` is the CSS width (default "10rem").
```

Import: `import { QRCode } from "@vemox/vanilla-ui/qr-code"` (or from `"@vemox/vanilla-ui"`).

### encodeQR

```js
function encodeQR(text, options = {})
```

```text
Encode text as a QR code (byte mode, level M, smallest version 1-6 that fits).
text: string
@param {{ mask?: number }} [options] force one of the eight masks (0-7) instead of the one with the lowest penalty
@returns {{ version: number, size: number, mask: number, modules: boolean[][] }} modules[y][x], true = dark
@throws {RangeError} when the UTF-8 text is longer than 106 bytes
```

Import: `import { encodeQR } from "@vemox/vanilla-ui/qr-code"` (or from `"@vemox/vanilla-ui"`).

### qrCapacity

```js
const qrCapacity = (version)
```

```text
Bytes of payload a version holds in byte mode at level M (4 mode bits + 8 count bits).
```

Import: `import { qrCapacity } from "@vemox/vanilla-ui/qr-code"` (or from `"@vemox/vanilla-ui"`).

### Questionnaire

```js
function Questionnaire(options)
```

```text
Questions one at a time: pick one (`single`), pick several (`multiple`) or write (`text`). Each question is required or can be
skipped. Back, Skip and Next move through them, a line says where you are ("Question 2 of 5"), and Finish shows the answers.
The value is an object keyed by question name; skipped questions are left out. For free-form steps with your own content, use Wizard.
@param {{ questions: Question[], value?: Record<string, any>, defaultValue?: Record<string, any>, label?: string, finishLabel?: string,
  doneText?: string, className?: string, onChange?: (value: Record<string, any>) => void, onComplete?: (value: Record<string, any>) => void }} options
```

Import: `import { Questionnaire } from "@vemox/vanilla-ui/questionnaire"` (or from `"@vemox/vanilla-ui"`).

### BorderTrace

```js
function BorderTrace(options = {})
```

```text
A rounded frame with a stroke segment travelling around its border, for the one thing on a screen that is live (a running job, the
recommended plan). The optional glow is a second, wider stroke at low opacity, not a blur. Colour: `color` of the element (the
primary by default). Reduced motion: the segment rests in one place. The animation pauses while the tab is hidden.
[options]: { children?: any, duration?: number, length?: number, glow?: boolean, width?: number, className?: string }
  `duration` ms per lap (default 4000); `length` share of the perimeter the segment covers (default 0.22); `width` stroke px (default 1).
```

Import: `import { BorderTrace } from "@vemox/vanilla-ui/border-trace"` (or from `"@vemox/vanilla-ui"`).

### TextSwap

```js
function TextSwap(options)
```

```text
One word in a sentence that changes every few seconds ("Build forms / tables / editors"), sliding up while the width eases to the
next word. Assistive tech gets every word once, in a visually hidden list, and no live region fires on the timer. Reduced motion:
the first word, no cycle. Pauses while the tab is hidden and while the pointer or focus is on it.
options: { words: string[], interval?: number, label?: string, className?: string }
  `interval` ms per word (default 2600); `label` is put before the hidden list of words (none by default: "forms, tables, or editors").
```

Import: `import { TextSwap } from "@vemox/vanilla-ui/text-swap"` (or from `"@vemox/vanilla-ui"`).

### Lens

```js
function Lens(options)
```

```text
A round magnifier over an image. Move the pointer over it, or focus it and use the arrow keys (Shift for bigger steps); Escape hides
the lens. The disc holds a second copy of the same image, scaled with a transform: no canvas, nothing re-encoded. The image keeps
its alt text; the lens itself is decorative.
@param {{ src: string, alt: string, zoom?: number, size?: number, className?: string }} options `size` is the disc diameter in px (default 160).
```

Import: `import { Lens } from "@vemox/vanilla-ui/lens"` (or from `"@vemox/vanilla-ui"`).

### CardStack

```js
function CardStack(options)
```

```text
Cards on a pile: one on top, the edges of the next ones behind it. Previous / Next buttons and the arrow keys move through them;
cards that are not on top stay in the DOM with `hidden`. "2 of 5" says where you are. Reduced motion: the top card changes without
the slide.
options: { cards: any[], label: string, index?: number, loop?: boolean, className?: string, onChange?: (index: number) => void }
  `cards` are nodes (or text); `index` starts there; `loop` wraps from the last card to the first.
```

Import: `import { CardStack } from "@vemox/vanilla-ui/card-stack"` (or from `"@vemox/vanilla-ui"`).

### ScrollRail

```js
function ScrollRail(options)
```

```text
A thin vertical rail with a bead that follows how far a scrolling container you pass has scrolled (a long panel, a chat, a
code view). Not the page: for a bar across the top of the page, use ScrollProgress. Decorative: the container keeps its own
scrollbar and keyboard scrolling. Reduced motion: the bead jumps to its place instead of gliding.
options: { target: HTMLElement, className?: string }
```

Import: `import { ScrollRail } from "@vemox/vanilla-ui/scroll-rail"` (or from `"@vemox/vanilla-ui"`).

### PerspectiveGrid

```js
function PerspectiveGrid(options = {})
```

```text
A one-point perspective floor drawn on a canvas: rows that crowd toward a horizon and rails that meet at a vanishing
point. Decorative (aria-hidden). The line colour is the element's `color` (set it with a token; the default is the
foreground token at low strength). It repaints when the theme changes through setTheme() or the system scheme; after
changing data-theme on an ancestor yourself, call redraw(). It draws in once from the horizon, 700ms, and is
static under reduced motion. It fills its container: give the container a size.
[options]: { density?: number, horizon?: number, fade?: number, vanishX?: number, strength?: number, animate?: boolean, className?: string }
  `density` rails across the visible width (4-64, default 18). `horizon` height of the horizon as a fraction of the box (0.05-0.95, default 0.42).
  `fade` how much the lines fade toward the horizon (0-1, default 0.85). `vanishX` the vanishing point across the box (0-1, default 0.5).
  `strength` line opacity (0-1, default 0.1). `animate` false draws the final frame at once.
```

Import: `import { PerspectiveGrid } from "@vemox/vanilla-ui/perspective-grid"` (or from `"@vemox/vanilla-ui"`).

### PointerHighlight

```js
function PointerHighlight({ text, className, threshold = 0.6 } = {})
```

```text
A word with a hand-drawn underline that draws once, the first time the word scrolls into view. The text stays plain
text in the flow; the stroke is decorative (aria-hidden) and uses the primary token. Under reduced motion it is
already drawn.
@param {{ text: string, className?: string, threshold?: number }} options `threshold` how much of the word must be visible (0-1, default 0.6)
```

Import: `import { PointerHighlight } from "@vemox/vanilla-ui/pointer-highlight"` (or from `"@vemox/vanilla-ui"`).

### celebrate

```js
function celebrate({ origin, count = 90, duration = 1600, colors = ["--vui-primary", "--vui-success", "--vui-warning", "--vui-danger", "--vui-info"] } = {})
```

```text
A short burst of confetti from an element (or the middle of the screen). Does nothing when the user prefers reduced motion.
[options]: { origin?: Element, count?: number, duration?: number, colors?: string[] }
@returns {() => void} stops and removes it early
```

Import: `import { celebrate } from "@vemox/vanilla-ui/motion"` (or from `"@vemox/vanilla-ui"`).

## Everyday components (fix mission, phase 4)

### VisuallyHidden

```js
function VisuallyHidden(options = {})
```

```text
Text that only assistive technology reads: an icon button's extra context, a table's caption, a status word. With `focusable`, it
becomes visible while it holds focus (for a link or button that sighted keyboard users must see when they reach it).
[options]: { children?: any, focusable?: boolean, as?: "span"|"div"|"p", className?: string }
```

Import: `import { VisuallyHidden } from "@vemox/vanilla-ui/visually-hidden"` (or from `"@vemox/vanilla-ui"`).

### Heading

```js
function Heading(options = {})
```

```text
A heading with the kit's type scale. `level` (1-6) decides the element and the document outline and is fixed once created; `size`
decides only how big it looks, so a section can keep h2 in the outline and still read small. `eyebrow` adds a short line above, inside
the heading's group, that is not part of the heading's name.
@param {{ level?: 1|2|3|4|5|6, size?: "xs"|"sm"|"md"|"lg"|"xl"|"2xl"|"3xl", children?: any, eyebrow?: string, align?: "start"|"center"|"end",
  balance?: boolean, id?: string, className?: string }} [options]
```

Import: `import { Heading } from "@vemox/vanilla-ui/heading"` (or from `"@vemox/vanilla-ui"`).

### Text

```js
function Text(options = {})
```

```text
Body text with the kit's sizes and tones. `lines` clamps to that many lines (the full text stays in the DOM and is read whole).
Tones never carry meaning alone: say "Overdue", don't only colour it.
@param {{ children?: any, as?: "p"|"span"|"div"|"small"|"strong"|"em", size?: "xs"|"sm"|"md"|"lg", tone?: "default"|"muted"|"primary"|"success"|"warning"|"danger",
  weight?: "regular"|"medium"|"semibold", lines?: number, mono?: boolean, align?: "start"|"center"|"end", className?: string }} [options]
```

Import: `import { Text } from "@vemox/vanilla-ui/text"` (or from `"@vemox/vanilla-ui"`).

### Link

```js
function Link(options)
```

```text
A text link. Only http(s), mailto and relative addresses are linked; anything else (javascript:, data:) renders as plain text with a
console warning. `external` opens a new tab with rel="noopener noreferrer" and says so to screen readers; `current` marks the link of
the page being shown (aria-current="page").
@param {{ href: string, children?: any, external?: boolean, current?: boolean, tone?: "default"|"muted"|"inherit", underline?: "always"|"hover",
  download?: string|boolean, onClick?: (event: MouseEvent) => void, className?: string }} options
```

Import: `import { Link } from "@vemox/vanilla-ui/link"` (or from `"@vemox/vanilla-ui"`).

### Blockquote

```js
function Blockquote(options)
```

```text
A quotation with its attribution. The quote is a `<blockquote>` (its `cite` attribute only when `href` is a safe address); the person
and the source go in a `<figcaption>` so they are read with it, not inside the quote.
options: { children: any, author?: string, source?: string, href?: string, size?: "md"|"lg", className?: string }
```

Import: `import { Blockquote } from "@vemox/vanilla-ui/blockquote"` (or from `"@vemox/vanilla-ui"`).

### Figure

```js
function Figure(options = {})
```

```text
An image (or any node) with a caption. `alt` is required for an image that carries meaning; pass `alt: ""` for a decorative one.
Unsafe sources (javascript:, SVG data) are not loaded. Width and height reserve the space so the page does not jump.
@param {{ src?: string, alt?: string, caption?: any, children?: Node, width?: number, height?: number, ratio?: string, fit?: "cover"|"contain",
  loading?: "lazy"|"eager", className?: string }} options
```

Import: `import { Figure } from "@vemox/vanilla-ui/figure"` (or from `"@vemox/vanilla-ui"`).

### Truncate

```js
function Truncate(options = {})
```

```text
Text cut to `lines` lines with an ellipsis. A "Show more" button appears only when the text really overflows (measured, and again
when the width changes) and expands it in place; "Show less" folds it again and keeps focus on the button. Without `expandable` the
full text is still in the DOM, so screen readers read it all, and it is the element's title.
@param {{ text?: string, children?: any, lines?: number, expandable?: boolean, moreLabel?: string, lessLabel?: string, onToggle?: (open: boolean) => void,
  className?: string }} [options]
```

Import: `import { Truncate } from "@vemox/vanilla-ui/truncate"` (or from `"@vemox/vanilla-ui"`).

### Mark

```js
function Mark(options)
```

```text
Highlighted text: a `<mark>`, so the highlight is in the document, not only in the colour. `label` adds words read before the
marked text by screen readers that do not announce marks ("Match:", "Changed:").
options: { children: any, tone?: "accent"|"success"|"warning"|"danger", label?: string, className?: string }
```

Import: `import { Mark } from "@vemox/vanilla-ui/mark"` (or from `"@vemox/vanilla-ui"`).

### Spacer

```js
function Spacer(options = {})
```

```text
Empty space. In a flex row or column, `grow` pushes the items after it to the far end (the usual "title … actions" split); otherwise
it is a fixed gap of `size` (0.25rem steps or a CSS length). Hidden from assistive technology.
[options]: { size?: number|string, axis?: "block"|"inline", grow?: boolean, className?: string }
```

Import: `import { Spacer } from "@vemox/vanilla-ui/spacer"` (or from `"@vemox/vanilla-ui"`).

### Center

```js
function Center(options = {})
```

```text
Centres its children on one or both axes inside the space it gets (`minHeight` gives it room). `inline` makes it an inline-flex box
for centring an icon on a line of text. The reading order stays the DOM order.
[options]: { children?: any, axis?: "both"|"inline"|"block", minHeight?: string, inline?: boolean, gap?: number|string, className?: string }
```

Import: `import { Center } from "@vemox/vanilla-ui/center"` (or from `"@vemox/vanilla-ui"`).

### Wrap

```js
function Wrap(options = {})
```

```text
A row of items (tags, filters, people) that wraps to at most `maxLines` lines; whatever does not fit is hidden behind a "+N more"
button, which shows everything, and "Show less" folds it again. Measured, so it adapts when the width changes. Items stay in the DOM
order; hidden ones get `hidden`, so they are not read or tabbed to until shown.
@param {{ children?: any, maxLines?: number, gap?: number|string, label?: string, moreLabel?: (count: number) => string, lessLabel?: string,
  onToggle?: (open: boolean) => void, className?: string }} [options]
```

Import: `import { Wrap } from "@vemox/vanilla-ui/wrap"` (or from `"@vemox/vanilla-ui"`).

### Sticky

```js
function Sticky(options = {})
```

```text
Keeps its content in view while the page (or the scrolling box it is in) scrolls past: `position: sticky` at `top` (or `bottom`).
The wrapper has no box of its own (display: contents), so the content sticks within the wrapper's parent, as people expect. It knows
when it is stuck (a sentinel watched by an IntersectionObserver), then sets `data-stuck` (a hairline edge appears) and calls `onStuck`.
[options]: { children?: any, top?: string, bottom?: string, zIndex?: number, label?: string, onStuck?: (stuck: boolean) => void, className?: string }
```

Import: `import { Sticky } from "@vemox/vanilla-ui/sticky"` (or from `"@vemox/vanilla-ui"`).

### ScrollShadow

```js
function ScrollShadow(options)
```

```text
A scrolling box that shows a soft edge where more content is hidden, so people see there is more. The edges follow the scroll
position (start, end, both, none) in either axis. It is a keyboard-scrollable region, named by `label`.
options: { children?: any, label: string, maxHeight?: string, maxWidth?: string, orientation?: "vertical"|"horizontal", className?: string }
```

Import: `import { ScrollShadow } from "@vemox/vanilla-ui/scroll-shadow"` (or from `"@vemox/vanilla-ui"`).

### Bleed

```js
function Bleed(options = {})
```

```text
Lets content reach past its container's padding: a wide image or table inside an article. `inline` is how far it reaches on each
side (the container's padding); `full` reaches the edges of the viewport instead.
[options]: { children?: any, inline?: string, full?: boolean, className?: string }
```

Import: `import { Bleed } from "@vemox/vanilla-ui/bleed"` (or from `"@vemox/vanilla-ui"`).

### FooterBar

```js
function FooterBar(options)
```

```text
A bar along the bottom of a page or panel: status on the start side, actions on the end side. `sticky` keeps it at the bottom of
the scroller while content scrolls under it, with room for the phone's home indicator. A named region, so it can be found by landmark.
options: { start?: any, end?: any, children?: any, label: string, sticky?: boolean, className?: string }
```

Import: `import { FooterBar } from "@vemox/vanilla-ui/footer-bar"` (or from `"@vemox/vanilla-ui"`).

### Navbar

```js
function Navbar(options)
```

```text
The site's main navigation bar: brand, links and actions. The link of the page being shown gets aria-current="page". When the links
do not fit (measured), they fold into a "Menu" disclosure button that opens them as a list under the bar; Escape or choosing a link
closes it and focus goes back to the button. Only safe addresses are linked.
@param {{ label: string, brand?: any, brandHref?: string, items: { label: string, href: string, current?: boolean }[], actions?: any,
  menuLabel?: string, onNavigate?: (item: object, event: MouseEvent) => void, className?: string }} options
```

Import: `import { Navbar } from "@vemox/vanilla-ui/navbar"` (or from `"@vemox/vanilla-ui"`).

### AppBar

```js
function AppBar(options)
```

```text
The bar at the top of an app screen: an optional navigation button (it opens your drawer or sidebar and reflects `navigationOpen`),
the screen title and actions. Actions that do not fit the width (measured) move into a "More actions" menu, keeping their order.
@param {{ title: any, actions?: { label: string, icon: string, onSelect: () => void, disabled?: boolean }[], onNavigation?: () => void,
  navigationLabel?: string, navigationControls?: string, navigationOpen?: boolean, sticky?: boolean, className?: string }} options
```

Import: `import { AppBar } from "@vemox/vanilla-ui/app-bar"` (or from `"@vemox/vanilla-ui"`).

### Note

```js
function Note(options = {})
```

```text
A side note in running content: extra context, a tip, a caution. Unlike Alert it is not a live region: it is part of the page and is
read in order, as an aside named by its title (role="note").
options: { title?: string, children?: any, tone?: "neutral"|"info"|"tip"|"caution", icon?: string|false, className?: string }
```

Import: `import { Note } from "@vemox/vanilla-ui/note"` (or from `"@vemox/vanilla-ui"`).

### InlineMessage

```js
function InlineMessage(options = {})
```

```text
A one-line status beside the thing it is about ("Saved", "3 seats left", "Could not connect"). With `live`, changes made with set()
are announced: politely for info/success/warning, assertively for errors. The icon shape and the words carry the meaning, not colour.
[options]: { children?: any, tone?: "info"|"success"|"warning"|"error", live?: boolean, className?: string }
```

Import: `import { InlineMessage } from "@vemox/vanilla-ui/inline-message"` (or from `"@vemox/vanilla-ui"`).

### FileButton

```js
function FileButton(options)
```

```text
A button that opens the file chooser, for places where a whole drop zone is too much ("Upload avatar", "Import CSV"). Files are
checked against `accept` and `maxSize` here too (the chooser's filter can be bypassed); `onSelect` gets the accepted files and the
rejected ones with a reason. Nothing is uploaded. The input is reset after each pick, so the same file can be chosen again.
@param {{ label: string, accept?: string|string[], multiple?: boolean, maxSize?: number, capture?: "user"|"environment", variant?: string, size?: string,
  icon?: string, disabled?: boolean, onSelect?: (files: File[], rejected: { file: File, reason: string }[]) => void, className?: string }} options
```

Import: `import { FileButton } from "@vemox/vanilla-ui/file-button"` (or from `"@vemox/vanilla-ui"`).

### ActionBar

```js
function ActionBar(options)
```

```text
A row of actions for the thing on screen (a document, a record): one Tab stop, arrow keys move between actions (role="toolbar").
Actions that do not fit the width (measured) move, in order, into a "More actions" menu at the end.
@param {{ label: string, actions: { label: string, icon?: string, onSelect: () => void, variant?: string, disabled?: boolean }[], size?: string,
  className?: string }} options
```

Import: `import { ActionBar } from "@vemox/vanilla-ui/action-bar"` (or from `"@vemox/vanilla-ui"`).

### Presence

```js
function Presence(options = {})
```

```text
Your own availability (Online, Away, Do not disturb, Offline): a button showing the current status that opens a menu of the others
(menuitemradio, the current one checked). The dot has a different shape per status, so colour is not the only signal.
@param {{ value?: "online"|"away"|"busy"|"offline", defaultValue?: "online"|"away"|"busy"|"offline", label?: string, statuses?: string[],
  onChange?: (value: string) => void, className?: string }} [options]
```

Import: `import { Presence } from "@vemox/vanilla-ui/presence"` (or from `"@vemox/vanilla-ui"`).

### AvatarBadge

```js
function AvatarBadge(options)
```

```text
An avatar with a status dot or a count on its corner ("3 unread"). The badge is part of the avatar's name ("Ana Ortiz, online",
"Ana Ortiz, 3 unread"), so it is not a separate, unlabelled spot. Counts above `max` show as "max+".
@param {{ name: string, src?: string, size?: string, status?: "online"|"away"|"busy"|"offline", count?: number, max?: number,
  countLabel?: (count: number) => string, className?: string }} options
```

Import: `import { AvatarBadge } from "@vemox/vanilla-ui/avatar-badge"` (or from `"@vemox/vanilla-ui"`).

### UserCard

```js
function UserCard(options)
```

```text
A person at a glance: avatar, name (a heading at `headingLevel`), job title, email (a mailto link) and your actions (Message, Follow).
With `href` the name links to their profile; the actions stay separate buttons, never inside the link.
@param {{ name: string, src?: string, title?: string, email?: string, meta?: any, href?: string, status?: "online"|"away"|"busy"|"offline",
  actions?: any, headingLevel?: number, className?: string }} options
```

Import: `import { UserCard } from "@vemox/vanilla-ui/user-card"` (or from `"@vemox/vanilla-ui"`).

### MemberRow

```js
function MemberRow(options)
```

```text
One member of a team or project: avatar, name and email, a role select named after the person ("Role for Ana Ortiz") and a remove
button ("Remove Ana Ortiz"). Your own row (`you`) shows "(you)" and cannot remove itself; `locked` turns both controls off.
@param {{ name: string, email?: string, src?: string, role?: string, roles?: { value: string, label: string }[], you?: boolean, locked?: boolean,
  onRoleChange?: (role: string) => void, onRemove?: () => void, className?: string }} options
```

Import: `import { MemberRow } from "@vemox/vanilla-ui/member-row"` (or from `"@vemox/vanilla-ui"`).

### InviteForm

```js
function InviteForm(options)
```

```text
Invite people by email: type or paste addresses (each becomes a chip; invalid ones are refused with a message), pick a role and press
Send. `onInvite(emails, role)` may return a promise: the button is busy meanwhile, success clears the list and says how many were
invited, a rejection shows its message and keeps the list. Duplicates and existing members (`existing`) are refused.
@param {{ label?: string, roles?: { value: string, label: string }[], defaultRole?: string, existing?: string[], maxInvites?: number,
  onInvite: (emails: string[], role: string|undefined) => any, className?: string }} options
```

Import: `import { InviteForm } from "@vemox/vanilla-ui/invite-form"` (or from `"@vemox/vanilla-ui"`).

### TimezoneSelect

```js
function TimezoneSelect(options = {})
```

```text
Pick a time zone by city or offset: a searchable list of the IANA zones the browser knows (Intl), each labelled with its current UTC
offset ("UTC+01:00 Berlin, Europe"), sorted by offset. Defaults to the browser's own zone. The value is the IANA name ("Europe/Berlin").
@param {{ label?: string, value?: string, defaultValue?: string, zones?: string[], date?: Date, required?: boolean, disabled?: boolean,
  onChange?: (zone: string) => void, className?: string }} [options]
```

Import: `import { TimezoneSelect } from "@vemox/vanilla-ui/timezone-select"` (or from `"@vemox/vanilla-ui"`).

### Form

```js
function Form(options = {})
```

```text
A form for kit fields: on submit it validates every field, focuses the first invalid one and says how many need attention (a polite
status), or calls `onSubmit(values)` with `{ name: value }` from each field's `name`. While a returned promise runs, the form is
aria-busy and its submit buttons are disabled; a rejection shows its message. It knows whether anything changed since it was created
or last saved (`isDirty`).
@param {{ children?: any, label?: string, onSubmit?: (values: Record<string, any>) => any, onInvalid?: (fields: HTMLElement[]) => void,
  submitLabel?: string, resetLabel?: string, actions?: boolean, className?: string }} [options]
```

Import: `import { Form } from "@vemox/vanilla-ui/form"` (or from `"@vemox/vanilla-ui"`).

### SwitchGroup

```js
function SwitchGroup(options)
```

```text
A titled set of on/off settings (notifications, privacy): a fieldset whose legend names the group, one switch per setting with an
optional description. The value is the list of `value`s that are on. `min` requires at least that many on.
@param {{ label: string, items: { value: string, label: string, description?: string, disabled?: boolean }[], value?: string[], defaultValue?: string[],
  description?: string, min?: number, minMessage?: string, disabled?: boolean, name?: string, onChange?: (value: string[], event?: Event) => void, className?: string }} options
```

Import: `import { SwitchGroup } from "@vemox/vanilla-ui/switch-group"` (or from `"@vemox/vanilla-ui"`).

### CheckboxCard

```js
function CheckboxCard(options)
```

```text
A choice presented as a card (a plan add-on, a feature to enable): the whole card is the checkbox's label, so a click anywhere toggles
it, and the native checkbox keeps keyboard, form and screen-reader behaviour. Selected cards get a hairline accent border.
@param {{ label: string, description?: string, icon?: string, meta?: any, checked?: boolean, defaultChecked?: boolean, value?: string, name?: string,
  disabled?: boolean, required?: boolean, onChange?: (checked: boolean, event?: Event) => void, className?: string }} options
```

Import: `import { CheckboxCard } from "@vemox/vanilla-ui/checkbox-card"` (or from `"@vemox/vanilla-ui"`).

### ToggleGroup

```js
function ToggleGroup(options)
```

```text
Buttons that each stay pressed or not (text alignment, view filters): one Tab stop, arrow keys move between them, Space or Enter
presses. `type: "single"` keeps at most one pressed (pressing it again releases it unless `required`); "multiple" lets any number be
pressed. A named group of aria-pressed buttons, so it also works where radio semantics would be wrong (several may be on).
@param {{ label: string, items: { value: string, label: string, icon?: string, disabled?: boolean }[], type?: "single"|"multiple", value?: any, defaultValue?: any,
  required?: boolean, iconOnly?: boolean, size?: "sm"|"md", disabled?: boolean, onChange?: (value: any, event?: Event) => void, className?: string }} options
```

Import: `import { ToggleGroup } from "@vemox/vanilla-ui/toggle-group"` (or from `"@vemox/vanilla-ui"`).

### IBANInput

```js
function IBANInput(options = {})
```

```text
An IBAN field: letters upper-cased and grouped in fours while typing ("DE89 3704 0044 0532 0130 00"), checked on leaving the field
for a known country, that country's length and the mod-97 checksum. The value is the grouped form; `getElectronic()` returns it without
spaces. The description names the country once it is recognised.
@param {FieldOptions & { value?: string, defaultValue?: string, placeholder?: string, countries?: string[], locale?: string,
  onChange?: (value: string, event?: Event) => void }} [options]
```

Import: `import { IBANInput } from "@vemox/vanilla-ui/iban-input"` (or from `"@vemox/vanilla-ui"`).

### PostalCodeInput

```js
function PostalCodeInput(options = {})
```

```text
A postal code field that knows the format of `country` (25 countries: US ZIP and ZIP+4, UK, Canada, the Netherlands, Poland, Japan…):
it upper-cases and inserts the space or dash while typing, shows the country's example as placeholder, and checks the format on leaving
the field. Change `country` with update() (the value is re-formatted). Uses autocomplete="postal-code".
[options]: FieldOptions & { country?: string, value?: string, defaultValue?: string, placeholder?: string, onChange?: (value: string, event?: Event) => void }
```

Import: `import { PostalCodeInput } from "@vemox/vanilla-ui/postal-code-input"` (or from `"@vemox/vanilla-ui"`).

### SlugInput

```js
function SlugInput(options = {})
```

```text
The URL part of a page or project ("cafe-creme-menu"). While `source` (a field you pass, such as the title input) changes, the slug
follows it; once the person edits the slug themselves it stops following, until "Follow the title" (the link button) is pressed. What
is typed is cleaned as it goes (lower case, no accents, single hyphens). `prefix` shows where it will live ("acme.com/blog/").
@param {FieldOptions & { source?: HTMLElement, prefix?: string, value?: string, defaultValue?: string, maxLength?: number,
  followLabel?: string, onChange?: (value: string, event?: Event) => void }} [options]
```

Import: `import { SlugInput } from "@vemox/vanilla-ui/slug-input"` (or from `"@vemox/vanilla-ui"`).

### UsernameInput

```js
function UsernameInput(options = {})
```

```text
A username field that checks availability while typing: after a pause, `check(name)` (your server call; true, false, or a message
for "taken") runs and the result is announced politely ("Checking…", "ada is available", "ada is taken"). Only the latest check
counts; an older answer arriving late is ignored. Characters are limited to `pattern` (letters, digits, _ . - by default) and lengths
to minLength–maxLength. validate() fails while a name is taken or still being checked.
@param {FieldOptions & { check?: (name: string) => boolean|string|Promise<boolean|string>, minLength?: number, maxLength?: number,
  pattern?: RegExp, delay?: number, value?: string, defaultValue?: string, onChange?: (value: string, event?: Event) => void }} [options]
```

Import: `import { UsernameInput } from "@vemox/vanilla-ui/username-input"` (or from `"@vemox/vanilla-ui"`).

### ConfirmField

```js
function ConfirmField(options)
```

```text
Type-to-confirm for something that cannot be undone: the destructive button stays disabled until the exact `phrase` is typed
(case-sensitive unless `ignoreCase`), then runs `onConfirm` (busy while a returned promise runs). Paste is allowed: what matters is
that the person read the phrase, which is shown in the label.
options: { phrase: string, label?: string, actionLabel?: string, description?: string, ignoreCase?: boolean, onConfirm?: () => any, disabled?: boolean, className?: string }
```

Import: `import { ConfirmField } from "@vemox/vanilla-ui/confirm-field"` (or from `"@vemox/vanilla-ui"`).

### CountrySelect

```js
function CountrySelect(options = {})
```

```text
Choose a country: a searchable list of every ISO 3166 country, named in the reader's language (Intl.DisplayNames, `locale`). No flags:
they are not a language, and some systems draw them as letter pairs. Typing matches the name. `priority` codes are listed first. The value is the code ("DE").
@param {{ label?: string, value?: string, defaultValue?: string, countries?: string[], priority?: string[], locale?: string, required?: boolean, disabled?: boolean,
  placeholder?: string, name?: string, onChange?: (code: string) => void, className?: string }} [options]
```

Import: `import { CountrySelect } from "@vemox/vanilla-ui/country-select"` (or from `"@vemox/vanilla-ui"`).

### AddressFields

```js
function AddressFields(options = {})
```

```text
A postal address as a group of fields that follows the country: the postal code comes before the city where people write it that
way (Germany, France…), a region field (State, Province, Prefecture) appears only where addresses use one, and the postal code checks
that country's format. Every field has its autocomplete token, so browsers can fill it. The value is
`{ line1, line2, city, region, postalCode, country }`.
@param {{ legend?: string, value?: object, defaultValue?: object, country?: string, countries?: string[], required?: boolean, disabled?: boolean,
  locale?: string, onChange?: (value: object) => void, className?: string }} [options]
```

Import: `import { AddressFields } from "@vemox/vanilla-ui/address-fields"` (or from `"@vemox/vanilla-ui"`).

### TreeSelect

```js
function TreeSelect(options)
```

```text
Choose from options that nest (folders, departments, categories): a combobox button that opens a tree. Up and Down move through the
visible items, Right opens a branch (or moves into it), Left closes it (or goes to the parent), Enter or a click chooses (a branch that
cannot be chosen opens or closes instead), typing a
letter jumps to the next item starting with it, Escape closes and returns focus. With `multiple`, items are checkable and the list
stays open; the value is then an array. `selectable: "leaves"` lets only items without children be chosen.
@param {FieldOptions & { options: { value: string, label: string, children?: any[], disabled?: boolean }[], multiple?: boolean,
  selectable?: "all"|"leaves", placeholder?: string, value?: any, defaultValue?: any, onChange?: (value: any, event?: Event) => void }} options
```

Import: `import { TreeSelect } from "@vemox/vanilla-ui/tree-select"` (or from `"@vemox/vanilla-ui"`).

### Cascader

```js
function Cascader(options)
```

```text
Choose a path through nested options (country, region, city): a combobox button opens columns side by side; choosing an item with
children opens the next column, choosing a leaf sets the value and closes. Up and Down move in a column, Right (or Enter) goes into
an item's children, Left goes back a column, Escape closes. The value is the path of values (["eu", "de", "berlin"]); the button shows
the labels joined with " / ".
@param {FieldOptions & { options: { value: string, label: string, children?: any[], disabled?: boolean }[], placeholder?: string,
  separator?: string, changeOnSelect?: boolean, value?: string[], defaultValue?: string[], onChange?: (path: string[], event?: Event) => void }} options
```

Import: `import { Cascader } from "@vemox/vanilla-ui/cascader"` (or from `"@vemox/vanilla-ui"`).

### EmojiPicker

```js
function EmojiPicker(options = {})
```

```text
Pick an emoji (a reaction, a status): a search field that filters by name ("heart", "thumbs"), then a grid grouped by kind with a
"Recently used" row (remembered with `storageKey`). Arrow keys move through the grid (one Tab stop), Enter or a click picks. Each
emoji is a button named by its words, so screen readers say "thumbs up" rather than reading the character.
@param {{ label?: string, onSelect?: (emoji: { char: string, name: string }) => void, storageKey?: string, columns?: number, recentLimit?: number,
  searchLabel?: string, className?: string }} [options]
```

Import: `import { EmojiPicker } from "@vemox/vanilla-ui/emoji-picker"` (or from `"@vemox/vanilla-ui"`).

### SortMenu

```js
function SortMenu(options)
```

```text
"Sort by" for a list or board: a button that says what the order is ("Sort: Updated, newest first") and opens a menu with the fields
and the direction as two groups of radio items. The value is `{ field, direction }`.
@param {{ fields: { value: string, label: string, ascending?: string, descending?: string }[], value?: { field: string, direction: "asc"|"desc" },
  defaultValue?: { field: string, direction: "asc"|"desc" }, label?: string, size?: string, onChange?: (value: { field: string, direction: string }) => void, className?: string }} options
```

Import: `import { SortMenu } from "@vemox/vanilla-ui/sort-menu"` (or from `"@vemox/vanilla-ui"`).

### ViewSwitcher

```js
function ViewSwitcher(options)
```

```text
Switch how a collection is shown (list, board, calendar): a radio group of icon buttons that remembers the choice (`storageKey`)
and names the region it controls (`controls`). Arrow keys move and choose, like any radio group.
@param {{ label?: string, views: { value: string, label: string, icon?: string }[], value?: string, defaultValue?: string, storageKey?: string,
  controls?: string, iconOnly?: boolean, onChange?: (value: string) => void, className?: string }} options
```

Import: `import { ViewSwitcher } from "@vemox/vanilla-ui/view-switcher"` (or from `"@vemox/vanilla-ui"`).

### DensityControl

```js
function DensityControl(options = {})
```

```text
How tightly lists and tables are packed: Compact, Normal or Comfortable, as a small radio group. It sets `data-density` on `target`
(default: the document); Table and MemberRow rows inside follow it (pass the same value to DataTable's `density`, which has its own).
It remembers the choice with `storageKey` and calls `onChange`.
@param {{ label?: string, value?: "compact"|"normal"|"comfortable", defaultValue?: "compact"|"normal"|"comfortable", target?: HTMLElement, storageKey?: string,
  onChange?: (value: string) => void, className?: string }} [options]
```

Import: `import { DensityControl } from "@vemox/vanilla-ui/density-control"` (or from `"@vemox/vanilla-ui"`).

### SavedViewMenu

```js
function SavedViewMenu(options = {})
```

```text
Saved views of a list (filters, sort, columns): a menu button named after the current view that lists the saved ones (radio items),
"Save as new view…" (asks for a name in a small dialog, then calls `getState()` and stores it) and "Delete this view". Views are kept
in `storageKey` when given; `onApply(view)` receives the view to restore.
@param {{ label?: string, views?: { id: string, name: string, state?: any }[], current?: string, storageKey?: string, getState?: () => any,
  onApply?: (view: { id: string, name: string, state?: any }) => void, onChange?: (views: any[]) => void, className?: string }} [options]
```

Import: `import { SavedViewMenu } from "@vemox/vanilla-ui/saved-view-menu"` (or from `"@vemox/vanilla-ui"`).

### Hotkey

```js
function Hotkey(options)
```

```text
A keyboard shortcut that works and shows itself: it listens for `keys` ("mod+k", "shift+?", "g") on the document (or `target`) and
calls `onTrigger`, and renders the keys as `<kbd>` with the platform's names (⌘ on Apple systems, Ctrl elsewhere). Typing in a field
does not trigger it unless `allowInFields`. With `for`, the element gets `aria-keyshortcuts`, so screen readers announce it too.
@param {{ keys: string, onTrigger?: (event: KeyboardEvent) => void, target?: HTMLElement|Document, for?: HTMLElement, allowInFields?: boolean,
  disabled?: boolean, hidden?: boolean, className?: string }} options
```

Import: `import { Hotkey } from "@vemox/vanilla-ui/hotkey"` (or from `"@vemox/vanilla-ui"`).

### CookieNotice

```js
function CookieNotice(options = {})
```

```text
A notice that the site uses cookies (the essential kind that need no consent): a bar at the bottom with the message, a link to the
policy and "OK". Once dismissed it stays away (remembered with `storageKey`, per browser). For optional cookies that need consent,
ask with real choices instead; this component only informs. It is a named region, not a dialog: it never blocks the page.
@param {{ message?: any, policyHref?: string, policyLabel?: string, acceptLabel?: string, storageKey?: string, position?: "bottom"|"inline",
  onAccept?: () => void, className?: string }} [options]
```

Import: `import { CookieNotice } from "@vemox/vanilla-ui/cookie-notice"` (or from `"@vemox/vanilla-ui"`).

### OfflineBanner

```js
function OfflineBanner(options = {})
```

```text
Tells people when the connection drops: a banner appears while the browser is offline ("You're offline. Changes will be saved when
you reconnect.") and says "Back online" for a few seconds when it returns. It follows the browser's online/offline events and
`navigator.onLine`; `onRetry` adds a "Try again" button while offline. Polite status, so screen readers hear the change.
@param {{ message?: string, onlineMessage?: string, onRetry?: () => void, retryLabel?: string, backOnlineFor?: number, onChange?: (online: boolean) => void,
  className?: string }} [options]
```

Import: `import { OfflineBanner } from "@vemox/vanilla-ui/offline-banner"` (or from `"@vemox/vanilla-ui"`).

### SaveStatus

```js
function SaveStatus(options = {})
```

```text
The "Saving… / Saved 2 minutes ago / Couldn't save" line next to an editor. Call `set("saving")`, `set("saved")` or `set("error")`;
the time since the last save stays current (Intl relative time, refreshed every 30 s), an error offers "Retry" when `onRetry` is
given. A polite status, so the change is heard without stealing focus.
[options]: { state?: "idle"|"saving"|"saved"|"error", savedAt?: Date|number, error?: string, onRetry?: () => void, locale?: string, className?: string }
```

Import: `import { SaveStatus } from "@vemox/vanilla-ui/save-status"` (or from `"@vemox/vanilla-ui"`).

### MaintenanceState

```js
function MaintenanceState(options = {})
```

```text
"Down for maintenance": the page people see while you work. It says until when (in their time zone), counts down to it, and when the
time comes it calls `onRetry` (and keeps offering "Try again"). A link to your status page is shown when given.
@param {{ title?: string, description?: any, until?: Date|number|string, statusHref?: string, onRetry?: () => void, headingLevel?: number, locale?: string,
  className?: string }} [options]
```

Import: `import { MaintenanceState } from "@vemox/vanilla-ui/maintenance-state"` (or from `"@vemox/vanilla-ui"`).

### NotFoundState

```js
function NotFoundState(options = {})
```

```text
The "page not found" page: what happened in plain words, a search field (your `onSearch`) to find what they were after, links to likely
places, and the way home. The address they tried can be shown (`path`), as text, never as a link.
@param {{ title?: string, description?: any, path?: string, onSearch?: (query: string) => void, links?: { label: string, href: string }[], homeHref?: string,
  headingLevel?: number, className?: string }} [options]
```

Import: `import { NotFoundState } from "@vemox/vanilla-ui/not-found-state"` (or from `"@vemox/vanilla-ui"`).

### ForbiddenState

```js
function ForbiddenState(options = {})
```

```text
The "you don't have access" page: says what is restricted, lets people ask for access (`onRequestAccess`; busy while it runs, then
"Request sent" and the button turns off) and offers to switch account (`switchAccountHref`). A rejection shows its message and the
button stays available.
[options]: { title?: string, description?: any, resource?: string, onRequestAccess?: () => any, switchAccountHref?: string, headingLevel?: number, className?: string }
```

Import: `import { ForbiddenState } from "@vemox/vanilla-ui/forbidden-state"` (or from `"@vemox/vanilla-ui"`).

### Announcement

```js
function Announcement(options)
```

```text
"What's new": a card that introduces a change once. It shows until dismissed ("Got it") and then stays away for that `id` (remembered
with `storageKey`), so the next announcement can have a new id. An optional action link ("Read the release notes"). A section named by
its title; dismissing moves focus to `returnFocus` (or the page's main landmark) so keyboard users do not lose their place.
@param {{ id: string, title: string, children?: any, items?: string[], badge?: string, actionLabel?: string, actionHref?: string, dismissLabel?: string,
  storageKey?: string, returnFocus?: HTMLElement, onDismiss?: () => void, className?: string }} options
```

Import: `import { Announcement } from "@vemox/vanilla-ui/announcement"` (or from `"@vemox/vanilla-ui"`).

### Composer

```js
function Composer(options)
```

```text
Where people write a message or comment: a text field that grows with its text, a Send button that is off while empty, Enter to send
and Shift+Enter for a new line, and a character count near `maxLength`. `onSend(text)` may return a promise: the field is read-only and
the button busy meanwhile; success clears the field, a rejection keeps the text and shows the error.
@param {{ label: string, placeholder?: string, value?: string, maxLength?: number, sendLabel?: string, submitOnEnter?: boolean, disabled?: boolean,
  onSend?: (text: string) => any, onInput?: (text: string) => void, className?: string }} options
```

Import: `import { Composer } from "@vemox/vanilla-ui/composer"` (or from `"@vemox/vanilla-ui"`).

### Comment

```js
function Comment(options)
```

```text
One comment: who, when ("3 minutes ago", exact time on hover), what, and its actions. Reply calls `onReply`; Edit (on your own comment)
turns the text into a field with Save and Cancel and calls `onEdit(text)`; Delete asks "Delete this comment?" inline first, then calls
`onDelete`. An article named by its author.
@param {{ author: string, avatar?: string, time?: Date|number|string, children?: any, text?: string, edited?: boolean, own?: boolean, locale?: string,
  onReply?: () => void, onEdit?: (text: string) => any, onDelete?: () => any, className?: string }} options
```

Import: `import { Comment } from "@vemox/vanilla-ui/comment"` (or from `"@vemox/vanilla-ui"`).

### CommentThread

```js
function CommentThread(options = {})
```

```text
A discussion: comments with one level of replies, a Composer for a new comment, and a reply box that opens under the comment you
answer (focus moves into it; Escape or Cancel closes it and returns focus). Long reply lists show the last `visibleReplies` behind
"Show N earlier replies". `onComment(text)` and `onReply(parentId, text)` may return the stored comment (or a promise of it); without
that, the text is added as `currentUser`.
@param {{ label?: string, comments?: { id: string, author: string, text: string, time?: any, own?: boolean, replies?: any[] }[], currentUser?: string,
  visibleReplies?: number, locale?: string, onComment?: (text: string) => any, onReply?: (parentId: string, text: string) => any, onEdit?: (id: string, text: string) => any,
  onDelete?: (id: string) => any, className?: string }} [options]
```

Import: `import { CommentThread } from "@vemox/vanilla-ui/comment-thread"` (or from `"@vemox/vanilla-ui"`).

### ReactionBar

```js
function ReactionBar(options = {})
```

```text
Emoji reactions under a message: each reaction is a toggle button with its count ("thumbs up: 3, you reacted"), and "Add reaction"
opens an emoji picker. Toggling your own reaction adds or removes one from the count. The value lists every reaction with its count
and whether it is yours.
@param {{ label?: string, reactions?: { emoji: string, name?: string, count: number, mine?: boolean }[], onToggle?: (emoji: string, mine: boolean) => void, picker?: boolean,
  className?: string }} [options]
```

Import: `import { ReactionBar } from "@vemox/vanilla-ui/reaction-bar"` (or from `"@vemox/vanilla-ui"`).

### ReadReceipt

```js
function ReadReceipt(options = {})
```

```text
The delivery state of a message you sent: Sending, Sent, Delivered, Read (with who read it: "Seen by Ana and 2 others") or Failed
(with "Retry" when `onRetry` is given). Icon shape and words together, so it does not depend on colour; changes made with set() are
announced politely.
[options]: { status?: "sending"|"sent"|"delivered"|"read"|"failed", readers?: string[], time?: any, locale?: string, onRetry?: () => void, className?: string }
```

Import: `import { ReadReceipt } from "@vemox/vanilla-ui/read-receipt"` (or from `"@vemox/vanilla-ui"`).

### InboxRow

```js
function InboxRow(options)
```

```text
One message in an inbox list: a checkbox to select it, a star toggle, and the row itself (sender, subject, preview, time) as one link
or button that opens it. Unread rows are bold and say "Unread" to screen readers. The three controls stay separate targets, never
nested inside each other.
@param {{ from: string, subject: string, preview?: string, time?: any, unread?: boolean, starred?: boolean, selected?: boolean, href?: string, locale?: string,
  attachments?: number, onOpen?: (event: Event) => void, onStar?: (starred: boolean) => void, onSelect?: (selected: boolean) => void, className?: string }} options
```

Import: `import { InboxRow } from "@vemox/vanilla-ui/inbox-row"` (or from `"@vemox/vanilla-ui"`).

### ActivityItem

```js
function ActivityItem(options)
```

```text
One line of an activity log: an icon, who did what to which thing ("Ana moved Login bug to Done"), when (relative, exact on hover)
and optional details (a diff, a comment) behind a "Show details" toggle. Meant to sit in an `<ol>` of events; renders an `<li>`.
options: { actor: string, action: string, target?: string, targetHref?: string, time?: any, icon?: string, details?: any, locale?: string, className?: string }
```

Import: `import { ActivityItem } from "@vemox/vanilla-ui/activity-item"` (or from `"@vemox/vanilla-ui"`).

### Feed

```js
function Feed(options)
```

```text
An endless list of posts or events (role="feed"): each item is an article with its position (aria-posinset/setsize); Page Down and Page
Up move between articles, as the ARIA feed pattern describes. When the end comes into view (or "Load more" is pressed) `onLoadMore()`
runs; the feed is aria-busy meanwhile and the new items are appended. Return `false` (or an empty array) when there is nothing more.
@param {{ label: string, items?: any[], onLoadMore?: () => Promise<any[]|false|void>|any[]|false|void, auto?: boolean, total?: number, loadMoreLabel?: string,
  endLabel?: string, className?: string }} options
```

Import: `import { Feed } from "@vemox/vanilla-ui/feed"` (or from `"@vemox/vanilla-ui"`).

### AnchorLinks

```js
function AnchorLinks(options)
```

```text
Jump links to the sections of a long page, in a row (or a column), that follow the reading: the section in view is marked with
aria-current="location" (IntersectionObserver). A click scrolls to the section (smoothly, unless reduced motion is asked for), moves
focus to it so keyboard and screen-reader users continue from there, and does not add history entries. `offset` leaves room for a
sticky header.
@param {{ label?: string, links: { href: string, label: string }[], orientation?: "horizontal"|"vertical", offset?: number, root?: HTMLElement,
  onNavigate?: (href: string) => void, className?: string }} options
```

Import: `import { AnchorLinks } from "@vemox/vanilla-ui/anchor-links"` (or from `"@vemox/vanilla-ui"`).

### Coachmark

```js
function Coachmark(options)
```

```text
Points out one new or hidden feature in place: a small pulsing beacon next to `target` (still, under reduced motion) that opens a hint
(title, text, "Got it"). After "Got it" it does not come back for that `id` (remembered with `storageKey`). The beacon is a real
button named after the hint, so it can be reached and opened from the keyboard; Escape closes the hint.
@param {{ id: string, target: HTMLElement, title: string, body?: any, placement?: string, storageKey?: string, dismissLabel?: string, open?: boolean,
  onDismiss?: () => void, className?: string }} options
```

Import: `import { Coachmark } from "@vemox/vanilla-ui/coachmark"` (or from `"@vemox/vanilla-ui"`).

### Hotspot

```js
function Hotspot(options)
```

```text
A picture with numbered points on it (parts of a product, places on a floor plan): each point is a button at `x`/`y` (percent of the
picture) named by its label; it opens a small panel with the content, Escape closes it. Arrow keys move between points in their
order. A list of the same points follows the picture for people who cannot see it.
options: { src: string, alt: string, spots: { x: number, y: number, label: string, content?: any }[], ratio?: string, list?: boolean, className?: string }
```

Import: `import { Hotspot } from "@vemox/vanilla-ui/hotspot"` (or from `"@vemox/vanilla-ui"`).

### PromptDialog

```js
function PromptDialog(options)
```

```text
Ask for one piece of text in a dialog ("Name the new folder"): `ask()` opens it and resolves with the text, or `null` when cancelled
(Cancel, Escape, the close button). The field is required unless `required: false`; `validate(text)` may return a message to keep the
dialog open; Enter confirms. Focus starts in the field (its text selected) and goes back to where it was.
@param {{ title: string, label: string, description?: string, defaultValue?: string, placeholder?: string, confirmLabel?: string, cancelLabel?: string,
  required?: boolean, validate?: (text: string) => string|null, className?: string }} options
```

Import: `import { PromptDialog } from "@vemox/vanilla-ui/prompt-dialog"` (or from `"@vemox/vanilla-ui"`).

### FormDialog

```js
function FormDialog(options)
```

```text
A short form in a dialog (rename, invite, new project): `ask()` opens it and resolves with `{ name: value }` of its fields once they
are valid and `onSubmit` (if given; may return a promise, the form is busy meanwhile) has finished, or with `null` when cancelled. A
rejected `onSubmit` shows its message and keeps the dialog open. `fields` is a function that builds fresh fields for every opening.
@param {{ title: string, description?: string, fields: () => any, submitLabel?: string, cancelLabel?: string, size?: "sm"|"md"|"lg",
  onSubmit?: (values: Record<string, any>) => any, className?: string }} options
```

Import: `import { FormDialog } from "@vemox/vanilla-ui/form-dialog"` (or from `"@vemox/vanilla-ui"`).

### InfiniteScroll

```js
function InfiniteScroll(options)
```

```text
Loads more of any list or grid as its end scrolls into view (an IntersectionObserver on a sentinel after the content, inside `root`
when the list scrolls in its own box). `onLoadMore()` returns the new nodes (appended to the content) or `false` when there are no more.
The content is aria-busy while loading and a polite status says "Loading more…" and, at the end, "No more items". A "Load more"
button stays available after an error and where scrolling is not possible, so keyboard and switch users are never stuck.
@param {{ children?: any, onLoadMore: () => any, root?: HTMLElement, rootMargin?: string, endLabel?: string, loadMoreLabel?: string, label?: string,
  className?: string }} options
```

Import: `import { InfiniteScroll } from "@vemox/vanilla-ui/infinite-scroll"` (or from `"@vemox/vanilla-ui"`).

### LoadMore

```js
function LoadMore(options)
```

```text
"Show more" for a paged list: the button says how much is left ("Show 20 more · 40 of 120"), is busy while `onLoad()` runs, announces
the result ("Showing 60 of 120") and moves focus to the first new item (the element `onLoad` resolves with, or `focusTarget()`), so
keyboard users continue where the new items start. It disappears when everything is shown.
options: { loaded: number, total?: number, pageSize?: number, onLoad: () => any, label?: string, className?: string }
```

Import: `import { LoadMore } from "@vemox/vanilla-ui/load-more"` (or from `"@vemox/vanilla-ui"`).

### SkeletonTable

```js
function SkeletonTable(options = {})
```

```text
A placeholder shaped like the table that is coming: a header and `rows` × `columns` bars of varied width. It is one polite status
("Loading people…") for assistive technology; the bars are hidden from it. The shimmer stops under reduced motion.
[options]: { rows?: number, columns?: number, label?: string, header?: boolean, className?: string }
```

Import: `import { SkeletonTable } from "@vemox/vanilla-ui/skeleton-table"` (or from `"@vemox/vanilla-ui"`).

### ColumnVisibility

```js
function ColumnVisibility(options)
```

```text
Choose which columns of a table are shown: a "Columns" button with a checkbox item per column (locked columns cannot be hidden, and
the last visible one cannot be either), plus "Show all". `onChange(keys)` receives the visible keys in column order: hand it to your
table. The menu stays open while toggling with Space.
@param {{ columns: { key: string, label: string, visible?: boolean, locked?: boolean }[], label?: string, size?: string, onChange?: (visible: string[]) => void,
  className?: string }} options
```

Import: `import { ColumnVisibility } from "@vemox/vanilla-ui/column-visibility"` (or from `"@vemox/vanilla-ui"`).

### DisplayMenu

```js
function DisplayMenu(options = {})
```

```text
How a list is shown, in one panel (as in issue trackers): "Grouping" and "Ordering" selects and the properties shown on each row as
switches, with "Reset to default". The value is `{ group, order, properties }`; every change calls `onChange`. The panel is a labelled
popover dialog opened from a "Display" button.
@param {{ label?: string, groupOptions?: { value: string, label: string }[], orderOptions?: { value: string, label: string }[], properties?: { value: string, label: string }[],
  value?: { group?: string, order?: string, properties?: string[] }, defaultValue?: { group?: string, order?: string, properties?: string[] },
  onChange?: (value: { group: string, order: string, properties: string[] }) => void, className?: string }} [options]
```

Import: `import { DisplayMenu } from "@vemox/vanilla-ui/display-menu"` (or from `"@vemox/vanilla-ui"`).

### PropertyTable

```js
function PropertyTable(options)
```

```text
The properties of one thing (an issue, a file, a server) as a two-column table you can edit in place: Enter or a click on a value
edits it with a control for its type (text, number, date, a select, or a switch for yes/no); Enter or leaving the field saves, Escape
cancels and returns focus to the value. Read-only properties are plain text. `onChange(key, value, all)` runs on every save.
@param {{ label: string, properties: { key: string, label: string, value?: any, type?: "text"|"number"|"date"|"select"|"boolean", options?: { value: string, label: string }[],
  readOnly?: boolean, format?: (value: any) => string }[], onChange?: (key: string, value: any, values: Record<string, any>) => void, className?: string }} options
```

Import: `import { PropertyTable } from "@vemox/vanilla-ui/property-table"` (or from `"@vemox/vanilla-ui"`).

### PlaybackRate

```js
function PlaybackRate(options = {})
```

```text
Playback speed for audio or video: a button showing the speed ("1.5×") that opens a menu of speeds (radio items). It sets
`media.playbackRate` when you pass the element, and follows changes made elsewhere (the media's ratechange).
[options]: { media?: HTMLMediaElement, value?: number, rates?: number[], label?: string, onChange?: (rate: number) => void, className?: string }
```

Import: `import { PlaybackRate } from "@vemox/vanilla-ui/playback-rate"` (or from `"@vemox/vanilla-ui"`).

### VolumeControl

```js
function VolumeControl(options = {})
```

```text
Volume for audio or video: a mute toggle (its name says what it will do: "Mute" / "Unmute") and a slider read as a percentage. It
sets the media's `volume` and `muted` when you pass the element and follows the media's volumechange. Unmuting at zero volume
restores the last level. Arrow keys on the slider change it in 5% steps.
[options]: { media?: HTMLMediaElement, value?: number, muted?: boolean, label?: string, onChange?: (state: { volume: number, muted: boolean }) => void, className?: string }
```

Import: `import { VolumeControl } from "@vemox/vanilla-ui/volume-control"` (or from `"@vemox/vanilla-ui"`).

### CoverImage

```js
function CoverImage(options)
```

```text
A wide header picture (a profile, a project, an event) that keeps its subject in view at every width: `focal` ({ x, y } in percent)
becomes the image's object-position. Text laid over it (`children`) sits on a solid scrim so it stays readable. With `onFocalChange`,
the picture becomes adjustable: a click sets the focal point, and arrow keys move it in 5% steps while it has focus.
@param {{ src: string, alt: string, focal?: { x: number, y: number }, height?: string, children?: any, onFocalChange?: (focal: { x: number, y: number }) => void,
  className?: string }} options
```

Import: `import { CoverImage } from "@vemox/vanilla-ui/cover-image"` (or from `"@vemox/vanilla-ui"`).

### SeatCounter

```js
function SeatCounter(options = {})
```

```text
How many seats (licences, members) to pay for: minus and plus buttons around the number, the price per seat and the total, kept up
to date. It cannot go below the seats already `used` (and says so) or above `max`. The total is announced politely as it changes.
@param {{ value?: number, min?: number, max?: number, used?: number, pricePerSeat?: number, currency?: string, period?: string, locale?: string, label?: string,
  onChange?: (seats: number) => void, className?: string }} [options]
```

Import: `import { SeatCounter } from "@vemox/vanilla-ui/seat-counter"` (or from `"@vemox/vanilla-ui"`).

### LicenseBadge

```js
function LicenseBadge(options)
```

```text
A licence at a glance: a badge with the SPDX identifier ("MIT") that opens what the licence lets people do, what it asks of them and
what it does not give, for the common open-source licences. Unknown identifiers show as they are, with a link to the text when
`href` is given. Plain summaries, not legal advice.
options: { spdx: string, href?: string, label?: string, className?: string }
```

Import: `import { LicenseBadge } from "@vemox/vanilla-ui/license-badge"` (or from `"@vemox/vanilla-ui"`).

### UsageBar

```js
function UsageBar(options)
```

```text
How much of a plan is used ("8.2 GB of 15 GB"): a meter whose fill can be split into parts (photos, documents, other), with the parts
listed in words beside it, so the numbers do not live only in colour. At `warnAt` (default 80%) it turns to the warning tone and says
how much is left; at the limit it says it is full.
@param {{ label: string, used: number, limit: number, unit?: string, segments?: { label: string, value: number }[], warnAt?: number, locale?: string,
  format?: (value: number) => string, className?: string }} options
```

Import: `import { UsageBar } from "@vemox/vanilla-ui/usage-bar"` (or from `"@vemox/vanilla-ui"`).

### Price

```js
function Price(options)
```

```text
A price, formatted for the reader's locale and currency (Intl.NumberFormat): "€16 / month". With `compareAt`, the old price is shown
struck through and both are read in words ("was €20, now €16"), since a line through text is not announced. `free` shows "Free"
for a zero amount.
options: { amount: number, currency?: string, period?: string, compareAt?: number, locale?: string, digits?: number, size?: "sm"|"md"|"lg", free?: boolean, className?: string }
```

Import: `import { Price } from "@vemox/vanilla-ui/price"` (or from `"@vemox/vanilla-ui"`).

### PlanPicker

```js
function PlanPicker(options)
```

```text
Choose a plan and how to pay: a Monthly / Yearly switch (with the yearly saving when there is one) above a radio group of plan cards;
the prices on the cards follow the period. The value is `{ plan, period }`. Arrow keys move between plans, like any radio group.
@param {{ plans: { id: string, name: string, monthly: number, yearly?: number, description?: string, features?: string[], badge?: string }[], value?: string,
  period?: "monthly"|"yearly", currency?: string, locale?: string, label?: string, onChange?: (value: { plan: string, period: string }) => void, className?: string }} options
```

Import: `import { PlanPicker } from "@vemox/vanilla-ui/plan-picker"` (or from `"@vemox/vanilla-ui"`).

### CouponInput

```js
function CouponInput(options)
```

```text
A discount code: type it (upper-cased, spaces dropped) and press Apply. `onApply(code)` checks it (your server) and returns what it
gives ({ label: "20% off" }) or throws/rejects with the reason, which is shown. An applied code becomes a chip with "Remove". Busy
while checking; results are announced.
@param {{ label?: string, value?: string, applied?: { code: string, label?: string }, onApply: (code: string) => any, onRemove?: (code: string) => void,
  applyLabel?: string, className?: string }} options
```

Import: `import { CouponInput } from "@vemox/vanilla-ui/coupon-input"` (or from `"@vemox/vanilla-ui"`).

### KbdChord

```js
function KbdChord(options)
```

```text
A key sequence shortcut ("G then I" to go to the inbox), shown as keys with "then" between them, that runs `onTrigger` when the keys
are pressed one after another within `timeout` milliseconds. Pressed keys are ignored while typing in a field and while a modifier
(Ctrl, Alt, Meta) is held, so it never fights the browser's own shortcuts. With `for`, that control gets aria-keyshortcuts.
options: { keys: string[], onTrigger?: () => void, timeout?: number, for?: HTMLElement, target?: HTMLElement|Document, disabled?: boolean, className?: string }
```

Import: `import { KbdChord } from "@vemox/vanilla-ui/kbd-chord"` (or from `"@vemox/vanilla-ui"`).

### LiveRegion

```js
function LiveRegion(options = {})
```

```text
Says things to screen-reader users without moving focus: `announce("3 results")`. Polite waits for a pause, assertive interrupts
(keep that for errors). The same text twice is announced twice (the region is cleared first). Hidden by default; `visible` shows the
last message too, for everyone.
[options]: { politeness?: "polite"|"assertive", visible?: boolean, clearAfter?: number, className?: string }
```

Import: `import { LiveRegion } from "@vemox/vanilla-ui/live-region"` (or from `"@vemox/vanilla-ui"`).

### RetryAction

```js
function RetryAction(options)
```

```text
What to show when loading failed: the message, "Try again", and (with `auto`) automatic retries after growing pauses ("Retrying in
4 s…", which a button can skip or cancel). After `maxAttempts` failed tries it stops retrying by itself and only offers the button.
`onRetry()` may return a promise; resolving it means success (the component then reports "Loaded" and `onSuccess` runs).
options: { message?: string, onRetry: () => any, auto?: boolean, maxAttempts?: number, delays?: number[], onSuccess?: () => void, className?: string }
```

Import: `import { RetryAction } from "@vemox/vanilla-ui/retry-action"` (or from `"@vemox/vanilla-ui"`).

### UnsavedGuard

```js
function UnsavedGuard(options = {})
```

```text
Keeps people from losing unsaved work: while there are changes (`markDirty()`, or your `isDirty()`), leaving or reloading the page asks
first (the browser's own beforeunload prompt), a small "Unsaved changes" status shows, and `confirmLeave()` asks in a dialog before an
in-app navigation (resolving true to leave). `markSaved()` ends it.
[options]: { isDirty?: () => boolean, message?: string, title?: string, leaveLabel?: string, stayLabel?: string, className?: string }
```

Import: `import { UnsavedGuard } from "@vemox/vanilla-ui/unsaved-guard"` (or from `"@vemox/vanilla-ui"`).

### LocaleSelect

```js
function LocaleSelect(options = {})
```

```text
Choose the language and region for formats: each locale is listed in its own language ("Deutsch (Deutschland)", "日本語 (日本)"), and a
line below shows what numbers and dates look like in the chosen one. The value is the BCP 47 tag ("de-DE").
[options]: { label?: string, value?: string, defaultValue?: string, locales?: string[], onChange?: (locale: string) => void, className?: string }
```

Import: `import { LocaleSelect } from "@vemox/vanilla-ui/locale-select"` (or from `"@vemox/vanilla-ui"`).

### Stopwatch

```js
function Stopwatch(options = {})
```

```text
Measures elapsed time: Start / Pause, Lap and Reset, with the laps listed (newest first, with the split). The running display is a
timer that screen readers do not read every tick; each lap and each pause is announced instead. It keeps counting correctly when the
tab is in the background (it measures, it does not count ticks).
[options]: { label?: string, laps?: boolean, onLap?: (ms: number) => void, className?: string }
```

Import: `import { Stopwatch } from "@vemox/vanilla-ui/stopwatch"` (or from `"@vemox/vanilla-ui"`).

### Clock

```js
function Clock(options = {})
```

```text
The time now in a place: a `<time>` in the given IANA `timeZone` and locale ("14:05"), labelled with the place, with the offset from
the reader's own time ("+1 h"). It updates on the minute (or each second with `seconds`), aligned to the clock, and is not a live
region: screen readers read it when they reach it.
[options]: { timeZone?: string, label?: string, locale?: string, seconds?: boolean, hour12?: boolean, showOffset?: boolean, className?: string }
```

Import: `import { Clock } from "@vemox/vanilla-ui/clock"` (or from `"@vemox/vanilla-ui"`).

### SearchHighlight

```js
function SearchHighlight(options)
```

```text
Text with the words of a search marked: every word of `query` is found (ignoring case and accents, so "cafe" marks "Café") and
wrapped in `<mark>`, the rest stays plain text. Never parses HTML: the text is split, not injected. `getMatches()` says how many were
marked, for a "3 matches" line.
options: { text: string, query?: string, caseSensitive?: boolean, minLength?: number, as?: "span"|"p"|"div", className?: string }
```

Import: `import { SearchHighlight } from "@vemox/vanilla-ui/search-highlight"` (or from `"@vemox/vanilla-ui"`).

### Beacon

```js
function Beacon(options)
```

```text
A small dot that draws the eye to something new or waiting ("New", "3 unread"): it carries words for screen readers (`label`), pulses
gently, and stands still under reduced motion. Not interactive by itself; put it next to or inside the thing it marks.
options: { label: string, tone?: "accent"|"success"|"warning"|"danger", pulse?: boolean, className?: string }
```

Import: `import { Beacon } from "@vemox/vanilla-ui/beacon"` (or from `"@vemox/vanilla-ui"`).

### ConsentBanner

```js
function ConsentBanner(options)
```

```text
Asks for consent to optional cookies or tracking, with real choices: "Accept all", "Reject all" (equally prominent) and "Choose",
which shows a switch per category (required ones are on and locked). The choice is stored with the date (`storageKey`) and the
banner stays away until `open()` (for a "Cookie settings" link). `onSave(consent)` receives `{ [id]: boolean }`. A named region,
never a blocking dialog.
@param {{ categories: { id: string, label: string, description?: string, required?: boolean }[], message?: any, policyHref?: string, storageKey?: string,
  onSave?: (consent: Record<string, boolean>) => void, className?: string }} options
```

Import: `import { ConsentBanner } from "@vemox/vanilla-ui/consent-banner"` (or from `"@vemox/vanilla-ui"`).

### ChangelogList

```js
function ChangelogList(options)
```

```text
Release notes: one section per version (a heading with the version and its date), each change labelled with its kind (Added, Fixed…).
Filter buttons above show only one kind across all versions (aria-pressed); a polite status says how many changes are shown.
options: { entries: { version: string, date?: string, items: { type: string, text: string }[] }[], label?: string, headingLevel?: number, locale?: string, className?: string }
```

Import: `import { ChangelogList } from "@vemox/vanilla-ui/changelog-list"` (or from `"@vemox/vanilla-ui"`).

### VersionBadge

```js
function VersionBadge(options)
```

```text
The version you run ("v4.2.0"), compared with the newest one when `latest` is given: "Latest" when current, "Update available: 4.3.0"
(warning tone, linking to `href`, e.g. the release notes) when behind, "Pre-release" for versions with a suffix.
options: { version: string, latest?: string, href?: string, className?: string }
```

Import: `import { VersionBadge } from "@vemox/vanilla-ui/version-badge"` (or from `"@vemox/vanilla-ui"`).

### AssigneePicker

```js
function AssigneePicker(options)
```

```text
Assign people to a task: a button showing the assignees ("Ben Okafor +1", all names in its tooltip) opens a searchable list.
Typing filters by name; Up and Down move (aria-activedescendant), Enter toggles, Escape closes and returns focus. "Assign to me"
comes first when `me` is given. With `multiple: false`, choosing replaces and closes.
@param {{ people: { id: string, name: string, src?: string }[], value?: string[], me?: string, multiple?: boolean, label?: string, onChange?: (ids: string[]) => void,
  className?: string }} options
```

Import: `import { AssigneePicker } from "@vemox/vanilla-ui/assignee-picker"` (or from `"@vemox/vanilla-ui"`).

### Poll

```js
function Poll(options)
```

```text
A question with choices: people pick (one, or several with `multiple`) and press Vote; `onVote(ids)` may return a promise. Afterwards
(or once `closed`) the results show instead: each choice with its share as a meter read in words ("Tabs: 62%, 31 votes") and the
person's own choice marked "Your vote".
@param {{ question: string, options: { id: string, label: string, votes?: number }[], multiple?: boolean, closed?: boolean, voted?: string[], onVote?: (ids: string[]) => any,
  className?: string }} options
```

Import: `import { Poll } from "@vemox/vanilla-ui/poll"` (or from `"@vemox/vanilla-ui"`).

### Likert

```js
function Likert(options)
```

```text
Agreement scales for a survey: each statement is a radio group (one Tab stop, arrows choose) over the same scale, from "Strongly
disagree" to "Strongly agree" by default. On wide screens the scale labels form the column heads; on narrow ones each option shows its
label. The value is `{ [statementId]: index }` (1-based); `required` statements are checked by validate().
@param {{ statements: { id: string, text: string }[], scale?: string[], value?: Record<string, number>, required?: boolean, label?: string,
  onChange?: (value: Record<string, number>) => void, className?: string }} options
```

Import: `import { Likert } from "@vemox/vanilla-ui/likert"` (or from `"@vemox/vanilla-ui"`).

### RankingList

```js
function RankingList(options)
```

```text
Put choices in order of preference: each item shows its rank, Move up / Move down buttons, and a rank select to jump straight to a
position; Alt + Up / Down moves the focused item. Every move is announced ("Design: rank 2 of 5") and focus stays on the moved item.
The value is the ids in rank order.
options: { items: { id: string, label: string }[], label?: string, onChange?: (ids: string[]) => void, className?: string }
```

Import: `import { RankingList } from "@vemox/vanilla-ui/ranking-list"` (or from `"@vemox/vanilla-ui"`).

### LegalLinks

```js
function LegalLinks(options)
```

```text
The legal line at the bottom of a site: "© 2026 Acme GmbH" (the year is the current one unless `year` says otherwise, "2019–2026"
with `since`) and the links (Imprint, Privacy, Terms) as a small named navigation; `onCookieSettings` adds a "Cookie settings" button
that reopens your consent choices.
options: { owner: string, links?: { label: string, href: string }[], year?: number, since?: number, label?: string, onCookieSettings?: () => void, className?: string }
```

Import: `import { LegalLinks } from "@vemox/vanilla-ui/legal-links"` (or from `"@vemox/vanilla-ui"`).

### ShortcutHint

```js
function ShortcutHint(options)
```

```text
Teaches a keyboard shortcut once: a quiet "Press / to search" next to the control. Each time the shortcut is really used the count
goes up; after `uses` times the hint retires for good (remembered with `storageKey`), because people have learnt it. `onTrigger` runs
the action when the keys are pressed (ignored while typing in a field).
options: { keys: string, action: string, onTrigger?: (event: KeyboardEvent) => void, uses?: number, storageKey?: string, target?: HTMLElement|Document, className?: string }
```

Import: `import { ShortcutHint } from "@vemox/vanilla-ui/shortcut-hint"` (or from `"@vemox/vanilla-ui"`).

### EmptySearch

```js
function EmptySearch(options)
```

```text
What to show when a search finds nothing: "No results for “xyzzy”", what to try, and the ways out: "Clear search", "Clear filters"
(when filters are on), and suggested searches as buttons ("Did you mean: invoice"). Announced politely when it appears.
@param {{ query: string, suggestions?: string[], filtersActive?: boolean, tips?: string[], onClear?: () => void, onClearFilters?: () => void,
  onSuggestion?: (query: string) => void, headingLevel?: number, className?: string }} options
```

Import: `import { EmptySearch } from "@vemox/vanilla-ui/empty-search"` (or from `"@vemox/vanilla-ui"`).

## Interactive

### AsyncButton

```js
function AsyncButton({ label, action, loadingLabel = msg("Working…"), successLabel = msg("Done"), errorLabel = msg("Failed"), variant = "primary", size = "md", resetAfter = 1800, onError } = {})
```

```text
Button for a slow action: shows a spinner while the promise runs, then a check or a failure mark. It keeps its width in every state.
options: { label: string, action: (event: Event) => unknown, loadingLabel?: string, successLabel?: string, errorLabel?: string, variant?: string, size?: string, resetAfter?: number, onError?: (error: unknown) => void }
```

Import: `import { AsyncButton } from "@vemox/vanilla-ui/async-button"` (or from `"@vemox/vanilla-ui"`).

### HoldButton

```js
function HoldButton({ label, onConfirm, duration = 1200, variant = "destructive", hint = msg("Press and hold to confirm") } = {})
```

```text
Button that has to be held down, for actions that are hard to undo. Works with a pointer, Space or Enter.
Assistive technology that can only "click" confirms by activating it twice.
options: { label: string, onConfirm: () => void, duration?: number, variant?: string, hint?: string }
```

Import: `import { HoldButton } from "@vemox/vanilla-ui/hold-button"` (or from `"@vemox/vanilla-ui"`).

### FavoriteButton

```js
function FavoriteButton({ label, pressed = false, count, onChange } = {})
```

```text
Toggle for "like" or "favourite": a heart that pops when switched on, with an optional count.
options: { label: string, pressed?: boolean, count?: number, onChange?: (pressed: boolean) => void }
```

Import: `import { FavoriteButton } from "@vemox/vanilla-ui/favorite-button"` (or from `"@vemox/vanilla-ui"`).

### SpeedDial

```js
function SpeedDial({ label, actions = [], fixed = true } = {})
```

```text
Floating action button that fans out a few related actions.
@param {{ label: string, actions: {label: string, icon?: Node|string, onSelect?: () => void}[], fixed?: boolean }} options `fixed: false` keeps it in the flow
```

Import: `import { SpeedDial } from "@vemox/vanilla-ui/speed-dial"` (or from `"@vemox/vanilla-ui"`).

### BottomSheet

```js
function BottomSheet(options = {})
```

```text
Panel that slides up from the bottom. Drag the handle down to dismiss it; Escape, the close button and the backdrop work too.
Takes the options of `Drawer`.
[options]: Object
```

Import: `import { BottomSheet } from "@vemox/vanilla-ui/bottom-sheet"` (or from `"@vemox/vanilla-ui"`).

### Dock

```js
function Dock({ label, items = [], current, onSelect } = {})
```

```text
Row of large icon buttons that grow as the pointer passes over them. Arrow keys move between them.
options: { label: string, items: {id: string, label: string, icon: Node|string, onSelect?: () => void}[], current?: string, onSelect?: (id: string) => void }
```

Import: `import { Dock } from "@vemox/vanilla-ui/dock"` (or from `"@vemox/vanilla-ui"`).

### NotificationCenter

```js
function NotificationCenter({ label = msg("Notifications"), items = [], onSelect, onReadAll } = {})
```

```text
Bell button with an unread count that opens a list of notifications.
options: { label?: string, items?: {id: string, title: string, body?: string, time?: string, unread?: boolean}[], onSelect?: (id: string) => void, onReadAll?: () => void }
```

Import: `import { NotificationCenter } from "@vemox/vanilla-ui/notification-center"` (or from `"@vemox/vanilla-ui"`).

### SelectionBar

```js
function SelectionBar({ actions = [], onClear, label = msg("Selection actions"), fixed = true } = {})
```

```text
Floating bar of bulk actions that appears while something is selected.
options: { actions: {label: string, onSelect: () => void, variant?: string}[], onClear?: () => void, label?: string, fixed?: boolean }
```

Import: `import { SelectionBar } from "@vemox/vanilla-ui/selection-bar"` (or from `"@vemox/vanilla-ui"`).

### ChipGroup

```js
function ChipGroup(options = {})
```

```text
Pill-shaped checkboxes (or radios with `multiple: false`) for filters and quick choices. A form field like any other.
options: { label: string, options: {value: string, label: string, disabled?: boolean}[], multiple?: boolean, name?: string, value?: any, defaultValue?: any, required?: boolean, description?: string, onChange?: (value: any, event: Event) => void }
```

Import: `import { ChipGroup } from "@vemox/vanilla-ui/chip-group"` (or from `"@vemox/vanilla-ui"`).

### CompareSlider

```js
function CompareSlider({ label, before, after, value = 50, beforeLabel = msg("Before"), afterLabel = msg("After") } = {})
```

```text
Before-and-after comparison with a draggable divider. The divider is a native range input, so it works with the keyboard.
@param {{ label: string, before: Node, after: Node, value?: number, beforeLabel?: string, afterLabel?: string }} options `value` is the divider position in percent
```

Import: `import { CompareSlider } from "@vemox/vanilla-ui/compare-slider"` (or from `"@vemox/vanilla-ui"`).

### PricingCard

```js
function PricingCard({ name, price, period, description, features = [], action, featured = false, badge, headingLevel = 3 } = {})
```

```text
One plan in a pricing table. `featured` gives it an animated gradient edge.
options: { name: string, price: string, period?: string, description?: string, features?: string[], action?: {label: string, onSelect?: () => void}, featured?: boolean, badge?: string, headingLevel?: number }
```

Import: `import { PricingCard } from "@vemox/vanilla-ui/pricing-card"` (or from `"@vemox/vanilla-ui"`).

## Icons, themes and the enhancement components

### AppIcon

```js
function AppIcon(options)
```

```text
An icon that inherits the text colour and scales with the font size. Returns the `<svg>` itself (no wrapper).
Without a `label` it is decorative and hidden from assistive technology.
@param {{ name: string, size?: "sm"|"md"|"lg"|number|string, label?: string, className?: string, color?: string, rotate?: number,
  strokeWidth?: number, inline?: boolean, spin?: boolean, fallback?: string, onLoad?: () => void, onError?: (error: unknown) => void }} options
@returns {SVGSVGElement & { setName: (name: string) => void, destroy: () => void, readonly destroyed: boolean }}
```

Import: `import { AppIcon } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### clearIconCache

```js
function clearIconCache()
```

```text
Forget fetched icons (and cancel requests that are still running). Registered icons stay.
```

Import: `import { clearIconCache } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### configureIcons

```js
function configureIcons(options = {})
```

```text
Set where remote icons come from and how they are loaded. Settings merge with earlier calls. The same as
`configure({ icons: options })`, with the URLs checked first. `window.fetch_icons_url` is used when no `baseUrl` is configured.
@param {{ baseUrl?: string, overrides?: Record<string, string>, namespaces?: Record<string, string>, aliases?: Record<string, string>,
  fallback?: string, size?: "sm"|"md"|"lg"|number|string, cache?: boolean, fetch?: typeof fetch, fetchOptions?: RequestInit, currentColor?: boolean }} [options]
  `baseUrl` and namespace values are templates containing `{icon_name}`; `cache: false` fetches every time.
```

Import: `import { configureIcons } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### glyph

```js
function glyph(name, className)
```

```text
Compatibility wrapper around {@link AppIcon} for built-in decorative icons.
name: string
[className]: string
@returns {SVGElement}
```

Import: `import { glyph } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### hasIcon

```js
const hasIcon = (name)
```

```text
True when the name is available without the network. @param {string} name
```

Import: `import { hasIcon } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### listIcons

```js
function listIcons()
```

```text
Built-in and registered icons with their category. Remote icons are unknown until requested, so they are not listed.
```

Import: `import { listIcons } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### preloadIcons

```js
async function preloadIcons(names)
```

```text
Fetch icons ahead of time. Resolves when every request has finished; `failed` lists the names that did not load.
names: string[]
```

Import: `import { preloadIcons } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### registerIconAlias

```js
function registerIconAlias(alias, name)
```

```text
Give an icon a second name. @param {string} alias @param {string} name
```

Import: `import { registerIconAlias } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### registerIcons

```js
function registerIcons(icons, { namespace } = {})
```

```text
Add local icons. A value is SVG markup (sanitized), an `<svg>` element, or path data for the 24×24 stroke grid.
icons: Record<string, string | SVGElement>
[options]: { namespace?: string }
```

Import: `import { registerIcons } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### sanitizeSvg

```js
function sanitizeSvg(source, { currentColor = true } = {})
```

```text
@param {string} source SVG markup
@param {{ currentColor?: boolean }} [options] `currentColor` (default true) recolours black paint so the icon follows the text colour
@returns {SVGSVGElement} a detached, safe `<svg>`
```

Import: `import { sanitizeSvg } from "@vemox/vanilla-ui/app-icon"` (or from `"@vemox/vanilla-ui"`).

### ThemeSwitcher

```js
function ThemeSwitcher(options = {})
```

```text
Choose a theme and how the change is animated.
The list comes from the theme registry: themes registered later appear by themselves. With more than `maxButtons`
themes, the registered ones move into a menu grouped by category.
@param {{ label?: string, themes?: string[], transition?: string, duration?: number, easing?: string, direction?: string,
  showTransitions?: boolean, iconOnly?: boolean, maxButtons?: number, storageKey?: string, onChange?: (theme: string) => void,
  onTransitionChange?: (transition: string) => void, className?: string }} [options]
  `themes` limits the list to these names; `storageKey` remembers the chosen animation.
```

Import: `import { ThemeSwitcher } from "@vemox/vanilla-ui/theme-switcher"` (or from `"@vemox/vanilla-ui"`).

### cancelThemeTransition

```js
function cancelThemeTransition()
```

```text
Stop a running theme animation at once; the theme it was animating to stays applied.
```

Import: `import { cancelThemeTransition } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### configureThemeTransitions

```js
function configureThemeTransitions(options = {})
```

```text
Application-wide defaults for theme animations; the same as `configure({ theme: { transition, duration, ... } })`.
@param {{ defaultTransition?: string, duration?: number, easing?: string, reducedMotion?: "fade"|"none",
  direction?: "right"|"left"|"down"|"up"|"diagonal" }} [options]
```

Import: `import { configureThemeTransitions } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### runThemeTransition

```js
function runThemeTransition(update, options = {})
```

```text
Run `update` (which changes how the page looks) behind an animation.
update: () => void
@param {{ transition?: string, duration?: number, easing?: string, direction?: string,
  origin?: Event|Element|{x: number, y: number} }} [options]
@returns {Promise<void>} resolves when the animation has finished or was cancelled
```

Import: `import { runThemeTransition } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

### transitionTheme

```js
function transitionTheme(name, options = {})
```

```text
Change the theme with an animation. Choosing a theme that looks the same as the current one is applied without one.
With `preview: true` the theme is only previewed (see previewTheme); `transitionTheme(null, { preview: true })` animates
back from a preview.
@param {string|null} name "light" | "dark" | "system" | a registered theme; null ends a preview
@param {{ transition?: string, duration?: number, easing?: string, direction?: string, force?: boolean, preview?: boolean,
  origin?: Event|Element|{x: number, y: number} }} [options] `force` animates even without a visible change
```

Import: `import { transitionTheme } from "@vemox/vanilla-ui/theme"` (or from `"@vemox/vanilla-ui"`).

## Terminal, media and developer tools

### Terminal

```js
function Terminal(options = {})
```

```text
@param {{ label?: string, title?: string, prompt?: string, commands?: Record<string, TerminalCommand | ((context: TerminalContext) => any)>,
  welcome?: string, history?: string[], maxLines?: number, theme?: "dark"|"light"|"auto", height?: string,
  resizable?: boolean, header?: boolean, statusBar?: boolean, builtins?: boolean, shortcuts?: { clear?: string, cancel?: string },
  onCommand?: (line: string) => void, onUnknown?: (context: TerminalContext) => any, onClose?: () => void, className?: string }} [options]
```

Import: `import { Terminal } from "@vemox/vanilla-ui/terminal"` (or from `"@vemox/vanilla-ui"`).

### createAnsiReader

```js
function createAnsiReader()
```

```text
A stateful reader for text with ANSI "select graphic rendition" codes. Colours and weight are kept; every other
escape sequence and control character is removed, so output can never move a cursor or carry markup.
```

Import: `import { createAnsiReader } from "@vemox/vanilla-ui/terminal"` (or from `"@vemox/vanilla-ui"`).

### parseCommandLine

```js
function parseCommandLine(line)
```

```text
line: string
@returns {{ name: string, args: string[], flags: Record<string, string|boolean> }}
  `--key=value` and `--switch` and `-abc` go to `flags`; everything after `--` is an argument.
```

Import: `import { parseCommandLine } from "@vemox/vanilla-ui/terminal"` (or from `"@vemox/vanilla-ui"`).

### AudioPlayer

```js
function AudioPlayer(options)
```

```text
@param {{ label: string, tracks?: AudioTrack[], src?: string, sources?: {src:string,type?:string}[], title?: string, artist?: string,
  album?: string, artwork?: string, peaks?: number[], chapters?: {time:number,label:string}[], layout?: "expanded"|"compact",
  playlist?: boolean, repeat?: "off"|"all"|"one", shuffle?: boolean, volume?: number, muted?: boolean, playbackRate?: number,
  rates?: number[], keyboard?: boolean, editing?: boolean, edit?: object, exportAdapter?: (job: {edit:any,source:any,signal:AbortSignal}) => Promise<any>,
  onExportData?: (json: string) => void, onPlay?: () => void, onPause?: () => void, onEnded?: () => void,
  onTimeUpdate?: (seconds: number) => void, onTrackChange?: (track: AudioTrack, index: number) => void,
  onEditChange?: (state: any, action: string) => void, onVolumeChange?: (volume: number, muted: boolean) => void,
  onRateChange?: (rate: number) => void, className?: string }} options
```

Import: `import { AudioPlayer } from "@vemox/vanilla-ui/audio-player"` (or from `"@vemox/vanilla-ui"`).

### VideoPlayer

```js
function VideoPlayer(options)
```

```text
@param {{ label: string, title?: string, src?: string, sources?: {src:string,type?:string}[],
  qualities?: {label:string,src:string,type?:string}[], poster?: string,
  tracks?: {src:string,srclang?:string,label?:string,kind?:string,default?:boolean}[], chapters?: {time:number,label:string}[],
  thumbnail?: (seconds: number) => string|null, aspectRatio?: string, loop?: boolean, volume?: number, muted?: boolean,
  playbackRate?: number, rates?: number[], keyboard?: boolean, autoHide?: boolean, idleDelay?: number,
  controls?: { volume?: boolean, rate?: boolean, captions?: boolean, chapters?: boolean, quality?: boolean, pip?: boolean, fullscreen?: boolean },
  editing?: boolean, edit?: object, exportAdapter?: (job: {edit:any,source:any,signal:AbortSignal}) => Promise<any>,
  subtitleAdapter?: { load: () => any, save: (cues: any[]) => any }, onCapture?: (frame: Blob, seconds: number) => void,
  onExportData?: (json: string) => void, onPlay?: () => void, onPause?: () => void, onEnded?: () => void,
  onTimeUpdate?: (seconds: number) => void, onEditChange?: (state: any, action: string) => void,
  onVolumeChange?: (volume: number, muted: boolean) => void, onRateChange?: (rate: number) => void,
  onQualityChange?: (quality: any) => void, className?: string }} options
```

Import: `import { VideoPlayer } from "@vemox/vanilla-ui/video-player"` (or from `"@vemox/vanilla-ui"`).

### MediaTimeline

```js
function MediaTimeline(options)
```

```text
@param {{ label: string, duration?: number, tracks?: TimelineTrack[], playhead?: number, selection?: {start:number,end:number}|null,
  zoom?: number, maxZoom?: number, editable?: boolean, onSeek?: (seconds: number) => void,
  onSelect?: (selection: {start:number,end:number}|null) => void, onItemSelect?: (trackId: string, item: TimelineItem) => void,
  onItemChange?: (trackId: string, item: TimelineItem) => void, className?: string }} options
```

Import: `import { MediaTimeline } from "@vemox/vanilla-ui/media-timeline"` (or from `"@vemox/vanilla-ui"`).

### MediaQueue

```js
function MediaQueue(options)
```

```text
@param {{ label: string, items?: { id: string, title: string, artist?: string, duration?: number, artwork?: string }[], current?: string,
  repeat?: "off"|"all"|"one", shuffle?: boolean, reorderable?: boolean, removable?: boolean, random?: () => number,
  onSelect?: (item: any, index: number) => void, onReorder?: (items: any[]) => void, onRemove?: (item: any) => void, className?: string }} options
```

Import: `import { MediaQueue } from "@vemox/vanilla-ui/media-queue"` (or from `"@vemox/vanilla-ui"`).

### createEditModel

```js
function createEditModel(initial, onChange)
```

```text
@param {any} [initial] @param {(state: EditState, action: string) => void} [onChange]
```

Import: `import { createEditModel } from "@vemox/vanilla-ui/media-edit"` (or from `"@vemox/vanilla-ui"`).

### normalizeEdit

```js
function normalizeEdit(input = {})
```

```text
A clean copy of possibly incomplete or hand-written data. @param {any} [input] @returns {EditState}
```

Import: `import { normalizeEdit } from "@vemox/vanilla-ui/media-edit"` (or from `"@vemox/vanilla-ui"`).

### resamplePeaks

```js
function resamplePeaks(peaks, count = 160)
```

```text
Reduce peaks to at most `count` bars, keeping the loudest value of each bucket, scaled to 0..1.
```

Import: `import { resamplePeaks } from "@vemox/vanilla-ui/media-edit"` (or from `"@vemox/vanilla-ui"`).

### LogViewer

```js
function LogViewer(options)
```

```text
@param {{ label: string, entries?: (LogEntry|string)[], stream?: AsyncIterable<LogEntry|string>, height?: number, rowHeight?: number,
  maxEntries?: number, follow?: boolean, formatTime?: (ms: number) => string, onExport?: (text: string, format: "json"|"text") => void,
  onSelect?: (entry: LogEntry) => void, className?: string }} options
```

Import: `import { LogViewer } from "@vemox/vanilla-ui/log-viewer"` (or from `"@vemox/vanilla-ui"`).

### EnvironmentVariableEditor

```js
function EnvironmentVariableEditor(options)
```

```text
A `value` of `null` on a secret means "stored on the server and not sent to the browser": it stays `null` until the
reader types a replacement.
@param {{ label: string, variables?: {key:string,value:string|null,secret?:boolean}[], readOnly?: boolean,
  isSecret?: (key: string) => boolean, onChange?: (variables: {key:string,value:string|null,secret:boolean}[], valid: boolean) => void,
  onExport?: (text: string) => void, className?: string }} options
```

Import: `import { EnvironmentVariableEditor } from "@vemox/vanilla-ui/environment-variable-editor"` (or from `"@vemox/vanilla-ui"`).

### parseEnv

```js
function parseEnv(text)
```

```text
Read `.env` text: comments, `export`, single quotes (literal) and double quotes (with \n, \" and \\).
```

Import: `import { parseEnv } from "@vemox/vanilla-ui/environment-variable-editor"` (or from `"@vemox/vanilla-ui"`).

### serializeEnv

```js
function serializeEnv(variables)
```

```text
@param {{key:string,value:string|null}[]} variables
```

Import: `import { serializeEnv } from "@vemox/vanilla-ui/environment-variable-editor"` (or from `"@vemox/vanilla-ui"`).

### DataInspector

```js
function DataInspector(options)
```

```text
@param {{ label: string, data: any, editable?: boolean, expandDepth?: number, search?: boolean,
  onChange?: (data: any, change: { path: string[], type: "set"|"remove"|"add", value?: any, previous?: any }) => void,
  className?: string }} options
```

Import: `import { DataInspector } from "@vemox/vanilla-ui/data-inspector"` (or from `"@vemox/vanilla-ui"`).

### formatPath

```js
const formatPath = (path)
```

```text
`["a", 0, "b c"]` → `a[0]["b c"]`
```

Import: `import { formatPath } from "@vemox/vanilla-ui/data-inspector"` (or from `"@vemox/vanilla-ui"`).

### fitRect

```js
function fitRect(width, height, aspect)
```

```text
The largest centred rectangle of the given aspect (width / height); the whole picture without one.
```

Import: `import { fitRect } from "@vemox/vanilla-ui/image-cropper"` (or from `"@vemox/vanilla-ui"`).

### ImageCropper

```js
function ImageCropper(options)
```

```text
@param {{ label: string, src: string|Blob, aspect?: number|null, presets?: { label: string, value: number|null }[],
  output?: { type?: string, quality?: number, maxSize?: number }, crossOrigin?: "anonymous"|"use-credentials",
  onChange?: (state: { rect: any, rotate: number, flipX: boolean, flipY: boolean }) => void,
  onError?: (message: string) => void, className?: string }} options
```

Import: `import { ImageCropper } from "@vemox/vanilla-ui/image-cropper"` (or from `"@vemox/vanilla-ui"`).

### moveRect

```js
function moveRect(rect, dx, dy, width, height)
```

Import: `import { moveRect } from "@vemox/vanilla-ui/image-cropper"` (or from `"@vemox/vanilla-ui"`).

### resizeRect

```js
function resizeRect(rect, handle, dx, dy, width, height, aspect, min = 16)
```

```text
Drag a side or corner ("n", "se", …) by (dx, dy), keeping inside the picture and, if given, the aspect.
```

Import: `import { resizeRect } from "@vemox/vanilla-ui/image-cropper"` (or from `"@vemox/vanilla-ui"`).
