/** Try every theme transition with your own timing. */
export function transitionPlayground({ Button, THEME_TRANSITIONS, WIPE_DIRECTIONS, getTheme, h, listThemes, setTheme, transitionTheme }) {
  const select = (label, values, value) => {
    const node = h("select", { class: "vui-control", "aria-label": label }, values.map((v) => (typeof v === "string" ? h("option", { value: v }, v) : h("option", { value: v.id }, v.label))));
    node.value = value;
    return { node, field: h("label", { class: "doc-knob" }, label, node) };
  };
  const transition = select("Transition", [...THEME_TRANSITIONS], "circle");
  const theme = select("Theme", listThemes().filter((t) => t !== "system"), getTheme().theme === "dark" ? "light" : "dark");
  const easing = select("Easing", ["cubic-bezier(0.65, 0, 0.35, 1)", "linear", "ease-in-out", "cubic-bezier(0.22, 1, 0.36, 1)", "cubic-bezier(0.34, 1.56, 0.64, 1)"], "cubic-bezier(0.65, 0, 0.35, 1)");
  const direction = select("Wipe direction", [...WIPE_DIRECTIONS], "right");
  const duration = h("input", { type: "number", class: "vui-control", min: "100", max: "3000", step: "100", value: "700", "aria-label": "Duration in milliseconds" });
  const status = h("p", { role: "status" });
  let last = null;
  let before = getTheme().preference;

  async function play(name, origin) {
    status.textContent = `Playing ${name}`;
    await transitionTheme(name, { transition: transition.node.value, duration: Number(duration.value) || 700, easing: easing.node.value, direction: direction.node.value, origin, force: true });
    status.textContent = `Played ${transition.node.value} to ${name}`;
  }
  const run = Button({ label: "Play transition", onClick: () => {
    before = getTheme().preference;
    last = theme.node.value;
    play(last, run);
  } });
  const replay = Button({ label: "Replay", variant: "outline", onClick: async () => {
    if (!last) return;
    setTheme(before); // go back without animation, then run it again
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    play(last, replay);
  } });
  return h("div", { class: "doc-demo" },
    h("div", { class: "doc-knobs" }, transition.field, theme.field, h("label", { class: "doc-knob" }, "Duration (ms)", duration), easing.field, direction.field),
    h("div", { class: "doc-actions" }, run, replay), status);
}
