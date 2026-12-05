/**
 * Structured logfmt-style logger.
 *
 *   ts=2026-11-03T14:02:10.012Z level=info logger=worker msg="job completed" id=job_000417 attempt=1
 *
 * The timestamp comes from the supplied clock so simulated runs log simulated
 * time. Pass `formatTime` to change how it is rendered.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

/**
 * @param {{
 *   name?: string,
 *   level?: keyof typeof LEVELS,
 *   sink?: (line: string) => void,
 *   clock?: {now(): number},
 *   formatTime?: (ms: number) => string,
 *   fields?: Record<string, unknown>,
 * }} [options]
 */
export function createLogger({
  name = 'ferry',
  level = process.env.FERRY_LOG_LEVEL ?? 'info',
  sink = (line) => process.stderr.write(line + '\n'),
  clock = { now: () => Date.now() },
  formatTime = (ms) => new Date(ms).toISOString(),
  fields = {},
} = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;

  const emit = (lvl, msg, extra) => {
    if (LEVELS[lvl] < threshold) return;
    const all = { ts: formatTime(clock.now()), level: lvl, logger: name, msg, ...fields, ...extra };
    sink(
      Object.entries(all)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}=${fmt(v)}`)
        .join(' '),
    );
  };

  return {
    debug: (msg, extra) => emit('debug', msg, extra),
    info: (msg, extra) => emit('info', msg, extra),
    warn: (msg, extra) => emit('warn', msg, extra),
    error: (msg, extra) => emit('error', msg, extra),
    /** @param {string} childName @param {Record<string, unknown>} [childFields] */
    child: (childName, childFields = {}) =>
      createLogger({ name: childName, level, sink, clock, formatTime, fields: { ...fields, ...childFields } }),
  };
}

/** A logger that discards everything. */
export const silentLogger = createLogger({ level: 'silent', sink: () => {} });

function fmt(v) {
  const s = typeof v === 'string' ? v : v instanceof Error ? v.message : JSON.stringify(v);
  return /[\s"=]/.test(s) ? JSON.stringify(s) : s;
}
