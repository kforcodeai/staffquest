/**
 * ExpiryIndex: a keyed binary min-heap ordered by a deadline (epoch ms).
 *
 * Used by the queue for two things: delayed jobs (ordered by the time they
 * become available) and leases (ordered by the time they expire). Each key is
 * present at most once; `set` inserts a key or moves it to a new deadline.
 *
 * All operations are O(log n) except `peek`/`has`/`get` which are O(1).
 */
export class ExpiryIndex {
  /** @type {{key: string, at: number}[]} */
  #heap = [];
  /** @type {Map<string, number>} key -> position in #heap */
  #pos = new Map();

  get size() {
    return this.#heap.length;
  }

  /** @param {string} key */
  has(key) {
    return this.#pos.has(key);
  }

  /** @param {string} key @returns {number | undefined} */
  get(key) {
    const i = this.#pos.get(key);
    return i === undefined ? undefined : this.#heap[i].at;
  }

  /**
   * Insert `key` with deadline `at`, or move an existing key to `at`.
   * @param {string} key
   * @param {number} at
   */
  set(key, at) {
    const i = this.#pos.get(key);
    if (i === undefined) {
      this.#heap.push({ key, at });
      this.#pos.set(key, this.#heap.length - 1);
      this.#up(this.#heap.length - 1);
      return;
    }
    const prev = this.#heap[i].at;
    this.#heap[i].at = at;
    if (at < prev) this.#up(i);
    else this.#down(i);
  }

  /** @param {string} key @returns {boolean} whether the key was present */
  delete(key) {
    const i = this.#pos.get(key);
    if (i === undefined) return false;
    this.#removeAt(i);
    return true;
  }

  /** Earliest entry without removing it. */
  peek() {
    return this.#heap.length ? { ...this.#heap[0] } : undefined;
  }

  /** Remove and return the earliest entry. */
  pop() {
    if (!this.#heap.length) return undefined;
    const top = this.#heap[0];
    this.#removeAt(0);
    return { ...top };
  }

  /**
   * Remove and return every entry whose deadline is <= `now`, earliest first.
   * @param {number} now
   */
  popDue(now) {
    const out = [];
    while (this.#heap.length && this.#heap[0].at <= now) out.push(this.pop());
    return out;
  }

  #removeAt(i) {
    const last = this.#heap.length - 1;
    const removed = this.#heap[i];
    this.#pos.delete(removed.key);
    if (i === last) {
      this.#heap.pop();
      return;
    }
    const moved = this.#heap.pop();
    this.#heap[i] = moved;
    this.#pos.set(moved.key, i);
    if (moved.at < removed.at) this.#up(i);
    else this.#down(i);
  }

  #up(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.#heap[parent].at <= this.#heap[i].at) break;
      this.#swap(i, parent);
      i = parent;
    }
  }

  #down(i) {
    const n = this.#heap.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let min = i;
      if (l < n && this.#heap[l].at < this.#heap[min].at) min = l;
      if (r < n && this.#heap[r].at < this.#heap[min].at) min = r;
      if (min === i) return;
      this.#swap(i, min);
      i = min;
    }
  }

  #swap(a, b) {
    const h = this.#heap;
    [h[a], h[b]] = [h[b], h[a]];
    this.#pos.set(h[a].key, a);
    this.#pos.set(h[b].key, b);
  }
}
