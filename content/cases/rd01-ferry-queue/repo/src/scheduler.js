import { SystemClock } from './clock.js';
import { silentLogger } from './logger.js';

/**
 * Recurring enqueues ("every 15 minutes, enqueue a cleanup job").
 *
 * Each firing uses a dedupe key derived from the schedule name and the
 * interval slot, so a schedule that fires twice for the same slot (for
 * example after a restart) does not produce two jobs while the first is
 * still pending.
 */
export class Scheduler {
  #queue;
  #clock;
  #log;
  /** @type {Map<string, {intervalMs: number, makePayload: () => unknown, timer: any, fired: number}>} */
  #schedules = new Map();

  /**
   * @param {import('./queue.js').MemoryQueue} queue
   * @param {{clock?: import('./clock.js').Clock, logger?: ReturnType<typeof import('./logger.js').createLogger>}} [options]
   */
  constructor(queue, { clock = new SystemClock(), logger = silentLogger } = {}) {
    this.#queue = queue;
    this.#clock = clock;
    this.#log = logger.child?.('scheduler') ?? logger;
  }

  /**
   * @param {string} name
   * @param {number} intervalMs
   * @param {() => unknown} makePayload
   */
  every(name, intervalMs, makePayload) {
    if (this.#schedules.has(name)) throw new Error(`schedule already exists: ${name}`);
    if (!(intervalMs >= 1_000)) throw new RangeError('Scheduler: intervalMs must be at least 1s');
    const entry = { intervalMs, makePayload, timer: null, fired: 0 };
    entry.timer = this.#clock.setInterval(() => this.#fire(name, entry), intervalMs);
    this.#schedules.set(name, entry);
    return this;
  }

  /** @param {string} name */
  cancel(name) {
    const entry = this.#schedules.get(name);
    if (!entry) return false;
    this.#clock.clearInterval(entry.timer);
    this.#schedules.delete(name);
    return true;
  }

  stopAll() {
    for (const name of [...this.#schedules.keys()]) this.cancel(name);
  }

  /** @param {string} name */
  firedCount(name) {
    return this.#schedules.get(name)?.fired ?? 0;
  }

  #fire(name, entry) {
    const slot = Math.floor(this.#clock.now() / entry.intervalMs);
    const { id, deduplicated } = this.#queue.enqueue(entry.makePayload(), { dedupeKey: `${name}:${slot}` });
    entry.fired += 1;
    this.#log.debug('schedule fired', { schedule: name, slot, id, deduplicated });
  }
}
