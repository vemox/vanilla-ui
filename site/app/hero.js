import { AvatarGroup } from "../../src/entries/avatar-group.js";
import { Badge } from "../../src/entries/badge.js";
import { Button } from "../../src/entries/button.js";
import { Card } from "../../src/entries/card.js";
import { ProgressBar } from "../../src/entries/progress-bar.js";
import { SegmentedControl } from "../../src/entries/segmented-control.js";
import { Stat } from "../../src/entries/stat.js";
import { h } from "../docs-kit/dom.js";

const RANGES = {
  week: [
    ["€12.4k", 8, "8%"],
    ["186", 4, "4%"],
    ["86 ms", -11, "11%"],
  ],
  month: [
    ["€48.2k", 12, "12%"],
    ["1,284", 6, "6%"],
    ["91 ms", -18, "18%"],
  ],
};

export function spotlight() {
  const revenue = Stat({ label: "Revenue", value: "€12.4k", delta: 8, deltaText: "8%" });
  const signups = Stat({ label: "Signups", value: "186", delta: 4, deltaText: "4%" });
  const latency = Stat({ label: "Response", value: "86 ms", delta: -11, deltaText: "11%", goodWhen: "down" });
  const stats = [revenue, signups, latency];
  const progress = ProgressBar({ label: "Rollout", value: 72, showValue: true });
  const note = h("p", { class: "hero-note", role: "status" }, "Ready to ship");
  const range = SegmentedControl({
    label: "Range",
    fullWidth: true,
    options: [{ value: "week", label: "This week" }, { value: "month", label: "This month" }],
    defaultValue: "week",
    onChange: (value) => {
      const next = RANGES[value] ?? RANGES.week;
      stats.forEach((stat, i) => stat.setValue(next[i][0], next[i][1], next[i][2]));
      note.textContent = value === "month" ? "A month of the same components." : "Ready to ship";
    },
  });
  const preview = Button({ label: "Preview", variant: "outline", onClick: () => { note.textContent = "Preview opened"; } });
  const publish = Button({ label: "Publish", onClick: () => { note.textContent = "Published just now"; } });
  const people = AvatarGroup({
    label: "People on this release",
    size: "sm",
    max: 4,
    people: [{ name: "Amina Cole" }, { name: "Leo Park" }, { name: "Noor Shah" }, { name: "Jules Berg" }, { name: "Sam Ito" }],
  });
  const card = Card({
    title: "Release 0.1",
    headingLevel: 2,
    description: "Stats, a rollout, and the people shipping it.",
    children: h("div", { class: "hero-stack" },
      h("div", { class: "hero-top" }, Badge({ label: "Live", variant: "success", dot: true }), people),
      h("div", { class: "hero-stats" }, ...stats),
      h("div", { class: "hero-progress" }, h("p", {}, "Rollout"), progress),
      range,
      note),
    footer: h("div", { class: "hero-actions" }, preview, publish),
  });
  const host = h("div", { class: "dk-hero__host" }, card);
  return {
    node: host,
    destroy() {
      card.destroy?.();
      range.destroy?.();
      progress.destroy?.();
      people.destroy?.();
      preview.destroy?.();
      publish.destroy?.();
      for (const stat of stats) stat.destroy?.();
    },
  };
}
