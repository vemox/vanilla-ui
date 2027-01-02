/* What an option does, for options whose JSDoc says nothing. "Component.name" wins over "name". */
const table = (text) => Object.fromEntries(text.trim().split("\n").map((line) => { const at = line.indexOf(" "); return [line.slice(0, at), line.slice(at + 1)]; }));
export const OPTIONS = table(`
DataTable.mode "client" filters, sorts and pages the rows here; "server" shows the rows you pass and reports the requested state.
TreeTable.mode "client" filters, sorts and pages the rows here; "server" shows the rows you pass and reports the requested state.
Figure.loading Native image loading: "lazy" or "eager".
Figure.width Width attribute of the image.
ViewSwitcher.controls Id of the element that the views change (aria-controls).
Bleed.inline How far the content reaches past each side.
SkeletonTable.header Draw a header row.
SkeletonTable.columns Number of placeholder columns.
SkeletonTable.rows Number of placeholder rows.
Terminal.header Show the title bar.
EmojiPicker.columns Emojis per row.
ActivityItem.target What the action was done to; a link when href is given.
ActivityItem.action What the person did, as a short phrase.
Announcement.badge Short label above the title.
PlanPicker.period Billing period selected at the start.
Form.actions Show the submit button.
UsernameInput.delay Milliseconds before the availability check runs.
ShortcutHint.action What the shortcut does.
AsyncButton.action The work to run; the button waits for it.
FilePreview.type MIME type; taken from the file when left out.
InputGroup.type Native input type.
Accordion.type "single" keeps one section open; "multiple" allows any number.
ToggleGroup.type "single" presses one button at a time; "multiple" allows any number.
PointerHighlight.threshold How much of the element must be visible before the highlight runs, 0 to 1.
PointerHighlight.text The words to highlight.
Marker.text The label of the marker.
Truncate.text The text to shorten.
Comment.text The comment itself.
SearchHighlight.text The text to search in.
ThemeSwitcher.direction Direction of the theme transition.
FooterBar.start Content on the left side.
FooterBar.end Content on the right side.
ColorInput.presets Colour swatches offered below the field.
SortMenu.fields Fields to sort by: { value, label }.
FormDialog.fields Function that returns the fields of the form.
Clock.seconds Show the seconds.
UsageBar.format Turns a number into the shown text.
InboxRow.from Sender.
InboxRow.selected Start with the row selected.
Link.current Mark the link as the current page.
CookieNotice.position "bottom" floats over the page; "inline" sits in the flow.
AudioPlayer.layout Full or compact player.
MediaTimeline.duration Length of the media in seconds.
ReactionBar.onToggle Called when a reaction is added or taken back.
Feed.endLabel Text shown when there is nothing more to load.
InfiniteScroll.endLabel Text shown when there is nothing more to load.
Heading.align Text alignment.
Text.align Text alignment.
action Action button.
actions Controls shown with the component.
activation "automatic" selects a tab as soon as it is focused; "manual" waits for Enter.
active Show the overlay from the start.
after Content shown as the newer side.
afterLabel Name of the newer side.
align Cross-axis alignment (CSS align-items).
allowClear Choosing the current value again clears it.
alt Text alternative for the image.
ariaLabel Accessible name when there is no visible label.
attached Join the buttons with shared borders.
autoClose Insert the closing bracket or quote while typing.
autocomplete Value of the native autocomplete attribute.
autosaveDelay Quiet time in milliseconds before autosaving.
availableLabel Heading of the list of options not yet chosen.
back Content of the back side.
backLabel Button text that turns back to the front.
badge Text of the badge on a featured plan.
before Content shown as the older side.
beforeLabel Name of the older side.
bordered Draw a border.
bubbleMenu Show the small format menu on a selection.
calendarLabel Accessible name of the popup calendar.
cancelLabel Text of the cancel button.
caption Visible caption.
captionLayout Month heading as text or as month and year selects.
checked Controlled state; change it with setValue.
children Content: a node, a string or an array of them.
chosenLabel Heading of the chosen list.
className Extra class names for the root element.
closeDelay Milliseconds before closing after the pointer leaves.
closeOnOutsidePress Close when the user presses outside.
code Source text to show.
collapsed Start collapsed.
collapsible Allow the user to collapse it.
columnWidth Minimum width of a column.
columns Column definitions.
PerspectiveGrid.density Rails across the visible width, 4 to 64 (default 18).
PerspectiveGrid.horizon Height of the horizon as a fraction of the box, 0.05 to 0.95 (default 0.42). Put it where the eye should rest.
PerspectiveGrid.fade How much the lines fade toward the horizon, 0 to 1 (default 0.85).
PerspectiveGrid.vanishX Where the rails meet across the box, 0 to 1 (default 0.5).
PerspectiveGrid.strength Line opacity, 0 to 1 (default 0.1). The colour is the element's CSS color.
PerspectiveGrid.animate false draws the final frame at once (reduced motion always does).
InputGroup.icon AppIcon name shown at the start of the input (decorative).
InputGroup.action A button you pass (Button, IconButton, CopyButton), attached to the end of the frame. Disabled with the group.
InputGroup.leading Addon before the input: text, or an element you pass (a Select, a small label). Clicking it focuses the input.
InputGroup.trailing Addon after the input: text or an element.
PhoneInput.defaultCountry ISO code of the country shown first (default "US").
PhoneInput.countries Your own list of { code, name, dial, keepZero? } instead of the built-in table (PHONE_COUNTRIES).
PhoneInput.onCountryChange Called with the ISO code when the user picks a country or pastes a number from another one.
CreditCardInput.now Clock used to decide whether the card has expired (default: now).
GradientPicker.angle Angle of the gradient in the CSS string, in degrees (default 90). The strip always runs left to right.
GradientPicker.maxStops Most stops allowed (default 8); Add stop is disabled at the limit.
ImagePicker.items The tiles: { src, label, value, disabled? }. Sources that fail the media URL check show their label only.
ImagePicker.multiple Choose several; the value becomes an array of values.
ImagePicker.size Smallest tile width, a CSS length (default "7rem"); the grid fits as many columns as it can.
ImagePicker.ratio Image aspect ratio, CSS syntax (default "1 / 1").
Item.overline Small uppercase line above the title (a status, a category).
Item.media A node before the text: Avatar, FeaturedIcon, an image.
Item.trailing A node or text at the end: a Badge, a size, a time, a button (plain rows only).
Item.target Link target; "_blank" adds rel="noopener noreferrer".
Item.selected Marks the row current (link: aria-current="page", button: aria-pressed).
Item.tabIndex Set by a list that moves focus between rows itself.
FeaturedIcon.name AppIcon name.
FeaturedIcon.tone Semantic colour: neutral, primary, success, warning, danger or info.
FeaturedIcon.variant "soft" (tinted fill, default) or "outline" (border only).
FeaturedIcon.label Makes the icon meaningful: role="img" with this name. Without it the icon is hidden from assistive tech.
PageHeader.breadcrumbs Node above the title, usually Breadcrumbs.
PageHeader.actions Node or nodes at the end of the title row.
PageHeader.tabs Node under the header, usually Tabs.
PageHeader.meta Small nodes beside the title: a Badge, a date.
PageHeader.level Heading level, when the default (1 for page, 2 for section) does not fit the outline.
FilterBar.filters The filters: { id, label, type: "select" | "multiselect" | "text", options?, placeholder? }.
FilterBar.label Accessible name of the group (default "Filters").
Prose.size Type scale: "sm", "md" (default) or "lg".
Prose.measure Cap lines at about 68 characters (default true).
Prose.as Element to render, e.g. "article" or "section" (default "div").
Direction.dir "ltr" or "rtl".
Direction.lang Language of the subtree, e.g. "ar" or "he".
ResizablePanels.panels The panes: { content, label?, min?, max? }; min/max are percents (default 10 / 90).
ResizablePanels.sizes Controlled sizes in percent (normalised to sum 100).
ResizablePanels.defaultSizes Starting sizes in percent; default: equal.
ResizablePanels.step Percent per arrow key (default 2).
ResizablePanels.height Height of the frame, a CSS length (default "18rem").
pinnedRows Row ids kept above ({ top }) or below ({ bottom }) the other rows on every page: not sorted, filtered, paged, selected or summed.
Message.author Who wrote it (also the start of the accessible name).
Message.authorId Groups messages by id when two authors share a name.
Message.avatar A node for the avatar column, usually Avatar.
Message.time A string, or a Date (shown as hours and minutes, with datetime set).
Message.continued Hides the avatar and author line; groupMessages() sets it for consecutive messages from the same author.
Message.status Small text under the message ("Sent", "Edited").
Bubble.reactions Buttons you build, shown under the text.
Bubble.lines Lines shown before Show more (default 8).
Attachment.size Size in bytes.
Attachment.type Media type, e.g. "image/png"; picks the icon and allows a preview for images.
Attachment.url http(s) or blob: URL of an image to preview; other URLs are never loaded.
Attachment.progress 0-100, or "indeterminate"; null when the upload is done.
Marker.kind "divider" (separator) or "status" (announced).
Marker.icon AppIcon name before the text.
MessageScroller.threshold Pixels from the bottom that still count as at the latest entry (default 32).
MessageScroller.onReachStart Runs when the reader reaches the top: load older entries, then prepend() them.
Trace.steps The steps: { id?, title, status: "pending" | "running" | "done" | "error", duration?, body?, steps? }.
Trace.expanded Ids of the steps that start open (default: running and failed ones).
Trace.onToggle Called with (id, open) when a step opens or closes.
Questionnaire.questions The questions: { name, label, type: "single" | "multiple" | "text", options?, required?, description?, placeholder?, multiline? }.
Questionnaire.finishLabel Text of the last Next button (default "Finish").
Questionnaire.doneText Heading shown over the answers at the end.
Questionnaire.onComplete Called with the answers when Finish is pressed.
QRCode.value The text or link to encode (UTF-8, at most 106 bytes).
BorderTrace.duration Milliseconds per lap (default 4000).
BorderTrace.length Share of the border the moving segment covers, 0-1 (default 0.22).
BorderTrace.glow Adds a wider, faint second stroke under the segment.
BorderTrace.width Stroke width in px (default 1).
TextSwap.words The words to cycle through; the first one shows first.
TextSwap.interval Milliseconds per word (default 2600).
Lens.zoom Magnification (default 2.5).
Lens.size Diameter of the lens in px (default 160).
CardStack.cards The cards: nodes or text.
CardStack.loop Wrap from the last card to the first.
ScrollRail.target The element that scrolls.
CardStack.index The card on top at the start (default 0).
commands Commands to search: { label, group?, keywords?, onSelect? }.
CommandPalette.filter Custom matching: (query, commands) => the commands to show, in order. Replaces the built-in word match; use it for ranking, recent picks or a list for the empty query.
completions Returns extra suggestions for the word at the caret.
confirmLabel Text of the confirm button.
content What the floating panel shows.
contextMenu Right-click menus for headers and rows.
control The form control to wrap.
copiedLabel Text shown after copying.
count Number shown next to the label.
currency ISO 4217 currency code.
current The active item or step.
data The data to show.
date The date to show ("YYYY-MM-DD"); for RelativeTime, the moment described.
debounce Milliseconds to wait after typing before loading.
decorative Hide from assistive technology when text nearby already says it.
defaultChecked Initial state when uncontrolled.
defaultMonth Month shown first ("YYYY-MM").
defaultPressed Initial state when uncontrolled.
defaultRowOrder Initial row order (ids) when uncontrolled.
defaultValue Initial value when uncontrolled.
delay Milliseconds before it starts.
delta Change since the previous value.
deltaText The change in words.
description Supporting text shown with the title or label.
destructive Style the confirm action as dangerous.
direction Lay children out in a row or a column.
disabled Turn the control off.
disabledDates Dates that cannot be chosen.
dismissible Show a close button.
dot Show a coloured dot before the label.
duration Length in milliseconds.
editable Allow events to be dragged, resized and moved by keyboard.
effect How content enters.
emptyContent Custom node shown when there are no rows.
emptyMessage Text shown when there is nothing to list.
emptyText Text shown when nothing matches.
end Content of the second pane.
endLabel Label of the end date.
error Error message; also marks the field invalid.
errorLabel Text shown when the action fails.
errorText Text shown when loading options fails.
events Events: { id, title, start, end?, allDay?, resourceId?, color? }.
exitLabel Button text while fullscreen.
expandDepth Levels opened at the start.
expanded Ids of the nodes that start open.
failedLabel Text shown when copying fails.
featured Highlight this plan.
features List of included features.
fieldLabels Readable names for data keys.
fields Fields that can be filtered: { key, label, type?, options? }.
file The File or Blob to preview.
filename Name used when downloading the code.
finishLabel Text of the last step's button.
firstDay First day of the week (0 is Sunday); taken from the locale by default.
fixed Stick to the viewport instead of flowing with the page.
fixedWeeks Always show six weeks.
flipLabel Button text that turns to the back.
folding Allow blocks to be folded.
fontSize Font size in pixels.
footer Content at the bottom.
format Options passed to Intl.NumberFormat.
formatRange Turns both values into the shown text.
formatValue Turns the number into the shown text.
from Value the first animation starts at.
fromYear First year offered.
front Content of the front side.
fullSrc Larger image shown in the dialog.
fullWidth Fill the available width.
gap Space between items (spacing steps, or a CSS length).
getSubRows Returns the child rows of a row.
getText Returns the text at the moment of copying.
goodWhen Which direction counts as an improvement.
handleFiles Replaces the built-in validation and reports what was accepted.
header Content of the top bar.
headingLevel Level of the heading element (1 to 6).
height Height of the component.
hideCaption Keep the caption for screen readers only.
hideLabel Hide the label visually, keeping it for screen readers.
high Values above this are high.
highlightLines Line numbers or ranges such as "3-5" to mark.
hint Secondary text below the main one.
hour12 Use a 12-hour clock.
hours First and last hour shown.
href Render a link with this address instead of a button.
icon Icon as a text glyph or a node.
iconEnd Icon after the text.
iconOnly Square button without visible text; give it an ariaLabel.
iconStart Icon before the text.
id Id of the element; generated when left out.
incompleteMessage Error shown when the input is only partly filled.
indeterminate Show a mixed or unknown state.
insertSpaces Indent with spaces instead of tabs.
interactive Add hover elevation.
interval Milliseconds between refreshes.
isDateDisabled Decides per date whether it can be chosen.
items The entries to show.
justify Main-axis distribution (CSS justify-content).
keys Key names, shown in order.
kind "video" or "audio"; guessed from the address by default.
label Visible text and accessible name.
labelledby Id of an element that names the progress bar.
labels Button text for each theme.
language Highlighting language id.
languageSelector Show the language menu.
languages Languages offered in the menu.
layout Label beside or above the value.
length Number of digits.
levels CSS selector of the headings to list.
lineNumbers Show line numbers.
lines Number of placeholder lines.
loadOptions Loads options for a query; the signal aborts outdated requests.
loading Show a spinner and ignore clicks.
loadingLabel Text while the action runs.
loadingText Text while options load.
locale BCP 47 locale for names and formats.
loop Start again at the end.
low Values below this are low.
main Content of the main area.
mask Pattern: 9 is a digit, a a letter, * either; other characters are fixed.
max Largest allowed value.
maxDepth How deeply groups can be nested.
maxHeight Height after which the content scrolls.
maxHours Largest number of hours.
maxItems Collapse the middle of longer trails.
maxLength Longest allowed input or range.
maxTags Largest number of tags.
maxTextBytes How much of a text file is shown.
menuLabel Accessible name of the menu button.
menus Menus: { label, items }.
message The message text.
messages Replacements for the built-in messages.
min Smallest allowed value.
minColumnWidth Columns never get narrower than this.
minGap Smallest distance between the two values.
minLength Shortest allowed input or range.
minSize Smallest accepted file size in bytes.
minimap Show an overview of the whole file.
mode "single" date or a "range".
multiple Allow more than one.
name Name used when the form is submitted.
names Accessible names of the two handles.
onAutosave Saves the content; may return a promise.
onBlur Called when focus leaves.
onCancel Called when the user cancels.
onChange Called after the user changes the value.
onClear Called when the selection is cleared.
onClick Called on activation.
onCollapse Called when it is collapsed or expanded.
onComplete Called when every digit is filled.
onConfirm Called when the user confirms.
onCopy Called with whether copying worked.
onDateChange Called when the shown date changes.
onDismiss Called when it is closed by the user.
onDone Called when the time is up.
onEnd Called when the tour ends; true if it was finished.
onEnded Called when playback reaches the end.
onError Called when it fails.
onEventChange Called after a move or resize; return false to refuse it.
onEventClick Called when an event is activated.
onExpandedChange Called with the ids of the open rows.
onFinish Called when the last step is completed.
onFlip Called with whether the back is showing.
onFocus Called when it receives focus.
onInput Called while the value is being changed.
onLanguageChange Called when the language changes.
onMention Called when a person is inserted.
onMove Called after a card is moved.
onNavigate Called when an item is chosen.
onOpen Called when it opens.
onOpenChange Called when it opens or closes.
onPause Called when playback pauses.
onPlay Called when playback starts.
onRead Called when it is marked as read.
onReadAll Called when all are marked as read.
onRemove Called when the remove button is used.
onReorder Called with the new order.
onRetry Called when the user asks to try again.
onRowRender Called for each row element that is created.
onSave Saves the new value; may return a promise.
onSelect Called with the chosen item.
onSelectionChange Called with the selected ids.
onSend Called with the text of a new message.
onSlotSelect Called when an empty slot is chosen.
onStepChange Called with the new step index.
onTimeUpdate Called with the playback position in seconds.
onToggle Called when it opens or closes.
onViewChange Called when the view changes.
once Animate only the first time.
open Open from the start.
openDelay Milliseconds before opening on hover.
optimum Whether low or high values are the good ones.
options The choices: { value, label } and optionally disabled or description.
orientation Horizontal or vertical layout.
overscan Extra rows rendered above and below the visible ones.
padded Add inner spacing.
people People shown or suggested.
period Billing period shown after the price.
placeholder Hint shown while empty.
placement Preferred side of the trigger; flips when there is no room.
position Corner of the screen.
poster Image shown before a video plays.
pressed Controlled pressed state (aria-pressed).
pressedVariant Look while pressed.
previews Show image thumbnails.
price Price as formatted text.
ratio Width to height, such as "16/9".
readOnly Show the value without allowing changes.
render Builds the content of one row.
required Mark as required and validate it.
resetAfter Milliseconds before the button returns to normal.
resources Columns of the day view: { id, title }.
reverse Scroll the other way.
rowHeader Key of the column whose cells are row headers.
rowHeight Height of one row in pixels.
rows The rows of data.
searchDebounce Milliseconds to wait after typing before searching.
seconds Length of the countdown.
selected Id of the selected node.
shape Kind of placeholder.
shortcut Open with Ctrl or Cmd + K.
showClose Show the close button.
showCount Show the character count.
showOutsideDays Show days of the neighbouring months.
showToday Show a button that jumps to today.
showValue Show the current value as text.
sidebar Content of the sidebar.
sidebarLabel Accessible name of the sidebar.
size Size of the control.
slashMenu Offer block types when "/" is typed.
slides Slide contents.
slotMinutes Length of one selectable time slot.
sources Alternative media files: { src, type }.
speed Scroll speed in pixels per second.
src Address of the image or media.
stagger Animate the children one after another.
start Content of the first pane.
status Which state the dot shows.
statusBar Show line, column and language below the editor.
step Amount of one increment.
steps The steps in order.
striped Shade every other row.
successLabel Text shown when the action succeeds.
suffix Content after the input.
suggestOnType Open suggestions while typing.
tabSize Columns per indent.
target Element the component acts on.
text Text to copy.
theme Colour theme of the editor.
threshold Scrolled pixels after which it appears.
time When it happened.
title Heading text.
toYear Last year offered.
today Overrides today's date ("YYYY-MM-DD").
toolbar Show the toolbar.
totals Show total rows and columns.
tracks Caption and subtitle tracks: { src, srclang, label }.
trigger Element that opens it, or the character that starts a mention.
type Native input or button type.
unread Mark as not yet read.
until Moment the countdown ends.
upload Upload adapter and limits for attachments and images.
validateOn When validation runs.
validateTag Returns an error text for a tag, or null.
value Controlled value; change it with setValue.
values Measures to aggregate: { key, label, aggregate, format }.
variant Visual style.
view The view shown first.
views Views offered in the switcher.
width Width of the placeholder.
wrap Wrap long lines or items.
Stat.value The number or text to show.
Meter.value The measured value.
ProgressBar.value Current progress; null means unknown.
ProgressRing.value Current progress; null means unknown.
FavoriteButton.pressed Whether it starts as a favourite.
AnimatedNumber.value Number to show.
CompareSlider.value Starting position of the divider in percent.
AnimatedNumber.duration Length of the animation in milliseconds.
HoldButton.duration How long to hold, in milliseconds.
MentionInput.trigger Character that starts a mention.
HoverCard.trigger Element that shows the card.
ConfirmPopover.trigger Button that asks for confirmation.
InlineEdit.value The current text.
CopyButton.text Text to copy.
Table.caption Name of the table.
Table.rows One object per row.
MentionInput.rows Visible lines of the textarea.
PivotTable.rows Keys that group the rows, outermost first.
PivotTable.columns Keys spread across the columns.
PivotTable.values Measures to aggregate: { key, label, aggregate, format }.
Grid.columns Fixed number of columns.
Kanban.columns Columns with their cards.
FileList.items Files with id, status and progress.
Stepper.current Index of the active step.
Sidebar.current Label or id of the active item.
RelativeTime.date The moment to describe.
FilePreview.src Address of the file to preview.
ScrollProgress.target Element or window whose scrolling is measured.
BackToTop.target Element or window to scroll.
TableOfContents.target Element whose headings are listed.
ContextMenu.target Element that owns the menu.
SkipLink.target Element to jump to.
FullscreenButton.target Element to show fullscreen.
Sidebar.collapsed Start collapsed.
PivotTable.collapsed Start with every group closed.
requiredMessage Message shown when a required field is empty.
inputMode Which on-screen keyboard to ask for.
prefix Content before the input.
pattern Regular expression the value must match.
patternMessage Message shown when the pattern does not match.
clearable Show a button that empties the field.
showCounter Show the number of characters.
autoResize Grow a textarea with its content.
rules Extra checks; each returns an error message or null.
Sidebar.expand "multiple" keeps any number of groups open; "single" one per level.
Sidebar.match How the current page is found: "exact" address, or "prefix" so that sub pages count.
isActive Custom test for which item is the current page.
collapsedWidth Width of the icon rail.
persistKey Remember collapsed state and open groups in localStorage under this key.
pinnable Show a button that keeps the sidebar expanded.
pinned Start pinned.
mobileQuery Media query below which the sidebar becomes a drawer.
mobile Set false to never turn into a drawer.
ThemeToggle.transition Animation used when the theme changes.
AppIcon.color Icon colour; the text colour by default.
rotate Turn the icon by this many degrees.
strokeWidth Line thickness of the built-in icons.
inline Align the icon with surrounding text.
spin Rotate continuously.
fallback Icon to show when the name cannot be found or loaded.
AppIcon.onLoad Called when a remote icon has arrived.
ThemeSwitcher.themes Theme names offered; all registered themes by default.
ThemeSwitcher.transition Animation used for theme changes.
ThemeSwitcher.easing CSS easing of the animation.
showTransitions Also offer a picker for the animation and a replay button.
ThemeSwitcher.storageKey Remember the chosen animation under this key.
ThemeSwitcher.maxButtons With more themes than this, registered themes move into a menu grouped by category.
onTransitionChange Called with the name of the newly chosen animation.
Terminal.prompt Text before the input.
welcome Text shown when the terminal opens.
history Earlier command lines to recall with the Up key.
maxLines Lines kept before the oldest are dropped.
resizable Let the reader resize it.
builtins Set false to leave out the help and clear commands.
shortcuts Keys used with Ctrl: { clear, cancel }.
onCommand Called with every line entered.
onUnknown Handles lines that match no command, for example by sending them to a server.
Terminal.onClose Show a close button and call this when it is pressed.
artist Performer shown under the title.
album Album shown next to the performer.
artwork Address of the cover picture.
peaks Waveform heights between 0 and 1, computed in advance; the audio is never decoded in the page.
chapters Named positions: { time, label }.
playlist Set false to hide the queue of a multi-track player.
repeat "off", "all" or "one".
shuffle Play in random order.
volume Initial volume from 0 to 1.
muted Start muted.
playbackRate Initial speed.
rates Speeds offered in the menu.
keyboard Set false to turn the keyboard shortcuts off.
editing Show the editing tools: trim, loop, clips and markers. The file is never changed.
edit Edit decisions to start with, as returned by getEditState().
exportAdapter Your media processing. An export button appears only when this is given.
onExportData Receives the edit data as JSON instead of it being downloaded.
onTrackChange Called when another track is loaded.
onEditChange Called with the edit state after every change.
onVolumeChange Called with volume and muted.
onRateChange Called with the playback speed.
qualities Versions of the same video to choose from: { label, src, type }.
thumbnail Returns the address of a preview picture for a time on the seek bar.
aspectRatio CSS aspect ratio of the picture.
autoHide Hide the controls while playing and idle.
idleDelay Milliseconds without input before the controls hide.
controls Switch single controls off: { volume, rate, captions, chapters, quality, pip, fullscreen }.
subtitleAdapter Loads and saves subtitle cues: { load(), save(cues) }. Adds a subtitle editor.
onCapture Receives a captured frame instead of it being downloaded.
onQualityChange Called with the chosen quality.
playhead Position of the playhead in seconds.
selection Selected range: { start, end }.
zoom Initial magnification.
maxZoom Largest magnification.
onSeek Called when the reader moves the playhead.
onItemSelect Called when a marker or region is chosen.
onItemChange Called after a marker or region was moved or resized.
MediaQueue.repeat What happens after the last item: "off", "all" or "one".
reorderable Allow reordering.
removable Show remove buttons.
random Random number source used for shuffling.
LogViewer.entries Entries shown at the start.
stream An async iterable of entries to append as they arrive.
maxEntries Entries kept before the oldest are dropped.
follow Keep the newest entry in view.
formatTime Turns a timestamp in milliseconds into text.
LogViewer.onExport Receives the exported text instead of it being downloaded.
variables The variables: { key, value, secret }.
isSecret Decides from a name whether a value is masked.
EnvironmentVariableEditor.onExport Receives the .env text instead of it being downloaded.
DataInspector.search Set false to hide the search field.
ImageCropper.aspect Fixed width divided by height; free when null.
presets Aspect ratios offered: { label, value }.
output Export format: { type, quality, maxSize }.
crossOrigin Needed to export pictures served from another origin that allows it.
VisuallyHidden.focusable Show the text while it, or something inside it, has keyboard focus.
VisuallyHidden.as Element to render: span, div or p.
Heading.level Place in the outline (h1-h6). Fixed once created.
Heading.eyebrow Short line shown above the heading, not part of its name.
Heading.balance Balance the line lengths of a heading that wraps.
Text.as Element to render.
Text.tone Colour role; never the only signal.
Text.weight Font weight.
Text.mono Use the monospace font.
Link.external Open in a new tab, with rel="noopener noreferrer" and a spoken hint.
Link.tone Link colour: default (accent), muted or inherit.
Link.underline Underline always, or only on hover.
Link.download Download the target instead of opening it; a string sets the file name.
Blockquote.author Person who said or wrote it.
Blockquote.source Where it comes from (a book, a page); linked when href is safe.
Figure.fit How the image fills a box with a fixed ratio.
Truncate.expandable Show a Show more button when the text overflows.
Truncate.moreLabel Text of the button that expands.
Truncate.lessLabel Text of the button that folds the text again.
Mark.tone Highlight colour.
Spacer.axis Direction of a fixed space.
Spacer.grow Take all free space in a flex row or column.
Center.axis Centre on both axes, or only one.
Center.minHeight Minimum height, so there is room to centre in.
Wrap.moreLabel Text of the button for the hidden items; receives their count.
Wrap.lessLabel Text of the button that folds the items again.
Sticky.top Distance from the top edge where it sticks.
Sticky.bottom Distance from the bottom edge where it sticks (instead of top).
Sticky.zIndex Stacking order while stuck.
Sticky.onStuck Called with true when it becomes stuck and false when it is released.
ScrollShadow.maxWidth Width after which it scrolls sideways.
Bleed.full Reach the edges of the viewport instead of the container's padding.
FooterBar.sticky Keep the bar at the bottom of the scroller.
Navbar.brand Logo or name at the start of the bar.
Navbar.brandHref Address the brand links to (usually home).
AppBar.onNavigation Shows a menu button that calls this (open your drawer or sidebar).
AppBar.navigationLabel Name of the navigation button.
AppBar.navigationControls Id of the drawer or sidebar the navigation button opens.
AppBar.navigationOpen Whether that drawer or sidebar is open (aria-expanded).
AppBar.sticky Keep the bar at the top while the page scrolls.
Note.tone Kind of note; changes the edge colour and the icon.
InlineMessage.tone Kind of message; changes the icon and, for errors, the colour.
InlineMessage.live Announce changes (polite; assertive for errors).
FileButton.accept File types to accept: extensions (".csv") or types ("image/*").
FileButton.maxSize Largest accepted file in bytes.
FileButton.capture On phones, open the camera: "user" (front) or "environment" (back).
Presence.statuses The statuses offered, in order.
AvatarBadge.countLabel Words for the count read with the name; receives the count.
UserCard.email Email address, shown as a mailto link.
UserCard.meta Small extra line (team, local time).
MemberRow.email Email address shown under the name.
MemberRow.role The member's current role (a value of roles).
MemberRow.roles Roles to choose from; without them there is no select.
MemberRow.you This is the signed-in person: shows "(you)" and cannot remove itself.
MemberRow.locked Turn off both the role select and remove.
MemberRow.onRoleChange Called with the new role.
InviteForm.roles Roles to invite as; without them there is no role select.
InviteForm.defaultRole Role selected at first.
InviteForm.existing Addresses that are already members (refused).
InviteForm.maxInvites Most addresses in one invite.
InviteForm.onInvite Sends the invites; may return a promise (busy meanwhile; a rejection shows its message).
TimezoneSelect.zones Limit the list to these IANA zones.
Form.onSubmit Receives { name: value } of every field once all are valid; may return a promise (busy meanwhile).
Form.onInvalid Called with the invalid fields when a submit is refused.
Form.submitLabel Text of the submit button.
Form.resetLabel Adds a reset button with this text.
SwitchGroup.minMessage Error shown when fewer than min are on.
CheckboxCard.meta Small text at the end of the card (a price, a size).
IBANInput.countries Only accept IBANs from these country codes.
PostalCodeInput.country Two-letter country code whose format is used.
SlugInput.source The field the slug follows (an Input or any input element).
SlugInput.followLabel Text of the button that makes the slug follow the source again.
UsernameInput.check Checks availability: return true, false, or a message for a taken name (or a promise of one).
ConfirmField.phrase The exact text to type.
ConfirmField.actionLabel Text of the destructive button.
ConfirmField.ignoreCase Accept the phrase in any letter case.
CountrySelect.countries Limit the list to these codes.
CountrySelect.priority Codes listed first, in this order.
AddressFields.legend Name of the group.
AddressFields.country Country selected at first.
AddressFields.countries Limit the country list to these codes.
storageKey localStorage key to remember the choice in (per browser).
TreeSelect.selectable "leaves" lets only items without children be chosen.
Cascader.separator Text between the labels of the chosen path.
Cascader.changeOnSelect Set the value at every level, not only on a leaf.
EmojiPicker.recentLimit How many recently used emoji to remember.
EmojiPicker.searchLabel Name and placeholder of the search field.
SavedViewMenu.getState Returns what to store in a new view (filters, sort, columns).
SavedViewMenu.onApply Called with the view to restore.
Hotkey.onTrigger Called when the keys are pressed.
Hotkey.for The control the shortcut belongs to; it gets aria-keyshortcuts.
Hotkey.allowInFields Also trigger while typing in a field.
Hotkey.hidden Listen without showing the keys.
CookieNotice.policyHref Address of your cookie policy.
CookieNotice.policyLabel Text of the policy link.
CookieNotice.acceptLabel Text of the dismiss button.
CookieNotice.onAccept Called when the notice is dismissed.
OfflineBanner.onlineMessage What to say when the connection is back.
OfflineBanner.retryLabel Text of the retry button.
OfflineBanner.backOnlineFor How long "Back online" stays, in milliseconds.
SaveStatus.state "idle", "saving", "saved" or "error".
SaveStatus.savedAt When the last save happened.
MaintenanceState.statusHref Address of your status page.
NotFoundState.path The address that was not found, shown as text.
NotFoundState.onSearch Adds a search field; called with the query.
NotFoundState.links Likely places to go instead.
NotFoundState.homeHref Address of the home page.
ForbiddenState.resource What they tried to open, named in the message.
ForbiddenState.onRequestAccess Adds "Request access"; may return a promise (busy meanwhile).
ForbiddenState.switchAccountHref Address to sign in with another account.
Announcement.actionLabel Text of the link to more information.
Announcement.actionHref Address of more information.
Announcement.dismissLabel Text of the dismiss button.
Announcement.returnFocus Where focus goes after dismissing (default: the main landmark).
Composer.sendLabel Text of the send button.
Composer.submitOnEnter Enter sends (Shift + Enter adds a line); false: Enter adds a line.
Comment.author Who wrote it.
Comment.avatar Picture of the author.
Comment.edited Show that it was edited.
Comment.own Written by the signed-in person: Edit and Delete are offered.
Comment.onReply Adds a Reply button.
Comment.onEdit Called with the new text; may return a promise.
Comment.onDelete Called after the delete is confirmed; may return a promise.
CommentThread.comments Comments with one level of replies: { id, author, text, time?, own?, replies? }.
CommentThread.currentUser Name used for comments added here.
CommentThread.visibleReplies How many of the latest replies show before "Show earlier replies".
CommentThread.onComment Store a new comment; may return the stored comment.
CommentThread.onReply Store a reply (parent id, text); may return the stored reply.
CommentThread.onEdit Store an edited comment (id, text).
CommentThread.onDelete Delete a comment (id).
ReactionBar.reactions The reactions so far: { emoji, name, count, mine }.
ReactionBar.picker Offer "Add reaction" with an emoji picker.
ReadReceipt.readers Names of the people who read it.
InboxRow.subject Subject of the message.
InboxRow.preview Start of the message text.
InboxRow.starred Whether the message is starred.
InboxRow.attachments Number of attachments.
InboxRow.onStar Called with the new starred state.
ActivityItem.actor Who did it.
ActivityItem.targetHref Address of the thing it was done to.
ActivityItem.details More about the event, behind "Show details".
Feed.onLoadMore Loads more items; return the new items, or false when there are no more.
Feed.auto Load more on its own when the end comes into view.
Feed.total Total number of items, when known (aria-setsize).
Feed.loadMoreLabel Text of the load-more button.
AnchorLinks.links Links to sections: { href: "#id", label }.
AnchorLinks.offset Height of a sticky header to leave free, in pixels.
AnchorLinks.root Where to look for the sections (default: the document).
Coachmark.body Text of the hint.
Coachmark.dismissLabel Text of the dismiss button.
Hotspot.spots Points: { x, y (percent), label, content }.
Hotspot.list Show a list of the points after the picture.
PromptDialog.validate Return a message to refuse the text and keep the dialog open.
FormDialog.submitLabel Text of the submit button.
FormDialog.onSubmit Receives the values; may return a promise; a rejection keeps the dialog open.
InfiniteScroll.onLoadMore Loads more; return the new nodes, or false when there are no more.
InfiniteScroll.root The scrolling box the list is in (default: the page).
InfiniteScroll.rootMargin How early to start loading, as a CSS margin around the scroller.
InfiniteScroll.loadMoreLabel Text of the fallback button.
LoadMore.loaded How many items are shown now.
LoadMore.total How many there are in all, when known.
LoadMore.pageSize How many one press adds.
LoadMore.onLoad Adds the next items; return them (focus goes to the first) or their count.
DisplayMenu.groupOptions Choices for Grouping.
DisplayMenu.orderOptions Choices for Ordering.
DisplayMenu.properties Properties that can be shown on each row.
PropertyTable.properties Rows: { key, label, value, type, options?, readOnly?, format? }.
PlaybackRate.media The audio or video element to control.
VolumeControl.media The audio or video element to control.
CoverImage.focal The point to keep in view, { x, y } in percent.
CoverImage.onFocalChange Makes the focus point adjustable; called with the new point.
SeatCounter.used Seats already in use: the lowest allowed value.
SeatCounter.pricePerSeat Price of one seat, for the total.
LicenseBadge.spdx SPDX identifier of the licence ("MIT", "Apache-2.0").
UsageBar.used How much is used.
UsageBar.limit How much the plan allows.
UsageBar.unit Unit written after the numbers ("GB").
UsageBar.segments Parts of the usage: { label, value }.
UsageBar.warnAt Share (0-1) from which it warns.
Price.amount The price.
Price.compareAt The old price, shown struck through.
Price.digits Fraction digits (default: 0 for whole amounts, else 2).
Price.free Write "Free" for a zero amount.
PlanPicker.plans Plans: { id, name, monthly, yearly?, description?, features?, badge? }.
CouponInput.applied A code that is already applied: { code, label? }.
CouponInput.onApply Checks a code; return { label } or throw with the reason.
CouponInput.applyLabel Text of the apply button.
KbdChord.onTrigger Called when the whole sequence was pressed.
KbdChord.timeout Longest pause between two keys, in milliseconds.
KbdChord.for The control the shortcut belongs to; it gets aria-keyshortcuts.
LiveRegion.politeness "polite" waits for a pause; "assertive" interrupts (errors only).
LiveRegion.visible Show the last message on screen too.
LiveRegion.clearAfter Clear the message after this many milliseconds (0: keep it).
RetryAction.auto Retry by itself after growing pauses.
RetryAction.maxAttempts Stop retrying by itself after this many tries.
RetryAction.delays Seconds to wait before each automatic retry.
RetryAction.onSuccess Called when a retry worked.
UnsavedGuard.isDirty Your own check for unsaved changes (instead of markDirty/markSaved).
UnsavedGuard.leaveLabel Text of the leave button in the dialog.
UnsavedGuard.stayLabel Text of the stay button in the dialog.
LocaleSelect.locales BCP 47 tags to offer.
Stopwatch.laps Offer Lap and list the laps.
Stopwatch.onLap Called with the elapsed milliseconds at each lap.
Clock.timeZone IANA time zone ("Asia/Tokyo"); default: the reader's own.
Clock.showOffset Show the difference from the reader's time.
SearchHighlight.query The words to mark.
SearchHighlight.caseSensitive Match letter case exactly.
SearchHighlight.as Element to render.
Beacon.tone Colour of the dot.
Beacon.pulse Pulse gently (never under reduced motion).
ConsentBanner.categories Kinds of optional cookies: { id, label, description?, required? }.
ConsentBanner.policyHref Address of your privacy policy.
ChangelogList.entries Versions: { version, date?, items: [{ type, text }] }.
VersionBadge.version The version in use.
VersionBadge.latest The newest version, to compare with.
AssigneePicker.me Id of the signed-in person, for "Assign to me".
Poll.question The question.
Poll.closed Show the results only; voting is over.
Poll.voted Ids this person already voted for.
Poll.onVote Records a vote; may return a promise.
Likert.statements Statements to rate: { id, text }.
Likert.scale Labels of the scale, from one end to the other.
LegalLinks.owner Who holds the copyright.
LegalLinks.links Legal pages: { label, href }.
LegalLinks.year Year to show (default: this year).
LegalLinks.since First year, shown as a range.
LegalLinks.onCookieSettings Adds a "Cookie settings" button.
ShortcutHint.onTrigger Runs the action when the keys are pressed.
ShortcutHint.uses After this many uses the hint retires.
EmptySearch.query What was searched for.
EmptySearch.suggestions Searches to suggest instead.
EmptySearch.filtersActive Filters are narrowing the results.
EmptySearch.tips What to try (replaces the default tips).
EmptySearch.onClearFilters Adds "Clear filters".
EmptySearch.onSuggestion Called with the suggestion chosen.
closeOnBackdrop A click beside the panel closes it.
closeOnEscape The Escape key closes it.
accept File types that can be chosen, for example ".pdf,image/*".
maxSize Largest file allowed, in bytes.
maxFiles How many files can be held at once.
startLabel Label of the field for the first day.
minSelected Fewest boxes that must be checked.
maxSelected Most boxes that can be checked.
Popover.offset Distance between the trigger and the panel, in pixels.
Pagination.pageCount Number of pages.
DropZone.onFiles Called with the files that passed validation (standalone use).
DropZone.browseLabel The words that look like a link and open the file dialog.
Uploader.autoUpload Start each upload as soon as its file is added.
Uploader.concurrency How many files upload at the same time.
Uploader.onSuccess Called with the item when its upload has finished.
DataTable.selectable Add a checkbox or a radio button to every row.
DataTable.pageSizeOptions Choices in the "Rows per page" menu.
DataTable.searchable Show the search field above the table.
DataTable.searchPlaceholder Placeholder of the search field.
DataTable.rowOrder Controlled: row ids in the order they are shown.
DataTable.resizableColumns Let the reader drag a column edge to change its width.
DataTable.expandedIds Controlled: ids of the rows that are open.
DataTable.defaultExpandedIds Ids of the rows that are open at the start.
DataTable.density Height of the rows.
DataTable.densityToggle Show a button that changes the row height.
DataTable.rowClass Returns extra class names for a row.
DataTable.noResultsMessage Text shown when search or filters match no row.
DataTable.onStateChange Called with the whole state and the name of the part that changed: sorting, filters, page and so on.
TreeTable.selectable Add a checkbox or a radio button to every row.
TreeTable.pageSizeOptions Choices in the "Rows per page" menu.
TreeTable.searchable Show the search field above the table.
TreeTable.searchPlaceholder Placeholder of the search field.
TreeTable.rowOrder Controlled: row ids in the order they are shown.
TreeTable.resizableColumns Let the reader drag a column edge to change its width.
TreeTable.expandedIds Controlled: ids of the rows that are open.
TreeTable.defaultExpandedIds Ids of the rows that are open at the start.
TreeTable.density Height of the rows.
TreeTable.densityToggle Show a button that changes the row height.
TreeTable.rowClass Returns extra class names for a row.
TreeTable.noResultsMessage Text shown when search or filters match no row.
TreeTable.onStateChange Called with the whole state and the name of the part that changed: sorting, filters, page and so on.
`);
