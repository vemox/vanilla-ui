export interface Link { label: string; href: string }
export interface SearchEntry { title: string; group: string; href: string; keywords?: string[]; note?: string; item?: unknown }
export interface PricedLibrary { id: string; name: string; href: string; individual: number; team: number }
export interface Pricing {
  product: string;
  package: string;
  since: string;
  license: string;
  licenseUrl: string;
  termsUrl: string;
  legacyUrl: string;
  legacy: { last: string; license: string };
  contact: string;
  vendor: { name: string; href: string };
  taxNote: string;
  teamSize: number;
  products: PricedLibrary[];
  bundle: { name: string; individual: number; team: number };
  checkout: Record<string, string>;
}
export interface DocsConfig {
  pricing?: Pricing;
  product: "UI" | "Charts";
  mark: string;
  version: string;
  repo: string;
  sibling: Link;
  nav: (Link & { id: string })[];
  sidebar: { group: string; items: Link[] }[];
  search: SearchEntry[];
  footer: { title: string; links: Link[] }[];
  noun?: string;
  home?: string;
  menu?: (Link & { count: number })[];
  suggested?: SearchEntry[];
  preview?(entry: SearchEntry, host: HTMLElement): (() => void) | null | undefined;
  root?: HTMLElement;
}
export interface OutlineItem { id: string; text: string; href?: string }
export interface Shell {
  main: HTMLElement;
  rail: HTMLElement;
  setCurrent(href: string, navId?: string): void;
  setOutline(items: OutlineItem[]): void;
  setLayout(layout: { side: boolean }): void;
  setFooter(visible: boolean): void;
  linkFor(href: string): HTMLAnchorElement | null;
  search(query?: string): void;
  near(query: string, limit?: number): SearchEntry[];
  destroy(): void;
}
export function createShell(config: DocsConfig): Shell;
