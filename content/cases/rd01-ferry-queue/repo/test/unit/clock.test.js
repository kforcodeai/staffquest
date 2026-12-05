import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeClock } from '../../src/clock.js';

test('FakeClock fires timeouts in due order', async () => {
  const clock = new FakeClock(1_000);
  const fired = [];
  clock.setTimeout(() => fired.push('b'), 200);
  clock.setTimeout(() => fired.push('a'), 100);
  clock.setTimeout(() => fired.push('c'), 300);
  await clock.advance(250);
  assert.deepEqual(fired, ['a', 'b']);
  assert.equal(clock.now(), 1_250);
  await clock.advance(100);
  assert.deepEqual(fired, ['a', 'b', 'c']);
});

test('FakeClock intervals repeat until cleared', async () => {
  const clock = new FakeClock();
  let n = 0;
  const h = clock.setInterval(() => n++, 10);
  await clock.advance(55);
  assert.equal(n, 5);
  clock.clearInterval(h);
  await clock.advance(100);
  assert.equal(n, 5);
  assert.equal(clock.pendingTimers, 0);
});

test('FakeClock lets awaited sleeps chain within one advance', async () => {
  const clock = new FakeClock();
  const seen = [];
  (async () => {
    await clock.sleep(10);
    seen.push(clock.now());
    await clock.sleep(10);
    seen.push(clock.now());
  })();
  await clock.advance(25);
  assert.deepEqual(seen, [10, 20]);
});

test('FakeClock breaks ties by scheduling order', async () => {
  const clock = new FakeClock();
  const fired = [];
  clock.setTimeout(() => fired.push(1), 50);
  clock.setTimeout(() => fired.push(2), 50);
  await clock.advance(50);
  assert.deepEqual(fired, [1, 2]);
});
