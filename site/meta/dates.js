export default {
  Calendar: { d: "An inline month grid for one date or a range.", o: `{ defaultValue: "2026-03-12", defaultMonth: "2026-03", bordered: true }`,
    a: `mount.append(Calendar({ mode: "range", bordered: true, defaultMonth: "2026-03", defaultValue: { start: "2026-03-09", end: "2026-03-13" }, isDateDisabled: (iso) => [0, 6].includes(new Date(iso).getDay()), captionLayout: "dropdown", showToday: true }));`,
    k: ["Arrows: day or week", "Page Up / Down: month", "Home / End: week start, end", "Enter: choose"], x: "An ARIA grid with full date names.", r: ["DatePicker", "Scheduler", "calendarModel"] },
  DatePicker: { d: "A date field that accepts typing and opens a calendar.", o: `{ label: "Due date" }`,
    a: `mount.append(DatePicker({ label: "Departure", min: "2026-01-01", captionLayout: "dropdown", showToday: true, onChange: (iso) => toast({ title: iso || "cleared" }) }));`,
    k: ["Alt + Down: open", "Escape: close", "Calendar keys inside"], x: "Typing is always possible; the calendar is optional.", r: ["Calendar", "DateRangePicker", "DateInput"] },
  DateRangePicker: { d: "A start and end date with one calendar.", o: `{ label: "Stay", startLabel: "Check in", endLabel: "Check out" }`,
    a: `mount.append(DateRangePicker({ label: "Report period", defaultValue: { start: "2026-01-01", end: "2026-03-31" }, maxLength: 120, onChange: (r) => toast({ title: r.start + " to " + r.end }) }));`,
    k: ["Alt + Down: open", "Escape: close"], x: "Two labelled inputs in a group.", r: ["DatePicker", "Calendar"] },
  TimePicker: { d: "A time field with a list of times.", o: `{ label: "Start time", step: 30 }`,
    a: `mount.append(TimePicker({ label: "Pickup", min: "09:00", max: "17:00", step: 15, hour12: true, onChange: (t) => toast({ title: t }) }));`,
    k: ["Down: open list", "Arrows: move", "Enter: choose"], x: "Typing is always possible.", r: ["DateTimePicker", "DurationInput"] },
  ColorInput: { d: "A colour as text, native picker and presets.", o: `{ label: "Brand colour", defaultValue: "#4f46e5" }`,
    a: `mount.append(ColorInput({ label: "Highlight", presets: ["#f59e0b", "#10b981", "#ef4444"], onInput: (c) => console.info(c) }));`, x: "The hex value can always be typed.", r: ["ColorSwatchPicker", "normalizeHex"] },
  MonthPicker: { d: "Picks a month and year.", o: `{ label: "Billing month", defaultValue: "2026-03" }`,
    a: `mount.append(MonthPicker({ label: "Graduation", fromYear: 2000, toYear: 2030, locale: "de-DE", onChange: (m) => toast({ title: m }) }));`, x: "Two native selects in a group.", r: ["DatePicker"] },
  DateTimePicker: { d: "A date and a time as one value.", o: `{ label: "Publish at" }`,
    a: `mount.append(DateTimePicker({ label: "Meeting", defaultValue: "2026-03-05T10:00", step: 15, onChange: (v) => toast({ title: v }) }));`, x: "A group with two labelled pickers.", r: ["DatePicker", "TimePicker"] },
  Scheduler: { d: "A calendar of events in month, week or day view, optionally one column per resource.", o: `{ label: "Team calendar", date: "2026-03-04", view: "week", events: [{ id: "1", title: "Planning", start: "2026-03-02T09:00", end: "2026-03-02T10:30" }] }`,
    a: `mount.append(Scheduler({ label: "Rooms", view: "day", date: "2026-03-04", editable: true, resources: [{ id: "a", title: "Atlas" }, { id: "b", title: "Borealis" }], events: [{ id: "1", title: "Workshop", resourceId: "b", start: "2026-03-04T10:00", end: "2026-03-04T12:00", color: "info" }], onEventChange: (e) => toast({ title: e.title + " moved to " + e.start }) }));`,
    k: ["Shift + arrows: move the focused event", "Shift + Alt + Up / Down: resize", "Column: arrows choose a time, Enter selects"], x: "Events are buttons with full descriptions; every drag has a keyboard path.", r: ["Calendar", "Timeline"] },
  GradientPicker: { d: "Edits a linear gradient: stops on a strip, each with a colour and a position.",
    o: `{ label: "Background" }`,
    a: `const swatch = h("div", { style: { blockSize: "4rem", borderRadius: "var(--vui-radius-md)", border: "1px solid var(--vui-border)" } });
const css = h("code", {});
const picker = GradientPicker({ label: "Hero background", angle: 135, maxStops: 5,
  defaultValue: [{ offset: 0, color: "#0f172a" }, { offset: 60, color: "#4338ca" }, { offset: 100, color: "#22d3ee" }],
  onChange: (stops, value) => { swatch.style.backgroundImage = value; css.textContent = value; } });
swatch.style.backgroundImage = picker.getCss();
css.textContent = picker.getCss();
mount.append(picker, swatch, css);`,
    k: ["Tab: to the selected stop", "ArrowLeft / ArrowRight: move it 1% (Shift: 10%)", "Home / End: to 0% / 100%", "ArrowUp / ArrowDown: select the previous / next stop", "Delete or Backspace: remove it (two always stay)"],
    x: "Each stop is a slider (\"Stop 2 of 3\", value text \"#4338ca at 60%\") and only the selected one is in the Tab order. The colour and position fields edit the selected stop; clicking the strip adds a stop in the colour already there.",
    r: ["ColorInput", "Slider", "NumberStepper"] },
  TimezoneSelect: { d: "Pick a time zone by city or UTC offset; defaults to the browser's.", o: `{ label: "Time zone", defaultValue: "Europe/Berlin" }`,
    a: `mount.append(TimezoneSelect({ label: "Meeting time zone", zones: ["UTC", "Europe/London", "America/New_York", "Asia/Tokyo"], onChange: (z) => toast({ title: z }) }));`,
    k: ["Type: filter by city or offset", "Arrows: move", "Enter: choose"], x: "A combobox; labels carry the current offset; the value is the IANA name.", r: ["Combobox", "DateTimePicker", "TimePicker"] },
};
