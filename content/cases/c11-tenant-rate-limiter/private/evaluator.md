# Evaluator notes — Tenant rate limits for a public API (v1)

All numbers are simulated case data from `interviewer.md` and `private/evidence.yaml`. Judge the learner only against facts that had been stated or revealed at the time of the turn.

## What the learner is expected to demonstrate

1. **Framing.** The limiter exists to (a) protect shared backends and other tenants and (b) honour a published, contractual rate without rejecting compliant tenants. The learner should turn "sustained N, short bursts up to 2N" into an explicit contract: scope (per tenant across keys), the algorithm's parameters, the response (429, `Retry-After`, ideally rate-limit headers), and the tolerance (≈10% over for a few seconds; fewer than 0.1% wrong 429s). Strong learners notice that a request count alone may not protect the render pool and ask about endpoint cost.
2. **Technical understanding.** They choose a limiting algorithm and can explain its burst behaviour. They also explain why the current limiter failed: per-replica thresholds that are not divided by the replica count give an effective limit of plan × N, which grows with autoscaling. Fixed windows also allow up to 2× at window boundaries.
3. **Quantitative reasoning.** They estimate the counter-store load and latency at peak, the memory needed for limit state, and at least one bound on over- or under-admission for their chosen placement.
4. **Reliability and correctness.** They decide what happens when the counter store is slow or down (fail open or closed, a timeout consistent with the 2 ms budget, a local fallback) and how hot tenants and abusive traffic are handled. Strong learners also cover rollout: shadow mode before enforcing, because tenants currently over their nominal limits will start receiving 429s.
5. **Alternatives and economics.** They compare at least two placements (central store, local plus sync, leasing or hybrid, split, sticky routing) against accuracy, latency, failure behaviour and build effort for 3 engineers over a quarter. They also justify shared versus dedicated Redis.

A short session (12 min) can reasonably cover only items 1–3 and part of 4. Mark what was not reached as `not_observed`, not as a gap.

## Ground truth about the incident (for when the learner analyses it)

