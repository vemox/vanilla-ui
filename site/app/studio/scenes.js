import * as ui from "../../../src/index.js";
import { h } from "../../docs-kit/dom.js";

const ORDERS = [
  ["A-1042", "Ada Lovelace", "Paid", "€1,280"], ["A-1043", "Grace Hopper", "Pending", "€420"], ["A-1044", "Alan Turing", "Refunded", "€95"], ["A-1045", "Hedy Lamarr", "Paid", "€2,310"],
  ["A-1046", "Katherine Johnson", "Failed", "€64"], ["A-1047", "Margaret Hamilton", "Paid", "€780"], ["A-1048", "Dorothy Vaughan", "Pending", "€1,150"], ["A-1049", "Mary Jackson", "Paid", "€340"],
].map(([id, customer, status, amount]) => ({ id, customer, status, amount }));
const TONE = { Paid: "success", Pending: "warning", Refunded: "neutral", Failed: "error" };
const COLUMNS = [{ key: "id", header: "Order", sortable: true }, { key: "customer", header: "Customer", sortable: true }, { key: "status", header: "Status", cell: (value) => ui.Badge({ label: value, variant: TONE[value], size: "sm" }) }, { key: "amount", header: "Amount", align: "end" }];
const row = (...content) => h("div", { class: "sp-row" }, content);
const head = (title, lead, ...actions) => h("header", { class: "sp-head" }, h("div", {}, h("h1", {}, title), h("p", {}, lead)), row(...actions));
const card = (title, ...children) => ui.Card({ title, headingLevel: 2, children: h("div", { class: "sp-form" }, children) });

