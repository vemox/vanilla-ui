/*
 * More live examples for the component pages: one or more per component, each a complete task. They run in the same scope
 * as the other examples (the library, `mount`, `h`, `toast`, `sample`), are type-checked by scripts/check-types.mjs, and
 * the browser tests (tests/e2e) drive them, so a change here can break a test: run `npm run test:e2e`.
 * Classes that start with `ex-` are layout helpers for these examples, styled in site/app/site.css.
 */
export const EXAMPLES = {
  Accordion: [
    { title: "FAQ (single)", code: `mount.append(Accordion({ items: [
  { id: "ship", title: "How long does shipping take?", content: "Two to four working days." },
  { id: "ret", title: "Can I return an item?", content: "Yes, within 30 days." },
  { id: "gift", title: "Gift cards (unavailable)", content: "Coming soon.", disabled: true },
], defaultValue: ["ship"] }));` },
    { title: "Several open at once", code: `mount.append(Accordion({ type: "multiple", items: [
  { id: "a", title: "Section A", content: "Alpha" }, { id: "b", title: "Section B", content: "Bravo" }, { id: "c", title: "Section C", content: "Charlie" },
], defaultValue: ["a", "b"] }));` },
  ],
  Alert: [
    { title: "Alerts", code: `mount.append(
  Alert({ variant: "info", title: "Heads up", description: "A new version is available." }),
  Alert({ variant: "error", title: "Upload failed", description: "Try again.", dismissible: true }),
);` },
  ],
  AlertDialog: [
    { title: "Confirm before deleting", code: `const result = h("p", { class: "ex-output", "aria-live": "polite" }, "No decision yet.");
mount.append(Button({ label: "Delete project", variant: "destructive", onClick: async () => {
  const ok = await confirm({ title: "Delete this project?", description: "This cannot be undone.", confirmLabel: "Delete", destructive: true });
  result.textContent = ok ? "Deleted." : "Kept.";
} }), result);` },
  ],
  AnimatedNumber: [
    { title: "Animated number", code: `const total = AnimatedNumber({ value: 12840, from: 0, label: "Revenue", locale: "en-US", format: { style: "currency", currency: "USD", maximumFractionDigits: 0 } });
total.classList.add("ex-big");
mount.append(total, Button({ label: "Add a sale", variant: "outline", onClick: () => total.setValue(total.getValue() + 1250) }));` },
  ],
  AppBar: [
    { title: "App bar and action bar", code: `mount.append(AppBar({ title: "Inbox", sticky: false, onNavigation: () => toast({ title: "Navigation" }), actions: [{ label: "Search", icon: "search", onSelect: () => toast({ title: "Search" }) }, { label: "Refresh", icon: "refresh", onSelect: () => toast({ title: "Refresh" }) }] }),
  ActionBar({ label: "Document", actions: [{ label: "Share", icon: "send", onSelect: () => toast({ title: "Share" }) }, { label: "Download", icon: "download", onSelect: () => {} }, { label: "Delete", icon: "trash", onSelect: () => {} }] }));` },
  ],
  AppIcon: [
    { title: "Icons", code: `mount.append(h("p", {}, AppIcon({ name: "home", label: "Home" }), " ", AppIcon({ name: "settings", label: "Settings" }), " ", AppIcon({ name: "trash", label: "Delete" })));` },
  ],
  AppShell: [
    { title: "App shell", code: `mount.append(AppShell({ header: h("strong", {}, "Acme"), sidebarLabel: "Sections", sidebar: h("nav", { "aria-label": "Sections of the app" }, h("a", { href: "#/shell-masonry" }, "Overview")), main: h("p", {}, "Main area of the application.") }));` },
  ],
  AsyncButton: [
    { title: "Async button", code: `const wait = () => new Promise((done) => setTimeout(done, 1200));
mount.append(AsyncButton({ label: "Save changes", action: wait }), AsyncButton({ label: "Sync (fails)", variant: "outline", action: () => wait().then(() => { throw new Error("offline"); }) }));` },
  ],
  AudioPlayer: [
    { title: "Player", code: `mount.append(AudioPlayer({ label: "Album", editing: true, tracks: [
  { title: "First tide", artist: "The Tides", src: sample.audio, peaks: sample.peaks, chapters: [{ time: 1, label: "Chorus" }] },
  { title: "Second tide", artist: "The Tides", src: sample.audio },
] }));` },
  ],
  Avatar: [
    { title: "Avatars and tags", code: `mount.append(Avatar({ name: "Ada Lovelace" }), AvatarGroup({ max: 3, people: ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Edsger Dijkstra", "Barbara Liskov"].map((name) => ({ name })) }),
  Tag({ label: "design" }), Tag({ label: "removable", onRemove: () => {} }));` },
  ],
  BackToTop: [
    { title: "Back to top", code: `const box = h("div", { class: "ex-scroll", tabindex: "0", role: "region", "aria-label": "Long text" }, ...Array.from({ length: 30 }, (_, i) => h("p", {}, "Paragraph " + (i + 1))));
mount.append(box, BackToTop({ target: box, threshold: 80, fixed: false }));` },
  ],
  Badge: [
    { title: "Badges, status, spinner and progress", code: `mount.append(
  Badge({ label: "Success", variant: "success", dot: true }), Badge({ label: "Warning", variant: "warning" }),
  StatusIndicator({ status: "success", label: "Online" }), Spinner({ label: "Loading data" }),
  ProgressBar({ label: "Export", value: 60, showValue: true }), ProgressBar({ label: "Working" }),
);` },
  ],
  Banner: [
    { title: "Banners", code: `mount.append(Banner({ message: "Scheduled maintenance on Sunday at 02:00.", action: { label: "Details", onClick: () => {} } }), Banner({ variant: "warning", message: "Your trial ends in 3 days.", label: "Trial notice" }));` },
  ],
  Beacon: [
    { title: "Marks and consent", code: `const consent = ConsentBanner({ storageKey: "ex-consent", categories: [{ id: "necessary", label: "Necessary", required: true }, { id: "analytics", label: "Analytics" }] });
consent.reset();
const guard = UnsavedGuard({});
mount.append(SearchHighlight({ text: "Café opening hours change for the holidays.", query: "cafe hours" }), Beacon({ label: "New" }), Input({ label: "Draft", onInput: () => guard.markDirty() }), guard, consent);` },
  ],
  BorderTrace: [
    { title: "Border trace", code: `mount.append(BorderTrace({ glow: true, duration: 3600, children: h("div", { style: { padding: "20px 24px" } }, "Build #482 running") }));` },
  ],
  BottomNavigation: [
    { title: "Bottom navigation", code: `mount.append(BottomNavigation({ items: [{ id: "home", label: "Home", icon: "home" }, { id: "inbox", label: "Inbox", icon: "mail", badge: 3 }, { id: "me", label: "Profile", icon: "user" }] }));` },
  ],
  BottomSheet: [
    { title: "Bottom sheet", code: `const sheet = BottomSheet({ title: "Share", children: h("p", {}, "Drag the handle down, or press Escape.") });
mount.append(Button({ label: "Open sheet", onClick: () => sheet.open() }), sheet);` },
  ],
  Breadcrumbs: [
    { title: "Breadcrumbs", code: `mount.append(Breadcrumbs({ maxItems: 3, items: ["Home", "Products", "Audio", "Headphones", "Model X"].map((label) => ({ label, href: "#/wayfinding" })) }));` },
  ],
  Button: [
    { title: "Variants", code: `for (const variant of ["primary", "secondary", "outline", "ghost", "subtle", "destructive"]) {
  mount.append(Button({ label: variant, variant }));
}` },
    { title: "Loading action", code: `const save = Button({
  label: "Save changes",
  onClick: async () => {
    save.setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1200)); // your request here
    save.setLoading(false);
  },
});
mount.append(save);` },
  ],
  Calendar: [
    { title: "Inline calendar (single and range)", code: `mount.style.alignItems = "flex-start";
mount.append(
  Calendar({ label: "Pick a day", showToday: true, onChange: (iso) => toast({ title: iso, duration: 2000 }) }),
  Calendar({ label: "Pick a range", mode: "range", captionLayout: "dropdown", min: "2024-01-01", max: "2030-12-31", onChange: (range) => console.log(range) }),
);` },
  ],
  Card: [
    { title: "Card", code: `mount.append(Card({
  title: "Team plan", description: "For growing teams.",
  children: h("p", {}, "Unlimited projects and shared workspaces."),
  footer: Button({ label: "Upgrade", size: "sm" }),
}));` },
  ],
  CardStack: [
    { title: "Card stack", code: `mount.append(CardStack({ label: "Tips", cards: ["Install from the tarball.", "Import one component.", "Theme with tokens.", "Ship it."] }));` },
  ],
  Carousel: [
    { title: "Carousel", code: `mount.append(Carousel({ label: "Highlights", slides: ["Fast to load", "Works by keyboard", "Themeable"].map((text) => h("p", { class: "ex-slide" }, text)) }));` },
  ],
  ChatThread: [
    { title: "Chat", code: `const chat = ChatThread({ label: "Support chat", messages: [{ author: "Sam", text: "Hi, how can I help?", time: "2026-03-04T09:30" }], onSend: (text) => chat.addMessage({ author: "You", text, own: true }) });
mount.append(chat);` },
  ],
  Checkbox: [
    { title: "Checkbox and Switch", code: `mount.append(
  Checkbox({ label: "Subscribe to updates", description: "At most one email a month." }),
  Checkbox({ label: "Select all", indeterminate: true }),
  Switch({ label: "Enable notifications", defaultChecked: true, onChange: (on) => console.log(on) }),
  Switch({ label: "Disabled", disabled: true }),
);` },
  ],
  CheckboxGroup: [
    { title: "Checkbox group", code: `mount.append(CheckboxGroup({ label: "Notify me by (up to 2)", maxSelected: 2, options: [{ value: "email", label: "Email", description: "Daily digest" }, { value: "sms", label: "SMS" }, { value: "push", label: "Push" }] }));` },
  ],
  ChipGroup: [
    { title: "Chip group", code: `mount.append(ChipGroup({ label: "Filter by status", defaultValue: ["open"], options: ["Open", "Merged", "Closed", "Draft"].map((label) => ({ value: label.toLowerCase(), label })) }));` },
  ],
  Coachmark: [
    { title: "Coachmark and hotspot", code: `const target = Button({ label: "Export", variant: "outline" });
const coach = Coachmark({ id: "ex-coach", target, title: "Export is here", body: "Download any table as CSV.", storageKey: "ex-coach" });
coach.reset();
mount.append(target, coach, Hotspot({ src: sample.tiles[3].src, alt: "A generated landscape tile", ratio: "16 / 9", spots: [{ x: 22, y: 40, label: "Ridge", content: "The highest point." }, { x: 70, y: 65, label: "Valley", content: "Where the river runs." }] }));` },
  ],
  CodeBlock: [
    { title: "Code, image and notification", code: `const picture = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#0f766e"/><circle cx="240" cy="60" r="28" fill="#fde68a"/><path d="M0 180L90 80l70 70 50-40 110 70z" fill="#134e4a"/></svg>');
mount.append(
  CodeBlock({ language: "js", code: "import { Button } from '@vemox/vanilla-ui';\\ndocument.body.append(Button({ label: 'Hi' }));" }),
  LightboxImage({ src: picture, alt: "Illustrated mountain at sunrise", caption: "Click to enlarge" }),
  NotificationItem({ title: "Build finished", message: "All checks passed.", time: "2026-01-15T09:30:00Z", unread: true, onDismiss: () => {} }),
);` },
    { title: "Code block", code: `mount.append(CodeBlock({ language: "typescript", lineNumbers: true, highlightLines: [3],
  code: "type User = { id: number; name: string };\\n\\nexport const greet = (user: User) => 'Hello, ' + user.name + '!';" }));` },
  ],
  CodeEditor: [
    { title: "Editor", code: `const code = [
  'use std::collections::HashMap;',
  '',
  '/// Count how often every word occurs.',
  'pub fn count(text: &str) -> HashMap<&str, usize> {',
  '    let mut seen = HashMap::new();',
  '    for word in text.split_whitespace() {',
  '        *seen.entry(word).or_insert(0) += 1;',
  '    }',
  '    seen',
  '}',
  '',
  'fn main() {',
  '    println!("{:?}", count("a b a"));',
  '}',
].join('\\n');
const out = h("p", { class: "ex-output" }, "Unchanged");
mount.append(CodeEditor({ label: "Source", language: "rust", defaultValue: code, height: "20rem",
  onChange: (value) => { out.textContent = value.split('\\n').length + " lines, " + value.length + " characters"; } }), out);` },
    { title: "Large file and minimap", code: `const lines = Array.from({ length: 5000 }, (_, i) => i % 6 === 0 ? 'func handler' + i + '(w http.ResponseWriter) {' : i % 6 === 5 ? '}' : '\\tfmt.Fprintf(w, "row %d", ' + i + ') // line ' + (i + 1));
mount.append(CodeEditor({ label: "Server", language: "go", defaultValue: lines.join('\\n'), minimap: true, height: "18rem", highlightLines: [2, "4-5"] }));` },
  ],
  ColorInput: [
    { title: "Colour input with presets", code: `mount.append(ColorInput({ label: "Brand colour", name: "brand", defaultValue: "#4f46e5", presets: ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"], onChange: (value) => console.log(value) }));` },
  ],
  ColorSwatchPicker: [
    { title: "Colour swatches", code: `mount.append(ColorSwatchPicker({ label: "Accent colour", defaultValue: "#2563eb", options: [{ value: "#2563eb", label: "Blue" }, { value: "#15803d", label: "Green" }, { value: "#b91c1c", label: "Red" }, { value: "#7c3aed", label: "Violet" }] }));` },
  ],
  Combobox: [
    { title: "Combobox", code: `mount.append(Combobox({ label: "Country", name: "country", placeholder: "Type to search", options: ["Austria", "Belgium", "France", "Germany", "Italy", "Spain", "Switzerland"].map((label) => ({ value: label.toLowerCase(), label })) }));` },
    { title: "Async options", code: `const cities = ["Berlin", "Bern", "Bonn", "Bremen", "Hamburg", "Vienna"];
mount.append(Combobox({ label: "City", placeholder: "Search cities", loadOptions: (query, { signal }) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => resolve(cities.filter((c) => c.toLowerCase().includes(query.toLowerCase())).map((c) => ({ value: c, label: c }))), 300); // your request here
  signal.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); });
}) }));` },
  ],
  CommandPalette: [
    { title: "Palette", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "No command yet.");
const run = (name) => () => { out.textContent = "Ran: " + name; };
const palette = CommandPalette({ commands: [
  { label: "New document", group: "File", hint: "N", run: run("New document") },
  { label: "Export as PDF", group: "File", run: run("Export") },
  { label: "Toggle dark mode", group: "View", keywords: "theme night", run: run("Dark mode") },
  { label: "Delete everything", group: "View", disabled: true },
] });
mount.append(palette, Button({ label: "Open commands (Ctrl+K)", variant: "outline", onClick: () => palette.open() }), out);` },
  ],
  CommentThread: [
    { title: "Thread", code: `mount.append(CommentThread({ label: "Discussion", comments: [{ id: "1", author: "Ana Ortiz", text: "Static country table first?", time: Date.now() - 3600000, replies: [{ id: "2", author: "Ben Okafor", text: "Yes, ship it.", time: Date.now() - 1800000 }] }] }),
  ReactionBar({ reactions: [{ emoji: "👍", name: "thumbs up", count: 3, mine: true }, { emoji: "🎉", name: "party popper", count: 1 }] }),
  ReadReceipt({ status: "read", readers: ["Ana", "Ben", "Chen"] }));` },
  ],
  CompareSlider: [
    { title: "Compare", code: `const panel = (className, text) => h("div", { class: className }, text);
mount.append(CompareSlider({ label: "Old and new design", before: panel("ex-before", "Old"), after: panel("ex-after", "New") }));` },
  ],
  ConfirmField: [
    { title: "Confirm and address", code: `mount.append(ConfirmField({ phrase: "delete acme", actionLabel: "Delete project", onConfirm: () => toast({ title: "Deleted" }) }),
  AddressFields({ legend: "Shipping address", defaultValue: { country: "DE" } }), CountrySelect({ label: "Country of residence", priority: ["DE", "AT", "CH"] }));` },
  ],
  ConfirmPopover: [
    { title: "Confirm popover", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" });
mount.append(ConfirmPopover({ trigger: Button({ label: "Delete draft", variant: "outline" }), message: "Delete this draft?", confirmLabel: "Delete", destructive: true, onConfirm: () => { out.textContent = "Deleted."; } }), out);` },
  ],
  ContextMenu: [
    { title: "Context menu", code: `const area = h("div", { class: "ex-context", tabindex: "0", role: "group", "aria-label": "File area (press the Menu key or Shift+F10 for actions)" }, "Right-click here, or focus and press the Menu key");
mount.append(ContextMenu({ target: area, label: "File actions", items: [{ id: "open", label: "Open" }, { id: "rename", label: "Rename" }, { type: "separator" }, { id: "delete", label: "Delete", destructive: true }] }));` },
  ],
  CookieNotice: [
    { title: "Notices", code: `const notice = CookieNotice({ position: "inline", storageKey: "ex-cookie" });
notice.reset();
const card = Announcement({ id: "ex-1", title: "Saved views are here", items: ["Save any filter as a view"], storageKey: "ex-ann" });
card.reset();
mount.append(notice, card);` },
  ],
  CopyButton: [
    { title: "Copy button", code: `mount.append(CopyButton({ text: "npm run build", label: "Copy command" }));` },
  ],
  Countdown: [
    { title: "Countdown", code: `const count = Countdown({ seconds: 90, label: "Code expires in" });
mount.append(count, Button({ label: "Restart", variant: "outline", size: "sm", onClick: () => count.restart() }));` },
  ],
  CreditCardInput: [
    { title: "Credit card", code: `const out = h("p", { class: "ex-output" }, "brand: unknown");
const card = CreditCardInput({ label: "Card", onChange: () => { out.textContent = "brand: " + card.getBrand(); } });
mount.append(card, out);` },
  ],
  CurrencyInput: [
    { title: "Currency", code: `mount.append(CurrencyInput({ label: "Price", currency: "EUR", locale: "de-DE", defaultValue: 1234.5 }));` },
  ],
  DataInspector: [
    { title: "Data", code: `mount.append(DataInspector({ label: "Response", editable: true, data: { service: "api", replicas: 3, healthy: true, tags: ["eu"] } }));` },
  ],
  DataTable: [
    { title: "Client-side table with selection", code: `const cities = ["Berlin", "London", "Paris", "Madrid", "Rome"];
const rows = Array.from({ length: 87 }, (_, i) => ({ id: i + 1, name: "Person " + String(i + 1).padStart(2, "0"), city: cities[i % 5], age: 20 + ((i * 7) % 30), joined: new Date(2021, 0, 1 + i) }));
mount.append(DataTable({
  label: "People", rows, selectable: "multiple", getRowLabel: (row) => row.name,
  columns: [
    { key: "name", header: "Name", sortable: true },
    { key: "city", header: "City", sortable: true },
    { key: "age", header: "Age", sortable: true, align: "end" },
    { key: "joined", header: "Joined", sortable: true },
  ],
}));` },
    { title: "Server-side table (simulated)", code: `const all = Array.from({ length: 240 }, (_, i) => ({ id: i + 1, title: "Ticket " + (i + 1), status: ["open", "closed", "pending"][i % 3], priority: (i * 5) % 9 }));
const table = DataTable({ label: "Tickets", mode: "server", rows: [], total: 0, loading: true, pageSizeOptions: [10, 25], columns: [{ key: "title", header: "Title", sortable: true }, { key: "status", header: "Status", sortable: true }, { key: "priority", header: "Priority", sortable: true, align: "end" }],
  onStateChange: (state) => load(state) });
let token = 0;
async function load(state) {
  const mine = ++token; // ignore responses that arrive after a newer request
  table.update({ loading: true, error: null });
  await new Promise((resolve) => setTimeout(resolve, 600)); // your fetch here
  if (mine !== token) return;
  let found = all.filter((r) => !state.query || r.title.toLowerCase().includes(state.query.toLowerCase()));
  if (state.sort) found = tableModel.sortRows(found, [{ key: "title" }, { key: "status" }, { key: "priority" }], state.sort);
  const start = (state.page - 1) * state.pageSize;
  table.update({ rows: found.slice(start, start + state.pageSize), total: found.length, loading: false });
}
load(table.getState());
mount.append(table);` },
    { title: "Empty, loading and error states", code: `const table = DataTable({ label: "New orders", rows: [], emptyMessage: "No orders yet.", columns: [{ key: "id", header: "Order" }, { key: "total", header: "Total", align: "end" }] });
mount.append(
  Button({ label: "Show loading", variant: "outline", onClick: () => table.update({ loading: true, error: null }) }),
  Button({ label: "Show error", variant: "outline", onClick: () => table.update({ loading: false, error: "Could not load orders.", onRetry: () => table.update({ error: null, rows: [{ id: "A-1001", total: "$42.00" }] }) }) }),
  Button({ label: "Reset", variant: "ghost", onClick: () => table.update({ loading: false, error: null, rows: [] }) }),
  table,
);` },
    { title: "Filters, bulk and row actions", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "No action yet.");
const table = DataTable({
  label: "Order actions", selectable: "multiple", maxHeight: "18rem", pageSizeOptions: [25, 50],
  columns: [{ key: "ref", header: "Order", filter: { type: "text" } }, { key: "status", header: "Status", filter: { type: "select" } }, { key: "total", header: "Total", align: "end", sortable: true }],
  rows: Array.from({ length: 25 }, (_, i) => ({ id: i + 1, ref: "A-" + (100 + i), status: ["Open", "Paid", "Sent"][i % 3], total: 20 + i * 3 })),
  bulkActions: [{ label: "Archive", onClick: (ids) => { out.textContent = "Archive " + ids.join(", "); } }],
  rowActions: (row) => [{ label: "Open " + row.ref, onSelect: () => { out.textContent = "Opened " + row.ref; } }],
});
mount.append(table, out);` },
    { title: "Drag rows and columns", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "Order: not changed yet.");
const table = DataTable({
  label: "Release checklist", selectable: "multiple", reorderable: true, resizableColumns: true, reorderableColumns: true, contextMenu: true, densityToggle: true,
  storageKey: "ex-release-table", pageSizeOptions: [10, 25],
  getRowLabel: (row) => row.task,
  columns: [
    { key: "task", header: "Task", sortable: true, pinned: "start", minWidth: 160 },
    { key: "owner", header: "Owner", sortable: true, editable: true, description: "Who is responsible" },
    { key: "state", header: "State", editable: true, editor: "select", options: [{ value: "Open", label: "Open" }, { value: "Done", label: "Done" }] },
    { key: "hours", header: "Hours", align: "end", sortable: true, editable: true, editor: "number" },
  ],
  rows: ["Write changelog", "Tag the build", "Run browser tests", "Update the docs", "Announce"].map((task, i) => ({ id: i + 1, task, owner: ["Ada", "Grace", "Linus", "Barbara", "Alan"][i], state: i < 2 ? "Done" : "Open", hours: (i + 1) * 2 })),
  onRowOrderChange: (order) => { out.textContent = "Order: " + order.join(", "); },
});
mount.append(table, out);` },
    { title: "Multi-sort, operators and export", code: `const rows = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, item: "Order " + (1000 + i), region: ["North", "South", "West"][i % 3], amount: 40 + ((i * 37) % 900), placed: "2026-" + String(1 + (i % 12)).padStart(2, "0") + "-15" }));
mount.append(DataTable({
  label: "Orders", rows, multiSort: true, exportable: true, selectable: "multiple", striped: true, contextMenu: true,
  renderDetail: (row) => h("p", {}, row.item + " was placed on " + row.placed + " in the " + row.region + " region."),
  columns: [
    { key: "item", header: "Order", sortable: true, filter: { type: "text", operators: ["contains", "startsWith", "endsWith"] } },
    { key: "region", header: "Region", sortable: true, filter: { type: "select" } },
    { key: "amount", header: "Amount", sortable: true, align: "end", filter: { type: "number" } },
    { key: "placed", header: "Placed", sortable: true, filter: { type: "date" } },
  ],
}));` },
    { title: "Grouped rows", code: `mount.append(DataTable({
  label: "Team by city", groupBy: "city", pageSizeOptions: [25], searchable: false,
  columns: [{ key: "name", header: "Name", sortable: true }, { key: "city", header: "City" }, { key: "role", header: "Role" }],
  rows: [["Ada", "London", "Engineer"], ["Grace", "New York", "Admiral"], ["Alan", "London", "Researcher"], ["Barbara", "New York", "Professor"], ["Linus", "Portland", "Maintainer"]].map(([name, city, role], i) => ({ id: i, name, city, role })),
}));` },
    { title: "100,000 rows, virtualised", code: `const rows = Array.from({ length: 100000 }, (_, i) => ({ id: i + 1, name: "Event " + (i + 1), value: (i * 7919) % 100003 }));
mount.append(DataTable({ label: "Events", rows, virtual: { rowHeight: 40 }, maxHeight: "20rem", contextMenu: true,
  columns: [{ key: "id", header: "#", align: "end", sortable: true, width: "6rem" }, { key: "name", header: "Name", sortable: true }, { key: "value", header: "Value", align: "end", sortable: true }] }));` },
    { title: "All four", code: `const teams = ["Design", "Platform", "Sales"];
const rows = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, name: "Person " + (i + 1), team: teams[i % 3], hours: 20 + ((i * 7) % 23), rate: 60 + ((i * 11) % 45), city: ["Lisbon", "Lagos", "Taipei", "Austin"][i % 4] }));
rows.unshift({ id: 0, name: "You", team: "Design", hours: 38, rate: 90, city: "Berlin" });
mount.append(DataTable({ label: "Timesheet", rows, maxHeight: "24rem", cellNavigation: true, resizableColumns: true, selectable: "multiple",
  pinnedRows: { top: [0] },
  columns: [
    { key: "name", header: "Person", sortable: true },
    { header: "Work", columns: [{ key: "team", header: "Team" }, { key: "hours", header: "Hours", align: "end", sortable: true, aggregate: "sum", editable: true, editor: "number" }] },
    { header: "Money", columns: [{ key: "rate", header: "Rate", align: "end", aggregate: "avg" }] },
    { key: "city", header: "City" },
  ] }));` },
    { title: "Grouped rows with totals", code: `const rows = [
  { id: 1, name: "Ana", team: "Design", hours: 30 }, { id: 2, name: "Ben", team: "Platform", hours: 42 },
  { id: 3, name: "Chen", team: "Platform", hours: null }, { id: 4, name: "Eli", team: "Design", hours: 25 },
];
mount.append(DataTable({ label: "By team", rows, groupBy: "team", searchable: false, columnToggle: false,
  columns: [{ key: "name", header: "Name" }, { key: "team", header: "Team" }, { key: "hours", header: "Hours", align: "end", aggregate: "sum" }] }));` },
  ],
  DateInput: [
    { title: "Date and time", code: `mount.append(
  DateInput({ label: "Birthday", name: "dob", max: "2026-10-29", description: "Native date control." }),
  TimeInput({ label: "Alarm", defaultValue: "07:30" }),
);` },
  ],
  DatePicker: [
    { title: "Date picker with limits", code: `mount.append(DatePicker({
  label: "Departure", name: "departure", required: true, min: "2026-11-01", max: "2027-03-31",
  description: "Fridays are unavailable.", isDateDisabled: (date) => calendarModel.dayOfWeek(date) === 5,
  onChange: (iso) => toast({ title: "Selected " + iso, duration: 2000 }),
}));` },
  ],
  DateRangePicker: [
    { title: "Date range picker", code: `const stay = DateRangePicker({ label: "Stay", name: "stay", min: "2026-11-01", minLength: 2, maxLength: 14, description: "2 to 14 nights.", onChange: (range) => console.log(range) });
mount.append(stay, Button({ label: "Validate", variant: "outline", onClick: () => stay.validate() }));` },
  ],
  DateTimeInput: [
    { title: "Native date, time and date-time inputs", code: `mount.append(
  DateInput({ label: "Birthday", name: "dob", max: "2026-10-29" }),
  TimeInput({ label: "Alarm", name: "alarm", defaultValue: "07:30" }),
  DateTimeInput({ label: "Appointment", name: "appt", min: "2026-11-01T09:00" }),
);` },
  ],
  DateTimePicker: [
    { title: "Date and time", code: `mount.append(DateTimePicker({ label: "Start", defaultValue: "2026-03-04T09:30" }));` },
  ],
  DiffViewer: [
    { title: "Diff viewer", code: `mount.append(DiffViewer({ label: "config changes", before: "port = 80\\nhost = local\\ndebug = true", after: "port = 8080\\nhost = local\\nlog = info" }));` },
  ],
  Direction: [
    { title: "Right to left", code: `mount.append(Direction({ dir: "rtl", lang: "ar", children: [
  InputGroup({ label: "الموقع", leading: "https://", trailing: ".com" }),
  Spacer({ size: "1rem" }),
  ResizablePanels({ height: "6rem", panels: [{ label: "أ", content: "أ" }, { label: "ب", content: "ب" }, { label: "ج", content: "ج" }] }),
  Item({ title: "الإعدادات", description: "صفحة الإعدادات", media: FeaturedIcon({ name: "settings", size: "sm" }), trailing: "٣" }),
] }));` },
  ],
  DisplayMenu: [
    { title: "Menus", code: `mount.append(ColumnVisibility({ columns: [{ key: "name", label: "Name", locked: true }, { key: "email", label: "Email" }, { key: "role", label: "Role" }] }),
  DisplayMenu({ groupOptions: [{ value: "status", label: "Status" }, { value: "none", label: "No grouping" }], orderOptions: [{ value: "priority", label: "Priority" }], properties: [{ value: "id", label: "ID" }, { value: "due", label: "Due date" }] }));` },
  ],
  Dock: [
    { title: "Dock", code: `mount.append(Dock({ label: "Workspace", current: "home", items: [["home", "Home"], ["search", "Search"], ["folder", "Files"], ["settings", "Settings"]].map(([id, label]) => ({ id, label, icon: AppIcon({ name: id }) })) }));` },
  ],
  Drawer: [
    { title: "Drawer", code: `const drawer = Drawer({ title: "Filters", children: Checkbox({ label: "In stock only" }), footer: Button({ label: "Done", onClick: () => drawer.close() }) });
mount.append(drawer, Button({ label: "Open drawer", variant: "outline", onClick: () => drawer.open() }));` },
  ],
  DropdownMenu: [
    { title: "Dropdown menu", code: `const output = h("p", { class: "ex-output", "aria-live": "polite" }, "Nothing selected.");
mount.append(DropdownMenu({
  trigger: Button({ label: "Actions", variant: "outline" }),
  items: [
    { id: "edit", label: "Edit", shortcut: "E" },
    { id: "copy", label: "Copy link", disabled: true },
    { type: "separator" },
    { type: "label", label: "Danger zone" },
    { id: "delete", label: "Delete", destructive: true },
  ],
  onSelect: (item) => { output.textContent = "Selected: " + item.label; },
}), output);` },
    { title: "Submenus and choices", code: `mount.append(DropdownMenu({ trigger: Button({ label: "View options", variant: "outline" }), items: [{ type: "checkbox", label: "Show grid", checked: true }, { type: "separator" }, { type: "radio", group: "sort", label: "Sort by name", checked: true }, { type: "radio", group: "sort", label: "Sort by date" }, { type: "separator" }, { label: "Share", items: [{ label: "Email" }, { label: "Copy link" }] }] }));` },
  ],
  DurationInput: [
    { title: "Duration", code: `mount.append(DurationInput({ label: "Meeting length", defaultValue: 90 }));` },
  ],
  EmojiPicker: [
    { title: "Emoji", code: `const out = Text({ size: "lg", children: "Pick one" });
mount.append(EmojiPicker({ onSelect: (e) => out.update({ children: e.char + " " + e.name }) }), out);` },
  ],
  EmptySearch: [
    { title: "Footer and search", code: `const hint = ShortcutHint({ keys: "/", action: "to search", storageKey: "ex-hint" });
hint.reset();
mount.append(hint, EmptySearch({ query: "invioce", suggestions: ["invoice"], onClear: () => {} }), LegalLinks({ owner: "Acme GmbH", since: 2019, links: [{ label: "Privacy", href: "#/everyday-community" }] }));` },
  ],
  EmptyState: [
    { title: "States", code: `mount.append(
  Skeleton({ lines: 3 }),
  EmptyState({ title: "No projects yet", description: "Create one to get started.", action: Button({ label: "New project", size: "sm" }) }),
  ErrorState({ title: "Could not load", description: "Check your connection.", action: Button({ label: "Retry", size: "sm", variant: "outline" }) }),
  SuccessState({ title: "Saved", description: "Your changes are live." }),
);` },
  ],
  EnvironmentVariableEditor: [
    { title: "Environment", code: `mount.append(EnvironmentVariableEditor({ label: "Environment", variables: [{ key: "NODE_ENV", value: "production" }, { key: "API_TOKEN", value: "example" }] }));` },
  ],
  ErrorSummary: [
    { title: "Sections with summary", code: `const summary = ErrorSummary();
const form = h("form", { novalidate: true, class: "ex-stack" });
const name = Input({ label: "Name", required: true });
const email = Input({ label: "Email", type: "email", required: true });
form.append(summary, FormSection({ title: "Account", description: "Used to sign in.", children: [name, email] }), Button({ label: "Create account", type: "submit" }));
form.addEventListener("submit", (event) => { event.preventDefault(); summary.show(validateForm(form).invalid); });
mount.append(form);` },
  ],
  FavoriteButton: [
    { title: "Favourite", code: `mount.append(FavoriteButton({ label: "Favourite", count: 24 }), FavoriteButton({ label: "Save for later" }));` },
  ],
  FeaturedIcon: [
    { title: "Featured icons", code: `const row = h("div", { style: { display: "flex", gap: "12px", flexWrap: "wrap" } });
row.append(FeaturedIcon({ name: "activity" }), FeaturedIcon({ name: "activity", tone: "primary" }), FeaturedIcon({ name: "check", tone: "success" }),
  FeaturedIcon({ name: "warning", tone: "warning" }), FeaturedIcon({ name: "error", tone: "danger" }), FeaturedIcon({ name: "info", tone: "info" }));
row.append(FeaturedIcon({ name: "lock", size: "xl", variant: "outline" }));
mount.append(row);` },
  ],
  Feed: [
    { title: "Activity and feed", code: `let page = 1;
mount.append(h("ol", { style: { margin: 0, padding: 0, width: "100%" } }, ActivityItem({ actor: "Ana", action: "moved", target: "Login bug", time: Date.now() - 7200000, icon: "arrow-right", details: "In progress → Done" })),
  Feed({ label: "Updates", auto: false, items: ["First update", "Second update"].map((t) => h("p", { style: { margin: 0 } }, t)), onLoadMore: () => (page++ < 3 ? ["Older update " + page].map((t) => h("p", { style: { margin: 0 } }, t)) : false) }));` },
  ],
  Figure: [
    { title: "Quote and figure", code: `mount.append(Blockquote({ children: "Ship the smallest thing that is still whole.", author: "Ana Ortiz", source: "Release notes" }),
  Figure({ src: sample.tiles[0].src, alt: "A generated landscape tile", caption: "Tile from the sample set.", ratio: "16 / 9" }));` },
  ],
  FileInput: [
    { title: "File input in a plain HTML form", code: `const form = h("form", { novalidate: true, class: "ex-form" });
const resume = FileInput({ label: "Resume (PDF)", name: "resume", accept: [".pdf"], maxSize: 1024 * 1024, required: true, description: "Up to 1 MB." });
const out = h("pre", { class: "ex-output", "aria-live": "polite" });
form.append(resume, Button({ label: "Submit", type: "submit" }), out);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm(form).valid) return;
  const data = new FormData(form).get("resume");
  out.textContent = data.name + " (" + data.size + " bytes) would be submitted";
});
mount.append(form);` },
  ],
  FileList: [
    { title: "Drop zone and file list (selection only)", code: `let items = [];
let n = 0;
const list = FileList({ onRemove: (item) => { items = items.filter((i) => i.id !== item.id); list.setItems(items); } });
const zone = DropZone({
  accept: [".png", ".jpg", ".pdf"], maxSize: 2 * 1024 * 1024,
  existing: () => items.map((i) => i.file),
  onFiles: (files) => { items = [...items, ...files.map((file) => ({ id: "f" + (++n), file, status: "idle" }))]; list.setItems(items); },
});
mount.append(zone, list);` },
  ],
  FilePreview: [
    { title: "Files", code: `const notes = new File(["# Notes\\n\\n- one\\n- two\\n"], "notes.md", { type: "text/markdown" });
const archive = new File([new Uint8Array(2048)], "backup.zip", { type: "application/zip" });
mount.append(FilePreview({ file: notes }), FilePreview({ file: archive }));` },
  ],
  FilterBar: [
    { title: "Filter bar + table", code: `const rows = [
  { id: 1, name: "Ana Ortiz", team: "Design", status: "active" }, { id: 2, name: "Ben Okafor", team: "Platform", status: "active" },
  { id: 3, name: "Chen Wei", team: "Platform", status: "away" }, { id: 4, name: "Dana Ruiz", team: "Sales", status: "active" },
];
const table = DataTable({ label: "People", columns: [{ key: "name", header: "Name" }, { key: "team", header: "Team" }, { key: "status", header: "Status" }], rows });
const test = { status: (r, v) => r.status === v, team: (r, v) => v.includes(r.team), q: (r, v) => r.name.toLowerCase().includes(v.toLowerCase()) };
mount.append(FilterBar({ filters: [
  { id: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "away", label: "Away" }] },
  { id: "team", label: "Team", type: "multiselect", options: ["Design", "Platform", "Sales"].map((t) => ({ value: t, label: t })) },
  { id: "q", label: "Name", type: "text", placeholder: "Contains" },
], onChange: (filters) => table.update({ predicate: (r) => filters.every((f) => test[f.id](r, f.value)) }) }), table);` },
  ],
  FilterBuilder: [
    { title: "Filter orders", code: `const fields = [{ key: "customer", label: "Customer" }, { key: "total", label: "Total", type: "number" }, { key: "status", label: "Status", type: "select", options: ["open", "paid", "late"] }];
const rows = [{ id: 1, customer: "Ada", total: 120, status: "paid" }, { id: 2, customer: "Grace", total: 80, status: "late" }, { id: 3, customer: "Linus", total: 300, status: "open" }];
const table = DataTable({ label: "Orders", rows, columns: [{ key: "customer", header: "Customer" }, { key: "total", header: "Total", align: "end" }, { key: "status", header: "Status" }] });
const builder = FilterBuilder({ fields, defaultValue: { combinator: "and", rules: [{ field: "total", op: "gt", value: "100" }] },
  onChange: (query) => table.update({ rows: rows.filter((row) => evaluateFilter(row, query, fields)) }) });
table.update({ rows: rows.filter((row) => builder.matches(row)) });
mount.append(builder, table);` },
  ],
  FlipCard: [
    { title: "Flip card", code: `mount.append(FlipCard({ label: "API key", front: h("p", {}, "Production key"), back: h("p", {}, "Created 3 March, last used today.") }));` },
  ],
  FooterBar: [
    { title: "Footer bar", code: `mount.append(FooterBar({ label: "Form actions", sticky: false, start: "Saved 2 minutes ago", end: [Button({ label: "Discard", variant: "ghost" }), Button({ label: "Publish" })] }));` },
  ],
  Form: [
    { title: "Form", code: `const out = Text({ size: "sm", tone: "muted", mono: true, children: "{}" });
mount.append(Form({ label: "Profile", submitLabel: "Save profile", onSubmit: (v) => { out.update({ children: JSON.stringify(v) }); },
  children: [Input({ label: "Name", name: "name", required: true }), IBANInput({ label: "IBAN", name: "iban" }), PostalCodeInput({ label: "Postcode", name: "postcode", country: "GB" })] }), out);` },
  ],
  GradientPicker: [
    { title: "Gradient", code: `const out = h("p", { class: "ex-output" });
const picker = GradientPicker({ label: "Background", angle: 135, onChange: (stops, css) => { out.textContent = css; } });
out.textContent = picker.getCss();
mount.append(picker, out);` },
  ],
  Heading: [
    { title: "Heading and text", code: `mount.append(Heading({ level: 2, size: "xl", eyebrow: "Settings", children: "Billing" }),
  Text({ tone: "muted", children: "Invoices go out on the first of each month." }),
  Heading({ level: 3, size: "sm", children: "Payment method" }),
  Text({ children: ["Visa ending in 4417 · ", Link({ href: "#/everyday-type", children: "Change" }), " · ", Link({ href: "https://example.com/help", external: true, children: "Help" })] }),
  Text({ as: "p", children: ["You save ", Mark({ children: "two months", label: "Highlighted:" }), " with yearly billing."] }),
  VisuallyHidden({ children: "End of billing summary" }));` },
  ],
  HoldButton: [
    { title: "Hold to confirm", code: `const out = h("output", { class: "ex-output" }, "Nothing deleted");
mount.append(HoldButton({ label: "Delete project", onConfirm: () => { out.textContent = "Project deleted"; } }), out);` },
  ],
  Hotkey: [
    { title: "Hotkey", code: `const out = Text({ size: "sm", tone: "muted", children: "Press Shift + K" });
mount.append(Hotkey({ keys: "shift+k", onTrigger: () => out.update({ children: "Triggered" }) }), out);` },
  ],
  HoverCard: [
    { title: "Hover card", code: `const link = h("a", { href: "#/contextual" }, "@ada");
mount.append(HoverCard({ trigger: link, content: [h("strong", {}, "Ada Lovelace"), h("p", {}, "Maintainer since 2024.")] }));` },
  ],
  ImageCropper: [
    { title: "Cropper", code: `const picture = document.createElement("canvas");
picture.width = 480;
picture.height = 270;
const paint = picture.getContext("2d");
paint.fillStyle = "#0f766e";
paint.fillRect(0, 0, 480, 270);
paint.fillStyle = "#f4f4f5";
paint.fillRect(160, 75, 160, 120);
picture.toBlob((blob) => mount.append(ImageCropper({ label: "Cover", src: blob })));` },
  ],
  ImagePicker: [
    { title: "Image, single", code: `const out = h("p", { class: "ex-output" }, "none");
mount.append(ImagePicker({ label: "Cover", items: sample.tiles.map((t) => ({ ...t, value: t.label.toLowerCase() })), onChange: (v) => { out.textContent = v ?? "none"; } }), out);` },
    { title: "Image, multiple", code: `mount.append(ImagePicker({ label: "Gallery", multiple: true, ratio: "4 / 3", size: "9rem", defaultValue: ["dune"],
  items: [...sample.tiles.map((t) => ({ ...t, value: t.label.toLowerCase() })), { src: "javascript:alert(1)", label: "Unsafe source", value: "unsafe" }] }));` },
  ],
  InboxRow: [
    { title: "Inbox", code: `mount.append(h("div", { style: { width: "100%" } }, InboxRow({ from: "Ana Ortiz", subject: "Release 4.2", preview: "The tarball is ready", time: Date.now() - 900000, unread: true, attachments: 2 }),
  InboxRow({ from: "Ben Okafor", subject: "Lunch?", time: Date.now() - 86400000, starred: true })));` },
  ],
  InlineEdit: [
    { title: "Inline edit", code: `mount.append(InlineEdit({ label: "Project name", value: "Apollo", onSave: (v) => new Promise((resolve, reject) => setTimeout(() => (v === "fail" ? reject(new Error("The server rejected that name.")) : resolve()), 400)) }));` },
  ],
  Input: [
    { title: "Sign-up form with validation, loading and FormData", code: `const form = h("form", { novalidate: true, class: "ex-form" });
const name = Input({ label: "Full name", name: "name", required: true, autocomplete: "name" });
const email = EmailInput({ label: "Email", name: "email", required: true, description: "We never share it." });
const password = PasswordInput({ label: "Password", name: "password", required: true, minLength: 8, autocomplete: "new-password" });
const terms = Checkbox({ label: "I accept the terms", name: "terms", required: true });
const submit = Button({ label: "Create account", type: "submit" });
const result = h("pre", { class: "ex-output", "aria-live": "polite" });
form.append(name, email, password, terms, submit, result);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { valid, invalid } = validateForm(form);
  if (!valid) return invalid[0].focus();
  submit.setLoading(true);
  await new Promise((resolve) => setTimeout(resolve, 800)); // your request here
  submit.setLoading(false);
  const data = Object.fromEntries(new FormData(form));
  delete data.password;
  result.textContent = JSON.stringify(data, null, 2);
});
mount.append(form);` },
    { title: "Basic with validation", code: `mount.append(
  Input({ label: "Username", description: "3 to 16 characters.", required: true, minLength: 3, maxLength: 16, showCounter: true }),
  EmailInput({ label: "Email", placeholder: "you@example.com" }),
);` },
    { title: "Password, search and affixes", code: `mount.append(
  PasswordInput({ label: "Password", minLength: 8 }),
  SearchInput({ label: "Search", placeholder: "Search components" }),
  Input({ label: "Price", prefix: "$", suffix: "USD", inputMode: "decimal" }),
);` },
    { title: "Controlled input", code: `const slug = Input({
  label: "URL slug", value: "", description: "Controlled: the app rewrites every keystroke.",
  onInput: (value) => slug.setValue(value.toLowerCase().replace(/[^a-z0-9-]+/g, "-")),
});
mount.append(slug);` },
  ],
  InputGroup: [
    { title: "Input group", code: `mount.append(
  InputGroup({ label: "Website", leading: "https://", trailing: ".com", placeholder: "example" }),
  InputGroup({ label: "Search", icon: "search", placeholder: "Search people", action: Button({ label: "Go", variant: "ghost" }) }),
  InputGroup({ label: "Amount", leading: "EUR", inputMode: "decimal", disabled: true, defaultValue: "120" }),
);` },
  ],
  Item: [
    { title: "Items", code: `const list = h("div", { role: "list", style: { display: "grid", gap: "2px", width: "100%", maxWidth: "26rem" } });
list.append(
  h("div", { role: "listitem" }, Item({ title: "Ana Ortiz", description: "ana@acme.dev", media: Avatar({ name: "Ana Ortiz", size: "sm" }), trailing: Badge({ label: "Owner" }) })),
  h("div", { role: "listitem" }, Item({ overline: "Pending", title: "chris@acme.dev", description: "Invited yesterday", media: FeaturedIcon({ name: "mail", size: "sm" }), trailing: "2d" })),
  h("div", { role: "listitem" }, Item({ title: "Settings", href: "#/foundry-chrome", media: FeaturedIcon({ name: "settings", size: "sm", tone: "primary" }), trailing: AppIcon({ name: "chevron-right" }) })),
);
mount.append(list);` },
  ],
  JsonViewer: [
    { title: "JSON viewer", code: `mount.append(JsonViewer({ label: "Response", data: { id: 7, name: "Kit", tags: ["ui", "vanilla"], owner: { active: true, note: null } }, expandDepth: 2 }));` },
  ],
  Kanban: [
    { title: "Board", code: `mount.append(Kanban({ label: "Sprint board", columns: [{ id: "todo", title: "To do", cards: [{ id: "1", title: "Invoices", description: "PDF export" }, { id: "2", title: "Search" }] }, { id: "doing", title: "Doing", cards: [{ id: "3", title: "Login" }] }, { id: "done", title: "Done", cards: [] }] }));` },
  ],
  Kbd: [
    { title: "Keyboard shortcut", code: `mount.append(Kbd({ keys: ["Ctrl", "K"] }), Kbd({ keys: ["Esc"] }));` },
  ],
  Lens: [
    { title: "Lens", code: `mount.append(Lens({ src: sample.tiles[2].src, alt: "Dune, a generated landscape tile", zoom: 3, size: 110 }));` },
  ],
  List: [
    { title: "Animated list", code: `const list = h("ul", { class: "ex-list" });
animateChildren(list);
let n = 0;
const addItem = () => {
  const item = h("li", {}, "Item " + (++n));
  item.append(Button({ label: "Remove", ariaLabel: "Remove item " + n, size: "sm", variant: "ghost", onClick: () => item.remove() }));
  list.append(item);
};
addItem(); addItem();
mount.append(Button({ label: "Add item", size: "sm", variant: "outline", onClick: addItem }), list);` },
    { title: "List and key-value", code: `mount.append(
  List({ label: "Documents", items: [{ title: "Roadmap", description: "Edited today", meta: "2 MB", leading: Avatar({ name: "Road Map", size: "sm" }), href: "#/content" }, { title: "Budget", description: "Read only", meta: "1 MB" }] }),
  KeyValue({ items: [{ label: "Plan", value: "Team" }, { label: "Seats", value: "12" }, { label: "Renewal", value: null }] }),
);` },
  ],
  ListBox: [
    { title: "Listbox", code: `mount.append(ListBox({ label: "Toppings", multiple: true, options: ["Basil", "Capers", "Mushroom", "Olives", "Onion"].map((label) => ({ value: label.toLowerCase(), label })) }));` },
  ],
  LiveRegion: [
    { title: "Announce and retry", code: `const live = LiveRegion({ visible: true });
let tries = 0;
mount.append(Button({ label: "Announce", size: "sm", onClick: () => live.announce("Saved at " + new Date().toLocaleTimeString()) }), live,
  RetryAction({ message: "Couldn't load the activity.", onRetry: () => (++tries < 2 ? Promise.reject(new Error("Still offline.")) : Promise.resolve()) }));` },
  ],
  LoadMore: [
    { title: "Lists", code: `const list = h("ul", { style: { margin: 0 } }, ...[1, 2, 3].map((i) => h("li", {}, "Result " + i)));
let n = 3;
mount.append(list, LoadMore({ loaded: 3, total: 9, pageSize: 3, onLoad: () => { const items = [1, 2, 3].map(() => h("li", {}, "Result " + (++n))); list.append(...items); return items; } }), SkeletonTable({ rows: 3, columns: 4 }));` },
  ],
  LoadingOverlay: [
    { title: "Loading overlay", code: `const overlay = LoadingOverlay({ label: "Saving", children: Input({ label: "Title", defaultValue: "Quarterly report" }) });
mount.append(overlay, Button({ label: "Save", onClick: () => { overlay.setActive(true); setTimeout(() => overlay.setActive(false), 1500); } }));` },
  ],
  LogViewer: [
    { title: "Log", code: `mount.append(LogViewer({ label: "Server log", height: 180, entries: [{ message: "Started", source: "api" }, { level: "warn", message: "Disk 85% full", data: { free: "3 GB" } }, { level: "error", message: "Upstream timed out" }] }));` },
  ],
  MaintenanceState: [
    { title: "Full-page states", code: `mount.append(MaintenanceState({ headingLevel: 2, description: "We're upgrading the database and expect to be back within the hour." }), NotFoundState({ headingLevel: 2, path: "/old-page", onSearch: () => {} }), ForbiddenState({ headingLevel: 2, resource: "Q4 budget", onRequestAccess: () => Promise.resolve() }));` },
  ],
  Marquee: [
    { title: "Marquee", code: `mount.append(Marquee({ label: "Release notes", items: ["Menus have submenus", "Selects have option groups", "Cards drag by touch", "Text can be translated"] }));` },
  ],
  MaskedInput: [
    { title: "Masked input", code: `mount.append(MaskedInput({ label: "Date (DD.MM.YYYY)", mask: "00.00.0000" }), MaskedInput({ label: "Licence plate", mask: "AA-AA 000" }));` },
  ],
  Masonry: [
    { title: "Masonry", code: `mount.append(Masonry({ columnWidth: "10rem", items: ["Quick wins first.", "The import fails for files over 10 MB. Reproduce it, then raise the limit and say so in the message.", "Ask support which three questions come up most.", "Call back on Monday.", "Dark mode looks right everywhere except the chart legend. Check the contrast of the grey.", "Book the room."].map((children, i) => Card({ title: "Note " + (i + 1), children })) }));` },
  ],
  MediaGallery: [
    { title: "Gallery", code: `const picture = (hue, name) => ({ alt: name, caption: name, src: "data:image/png;base64," + swatch(hue) });
function swatch(hue) { const canvas = h("canvas", { width: "480", height: "320" }); const context = canvas.getContext("2d"); context.fillStyle = "hsl(" + hue + " 65% 55%)"; context.fillRect(0, 0, 480, 320); return canvas.toDataURL("image/png").split(",")[1]; }
mount.append(MediaGallery({ label: "Palette", items: [picture(230, "Indigo"), picture(150, "Green"), picture(20, "Coral"), picture(290, "Violet")] }));` },
  ],
  MediaPlayer: [
    { title: "Audio", code: `const rate = 8000, seconds = 2, bytes = new Uint8Array(44 + rate * seconds);
const view = new DataView(bytes.buffer);
const tag = (at, text) => bytes.set(new TextEncoder().encode(text), at);
tag(0, "RIFF"); tag(8, "WAVE"); tag(12, "fmt "); tag(36, "data");
view.setUint32(4, 36 + rate * seconds, true); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
view.setUint32(24, rate, true); view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); view.setUint32(40, rate * seconds, true);
for (let i = 0; i < rate * seconds; i += 1) bytes[44 + i] = 128 + 30 * Math.sin(i / 3);
const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
mount.append(MediaPlayer({ label: "A two second tone", src: url, kind: "audio" }));` },
  ],
  MediaTimeline: [
    { title: "Timeline", code: `mount.append(MediaTimeline({ label: "Cut", duration: 90, editable: true, tracks: [
  { id: "v", label: "Video", items: [{ id: "a", start: 0, end: 30, label: "Intro" }, { id: "b", start: 35, end: 80, label: "Talk" }] },
  { id: "m", label: "Markers", items: [{ id: "q", start: 50, label: "Question" }] },
] }));` },
  ],
  MemberRow: [
    { title: "Members and invites", code: `const roles = [{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }];
const list = h("div", { style: { width: "100%" } }, MemberRow({ name: "You", email: "you@example.com", role: "admin", roles, you: true, onRemove: () => {} }), MemberRow({ name: "Ben Okafor", email: "ben@example.com", role: "member", roles, onRemove: () => {} }));
mount.append(list, InviteForm({ roles, existing: ["ben@example.com"], onInvite: () => new Promise((r) => setTimeout(r, 300)) }));` },
  ],
  MentionInput: [
    { title: "Mentions", code: `mount.append(MentionInput({ label: "Comment (type @)", people: [{ value: "1", label: "Ada" }, { value: "2", label: "Alan" }, { value: "3", label: "Grace" }] }));` },
  ],
  Menubar: [
    { title: "Menu bar", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "Nothing chosen.");
const item = (label) => ({ label, onSelect: () => { out.textContent = "Chose " + label; } });
mount.append(Menubar({ label: "Editor", menus: [{ label: "File", items: [item("New"), item("Open")] }, { label: "Edit", items: [item("Undo"), item("Redo")] }, { label: "View", items: [item("Zoom in")] }] }), out);` },
  ],
  Message: [
    { title: "Conversation", code: `const ana = () => Avatar({ name: "Ana Ortiz", size: "sm" });
const long = "We keep the tarball install for now and ship the phone input with a static country table. ".repeat(5);
const log = MessageScroller({ label: "Release chat", height: "18rem", onReachStart: () => log.prepend(Marker({ text: "Yesterday" }), Message({ author: "Ana Ortiz", avatar: ana(), time: "18:02", children: Bubble({ children: "Nightly build passed." }) })),
  children: [
    Marker({ text: "Today" }),
    ...Array.from({ length: 6 }, (_, i) => Message({ author: "Ana Ortiz", avatar: ana(), time: "09:" + (30 + i), children: Bubble({ children: "Update " + (i + 1) }) })),
    Message({ author: "Ana Ortiz", avatar: ana(), time: "09:40", children: Bubble({ children: long, lines: 3, reactions: [Button({ label: "👍 2", size: "sm", variant: "ghost" })] }) }),
    Message({ author: "Ana Ortiz", avatar: ana(), time: "09:41", children: Attachment({ name: "release-plan.png", size: 245760, type: "image/png", progress: 60,
      actions: [IconButton({ icon: "close", label: "Cancel upload", size: "sm", variant: "ghost" })] }) }),
    Marker({ text: "Ben joined", kind: "status", icon: "user" }),
    Message({ author: "You", align: "end", time: "09:44", status: "Sent", children: Bubble({ variant: "primary", children: "Tag it after lunch." }) }),
  ] });
const add = Button({ label: "Add a message", variant: "outline", onClick: () => log.append(Message({ author: "Ben Okafor", time: "now", children: Bubble({ children: "New message" }) })) });
mount.append(log, add);` },
  ],
  Meter: [
    { title: "Meters", code: `mount.append(Meter({ label: "Storage", value: 62, low: 70, high: 90, formatValue: (v) => v + " of 100 GB" }), Meter({ label: "API quota", value: 96, low: 70, high: 90, formatValue: (v) => v + "%" }));` },
  ],
  Modal: [
    { title: "Modal with a form", code: `const output = h("p", { class: "ex-output", "aria-live": "polite" }, "Nothing yet.");
const email = EmailInput({ label: "Email", name: "email", required: true });
const role = Select({ label: "Role", defaultValue: "viewer", options: [{ value: "viewer", label: "Viewer" }, { value: "editor", label: "Editor" }, { value: "admin", label: "Admin" }] });
const modal = Modal({
  title: "Invite people", description: "They will receive an email.",
  children: [email, role],
  footer: [
    Button({ label: "Cancel", variant: "outline", onClick: () => modal.close("cancel") }),
    Button({ label: "Send invite", onClick: () => { if (email.validate()) modal.close("sent"); } }),
  ],
  onClose: (reason) => { output.textContent = "Closed: " + reason; },
});
mount.append(modal, Button({ label: "Open modal", onClick: () => modal.open() }), output);` },
  ],
  MonthPicker: [
    { title: "Month", code: `mount.append(MonthPicker({ label: "Card expiry", fromYear: 2026, toYear: 2034 }));` },
  ],
  MultiSelect: [
    { title: "Multi-select", code: `mount.append(MultiSelect({ label: "Skills", defaultValue: ["css"], options: [{ value: "html", label: "HTML" }, { value: "css", label: "CSS" }, { value: "js", label: "JavaScript" }, { value: "ts", label: "TypeScript" }] }));` },
  ],
  NativeSelect: [
    { title: "Native and custom", code: `const options = [{ value: "red", label: "Red" }, { value: "green", label: "Green", disabled: true }, { value: "blue", label: "Blue" }, { value: "black", label: "Black" }];
mount.append(
  NativeSelect({ label: "Colour (native)", name: "colour", options, placeholder: "Pick a colour", required: true }),
  Select({ label: "Colour (custom)", name: "colour2", options, description: "Type to jump to an option.", required: true }),
);` },
  ],
  Navbar: [
    { title: "Navbar", code: `mount.append(Navbar({ label: "Main", brand: "Acme", brandHref: "#/everyday-chrome", items: [{ label: "Product", href: "#/everyday-chrome", current: true }, { label: "Pricing", href: "#/everyday-chrome" }, { label: "Docs", href: "#/everyday-chrome" }, { label: "Blog", href: "#/everyday-chrome" }],
  actions: Button({ label: "Sign in", size: "sm", variant: "outline" }) }));` },
  ],
  NavigationMenu: [
    { title: "Navigation menu", code: `mount.append(NavigationMenu({ items: [{ label: "Overview", href: "#/wayfinding", current: true }, { label: "Products", items: [{ label: "Editor", href: "#/editor" }, { label: "Tables", href: "#/datatable" }] }, { label: "Docs", href: "#/getting-started" }] }));` },
  ],
  Note: [
    { title: "Notes and messages", code: `const message = InlineMessage({ tone: "success", children: "Saved", live: true });
mount.append(Note({ title: "Good to know", tone: "tip", children: "Invites expire after 7 days." }), message,
  Button({ label: "Fail", size: "sm", variant: "outline", onClick: () => message.set("Could not connect", "error") }),
  FileButton({ label: "Import CSV", accept: ".csv", onSelect: (files) => message.set(files.length ? files[0].name + " ready" : "No file", "info") }));` },
  ],
  NotificationCenter: [
    { title: "Notification centre", code: `const center = NotificationCenter({ items: [{ id: "1", title: "Build passed", body: "main, 2 minutes ago", unread: true }, { id: "2", title: "New comment", body: "Ada replied to you" }] });
mount.append(center, Button({ label: "Simulate one", variant: "outline", onClick: () => center.add({ id: String(Date.now()), title: "Deploy finished" }) }));` },
  ],
  NumberInput: [
    { title: "More input types", code: `mount.append(
  NumberInput({ label: "Quantity", name: "qty", min: 1, max: 10, defaultValue: "1", description: "Between 1 and 10." }),
  TelInput({ label: "Phone", name: "phone", placeholder: "+49 30 1234567" }),
  UrlInput({ label: "Website", name: "site", placeholder: "https://example.com" }),
  Textarea({ label: "Notes", rows: 3, maxLength: 120, showCounter: true, autoResize: true }),
  DateTimeInput({ label: "Appointment", name: "appt", min: "2026-11-01T09:00" }),
);` },
  ],
  NumberStepper: [
    { title: "Number stepper", code: `mount.append(NumberStepper({ label: "Quantity", min: 0, max: 10, defaultValue: 1 }));` },
  ],
  OfflineBanner: [
    { title: "Connection and saving", code: `const banner = OfflineBanner({});
const status = SaveStatus({ state: "saved", savedAt: Date.now() - 120000 });
mount.append(banner, status, Button({ label: "Offline", size: "sm", variant: "outline", onClick: () => banner.setOnline(false) }), Button({ label: "Online", size: "sm", variant: "ghost", onClick: () => banner.setOnline(true) }));` },
  ],
  OTPInput: [
    { title: "One-time code", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "Waiting for code");
mount.append(OTPInput({ label: "Verification code", onComplete: (code) => { out.textContent = "Entered " + code; } }), out);` },
  ],
  OverflowMenu: [
    { title: "Overflow menu and split button", code: `mount.append(
  OverflowMenu({ label: "Row actions", items: [{ id: "rename", label: "Rename" }, { id: "archive", label: "Archive" }, { id: "remove", label: "Remove", destructive: true }] }),
  SplitButton({ label: "Save", onClick: () => toast({ title: "Saved" }), items: [{ id: "draft", label: "Save as draft" }, { id: "copy", label: "Save a copy" }] }),
);` },
  ],
  PageHeader: [
    { title: "Page header", code: `mount.append(PageHeader({ title: "Billing", description: "Invoices, payment methods and usage.",
  breadcrumbs: Breadcrumbs({ items: [{ label: "Workspace", href: "#/" }, { label: "Billing" }] }), meta: Badge({ label: "Pro" }),
  actions: [Button({ label: "Export", variant: "outline", iconStart: "download" }), Button({ label: "Change plan" })],
  tabs: Tabs({ label: "Billing sections", tabs: [{ id: "o", label: "Overview", content: "" }, { id: "i", label: "Invoices", content: "" }] }) }),
  PageHeader({ size: "section", title: "Payment methods", actions: Button({ label: "Add card", size: "sm", variant: "secondary" }) }));` },
  ],
  Panel: [
    { title: "Panel, stack and grid", code: `mount.append(Panel({ title: "Team", description: "Three members", actions: Button({ label: "Invite", size: "sm" }), children: Stack({ children: [
  Grid({ minColumnWidth: "8rem", children: ["Ada", "Grace", "Linus"].map((n) => Panel({ children: n })) }),
  Divider({ label: "or" }), "Share the link instead.",
] }) }));` },
  ],
  PasswordStrengthInput: [
    { title: "Password strength", code: `mount.append(PasswordStrengthInput({ label: "New password", required: true }));` },
  ],
  PerspectiveGrid: [
    { title: "Perspective grid", code: `const floor = PerspectiveGrid({ horizon: 0.4, density: 18, strength: 0.14 });
mount.append(h("div", { class: "ex-floor", style: { position: "relative", width: "100%", height: "14rem", overflow: "hidden", borderRadius: "var(--vui-radius-md)", background: "var(--vui-background)" } }, floor),
  Button({ label: "Draw again", variant: "outline", onClick: () => floor.replay() }));` },
  ],
  PhoneInput: [
    { title: "Phone input", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "(empty)");
mount.append(PhoneInput({ label: "Phone", defaultCountry: "DE", onChange: (v) => { out.textContent = v || "(empty)"; } }), out);` },
  ],
  PivotTable: [
    { title: "Sales", code: `const data = [];
for (const [i, region] of ["North", "South"].entries()) for (const [j, product] of ["Desk", "Chair", "Lamp"].entries()) for (const [k, quarter] of ["Q1", "Q2"].entries()) data.push({ region, product, quarter, revenue: 1000 + i * 700 + j * 230 + k * 110 });
mount.append(PivotTable({ label: "Revenue by region and quarter", data, rows: ["region", "product"], columns: ["quarter"], values: [{ key: "revenue", label: "Revenue" }], fieldLabels: { region: "Region", product: "Product" } }));` },
  ],
  PlanPicker: [
    { title: "Billing", code: `mount.append(PlanPicker({ value: "pro", plans: [{ id: "free", name: "Free", monthly: 0, yearly: 0 }, { id: "pro", name: "Pro", monthly: 12, yearly: 120, features: ["Unlimited projects"] }] }),
  SeatCounter({ value: 5, used: 3, pricePerSeat: 12, period: "month" }), CouponInput({ onApply: (c) => (c === "SAVE20" ? { label: "20% off" } : Promise.reject(new Error("This code has expired."))) }));` },
  ],
  PlaybackRate: [
    { title: "Media", code: `const audio = h("audio", { src: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" });
mount.append(audio, PlaybackRate({ media: audio }), VolumeControl({ media: audio, value: 0.6 }), CoverImage({ src: sample.tiles[2].src, alt: "A generated landscape tile", focal: { x: 30, y: 60 }, height: "8rem", children: Heading({ level: 3, size: "lg", children: "Field trip" }) }));` },
  ],
  PointerHighlight: [
    { title: "Pointer highlight", code: `const word = PointerHighlight({ text: "functions" });
mount.append(h("p", { style: { fontSize: "2rem", fontWeight: 600, margin: 0 } }, "Components are just ", word, "."), Button({ label: "Draw again", variant: "ghost", onClick: () => word.replay() }));` },
  ],
  Poll: [
    { title: "People and opinions", code: `mount.append(AssigneePicker({ me: "ana", people: [{ id: "ana", name: "Ana Ortiz" }, { id: "ben", name: "Ben Okafor" }] }),
  Poll({ question: "Tabs or spaces?", options: [{ id: "t", label: "Tabs", votes: 30 }, { id: "s", label: "Spaces", votes: 18 }] }),
  Likert({ statements: [{ id: "easy", text: "The setup was easy." }] }), RankingList({ items: [{ id: "speed", label: "Speed" }, { id: "price", label: "Price" }, { id: "design", label: "Design" }] }));` },
  ],
  Popover: [
    { title: "Popover with a form", code: `const email = EmailInput({ label: "Email", name: "email" });
const share = Popover({
  trigger: Button({ label: "Share", variant: "outline" }), label: "Share this page", placement: "bottom-start",
  content: () => h("div", { class: "ex-pop" }, email, Button({ label: "Send", size: "sm", onClick: () => share.close() })),
});
mount.append(share);` },
  ],
  Presence: [
    { title: "Presence and badges", code: `mount.append(Presence({ defaultValue: "online" }), AvatarBadge({ name: "Ana Ortiz", status: "online" }), AvatarBadge({ name: "Ben Okafor", count: 3 }));` },
  ],
  Price: [
    { title: "Usage, prices, licences, chords", code: `mount.append(UsageBar({ label: "Storage", used: 12.6, limit: 15, unit: "GB", segments: [{ label: "Photos", value: 7.1 }, { label: "Other", value: 5.5 }] }),
  Price({ amount: 16, compareAt: 20, period: "month" }), LicenseBadge({ spdx: "MIT" }), KbdChord({ keys: ["g", "i"], onTrigger: () => toast({ title: "Inbox" }) }));` },
  ],
  PricingCard: [
    { title: "Pricing", code: `mount.append(h("div", { class: "ex-plans" },
  PricingCard({ name: "Solo", price: "€0", period: "per month", features: ["1 project", "Community help"], action: { label: "Start free" } }),
  PricingCard({ name: "Team", price: "€24", period: "per month", badge: "Popular", featured: true, features: ["Unlimited projects", "Priority help", "Audit log"], action: { label: "Choose Team" } })));` },
  ],
  ProgressRing: [
    { title: "Progress ring", code: `mount.append(ProgressRing({ label: "Upload", value: 64 }), ProgressRing({ label: "Syncing" }));` },
  ],
  PromptDialog: [
    { title: "Dialogs", code: `const out = Text({ size: "sm", tone: "muted", mono: true, children: "" });
const prompt = PromptDialog({ title: "New folder", label: "Folder name", defaultValue: "Untitled" });
const form = FormDialog({ title: "Invite", submitLabel: "Send invite", fields: () => [EmailInput({ label: "Email", name: "email", required: true })] });
mount.append(Button({ label: "New folder", onClick: async () => out.update({ children: String(await prompt.ask()) }) }), Button({ label: "Invite", variant: "outline", onClick: async () => out.update({ children: JSON.stringify(await form.ask()) }) }), out, prompt, form);` },
  ],
  PropertyTable: [
    { title: "Property table", code: `mount.append(PropertyTable({ label: "Issue properties", properties: [{ key: "status", label: "Status", type: "select", value: "open", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }, { key: "points", label: "Points", type: "number", value: 3 }, { key: "blocked", label: "Blocked", type: "boolean", value: false }] }));` },
  ],
  Prose: [
    { title: "Prose", code: `mount.append(Prose({ as: "article", children: [
  h("h2", {}, "Install from a tarball"),
  h("p", {}, "Install it with ", h("code", {}, "npm install @vemox/vanilla-ui"), ". Read the ", h("a", { href: "#/foundry-structure" }, "guide"), "."),
  h("ul", {}, h("li", {}, "One module per component"), h("li", {}, "One stylesheet")),
  h("blockquote", {}, h("p", {}, "Components are functions that return elements.")),
  h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Entry"), h("th", {}, "Use"))), h("tbody", {}, h("tr", {}, h("td", {}, "@vemox/vanilla-ui"), h("td", {}, "Everything")))),
  Badge({ label: "Component inside prose" }),
] }));` },
  ],
  QRCode: [
    { title: "QR code", code: `mount.append(QRCode({ value: "HELLO WORLD", label: "QR code for HELLO WORLD", size: "8rem" }),
  QRCode({ value: "https://example.com/docs/components/data-table?view=grid&page=2", label: "QR code for the DataTable docs", size: "10rem" }));` },
  ],
  Questionnaire: [
    { title: "Questionnaire", code: `const out = h("pre", { class: "ex-output" });
mount.append(Questionnaire({ label: "Onboarding", onComplete: (v) => { out.textContent = JSON.stringify(v); },
  questions: [
    { name: "role", label: "What is your role?", type: "single", required: true, options: [{ value: "dev", label: "Developer" }, { value: "design", label: "Designer" }] },
    { name: "stack", label: "Which do you already use?", type: "multiple", options: [{ value: "vite", label: "Vite" }, { value: "tw", label: "Tailwind CSS" }] },
    { name: "goal", label: "What should it help you build?", type: "text", placeholder: "Optional" },
  ] }), out);` },
  ],
  RadioCards: [
    { title: "Radio cards", code: `mount.append(RadioCards({ label: "Plan", defaultValue: "team", options: [{ value: "solo", label: "Solo", description: "One person, one project" }, { value: "team", label: "Team", description: "Shared projects and roles" }] }));` },
  ],
  RadioGroup: [
    { title: "Radio group with validation", code: `const size = RadioGroup({
  label: "T-shirt size", name: "size", required: true, description: "Pick one.",
  options: [
    { value: "s", label: "Small" },
    { value: "m", label: "Medium", description: "Most popular" },
    { value: "l", label: "Large", disabled: true },
  ],
  onChange: (value) => console.log("size:", value),
});
mount.append(size, Button({ label: "Validate", variant: "outline", onClick: () => size.validate() }));` },
  ],
  RangeSlider: [
    { title: "Range slider", code: `mount.append(RangeSlider({ label: "Price", min: 0, max: 500, step: 10, defaultValue: [100, 300], formatValue: (v) => v + " €", className: "ex-wide" }));` },
  ],
  Rating: [
    { title: "Rating", code: `mount.append(Rating({ label: "Your rating" }), Rating({ ariaLabel: "Average", readOnly: true, value: 3.5 }));` },
  ],
  RelativeTime: [
    { title: "Relative time", code: `mount.append(RelativeTime({ date: Date.now() - 5 * 60000 }), h("span", {}, " and "), RelativeTime({ date: Date.now() + 3 * 86400000 }));` },
  ],
  ResizablePanels: [
    { title: "Resizable panels", code: `const out = h("p", { class: "ex-output" }, "20 · 50 · 30");
mount.append(ResizablePanels({ height: "12rem", defaultSizes: [20, 50, 30],
  panels: [{ label: "Files", content: "Files", min: 15 }, { label: "Editor", content: "Editor" }, { label: "Preview", content: "Preview", min: 20 }],
  onChange: (sizes) => { out.textContent = sizes.map(Math.round).join(" · "); } }), out);` },
  ],
  Reveal: [
    { title: "Reveal", code: `mount.append(Reveal({ stagger: true, children: ["Draft", "Review", "Publish"].map((step) => h("div", { class: "ex-output" }, step)) }));` },
  ],
  RichTextEditor: [
    { title: "Writing", code: `const out = h("pre", { class: "ex-output ex-wrap", "aria-live": "off" });
const editor = RichTextEditor({
  label: "Release notes",
  defaultValue: "<h2>Version 2</h2><p>Faster <strong>tables</strong> and a new <em>editor</em>. Type <code>/</code> on an empty line.</p><ul data-task><li data-checked=\\"true\\">Write it</li><li data-checked=\\"false\\">Ship it</li></ul>",
  onChange: (html) => { out.textContent = html; },
});
out.textContent = editor.getValue();
mount.append(editor, out);` },
    { title: "Attachments", code: `// The editor never uploads by itself: you give it an adapter. This one only simulates a server.
const adapter = {
  upload: (file, { signal, onProgress }) => new Promise((resolve, reject) => {
    let sent = 0;
    const timer = setInterval(() => {
      sent = Math.min(file.size, sent + Math.max(1, file.size / 5));
      onProgress(sent, file.size);
      if (sent < file.size) return;
      clearInterval(timer);
      if (file.name.startsWith("fail")) return reject(new Error("The server refused this file."));
      if (!file.type.startsWith("image/")) return resolve({ url: "/uploads/" + encodeURIComponent(file.name) });
      const reader = new FileReader();
      reader.onload = () => resolve({ url: reader.result });
      reader.readAsDataURL(file);
    }, 60);
    signal.addEventListener("abort", () => { clearInterval(timer); reject(new DOMException("Aborted", "AbortError")); });
  }),
};
mount.append(RichTextEditor({ label: "Message", upload: { adapter, maxSize: 2 * 1024 * 1024, maxFiles: 5 } }));` },
  ],
  Scheduler: [
    { title: "Team week", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" }, "Drag an event, or focus it and press Shift+arrows.");
mount.append(Scheduler({ label: "Team calendar", view: "week", date: "2026-03-04", today: "2026-03-04", firstDay: 1, editable: true,
  events: [
    { id: "1", title: "Planning", start: "2026-03-02T09:00", end: "2026-03-02T10:30" },
    { id: "2", title: "Design review", start: "2026-03-04T11:00", end: "2026-03-04T12:00", color: "success" },
    { id: "3", title: "Interview", start: "2026-03-04T11:30", end: "2026-03-04T12:30", color: "warning" },
    { id: "4", title: "Release day", start: "2026-03-06", allDay: true, color: "danger" },
  ],
  onEventChange: (event) => { out.textContent = event.title + " is now " + event.start; },
  onSlotSelect: (slot) => { out.textContent = "Selected " + slot.start; } }), out);` },
    { title: "Rooms", code: `mount.append(Scheduler({ label: "Room bookings", view: "day", views: ["day"], date: "2026-03-04", editable: true, resources: [{ id: "a", title: "Atlas" }, { id: "b", title: "Borealis" }],
  events: [{ id: "1", title: "Stand-up", resourceId: "a", start: "2026-03-04T09:00", end: "2026-03-04T09:30" }, { id: "2", title: "Workshop", resourceId: "b", start: "2026-03-04T10:00", end: "2026-03-04T13:00", color: "info" }] }));` },
  ],
  ScrollArea: [
    { title: "Scroll area, ratio and collapsible", code: `mount.append(
  ScrollArea({ label: "Activity log", maxHeight: "8rem", children: Array.from({ length: 20 }, (_, i) => h("p", {}, "Event " + (i + 1))) }),
  Container({ size: "sm", children: AspectRatio({ ratio: "16/9", children: h("div", { class: "ex-context" }, "16 : 9") }) }),
  Collapsible({ title: "Advanced settings", children: "Nothing to configure." }),
);` },
  ],
  ScrollProgress: [
    { title: "Scroll progress", code: `const box = h("div", { class: "ex-scroll", tabindex: "0", role: "region", "aria-label": "Terms" }, ...Array.from({ length: 24 }, (_, i) => h("p", {}, "Paragraph " + (i + 1))));
mount.append(ScrollProgress({ target: box, fixed: false }), box);` },
  ],
  ScrollRail: [
    { title: "Scroll rail", code: `const panel = h("div", { class: "ex-rail-panel", tabindex: "0", role: "region", "aria-label": "Lines", style: { height: "160px", overflow: "auto", flex: "1" } }, h("div", {}, ...Array.from({ length: 16 }, (_, i) => h("p", {}, "Line " + (i + 1)))));
mount.append(h("div", { style: { display: "flex", gap: "12px", height: "160px", width: "100%" } }, ScrollRail({ target: panel }), panel));` },
  ],
  ScrollShadow: [
    { title: "Scroll shadow, center, bleed", code: `mount.append(ScrollShadow({ label: "Changelog", maxHeight: "8rem", children: Array.from({ length: 12 }, (_, i) => Text({ size: "sm", children: "Change " + (i + 1) })) }),
  Center({ minHeight: "6rem", children: [FeaturedIcon({ name: "inbox" }), Text({ tone: "muted", size: "sm", children: "Nothing here yet" })] }),
  h("div", { style: { padding: "0 1.5rem", border: "1px dashed var(--vui-border)", width: "100%" } }, Text({ children: "Padded text" }), Bleed({ inline: "1.5rem", children: Divider() }), Text({ children: "More text" })));` },
  ],
  SegmentedControl: [
    { title: "Segmented control", code: `const view = SegmentedControl({ label: "View", defaultValue: "list", options: [{ value: "list", label: "List" }, { value: "board", label: "Board" }, { value: "calendar", label: "Calendar" }], onChange: (v) => { out.textContent = "View: " + v; } });
const out = h("p", { class: "ex-output" }, "View: list");
mount.append(view, out);` },
  ],
  Select: [
    { title: "Option groups", code: `mount.append(Select({ label: "Region", options: [{ group: "Europe", options: [{ value: "de", label: "Germany" }, { value: "fr", label: "France" }] }, { group: "Asia", options: [{ value: "jp", label: "Japan" }] }] }));` },
  ],
  SelectionBar: [
    { title: "Selection bar", code: `const bar = SelectionBar({ fixed: false, actions: [{ label: "Archive", onSelect() {} }, { label: "Delete", variant: "destructive", onSelect() {} }] });
mount.append(Button({ label: "Select 3 items", variant: "outline", onClick: () => bar.setCount(3) }), bar);` },
  ],
  Sidebar: [
    { title: "Sidebar", code: `mount.append(Sidebar({ current: "#/wayfinding", items: [{ label: "Home", href: "#/getting-started", icon: "home" }, { label: "Inbox", href: "#/toast", icon: "mail", badge: 4 }, { label: "Settings", icon: "settings", items: [{ label: "Profile", href: "#/wayfinding" }] }] }));` },
  ],
  SignaturePad: [
    { title: "Signature", code: `mount.append(SignaturePad({ label: "Signature", required: true }));` },
  ],
  SkipLink: [
    { title: "Skip link", code: `const target = h("p", { class: "ex-output" }, "Main content starts here.");
mount.append(h("p", {}, "Press Tab from here to reveal the link."), SkipLink({ target, label: "Skip to the example content" }), target);` },
  ],
  Slider: [
    { title: "Slider", code: `mount.append(Slider({ label: "Volume", defaultValue: 40, formatValue: (v) => v + "%", className: "ex-wide" }));` },
  ],
  SlugInput: [
    { title: "Slug and username", code: `const title = Input({ label: "Title", defaultValue: "Release notes 4.2" });
mount.append(title, SlugInput({ label: "URL", prefix: "acme.com/blog/", source: title }), UsernameInput({ label: "Username", check: (n) => !["ada", "admin"].includes(n.toLowerCase()) }));` },
  ],
  SortMenu: [
    { title: "Sort, view, density, saved views", code: `mount.append(SortMenu({ fields: [{ value: "updated", label: "Updated", ascending: "oldest first", descending: "newest first" }, { value: "name", label: "Name" }], defaultValue: { field: "updated", direction: "desc" } }),
  ViewSwitcher({ views: [{ value: "list", label: "List", icon: "list-bullet" }, { value: "board", label: "Board", icon: "columns" }] }),
  DensityControl({ target: mount }),
  SavedViewMenu({ views: [{ id: "mine", name: "My open issues" }], getState: () => ({}) }));` },
  ],
  SortableList: [
    { title: "Sortable list", code: `mount.append(SortableList({ label: "Priorities", items: [{ id: "a", label: "Fix sign-in" }, { id: "b", label: "Write docs" }, { id: "c", label: "Ship release" }] }));` },
  ],
  Spacer: [
    { title: "Wrap and spacer", code: `mount.append(h("div", { style: { display: "flex", alignItems: "center", width: "100%" } }, Heading({ level: 3, size: "md", children: "Labels" }), Spacer({ grow: true }), Button({ label: "Edit", size: "sm", variant: "outline" })),
  Wrap({ maxLines: 1, label: "Labels", children: ["bug", "design", "frontend", "backend", "docs", "help wanted", "good first issue", "performance", "a11y", "i18n", "security"].map((t) => Tag({ label: t })) }));` },
  ],
  SpeedDial: [
    { title: "Speed dial", code: `const out = h("output", { class: "ex-output" }, "Choose an action");
mount.append(SpeedDial({ label: "Create", fixed: false, actions: ["Document", "Folder", "Upload"].map((label) => ({ label, onSelect: () => { out.textContent = label; } })) }), out);` },
  ],
  SplitPane: [
    { title: "Split pane", code: `mount.append(SplitPane({ start: "Files", end: "Preview", value: 30 }), SplitPane({ orientation: "vertical", start: "Editor", end: "Console", height: "12rem" }));` },
  ],
  SpotlightCard: [
    { title: "Spotlight card", code: `mount.append(SpotlightCard({ children: [h("strong", {}, "Deployments"), h("p", {}, "Move the pointer across this card.")] }));` },
  ],
  Stat: [
    { title: "Stats", code: `mount.append(Stat({ label: "Active users", value: "1,284", delta: 12, deltaText: "12 this week" }), Stat({ label: "Error rate", value: "0.4%", delta: -0.1, deltaText: "0.1 points", goodWhen: "down" }));` },
  ],
  Stepper: [
    { title: "Stepper", code: `const stepper = Stepper({ current: 1, onSelect: () => {}, steps: [{ label: "Account", description: "Email and password" }, { label: "Profile", description: "Name and avatar" }, { label: "Done" }] });
mount.append(stepper, Button({ label: "Back", variant: "outline", size: "sm", onClick: () => stepper.previous() }), Button({ label: "Next", size: "sm", onClick: () => stepper.next() }));` },
  ],
  Sticky: [
    { title: "Sticky in a scroller", code: `const box = h("div", { tabindex: "0", role: "region", "aria-label": "Scrolling text", style: { maxHeight: "11rem", overflow: "auto", border: "1px solid var(--vui-border)", borderRadius: "8px", width: "100%" } });
box.append(Sticky({ label: "Section bar", children: h("div", { style: { padding: "8px 12px" } }, Text({ weight: "semibold", children: "Section heading" })) }), ...Array.from({ length: 14 }, (_, i) => h("p", { style: { margin: "8px 12px" } }, "Line " + (i + 1))));
mount.append(box);` },
  ],
  Stopwatch: [
    { title: "Time", code: `mount.append(Stopwatch(), Clock({ timeZone: "Asia/Tokyo", label: "Tokyo" }), LocaleSelect({ defaultValue: "de-DE" }));` },
  ],
  SuccessCheck: [
    { title: "Success and typing", code: `const check = SuccessCheck({ label: "Payment received" });
mount.append(check, Button({ label: "Replay", variant: "ghost", onClick: () => check.replay() }), TypingIndicator({ label: "Ada is typing" }));` },
    { title: "Celebrate", code: `const party = Button({ label: "Celebrate", onClick: () => celebrate({ origin: party }) });
mount.append(party);` },
  ],
  Switch: [
    { title: "Controlled switch", code: `const dark = Switch({ label: "Dark mode", checked: false, onChange: (on) => { dark.setValue(on); setTheme(on ? "dark" : "light"); } });
mount.append(dark);` },
  ],
  SwitchGroup: [
    { title: "Choices", code: `mount.append(SwitchGroup({ label: "Email me about", items: [{ value: "mentions", label: "Mentions" }, { value: "digest", label: "Weekly digest" }], defaultValue: ["mentions"] }),
  CheckboxCard({ label: "Priority support", description: "Answers within 4 hours", meta: "+ €9 / month", icon: "help" }),
  ToggleGroup({ label: "Text alignment", iconOnly: true, defaultValue: "start", items: [{ value: "start", label: "Align start", icon: "align-start" }, { value: "center", label: "Align center", icon: "align-center" }, { value: "end", label: "Align end", icon: "align-end" }] }));` },
  ],
  Table: [
    { title: "Table", code: `mount.append(Table({ caption: "Plans", striped: true, columns: [{ key: "plan", header: "Plan" }, { key: "seats", header: "Seats", align: "end" }, { key: "price", header: "Price", align: "end", cell: (v) => v + " €" }], rows: [{ plan: "Solo", seats: 1, price: 0 }, { plan: "Team", seats: 10, price: 49 }] }));` },
  ],
  TableOfContents: [
    { title: "Table of contents", code: `const article = h("article", { class: "ex-scroll", tabindex: "0", "aria-label": "Guide" }, ...["Install", "Configure", "Deploy"].flatMap((t) => [h("h4", {}, t), h("p", {}, "Text about this step. ".repeat(12))]));
mount.append(TableOfContents({ target: article, levels: "h4" }), article);` },
  ],
  Tabs: [
    { title: "Settings tabs", code: `mount.append(Tabs({
  label: "Settings",
  tabs: [
    { id: "account", label: "Account", content: "Manage your profile and email." },
    { id: "billing", label: "Billing", content: () => h("p", {}, "Rendered lazily the first time you open it.") },
    { id: "team", label: "Team", content: "Not available.", disabled: true },
    { id: "audit", label: "Audit log", content: "Recent activity." },
  ],
  onChange: (id) => console.log("tab:", id),
}));` },
    { title: "Manual activation, vertical", code: `mount.append(Tabs({ label: "Docs", orientation: "vertical", activation: "manual", tabs: [{ id: "a", label: "Overview", content: "Arrows move focus; press Enter or Space to open a tab." }, { id: "b", label: "API", content: "API reference." }] }));` },
  ],
  TagInput: [
    { title: "Tag input", code: `mount.append(TagInput({ label: "Keywords", defaultValue: ["vanilla"], maxTags: 5, validateTag: (t) => (t.length < 2 ? "Use at least 2 characters." : null), description: "Enter or comma adds. You can paste a list." }));` },
  ],
  Terminal: [
    { title: "Terminal", code: `mount.append(Terminal({ title: "demo", welcome: "Type help.", commands: { version: { description: "Show the version", run: () => "1.0.0" } } }));` },
  ],
  TextSwap: [
    { title: "Text swap", code: `mount.append(h("p", { style: { fontSize: "26px", fontWeight: 600, margin: 0 } }, "Build ", TextSwap({ words: ["forms", "data tables", "editors"], interval: 1600 }), " today."));` },
  ],
  ThemeSwitcher: [
    { title: "Theme", code: `mount.append(ThemeSwitcher({ label: "Appearance", showTransitions: true }));` },
  ],
  ThemeToggle: [
    { title: "Switch themes at runtime", code: `// the list comes from the registry: themes registered later show up too
const buttons = getThemes().map((theme) => Button({ label: theme.label, size: "sm", variant: "outline", onClick: () => setTheme(theme.name) }));
mount.append(h("div", { style: { display: "flex", flexWrap: "wrap", gap: "0.5rem" } }, ...buttons));` },
    { title: "Theme and fullscreen", code: `const panel = h("div", { class: "ex-output" }, "This panel can go fullscreen.");
mount.append(ThemeToggle(), FullscreenButton({ target: panel, exitLabel: "Leave fullscreen" }), panel);` },
  ],
  TimePicker: [
    { title: "Time picker (12 and 24 hour)", code: `mount.append(
  TimePicker({ label: "Meeting (12 hour)", step: 15, min: "08:00", max: "18:00", locale: "en-US", hour12: true, defaultValue: "09:30" }),
  TimePicker({ label: "Meeting (24 hour)", step: 30, locale: "de-DE", hour12: false }),
);` },
  ],
  Timeline: [
    { title: "Timeline", code: `mount.append(Timeline({ label: "Order history", items: [{ title: "Ordered", time: "2026-03-01", state: "done" }, { title: "Packed", time: "2026-03-02", description: "Two parcels", state: "current" }, { title: "Delivered", state: "upcoming" }] }));` },
  ],
  TimezoneSelect: [
    { title: "Time zone", code: `mount.append(TimezoneSelect({ label: "Time zone", defaultValue: "Europe/Berlin" }));` },
  ],
  Toaster: [
    { title: "Variants", code: `mount.append(
  Button({ label: "Success", variant: "outline", onClick: () => toast.success("Changes saved", { description: "Your profile is up to date.", duration: 2500 }) }),
  Button({ label: "Error", variant: "outline", onClick: () => toast.error("Upload failed", { description: "The server returned 500.", duration: 0 }) }),
  Button({ label: "Warning", variant: "outline", onClick: () => toast.warning("Storage almost full", { duration: 2500 }) }),
  Button({ label: "Info", variant: "outline", onClick: () => toast.info("A new version is available", { duration: 2500 }) }),
);` },
    { title: "Undo action and progress update", code: `const status = h("p", { class: "ex-output", "aria-live": "polite" }, "Nothing yet.");
mount.append(
  Button({ label: "Delete item", variant: "destructive", onClick: () => toast({ title: "Item deleted", duration: 6000, action: { label: "Undo", onClick: () => { status.textContent = "Restored."; } } }) }),
  Button({ label: "Save with progress", onClick: () => {
    const id = toast({ title: "Saving…", duration: 0 });
    setTimeout(() => toast.toaster().update(id, { title: "Saved", variant: "success", duration: 2000 }), 800);
  } }),
  status,
);` },
  ],
  ToggleButton: [
    { title: "Icon, toggle and group", code: `const bold = ToggleButton({ label: "Bold", onChange: (pressed) => console.log("bold:", pressed) });
const close = IconButton({ icon: "close", label: "Close" });
const group = ButtonGroup({ label: "Alignment", children: [
  Button({ label: "Left", variant: "outline" }),
  Button({ label: "Center", variant: "outline" }),
  Button({ label: "Right", variant: "outline" }),
]});
mount.append(bold, close, group);` },
  ],
  Toolbar: [
    { title: "Toolbar", code: `mount.append(Toolbar({ label: "Text actions", items: [Button({ label: "Cut", variant: "ghost" }), Button({ label: "Copy", variant: "ghost" }), Button({ label: "Paste", variant: "ghost" })] }));` },
  ],
  Tooltip: [
    { title: "Tooltips", code: `const del = IconButton({ icon: "trash", label: "Delete" });
const save = Button({ label: "Save", variant: "secondary" });
mount.append(Tooltip({ trigger: del, content: "Delete this item" }), Tooltip({ trigger: save, content: "Save (Ctrl+S)", placement: "bottom" }));` },
  ],
  Tour: [
    { title: "Tour", code: `const save = Button({ label: "Save", variant: "outline" });
const share = Button({ label: "Share", variant: "outline" });
const tour = Tour({ steps: [{ target: save, title: "Save your work", body: "Changes are kept in this browser." }, { target: share, title: "Share it", body: "Send a link to your team." }] });
mount.append(save, share, Button({ label: "Start tour", onClick: () => tour.start() }), tour);` },
  ],
  Trace: [
    { title: "Trace", code: `const trace = Trace({ label: "Fix the failing test", steps: [
  { id: "read", title: "Read the failing test", status: "done", duration: "0.8 s", body: "tests/cart.test.js expects totals in cents." },
  { id: "find", title: "Find the cause", status: "done", duration: "2.1 s", steps: [{ title: "Search for formatPrice", status: "done", duration: "0.3 s" }, { title: "Open src/cart.js", status: "done", duration: "0.2 s" }] },
  { id: "fix", title: "Change the rounding", status: "running", body: "Editing src/cart.js" },
  { id: "test", title: "Run the test suite", status: "pending" },
] });
mount.append(trace, Button({ label: "Finish", variant: "outline", onClick: () => { trace.setStep("fix", { status: "done", duration: "1.6 s" }); trace.setStep("test", { status: "error", duration: "6.4 s", body: "1 of 212 tests failed." }); } }));` },
  ],
  TransferList: [
    { title: "Transfer list", code: `mount.append(TransferList({ label: "Table columns", defaultValue: ["name"], options: ["Name", "Email", "Role", "Joined"].map((label) => ({ value: label.toLowerCase(), label })) }));` },
  ],
  TreeSelect: [
    { title: "Tree select and cascader", code: `const tree = [{ value: "eng", label: "Engineering", children: [{ value: "web", label: "Web" }, { value: "mobile", label: "Mobile" }] }, { value: "design", label: "Design" }];
mount.append(TreeSelect({ label: "Team", options: tree, defaultValue: "web" }),
  Cascader({ label: "Location", options: [{ value: "eu", label: "Europe", children: [{ value: "de", label: "Germany", children: [{ value: "ber", label: "Berlin" }] }] }] }));` },
  ],
  TreeTable: [
    { title: "Tree table", code: `mount.append(TreeTable({
  label: "Project files", getSubRows: (row) => row.children, defaultExpandedIds: ["src"], searchable: true,
  columns: [{ key: "name", header: "Name", sortable: true }, { key: "size", header: "Size (kB)", align: "end", sortable: true }],
  rows: [{ id: "src", name: "src", size: 42, children: [{ id: "core", name: "core", size: 14, children: [{ id: "drag", name: "drag.js", size: 4 }] }, { id: "index", name: "index.js", size: 6 }] }, { id: "readme", name: "README.md", size: 9 }],
}));` },
  ],
  TreeView: [
    { title: "Tree view", code: `mount.append(TreeView({ label: "Project files", expanded: ["src"], items: [{ id: "src", label: "src", children: [{ id: "components", label: "components", children: [{ id: "button", label: "button.js" }] }, { id: "index", label: "index.js" }] }, { id: "readme", label: "README.md" }] }));` },
  ],
  Truncate: [
    { title: "Truncate", code: `mount.append(Truncate({ lines: 2, text: "Release 4.2 adds phone and card inputs, a gradient picker, row pinning, totals and cell-range copy in the data table, conversation pieces and an agent trace. ".repeat(2) }));` },
  ],
  Uploader: [
    { title: "Uploader with a local demo adapter", code: `// DEMO ONLY: this adapter reads the file in your browser and sends nothing. Names starting with "fail" are rejected on purpose.
const demoAdapter = {
  upload: (file, { signal, onProgress }) => new Promise((resolve, reject) => {
    if (file.name.startsWith("fail")) { setTimeout(() => reject(new Error("The demo server rejected this file.")), 700); return; }
    const reader = new FileReader();
    reader.onprogress = (event) => event.lengthComputable && onProgress(event.loaded, event.total);
    reader.onload = () => setTimeout(() => resolve({ bytesRead: reader.result.byteLength }), 400);
    reader.onerror = () => reject(reader.error);
    signal.addEventListener("abort", () => { reader.abort(); reject(new DOMException("Aborted", "AbortError")); });
    reader.readAsArrayBuffer(file);
  }),
};
mount.append(Uploader({ adapter: demoAdapter, label: "Documents", accept: [".pdf", ".png", ".jpg", ".txt"], maxSize: 5 * 1024 * 1024, hint: "PDF, PNG, JPG or TXT up to 5 MB. Try a file named fail.txt." }));` },
  ],
  UserCard: [
    { title: "User card", code: `mount.append(UserCard({ name: "Ana Ortiz", title: "Design lead", email: "ana@example.com", status: "away", actions: [Button({ label: "Message", size: "sm" })] }));` },
  ],
  VersionBadge: [
    { title: "Releases", code: `mount.append(VersionBadge({ version: "4.2.0", latest: "4.3.0" }), ChangelogList({ entries: [{ version: "4.2.0", date: "2026-12-18", items: [{ type: "added", text: "Phone and card inputs" }, { type: "fixed", text: "Right-click on open lists" }] }] }));` },
  ],
  VideoPlayer: [
    { title: "Video", code: `mount.append(VideoPlayer({ label: "Clip", title: "A clip", src: sample.video, chapters: [{ time: 0, label: "Start" }] }));` },
  ],
  VirtualList: [
    { title: "Virtual list", code: `mount.append(VirtualList({ label: "10,000 log lines", items: Array.from({ length: 10000 }, (_, i) => "Log line " + (i + 1)), height: 180 }));` },
  ],
  Wizard: [
    { title: "Three steps", code: `const out = h("p", { class: "ex-output", "aria-live": "polite" });
mount.append(Wizard({ label: "Sign-up", steps: [
  { label: "Account", content: Input({ label: "Work email", type: "email", required: true }) },
  { label: "Profile", content: Input({ label: "Display name", required: true }) },
  { label: "Confirm", content: h("p", {}, "Everything looks ready.") },
], onFinish: () => { out.textContent = "Signed up."; } }), out);` },
  ],
};
