/* What the methods on a component element do. "component.method" wins over "method". */
const table = (text) => Object.fromEntries(text.trim().split("\n").map((line) => { const at = line.indexOf(" "); return [line.slice(0, at), line.slice(at + 1)]; }));
export const METHODS = table(`
destroy Remove listeners, timers and floating parts, then remove the element.
update Apply a partial set of options to the live component.
getValue The current value.
setValue Set the value from code; does not call onChange.
reset Return to the initial value.
validate Run validation, show the message and return whether it passed.
isValid Whether the value passes validation, without showing anything.
setError Show an error from the application.
clearError Remove the error.
focus Move focus to the control.
clear Empty the component.
open Open it.
close Close it.
toggle Open or close it.
isOpen Whether it is open.
show Show it.
hide Hide it.
setLoading Switch the busy state on or off.
refresh Recompute from the current page.
control The native form control inside.
input The native input inside.
button The button element inside.
trigger The element that opens it.
panel The floating or dialog panel element.
dialog The native dialog element.
body The element that holds the content.
content The covered content element.
main The main element or main button.
menu The menu that opens the alternatives.
chevron The button that opens the menu.
card The floating card element.
target The element the component is attached to.
media The native audio or video element.
kind The detected kind of preview.
items The current items.
setItems Replace the items.
setRows Replace the rows.
addItem Add one item at the end.
getState A snapshot of the current state.
setState Apply a saved state.
getSelection The current selection.
setSelection Change the selection.
clearSelection Deselect everything.
getSelected The selected ids.
setSelected Select the given ids.
getView The current view settings.
setView Change the view.
resetView Restore the default view.
getRows The rows as currently shown.
setData Replace the data.
setPage Go to a page.
getPage The current page.
setPageSize Change the number of rows per page.
goTo Show the slide or step at an index.
getIndex Index of the shown item.
getStep Index of the current step.
setCurrent Mark the active item or step.
getCurrent The active item.
next Go forward.
previous Go back.
start Begin.
stop Stop.
restart Start the countdown again.
getSecondsLeft Seconds remaining.
play Start or resume.
pause Pause.
isPaused Whether it is paused.
seek Jump to a position in seconds.
replay Run the animation again.
flip Turn the card over.
isFlipped Whether the back is showing.
setPressed Set the pressed state.
isPressed Whether it is pressed.
setCount Set the number of selected items; hides at zero.
add Add a notification.
unreadCount Number of unread notifications.
addMessage Append a message.
moveCard Move a card to a column and position.
getColumns Card ids per column.
getOrder The ids in their current order.
getStats Number of added and removed lines.
setMessage Replace the message.
setActive Show or remove the busy cover.
isActive Whether the cover is shown.
setSidebarOpen Open or close the sidebar on small screens.
setDisabled Enable or disable every control inside.
setDate Show another date.
getDate The shown date.
setLabel Replace the text.
expandAll Open every group.
collapseAll Close every group.
getModel The computed table model.
matches Whether a row satisfies the current query.
getEvents A copy of the events.
setEvents Replace the events.
openAt Open the menu at a position.
expand Open a node.
collapse Close a node.
select Select an item.
getExpanded Ids of the open nodes.
collapsedState Whether it is collapsed.
setCollapsed Collapse or expand it.
isCollapsed Whether it is collapsed.
addFiles Add files to the list.
getFiles The chosen files.
upload Start uploading.
cancel Cancel a running upload.
retry Try a failed upload again.
remove Remove an item.
queue The upload queue.
footer The footer element.
setContent Replace the content.
setFooter Replace the footer content.
reposition Recompute the position next to the trigger.
setOpen Open or close it from code.
tip The tooltip element.
getPanel The panel element of a tab id.
headers The header buttons of the sections.
setPageCount Change the number of pages.
getCsv The current rows as CSV text.
getRowOrder Row ids in their current manual order.
getSelectedIds Ids of the selected rows.
moveRow Move a row to another position.
openContextMenu Open the row or header menu from code.
scroll The scrolling container element.
setReorderable Turn row reordering on or off.
setRowOrder Set the manual row order.
setSelectedIds Select rows by id.
table The table element.
focusDate Show and focus a date.
grid The calendar grid element.
openCalendar Open the popup calendar.
closeCalendar Close the popup calendar.
getNumber The value as a number, or null.
isTouched Whether the user has left the field or submitted.
calendar The calendar component inside.
popover The floating panel that holds the calendar.
picker The native colour input.
zone The drop target element.
dropZone The DropZone component inside.
getItems The queued files with their status.
list The FileList component inside.
setAdapter Replace the upload adapter.
setDescription Replace the description.
controls The native range inputs.
dismiss Remove a toast by id.
getToasts The toasts currently shown.
queued Number of toasts waiting for a free place.
track The progress track element.
setOptions Replace the choices.
edit Switch to editing.
getRawValue The typed characters without the mask.
exec Run an editing command by name.
getMarkdown The document as Markdown.
setMarkdown Replace the document from Markdown.
getText The document as plain text.
insertHtml Insert sanitised HTML at the selection.
insertText Insert plain text at the selection.
pendingUploads Number of uploads still running.
undo Undo the last change.
redo Redo the last undone change.
setFocusMode Dim everything but the current block.
setFullscreen Fill the window, or leave that mode.
openSearch Open the search and replace panel.
closeSearch Close the search panel.
fold Fold the block that starts on a line.
unfold Open a folded block.
foldAll Fold every block.
unfoldAll Open every fold.
getFoldedLines Line numbers that are folded.
getLanguage The current language id.
setLanguage Change the language; resolves when highlighting is loaded.
goToLine Move the caret to a line.
insert Insert text at the caret.
ready Promise that resolves once highlighting is shown.
setFontSize Change the font size.
setHighlightLines Replace the marked lines.
setMinimap Show or hide the minimap.
setReadOnly Allow or prevent editing.
setWrap Turn line wrapping on or off.
setCode Replace the code; resolves once highlighted.
setStep Set the active step.
setCommands Replace the commands.
setUnread Mark as read or unread.
copy Copy the text now.
getScore The current password strength score.
scrollToIndex Scroll a row into view.
end End the tour.
append Add entries to the log.
captureFrame The current video frame as a PNG.
connect Append entries from an async iterable; returns a function that stops.
terminal.error Print a line as an error.
execute Run a command line as if it had been typed.
exportAs Export the visible entries as "json" or "text".
exportText The variables as .env text; secrets only with { includeSecrets: true }.
getCommands Names of the registered commands.
getData The data including edits.
getEditState A copy of the edit decisions.
getEntries All kept entries.
getHistory Command lines entered so far.
getPlayhead Playhead position in seconds.
getRepeat The repeat mode.
getShuffle Whether the order is shuffled.
getSources The sources in use.
getTrack The current track.
getTracks All tracks in order.
getTransition The chosen animation.
getVariables The named variables with their values.
getVisibleEntries Entries that match the filter.
getZoom Current magnification.
importText Read .env text and add or overwrite variables; returns how many.
isFollowing Whether the newest entry is kept in view.
isRunning Whether a command is running.
load Switch to the track at an index.
move Move an item from one position to another.
peek The item a number of places away, without selecting it.
register Add or replace a command.
resume Continue after a pause and show what arrived meanwhile.
image-cropper.rotate Turn by 90 or -90 degrees.
data-inspector.search Filter by keys and values.
setAspect Fix the aspect ratio, or null for free.
setCaptions Show the subtitle track at an index; -1 turns them off.
setDuration Set the length of the time axis in seconds.
setEditState Replace the edit decisions.
setFilter Set the search text and severity levels.
setFollow Keep the newest entry in view, or stop.
setMobile Force the drawer layout on or off.
setName Draw another icon.
setPinned Pin the sidebar expanded.
setPlayhead Move the playhead without calling onSeek.
setPrompt Change the prompt text.
setQuality Switch to the quality at an index, keeping the position.
setRate Set the playback speed.
setRect Set the crop in picture pixels.
setRepeat Set the repeat mode.
setShuffle Turn shuffle on or off.
setSource Load another video.
theme-switcher.setTheme Change theme with the chosen animation.
setTracks Replace the tracks.
setTransition Choose the animation.
setVariables Replace the variables.
setVolume Set the volume from 0 to 1.
setZoom Set the magnification.
toBlob The crop at full resolution as an image.
toggleFullscreen Enter or leave fullscreen.
toggleGroup Open or close a group.
togglePictureInPicture Enter or leave picture-in-picture.
unregister Remove a command.
terminal.write Print text; it continues the current line.
writeLine Print a line.
`);
