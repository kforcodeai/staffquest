# ferry

An in-process job queue for Node services: leases with visibility timeouts,
heartbeats for long-running handlers, retries with backoff, and a dead-letter
queue. No dependencies.

ferry is used by a handful of internal services (media processing, mailers,
report generation) that want background work inside the service process
rather than a separate broker.

```js
import { MemoryQueue, Worker, Maintenance, loadConfig, createLogger } from '@harbor/ferry';

const cfg = loadConfig();                 // defaults < ferry.json < FERRY_* env < overrides
const logger = createLogger({ name: 'media-svc' });
const queue = new MemoryQueue({ logger, maxAttempts: cfg.maxAttempts });

new Maintenance(queue, { logger, intervalMs: cfg.reaperIntervalMs }).start();

new Worker(queue, async (job, ctx) => {
  await transcode(job.asset, { signal: ctx.signal });
}, {
  name: 'media-svc',
  logger,
  concurrency: cfg.concurrency,
  visibilityTimeoutMs: cfg.visibilityTimeoutMs,
  heartbeatIntervalMs: cfg.heartbeatIntervalMs,
}).start();

queue.enqueue({ asset: 'a-1002-4k.mov' }, { dedupeKey: 'transcode:a-1002' });
```

## Concepts

**Lease.** `queue.lease()` hands a ready job to one consumer for
`visibilityTimeoutMs`. The lease is identified by a random token; only the
current token may `extend`, `ack` or `nack`. Anything else gets
`{ ok: false, reason: 'lease_lost' }`.

**Heartbeat.** While a handler runs, the worker calls `queue.extend()` every
`heartbeatIntervalMs` (default: a third of the visibility timeout), pushing the
deadline out to `now + visibilityTimeoutMs`. A handler can therefore run much
longer than the visibility timeout as long as its process stays healthy.

**Reclaim.** `Maintenance` runs every `reaperIntervalMs` and reclaims leases
whose deadline has passed, so a job whose holder stopped heartbeating (a
stalled event loop, a worker pool torn down without draining, a consumer that
leased by hand and went away) is delivered again. The visibility timeout is
therefore also the upper bound on how long an abandoned lease holds up a job.

**Process model.** The queue lives in the memory of the process that created
it. Jobs that must survive a restart need to be re-enqueued by the
application at startup (dedupe keys make that safe to repeat).

**Delivery semantics.** Delivery is at-least-once. A job can be delivered
again if its lease is lost (for example the process stalls for longer than the
visibility timeout). Handlers with external side effects should be idempotent.
`ctx.signal` is aborted when the worker notices that its lease was lost; long
handlers should pass it to whatever they are waiting on.

**Retries and dead letters.** A handler that throws is nacked with a backoff
delay from `RetryPolicy` (exponential, full jitter by default). After
`maxAttempts` deliveries (failed or reclaimed) the job is dead-lettered;
inspect with `queue.deadLetters()` and replay with `queue.requeueDead(id)`.

**Dedupe keys.** `enqueue(payload, { dedupeKey })` returns the existing job id
if a job with the same key is still pending, leased or delayed. The key is
released when the job completes or is dead-lettered.

## Configuration

| Setting               | Env                        | Default        |
| --------------------- | -------------------------- | -------------- |
| `visibilityTimeoutMs` | `FERRY_VISIBILITY_TIMEOUT` | `30s`          |
| `heartbeatIntervalMs` | `FERRY_HEARTBEAT_INTERVAL` | visibility / 3 |
| `reaperIntervalMs`    | `FERRY_REAPER_INTERVAL`    | `5s`           |
| `pollIntervalMs`      | `FERRY_POLL_INTERVAL`      | `1s`           |
| `concurrency`         | `FERRY_CONCURRENCY`        | `1`            |
| `maxAttempts`         | `FERRY_MAX_ATTEMPTS`       | `5`            |
| `retry.baseMs`        | `FERRY_RETRY_BASE`         | `1s`           |
| `retry.maxMs`         | `FERRY_RETRY_MAX`          | `1m`           |
| `retry.jitter`        | `FERRY_RETRY_JITTER`       | `full`         |

Durations accept milliseconds or strings such as `250ms`, `30s`, `1m30s`.
`FERRY_LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`) controls the
default logger. See `ferry.config.example.json`.

## Metrics

`MemoryMetrics` counters, all prefixed `ferry_`: `jobs_enqueued_total`,
`jobs_deduplicated_total`, `leases_total`, `lease_extensions_total`,
`leases_reclaimed_total`, `acks_total`, `acks_rejected_total`, `nacks_total`,
`handler_errors_total`, `dead_lettered_total{reason}`, `dead_requeued_total`,
`maintenance_ticks_total`; summary `handler_duration_ms`.

## Layout

```
src/
  queue.js         MemoryQueue: job store, leases, ack/nack, reclaim, dead letters
  worker.js        Worker: polling, concurrency slots, heartbeats, ack/nack
  maintenance.js   periodic promote-delayed + reclaim-expired pass
  expiry-index.js  keyed min-heap ordered by deadline
  retry.js         RetryPolicy, seededRandom
  scheduler.js     recurring enqueues with per-slot dedupe keys
  config.js        loadConfig (defaults, file, env, overrides)
  duration.js      parseDuration / formatDuration
  clock.js         SystemClock, FakeClock (deterministic tests and simulations)
  logger.js        logfmt logger
  metrics.js       in-memory counters and summaries
  ids.js           job ids and lease tokens
examples/          runnable simulations (FakeClock, finish instantly)
scripts/           check-env.js
test/unit/         node:test suite
```

## Development

Node 22+, nothing to install.

```sh
node scripts/check-env.js        # sanity check
node --test test/unit/*.test.js  # unit tests (npm test)
node examples/basic.js           # small simulated run
FERRY_LOG_LEVEL=debug node examples/basic.js
```

All time in ferry goes through a `Clock`. Tests and examples use `FakeClock`
and `await clock.advance(ms)` instead of real sleeps; keep it that way so the
suite stays fast and deterministic.
