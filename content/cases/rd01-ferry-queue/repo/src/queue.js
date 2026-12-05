import { SystemClock } from './clock.js';
import { ExpiryIndex } from './expiry-index.js';
import { createIdGenerator } from './ids.js';
import { silentLogger } from './logger.js';
import { noopMetrics } from './metrics.js';

/**
 * In-memory job store with leases.
 *
 * Lifecycle of a job:
 *
 *   enqueue ──► ready ──lease──► leased ──ack──► (removed, counted as completed)
 *      │          ▲                 │
 *      └─delayed──┘◄──nack(delay)───┤
 *                 ▲                 ├─nack, attempts exhausted──► dead
 *                 └──lease expired──┘─lease expired, attempts exhausted──► dead
 *
 * A lease is identified by a random token. Only the holder of the current
 * token may extend, ack or nack; anything else is answered with
 * `{ ok: false, reason: 'lease_lost' }`.
 *
 * @typedef {'ready' | 'delayed' | 'leased' | 'dead'} JobState
 *
 * @typedef {object} Job
 * @property {string} id
 * @property {unknown} payload
 * @property {JobState} state
 * @property {number} attempts       deliveries so far (incremented on lease)
 * @property {number} maxAttempts
 * @property {number} enqueuedAt
 * @property {number} availableAt
 * @property {string | undefined} dedupeKey
 * @property {string | null} owner
 * @property {string | null} leaseToken
 * @property {number | null} leasedAt
 * @property {number | null} leaseExpiresAt
 * @property {string | null} lastError
 * @property {string | null} deadReason
 *
 * @typedef {object} Lease
 * @property {string} id
 * @property {unknown} payload
 * @property {number} attempt
 * @property {number} maxAttempts
 * @property {string} token
 * @property {number} expiresAt
 *
 * @typedef {{ok: true} | {ok: false, reason: 'lease_lost' | 'unknown_job'}} Result
 */
export class MemoryQueue {
  #clock;
  #ids;
  #metrics;
  #log;
  #maxAttempts;

  /** @type {Map<string, Job>} */
  #jobs = new Map();
  /** @type {string[]} FIFO of job ids in state 'ready' */
  #ready = [];
  /** delayed job id -> availableAt */
  #delayed = new ExpiryIndex();
  /** leased job id -> lease deadline */
  #leases = new ExpiryIndex();
  /** @type {Map<string, string>} dedupeKey -> job id */
  #dedupe = new Map();
  #completed = 0;

  /**
   * @param {{
   *   clock?: import('./clock.js').Clock,
   *   ids?: ReturnType<typeof createIdGenerator>,
   *   metrics?: import('./metrics.js').MemoryMetrics,
   *   logger?: ReturnType<typeof import('./logger.js').createLogger>,
   *   maxAttempts?: number,
   * }} [options]
   */
  constructor({ clock = new SystemClock(), ids = createIdGenerator(), metrics = noopMetrics, logger = silentLogger, maxAttempts = 5 } = {}) {
    this.#clock = clock;
    this.#ids = ids;
    this.#metrics = metrics;
    this.#log = logger.child?.('queue') ?? logger;
    this.#maxAttempts = maxAttempts;
  }

