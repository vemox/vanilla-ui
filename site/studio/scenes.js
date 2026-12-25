/* What the theme studio shows: whole screens made of real components, so a change is judged where it will be used. */
import { TOKENS } from "./tokens.js";

const ORDERS = [
  { id: "A-1042", customer: "Ada Lovelace", status: "Paid", amount: "€1,280" },
  { id: "A-1043", customer: "Grace Hopper", status: "Pending", amount: "€420" },
  { id: "A-1044", customer: "Alan Turing", status: "Refunded", amount: "€95" },
  { id: "A-1045", customer: "Hedy Lamarr", status: "Paid", amount: "€2,310" },
  { id: "A-1046", customer: "Katherine Johnson", status: "Failed", amount: "€64" },
];
const TONE = { Paid: "success", Pending: "warning", Refunded: "neutral", Failed: "error" };

const block = (h, title, ...content) => h("section", { class: "sp-block" }, h("h2", { class: "sp-block__title" }, title), h("div", { class: "sp-block__body" }, content));
const row = (h, ...content) => h("div", { class: "sp-row" }, content);

function dashboard(lib) {
  const { h, Navbar, Avatar, IconButton, Button, Badge, Card, Stat, DataTable, UsageBar, ProgressBar, ActivityItem, SegmentedControl, Alert } = lib;
  return h("div", { class: "sp-app" },
    Navbar({ label: "Main", brand: "Acme", items: [{ label: "Orders", href: "#orders", current: true }, { label: "Customers", href: "#customers" }, { label: "Reports", href: "#reports" }],
      actions: row(h, IconButton({ icon: "bell", label: "Notifications", variant: "ghost", size: "sm" }), Avatar({ name: "Ada Lovelace", size: "sm" })) }),
    h("div", { class: "sp-page" },
      h("header", { class: "sp-head" }, h("div", {}, h("h1", { class: "sp-title" }, "Orders"), h("p", { class: "sp-lead" }, "Everything sold in the last 30 days.")),
        row(h, SegmentedControl({ ariaLabel: "Period", size: "sm", defaultValue: "30", options: [{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }] }), Button({ label: "New order", size: "sm", iconStart: "plus" }))),
      h("div", { class: "sp-stats" }, Stat({ label: "Revenue", value: "€12,400", delta: 8, deltaText: "8 %" }), Stat({ label: "Orders", value: "318", delta: 4, deltaText: "4 %" }), Stat({ label: "Refunds", value: "1.2 %", delta: -2, deltaText: "0.3 points", goodWhen: "down" })),
      h("div", { class: "sp-split" },
        DataTable({ label: "Orders", selectable: "multiple", columnToggle: false, searchable: false, pageSizeOptions: [10], rows: ORDERS,
          columns: [{ key: "id", header: "Order", sortable: true }, { key: "customer", header: "Customer", sortable: true }, { key: "status", header: "Status", cell: (value) => Badge({ label: value, variant: TONE[value], size: "sm" }) }, { key: "amount", header: "Amount", align: "end" }] }),
        h("div", { class: "sp-side" },
          Card({ title: "Storage", headingLevel: 2, children: h("div", { class: "sp-form" }, UsageBar({ label: "Files", used: 12.6, limit: 15, unit: "GB" }), ProgressBar({ label: "Import", value: 68, showValue: true })) }),
          Card({ title: "Activity", headingLevel: 2, children: h("ol", { class: "sp-list" }, ActivityItem({ actor: "Ana", action: "refunded", target: "A-1044", icon: "undo", time: Date.now() - 36e5 }), ActivityItem({ actor: "Ben", action: "packed", target: "A-1042", icon: "check", time: Date.now() - 9e6 })) }))),
      Alert({ variant: "info", title: "Payouts arrive on Monday", description: "Bank holidays move them by a day." })));
}

