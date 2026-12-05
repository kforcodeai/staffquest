import { SystemClock } from './clock.js';
import { silentLogger } from './logger.js';
import { noopMetrics } from './metrics.js';
import { RetryPolicy } from './retry.js';

/** Raised into `ctx.signal` when the worker learns that its lease was lost. */
export class LeaseLostError extends Error {
  /** @param {string} id @param {number} attempt */
  constructor(id, attempt) {
    super(`lease lost for ${id} (attempt ${attempt})`);
    this.name = 'LeaseLostError';
  }
}

/**
 * @typedef {object} HandlerContext
 * @property {string} id
 * @property {number} attempt
 * @property {AbortSignal} signal  aborted if the lease is lost while the handler runs
 * @property {ReturnType<typeof import('./logger.js').createLogger>} log
 *
 * @typedef {(payload: any, ctx: HandlerContext) => Promise<unknown> | unknown} Handler
 */

/**
 * Pulls jobs from a queue and runs a handler for each, up to `concurrency`
 * at a time. While a handler runs, the worker heartbeats the lease so that
 * long jobs are not reclaimed. Successful handlers are acked; failures are
 * nacked with a backoff delay from the retry policy.
 */
export class Worker {
  #queue;
  #handler;
  #clock;
  #log;
  #metrics;
  #retry;
  #name;
  #concurrency;
  #visibilityTimeoutMs;
  #heartbeatIntervalMs;
  #pollIntervalMs;

  #running = false;
  #pollTimer = null;
  /** @type {number[]} */
  #freeSlots = [];
  /** @type {Set<Promise<void>>} */
  #inFlight = new Set();

  /**
   * @param {import('./queue.js').MemoryQueue} queue
   * @param {Handler} handler
   * @param {{
   *   name?: string,
   *   clock?: import('./clock.js').Clock,
   *   logger?: ReturnType<typeof import('./logger.js').createLogger>,
   *   metrics?: import('./metrics.js').MemoryMetrics,
   *   retry?: RetryPolicy,
   *   concurrency?: number,
   *   visibilityTimeoutMs?: number,
   *   heartbeatIntervalMs?: number | null,
   *   pollIntervalMs?: number,
   * }} [options]
   */
  constructor(queue, handler, options = {}) {
    const {
      name = 'worker',
      clock = new SystemClock(),
      logger = silentLogger,
      metrics = noopMetrics,
      retry = new RetryPolicy(),
      concurrency = 1,
      visibilityTimeoutMs = 30_000,
      heartbeatIntervalMs = null,
      pollIntervalMs = 1_000,
    } = options;

    this.#queue = queue;
    this.#handler = handler;
    this.#clock = clock;
    this.#log = logger.child?.('worker', { worker: name }) ?? logger;
    this.#metrics = metrics;
    this.#retry = retry;
    this.#name = name;
    this.#concurrency = concurrency;
    this.#visibilityTimeoutMs = visibilityTimeoutMs;
    // Default: three heartbeats per lease period, so one missed beat is survivable.
    this.#heartbeatIntervalMs = heartbeatIntervalMs ?? Math.max(1, Math.floor(visibilityTimeoutMs / 3));
    this.#pollIntervalMs = pollIntervalMs;

    if (this.#heartbeatIntervalMs >= visibilityTimeoutMs) {
      throw new RangeError('Worker: heartbeatIntervalMs must be shorter than visibilityTimeoutMs');
    }
    this.#freeSlots = Array.from({ length: concurrency }, (_, i) => concurrency - i);
  }

  get name() {
    return this.#name;
  }

  /** Number of handlers currently running. */
  get active() {
    return this.#concurrency - this.#freeSlots.length;
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#pollTimer = this.#clock.setInterval(() => this.#fill(), this.#pollIntervalMs);
    this.#log.info('worker started', {
      concurrency: this.#concurrency,
      visibility_timeout_ms: this.#visibilityTimeoutMs,
      heartbeat_interval_ms: this.#heartbeatIntervalMs,
    });
    this.#fill();
  }

  /**
   * Stop leasing new jobs. The returned promise resolves once running
   * handlers have finished.
   */
  stop() {
    this.#running = false;
    if (this.#pollTimer !== null) this.#clock.clearInterval(this.#pollTimer);
    this.#pollTimer = null;
    return Promise.allSettled([...this.#inFlight]).then(() => undefined);
  }

  #fill() {
    while (this.#running && this.#freeSlots.length > 0) {
      const slot = /** @type {number} */ (this.#freeSlots.pop());
      const lease = this.#queue.lease({
        visibilityTimeoutMs: this.#visibilityTimeoutMs,
        owner: `${this.#name}/slot-${slot}`,
      });
      if (!lease) {
        this.#freeSlots.push(slot);
        return;
      }
      const run = this.#run(lease, slot).finally(() => {
        this.#inFlight.delete(run);
        this.#freeSlots.push(slot);
        this.#fill();
      });
      this.#inFlight.add(run);
    }
  }

  /**
   * @param {import('./queue.js').Lease} lease
   * @param {number} slot
   */
  async #run(lease, slot) {
    const { id, attempt } = lease;
    const started = this.#clock.now();
    const controller = new AbortController();
    const log = this.#log.child?.('worker', { worker: this.#name, slot, id, attempt }) ?? this.#log;

    log.info('job started');
    const heartbeat = this.#clock.setInterval(() => {
      const res = this.#queue.extend(id, lease.token, this.#visibilityTimeoutMs);
      if (res.ok) {
        log.debug('lease extended', { expires_in_ms: res.expiresAt - this.#clock.now() });
        return;
      }
      log.warn('heartbeat rejected', { reason: res.reason });
      this.#clock.clearInterval(heartbeat);
      controller.abort(new LeaseLostError(id, attempt));
    }, this.#heartbeatIntervalMs);

    try {
      await this.#handler(lease.payload, { id, attempt, signal: controller.signal, log });
    } catch (err) {
      this.#clock.clearInterval(heartbeat);
      this.#onFailure(lease, err, log);
      return;
    }

    this.#clock.clearInterval(heartbeat);
    const durationMs = this.#clock.now() - started;
    this.#metrics.observe('ferry_handler_duration_ms', durationMs);
    const res = this.#queue.ack(id, lease.token);
    if (res.ok) log.info('job completed', { duration_ms: durationMs });
    else log.warn('ack rejected', { reason: res.reason, duration_ms: durationMs });
  }

  #onFailure(lease, err, log) {
    this.#metrics.inc('ferry_handler_errors_total');
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof LeaseLostError) {
      // The job already belongs to someone else; nothing to give back.
      log.warn('handler stopped after lease loss');
      return;
    }
    const delayMs = this.#retry.delayFor(lease.attempt);
    const res = this.#queue.nack(lease.id, lease.token, { delayMs, error: message });
    if (!res.ok) {
      log.warn('nack rejected', { reason: res.reason, error: message });
      return;
    }
    if (res.state === 'dead') log.error('job failed permanently', { error: message });
    else log.warn('job failed, will retry', { error: message, retry_in_ms: delayMs });
  }
}
