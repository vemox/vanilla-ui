const PATHS = {
  search: "M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM10.5 10.5 14 14",
  sun: "M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1",
  moon: "M13.5 9.6A6 6 0 0 1 6.4 2.5a6 6 0 1 0 7.1 7.1Z",
  play: "M4.5 2.5v11l9-5.5Z",
  motion: "M1.5 8h2.5l2-5 4 10 2-5h2.5",
  pause: "M5 2.5v11M11 2.5v11",
  shuffle: "M1.5 4.5H4l6 7h4M1.5 11.5H4L5.6 9.6M8.4 6.4 10 4.5h4M12 2.5l2 2-2 2M12 9.5l2 2-2 2",
  menu: "M2 4.5h12M2 8h12M2 11.5h12",
  copy: "M5.5 5.5h8v8h-8ZM10.5 5.5v-3h-8v8h3",
  check: "M2.5 8.5 6 12l7.5-8",
  close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
  left: "M13.5 8h-11M6.5 4l-4 4 4 4",
  right: "M2.5 8h11M9.5 4l4 4-4 4",
  up: "M3.5 10 8 5.5l4.5 4.5",
  down: "M3.5 6 8 10.5 12.5 6",
  undo: "M5.5 3 2.5 6l3 3M3 6h6.5a4 4 0 0 1 0 8H6",
  redo: "M10.5 3l3 3-3 3M13 6H6.5a4 4 0 0 0 0 8H10",
  reset: "M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3",
  save: "M2.5 2.5h8.8l2.2 2.2v8.8h-11ZM5 2.5v3.5h5V2.5M5 13.5v-4h6v4",
  download: "M8 2v8.5M4.5 7 8 10.5 11.5 7M2.5 13.5h11",
  upload: "M8 10.5V2M4.5 5.5 8 2l3.5 3.5M2.5 13.5h11",
  link: "M6.5 9.5l3-3M7 4.5l1.8-1.8a3 3 0 0 1 4.3 4.3L11.5 8.6M9 11.5l-1.8 1.8a3 3 0 0 1-4.3-4.3L4.5 7.4",
  pick: "M2.5 2.5l4.3 11 1.8-4.9 4.9-1.8ZM9.5 9.5l4 4",
  dropper: "M9 4.5 11.5 7M7.6 5.9l-4.8 4.8-.8 3.3 3.3-.8L10 8.4M8.5 4 12 7.5M10 5.5l1.7-1.7a1.5 1.5 0 0 1 2 0 1.5 1.5 0 0 1 0 2L12 7.5",
  eye: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  trash: "M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 6.5v4.5M9.3 6.5v4.5",
  code: "M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4",
  warn: "M8 2.5 14.5 13.5h-13ZM8 6.5v3.5M8 11.4v.4",
  open: "M9.5 2.5h4v4M13.5 2.5l-5 5M6.5 3.5h-4v10h10v-4",
  chevron: "M4 6.5 8 10.5 12 6.5",
  screen: "M2 3h12v8H2ZM6 13.5h4",
  xray: "M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3M5 8h6M8 5v6",
  grip: "M6 4v8M10 4v8",
  plus: "M8 3v10M3 8h10",
  lock: "M4 7.5h8v6H4ZM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5",
  unlock: "M4 7.5h8v6H4ZM5.5 7.5V5a2.5 2.5 0 0 1 4.8-1",
  phone: "M5 1.5h6v13H5ZM7 12.5h2",
  split: "M2 3h12v10H2ZM8 3v10",
  desktop: "M2 3h12v8H2ZM6 13.5h4",
  github: "M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4",
};

class AppIcon extends HTMLElement {
  static observedAttributes = ["name"];

  connectedCallback() {
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-hidden", "true");
    this.draw();
  }

  attributeChangedCallback() {
    this.draw();
  }

  draw() {
    const space = "http://www.w3.org/2000/svg";
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const svg = document.createElementNS(space, "svg");
    const path = document.createElementNS(space, "path");
    const look = { viewBox: "0 0 16 16", width: "100%", height: "100%", fill: "none", stroke: "currentColor", "stroke-width": "1.25", "stroke-linecap": "square", style: "display:block" };
    for (const [name, value] of Object.entries(look)) svg.setAttribute(name, value);
    path.setAttribute("d", PATHS[this.getAttribute("name")] ?? "");
    svg.append(path);
    shadow.replaceChildren(svg);
  }
}

if (!customElements.get("app-icon")) customElements.define("app-icon", AppIcon);
