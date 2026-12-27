export type Scheme = "light" | "dark";
export const theme: { readonly scheme: Scheme; readonly choice: Scheme | "system"; readonly code: string | null };
export function onTheme(run: (current: typeof theme, derived: any) => void): () => void;
export function setScheme(choice: Scheme | "system"): void;
export function wearCss(next: { code?: string; css?: Record<"shared" | "light" | "dark" | "motion", Record<string, string>> }, derived?: unknown): void;
export function isUntouched(): boolean;
