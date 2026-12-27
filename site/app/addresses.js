import { slug } from "../docs-kit/dom.js";

const SECTIONS = { preview: "", playground: "", examples: "variants", "usage-notes": "usage", events: "options", "events-and-methods": "options", keyboard: "accessibility" };

export function currentAddress(path, catalog) {
  const [kind = "", id = "", section = ""] = path.split("/").filter(Boolean);
  if (kind === "components" && id) {
    const item = catalog.byId.get(id) ?? catalog.byName.get(id);
    const place = SECTIONS[section] ?? section;
    return `/components/${item?.id ?? id}${place ? `/${place}` : ""}`;
  }
  if (kind === "icons" || kind === "utilities") return `/guides/${kind}${id ? `/${slug(id)}` : ""}`;
  if (kind === "landing" || kind === "overview") return "/";
  return path;
}