  /**
   * @param {unknown} payload
   * @param {{delayMs?: number, maxAttempts?: number, dedupeKey?: string}} [options]
   * @returns {{id: string, deduplicated: boolean}}
   */
  enqueue(payload, { delayMs = 0, maxAttempts, dedupeKey } = {}) {
    if (dedupeKey !== undefined && this.#dedupe.has(dedupeKey)) {
      this.#metrics.inc('ferry_jobs_deduplicated_total');
      return { id: /** @type {string} */ (this.#dedupe.get(dedupeKey)), deduplicated: true };
    }
    const now = this.#clock.now();
    /** @type {Job} */
    const job = {
      id: this.#ids.jobId(),
      payload,
      state: 'ready',
      attempts: 0,
      maxAttempts: maxAttempts ?? this.#maxAttempts,
      enqueuedAt: now,
      availableAt: now + delayMs,
      dedupeKey,
      owner: null,
      leaseToken: null,
      leasedAt: null,
      leaseExpiresAt: null,
      lastError: null,
      deadReason: null,
    };
    this.#jobs.set(job.id, job);
    if (dedupeKey !== undefined) this.#dedupe.set(dedupeKey, job.id);

    if (delayMs > 0) {
      job.state = 'delayed';
      this.#delayed.set(job.id, job.availableAt);
    } else {
      this.#ready.push(job.id);
    }
    this.#metrics.inc('ferry_jobs_enqueued_total');
    this.#log.debug('enqueued', { id: job.id, delay_ms: delayMs || undefined, dedupe_key: dedupeKey });
    return { id: job.id, deduplicated: false };
  }

  /**
   * Lease the oldest ready job, or return null when none is ready.
   * @param {{visibilityTimeoutMs: number, owner?: string}} options
   * @returns {Lease | null}
   */
  lease({ visibilityTimeoutMs, owner = 'anonymous' }) {
    if (!(visibilityTimeoutMs > 0)) throw new RangeError('lease: visibilityTimeoutMs must be positive');
    this.promoteDue();

    while (this.#ready.length > 0) {
      const job = this.#jobs.get(/** @type {string} */ (this.#ready.shift()));
      if (!job || job.state !== 'ready') continue;

      const now = this.#clock.now();
      job.state = 'leased';
      job.attempts += 1;
      job.owner = owner;
      job.leaseToken = this.#ids.token();
      job.leasedAt = now;
      job.leaseExpiresAt = now + visibilityTimeoutMs;
      this.#leases.set(job.id, job.leaseExpiresAt);

      this.#metrics.inc('ferry_leases_total');
      this.#log.debug('leased', { id: job.id, attempt: job.attempts, owner });
      return {
        id: job.id,
        payload: job.payload,
        attempt: job.attempts,
        maxAttempts: job.maxAttempts,
        token: job.leaseToken,
        expiresAt: job.leaseExpiresAt,
      };
    }
    return null;
  }

  /**
   * Push the deadline of a lease the caller still holds.
   * @param {string} id
   * @param {string} token
   * @param {number} visibilityTimeoutMs new deadline, measured from now
   * @returns {{ok: true, expiresAt: number} | {ok: false, reason: 'lease_lost' | 'unknown_job'}}
   */
  extend(id, token, visibilityTimeoutMs) {
    const found = this.#held(id, token);
    if (!found.ok) return found;
    // The token stays the same; only the deadline moves.
    found.job.leaseExpiresAt = this.#clock.now() + visibilityTimeoutMs;
    this.#metrics.inc('ferry_lease_extensions_total');
    return { ok: true, expiresAt: found.job.leaseExpiresAt };
  }

  /**
   * Mark a job as successfully processed.
   * @param {string} id
   * @param {string} token
   * @returns {Result}
   */
  ack(id, token) {
    const found = this.#held(id, token);
    if (!found.ok) {
      this.#metrics.inc('ferry_acks_rejected_total');
      return found;
    }
    const { job } = found;
    this.#leases.delete(id);
    this.#jobs.delete(id);
    if (job.dedupeKey !== undefined) this.#dedupe.delete(job.dedupeKey);
    this.#completed += 1;
    this.#metrics.inc('ferry_acks_total');
    return { ok: true };
  }

  /**
   * Give a job back after a failed attempt. It is retried after `delayMs`
   * unless it has used all of its attempts, in which case it is dead-lettered.
   * @param {string} id
   * @param {string} token
   * @param {{delayMs?: number, error?: string}} [options]
   * @returns {{ok: true, state: JobState} | {ok: false, reason: 'lease_lost' | 'unknown_job'}}
   */
  nack(id, token, { delayMs = 0, error = 'nack' } = {}) {
    const found = this.#held(id, token);
    if (!found.ok) return found;
    const { job } = found;
    this.#leases.delete(id);
    this.#release(job, error);

    if (job.attempts >= job.maxAttempts) {
      this.#deadLetter(job, 'max_attempts');
    } else if (delayMs > 0) {
      job.state = 'delayed';
      job.availableAt = this.#clock.now() + delayMs;
      this.#delayed.set(id, job.availableAt);
    } else {
      job.state = 'ready';
      this.#ready.push(id);
    }
    this.#metrics.inc('ferry_nacks_total');
    return { ok: true, state: job.state };
  }

  /**
   * Reclaim leases whose deadline has passed so that another worker can pick
   * the job up. Called periodically by Maintenance.
   * @returns {number} number of leases reclaimed
   */
  reapExpired() {
    const now = this.#clock.now();
    let reclaimed = 0;
    for (const { key: id } of this.#leases.popDue(now)) {
      const job = this.#jobs.get(id);
      if (!job || job.state !== 'leased') continue;

      this.#log.warn('lease expired', {
        id,
        attempt: job.attempts,
        owner: job.owner ?? undefined,
        held_ms: now - /** @type {number} */ (job.leasedAt),
      });
      this.#release(job, 'lease expired');
      this.#metrics.inc('ferry_leases_reclaimed_total');
      reclaimed += 1;

      if (job.attempts >= job.maxAttempts) {
        this.#deadLetter(job, 'lease_expired');
      } else {
        job.state = 'ready';
        this.#ready.push(id);
      }
    }
    return reclaimed;
  }

