import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, DEFAULTS } from '../../src/config.js';

test('defaults apply when nothing is configured', () => {
  const cfg = loadConfig({ env: {} });
  assert.equal(cfg.visibilityTimeoutMs, DEFAULTS.visibilityTimeoutMs);
  assert.equal(cfg.heartbeatIntervalMs, null);
  assert.equal(cfg.reaperIntervalMs, 5_000);
  assert.deepEqual(cfg.retry, { baseMs: 1_000, maxMs: 60_000, jitter: 'full' });
});

test('environment variables override defaults', () => {
  const cfg = loadConfig({
    env: { FERRY_VISIBILITY_TIMEOUT: '2m', FERRY_CONCURRENCY: '8', FERRY_RETRY_JITTER: 'none' },
  });
  assert.equal(cfg.visibilityTimeoutMs, 120_000);
  assert.equal(cfg.concurrency, 8);
  assert.equal(cfg.retry.jitter, 'none');
});

test('file < env < overrides', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ferry-cfg-'));
  try {
    const file = join(dir, 'ferry.json');
    writeFileSync(file, JSON.stringify({ visibilityTimeoutMs: '45s', maxAttempts: 2, retry: { maxMs: '10s' } }));
    const cfg = loadConfig({ env: { FERRY_MAX_ATTEMPTS: '4' }, file, overrides: { concurrency: 3 } });
    assert.equal(cfg.visibilityTimeoutMs, 45_000);
    assert.equal(cfg.maxAttempts, 4);
    assert.equal(cfg.concurrency, 3);
    assert.equal(cfg.retry.maxMs, 10_000);
    assert.equal(cfg.retry.baseMs, 1_000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects inconsistent settings', () => {
  assert.throws(() => loadConfig({ env: { FERRY_HEARTBEAT_INTERVAL: '30s' } }), /heartbeatIntervalMs/);
  assert.throws(() => loadConfig({ env: { FERRY_VISIBILITY_TIMEOUT: '500ms' } }), /at least 1s/);
  assert.throws(() => loadConfig({ env: { FERRY_CONCURRENCY: '0' } }), /positive integer/);
  assert.throws(() => loadConfig({ env: { FERRY_RETRY_JITTER: 'decorrelated' } }), /jitter/);
});

test('does not mutate DEFAULTS', () => {
  loadConfig({ env: {}, overrides: { retry: { baseMs: 5 } } });
  assert.equal(DEFAULTS.retry.baseMs, 1_000);
});
