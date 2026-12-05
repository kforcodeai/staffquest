import { randomBytes } from 'node:crypto';

/**
 * Job ids are sequential per queue (readable in logs); lease tokens are random
 * so that a stale holder cannot guess the token of a newer lease.
 *
 * @param {{prefix?: string, token?: () => string}} [options]
 */
export function createIdGenerator({ prefix = 'job', token = () => randomBytes(8).toString('hex') } = {}) {
  let n = 0;
  return {
    jobId() {
      n += 1;
      return `${prefix}_${String(n).padStart(6, '0')}`;
    },
    token,
  };
}