- The current limiter applies the full plan limit on each replica: 100 req/s × 40 replicas = **4,000 req/s** effective for a Growth tenant, and after scale-out to 60 replicas, 100 × 60 = **6,000 req/s**. This matches the timeline (≈4,000 admitted at 14:03 and ≈6,000 after 14:09). The 429 handling and the retries raised gateway CPU, the autoscaler added replicas, and that raised the effective limit. This is a feedback loop.
- Offered load: 30 hosts × 200 concurrency = 6,000 requests in flight. With a 250 ms client timeout and immediate retry, 6,000 / 0.25 s ≈ **24,000 req/s** (Little's law).
- Render pool: normal ≈ 3,000 renders/s + 4,000–6,000 renders/s from G-2231 = 7,000–9,000 renders/s against ≈ 5,000 renders/s of capacity, which meant queueing and timeouts. Renders whose client had already timed out kept consuming capacity, because there was no cancellation.
- Even a correct limiter at the nominal 100 req/s would have admitted only ≈100 renders/s from G-2231, which is harmless. A correct count-based limit alone still leaves a gap, though. An Enterprise tenant at its 5,000 req/s limit sending only renders would add 5,000 renders/s, so 3,000 + 5,000 = 8,000 renders/s, above capacity. A render-specific allowance, a cost-weighted token or a concurrency cap on render is a strong addition (one render ≈ 400 ms of render CPU, about 80× a read's 5 ms of database time). It is not required.

## Key calculations (show arithmetic)

### Scale and error budget
- Per replica at peak: 60,000 / 40 = **1,500 req/s**.
- Monthly requests: 20,000 req/s × 86,400 s × 30 = **51.84 billion**. At 99.9%, the budget is 0.001 × 51.84 B = **51.84 M failed requests** (equivalently, 43.2 minutes of full outage in 30 days).
- Incident cost: 60,000 req/s × 7% × 2,280 s (38 min) = **9,576,000 ≈ 9.6 M** failed requests, about **18.5%** of the monthly budget.

### Central counter on every request (Redis, one atomic script per check)
- Calls: **60,000 calls/s** at peak (one per request). Over 6 shards ≈ **10,000 calls/s per shard**.
- CPU: one shard saturates at ≈50,000 script calls/s, so 10,000/s ≈ **20% CPU**. Adding the 25% background load gives **≈45%**, which is in the ≤70% band where p99 ≤ 1.0 ms. That fits the 2 ms budget.
- With 30% growth: 78,000 / 6 = 13,000/shard ≈ 26% + 25% = **≈51%**, still fine.
- Alternative with simple ops (for example, a sliding window counter using 2 INCRs): 120,000 ops/s fleet ÷ 6 = 20,000 ops/s per shard ÷ 120,000 saturation ≈ **17% CPU**. This is also fine.
- **Common wrong calculation:** multiplying by the replica count (60,000 × 40 = 2.4 M calls/s). Each request is checked once, wherever it lands.
- **Hot key under abuse:** if every one of the ≈24,000 offered req/s from one tenant is checked against a single key on one shard, that is 24,000 / 50,000 ≈ 48% CPU on that shard. With the 25% background and its ≈20% share of normal checks, it reaches ≈93% CPU, so p99 is 3 ms+ with spikes to ≈10 ms. This hurts every tenant on that shard (≈1/6) and the session store. The fix is a **local deny cache**: after a denial, the replica rejects that tenant locally until the computed retry time (for example, up to 100 ms). The Redis calls for that tenant then drop to ≤ 40 replicas × 10/s = **400 calls/s**.
- The busiest compliant tenant (E-017, max 6,800 req/s) puts 6,800 / 50,000 ≈ 14% CPU on its shard, which is acceptable.

### Memory for limit state
- Token bucket or GCRA: one small hash or string per tenant, ≈100–200 B with Redis overhead. 12,000 × 200 B ≈ **2.4 MB**. Per tenant × 3 endpoint classes = 36,000 keys ≈ **7.2 MB**. This is negligible against ≈10 GB free per shard (16 GB − 6 GB).
- Sliding window **log**: entries = rate × window. For a 1 s window at peak, 60,000 entries × ~100 B ≈ 6 MB. For a 60 s window, 3.6 M entries ≈ **360 MB**, plus 3 operations per request (ZADD, ZREMRANGEBYSCORE, ZCARD). It is feasible here, but its cost grows with traffic rather than with tenants, and it buys exactness the 10% tolerance does not need. Accept it if justified, and label `developing` only if the learner claims it is cheap without checking.
- Local in-process state per replica: 12,000 × ~100 B ≈ 1.2 MB. Negligible.

### Burst parameters
- Token bucket: refill rate N/s, capacity 2N (Growth: 100/s, capacity 200). GCRA equivalent: emission interval T = 1/N, tolerance τ = (B − 1) × T with B = 2N. For Growth, τ = 199 × 10 ms = **1.99 s**.
- G-1290 sends 900 req/s for 5 s = 4,500 requests per minute. A (100/s, 200) bucket admits 200 + 100 × 5 = **700** of those and rejects **3,800 (≈84%)**. Under a per-minute quota of 6,000/min it would pass. This is not an argument for either definition. It shows that enforcing the published limit will start rejecting real tenants (64 Growth and 310 Free tenants exceed their sustained limit at least once an hour), which argues for shadow mode and communication before enforcing.

### Dividing the limit across replicas (L / N per replica)
- Free: 10 / 40 = **0.25 tokens/s per replica**, and burst 20 / 40 = **0.5 tokens**, which is less than one request. Each replica must round capacity up to 1. A burst of 20 requests spread at random over 40 replicas reaches on average 40 × (1 − (39/40)^20) = 40 × (1 − 0.603) ≈ **15.9 distinct replicas**, so ≈4 of the 20 requests (≈20%) hit a replica whose single token is spent and get a **wrong 429**. This is an analyze-level bonus, not required.
- E-017: allowance 5,000 / 40 = **125 req/s per replica**. Its per-replica rate is ≈105 ± 30%, so up to ≈**136.5 req/s** on some replicas in some seconds. That produces wrong 429s while the tenant runs at only 84% (4,200 / 5,000) of its global limit, which breaks the < 0.1% under-admission target.
- N changes from 24 to 80 with autoscaling, so every replica must track the current N. During scale events the split is temporarily wrong.
- Over-admission is near zero when N is current. Under-admission is the weakness. This design is **defensible as an immediate stop-gap** (it removes the × N multiplication with a one-line change) and weak as the final design for small limits.

### Local counting with periodic sync to a shared store (interval S)
- Between syncs, replicas act on a stale global view, so roughly every request admitted during one interval after the limit is crossed is excess. **Excess ≈ R × S per enforcement window**, where R is the tenant's offered rate. (With leftover allowance A visible to all N replicas, the worst case is min(R × S, (N − 1) × A).) Exact modelling is not required.
  - For an abuser at R = 24,000 req/s with S = 100 ms, the excess is ≈2,400 requests per window against a 100 req/s limit, **≈25× the limit**. That fails the tolerance unless a per-replica local cap is added (for example, each replica admits at most ⌈k × L / N⌉ per interval).
  - For a compliant-but-slightly-over Enterprise tenant (E-044 at 1,100 against 1,000) with S = 100 ms, the excess is ≤ 1,100 × 0.1 = **110 (11%)**, right at the tolerance. With S = 50 ms it is **≈5.5%**.
- Sync load (uncertain, analyze-level, do not penalise if absent). Per replica per interval there is at most one update per distinct tenant seen, and never more than the requests in the interval: 1,500 × 0.1 s = 150. That gives ≤ 1,500 updates/s per replica, or ≤ **60,000/s fleet-wide**, about the same as checking per request. The median Enterprise tenant sends 33,000 / 190 / 40 ≈ **4.3 req/s per replica**, or 0.43 requests per 100 ms, so batching saves almost nothing for it. Only hot tenants batch well (E-017: 105/s per replica, ≈10.5 per 100 ms, so ≈10× fewer writes). At this scale, local-plus-sync mainly buys latency and failure isolation, not lower store load. If a learner claims it cuts Redis load by ~90% for all tenants, label quantitative reasoning `developing`.

### Leasing (hybrid)
- A replica takes c tokens at a time from the central bucket and admits locally until they are used or the lease expires (for example, after 1 s). For E-017 with c = 25: 105 / 25 ≈ 4.2 lease calls/s per replica × 40 ≈ **170 calls/s** instead of ≈4,200. Tokens are debited in advance, so there is no over-admission beyond lost writes. Stranded tokens are at most N × c = 40 × 25 = **1,000 tokens = 0.2 s** of E-017's limit, a small, bounded under-admission. For small tenants c = 1, which is the same as a per-request check.

### Counter store failure
- A shard failover takes 11–19 s, during which ≈1/6 of tenant keys are unavailable.
- **Fail closed:** 60,000 / 6 = 10,000 req/s × 15 s ≈ **150,000 wrong 429s** per failover (170,000 at the 17 s event value). That violates the under-admission target for compliant tenants and would likely be treated as an outage by Enterprise customers.
- **Current 1,000 ms timeout:** 10,000 req/s waiting ≈1 s each means ≈10,000 in flight across the fleet, or ≈**250 per replica** (Little's law), against a pool of 32 connections per Redis node per replica. Those requests queue for connections, and every affected tenant gets roughly 1 s of added latency, against a 2 ms limiter budget. They do not hit the 4,000 in-flight cap, so it is degradation rather than a fleet outage. A request-path timeout of a few ms plus a circuit breaker is needed.
- **Fail open with a local fallback** (for example, per-replica L / N × a safety factor, or a coarse per-replica cap) during the outage, with backend protection (a render concurrency cap or load shedding) as defence in depth. This is the expected default. Plain fail open is `developing` if the learner states the exposure window and accepts it.
- **Lost writes after promotion** (≈100–400 ms of updates): a one-off over-admission of at most ≈0.4 s × L per affected tenant, within tolerance. Recognising that this is bounded and acceptable is a strong signal. Treating it as needing synchronous replication or consensus is over-engineering (`developing`).

### Clocks
- Computing the refill with Redis `TIME` inside the script gives one clock per key. If gateways supply timestamps, 40 ms of skew means a refill error of up to 0.04 s × N tokens (E-017: 0.04 × 5,000 = 200 tokens ≈ 4% of one second), and a negative elapsed time must be clamped to zero. Local buckets should use a monotonic clock. This is minor and not required unless the learner's design depends on cross-replica timestamps.

## Strong approaches (accept all of these)

1. **Central token bucket or GCRA in Redis, one atomic script per request.** This includes a small timeout (≈2–5 ms), a local deny cache for over-limit tenants, fail open to a local fallback, and `Retry-After`. It is defensible because ≈45% shard CPU and p99 ≤ 1 ms fit the budget, it is the simplest to build in a quarter, and it is exact enough. The learner may use the shared cluster (with headroom, at the cost of blast radius shared with sessions) or a dedicated one (two weeks to provision, with isolation). Both are acceptable with a reason.
2. **Local buckets with asynchronous reconciliation** (push deltas and pull global usage every S ms). This is defensible when the learner bounds the over-admission (≈R × S), keeps S small, and adds a per-replica cap for abusive or small tenants. Its strengths are no store on the request path for latency and graceful degradation when the store fails.
3. **Hybrid.** Central checks for most tenants, plus token leasing or local batching for hot tenants (E-017, contractual bursts), plus a local fallback on store failure. This is the most complete option. It must not be required, because the simpler central design is sufficient at this scale.
4. **Dividing the limit (L / N per replica)** as an **immediate stop-gap** while the real design is built, or as a final design for large-limit tenants combined with another mechanism for small limits. Accept it as phase 0. As a final design for everyone, the small-limit and skew problems apply (see above), so label it `developing` if they are not addressed.
5. **Tenant-affinity routing** (consistent hashing of tenant to a subset of replicas) with exact local counters. This is defensible when the learner handles a tenant larger than one replica (E-017 at 6,800 req/s ÷ 1,500 req/s per replica ≈ 4.5 replicas, so it needs a subset plus a split) and rebalancing during autoscaling.
6. **An off-the-shelf global rate-limit service** (for example, an Envoy-style rate-limit service backed by Redis). This is equivalent to approach 1 with a different build/maintain trade-off. Accept it with reasoning about latency and failure mode.

Valid algorithm choices: token bucket, GCRA, sliding window counter, leaky bucket as a meter. A fixed window is acceptable only if the learner acknowledges the 2× boundary effect and argues it fits the tolerance. A sliding window log is acceptable if its cost is justified.

## Common errors and how to label them

| Error | Dimension | Label |
|---|---|---|
| Keeps a per-replica threshold equal to the plan limit (repeats the × N multiplication) | technical_understanding, reliability_and_correctness | needs_correction |
| Computes store load as requests × replicas, or similar unit errors that drive a decision | quantitative_reasoning | needs_correction |
| Claims an asynchronously synced or local design is "exact" or never over-admits | technical_understanding | needs_correction |
| Async sync without any over-admission bound or local cap, but otherwise sound | quantitative_reasoning / reliability_and_correctness | developing |
| Fixed window with no awareness of boundary bursts | technical_understanding | developing |
| Fails closed on store outage without noticing that compliant tenants get 429s | reliability_and_correctness | needs_correction (developing if the trade-off is stated and justified) |
| Keeps a ~1 s store timeout on the request path, or gives no timeout when asked | reliability_and_correctness | developing (needs_correction if the learner explicitly argues 1 s is fine) |
| Ignores the hot key or abuser load on the counter store when asked about the incident traffic | reliability_and_correctness | developing |
| Assumes perfect clocks across replicas in a design that depends on cross-replica timestamps | technical_understanding | developing |
| Jumps to Redis or an algorithm with no statement of what tenants are promised or of the tolerance | framing | developing |
| Proposes building a consensus-based counter (synchronous replication) without noting that the tolerance allows ~10% | alternatives_and_economics | developing |

## Things that must NOT be penalised

- Choosing among token bucket, GCRA and sliding window counter, provided the burst semantics are stated.
- Choosing shared or dedicated Redis, or a different store, with a reason.
- Not computing the balls-in-bins under-admission, the sync-load batching analysis or the clock-skew error. These are analyze-level bonuses.
- Approximate arithmetic within ~20% of the values above, or different but stated assumptions (for example, 250 B per key).
- Defining "short burst" differently (for example, adding a per-minute quota) when it is explained and the customer impact is considered.
- Deferring multi-region before the event introduces it, since only one region existed.
- Not proposing endpoint-cost limits. It is a strong addition but not required.
- A simpler phase-0 fix followed by a later design. Deferral with a reason can be the strongest answer.
- Not requesting evidence the learner did not need, and disagreeing with Dana when the learner argues the point.
- In short sessions, everything not reached. Mark it `not_observed`.

## Events (evaluator view)

- `second-region-global-limits`: expect per-region enforcement of a global limit, using a static or demand-based split, or asynchronous cross-region reconciliation with a stated error. A synchronous cross-region check (85 ms) against a 2 ms budget is `needs_correction`. Static 50/50 split example: a 1,000 req/s tenant whose traffic shifts to 80/20 needs 800 in one region but has 500, so 300 req/s of wrong 429s (37.5% of that region's traffic). A demand-based reallocation every few seconds with a floor per region fixes it.
- `enterprise-contract-burst`: the burst above the sustained rate is (20,000 − 2,000) × 30 s = **540,000 requests**. A single bucket with capacity 540,000 allows an instantaneous dump with no 20,000/s ceiling, and at 2,000/s it refills in 540,000 / 2,000 = **270 s (4.5 min)**, not 10 min. Expect two limits: a peak-rate bucket of 20,000/s with a small capacity, plus a burst-credit allowance that refills over 10 min (or scheduled burst windows). Limiter load is 20,000 checks/s on one key, ≈40% of a shard. With 25% background and ≈20% from normal checks, that is ≈85%, where p99 reaches 3 ms and breaks the budget, so leasing or local batching is needed for this tenant. Renders: 10% × 20,000 = 2,000 renders/s on top of ≈3,000 = **5,000 renders/s**, right at the pool's capacity. That should prompt a render allowance or a check on timing. Gateway: +18,000 req/s ≈ 12 more replicas at 1,500 req/s each, with 90 s scale-up lag. Pre-scaling for a scheduled burst is a good answer.
- `counter-store-failover`: see "Counter store failure" above.

## Suggested follow-ups and resources

- Algorithm and burst semantics (token bucket, GCRA, sliding windows): `sdi-xu` (rate limiter chapter).
- Hot keys, partitioning and asynchronous replication loss: `ddia` (Partitioning, Replication).
- Capacity and latency budgeting for the counter store: `sre-nalsd`.
- `429` and `Retry-After` semantics: `rfc-9110` (10.2.3 Retry-After).
- TTL on counter keys: `redis-expire`.
- Follow-up probes for a later session: limits for a different shared resource (for example, concurrent connections per tenant on a WebSocket service), or turning a global quota into per-region enforcement with a bounded error.