const MAKE = {
  dashboard: () => h("div", { class: "sp-page" },
    head("Orders", "Everything sold in the last 30 days.", ui.SegmentedControl({ ariaLabel: "Period", size: "sm", defaultValue: "30", options: [{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }] }), ui.Button({ label: "New order", size: "sm", iconStart: "plus" })),
    h("div", { class: "sp-stats" }, ui.Stat({ label: "Revenue", value: "€12,400", delta: 8, deltaText: "8 %" }), ui.Stat({ label: "Orders", value: "318", delta: 4, deltaText: "4 %" }), ui.Stat({ label: "Refunds", value: "1.2 %", delta: -2, deltaText: "0.3 points", goodWhen: "down" })),
    ui.DataTable({ label: "Orders", selectable: "multiple", columnToggle: false, searchable: false, pageSizeOptions: [10], rows: ORDERS.slice(0, 5), columns: COLUMNS }),
    h("div", { class: "sp-two" }, card("Storage", ui.UsageBar({ label: "Files", used: 12.6, limit: 15, unit: "GB" }), ui.ProgressBar({ label: "Import", value: 68, showValue: true })), card("Next steps", ui.Stepper({ steps: [{ label: "Cart" }, { label: "Address" }, { label: "Payment" }], current: 1 }))),
    ui.Alert({ variant: "info", title: "Payouts arrive on Monday", description: "Bank holidays move them by a day." })),
  parts: () => h("div", { class: "sp-page sp-columns" },
    card("Buttons", row(...["primary", "secondary", "outline", "ghost", "subtle", "destructive"].map((variant) => ui.Button({ label: variant[0].toUpperCase() + variant.slice(1), variant }))), row(ui.Button({ label: "Disabled", disabled: true }), ui.Button({ label: "Loading", loading: true }))),
    card("Navigation", ui.Breadcrumbs({ items: [{ label: "Projects", href: "#p" }, { label: "Atlas", href: "#a" }, { label: "Settings" }] }), ui.Tabs({ label: "Views", tabs: [{ id: "a", label: "Overview", content: "Three open tasks, due Friday." }, { id: "b", label: "Files", content: "12 files." }] }), ui.Pagination({ defaultPage: 3, pageCount: 9 })),
    card("Status", row(...Object.entries(TONE).map(([label, variant]) => ui.Badge({ label, variant }))), row(ui.ProgressRing({ label: "Done", value: 70 }), ui.Spinner({ label: "Loading" }), ui.Rating({ label: "Rating", defaultValue: 4 })), ui.Skeleton({ lines: 2 })),
    card("Disclosure", ui.Accordion({ defaultValue: ["a"], items: [{ id: "a", title: "How long does shipping take?", content: "Two to four working days." }, { id: "b", title: "Can I return an item?", content: "Within 30 days." }] }))),
  forms: () => h("div", { class: "sp-page sp-columns" },
    card("Create an account", ui.Input({ label: "Name", defaultValue: "Ada Lovelace" }), ui.Input({ label: "Work email", type: "email", defaultValue: "ada@acme", error: "This address looks incomplete." }), ui.PasswordInput({ label: "Password", description: "At least 12 characters." }), ui.Checkbox({ label: "I accept the terms", defaultChecked: true }), ui.Button({ label: "Create account", fullWidth: true })),
    card("Project settings", ui.Select({ label: "Region", defaultValue: "eu", options: [{ value: "eu", label: "Frankfurt" }, { value: "us", label: "Virginia" }] }), ui.DatePicker({ label: "Launch", defaultValue: "2026-03-12" }), ui.TagInput({ label: "Labels", defaultValue: ["design", "beta"] }), ui.Slider({ label: "Budget", min: 0, max: 100, defaultValue: 60 }), ui.Switch({ label: "Send a weekly report", defaultChecked: true }), ui.Textarea({ label: "Notes", rows: 3 }))),
  table: () => h("div", { class: "sp-page" }, head("Customers", "Sort, search and select."), ui.DataTable({ label: "Customers", selectable: "multiple", rows: ORDERS, columns: COLUMNS, pageSizeOptions: [10] })),
  reading: () => h("div", { class: "sp-page sp-reading" }, ui.Badge({ label: "Guide", variant: "primary", size: "sm" }), ui.Heading({ level: 1, size: "3xl", children: "Ship the smallest thing that is still whole" }), ui.Text({ size: "lg", tone: "muted", children: "How the Atlas team went from a plan to a release in nine working days." }),
    ui.Text({ children: ["Every release starts with one question: what would we miss if it were gone? The answer is short, and it is ", ui.Link({ href: "#more", children: "the whole plan" }), "."] }), ui.Blockquote({ children: "Make it work, then make it clear.", author: "Ben Okafor", source: "Team handbook" }), ui.Heading({ level: 2, size: "xl", children: "Start with the button" }), ui.Text({ children: "One component, one import, one element. There is nothing to configure before it shows." }),
    ui.CodeBlock({ language: "javascript", label: "Example", code: 'import { Button } from "@vemox/vanilla-ui";\n\ndocument.body.append(Button({ label: "Save" }));' }), ui.Note({ tone: "tip", title: "Good to know", children: "Light and dark share one set of names, so a page never asks which one it is in." })),
  overlays: () => h("div", { class: "sp-page sp-columns" },
    h("div", { class: "sp-float", "data-depth": "xl" }, h("h2", {}, "Delete this project?"), h("p", {}, "Its files are removed for everyone. You cannot undo this."), row(ui.Button({ label: "Keep it", variant: "outline" }), ui.Button({ label: "Delete", variant: "destructive" }))),
    h("div", { class: "sp-float", "data-depth": "lg" }, ui.Calendar({ label: "Stay", mode: "range", defaultMonth: "2026-03", defaultValue: { start: "2026-03-10", end: "2026-03-14" } })),
    h("div", { class: "sp-form" }, ...["success", "warning", "error", "info"].map((variant) => ui.Alert({ variant, title: { success: "Saved", warning: "Storage is almost full", error: "The upload stopped", info: "A new version is ready" }[variant], description: "This is what a message looks like." })), ui.Button({ label: "Open a dialog", variant: "outline", onClick: () => ui.Modal({ title: "A real dialog", children: h("p", {}, "It uses the same shadow, corner and veil.") }).open() }), ui.Button({ label: "Show a toast", variant: "outline", onClick: () => ui.toast({ title: "Saved", variant: "success" }) }))),
};

export const SCENES = [["dashboard", "Dashboard"], ["parts", "Components"], ["forms", "Forms"], ["table", "Data table"], ["reading", "Reading"], ["overlays", "Overlays"]].map(([id, label]) => ({ id, label }));
export const makeScene = (id) => MAKE[id]();
export const setScheme = (scheme) => ui.setTheme(scheme, { persist: false });
