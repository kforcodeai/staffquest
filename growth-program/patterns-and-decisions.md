# Production Patterns and Engineering Decisions

Use one focused discussion in the weekly design slot. Begin with the problem and the invariant, compare alternatives, then decide what evidence would change the choice. A pattern name is not a design justification. Reading these cards establishes reasoning evidence; operational evidence requires a lab or work change.

## Patterns worth recognizing

| Pattern | Useful when | Common trap / boundary | Verification question |
|---|---|---|---|
| Explicit API contract | Clients need stable behavior across changes | Status codes alone omit authorization, validation, pagination, concurrency, and compatibility | Can an old client keep working during a rolling release? |
| Deadline and bounded retries | Transient dependency failures can recover within a useful time | Retrying at every layer amplifies load; a timeout can follow a committed side effect | Are attempts, in-flight work, and total elapsed time bounded? |
| Idempotency and deduplication | Retried requests/messages must not repeat a logical effect | A key cached after the effect leaves a crash window; expiry can permit late duplicates | What happens during concurrent duplicates and ambiguous completion? |
| Circuit breaker, bulkhead, admission control | A degraded dependency threatens shared capacity | A breaker does not enforce a concurrency budget; fallback can overload another service | Can healthy/priority traffic still complete during overload? |
| Cache-aside / bounded stale reads | A defined freshness tolerance permits reuse | Cold-cache and outage traffic can overwhelm the origin; correctness state has different eviction needs | What is user-visible staleness and origin load during failure? |
| Transactional outbox | A DB change and event publication must stay coordinated | Outbox publication can repeat; consumers still need appropriate idempotency | Can a crash lose the event or duplicate a side effect? |
| Queue with backpressure and DLQ | Work can be deferred and consumers have finite capacity | A queue stores delay; endless retry/replay can worsen an outage | What bounds queue age, attempts, and replay impact? |
| Expand / migrate / contract | Old and new code must coexist during schema evolution | Reverting application code may not reverse destructive data changes | Can both versions read/write safely through the rollout? |
| Lease plus fencing | A paused former owner can resume after losing its lease | The protected resource must reject stale tokens; a lock service alone cannot force that | Does a stale owner fail when it attempts the actual write? |
| SLO and actionable alert | Teams must detect customer-impacting degradation | Every noisy metric need not page someone; a green dashboard may miss a failed journey | Does a test failure alert the right owner with a useful first action? |

