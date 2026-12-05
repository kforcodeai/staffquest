import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../../src/logger.js';
import { MemoryMetrics } from '../../src/metrics.js';

test('logger writes logfmt lines above the threshold', () => {
  const lines = [];
  const log = createLogger({ name: 't', level: 'info', sink: (l) => lines.push(l), clock: { now: () => 0 } });
  log.debug('hidden');
  log.info('hello world', { id: 'job_1', n: 3 });
  log.child('c', { worker: 'w' }).warn('careful', { reason: 'x y' });
  assert.equal(lines.length, 2);
  assert.equal(lines[0], 'ts=1970-01-01T00:00:00.000Z level=info logger=t msg="hello world" id=job_1 n=3');
  assert.match(lines[1], /level=warn logger=c msg=careful worker=w reason="x y"$/);
});

test('metrics counters and summaries', () => {
  const m = new MemoryMetrics();
  m.inc('a');
  m.inc('a', 2);
  m.inc('b', 1, { reason: 'x' });
  m.observe('d', 10);
  m.observe('d', 30);
  assert.equal(m.counter('a'), 3);
  assert.equal(m.counter('b', { reason: 'x' }), 1);
  assert.deepEqual(m.snapshot().summaries.d, { count: 2, sum: 40, max: 30, mean: 20 });
  m.reset();
  assert.equal(m.counter('a'), 0);
});
