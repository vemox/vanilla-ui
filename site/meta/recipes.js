/*
 * Hand-written recipes for the pages people read most: real tasks, several components working together.
 * Each one runs live on its page (same scope as the other examples: the library, `mount`, `h`, `toast`, `sample`)
 * and is type-checked by scripts/check-types.mjs. Keep them short, true to the API and free of invented data sources.
 */
export const RECIPES = {
  Button: [
    { title: "Save with feedback", text: "Show loading while the work runs, then say how it went. The button stays focusable and reports aria-busy while loading.",
      code: `const save = Button({ label: "Save changes", iconStart: "check", onClick: async () => {
  save.setLoading(true);
  await new Promise((done) => setTimeout(done, 900));
  save.setLoading(false);
  toast({ title: "Saved", description: "Your changes are live.", variant: "success" });
} });
mount.append(save);` },
    { title: "A toolbar of actions", text: "Group related actions; the primary one comes last and the destructive one is separated.",
      code: `mount.append(
  ButtonGroup({ label: "Text alignment", children: [
    IconButton({ icon: "align-start", label: "Align left", variant: "outline" }),
    IconButton({ icon: "align-center", label: "Align centre", variant: "outline" }),
    IconButton({ icon: "align-end", label: "Align right", variant: "outline" }),
  ] }),
  Button({ label: "Discard", variant: "ghost" }),
  Button({ label: "Delete", variant: "destructive", iconStart: "trash" }),
  Button({ label: "Publish", iconEnd: "arrow-right" }),
);` },
  ],
  Input: [
    { title: "Sign-in fields with validation", text: "Rules run on blur; the message is linked to the field with aria-describedby and the first invalid field gets focus.",
      code: `const email = Input({ label: "Email", type: "email", autocomplete: "email", required: true, rules: [validators.email()] });
const password = Input({ label: "Password", type: "password", autocomplete: "current-password", required: true, rules: [validators.minLength(8)] });
const form = h("form", { class: "vui-stack", style: "display:grid;gap:12px;max-width:22rem", novalidate: true }, email, password,
  Button({ label: "Sign in", type: "submit", fullWidth: true }));
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [email, password];
  const ok = fields.map((f) => f.validate()).every(Boolean);
  if (!ok) fields.find((f) => !f.validate())?.focus();
  else toast({ title: "Signed in as " + email.getValue() });
});
mount.append(form);` },
    { title: "Prefix, suffix and a counter", text: "Adornments sit inside the control and never overlap the text.",
      code: `mount.append(
  Input({ label: "Price", inputMode: "decimal", prefix: "€", suffix: "per month", defaultValue: "12" }),
  Input({ label: "Handle", prefix: "@", maxLength: 20, showCounter: true, clearable: true, defaultValue: "ada" }),
);` },
  ],
  Select: [
    { title: "Filter a list", text: "A controlled select drives the rows of a table; the table updates in place.",
      code: `const people = [
  { id: 1, name: "Ada Lovelace", team: "Analytics" }, { id: 2, name: "Grace Hopper", team: "Compilers" },
  { id: 3, name: "Katherine Johnson", team: "Navigation" }, { id: 4, name: "Margaret Hamilton", team: "Flight software" },
];
const table = DataTable({ label: "People", searchable: false, columnToggle: false, columns: [{ key: "name", header: "Name" }, { key: "team", header: "Team" }], rows: people });
const team = Select({ label: "Team", defaultValue: "all", options: [{ value: "all", label: "All teams" }, ...people.map((p) => ({ value: p.team, label: p.team }))],
  onChange: (value) => table.update({ rows: people.filter((p) => value === "all" || p.team === value) }) });
mount.append(team, table);` },
    { title: "Required, with an error", text: "A placeholder is not a value: submitting without a choice shows the message.",
      code: `const plan = Select({ label: "Plan", placeholder: "Choose a plan", required: true, options: [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, { value: "enterprise", label: "Enterprise", disabled: true }] });
mount.append(plan, Button({ label: "Continue", variant: "outline", onClick: () => { if (plan.validate()) toast({ title: "Plan: " + plan.getValue() }); } }));` },
  ],
  Combobox: [
    { title: "Search a long list", text: "Type to narrow 60 options; arrow keys move, Enter picks, Escape closes.",
      code: `const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone").slice(0, 60) : ["Europe/Berlin", "Europe/Paris", "America/New_York"];
mount.append(Combobox({ label: "Time zone", placeholder: "Search time zones", options: zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") })),
  onChange: (value) => toast({ title: value }) }));` },
    { title: "Results that load", text: "loadOptions gets the query and an AbortSignal; a slow answer to an old query is dropped.",
      code: `const repos = ["vanilla-ui", "vanilla-router", "vite", "vitest", "tailwindcss", "typescript"];
mount.append(Combobox({ label: "Repository", debounce: 200, emptyText: "No repository matches", loadOptions: (query, { signal }) => new Promise((done, fail) => {
  const timer = setTimeout(() => done(repos.filter((r) => r.includes(query.toLowerCase())).map((r) => ({ value: r, label: r }))), 350);
  signal.addEventListener("abort", () => { clearTimeout(timer); fail(new DOMException("aborted", "AbortError")); });
}) }));` },
  ],
  Modal: [
    { title: "Confirm a destructive action", text: "Focus starts on the safe choice; the dialog says what will happen and returns focus to the trigger.",
      code: `const removal = Modal({ title: "Delete 3 files?", description: "They go to the bin for 30 days.", size: "sm",
  footer: [Button({ label: "Cancel", variant: "outline", onClick: () => removal.close("cancel") }), Button({ label: "Delete", variant: "destructive", onClick: () => { removal.close("delete"); toast({ title: "Moved to the bin" }); } })],
  initialFocus: (dialog) => dialog.querySelector("button") });
mount.append(Button({ label: "Delete files", variant: "outline", iconStart: "trash", onClick: () => removal.open() }), removal);` },
    { title: "A form in a dialog", text: "The dialog stays open until the form is valid; Escape still closes it.",
      code: `const name = Input({ label: "Project name", required: true });
const dialog = Modal({ title: "New project", children: name,
  footer: [Button({ label: "Cancel", variant: "ghost", onClick: () => dialog.close() }), Button({ label: "Create", onClick: () => { if (name.validate()) { dialog.close(); toast({ title: "Created " + name.getValue() }); } } })] });
mount.append(Button({ label: "New project", iconStart: "plus", onClick: () => dialog.open() }), dialog);` },
  ],
  Message: [
    { title: "A conversation from the pieces", text: "Message, Bubble, Attachment and Marker composed by hand, inside a MessageScroller that keeps to the latest message. ChatThread stays the ready-made version with a composer.",
      code: `const log = MessageScroller({ label: "Release chat", height: "20rem" });
const ana = () => Avatar({ name: "Ana Ortiz", size: "sm" });
log.append(
  Marker({ text: "Today" }),
  Message({ author: "Ana Ortiz", avatar: ana(), time: "09:30", children: Bubble({ children: "Here is the plan for the release." }) }),
  Message({ author: "Ana Ortiz", avatar: ana(), time: "09:31", children: Attachment({ name: "release-plan.pdf", size: 482304, type: "application/pdf",
    actions: [IconButton({ icon: "download", label: "Download release-plan.pdf", size: "sm", variant: "ghost" })] }) }),
  Marker({ text: "Ben joined", kind: "status", icon: "user" }),
  Message({ author: "You", align: "end", time: "09:34", status: "Sent", children: Bubble({ variant: "primary", children: "Looks right. Tag it after lunch?" }) }),
);
const input = Input({ label: "Message", hideLabel: true, placeholder: "Write a reply" });
const send = Button({ label: "Send", onClick: () => {
  const text = input.getValue().trim();
  if (!text) return;
  log.append(Message({ author: "You", align: "end", time: "now", children: Bubble({ variant: "primary", children: text }) }));
  input.setValue("");
} });
mount.append(log, h("div", { style: { display: "flex", gap: "8px", width: "100%" } }, input, send));` },
  ],
  DataTable: [
    { title: "Grouped columns, pinned rows and totals", text: "One level of column groups, a pinned row that stays above every page, and a footer with totals (the same totals show on group rows with groupBy). Right-click a header to pin its column.",
      code: `mount.append(DataTable({ label: "Timesheet", searchable: false, maxHeight: "22rem", contextMenu: true,
  pinnedRows: { top: ["you"] },
  columns: [
    { key: "name", header: "Person", sortable: true },
    { header: "This week", columns: [{ key: "hours", header: "Hours", align: "end", sortable: true, aggregate: "sum" }, { key: "billable", header: "Billable", align: "end", aggregate: "sum" }] },
    { header: "Rate", columns: [{ key: "rate", header: "Per hour", align: "end", aggregate: "avg", aggregateFormat: (v) => "€" + v.toFixed(0) }] },
  ],
  rows: [
    { id: "you", name: "You", hours: 38, billable: 31, rate: 90 },
    { id: 1, name: "Ana Ortiz", hours: 40, billable: 36, rate: 85 }, { id: 2, name: "Ben Okafor", hours: 32, billable: 30, rate: 95 },
    { id: 3, name: "Chen Wei", hours: 41, billable: null, rate: 80 }, { id: 4, name: "Dana Ruiz", hours: 24, billable: 20, rate: 70 },
  ] }));` },
    { title: "Group rows by a column", text: "groupBy folds rows under one header per value; each group button collapses its rows and shows the totals of its column summaries.",
      code: `mount.append(DataTable({ label: "Team hours", searchable: false, columnToggle: false, groupBy: "team",
  columns: [{ key: "name", header: "Person", sortable: true }, { key: "team", header: "Team" }, { key: "hours", header: "Hours", align: "end", aggregate: "sum" }],
  rows: [{ id: 1, name: "Ana Ortiz", team: "Design", hours: 40 }, { id: 2, name: "Ben Okafor", team: "Platform", hours: 32 }, { id: 3, name: "Chen Wei", team: "Design", hours: 41 }, { id: 4, name: "Dana Ruiz", team: "Platform", hours: 24 }] }));` },
    { title: "Copy a range of cells", text: "With cell navigation, Shift+arrows or a drag select a rectangle; Ctrl/Cmd+C copies it as tab-separated text you can paste into a spreadsheet. Pasting goes into the focused editable cell only.",
      code: `const rows = [{ id: 1, sku: "A-100", stock: 12, price: 9.5 }, { id: 2, sku: "A-101", stock: 0, price: 12 }, { id: 3, sku: "B-200", stock: 40, price: 3.25 }];
mount.append(DataTable({ label: "Stock", searchable: false, columnToggle: false, cellNavigation: true, rows,
  columns: [{ key: "sku", header: "SKU" }, { key: "stock", header: "Stock", align: "end", editable: true, editor: "number" }, { key: "price", header: "Price", align: "end", editable: true, editor: "number" }],
  onCellEdit: (row, key, value) => { toast({ title: "Saved", description: row.sku + " " + key + " = " + value }); return true; } }));` },
    { title: "Rows with details", text: "renderDetail adds an expand button per row; the detail is a real region named after the row.",
      code: `mount.append(DataTable({ label: "Invoices", searchable: false, columnToggle: false,
  columns: [{ key: "ref", header: "Invoice" }, { key: "customer", header: "Customer" }, { key: "total", header: "Total", align: "end", sortable: true }],
  rows: [{ id: 1, ref: "INV-101", customer: "Acme", total: 1200, note: "Paid by transfer." }, { id: 2, ref: "INV-102", customer: "Globex", total: 860, note: "Reminder sent." }],
  renderDetail: (row) => h("p", { style: "margin:0" }, row.note) }));` },
    { title: "Loading, empty and error", text: "The states a real table goes through, each with its own message.",
      code: `const columns = [{ key: "name", header: "Name" }];
mount.append(
  DataTable({ label: "Loading", columns, rows: [], loading: true, searchable: false, columnToggle: false }),
  DataTable({ label: "Empty", columns, rows: [], emptyMessage: "No people yet. Invite someone to start.", searchable: false, columnToggle: false }),
  DataTable({ label: "Failed", columns, rows: [], error: "Could not load people.", onRetry: () => toast({ title: "Retrying" }), searchable: false, columnToggle: false }),
);` },
  ],
  Calendar: [
    { title: "Pick a stay", text: "Range mode with past days disabled; the label reads the chosen nights.",
      code: `const out = h("p", { "aria-live": "polite" }, "Pick a check-in and a check-out day.");
mount.append(Calendar({ mode: "range", bordered: true, defaultMonth: "2026-03", min: "2026-03-05",
  onChange: (range) => { if (range?.start && range?.end) out.textContent = range.start + " to " + range.end + ": " + Math.round((Date.parse(range.end) - Date.parse(range.start)) / 864e5) + " nights"; } }), out);` },
    { title: "Working days only", text: "isDateDisabled keeps weekends and holidays out; the keyboard skips nothing, it just cannot select them.",
      code: `const holidays = new Set(["2026-03-17"]);
mount.append(Calendar({ bordered: true, defaultMonth: "2026-03", firstDay: 1, isDateDisabled: (iso) => [0, 6].includes(new Date(iso + "T12:00").getDay()) || holidays.has(iso), showToday: true }));` },
  ],
  Sidebar: [
    { title: "Navigation that follows the page", text: "onNavigate reports the href; call setCurrent when your router changes the page.",
      code: `const out = h("p", { "aria-live": "polite", style: "margin:0 0 0 1rem" }, "Current: Overview");
const nav = Sidebar({ label: "Docs", current: "#overview", mobile: false, items: [
  { label: "Overview", href: "#overview", icon: "home" },
  { label: "Guides", icon: "file-text", open: true, items: [{ label: "Install", href: "#install" }, { label: "Theming", href: "#theming" }] },
  { label: "Settings", href: "#settings", icon: "settings" },
], onNavigate: (href, event, item) => { event.preventDefault(); nav.setCurrent(href); out.textContent = "Current: " + item.label; } });
mount.append(h("div", { style: "display:flex;align-items:flex-start;height:18rem;border:1px solid var(--vui-border);border-radius:var(--vui-radius-md);overflow:hidden" }, nav, out));` },
    { title: "Collapsible to a rail", text: "Collapsed, the items keep their names as tooltips and stay reachable by keyboard.",
      code: `const nav = Sidebar({ label: "App", collapsible: true, collapsed: true, mobile: false, current: "Inbox", items: [
  { label: "Inbox", icon: "inbox", badge: "4" }, { label: "Calendar", icon: "calendar" }, { label: "Files", icon: "folder" },
] });
mount.append(h("div", { style: "height:14rem;display:flex;border:1px solid var(--vui-border);border-radius:var(--vui-radius-md);overflow:hidden" }, nav));` },
  ],
  CommandPalette: [
    { title: "Grouped commands with shortcuts", text: "Groups keep the list scannable; hints show the shortcut and keywords widen the match.",
      code: `const palette = CommandPalette({ shortcut: false, placeholder: "Type a command or search…", commands: [
  { label: "New document", group: "Create", hint: "Ctrl N", keywords: "file add" },
  { label: "New folder", group: "Create" },
  { label: "Toggle dark mode", group: "View", keywords: "theme appearance", run: () => setTheme(getTheme().resolved === "dark" ? "light" : "dark") },
  { label: "Open settings", group: "Go to", hint: "Ctrl ,", keywords: "preferences" },
], onSelect: (command) => command.run ? command.run() : toast({ title: command.label }) });
mount.append(Button({ label: "Open command palette", variant: "outline", iconStart: "search", onClick: () => palette.open() }), palette);` },
    { title: "Ranked matches and recent picks", text: "filter replaces the built-in matching: rank your own way and show recent picks before anything is typed.",
      code: `const recent = [];
const all = ["Button", "Calendar", "Combobox", "DataTable", "DatePicker", "Modal", "Select", "Tabs"].map((label) => ({ id: label, label }));
const palette = CommandPalette({ shortcut: false, commands: all,
  filter: (query, commands) => {
    const q = query.trim().toLowerCase();
    if (!q) return recent.map((label) => ({ ...commands.find((c) => c.label === label), group: "Recent" }));
    return commands.filter((c) => c.label.toLowerCase().includes(q)).sort((a, b) => Number(!a.label.toLowerCase().startsWith(q)) - Number(!b.label.toLowerCase().startsWith(q)));
  },
  onSelect: (c) => { recent.splice(0, recent.length, c.label, ...recent.filter((r) => r !== c.label).slice(0, 4)); toast({ title: c.label }); } });
mount.append(Button({ label: "Find a component", variant: "outline", onClick: () => palette.open() }), palette);` },
  ],
  RichTextEditor: [
    { title: "Write, then export", text: "The same document as HTML (sanitised), Markdown or plain text.",
      code: `const editor = RichTextEditor({ label: "Release notes", showCount: true,
  defaultValue: "<h2>Version 2.4</h2><p>Tables now keep their <strong>column widths</strong>.</p><ul><li><p>Faster paste</p></li><li><p>Fewer reflows</p></li></ul>" });
const out = h("pre", { style: "white-space:pre-wrap;margin:0;font:12px/1.5 var(--vui-font-mono)" });
mount.append(editor, ButtonGroup({ label: "Export", children: [
  Button({ label: "Markdown", variant: "outline", size: "sm", onClick: () => { out.textContent = editor.getMarkdown(); } }),
  Button({ label: "HTML", variant: "outline", size: "sm", onClick: () => { out.textContent = editor.getValue(); } }),
  Button({ label: "Text", variant: "outline", size: "sm", onClick: () => { out.textContent = editor.getText(); } }),
] }), out);` },
    { title: "Read-only output", text: "Saved HTML shown with the same typography, wrapped in .vui-rich; or the editor itself, locked.",
      code: `mount.append(RichTextEditor({ label: "Published", readOnly: true, toolbar: false,
  defaultValue: "<h3>Shipping policy</h3><p>Orders leave within <em>two working days</em>.</p><blockquote><p>Returns are free for 30 days.</p></blockquote>" }));` },
  ],
  CodeEditor: [
    { title: "Completions for your own words", text: "completions gets the word being typed; return labels, or labels with the text to insert.",
      code: `const tables = ["orders", "order_items", "customers", "products"];
mount.append(CodeEditor({ label: "Query", language: "sql", height: "12rem", suggestOnType: true, defaultValue: "SELECT *\\nFROM ord",
  completions: ({ prefix }) => tables.filter((t) => t.startsWith(prefix.toLowerCase())).map((t) => ({ label: t, insert: t })) }));` },
    { title: "Settings next to the code", text: "Switch language and wrapping from outside; the editor keeps the text and the caret.",
      code: `const code = CodeEditor({ label: "Snippet", language: "json", height: "10rem", defaultValue: '{\\n  "name": "vanilla-ui",\\n  "private": true\\n}' });
mount.append(
  SegmentedControl({ label: "Language", size: "sm", defaultValue: "json", options: [{ value: "json", label: "JSON" }, { value: "javascript", label: "JavaScript" }, { value: "css", label: "CSS" }], onChange: (id) => code.setLanguage(id) }),
  Switch({ label: "Wrap lines", size: "sm", onChange: (on) => code.setWrap(on) }),
  code,
);` },
  ],
  Terminal: [
    { title: "Commands with tables and progress", text: "run gets args, flags and helpers; print tables, show progress, and stop on Ctrl+C through the signal.",
      code: `mount.append(Terminal({ title: "ops", height: "16rem", welcome: "Try: status, sync --dry-run, help", commands: {
  status: { description: "Service health", run: ({ table }) => table([{ service: "api", state: "up", p95: "84 ms" }, { service: "worker", state: "up", p95: "210 ms" }]) },
  sync: { description: "Sync the catalogue", usage: "sync [--dry-run]", run: async ({ flags, progress, signal, writeLine }) => {
    for (let i = 1; i <= 5 && !signal.aborted; i++) { progress(i / 5, "batch " + i + "/5"); await new Promise((done) => setTimeout(done, 250)); }
    writeLine(flags["dry-run"] ? "Dry run: nothing written." : "Synced 5 batches.");
  } },
} }));` },
  ],
  VideoPlayer: [
    { title: "Chapters and captions", text: "Chapters mark the timeline and open from the menu; captions come from a track.",
      code: `const captions = "data:text/vtt;charset=utf-8," + encodeURIComponent("WEBVTT\\n\\n00:00.000 --> 00:01.500\\nColour bars.\\n\\n00:01.500 --> 00:03.000\\nThe end.");
mount.append(VideoPlayer({ label: "Lesson", title: "Test pattern", src: sample.video, tracks: [{ src: captions, srclang: "en", label: "English", kind: "captions", default: true }],
  chapters: [{ time: 0, label: "Intro" }, { time: 1.5, label: "Second half" }], rates: [0.75, 1, 1.5, 2] }));` },
  ],
  ThemeSwitcher: [
    { title: "In a header", text: "Icon-only buttons for light, dark and system, with the other themes in a compact menu.",
      code: `mount.append(h("header", { style: "display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.5rem .75rem;border:1px solid var(--vui-border);border-radius:var(--vui-radius-md)" },
  h("strong", {}, "Acme"), ThemeSwitcher({ label: "Theme", iconOnly: true, maxButtons: 3, showTransitions: false, transition: "circle" })));` },
    { title: "Only some themes", text: "List the themes you ship; the switcher shows those and nothing else.",
      code: `mount.append(ThemeSwitcher({ label: "Appearance", themes: ["light", "dark", "system"], showTransitions: false }));` },
  ],
  AppShell: [
    { title: "A small admin screen", text: "Header, navigation and content in one frame; on narrow screens the sidebar becomes a drawer.",
      code: `const nav = Sidebar({ label: "Admin", current: "Users", mobile: false, items: [{ label: "Dashboard", icon: "layout-dashboard" }, { label: "Users", icon: "users", badge: "12" }, { label: "Billing", icon: "file" }] });
const shell = AppShell({ sidebarLabel: "Admin sections", header: h("strong", {}, "Acme admin"), sidebar: nav,
  main: Card({ title: "Users", description: "12 people have access.", children: Button({ label: "Invite", size: "sm", iconStart: "plus" }) }) });
mount.append(h("div", { style: "height:20rem;border:1px solid var(--vui-border);border-radius:var(--vui-radius-md);overflow:hidden" }, shell));` },
  ],
};
