import { h } from "../../core/element.js";
import { msg } from "../../core/i18n.js";
import { Avatar } from "./avatar.js";
import { make } from "./content-shared.js";

/**
 * Overlapping avatars with a "+N" overflow.
 * @param {{ people?: { name: string, src?: string }[], max?: number, size?: import("../../types.js").Size, label?: string, className?: string }} [options]
 */
export function AvatarGroup({ people = [], max = 4, size = "md", label = msg("People"), className } = {}) {
  people ??= [];
  const avatars = people.slice(0, max).map((p) => Avatar({ ...p, size }));
  const rest = people.length - avatars.length;
  const root = h("div", { role: "group", "aria-label": label, class: ["vui-avatars", className] }, ...avatars,
    rest > 0 ? h("span", { class: "vui-avatar", "data-size": size, role: "img", "aria-label": msg("{n} more: {names}", { n: rest, names: people.slice(max).map((p) => p.name).join(", ") }) }, `+${rest}`) : null);
  return make(root, "avatar-group");
}
