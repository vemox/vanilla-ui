import { msg } from "../../core/i18n.js";
import { h, withDefaults } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { formatFileSize } from "../../core/utilities.js";
import { getLanguage, listLanguages } from "../code/registry.js";
import { CodeBlock } from "../content/code-block.js";
import { MediaPlayer } from "./media-player.js";
import { mediaUrl } from "./media-url.js";

const TEXT_TYPES = /^text\/|^application\/(json|xml|javascript|x-sh|x-yaml|yaml|toml|sql)\b/;
const extensionOf = (name) => /\.([\w+#-]+)$/.exec(name ?? "")?.[1].toLowerCase() ?? "";
const languageFor = (name) => listLanguages().find((language) => language.extensions.includes(extensionOf(name)))?.id;

/** "image" | "video" | "audio" | "pdf" | "text" | "file" for a media type and file name. */
export function previewKind(type = "", name = "") {
  const extension = extensionOf(name);
  if (/^image\//.test(type) || (!type && /^(png|jpe?g|gif|webp|avif|svg)$/.test(extension))) return "image";
  if (/^video\//.test(type) || (!type && /^(mp4|webm|ogv|mov)$/.test(extension))) return "video";
  if (/^audio\//.test(type) || (!type && /^(mp3|wav|ogg|m4a|flac|aac)$/.test(extension))) return "audio";
  if (type === "application/pdf" || (!type && extension === "pdf")) return "pdf";
  if (TEXT_TYPES.test(type) || languageFor(name)) return "text";
  return "file";
}

/**
 * Preview of one file or attachment: images, audio, video, PDF and text (highlighted by file name); anything else is
 * shown as a card with a download link. File contents are never run as markup.
 * - [options] file (File or Blob) or src, name, type, size, maxTextBytes (default 200 000), height
 * @param {{ file?: Blob, src?: string, name?: string, type?: string, size?: number, maxTextBytes?: number, height?: string, className?: string }} options
 */
export function FilePreview(options) {
  const props = withDefaults({ maxTextBytes: 200_000 }, options);
  warnUnless(props.file || props.src, "FilePreview needs a `file` or a `src`");
  const name = props.name ?? /** @type {File|undefined} */ (props.file)?.name ?? String(props.src ?? "").split(/[?#]/)[0].split("/").pop() ?? "";
  const type = props.type ?? props.file?.type ?? "";
  const size = props.size ?? props.file?.size;
  const kind = previewKind(type, name);
  const disposer = new Disposer();
  let url = props.src ? mediaUrl(props.src) : null;
  if (props.file) {
    // the type is fixed here: a PDF stays a PDF, anything unknown is only ever downloaded
    const safeType = kind === "pdf" ? "application/pdf" : kind === "file" || kind === "text" ? "application/octet-stream" : type;
    url = URL.createObjectURL(new Blob([props.file], { type: safeType }));
    const made = url;
    disposer.add(() => URL.revokeObjectURL(made));
  }
  const body = h("div", { class: "vui-preview__body", style: props.height ? { height: props.height } : {} });
  const download = url ? h("a", { class: "vui-preview__download", href: url, download: name || true, rel: "noopener noreferrer" }, AppIcon({ name: "download" }), msg("Download")) : null;
  const root = h("figure", { class: ["vui-preview", props.className], "data-kind": kind },
    body,
    h("figcaption", { class: "vui-preview__bar" }, h("span", { class: "vui-preview__name" }, name || msg("File")), size === undefined ? null : h("span", { class: "vui-preview__size" }, formatFileSize(size)), download));

  const card = (message) => body.replaceChildren(h("div", { class: "vui-preview__card" }, AppIcon({ name: "file" }), h("p", {}, message)));
  let destroyed = false;
  const children = [];
  disposer.add(() => { destroyed = true; for (const child of children) child.destroy(); });

  if (!url && !(kind === "text" && props.file)) card(msg("This address is not allowed."));
  else if (kind === "image") {
    const image = h("img", { class: "vui-preview__image", src: url, alt: name });
    image.addEventListener("error", () => card(msg("The image could not be loaded.")), { once: true });
    body.append(image);
  } else if (kind === "video" || kind === "audio") {
    const player = MediaPlayer({ label: name || msg("Media"), src: url, kind });
    children.push(player);
    body.append(player);
  } else if (kind === "pdf" && props.file) {
    body.append(h("iframe", { class: "vui-preview__frame", src: url, title: name || msg("PDF document") }));
  } else if (kind === "text" && props.file) {
    card(msg("Loading…"));
    props.file.slice(0, props.maxTextBytes).text().then((text) => {
      if (destroyed) return;
      const block = CodeBlock({ code: text, language: getLanguage(languageFor(name)).id, label: name || msg("File contents"), lineNumbers: true });
      children.push(block);
      body.replaceChildren(block);
      if (props.file.size > props.maxTextBytes) body.append(h("p", { class: "vui-preview__note" }, msg("Only the first {size} are shown.", { size: formatFileSize(props.maxTextBytes) })));
    }, () => { if (!destroyed) card(msg("The file could not be read.")); });
  } else card(msg("No preview for this kind of file."));

  return defineComponent(root, "file-preview", disposer, { kind });
}