function forms(lib) {
  const { h, Card, Input, PasswordInput, Select, Checkbox, RadioCards, Switch, Slider, Textarea, Button, DatePicker, TagInput, NumberStepper, SegmentedControl, Badge } = lib;
  return h("div", { class: "sp-page sp-columns" },
    Card({ title: "Create an account", description: "It takes a minute.", headingLevel: 2, children: h("div", { class: "sp-form" },
      Input({ label: "Name", defaultValue: "Ada Lovelace" }), Input({ label: "Work email", type: "email", defaultValue: "ada@acme", error: "This address looks incomplete." }), PasswordInput({ label: "Password", description: "At least 12 characters." }),
      Checkbox({ label: "I accept the terms", defaultChecked: true }), Button({ label: "Create account", fullWidth: true }), Button({ label: "I have an account", variant: "ghost", fullWidth: true })) }),
    Card({ title: "Project settings", headingLevel: 2, children: h("div", { class: "sp-form" },
      Select({ label: "Region", defaultValue: "eu", options: [{ value: "eu", label: "Frankfurt" }, { value: "us", label: "Virginia" }, { value: "ap", label: "Tokyo" }] }), DatePicker({ label: "Launch", defaultValue: "2026-03-12" }), TagInput({ label: "Labels", defaultValue: ["design", "urgent"] }),
      Textarea({ label: "Notes", placeholder: "What should the team know?", rows: 3 }), Switch({ label: "Public page", defaultChecked: true }), Switch({ label: "Weekly report" })) }),
    Card({ title: "Plan", headingLevel: 2, actions: Badge({ label: "Trial", variant: "primary", size: "sm" }), children: h("div", { class: "sp-form" },
      RadioCards({ label: "Size", defaultValue: "team", options: [{ value: "solo", label: "Solo", description: "One person" }, { value: "team", label: "Team", description: "Shared projects" }] }), NumberStepper({ label: "Seats", defaultValue: 4, min: 1, max: 50 }), Slider({ label: "Monthly budget", min: 0, max: 500, step: 10, defaultValue: 180, formatValue: (v) => `€${v}` }),
      SegmentedControl({ label: "Billing", defaultValue: "year", options: [{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }] }), Input({ label: "Coupon", disabled: true, placeholder: "Not on this plan" }), row(h, Button({ label: "Save changes" }), Button({ label: "Cancel", variant: "outline" }))) }));
}

function pieces(lib) {
  const { h, Button, IconButton, Badge, Tag, Alert, Tabs, SegmentedControl, Pagination, Breadcrumbs, AvatarGroup, ProgressBar, ProgressRing, Spinner, Tooltip, DropdownMenu, Modal, Calendar, Stepper, Accordion, Rating, Kbd, toast, Skeleton } = lib;
  const variants = ["primary", "secondary", "outline", "ghost", "subtle", "destructive"];
  const menuButton = Button({ label: "Open menu", variant: "outline", iconEnd: "chevron-down" });
  const tipButton = IconButton({ icon: "help", label: "Help", variant: "outline" });
  const dialog = Modal({ title: "Delete this project?", description: "Its files go with it. This cannot be undone.", children: "The team keeps access until tonight.", footer: [Button({ label: "Keep it", variant: "outline", onClick: () => dialog.close() }), Button({ label: "Delete", variant: "destructive", onClick: () => dialog.close() })] });
  return h("div", { class: "sp-page sp-board" },
    block(h, "Buttons", row(h, variants.map((variant) => Button({ label: variant[0].toUpperCase() + variant.slice(1), variant }))), row(h, Button({ label: "Small", size: "sm" }), Button({ label: "Normal" }), Button({ label: "Large", size: "lg" }), Button({ label: "Saving", loading: true }), Button({ label: "Disabled", disabled: true }))),
    block(h, "Menus and dialogs", row(h, DropdownMenu({ trigger: menuButton, label: "Actions", items: [{ label: "Edit", icon: "edit", shortcut: "E" }, { label: "Duplicate", icon: "copy" }, { type: "separator" }, { label: "Delete", icon: "trash", destructive: true }] }), Button({ label: "Open dialog", variant: "outline", onClick: () => dialog.open() }),
      Button({ label: "Show toast", variant: "outline", onClick: () => toast({ title: "Saved", description: "Your changes are live.", variant: "success" }) }), tipButton, Tooltip({ trigger: tipButton, content: "A tooltip" }))),
    block(h, "Badges and tags", row(h, ["neutral", "primary", "success", "warning", "error", "info"].map((variant) => Badge({ label: variant[0].toUpperCase() + variant.slice(1), variant }))), row(h, Tag({ label: "design" }), Tag({ label: "urgent", onRemove: () => {} }), Kbd({ keys: ["Ctrl", "K"] }), Rating({ label: "Rating", defaultValue: 4, readOnly: true }))),
    block(h, "Messages", Alert({ variant: "success", title: "Payment received" }), Alert({ variant: "warning", title: "Trial ending", description: "Three days left." }), Alert({ variant: "error", title: "Upload failed", description: "Try again in a moment." })),
    block(h, "Navigation", Breadcrumbs({ items: [{ label: "Projects", href: "#p" }, { label: "Atlas", href: "#a" }, { label: "Settings" }] }), Tabs({ label: "Views", tabs: [{ id: "a", label: "Overview", content: "Three open tasks, due Friday." }, { id: "b", label: "Files", content: "12 files." }, { id: "c", label: "History", content: "No changes this week." }] }),
      SegmentedControl({ ariaLabel: "Layout", defaultValue: "list", options: [{ value: "list", label: "List" }, { value: "board", label: "Board" }, { value: "month", label: "Month" }] }), Pagination({ defaultPage: 3, pageCount: 9 })),
    block(h, "Progress", Stepper({ steps: [{ label: "Cart" }, { label: "Address" }, { label: "Payment" }], current: 1 }), ProgressBar({ label: "Upload", value: 62, showValue: true }), row(h, ProgressRing({ label: "Done", value: 70 }), Spinner({ label: "Loading" }), AvatarGroup({ people: [{ name: "Ada L" }, { name: "Grace H" }, { name: "Alan T" }, { name: "Lin T" }], max: 3 })), Skeleton({ lines: 2 })),
    block(h, "Calendar", Calendar({ label: "Stay", mode: "range", defaultMonth: "2026-03", defaultValue: { start: "2026-03-10", end: "2026-03-14" }, bordered: true })),
    block(h, "Disclosure", Accordion({ defaultValue: ["a"], items: [{ id: "a", title: "How long does shipping take?", content: "Two to four working days." }, { id: "b", title: "Can I return an item?", content: "Within 30 days." }, { id: "c", title: "Do you ship abroad?", content: "To 40 countries." }] })));
}

