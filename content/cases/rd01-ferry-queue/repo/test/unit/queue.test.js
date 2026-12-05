import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeClock } from '../../src/clock.js';
import { MemoryQueue } from '../../src/queue.js';
import { MemoryMetrics } from '../../src/metrics.js';

const VIS = 30_000;

function setup(opts = {}) {
  const clock = new FakeClock();
  const metrics = new MemoryMetrics();
  const queue = new MemoryQueue({ clock, metrics, ...opts });
  return { clock, metrics, queue };
}

test('leases ready jobs in FIFO order', () => {
  const { queue } = setup();
  const a = queue.enqueue({ n: 1 }).id;
  const b = queue.enqueue({ n: 2 }).id;
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }).id, a);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }).id, b);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }), null);
});

test('a lease carries attempt, token and deadline', async () => {
  const { clock, queue } = setup();
  await clock.advance(1_000);
  queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: VIS, owner: 'w1' });
  assert.equal(lease.attempt, 1);
  assert.equal(lease.expiresAt, 1_000 + VIS);
  assert.match(lease.token, /^[0-9a-f]{16}$/);
  assert.equal(queue.get(lease.id).owner, 'w1');
  assert.equal(queue.get(lease.id).state, 'leased');
});

test('ack completes the job', () => {
  const { queue, metrics } = setup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: VIS });
  assert.deepEqual(queue.ack(id, lease.token), { ok: true });
  assert.equal(queue.get(id), undefined);
  assert.deepEqual(queue.stats(), { ready: 0, delayed: 0, leased: 0, dead: 0, completed: 1 });
  assert.equal(metrics.counter('ferry_acks_total'), 1);
});

test('only the current lease holder may ack, nack or extend', () => {
  const { queue } = setup();
  const { id } = queue.enqueue('x');
  queue.lease({ visibilityTimeoutMs: VIS });
  assert.deepEqual(queue.ack(id, 'not-the-token'), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.nack(id, 'not-the-token'), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.extend(id, 'not-the-token', VIS), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.ack('job_999999', 'whatever'), { ok: false, reason: 'unknown_job' });
});

test('extend moves the deadline relative to now', async () => {
  const { clock, queue, metrics } = setup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: VIS });
  await clock.advance(10_000);
  const res = queue.extend(id, lease.token, VIS);
  assert.deepEqual(res, { ok: true, expiresAt: 40_000 });
  assert.equal(queue.get(id).leaseExpiresAt, 40_000);
  assert.equal(metrics.counter('ferry_lease_extensions_total'), 1);
});

test('an expired lease is reclaimed and redelivered', async () => {
  const { clock, queue, metrics } = setup();
  const { id } = queue.enqueue('x');
  const first = queue.lease({ visibilityTimeoutMs: VIS, owner: 'crashed' });

  await clock.advance(VIS - 1);
  assert.equal(queue.reapExpired(), 0);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }), null);

  await clock.advance(1);
  assert.equal(queue.reapExpired(), 1);
  assert.equal(metrics.counter('ferry_leases_reclaimed_total'), 1);

  const second = queue.lease({ visibilityTimeoutMs: VIS, owner: 'healthy' });
  assert.equal(second.id, id);
  assert.equal(second.attempt, 2);
  assert.notEqual(second.token, first.token);
  assert.deepEqual(queue.ack(id, first.token), { ok: false, reason: 'lease_lost' });
  assert.deepEqual(queue.ack(id, second.token), { ok: true });
});

test('reaping after ack or nack is a no-op', async () => {
  const { clock, queue } = setup();
  const a = queue.enqueue('a').id;
  const b = queue.enqueue('b').id;
  const la = queue.lease({ visibilityTimeoutMs: VIS });
  const lb = queue.lease({ visibilityTimeoutMs: VIS });
  queue.ack(a, la.token);
  queue.nack(b, lb.token, { delayMs: 120_000 });
  await clock.advance(VIS * 2);
  assert.equal(queue.reapExpired(), 0);
  assert.equal(queue.get(b).state, 'delayed');
});

test('nack with delay makes the job available after the delay', async () => {
  const { clock, queue } = setup();
  const { id } = queue.enqueue('x');
  const lease = queue.lease({ visibilityTimeoutMs: VIS });
  assert.deepEqual(queue.nack(id, lease.token, { delayMs: 5_000, error: 'boom' }), { ok: true, state: 'delayed' });
  assert.equal(queue.get(id).lastError, 'boom');
  await clock.advance(4_999);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }), null);
  await clock.advance(1);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }).attempt, 2);
});

test('nack on the last attempt dead-letters the job', () => {
  const { queue, metrics } = setup({ maxAttempts: 2 });
  const { id } = queue.enqueue('x');
  let lease = queue.lease({ visibilityTimeoutMs: VIS });
  queue.nack(id, lease.token);
  lease = queue.lease({ visibilityTimeoutMs: VIS });
  assert.deepEqual(queue.nack(id, lease.token, { error: 'still broken' }), { ok: true, state: 'dead' });
  const [dead] = queue.deadLetters();
  assert.equal(dead.id, id);
  assert.equal(dead.deadReason, 'max_attempts');
  assert.equal(dead.lastError, 'still broken');
  assert.equal(metrics.counter('ferry_dead_lettered_total', { reason: 'max_attempts' }), 1);
});

test('an expired lease on the last attempt dead-letters the job', async () => {
  const { clock, queue } = setup();
  const { id } = queue.enqueue('x', { maxAttempts: 1 });
  queue.lease({ visibilityTimeoutMs: VIS });
  await clock.advance(VIS);
  assert.equal(queue.reapExpired(), 1);
  assert.equal(queue.get(id).state, 'dead');
  assert.equal(queue.get(id).deadReason, 'lease_expired');
});

test('requeueDead gives the job a fresh attempt budget', () => {
  const { queue } = setup({ maxAttempts: 1 });
  const { id } = queue.enqueue('x');
  queue.nack(id, queue.lease({ visibilityTimeoutMs: VIS }).token);
  assert.equal(queue.requeueDead(id), true);
  assert.equal(queue.requeueDead(id), false);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }).attempt, 1);
});

test('deadLetters returns copies', () => {
  const { queue } = setup({ maxAttempts: 1 });
  const { id } = queue.enqueue('x');
  queue.nack(id, queue.lease({ visibilityTimeoutMs: VIS }).token);
  queue.deadLetters()[0].state = 'ready';
  assert.equal(queue.get(id).state, 'dead');
});

test('dedupe keys collapse pending duplicates until the job completes', () => {
  const { queue, metrics } = setup();
  const first = queue.enqueue('x', { dedupeKey: 'invoice:42' });
  const again = queue.enqueue('x', { dedupeKey: 'invoice:42' });
  assert.deepEqual(again, { id: first.id, deduplicated: true });
  assert.equal(metrics.counter('ferry_jobs_deduplicated_total'), 1);
  queue.ack(first.id, queue.lease({ visibilityTimeoutMs: VIS }).token);
  assert.equal(queue.enqueue('x', { dedupeKey: 'invoice:42' }).deduplicated, false);
});

test('delayed enqueue', async () => {
  const { clock, queue } = setup();
  queue.enqueue('later', { delayMs: 10_000 });
  assert.equal(queue.stats().delayed, 1);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }), null);
  await clock.advance(10_000);
  assert.equal(queue.promoteDue(), 1);
  assert.equal(queue.lease({ visibilityTimeoutMs: VIS }).payload, 'later');
});
