/** The icon catalogue of the documentation, built from the registry itself so it cannot list an icon that is not there. */
export function iconCatalogue({ AppIcon, h, listIcons, toast }) {
  const icons = listIcons();
  const categories = [...new Set(icons.map((i) => i.category))];
  const search = h("input", { type: "search", class: "vui-control doc-icons__search", placeholder: "Search icons", "aria-label": "Search icons" });
  const category = h("select", { class: "vui-control", "aria-label": "Category" }, h("option", { value: "" }, "All categories"), categories.map((c) => h("option", { value: c }, c)));
  const size = h("input", { type: "range", min: "16", max: "64", step: "4", value: "24", "aria-label": "Preview size" });
  const colour = h("select", { class: "vui-control", "aria-label": "Preview colour" }, [["currentColor", "Text"], ["var(--vui-primary)", "Primary"], ["var(--vui-success)", "Success"], ["var(--vui-danger)", "Error"]].map(([value, text]) => h("option", { value }, text)));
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
  const items = icons.map(({ name, category: group }) => {
    const tile = h("button", { type: "button", class: "doc-icons__tile", "data-name": name }, AppIcon({ name }), h("span", {}, name));
    tile.addEventListener("click", () => {
      const usage = `AppIcon({ name: "${name}" })`;
      const nameButton = h("button", { type: "button", class: "doc-icons__copy", "data-copy": "name" }, "Copy name");
      const codeButton = h("button", { type: "button", class: "doc-icons__copy", "data-copy": "code" }, "Copy code");
      nameButton.addEventListener("click", () => copy(name));
      codeButton.addEventListener("click", () => copy(usage));
      detail.replaceChildren(h("strong", {}, name), ` · ${group} · `, h("code", {}, usage), " ", nameButton, " ", codeButton);
    });
    return { name, group, node: h("li", {}, tile) };
  });
  grid.append(...items.map((i) => i.node));
  const filter = () => {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    for (const item of items) {
      item.node.hidden = !item.name.includes(query) || Boolean(category.value && item.group !== category.value);
      if (!item.node.hidden) shown += 1;
    }
    count.textContent = `${shown} of ${items.length} icons`;
  };
  search.addEventListener("input", filter);
  category.addEventListener("change", filter);
  size.addEventListener("input", () => grid.style.setProperty("--doc-icon-size", `${size.value}px`));
  colour.addEventListener("change", () => grid.style.setProperty("--doc-icon-colour", colour.value));
  filter();
  return h("div", { class: "doc-demo doc-icons__panel" }, h("div", { class: "doc-icons__bar" }, search, category, h("label", {}, "Size ", size), colour), count, detail, grid);
}
