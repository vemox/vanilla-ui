import { availableParallelism } from "node:os";
import { basename } from "node:path";
import { defineConfig } from "vitest/config";
import { BaseSequencer } from "vitest/node";

/** Measured seconds of the files that take longest; everything else counts as 10. Only the balance depends on it, never a result. */
const SECONDS = { "audit-1": 110, "audit-2": 110, "modular-1": 103, "modular-2": 103, "axe-1": 100, "axe-2": 100, "lifecycle-1": 66, "lifecycle-2": 66, docs: 80, actions: 42, studio: 38, dev: 34, everyday: 30, foundry: 24 };
const cost = (spec) => SECONDS[basename(spec.moduleId, ".e2e.js")] ?? 10;
const longestFirst = (specs) => [...specs].sort((a, b) => cost(b) - cost(a) || a.moduleId.localeCompare(b.moduleId));

/** Deals the files out so that every CI runner (--shard=1/4 ...) gets about the same amount of work, and starts the long ones first. */
class Balanced extends BaseSequencer {
  async shard(specs) {
    const { index, count } = this.ctx.config.shard;
    const shares = Array.from({ length: count }, () => ({ seconds: 0, specs: [] }));
    for (const spec of longestFirst(specs)) {
      const least = shares.reduce((a, b) => (b.seconds < a.seconds ? b : a));
      least.seconds += cost(spec);
      least.specs.push(spec);
    }
    return shares[index - 1].specs;
  }
  async sort(specs) { return longestFirst(specs); }
}

// Every file has its own server and browser, so files run side by side: three on a hosted runner with four cores.
// The time limits are for such a runner, which can be several times slower than a desktop; a hanging test still ends.
export default defineConfig({ test: {
  environment: "node", include: ["tests/e2e/**/*.e2e.js"], testTimeout: 120000, hookTimeout: 60000, expect: { poll: { timeout: 10000 } },
  maxWorkers: Number(process.env.E2E_WORKERS) || Math.min(6, Math.ceil(availableParallelism() * 0.75)), sequence: { sequencer: Balanced },
} });
