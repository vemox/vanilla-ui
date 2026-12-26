import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Keyboard shortcut, e.g. `Kbd({ keys: ["Ctrl", "K"] })`.
 * @param {{ keys: string[] }} options
 */
export function Kbd({ keys = [] } = {}) {
  keys ??= [];
  assertProp(keys.length, "Kbd needs `keys`");
  const root = h("kbd", { class: "vui-kbd" }, ...keys.flatMap((key, i) => [i ? h("span", { class: "vui-kbd__plus" }, "+") : null, h("kbd", { class: "vui-kbd__key" }, key)]));
  return defineComponent(root, "kbd", new Disposer(), {});
}
