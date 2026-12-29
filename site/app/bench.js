/*
Design read — docs chrome
Subject & job: a developer tries Vanilla UI and copies the call.
Direction: the same precise instrument, centered, quieter motion.
Structure: 90rem frame, shared left edge, one live bench above the gallery.
Type: Instrument Sans and IBM Plex Mono, unchanged.
Colour: teal accent on --dk-* only. Specimens take --vui-* on their host.
Shape: hairlines, no glass, no extra cards.
Motion: header marker travels and reverses; stages resolve with clip-path.
Reduced motion: durations are 0 and every control still works.
Not verified: Firefox, Safari, and a physical phone.
Rejected: a second palette, a page cross-fade, and any chart.
*/
import { Button } from "../../src/entries/button.js";
import { DataTable } from "../../src/entries/data-table.js";
import { Input } from "../../src/entries/input.js";
import { Modal } from "../../src/entries/modal.js";
import { SegmentedControl } from "../../src/entries/segmented-control.js";
import { Tabs } from "../../src/entries/tabs.js";
import { Toaster } from "../../src/entries/toaster.js";
import { h } from "../docs-kit/dom.js";

const ROWS = [
  { id: "button", name: "Button", state: "Open", owner: "Actions" },
  { id: "tabs", name: "Tabs", state: "Open", owner: "Navigation" },
  { id: "table", name: "Data table", state: "Shipped", owner: "Data" },
  { id: "modal", name: "Modal", state: "Open", owner: "Overlays" },
  { id: "toast", name: "Toast", state: "Shipped", owner: "Feedback" },
];

export function bench() {
  const host = h("div", { class: "dk-bench__host" });
  const toaster = Toaster({ container: host, position: "bottom-center", label: "Workspace notices" });
  const note = Input({ label: "Release note", placeholder: "What shipped" });
  const preview = Modal({
    title: "Release note",
    description: "This is the real Modal. Escape or Close dismisses it and returns focus.",
    children: h("p", {}, "The note field stays in the workspace. Nothing here is a picture of a component."),
  });
  const close = Button({ label: "Close", onClick: () => preview.close() });
  preview.setFooter(close);
  host.append(preview);

  const save = Button({
    label: "Save note",
    onClick: () => {
      const text = note.getValue().trim();
      toaster.show({ title: text ? "Note saved" : "Nothing to save", description: text || "Write a note first.", variant: text ? "success" : "warning" });
    },
  });
  const open = Button({ label: "Open dialog", variant: "outline", onClick: () => preview.open() });
  const table = DataTable({
    label: "Library queue",
    searchable: true,
    pageSize: 5,
    columns: [
      { key: "name", header: "Name" },
      { key: "state", header: "State" },
      { key: "owner", header: "Area" },
    ],
    rows: ROWS,
  });
  const filter = SegmentedControl({
    label: "Show",
    options: [{ value: "all", label: "All" }, { value: "open", label: "Open" }],
    defaultValue: "all",
    onChange: (value) => table.setState({ query: value === "open" ? "Open" : "" }),
  });
  const notePane = h("div", { class: "bench-stack" }, note, h("div", { class: "bench-row" }, save, open));
  const queue = h("div", { class: "bench-stack" }, filter, table, notePane);
  const tabs = Tabs({
    label: "Workspace",
    tabs: [
      { id: "queue", label: "Queue", content: queue },
      { id: "checks", label: "Checks", content: h("p", { class: "bench-stack" }, "Queue holds the table, the note and the dialog. This tab is the same Tabs component.") },
    ],
  });
  host.append(toaster, tabs);
  const node = h("div", { class: "dk-bench" }, host, h("p", { class: "dk-bench__caption" }, "A live workspace of Vanilla UI. Tabs, the table, the field, the dialog and the toast are the real components."));
  return {
    node,
    destroy() {
      preview.destroy?.();
      tabs.destroy?.();
      table.destroy?.();
      filter.destroy?.();
      note.destroy?.();
      save.destroy?.();
      open.destroy?.();
      close.destroy?.();
      toaster.destroy?.();
      host.replaceChildren();
    },
  };
}
