import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDuration, formatDuration } from '../../src/duration.js';

test('parses simple and compound durations', () => {
  assert.equal(parseDuration('250ms'), 250);
  assert.equal(parseDuration('30s'), 30_000);
  assert.equal(parseDuration('1m30s'), 90_000);
  assert.equal(parseDuration('2h'), 7_200_000);
  assert.equal(parseDuration('1.5s'), 1_500);
  assert.equal(parseDuration(' 45S '), 45_000);
});

test('numbers and digit strings are milliseconds', () => {
  assert.equal(parseDuration(1200), 1200);
  assert.equal(parseDuration('1200'), 1200);
});

test('rejects malformed durations', () => {
  for (const bad of ['', 'abc', '10x', '5s junk', '-3s', 's']) {
    assert.throws(() => parseDuration(bad), RangeError, bad);
  }
  assert.throws(() => parseDuration(-1), RangeError);
  assert.throws(() => parseDuration(null), TypeError);
});

test('formats durations for humans', () => {
  assert.equal(formatDuration(800), '800ms');
  assert.equal(formatDuration(30_000), '30s');
  assert.equal(formatDuration(1_250), '1.25s');
  assert.equal(formatDuration(120_000), '2m');
  assert.equal(formatDuration(75_000), '1m15s');
});
