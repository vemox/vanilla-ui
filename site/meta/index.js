import actions from "./actions.js";
import inputs from "./inputs.js";
import selection from "./selection.js";
import dates from "./dates.js";
import files from "./files.js";
import data from "./data.js";
import navigation from "./navigation.js";
import overlays from "./overlays.js";
import feedback from "./feedback.js";
import layout from "./layout.js";
import content from "./content.js";
import motion from "./motion.js";
import developer from "./developer.js";
import media from "./media.js";

/** Sidebar order. Editors and media live in content.js but get their own groups. */
export const CATEGORIES = {
  Actions: actions, Inputs: inputs, Selection: selection, "Dates and time": dates, Files: files, "Data display": data, Navigation: navigation,
  Overlays: overlays, Feedback: feedback, Layout: layout, Content: content, Motion: motion, Developer: developer, Media: media,
};
const OWN_GROUP = { RichTextEditor: "Editors", CodeEditor: "Editors", CodeBlock: "Editors", MediaPlayer: "Media", MediaGallery: "Media", LightboxImage: "Media", CompareSlider: "Media" };

export const META = Object.fromEntries(Object.entries(CATEGORIES).flatMap(([category, group]) =>
  Object.entries(group).map(([name, entry]) => [name, { category: OWN_GROUP[name] ?? category, ...entry }])));
export const CATEGORY_ORDER = ["Actions", "Inputs", "Selection", "Dates and time", "Files", "Data display", "Developer", "Editors", "Media", "Navigation", "Overlays", "Feedback", "Layout", "Content", "Motion"];
