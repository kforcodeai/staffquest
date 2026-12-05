# Changelog

## 1.6.0 — 2026-10-14

- Maintenance: reclaiming expired leases no longer scans every leased job on
  each pass. Leases are tracked in an `ExpiryIndex` (keyed min-heap ordered by
  deadline) and the reaper only visits entries that are due. On a 50k-job
  queue a maintenance pass drops from ~40 ms to well under 1 ms. (#388)
- Worker: `heartbeatIntervalMs` now defaults to a third of
  `visibilityTimeoutMs` instead of a fixed 10 s, so short visibility timeouts
  get proportionally faster heartbeats. Unchanged for the default 30 s
  timeout. (#391)
- Retry: full jitter is now the default (`retry.jitter: 'full'`). Set
  `FERRY_RETRY_JITTER=none` for the previous deterministic backoff. (#379)
- Config: durations accept compound forms such as `1m30s`. (#384)
- Fixed: `deadLetters()` returned live job objects; it now returns copies.
  (#386)

## 1.5.2 — 2026-08-27

- Fixed: `requeueDead()` did not reset the attempt counter, so a replayed job
  was dead-lettered again after one failure. (#371)
- `Worker.stop()` now waits for in-flight handlers.

## 1.5.0 — 2026-07-02

- Handlers receive `ctx.signal`, aborted when the worker's heartbeat is
  rejected because the lease was lost. (#350)
- Logs now include `slot` for each worker slot.
- `ack`, `nack` and `extend` return `{ ok, reason }` instead of throwing on a
  stale token. **Breaking** for callers that caught `StaleLeaseError`.

## 1.4.0 — 2026-05-11

- `enqueue(payload, { dedupeKey })` collapses duplicate pending jobs. (#322)
- New `Scheduler` for recurring enqueues, using per-slot dedupe keys.

## 1.3.1 — 2026-04-02

- Fixed: delayed jobs could be promoted out of order when two shared a
  timestamp.

## 1.3.0 — 2026-03-18

- Dead-letter queue: jobs that exhaust `maxAttempts` are kept with
  `deadReason` instead of being dropped. (#290)
- Metrics: `MemoryMetrics` with labelled counters.

## 1.2.0 — 2026-02-04

- Worker heartbeats: long handlers extend their lease automatically.
- `FakeClock` for deterministic tests.

## 1.0.0 — 2025-12-09

- Initial release: `MemoryQueue` with leases and visibility timeouts,
  `Worker`, `Maintenance`, `RetryPolicy`.
