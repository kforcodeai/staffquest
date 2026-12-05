// Hidden evaluator checks for rd01-ferry-queue. Overlaid into test/evaluator/ of a
// temporary copy of the learner's workspace; never shipped in repo/.
//
// These tests exercise only the public API (MemoryQueue, Worker, Maintenance,
// FakeClock, MemoryMetrics). They do not care how the fix is implemented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeClock, MemoryQueue, MemoryMetrics, Maintenance, Worker, RetryPolicy } from '../../src/index.js';

function queueSetup(opts = {}) {
  const clock = new FakeClock(1_000_000);
  const metrics = new MemoryMetrics();
  const queue = new MemoryQueue({ clock, metrics, ...opts });
  return { clock, metrics, queue };
}

/** Advance in 1s steps, reaping after every step (like a 1s maintenance loop). */
async function advanceReaping(clock, queue, ms) {
  let reclaimed = 0;
  for (let t = 0; t < ms; t += 1_000) {
    await clock.advance(Math.min(1_000, ms - t));
    reclaimed += queue.reapExpired();
  }
  return reclaimed;
}

test('reported scenario: a heartbeating job that outlives its first lease runs exactly once', async () => {
  const clock = new FakeClock();
  const metrics = new MemoryMetrics();
  const queue = new MemoryQueue({ clock, metrics, maxAttempts: 5 });
  const maintenance = new Maintenance(queue, { clock, metrics, intervalMs: 1_000 });
  const runs = new Map();
  const worker = new Worker(
    queue,
    async (payload, ctx) => {
      runs.set(ctx.id, (runs.get(ctx.id) ?? 0) + 1);
      await clock.sleep(payload.workMs);
    },
    {
      name: 'eval',
      clock,
      metrics,
      concurrency: 3,
      visibilityTimeoutMs: 20_000,
      heartbeatIntervalMs: 5_000,
      pollIntervalMs: 500,
      retry: new RetryPolicy({ baseMs: 1_000, maxMs: 2_000, jitter: 'none' }),
    },
  );

  const long = queue.enqueue({ workMs: 70_000 }).id; // 3.5x the visibility timeout
  const short = queue.enqueue({ workMs: 3_000 }).id;
  maintenance.start();
  worker.start();
  await clock.advance(5 * 60_000);
  await worker.stop();
  maintenance.stop();

  assert.equal(runs.get(long), 1, 'long job handler should run exactly once');
  assert.equal(runs.get(short), 1);
  assert.equal(queue.get(long), undefined, 'long job should be completed, not left in the queue');
  assert.deepEqual(queue.deadLetters(), []);
  assert.equal(queue.stats().completed, 2);
  assert.equal(metrics.counter('ferry_leases_reclaimed_total'), 0);
  assert.equal(metrics.counter('ferry_acks_rejected_total'), 0);
});

test('an extended lease is not reclaimed before its extended deadline', async () => {
  const { clock, queue } = queueSetup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: 30_000, owner: 'a' });

  await clock.advance(10_000);
  assert.equal(queue.extend(id, lease.token, 30_000).ok, true); // deadline now +40s

  assert.equal(await advanceReaping(clock, queue, 29_000), 0, 'reclaimed before the extended deadline');
  assert.equal(queue.get(id).state, 'leased');
  assert.equal(queue.lease({ visibilityTimeoutMs: 30_000, owner: 'b' }), null);
  assert.deepEqual(queue.ack(id, lease.token), { ok: true });
});

test('an extended lease that stops heartbeating is still reclaimed after its extended deadline', async () => {
  const { clock, queue } = queueSetup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: 30_000, owner: 'crashes-later' });

  await clock.advance(10_000);
  queue.extend(id, lease.token, 30_000); // deadline +40s, then the holder dies

  assert.equal(await advanceReaping(clock, queue, 25_000), 0); // now +35s
  assert.equal(await advanceReaping(clock, queue, 10_000), 1); // now +45s
  const next = queue.lease({ visibilityTimeoutMs: 30_000, owner: 'b' });
  assert.ok(next, 'job should be redelivered after the extended deadline passes');
  assert.equal(next.id, id);
  assert.equal(next.attempt, 2);
  assert.deepEqual(queue.ack(id, lease.token), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.ack(id, next.token), { ok: true });
});

test('repeated extensions keep the lease alive; the last one sets the deadline', async () => {
  const { clock, queue } = queueSetup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: 15_000 });

  let reclaimed = 0;
  for (let i = 0; i < 12; i++) {
    reclaimed += await advanceReaping(clock, queue, 5_000);
    assert.equal(queue.extend(id, lease.token, 15_000).ok, true, `extension ${i + 1} rejected`);
  }
  assert.equal(reclaimed, 0, 'lease reclaimed while being extended');

  // Holder stops at t=+60s; deadline is +75s.
  assert.equal(await advanceReaping(clock, queue, 14_000), 0);
  assert.equal(await advanceReaping(clock, queue, 2_000), 1);
  assert.equal(queue.get(id).state, 'ready');
});

test("a redelivered job's lease is judged by its own deadline, not an earlier holder's", async () => {
  const { clock, queue } = queueSetup();
  const { id } = queue.enqueue('x');

  // First holder extends once and dies.
  const a = queue.lease({ visibilityTimeoutMs: 30_000, owner: 'a' });
  await clock.advance(10_000);
  queue.extend(id, a.token, 30_000); // +40s
  assert.equal(await advanceReaping(clock, queue, 31_000), 1); // +41s

  // Second holder heartbeats past its own initial deadline.
  const b = queue.lease({ visibilityTimeoutMs: 30_000, owner: 'b' }); // deadline +71s
  assert.equal(b.attempt, 2);
  await clock.advance(19_000); // +60s
  assert.equal(queue.extend(id, b.token, 30_000).ok, true); // +90s
  assert.equal(await advanceReaping(clock, queue, 25_000), 0, "b's extended lease was cut short"); // +85s

  assert.deepEqual(queue.ack(id, a.token), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.ack(id, b.token), { ok: true });
});

test('a job retried after a quick nack keeps its full new lease', async () => {
  const { clock, queue } = queueSetup();
  const { id } = queue.enqueue('x');

  const first = queue.lease({ visibilityTimeoutMs: 30_000 });
  await clock.advance(2_000);
  queue.nack(id, first.token, { delayMs: 0, error: 'transient' });

  await clock.advance(1_000); // +3s
  const second = queue.lease({ visibilityTimeoutMs: 30_000 }); // deadline +33s
  assert.equal(second.attempt, 2);
  assert.equal(await advanceReaping(clock, queue, 29_000), 0); // +32s
  assert.equal(await advanceReaping(clock, queue, 2_000), 1); // +34s
});
