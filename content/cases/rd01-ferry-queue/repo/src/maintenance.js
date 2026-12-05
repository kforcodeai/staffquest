import { SystemClock } from './clock.js';
import { silentLogger } from './logger.js';
import { noopMetrics } from './metrics.js';

/**
 * Periodic housekeeping for a queue: promotes delayed jobs that are due and
 * reclaims expired leases. Run exactly one Maintenance per queue.
 */
export class Maintenance {
  #queue;
  #clock;
  #log;
  #metrics;
  #intervalMs;
  #timer = null;
  #ticks = 0;

  /**
   * @param {import('./queue.js').MemoryQueue} queue
   * @param {{
   *   clock?: import('./clock.js').Clock,
   *   logger?: ReturnType<typeof import('./logger.js').createLogger>,
   *   metrics?: import('./metrics.js').MemoryMetrics,
   *   intervalMs?: number,
   * }} [options]
   */
  constructor(queue, { clock = new SystemClock(), logger = silentLogger, metrics = noopMetrics, intervalMs = 5_000 } = {}) {
    this.#queue = queue;
    this.#clock = clock;
    this.#log = logger.child?.('maintenance') ?? logger;
    this.#metrics = metrics;
    this.#intervalMs = intervalMs;
  }

  start() {
    if (this.#timer !== null) return;
    this.#timer = this.#clock.setInterval(() => this.tick(), this.#intervalMs);
  }

  stop() {
    if (this.#timer !== null) this.#clock.clearInterval(this.#timer);
    this.#timer = null;
  }

  /** Run one housekeeping pass. Exposed for tests and for manual draining. */
  tick() {
    this.#ticks += 1;
    const promoted = this.#queue.promoteDue();
    const reclaimed = this.#queue.reapExpired();
    this.#metrics.inc('ferry_maintenance_ticks_total');
    if (reclaimed > 0) this.#log.info('maintenance pass', { promoted, reclaimed });
    return { promoted, reclaimed };
  }

  get ticks() {
    return this.#ticks;
  }
}
