import { readFileSync } from 'node:fs';
import { parseDuration } from './duration.js';

/**
 * @typedef {object} FerryConfig
 * @property {number} visibilityTimeoutMs  how long a lease lasts before it is reclaimed
 * @property {number | null} heartbeatIntervalMs  null = derive from visibilityTimeoutMs
 * @property {number} reaperIntervalMs     how often maintenance reclaims expired leases
 * @property {number} pollIntervalMs       how often an idle worker polls for work
 * @property {number} concurrency          handler slots per worker
 * @property {number} maxAttempts          deliveries before a job is dead-lettered
 * @property {{baseMs: number, maxMs: number, jitter: 'full' | 'none'}} retry
 */

/** @type {FerryConfig} */
export const DEFAULTS = Object.freeze({
  visibilityTimeoutMs: 30_000,
  heartbeatIntervalMs: null,
  reaperIntervalMs: 5_000,
  pollIntervalMs: 1_000,
  concurrency: 1,
  maxAttempts: 5,
  retry: Object.freeze({ baseMs: 1_000, maxMs: 60_000, jitter: 'full' }),
});

const ENV = {
  FERRY_VISIBILITY_TIMEOUT: ['visibilityTimeoutMs', parseDuration],
  FERRY_HEARTBEAT_INTERVAL: ['heartbeatIntervalMs', parseDuration],
  FERRY_REAPER_INTERVAL: ['reaperIntervalMs', parseDuration],
  FERRY_POLL_INTERVAL: ['pollIntervalMs', parseDuration],
  FERRY_CONCURRENCY: ['concurrency', toPositiveInt],
  FERRY_MAX_ATTEMPTS: ['maxAttempts', toPositiveInt],
  FERRY_RETRY_BASE: ['retry.baseMs', parseDuration],
  FERRY_RETRY_MAX: ['retry.maxMs', parseDuration],
  FERRY_RETRY_JITTER: ['retry.jitter', (v) => v],
};

const DURATION_KEYS = ['visibilityTimeoutMs', 'heartbeatIntervalMs', 'reaperIntervalMs', 'pollIntervalMs'];

/**
 * Resolve configuration from defaults, an optional JSON file, environment
 * variables and explicit overrides (later sources win).
 *
 * @param {{env?: Record<string, string | undefined>, file?: string, overrides?: object}} [options]
 * @returns {FerryConfig}
 */
export function loadConfig({ env = process.env, file, overrides = {} } = {}) {
  const cfg = structuredClone({ ...DEFAULTS, retry: { ...DEFAULTS.retry } });

  if (file) merge(cfg, normalise(JSON.parse(readFileSync(file, 'utf8'))));

  for (const [name, [path, parse]] of Object.entries(ENV)) {
    const raw = env[name];
    if (raw === undefined || raw === '') continue;
    setPath(cfg, path, parse(raw));
  }

  merge(cfg, normalise(overrides));
  validate(cfg);
  return cfg;
}

/** Accept "30s"-style strings for duration keys in files and overrides. */
function normalise(obj) {
  const out = structuredClone(obj);
  for (const key of DURATION_KEYS) {
    if (out[key] !== undefined && out[key] !== null) out[key] = parseDuration(out[key]);
  }
  if (out.retry) {
    for (const key of ['baseMs', 'maxMs']) {
      if (out.retry[key] !== undefined) out.retry[key] = parseDuration(out.retry[key]);
    }
  }
  return out;
}

/** @param {FerryConfig} cfg */
function validate(cfg) {
  if (cfg.visibilityTimeoutMs < 1_000) throw new RangeError('visibilityTimeoutMs must be at least 1s');
  if (cfg.heartbeatIntervalMs !== null && cfg.heartbeatIntervalMs >= cfg.visibilityTimeoutMs) {
    throw new RangeError('heartbeatIntervalMs must be shorter than visibilityTimeoutMs');
  }
  if (cfg.reaperIntervalMs <= 0) throw new RangeError('reaperIntervalMs must be positive');
  if (!['full', 'none'].includes(cfg.retry.jitter)) throw new RangeError(`unknown retry.jitter: ${cfg.retry.jitter}`);
  if (cfg.retry.baseMs > cfg.retry.maxMs) throw new RangeError('retry.baseMs must not exceed retry.maxMs');
}

function toPositiveInt(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`expected a positive integer, got ${raw}`);
  return n;
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  let cur = obj;
  for (const k of keys.slice(0, -1)) cur = cur[k] ??= {};
  cur[keys.at(-1)] = value;
}

function merge(target, source) {
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) merge((target[k] ??= {}), v);
    else target[k] = v;
  }
}