Relevant primary readings: [AWS on retries and backoff](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) and [Google SRE Workbook](https://sre.google/workbook/table-of-contents/). Use official database/runtime/cloud documentation for the exact implementation in a lab.

## Decision exercise format

Give the learner only the prompt first. Allow clarifying questions. Within 20 minutes, ask for a recommendation, two alternatives, a key calculation or invariant, failure handling, rollout/rollback, and a revisit trigger. Use the remaining design slot for a changed constraint and feedback. Mentor guidance below is conditional, not a single required answer.

### D1. Redis is full during checkout

**Prompt:** Checkout latency and errors rise. Redis reports memory pressure. It contains a product cache, sessions, and idempotency records. Database headroom is unknown. A teammate proposes enabling eviction and falling back to Postgres.

**Ask for:** first observations, mitigation, correctness implications, and a longer-term separation decision.

<details>
<summary>Mentor discussion after the learner commits</summary>

First distinguish rejected writes from a killed Redis process, and identify growth, limits, key roles, and affected requests. Unconditional eviction risks sessions or duplicate operations. Unbounded fallback risks an origin outage. Capacity relief, stopping a growth source, admission control, or removal of verified-disposable cache data may be appropriate depending on evidence.

Separate correctness-critical state and cache policy where the requirements justify it; do not prescribe separate clusters without discussing cost, persistence, durability, and operational ownership. Verify recovered customer operations and underlying pressure, not just memory usage. Changed constraint: the database can absorb only a small fraction of cache misses.

</details>

### D2. Is a timed-out payment safe to retry?

**Prompt:** A payment provider times out after three seconds. Sometimes the charge has already succeeded. The endpoint retries automatically and records an idempotency key only after success.

**Ask for:** the guarantee, failure windows, state model, provider contract, test cases, and reconciliation.

<details>
<summary>Mentor discussion after the learner commits</summary>

A timeout leaves an unknown outcome. A result cache written afterward does not close the crash window. Consider a durable operation identity, concurrency control, provider-supported idempotency and lookup, consistent payload semantics, and a recoverable pending/unknown state. Exactly-once effects are an end-to-end property under specific assumptions, not a queue setting.

Check concurrent duplicates, a crash after provider commit, delayed retry beyond retention, conflicting payloads, and a lost success response. For an external side effect, a local DB transaction alone cannot atomically control the provider. Changed constraint: the provider has neither idempotency nor a reliable status lookup; discuss what guarantee is actually possible and what product behavior must change.

</details>

### D3. Add replicas or fix the database?

**Prompt:** API latency is rising. Each of 20 replicas can open 30 DB connections. The DB's safe application-connection budget for this scenario is 400. A teammate proposes scaling to 40 replicas.

**Ask for:** a capacity calculation, useful next observations, and a safe experiment.

<details>
<summary>Mentor discussion after the learner commits</summary>

Configured potential demand is 600 connections already, increasing to 1,200 after scaling, before accounting for other clients. Actual usage must be observed; potential maximum is not current utilization. Distinguish application CPU, pool wait, locks, slow queries, and server saturation. More replicas may worsen DB pressure even if application CPU improves.

Discuss per-service/global budgets, pooling, connection lifetime, transaction duration, workload admission, and query changes. Do not choose a pool size without workload and database evidence. Changed constraint: CPU is actually saturated in the API while the database has headroom; revisit the recommendation.

</details>

### D4. Does this team need Kubernetes and Istio?

**Prompt:** A five-person team operates three services. Managed deployment works, but a proposal would introduce Kubernetes, GitOps, and a mesh to prepare for growth. The actual recurring problem is slow, error-prone releases.

**Ask for:** requirements, alternatives, adoption cost, ownership, and a measurable decision.

<details>
<summary>Mentor discussion after the learner commits</summary>

Trace the current release failures. Better tests, immutable artifacts, safe migrations, deployment checks, or platform defaults may address the problem with less operational work. Kubernetes or a mesh can be justified by concrete scheduling, isolation, traffic, policy, or organizational requirements; familiarity and anticipated scale are insufficient alone.

Compare managed services and existing company platform capabilities. Include incident response, upgrades, access, observability, and who owns the new layer. Changed constraint: the company already has a supported Kubernetes platform with strong paved roads. Adoption cost and the recommendation may change.

</details>

### D5. Analytics is hurting customer transactions

**Prompt:** A growing reporting workload runs against the primary Postgres database. Product wants dashboards refreshed within five minutes and suggests introducing ClickHouse.

**Ask for:** evidence, alternatives, data flow, correctness/freshness, costs, and migration.

<details>
<summary>Mentor discussion after the learner commits</summary>

First identify expensive queries, locks, resource contention, and the true freshness/scale requirement. Query/index improvements, scheduled aggregates, a read replica, or a separate analytical store may be sufficient at different stages. ClickHouse introduces ingestion, schema, duplicate/update/delete semantics, lag, replay, and ownership questions.

Explain how OLTP records become analytical events/rows, how counts are validated, and what users see when ingestion is delayed. A replay/backfill can overload its source. Changed constraint: some reports require read-your-writes correctness, while others tolerate an hour of lag; separate requirements before selecting the architecture.

</details>

### D6. The canary was green, but users are failing

**Prompt:** A deployment passes its canary, then checkout failures increase at full rollout. The canary saw little traffic and never exercised a migration-dependent path. A rollback restores old code but errors continue.

**Ask for:** immediate recovery, what the canary actually proved, and a release-policy improvement.

<details>
<summary>Mentor discussion after the learner commits</summary>

Investigate current impact and compatibility of code, schema, configuration, and outstanding work. A small sample with missing user journeys cannot establish broad safety. Application rollback may not restore changed data or schema. Consider a flag, forward-compatible fix, or controlled recovery according to the evidence.

Improve representative checks and exposure, define minimum meaningful observations, test mixed versions, and use expand/contract where suitable. Automatic rollback needs correct signals and a reversible change. Changed constraint: telemetry itself is delayed; describe an alternate customer-operation check and the decision to pause exposure.

</details>

## One-page ADR template

```text
Decision / date / owner:
Customer problem and invariant:
Known facts, measurements, and uncertain assumptions:
Constraints: reliability, latency, freshness, cost, people, time:
Options, including the simplest viable option:
Decision and why alternatives lost:
Failure modes and operational owner:
Rollout, verification, and rollback/recovery:
Expected outcome and measurement date:
Revisit trigger:
Observed outcome / correction:
```

Staff-level practice includes discovering a wrong assumption, reducing unnecessary work, coordinating ownership, and changing a decision when evidence changes. It does not require choosing the most elaborate architecture.
