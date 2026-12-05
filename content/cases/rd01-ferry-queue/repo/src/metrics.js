/**
 * Minimal in-memory metrics. Counters and summaries are keyed by name plus an
 * optional label set; `snapshot()` returns plain objects suitable for logging
 * or exposing on a /metrics endpoint.
 */
export class MemoryMetrics {
  /** @type {Map<string, number>} */
  #counters = new Map();
  /** @type {Map<string, {count: number, sum: number, max: number}>} */
  #summaries = new Map();

  /**
   * @param {string} name
   * @param {number} [by]
   * @param {Record<string, string>} [labels]
   */
  inc(name, by = 1, labels) {
    const key = keyOf(name, labels);
    this.#counters.set(key, (this.#counters.get(key) ?? 0) + by);
  }

  /**
   * @param {string} name
   * @param {number} value
   * @param {Record<string, string>} [labels]
   */
  observe(name, value, labels) {
    const key = keyOf(name, labels);
    const s = this.#summaries.get(key) ?? { count: 0, sum: 0, max: -Infinity };
    s.count += 1;
    s.sum += value;
    s.max = Math.max(s.max, value);
    this.#summaries.set(key, s);
  }

  /** @param {string} name @param {Record<string, string>} [labels] */
  counter(name, labels) {
    return this.#counters.get(keyOf(name, labels)) ?? 0;
  }

  snapshot() {
    return {
      counters: Object.fromEntries(this.#counters),
      summaries: Object.fromEntries([...this.#summaries].map(([k, s]) => [k, { ...s, mean: s.sum / s.count }])),
    };
  }

  reset() {
    this.#counters.clear();
    this.#summaries.clear();
  }
}

/** Metrics sink that drops everything. */
export const noopMetrics = {
  inc() {},
  observe() {},
  counter() {
    return 0;
  },
  snapshot() {
    return { counters: {}, summaries: {} };
  },
};

function keyOf(name, labels) {
  if (!labels) return name;
  const parts = Object.keys(labels)
    .sort()
    .map((k) => `${k}="${labels[k]}"`);
  return `${name}{${parts.join(',')}}`;
}
