export interface BenchEnv { stage: HTMLElement; stopped(): boolean }
export interface BenchColumn { id: string; label: string; unit?: "ms" | "fps" | "count"; primary?: boolean }
export type BenchValues = Record<string, number | string | undefined>;
export interface BenchCase { id: string; label: string; heavy?: boolean; run(env: BenchEnv): BenchValues | Promise<BenchValues> }
export interface BenchSuite { id: string; title: string; note?: string; caseLabel?: string; columns: BenchColumn[]; cases: BenchCase[]; warmup?(env: BenchEnv): unknown }
export interface BenchSpec {
  id: string;
  title: string;
  lead: string;
  stage?: boolean;
  reference?: { label: string; values: Record<string, object> };
  headlines: { case: string; metric: string; label: string; note: string }[];
  suites: BenchSuite[];
  method?: { title: string; body: Node | string | (Node | string)[] }[];
}
export function benchPage(context: unknown, spec: BenchSpec): unknown;
export function formatValue(value: number | undefined | null, unit?: string): string;
export function frame(): Promise<void>;
export function time(run: () => void): number;
export function average(times: number, run: (i: number) => void): number;
export function median(times: number, run: (i: number) => void): number;
