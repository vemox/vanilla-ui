import pkg from "virtual:vui-pkg";

export const pricing = {
  product: "ui",
  name: "Vanilla UI",
  individual: 49,
  team: 149,
  package: pkg.name,
  since: "1.0.0",
  license: "PolyForm Noncommercial 1.0.0",
  licenseUrl: `${pkg.repository}/blob/main/LICENSE`,
  termsUrl: `${pkg.repository}/blob/main/COMMERCIAL.md`,
  legacyUrl: `${pkg.repository}/blob/main/licenses/LICENSE-APACHE-2.0.txt`,
  legacy: { last: "0.1.3", license: "Apache 2.0" },
  contact: "vanilla-ui@vemox.de",
  vendor: { name: "Vemox", href: "https://vemox.de" },
  taxNote: "",
  teamSize: 5,
  checkout: {
    "ui-individual": "",
    "ui-team": "",
  },
};