function reading(lib) {
  const { h, Heading, Text, Link, Blockquote, CodeBlock, PricingCard, Badge, Table, Note } = lib;
  return h("div", { class: "sp-page sp-reading" },
    h("article", { class: "sp-article" }, Badge({ label: "Guide", variant: "primary", size: "sm" }), Heading({ level: 1, size: "3xl", children: "Ship the smallest thing that is still whole" }),
      Text({ size: "lg", tone: "muted", children: "How the Atlas team went from a plan to a release in nine working days." }),
      Text({ children: ["Every release starts with one question: what would we miss if it were gone? The answer is short, and it is ", Link({ href: "#more", children: "the whole plan" }), "."] }),
      Blockquote({ children: "Make it work, then make it clear.", author: "Ben Okafor", source: "Team handbook" }),
      Heading({ level: 2, size: "xl", children: "Start with the button" }),
      Text({ children: "One component, one import, one element. There is nothing to configure before it shows." }),
      CodeBlock({ language: "javascript", label: "Example", code: 'import { Button, toast } from "@vemox/vanilla-ui";\n\n// returns a real <button>\ndocument.body.append(Button({\n  label: "Save",\n  onClick: () => toast({ title: "Saved" }),\n}));' }),
      Note({ tone: "tip", title: "Good to know", children: "Light and dark share one set of names, so a page never asks which one it is in." }),
      Table({ caption: "Plans", columns: [{ key: "plan", header: "Plan" }, { key: "seats", header: "Seats", align: "end" }, { key: "price", header: "Price", align: "end" }], rows: [{ plan: "Solo", seats: "1", price: "0 €" }, { plan: "Team", seats: "10", price: "49 €" }] })),
    h("aside", { class: "sp-prices" }, PricingCard({ name: "Solo", price: "€0", period: "/ month", features: ["1 project", "Community help"], action: { label: "Start free" } }), PricingCard({ name: "Team", price: "€24", period: "/ month", featured: true, badge: "Popular", features: ["Unlimited projects", "Priority help", "Audit log"], action: { label: "Choose Team" } })));
}

function palette(lib) {
  const { h } = lib;
  const swatch = (token) => h("li", { class: "sp-swatch" }, h("span", { class: "sp-swatch__chip", style: { background: `var(${token.name})` } }), h("span", { class: "sp-swatch__name" }, token.short), h("span", { class: "sp-swatch__value", "data-token": token.name }));
  const colours = (group) => block(h, group, h("ul", { class: "sp-swatches", role: "list" }, TOKENS.filter((t) => t.group === group && t.type === "color").map(swatch)));
  return h("div", { class: "sp-page sp-palette" },
    colours("Main colours"), colours("Surfaces"), colours("Text"), colours("Lines"), colours("Status"),
    block(h, "Type", h("div", { class: "sp-type" }, ["2xl", "xl", "lg", "md", "sm", "xs"].map((size) => h("p", { style: { fontSize: `var(--vui-text-${size})`, fontWeight: /l/.test(size) ? "var(--vui-weight-semibold)" : null } }, "The quick brown fox jumps over the lazy dog", h("span", {}, `text-${size}`))))),
    block(h, "Corners", h("div", { class: "sp-shapes" }, ["sm", "md", "lg", "xl", "full"].map((size) => h("div", { style: { borderRadius: `var(--vui-radius-${size})` } }, size)))),
    block(h, "Shadows", h("div", { class: "sp-shapes" }, ["sm", "md", "lg", "xl"].map((size) => h("div", { style: { boxShadow: `var(--vui-shadow-${size})`, borderRadius: "var(--vui-radius-lg)" } }, size)))));
}

export const SCENES = [
  { id: "dashboard", label: "Dashboard", make: dashboard },
  { id: "pieces", label: "Components", make: pieces },
  { id: "forms", label: "Forms", make: forms },
  { id: "reading", label: "Text", make: reading },
  { id: "palette", label: "Palette", make: palette },
];
