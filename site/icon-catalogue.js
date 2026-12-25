/** The icon catalogue of the documentation, built from the registry itself so it cannot list an icon that is not there. */
export function iconCatalogue({ AppIcon, Input, NativeSelect, Slider, h, listIcons, toast }) {
  const icons = listIcons();
  const categories = [...new Set(icons.map((i) => i.category))];
  let query = "";
  let group = "";
  const search = Input({ type: "search", label: "Search icons", placeholder: "arrow, file, user", onInput: (value) => { query = value.trim().toLowerCase(); filter(); } });
  const category = NativeSelect({ label: "Category", options: [{ value: "", label: "All" }, ...categories.map((c) => ({ value: c, label: c }))], defaultValue: "", onChange: (value) => { group = value; filter(); } });
  const size = Slider({ label: "Size", min: 16, max: 64, step: 4, defaultValue: 24, formatValue: (v) => `${v} px`, onInput: (value) => grid.style.setProperty("--doc-icon-size", `${value}px`) });
  const colour = NativeSelect({ label: "Colour", defaultValue: "currentColor", options: [["currentColor", "Text"], ["var(--vui-primary)", "Primary"], ["var(--vui-success)", "Success"], ["var(--vui-danger)", "Error"]].map(([value, label]) => ({ value, label })), onChange: (value) => grid.style.setProperty("--doc-icon-colour", value) });
  const count = h("p", { class: "doc-icons__count", role: "status" });
  const detail = h("p", { class: "doc-icons__detail" }, "No icon chosen.");
  const grid = h("ul", { class: "doc-icons" });

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied", description: text });
    } catch {
      toast({ title: "Copy this", description: text });
    }
  };
  const items = icons.map(({ name, category: kind }) => {
    const tile = h("button", { type: "button", class: "doc-icons__tile", "data-name": name }, AppIcon({ name }), h("span", {}, name));
    tile.addEventListener("click", () => {
      const usage = `AppIcon({ name: "${name}" })`;
      const nameButton = h("button", { type: "button", class: "doc-icons__copy", "data-copy": "name" }, "Copy name");
      const codeButton = h("button", { type: "button", class: "doc-icons__copy", "data-copy": "code" }, "Copy code");
      nameButton.addEventListener("click", () => copy(name));
      codeButton.addEventListener("click", () => copy(usage));
      detail.replaceChildren(h("strong", {}, name), ` · ${kind} · `, h("code", {}, usage), " ", nameButton, " ", codeButton);
    });
    return { name, group: kind, node: h("li", {}, tile) };
  });
  grid.append(...items.map((i) => i.node));
  const filter = () => {
    let shown = 0;
    for (const item of items) {
      item.node.hidden = !item.name.includes(query) || Boolean(group && item.group !== group);
      if (!item.node.hidden) shown += 1;
    }
    count.textContent = `${shown} of ${items.length} icons`;
  };
  filter();
  return h("div", { class: "doc-demo doc-icons__panel" }, h("div", { class: "doc-icons__bar" }, search, category, size, colour), count, detail, grid);
}
