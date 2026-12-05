import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeClock } from '../../src/clock.js';
import { MemoryQueue } from '../../src/queue.js';
import { Scheduler } from '../../src/scheduler.js';

test('enqueues on every interval', async () => {
  const clock = new FakeClock();
  const queue = new MemoryQueue({ clock });
  const scheduler = new Scheduler(queue, { clock });
  let n = 0;
  scheduler.every('cleanup', 60_000, () => ({ run: ++n }));
  await clock.advance(5 * 60_000);
  assert.equal(scheduler.firedCount('cleanup'), 5);
  assert.equal(queue.stats().ready, 5);
  scheduler.stopAll();
  assert.equal(clock.pendingTimers, 0);
});

test('two schedulers for the same slot produce one pending job', async () => {
  const clock = new FakeClock();
  const queue = new MemoryQueue({ clock });
  // e.g. an old and a new process overlapping during a deploy
  new Scheduler(queue, { clock }).every('digest', 60_000, () => 'digest');
  new Scheduler(queue, { clock }).every('digest', 60_000, () => 'digest');
  await clock.advance(60_000);
  assert.equal(queue.stats().ready, 1);
});

test('validates schedules', () => {
  const clock = new FakeClock();
  const scheduler = new Scheduler(new MemoryQueue({ clock }), { clock });
  scheduler.every('a', 1_000, () => null);
  assert.throws(() => scheduler.every('a', 1_000, () => null), /already exists/);
  assert.throws(() => scheduler.every('b', 10, () => null), /at least 1s/);
  assert.equal(scheduler.cancel('a'), true);
  assert.equal(scheduler.cancel('a'), false);
});