  /**
   * Move delayed jobs whose time has come to the ready list.
   * @returns {number}
   */
  promoteDue() {
    const due = this.#delayed.popDue(this.#clock.now());
    for (const { key: id } of due) {
      const job = this.#jobs.get(id);
      if (!job || job.state !== 'delayed') continue;
      job.state = 'ready';
      this.#ready.push(id);
    }
    return due.length;
  }

  /** @param {string} id @returns {Job | undefined} a copy */
  get(id) {
    const job = this.#jobs.get(id);
    return job ? { ...job } : undefined;
  }

  /** @returns {Job[]} copies of dead-lettered jobs, oldest first */
  deadLetters() {
    return [...this.#jobs.values()].filter((j) => j.state === 'dead').map((j) => ({ ...j }));
  }

  /**
   * Put a dead-lettered job back on the ready list with a fresh attempt budget.
   * @param {string} id
   */
  requeueDead(id) {
    const job = this.#jobs.get(id);
    if (!job || job.state !== 'dead') return false;
    job.state = 'ready';
    job.attempts = 0;
    job.deadReason = null;
    this.#ready.push(id);
    this.#metrics.inc('ferry_dead_requeued_total');
    return true;
  }

  stats() {
    const counts = { ready: 0, delayed: 0, leased: 0, dead: 0 };
    for (const job of this.#jobs.values()) counts[job.state] += 1;
    return { ...counts, completed: this.#completed };
  }

  /** @returns {{ok: true, job: Job} | {ok: false, reason: 'lease_lost' | 'unknown_job'}} */
  #held(id, token) {
    const job = this.#jobs.get(id);
    if (!job) return { ok: false, reason: 'unknown_job' };
    if (job.state !== 'leased' || job.leaseToken !== token) return { ok: false, reason: 'lease_lost' };
    return { ok: true, job };
  }

  #release(job, error) {
    job.lastError = error;
    job.owner = null;
    job.leaseToken = null;
    job.leasedAt = null;
    job.leaseExpiresAt = null;
  }

  #deadLetter(job, reason) {
    job.state = 'dead';
    job.deadReason = reason;
    if (job.dedupeKey !== undefined) this.#dedupe.delete(job.dedupeKey);
    this.#metrics.inc('ferry_dead_lettered_total', 1, { reason });
    this.#log.warn('dead-lettered', { id: job.id, attempts: job.attempts, reason, last_error: job.lastError });
  }
}
