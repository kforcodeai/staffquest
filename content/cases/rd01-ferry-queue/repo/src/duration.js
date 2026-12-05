/**
 * Duration parsing for configuration values.
 *
 * Accepts a number of milliseconds, a numeric string (milliseconds), or a
 * compound string made of `<number><unit>` parts: "250ms", "30s", "1m30s",
 * "2h", "1.5s". Units: ms, s, m, h.
 */

const UNIT_MS = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 };
const PART = /(\d+(?:\.\d+)?)(ms|s|m|h)/gy;

/**
 * @param {number | string} value
 * @returns {number} milliseconds (integer)
 */
export function parseDuration(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new RangeError(`invalid duration: ${value}`);
    return Math.round(value);
  }
  if (typeof value !== 'string') throw new TypeError(`invalid duration: ${String(value)}`);

  const text = value.trim().toLowerCase();
  if (text === '') throw new RangeError('invalid duration: empty string');
  if (/^\d+$/.test(text)) return Number(text);

  let total = 0;
  let consumed = 0;
  PART.lastIndex = 0;
  for (let m = PART.exec(text); m !== null; m = PART.exec(text)) {
    total += Number(m[1]) * UNIT_MS[m[2]];
    consumed = PART.lastIndex;
  }
  if (consumed !== text.length) throw new RangeError(`invalid duration: ${value}`);
  return Math.round(total);
}

/**
 * Human-readable rendering used in log lines and error messages.
 * @param {number} ms
 */
export function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${+(ms / 1000).toFixed(3)}s`;
  const minutes = Math.floor(ms / 60_000);
  const rest = ms - minutes * 60_000;
  return rest === 0 ? `${minutes}m` : `${minutes}m${+(rest / 1000).toFixed(3)}s`;
}
