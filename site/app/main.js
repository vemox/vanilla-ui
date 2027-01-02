import "../docs-kit/layers.css";
import "../../src/styles/index.css";
import "../../src/themes/index.css";
import "../docs-kit/tokens.css";
import "../docs-kit/derived.css";
import "../docs-kit/base.css";
import "../docs-kit/shell.css";
import "../docs-kit/controls.css";
import "../docs-kit/pages.css";
import "../docs-kit/lens.css";
import "../docs-kit/studio/studio.css";
import "./examples.css";
import "./content.css";
import * as lib from "../../src/index.js";
import { createDocs } from "../docs-kit/docs.js";
import { sample } from "../samples.js";
import config from "./docs.config.js";
import { catalog, content } from "./content.js";
import { failures } from "./examples.js";
import { leaveKeysToDemos } from "./keys.js";
import { followScheme } from "./scheme.js";
import { onTheme, theme } from "../docs-kit/theme.js";
import { build, fullValues } from "../docs-kit/studio/model.js";
import { currentState } from "../docs-kit/studio/wear.js";

const THEMES = { nord: "Nord", midnight: "Midnight", dracula: "Dracula", solarized: "Solarized" };
const isPreview = location.hash === "#/studio-preview" && window.parent !== window;

window.vui = lib;
for (const [name, label] of Object.entries(THEMES)) lib.registerTheme(name, { label, category: "Bundled" });
document.getElementById("app").replaceChildren();
if (!isPreview) followScheme(lib);
if (!isPreview) {
  const hosts = ".dk-stage__host, .dk-call__stage, .dk-gallery__stage, .dk-example__stage, .dk-bench__host, .dk-hero__host, .dk-palette__stage, body > [data-vui]";
  let built = null;
  const root = document.documentElement;
  const paintHost = (host) => {
    const values = fullValues(built ?? (built = build(currentState())), theme.scheme);
    const own = root.dataset.theme === "light" || root.dataset.theme === "dark";
    host.toggleAttribute("data-named-theme", !own && host.parentElement !== document.body);
    for (const [name, value] of Object.entries(values)) {
      if (name !== "color-scheme" && !String(name).startsWith("--vui-")) continue;
      if (own) host.style.setProperty(name, value);
      else host.style.removeProperty(name);
    }
  };
  const paintAll = () => document.querySelectorAll(hosts).forEach(paintHost);
  onTheme((_now, derived) => { built = derived?.built ?? null; paintAll(); });
  const watch = new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches(hosts)) paintHost(node);
      node.querySelectorAll(hosts).forEach(paintHost);
    }
  });
  watch.observe(root, { childList: true, subtree: true });
  new MutationObserver(paintAll).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
}
leaveKeysToDemos(() => createDocs(config, content));
window.vuiSite = { catalog, failures, sample, routes: catalog.components.map((component) => component.href), iconCount: lib.listIcons().length };
