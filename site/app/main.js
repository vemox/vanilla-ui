/*
 * The vanilla-ui documentation site and landing page. `npm run dev` serves it; `npm run build:site` writes it to
 * docs/ as one classic script and one stylesheet, so it opens from GitHub Pages under any path and from file://.
 */
import "../../src/styles/index.css";
import "../../src/themes/index.css";
import "./site.css";
import "./studio.css";
import "./examples.css";
import * as lib from "../../src/index.js";
import { startSite } from "./frame.js";
import { startPreview } from "../studio/preview.js";

// The library is on window for anyone who wants to try it from the console (the browser tests use it too).
window.vui = lib;
// The theme studio shows its preview in a frame of this same page, so the built site stays one script and one stylesheet.
if (location.hash === "#/studio-preview" && window.parent !== window) startPreview(lib);
else startSite(lib);
