/**
 * Retry policy: exponential backoff with optional full jitter.
 *
 *   delay(attempt) = min(maxMs, baseMs * 2^(attempt-1))          jitter: 'none'
 *   delay(attempt) = random() * min(maxMs, baseMs * 2^(attempt-1)) jitter: 'full'
 *
 * `attempt` is the 1-based number of the delivery that just failed.
 */
export class RetryPolicy {
  #baseMs;
  #maxMs;
  #jitter;
  #random;

  /**
   * @param {{baseMs?: number, maxMs?: number, jitter?: 'full' | 'none', random?: () => number}} [options]
   */
  constructor({ baseMs = 1_000, maxMs = 60_000, jitter = 'full', random = Math.random } = {}) {
    if (baseMs <= 0 || maxMs < baseMs) throw new RangeError('RetryPolicy: need 0 < baseMs <= maxMs');
    this.#baseMs = baseMs;
    this.#maxMs = maxMs;
    this.#jitter = jitter;
    this.#random = random;
  }

  /** @param {number} attempt 1-based */
  ceilingFor(attempt) {
    const exp = Math.min(30, Math.max(0, attempt - 1));
    return Math.min(this.#maxMs, this.#baseMs * 2 ** exp);
  }

  /** @param {number} attempt 1-based */
  delayFor(attempt) {
    const ceiling = this.ceilingFor(attempt);
    if (this.#jitter === 'none') return ceiling;
    return Math.floor(this.#random() * ceiling);
  }

  /** @param {{baseMs: number, maxMs: number, jitter: 'full' | 'none'}} retryConfig */
  static fromConfig(retryConfig, random) {
    return new RetryPolicy({ ...retryConfig, random });
  }
}

/** A deterministic pseudo-random source (mulberry32) for tests and simulations. */
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
