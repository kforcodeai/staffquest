/**
 * Clocks.
 *
 * Everything time-related in ferry goes through a clock object so that the
 * queue, workers and maintenance loop can be driven deterministically in tests
 * and simulations. Production code uses SystemClock; tests use FakeClock.
 *
 * @typedef {object} Clock
 * @property {() => number} now                         epoch milliseconds
 * @property {(fn: () => void, ms: number) => any} setTimeout
 * @property {(handle: any) => void} clearTimeout
 * @property {(fn: () => void, ms: number) => any} setInterval
 * @property {(handle: any) => void} clearInterval
 * @property {(ms: number) => Promise<void>} sleep
 */

/** @implements {Clock} */
export class SystemClock {
  now() {
    return Date.now();
  }

  setTimeout(fn, ms) {
    return globalThis.setTimeout(fn, ms);
  }

  clearTimeout(handle) {
    globalThis.clearTimeout(handle);
  }

  setInterval(fn, ms) {
    return globalThis.setInterval(fn, ms);
  }

  clearInterval(handle) {
    globalThis.clearInterval(handle);
  }

  sleep(ms) {
    return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
  }
}

/** Let pending promise continuations run before the next timer fires. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * A manually advanced clock. Timers fire in due-time order (ties broken by the
 * order in which they were scheduled) and pending promise callbacks are
 * allowed to settle between timers, so `await clock.advance(ms)` behaves like
 * that much wall-clock time passing for code that only awaits clock timers.
 *
 * @implements {Clock}
 */
export class FakeClock {
  #now;
  #seq = 0;
  /** @type {Map<number, {id: number, at: number, seq: number, fn: () => void, every: number | null}>} */
  #timers = new Map();

  /** @param {number} [start] initial epoch ms */
  constructor(start = 0) {
    this.#now = start;
  }

  now() {
    return this.#now;
  }

  setTimeout(fn, ms) {
    return this.#schedule(fn, ms, null);
  }

  clearTimeout(handle) {
    this.#timers.delete(handle);
  }

  setInterval(fn, ms) {
    return this.#schedule(fn, ms, Math.max(1, ms));
  }

  clearInterval(handle) {
    this.#timers.delete(handle);
  }

  sleep(ms) {
    return new Promise((resolve) => this.setTimeout(resolve, ms));
  }

  /** Number of timers that are still scheduled. */
  get pendingTimers() {
    return this.#timers.size;
  }

  /**
   * Move time forward by `ms`, firing every timer that becomes due.
   * @param {number} ms
   */
  async advance(ms) {
    const target = this.#now + ms;
    await settle();
    for (;;) {
      const next = this.#nextDue(target);
      if (!next) break;
      this.#now = next.at;
      if (next.every === null) {
        this.#timers.delete(next.id);
      } else {
        next.at += next.every;
        next.seq = ++this.#seq;
      }
      next.fn();
      await settle();
    }
    this.#now = target;
    await settle();
  }

  #schedule(fn, ms, every) {
    const id = ++this.#seq;
    const delay = Math.max(0, Number(ms) || 0);
    this.#timers.set(id, { id, at: this.#now + delay, seq: id, fn, every });
    return id;
  }

  #nextDue(limit) {
    let best = null;
    for (const t of this.#timers.values()) {
      if (t.at > limit) continue;
      if (!best || t.at < best.at || (t.at === best.at && t.seq < best.seq)) best = t;
    }
    return best;
  }
}
