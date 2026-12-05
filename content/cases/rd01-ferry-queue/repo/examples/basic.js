// A small simulated run: a handful of jobs, one transient failure, a retry.
// Uses FakeClock so it finishes instantly; swap in SystemClock for real time.
import {
  FakeClock,
  MemoryQueue,
  Worker,
  Maintenance,
  MemoryMetrics,
  RetryPolicy,
  createLogger,
  seededRandom,
  formatDuration,
} from '../src/index.js';

const clock = new FakeClock();
const metrics = new MemoryMetrics();
const logger = createLogger({
  level: process.env.FERRY_LOG_LEVEL ?? 'info',
  clock,
  formatTime: (ms) => `+${formatDuration(ms)}`,
  sink: (line) => console.log(line),
});

const queue = new MemoryQueue({ clock, metrics, logger, maxAttempts: 3 });
const maintenance = new Maintenance(queue, { clock, logger, metrics, intervalMs: 5_000 });

let flaky = 1;
const worker = new Worker(
  queue,
  async (payload, ctx) => {
    await clock.sleep(payload.ms);
    if (payload.kind === 'flaky' && flaky-- > 0) throw new Error('upstream 503');
    ctx.log.debug('sent', { to: payload.to });
  },
  {
    name: 'mailer',
    clock,
    logger,
    metrics,
    concurrency: 2,
    visibilityTimeoutMs: 30_000,
    retry: new RetryPolicy({ baseMs: 2_000, maxMs: 30_000, random: seededRandom(7) }),
  },
);

for (const to of ['ana@example.com', 'bo@example.com', 'cy@example.com']) {
  queue.enqueue({ kind: 'welcome', to, ms: 1_200 });
}
queue.enqueue({ kind: 'flaky', to: 'dee@example.com', ms: 800 });

maintenance.start();
worker.start();
await clock.advance(60_000);
await worker.stop();
maintenance.stop();

console.log('\nqueue:', queue.stats());
console.log('counters:', metrics.snapshot().counters);
