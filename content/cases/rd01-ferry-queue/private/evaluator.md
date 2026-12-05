# Evaluator notes: The transcode that ran five times (rd01-ferry-queue, v1)

## What the learner is expected to demonstrate

- Gets the repository running (`node scripts/check-env.js`), runs the existing tests, and reproduces the symptom with `node examples/issue-412.js` (exit 1: the 75 s transcode runs 5 times and is dead-lettered with `lease_expired`).
- States at least two competing explanations before settling, and uses an observation (local or from evidence) to tell them apart.
- Locates the defect and explains the mechanism: why the reclaim happens despite successful heartbeats, and why it cascades to five runs and the DLQ.
- Makes a small repair in the library, adds or adjusts a test, runs the regression suite, and explains what the fix guarantees: healthy heartbeating holders keep the job, and abandoned leases are still reclaimed after their real deadline.
- Recognizes that at-least-once delivery remains, so media-svc's non-idempotent `video.ready` webhook is a separate risk (good, not required).

## Ground truth

**Root cause.** In 1.6.0, `MemoryQueue` (`src/queue.js`) started tracking lease deadlines in an `ExpiryIndex` (`#leases`) so that `reapExpired()` only visits due entries (CHANGELOG #388). `lease()` writes the deadline to both `job.leaseExpiresAt` and `#leases.set(id, deadline)`. **`extend()` updates only `job.leaseExpiresAt` and never moves the index entry.** `reapExpired()` pops entries from `#leases.popDue(now)`, checks only that the job exists and is `leased`, and reclaims it. It never compares against `job.leaseExpiresAt`. So every lease is reclaimed at the first maintenance pass at or after `leasedAt + visibilityTimeoutMs`, however many heartbeats succeeded.

**Cascade to the DLQ.** Each redelivery is a new lease with a new index entry at `leasedAt + 30 s`. Every attempt of a job longer than about 30–35 s is reclaimed in turn. Each old holder's next heartbeat and its final ack are then rejected with `lease_lost`: fencing by token works correctly. After `maxAttempts` (5) reclaims, the job is dead-lettered with `deadReason: 'lease_expired'`. The handler never aborts because media-svc ignores `ctx.signal`, so every attempt finishes and sends a webhook.

**Arithmetic.** These figures are checked against the reproduction and the evidence.
- Repro: lease at 0, index deadline 30 s, maintenance every 5 s, so the reclaim happens at 30 s. Attempts start at 0, 30, 60, 90 and 120 s, and the fifth reclaim at 150 s dead-letters the job. Handler runs = 5; counters: `leases_total` 7 (2 thumbnails + 5), `leases_reclaimed_total` 5, `acks_rejected_total` 5.
- Prod log: leased 14:02:00.118, so the index deadline is 14:02:30.118 and the next maintenance tick is 14:02:35.004. `held_ms` = 35.004 − 0.118 = 34.886 s = 34,886 ms. The extension logged at 14:02:30.121 set the real deadline to 14:03:00.121, but the job was reclaimed at 14:02:35.004.
- 02 Nov metrics: 612 long jobs × 5 reclaims = 3,060 `leases_reclaimed_total` = 3,060 `acks_rejected_total`. `leases_total` = 18,240 first deliveries + 41 retries + 612 × 4 redeliveries = 18,240 + 41 + 2,448 = 20,729. `acks_total` = 18,240 − 612 = 17,628. `dead_lettered{lease_expired}` = 612.
- Staging run 1 (120 s): reclaim at about 120–125 s after each lease, so 118 s jobs finish first and 131 s / 186 s jobs run 5 times. `held_ms=123412` falls within 120–125 s.

## Competing explanations and how each is ruled out

| Hypothesis | Why it is plausible | How to rule it out |
| --- | --- | --- |
| **Jobs simply got longer (4K launch the day before the upgrade).** This is the main decoy. | The timeline coincides, the symptom only hits long jobs, and raising the timeout "helps". | Metrics for 19 Oct: 1.5.2 with 4K enabled, 598 jobs over 35 s, longest run 402 s, **0** reclaims. On 13 Oct, 455 long jobs on 1.5.2 also had 0 reclaims. Heartbeats are supposed to decouple job length from the timeout, and the 186 s staging job was reclaimed right after a successful extension. Locally: the repro fails with the default config, and `FERRY_VISIBILITY_TIMEOUT=120s` only moves the threshold. |
| Heartbeat-interval default change (#391) | It's in the same release and touches heartbeats. | The default is unchanged for 30 s (30 / 3 = 10 s). Staging run 2 with a 5 s heartbeat still produces 5 runs. Logs show the extensions succeeding. |
| Event-loop stall blocks heartbeats | This is the documented cause of redelivery in the README. | Lag p99 is 11 ms and max 96 ms. Heartbeats are logged on time right up to the reclaim. The repro uses a simulated clock with no stalls and still fails. |
| Stale ack / token fencing bug | The logs are full of `ack rejected` and `heartbeat rejected`. | These are consequences of the reclaim. The token belongs to an attempt that was already reclaimed, and rejecting it is correct (unit tests cover fencing). |
| Producer double-enqueue / dedupe | Duplicate work suggests duplicate jobs. | The same job id shows attempt=1..5, the leases follow reclaims, and `jobs_deduplicated` is irrelevant here. |
| Handler ignores `ctx.signal` | It explains why every attempt runs to completion. | It contributes to the cost of each duplicate but doesn't cause the reclaim. Honoring the signal would cut wasted work, but the job would still be dead-lettered. |
| Retry/jitter change (#379) | It's in the same release. | There are no handler errors or nacks for these jobs, and the redeliveries happen without any nack. |

## Reference fix (private/reference.patch)

1. In `extend()`, after updating `job.leaseExpiresAt`, call `this.#leases.set(id, job.leaseExpiresAt)` to move the index entry.
2. Defensively, in `reapExpired()`, if `job.leaseExpiresAt > now`, re-index the job at its real deadline and skip it.
3. Add a unit test: extend, pass the original deadline, expect no reclaim; pass the extended deadline, expect a reclaim.

About 8 lines of code plus a test.

## Acceptable alternative repairs (all pass the hidden checks)

- **Extend-only:** update the index in `extend()` (step 1 alone). This is correct because `ack`, `nack` and reclaim already delete the entry, and `lease` re-sets it.
- **Reaper-only, with re-index:** in `reapExpired()`, compare against `job.leaseExpiresAt`. If the lease is still live, put the job back into the index at its real deadline (`#leases.set(id, job.leaseExpiresAt)`) and continue. This is lazy re-indexing.
- **Drop the index for leases:** scan leased jobs and compare `leaseExpiresAt <= now`, as in 1.5.x. This is correct but gives up #388's CPU win. Accept it, and ask about the trade-off (report generation's large queue).
- Storing the lease token or attempt in the index and validating it, combined with any of the above.
- Any equivalent refactor, for example a single `#setDeadline(job, at)` helper used by `lease` and `extend`.

## Fixes that should fail (and do fail the hidden checks)

- **Raising the default visibility timeout** (or the example's config). This only moves the threshold. It fails the targeted checks (20 s visibility with a 70 s job) and breaks the unit test for the default.
- **Reaper skips a job if `leaseExpiresAt > now`, without re-indexing.** The entry has already been popped, so a holder that extends once and then dies is **never** reclaimed. This silently breaks crash and stall recovery, and the hidden test "still reclaimed after its extended deadline" fails. Label it `needs_correction` under reliability_and_correctness if the learner ships it.
- **Never reclaiming jobs that were ever extended** (a flag), or deleting the index entry on extend. Same failure: abandoned leases are never recovered.
- **Making the handler honor `ctx.signal`, or making media-svc idempotent, as *the* fix.** These are good mitigations, but the job still runs repeatedly and is still dead-lettered.
- **Disabling the reaper or raising `maxAttempts`.**

## Hidden checks (private/evaluator-tests/test/evaluator/lease-renewal.test.js)

1. The reported scenario with different numbers (20 s visibility, 5 s heartbeat, 1 s maintenance, 70 s job plus a 3 s job): each handler runs once, both complete, no reclaims, no rejected acks, nothing dead-lettered.
2. An extended lease is not reclaimed before its extended deadline.
3. An extended lease whose holder stops heartbeating **is** reclaimed after the extended deadline (attempt 2, the old token is fenced). This guards against the "never reclaim" half-fixes.
4. Twelve consecutive extensions: no reclaim, and the last extension sets the deadline.
5. After a redelivery, the second holder's extended lease isn't cut short.
6. A quick nack and re-lease keeps the full new lease. This already passes on the base revision; it guards against fixes that break index bookkeeping on nack.

On the base revision, checks 1–5 fail and check 6 passes. With the reference patch, all 6 pass. With each acceptable alternative above, all 6 pass. Raising the timeout and the no-re-index half-fix fail (verified during authoring).

## What a strong investigation looks like

- Runs setup and the unit tests first. They pass, and the learner notes that this means the suite doesn't cover the reported path.
- Runs the repro, then `FERRY_LOG_LEVEL=debug`, and reads one job's timeline. Notices `lease expired ... held_ms=30000` immediately after `lease extended expires_in_ms=30000`, i.e. the reclaim ignores the extension.
- Writes the hypotheses down and tests the cheap ones: `FERRY_VISIBILITY_TIMEOUT=120s` (the threshold moves) and `FERRY_HEARTBEAT_INTERVAL=5s` (no change). Asks for the metrics and uses the 19 Oct column to separate "4K made jobs longer" from "1.6.0 broke something".
- Reads the CHANGELOG, connects #388 to the reclaim path, and reads `extend` and `reapExpired` side by side, or adds a log in `reapExpired` printing `job.leaseExpiresAt - now`. This shows the reaper reclaiming a lease whose deadline is in the future.
- Writes a failing unit test first (or uses the repro as the check), applies a small fix, and checks **both** directions: no reclaim while heartbeating, and a reclaim after heartbeats stop.
- Mentions follow-ups: a 1.6.1 release, the other services on 1.6.0 (impact is low because their jobs are typically under 10 s, but any of their jobs that outlives one visibility timeout is affected), replaying the 612 dead-lettered jobs with `requeueDead`, and media-svc deduplicating `video.ready` because delivery stays at-least-once.

## Common errors and how to label them

- Concluding "it's the 4K jobs" from the timeline alone, without checking the 19 Oct data or the staging run: evidence_and_investigation `developing` (`needs_correction` if they ship a config change as the fix).
- Blaming the ack fencing because of the `ack rejected` lines, and changing ack to accept stale tokens. This makes things worse: two holders could both "complete" and stale holders could ack a newer attempt. Label technical_understanding / reliability_and_correctness `needs_correction`.
- A fix that passes the repro but not the "stops heartbeating" check, i.e. one that never verified recovery: reliability_and_correctness `needs_correction` or `developing`, depending on whether they reasoned about it.
- Claiming the fix gives exactly-once delivery. It doesn't. Duplicates are still possible after a real lease loss. Label technical_understanding `developing`.
- Not running the regression suite after the change: decision_and_verification `developing`.

## Things that must NOT be penalised

- Choosing any acceptable alternative repair, including dropping the index if the learner explains the CPU trade-off.
- Not writing a new unit test, if they verified with the repro and the existing suite and said why. Writing one is better, but don't label it `needs_correction`.
- Not asking for every evidence item. A learner who reasons it out from the local repro and code alone is fine.
- Not addressing media-svc idempotency or DLQ replay. These are follow-ups, not part of the repair target.
- Style, naming, or comment wording in the patch. Different log messages are fine.
- Using a debugger instead of logging, or reading code before running it.
- Spending time first on a plausible decoy (4K, heartbeat change) and then ruling it out with evidence. That is good process, not a gap.

## Suggested follow-ups and resources

- Resources: `sre-troubleshooting` (hypothesis-driven debugging), `mit-6-5840` (leases), `ddia` (delivery semantics, fencing tokens).
- Follow-up question: "If a pod stalls for 40 s and then recovers, what happens to its in-flight jobs after your fix, and what will media-svc's customers see?" This tests whether the learner understands that at-least-once delivery remains and that the handler needs to be idempotent.
- Transfer: the same "denormalised deadline not kept in sync" pattern appears in delayed-job promotion (`#delayed`). It is correct there because a delayed job's `availableAt` never changes after it is set. A learner who checks this is showing transfer.
