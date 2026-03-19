/**
 * Run the indefinite-run worker in a loop (e.g. for local dev).
 * In production, use a cron job to call GET /api/cron/indefinite-worker every 30–60s.
 *
 * Run: npx tsx scripts/run-indefinite-worker.ts
 * Or:  node --import tsx scripts/run-indefinite-worker.ts
 */

const TICK_INTERVAL_MS = 10_000;

async function main() {
  const { runIndefiniteWorkerTick } = await import(
    "../lib/indefinite-run-worker"
  );
  console.log(
    `[indefinite-worker] Starting loop (tick every ${TICK_INTERVAL_MS / 1000}s). Press Ctrl+C to stop.`
  );
  setInterval(async () => {
    try {
      const result = await runIndefiniteWorkerTick();
      if (
        result.reconciled > 0 ||
        result.iterations > 0 ||
        result.errors.length > 0
      ) {
        console.log(
          `[indefinite-worker] reconciled=${result.reconciled} iterations=${result.iterations} errors=${result.errors.length}`
        );
        result.errors.forEach((e) => console.warn("[indefinite-worker]", e));
      }
    } catch (err) {
      console.error("[indefinite-worker]", err);
    }
  }, TICK_INTERVAL_MS);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
