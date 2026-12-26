import logo from "../brand/logo.svg?inline";

export const BRAND = "Vanilla UI";

export const brandMark = ({ h }) => h("img", { class: "site-brand__mark", src: logo, alt: "", width: 20, height: 20, draggable: "false" });

export const brandName = ({ h }, className) => h("span", { class: className }, "Vanilla ", h("span", { class: "site-brand__ui" }, "UI"));
