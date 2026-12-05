import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RetryPolicy, seededRandom } from '../../src/retry.js';

test('exponential ceiling without jitter', () => {
  const p = new RetryPolicy({ baseMs: 100, maxMs: 1_000, jitter: 'none' });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((a) => p.delayFor(a)), [100, 200, 400, 800, 1_000, 1_000]);
});

test('full jitter stays within [0, ceiling)', () => {
  const p = new RetryPolicy({ baseMs: 100, maxMs: 5_000, random: seededRandom(3) });
  for (let attempt = 1; attempt <= 10; attempt++) {
    for (let i = 0; i < 50; i++) {
      const d = p.delayFor(attempt);
      assert.ok(d >= 0 && d < p.ceilingFor(attempt), `attempt ${attempt}: ${d}`);
    }
  }
});

test('seededRandom is deterministic', () => {
  const a = seededRandom(9);
  const b = seededRandom(9);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('rejects nonsensical bounds', () => {
  assert.throws(() => new RetryPolicy({ baseMs: 0 }));
  assert.throws(() => new RetryPolicy({ baseMs: 10, maxMs: 5 }));
});

test('huge attempt numbers do not overflow', () => {
  const p = new RetryPolicy({ baseMs: 1_000, maxMs: 60_000, jitter: 'none' });
  assert.equal(p.delayFor(10_000), 60_000);
});
