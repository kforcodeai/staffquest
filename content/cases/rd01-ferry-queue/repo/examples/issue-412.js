// Reproduction for issue #412 ("long transcodes run several times").
//
// Mirrors the reporter's media-svc setup with a simulated clock: one worker with
// four slots, the default 30s visibility timeout and default heartbeat, and the
// maintenance loop on its default 5s interval. Two short thumbnail jobs run
// alongside one transcode that takes 75s. Every handler succeeds.
//
// Exits 1 if any job's handler runs more than once or a job ends up dead-lettered.
//
//   node examples/issue-412.js                 # summary + warnings
//   FERRY_LOG_LEVEL=debug node examples/issue-412.js   # full timeline
import {
  FakeClock,
  MemoryQueue,
  Worker,
  Maintenance,
  MemoryMetrics,
  RetryPolicy,
  createLogger,
  loadConfig,
  seededRandom,
  formatDuration,
} from '../src/index.js';

const cfg = loadConfig({ env: process.env, overrides: { concurrency: 4 } });

const clock = new FakeClock();
const metrics = new MemoryMetrics();
const logger = createLogger({
  level: process.env.FERRY_LOG_LEVEL ?? 'info',
  clock,
  formatTime: (ms) => `+${formatDuration(ms)}`,
  sink: (line) => console.log(line),
});

const queue = new MemoryQueue({ clock, metrics, logger, maxAttempts: cfg.maxAttempts });
const maintenance = new Maintenance(queue, { clock, logger, metrics, intervalMs: cfg.reaperIntervalMs });

/** @type {Map<string, number>} handler invocations per job id */
const runs = new Map();

const worker = new Worker(
  queue,
  async (payload, ctx) => {
    runs.set(ctx.id, (runs.get(ctx.id) ?? 0) + 1);
    ctx.log.info('handler begin', { kind: payload.kind, asset: payload.asset });
    // Simulated work. Like the reporter's ffmpeg wrapper, it does not watch ctx.signal.
    await clock.sleep(payload.workMs);
    ctx.log.info('handler end', { kind: payload.kind, asset: payload.asset });
  },
  {
    name: 'media-svc',
    clock,
    logger,
    metrics,
    concurrency: cfg.concurrency,
    visibilityTimeoutMs: cfg.visibilityTimeoutMs,
    heartbeatIntervalMs: cfg.heartbeatIntervalMs,
    pollIntervalMs: cfg.pollIntervalMs,
    retry: new RetryPolicy({ ...cfg.retry, random: seededRandom(412) }),
  },
);

const jobs = [
  { kind: 'thumbnail', asset: 'a-1001.mov', workMs: 4_000 },
  { kind: 'transcode', asset: 'a-1002-4k.mov', workMs: 75_000 },
  { kind: 'thumbnail', asset: 'a-1003.mov', workMs: 6_000 },
];
const ids = jobs.map((p) => queue.enqueue(p).id);

maintenance.start();
worker.start();
await clock.advance(10 * 60_000);
await worker.stop();
maintenance.stop();

console.log('\n--- summary -------------------------------------------------');
console.log(
  `visibility=${formatDuration(cfg.visibilityTimeoutMs)} heartbeat=` +
    `${cfg.heartbeatIntervalMs === null ? 'default' : formatDuration(cfg.heartbeatIntervalMs)} ` +
    `reaper=${formatDuration(cfg.reaperIntervalMs)} concurrency=${cfg.concurrency}`,
);
let bad = false;
ids.forEach((id, i) => {
  const n = runs.get(id) ?? 0;
  const dead = queue.deadLetters().find((j) => j.id === id);
  const status = dead ? `DEAD-LETTERED (${dead.deadReason})` : queue.get(id) ? `still ${queue.get(id).state}` : 'completed';
  const ok = n === 1 && !dead && !queue.get(id);
  if (!ok) bad = true;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${id} ${jobs[i].kind.padEnd(9)} work=${formatDuration(jobs[i].workMs).padEnd(4)} ` +
      `handler runs=${n} (expected 1)  ${status}`,
  );
});
console.log('queue:', queue.stats());
console.log('counters:', metrics.snapshot().counters);
process.exit(bad ? 1 : 0);
