import pkg from "virtual:vui-pkg";

export const pricing = {
  product: "ui",
  package: pkg.name,
  since: "1.0.0",
  license: "PolyForm Noncommercial 1.0.0",
  licenseUrl: `${pkg.repository}/blob/main/LICENSE`,
  termsUrl: `${pkg.repository}/blob/main/COMMERCIAL.md`,
  legacyUrl: `${pkg.repository}/blob/main/licenses/LICENSE-APACHE-2.0.txt`,
  legacy: { last: "0.1.3", license: "Apache 2.0" },
  contact: "p1mo@vemox.de",
  vendor: { name: "Vemox", href: "https://vemox.de" },
  taxNote: "",
  teamSize: 5,
  products: [
    { id: "ui", name: "Vanilla UI", href: "../vanilla-ui/", individual: 49, team: 149 },
    { id: "charts", name: "Vanilla Charts", href: "../vanilla-charts/", individual: 79, team: 249 },
    { id: "3d", name: "Vanilla 3D", href: "../vanilla-3d/", individual: 99, team: 299 },
  ],
  bundle: { name: "Vanilla Complete Bundle", individual: 149, team: 399 },
  checkout: {
    "ui-individual": "",
    "ui-team": "",
    "charts-individual": "",
    "charts-team": "",
    "3d-individual": "",
    "3d-team": "",
    "complete-individual": "",
    "complete-team": "",
  },
};
