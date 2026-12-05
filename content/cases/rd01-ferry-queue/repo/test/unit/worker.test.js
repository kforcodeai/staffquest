import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeClock } from '../../src/clock.js';
import { MemoryQueue } from '../../src/queue.js';
import { MemoryMetrics } from '../../src/metrics.js';
import { Maintenance } from '../../src/maintenance.js';
import { RetryPolicy } from '../../src/retry.js';
import { Worker } from '../../src/worker.js';

function setup({ maxAttempts = 3, ...workerOpts } = {}, handler) {
  const clock = new FakeClock();
  const metrics = new MemoryMetrics();
  const queue = new MemoryQueue({ clock, metrics, maxAttempts });
  const maintenance = new Maintenance(queue, { clock, metrics, intervalMs: 1_000 });
  const worker = new Worker(queue, handler, {
    clock,
    metrics,
    visibilityTimeoutMs: 30_000,
    pollIntervalMs: 500,
    retry: new RetryPolicy({ baseMs: 1_000, maxMs: 8_000, jitter: 'none' }),
    ...workerOpts,
  });
  return { clock, metrics, queue, maintenance, worker };
}

test('runs and acks jobs', async () => {
  const seen = [];
  const { clock, queue, worker, maintenance } = setup({}, async (p, ctx) => {
    seen.push([p, ctx.attempt]);
    await clock.sleep(100);
  });
  queue.enqueue('a');
  queue.enqueue('b');
  maintenance.start();
  worker.start();
  await clock.advance(5_000);
  assert.deepEqual(seen, [['a', 1], ['b', 1]]);
  assert.equal(queue.stats().completed, 2);
});

test('retries a failing job with backoff, then succeeds', async () => {
  const times = [];
  const { clock, queue, worker, maintenance } = setup({}, async () => {
    times.push(clock.now());
    if (times.length < 3) throw new Error('transient');
  });
  queue.enqueue('x');
  maintenance.start();
  worker.start();
  await clock.advance(20_000);
  assert.equal(times.length, 3);
  // 1s then 2s backoff, picked up by maintenance/poll within a second.
  assert.ok(times[1] - times[0] >= 1_000 && times[1] - times[0] <= 2_000, String(times));
  assert.ok(times[2] - times[1] >= 2_000 && times[2] - times[1] <= 3_000, String(times));
  assert.equal(queue.stats().completed, 1);
});

test('dead-letters after maxAttempts failures', async () => {
  const { clock, queue, worker, maintenance, metrics } = setup({ maxAttempts: 2 }, async () => {
    throw new Error('permanent');
  });
  const { id } = queue.enqueue('x');
  maintenance.start();
  worker.start();
  await clock.advance(30_000);
  assert.equal(queue.get(id).state, 'dead');
  assert.equal(queue.get(id).lastError, 'permanent');
  assert.equal(metrics.counter('ferry_handler_errors_total'), 2);
});

test('heartbeats extend the lease while the handler runs', async () => {
  const { clock, queue, worker, maintenance, metrics } = setup({}, async () => {
    await clock.sleep(25_000);
  });
  queue.enqueue('x');
  maintenance.start();
  worker.start();
  await clock.advance(26_000);
  assert.equal(metrics.counter('ferry_lease_extensions_total'), 2); // at 10s and 20s
  assert.equal(queue.stats().completed, 1);
  assert.equal(metrics.counter('ferry_leases_reclaimed_total'), 0);
});

test('heartbeat interval defaults to a third of the visibility timeout', async () => {
  const { clock, queue, worker, metrics } = setup({ visibilityTimeoutMs: 9_000 }, async () => {
    await clock.sleep(7_000);
  });
  queue.enqueue('x');
  worker.start();
  await clock.advance(8_000);
  assert.equal(metrics.counter('ferry_lease_extensions_total'), 2); // at 3s and 6s
});

test('respects concurrency', async () => {
  let running = 0;
  let peak = 0;
  const { clock, queue, worker } = setup({ concurrency: 3 }, async () => {
    running++;
    peak = Math.max(peak, running);
    await clock.sleep(1_000);
    running--;
  });
  for (let i = 0; i < 10; i++) queue.enqueue(i);
  worker.start();
  await clock.advance(10_000);
  assert.equal(peak, 3);
  assert.equal(queue.stats().completed, 10);
});

test("a crashed holder's job is picked up after the visibility timeout", async () => {
  const runs = [];
  const { clock, queue, worker, maintenance } = setup({}, async (_p, ctx) => {
    runs.push([clock.now(), ctx.attempt]);
  });
  const { id } = queue.enqueue('x');
  // Simulate another process leasing the job and dying without heartbeating.
  queue.lease({ visibilityTimeoutMs: 30_000, owner: 'crashed' });
  maintenance.start();
  worker.start();
  await clock.advance(29_000);
  assert.deepEqual(runs, []);
  await clock.advance(2_000);
  assert.equal(runs.length, 1);
  assert.equal(runs[0][1], 2);
  assert.equal(queue.get(id), undefined);
});

test('stop waits for in-flight handlers', async () => {
  let done = false;
  const { clock, queue, worker } = setup({}, async () => {
    await clock.sleep(2_000);
    done = true;
  });
  queue.enqueue('x');
  worker.start();
  await clock.advance(10);
  const stopped = worker.stop();
  await clock.advance(2_000);
  await stopped;
  assert.equal(done, true);
  assert.equal(worker.active, 0);
});

test('rejects a heartbeat interval that is not shorter than the visibility timeout', () => {
  const queue = new MemoryQueue({ clock: new FakeClock() });
  assert.throws(
    () => new Worker(queue, () => {}, { visibilityTimeoutMs: 5_000, heartbeatIntervalMs: 5_000 }),
    /heartbeatIntervalMs/,
  );
});
