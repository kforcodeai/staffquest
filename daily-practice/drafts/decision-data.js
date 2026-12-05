(function (root) {
  'use strict';

  root.SQ_DECISION_CASES = [
    {
      id: 'payday', weeks: [1, 3, 18], title: 'Payday page at 09:02', artifact: 'Incident handoff', skill: 'Initial response and hypothesis testing',
      brief: 'Order submission errors rise during payroll morning. Support is receiving tickets. You are incident lead for the first ten minutes. Finance needs orders to be settled by 10:00.',
      evidence: [
        ['Customer and release timeline', '09:00: v42 reaches 25% of traffic. 09:02: order submissions exceed a 300 ms deadline for 14% of v42 traffic and 1% of v41. Browse is steady. Aggregate RPS is flat.'],
        ['One slow trace and pool metrics', 'v42 span: 240 ms waiting for a database connection, 18 ms executing SQL. v41 waits have risen slightly too. The migration ledger shows no schema change.']
      ],
      options: ['Route traffic back to v41 and verify order completion.', 'Disable the new enrichment step with its flag and leave v42 running.', 'Protect order submission by shedding background reporting traffic.'],
      analysis: [
        'Routing back is quick with compatible schemas and gives a clean release comparison. Expect old pods and connection pools to need time to recover. Check order creation and settlement, including requests that timed out after committing.',
        'The flag is the smaller change if the enrichment call actually uses the saturated pool and the flag takes effect promptly. Inspect a paired trace and confirm the degraded response meets the product contract.',
        'Shedding reporting buys time if workloads share the pool and reporting is deferrable. It adds a backlog and can hide v42’s remaining regression. Assign a backlog owner and cap replay.'
      ],
      checkpoint: 'Identify the exposed cohort, name an observation that separates pool wait from slow SQL, and give Support the impact and next update time. Measure recovery on successful orders and unresolved outcomes.',
      transfer: 'You learn that v42 wrote a new order status v41 cannot read. Fifteen minutes remain until the settlement cutoff. Give an updated mitigation and a two-sentence customer-impact update.',
      transferReview: 'Explain how mixed-version reads change rollback safety. A scoped kill switch or pausing the affected write path can protect correctness while a reader fix rolls out. Keep reconciliation and the settlement deadline in your next update.'
    },
    {
      id: 'partner-timeouts', weeks: [2, 6, 13, 14], title: 'The partner only times out from one pool', artifact: 'Diagnostic handoff', skill: 'Network boundaries and discriminating tests',
      brief: 'A partner verifier fails for 18% of export requests. Its support team reports healthy service. A general retry increase is ready to deploy. Exports can wait 30 minutes, while checkout uses the same gateway and cannot.',
      evidence: [
        ['Connection stages from both cohorts', 'Both pools resolve the same partner addresses. Healthy pool: TCP 21 ms, TLS 46 ms. Affected pool: some attempts reach the TCP deadline before TLS begins. Established connections continue working.'],
        ['Egress and recent changes', 'Only the affected pool lost connection reuse after a proxy config change. NAT flow logs show dropped new mappings during peaks. Checkout uses a separate destination through the same NAT gateway.']
      ],
      options: ['Restore bounded connection reuse for the affected pool.', 'Reduce export concurrency and accept temporary backlog.', 'Increase NAT capacity and plan a staged traffic shift.'],
      analysis: [
        'Restoring reuse cuts new connection demand rapidly if the partner tolerates the configured idle lifetime. Check for resets and cap connection age. Compare TCP success on the affected pool and checkout after the change.',
        'A bounded export queue protects the shared gateway and can fit a 30-minute freshness window. Forecast drain time and surface queued status. The connection churn still needs a fix.',
        'Additional capacity creates headroom for legitimate new flows. Confirm allocation mode, per-source saturation and quota before expanding. Track incremental IP/egress cost and stop conditions.'
      ],
      checkpoint: 'Locate the failure before TLS. Compare source cohorts and separate the upstream symptom, a proximate resource limit, and the configuration change that drove demand.',
      transfer: 'An alternate partner address completes TCP, then fails certificate verification only from the constrained pool. Name the first two checks and a safe mitigation.',
      transferReview: 'Treat this as a new failure boundary. Compare SNI, certificate chain and trust bundle from the same workload identity. A known-good configuration or traffic route is reversible. Keep certificate verification enabled.'
    },
    {
      id: 'pod-capacity', weeks: [4, 5, 12], title: 'More pods, slower checkout', artifact: 'Capacity recommendation', skill: 'Bottleneck identification and quantitative reasoning',
      brief: 'Traffic will double tomorrow. The product target is p99 below 400 ms. The platform team offers more pods. The database team has a four-hour window for a scoped change.',
      evidence: [
        ['Controlled load-test results', 'At 400 requests/s, 8 pods deliver p99 360 ms. At 600 requests/s, 12 pods deliver p99 790 ms. Pool acquire p99 grows from 30 to 440 ms. The same high-volume query rose from 8 to 22 ms.'],
        ['Resource and dependency budget', '12 pods × 20 pool slots = 240 configured connections. The managed database allows 250, of which 30 are reserved. App CPU averages 42%, and DB CPU is 79% with sustained I/O waits.']
      ],
      options: ['Reduce pool sizes and add bounded admission control.', 'Tune the measured query, then rerun the load test.', 'Buy database headroom for the event and schedule follow-up tuning.'],
      analysis: [
        'A total pool cap below 220 protects the database and an admission bound protects latency under overload. The product needs a priority and error contract for rejected requests. This alone may fail the doubled demand target.',
        'Query tuning can free connections faster and lower unit cost. Reproduce on realistic cardinality, measure actual rows and I/O, and account for the write cost of an index. Cap application concurrency while validating.',
        'Scaling the database may be reasonable before a fixed event if it can be completed and verified inside the window. Check restart/failover impact, quota and cost. Retain admission limits because capacity still has a ceiling.'
      ],
      checkpoint: 'Account for all pools, state the limiting resource, and propose a load test with p99, errors, throughput and database saturation at the target arrival rate.',
      transfer: 'A trace shows the extra wait is confined to one tenant’s bulk import. Product can delay imports for an hour, and interactive requests need the same database. Revisit your plan.',
      transferReview: 'Per-tenant admission or a separate worker pool reduces the blast radius if the database still has headroom. Measure shared impact and import age. Document how and when deferred work catches up.'
    },
    {
      id: 'payment-unknown', weeks: [7, 8, 11], title: 'The charge timed out', artifact: 'API contract and reconciliation plan', skill: 'Correctness after an ambiguous response',
      brief: 'A checkout timed out after sending a payment to a provider. Product wants a fast retry and fewer abandoned orders. Charging twice is a hard constraint. The provider supports idempotency keys for 24 hours.',
      evidence: [
        ['Request and provider evidence', 'The client timeout is 2 s. The provider may finish after that. Lookup by stable external reference is available, but confirmation can lag by up to 2 minutes.'],
        ['Order storage and workload', 'The order table has a unique (tenant, operation_key) constraint. During peak, 60 timeouts per minute are plausible. Support can reconcile 10 pending cases per hour manually.']
      ],
      options: ['Persist the operation, retry with the same provider key inside its retention window.', 'Return a pending result and reconcile from the provider’s status asynchronously.', 'Pause uncertain payments and route them to supervised reconciliation.'],
      analysis: [
        'A stable key plus durable local state can prevent duplicate effects inside the provider contract. Reject conflicting payloads for the same key and ensure application, worker and proxy retries share the deadline.',
        'Pending status gives customers an honest outcome and supports a slower lookup. Define the polling or webhook contract, an age SLO and the final update path. Processing capacity must cover the observed ambiguity rate.',
        'Supervised reconciliation is a useful fail-safe at low volume or beyond the provider’s contract. Ten cases/hour cannot absorb 60/minute. Admission control and explicit customer communication become part of the decision.'
      ],
      checkpoint: 'State the one-charge invariant by tenant and operation. Specify the durable state, response contract, retry deadline and how to prove an unknown outcome was resolved.',
      transfer: 'A queued retry arrives after 26 hours, past the provider’s key retention. Explain what you do if lookup still cannot establish the outcome.',
      transferReview: 'Keep the operation pending or escalate it using a provider settlement report or a supervised reconciliation process. Preserve the stable identity, stop automated reissue outside the guarantee, and keep the user informed.'
    },
    {
      id: 'redis-incident', weeks: [10], title: 'The cache is full before a sale', artifact: 'Mitigation plan and follow-up ADR', skill: 'State ownership and second-order effects',
      brief: 'Redis memory is full and session checks are failing. Product can tolerate slower browsing during the sale. Invalidating legitimate sessions or letting users see another tenant’s data is unacceptable.',
      evidence: [
        ['Key families and server signals', 'Evictions have increased. Sessions and catalog results share a cache cluster. A new build emits larger catalog keys and many have identical expiry times. Postgres is the catalog authority.'],
        ['Fallback and properties', 'Database catalog reads have 25% spare throughput at current load. Current cache hit rate is 92%. Sessions have a separate backing store, but it lacks peak read capacity.']
      ],
      options: ['Stop populating the new catalog namespace and selectively bypass under an admission cap.', 'Add memory headroom and pre-warm high-traffic catalog keys under a bounded budget.', 'Separate cache and session workloads in a staged migration.'],
      analysis: [
        'A scoped bypass has a quick rollback. Full bypass would increase catalog reads roughly 12.5× relative to 8% misses, so bound fallback and degrade browse before the database saturates.',
        'Headroom buys time if growth is bounded and resizing does not destabilize the cluster. Warming all keys recreates load and expiry synchronization. Watch hit rate, memory and backing-store reads.',
        'Separation gives independent eviction and failure policies long term. Stage and verify session reads, expiry and tenancy during migration. It adds infrastructure and operator work and may exceed the sale window.'
      ],
      checkpoint: 'Distinguish authoritative session/catalog state from disposable results. Set limits and verification on both the cache and its fallback, and name the customer experience under degradation.',
      transfer: 'A price correction must appear within 20 seconds. A teammate suggests serving all stale catalog entries for five minutes. Adjust your degradation policy.',
      transferReview: 'Separate freshness-sensitive price fields from stale-tolerant browse metadata, or temporarily suppress affected items. Checkout should independently validate the current price with the authority.'
    },
    {
      id: 'migration', weeks: [9, 15, 16], title: 'A green canary hides a broken migration', artifact: 'Migration and release checklist', skill: 'Reversibility and mixed-version contracts',
      brief: 'A deploy renames an order field used by three clients, two workers and a daily export. Product wants it this sprint. The current plan applies a destructive migration before expanding rollout.',
      evidence: [
        ['Rollout sample', 'The canary passed 2,000 health requests and 50 order writes. Its cohort contains browser traffic only. A mobile client and the delayed export have no canary coverage.'],
        ['Schema and cutover window', 'Old app versions must be restorable for seven days. The database has enough storage for both fields for one month. The backfill competes with live mutations.']
      ],
      options: ['Expand, backfill and reconcile, switch reads, then contract after the rollback window.', 'Keep the stored schema and add a translation layer in the versioned API.', 'Delay the rename and first instrument clients and consumers.'],
      analysis: [
        'Expand/contract gives a gradual route to a single new schema. Design conditional backfill so it cannot overwrite fresher writes. Verify mixed-version paths and define the irreversible drop as its own reviewed change.',
        'Translation gives a product-facing rename with a small database change surface. Establish one canonical model, test old and new clients against it, and cost the temporary or permanent compatibility layer.',
        'Waiting is valuable when usage and data correctness are unclear. Use the time to add client/worker cohort probes, dry-run the backfill, and set a communicated decision date.'
      ],
      checkpoint: 'Name the point of no return, compatibility matrix, backfill checks, stop signals, decision owner, and the outcome customers can verify.',
      transfer: 'After cutover, reconciliation finds 0.2% mismatched rows. Old readers still work, but new writes can populate either field. Define the next action and a repair proof.',
      transferReview: 'Pause or reverse the read cutover before removing fields. Determine the authoritative version per row, repair with a version guard, and compare counts and sampled business invariants again.'
    },
    {
      id: 'tenant-identity', weeks: [7, 17], title: 'One export looks like another tenant’s', artifact: 'Incident update and isolation remediation', skill: 'Tenant isolation and incident leadership',
      brief: 'Support receives a credible report that an export included another tenant’s row after an identity change. Exports can be paused. Customers still need read access to their own records.',
      evidence: [
        ['Release and authorization boundary', 'The latest worker moved to a workload identity scoped to the shared export bucket. API authorization logs show tenant checks at submission. Worker logs show lookup by export ID only for the changed cohort.'],
        ['Evidence available', 'Read-only audit logs retain object access and job IDs. The restored worker still needs access to objects it owns. Support has exactly one report so far.']
      ],
      options: ['Pause affected exports, preserve evidence, and bring in the incident/privacy owners.', 'Revert the worker and quarantine generated outputs before resuming gradually.', 'Disable shared access to the export objects while leaving unrelated features serving.'],
      analysis: [
        'Pausing is fast, limits new affected outputs and preserves other product flows. Establish how existing artifacts can still be accessed and coordinate handling and communications with designated owners.',
        'Reverting can restore a known guard if behavior and job schemas are compatible. Quarantine already-generated artifacts separately. Verify tenancy through end-to-end cross-tenant regression cases with synthetic identities.',
        'Object access revocation can stop ongoing exposure if links and policies are the active path. Confirm cached access, signed URL behavior and impact on unrelated operations. Record every policy change for recovery.'
      ],
      checkpoint: 'Establish what was observed, the possible exposure window, who owns incident decisions and how to preserve auditability. Add defense-in-depth checks across submission, worker and download.',
      transfer: 'Two workload versions are using the same role during rotation. A broad revocation would halt order reconciliation. Explain a scoped route forward.',
      transferReview: 'Isolate the export role or route, confirm how long already-issued credentials remain usable, and coordinate revocation by workload. Protect reconciliation with separate credentials and prove tenancy with synthetic checks.'
    },
    {
      id: 'analytics', weeks: [19, 20], title: 'Analytics is slow, checkout pays for it', artifact: 'Data architecture decision record', skill: 'Freshness, product value and operating cost',
      brief: 'Large exports share Postgres with checkout. BI requests 60-second freshness. Finance can accept 15 minutes if reports are accurate. The on-call team has four people.',
      evidence: [
        ['Load and expectations', 'Checkout p99 rises from 240 to 620 ms during reports. 95% of dashboards are opened once daily. The only sub-minute workflow flags order exceptions, which can query a small indexed projection.'],
        ['Candidate costs in this exercise', 'Monthly estimates: scheduled object exports $250, a read replica $800, CDC plus analytical storage $1,900. Estimates exclude on-call, retention and replay.']
      ],
      options: ['Move broad reports to scheduled object snapshots and serve exceptions from a small projection.', 'Route compatible reports to a read replica with explicit freshness limits.', 'Use CDC into a column store with reconciliation and replay.'],
      analysis: [
        'Batch isolates bulk reads when sourced and rate-limited correctly. It fits 15-minute freshness with monitored delivery and stable snapshots. The exception view has its own maintenance and failure lag.',
        'A replica often needs the fewest query changes. Check replica lag, replication overhead and consistency expectations. It preserves transactional query shape and may still be an expensive analytics engine.',
        'CDC can reach tighter freshness and independent analytical capacity. Budget schema evolution, deletion propagation, retention, replay and lineage. Start with a shadow feed and compare reconciled counts.'
      ],
      checkpoint: 'Ask which business action needs freshness, quantify cost per useful report or customer, and specify freshness and correctness metrics as separate checks.',
      transfer: 'New contractual deletion commitments apply to analytical copies. CDC is already running. Update the design and what you will audit.',
      transferReview: 'Trace deletes and retention across source, stream, sink, backups and exported artifacts. Verify propagation within the agreed window, and assign owners for replay and historical rebuild so deleted rows are not silently re-created.'
    },
    {
      id: 'worker', weeks: [11, 21], title: 'Two workers both believed they owned the job', artifact: 'Correctness review', skill: 'Coordination, delivery guarantees and recovery',
      brief: 'A report worker can publish externally. A long pause causes its lease to expire, and a second worker starts. Both believe they can finalize. Customers pay for each external publish.',
      evidence: [
        ['Timeline', 'Worker A acquires epoch 41 and pauses. Worker B acquires epoch 42 and finishes. Worker A resumes and attempts to publish. The queue can deliver the same work twice and does not own publish state.'],
        ['Boundaries', 'The internal database supports compare-and-set. The external target can deduplicate a publish by report ID if the ID remains stable. Report assembly is expensive but harmless to repeat.']
      ],
      options: ['Fence internal writes and use a stable external operation key.', 'Serialize the publishing stage through a durable outbox and one logical handler per report.', 'Separate staging from publishing, approving ambiguous publishes through reconciliation.'],
      analysis: [
        'Fencing works when the storage accepting the mutation rejects older epochs. A stable target key guards the external effect when it supports that invariant. Increasing lease TTL alone leaves the stale worker problem.',
        'An outbox makes the intent durable with the business write. One logical handler simplifies races, but crash after publish and before acknowledgement still needs deduplication or reconciliation.',
        'Staging keeps repeatable compute separate from a costly effect. It can be a practical product decision if publication is infrequent. Define a bounded pending state and who is on call to resolve it.'
      ],
      checkpoint: 'Trace states around the external side effect, list what each system can actually guarantee and reproduce the pause/resume sequence.',
      transfer: 'The external target has neither deduplication nor reliable immediate lookup. You can tolerate an hour of delay, and duplicate publishes are costly. Change the contract.',
      transferReview: 'Persist intent and unknown outcomes, hold uncertain work, and reconcile using delayed status or an agreed operator workflow. Without target cooperation or shared atomicity an unconditional exactly-once claim is unjustified.'
    },
    {
      id: 'regional', weeks: [13, 20, 22, 24], title: 'We promised recovery in 30 minutes', artifact: 'Recovery runbook and cost brief', skill: 'Business constraints and regional failure isolation',
      brief: 'A partner contract requires RTO 30 minutes and RPO 5 minutes for paid orders. The system spans zones in one region. Finance gives you a fixed budget and only two engineers this quarter.',
      evidence: [
        ['Recovery measurements', 'Same-region HA survives a zone loss. A recent cross-region restore took 74 minutes including app config, DNS and validation. Backups capture at least an hour between recoverable points in the current plan.'],
        ['Options on the table', 'Warm standby on current architecture: estimated $1,300/month, async replication lag 40 s p95 during tests. Active-active prototype: $3,800/month before operator time. Current allowance: $1,600/month.']
      ],
      options: ['Engineer a warm standby with lag alarms, fencing and measured failover drills.', 'Keep recovery via backup and renegotiate the contract with a concrete evidence pack.', 'Fund a time-boxed active-active prototype for a future tier or requirement.'],
      analysis: [
        'Warm standby is plausible within the estimate. Measure tail lag and write fencing, dependencies, identity, and the full customer recovery path. A tested p95 lag does not establish the worst loss.',
        'Backup restore can match lower-tier requirements after improvements. Current evidence misses both commitments. Renegotiation needs a named decision maker, timeline and plan to reduce risk while obligations stand.',
        'Active-active may be useful for future geographic latency or strict recovery. It adds ownership, write conflict and cost complexity. Time-box the evidence and keep a path to meet today’s contract.'
      ],
      checkpoint: 'Define RTO and RPO in measured terms. Include ordered failover steps, write authority, regional dependencies, test success and when to abort or escalate.',
      transfer: 'A drill fails over in 19 minutes, but two paid orders are missing and the standby has no alert routing. Explain what the exercise actually proved.',
      transferReview: '19 minutes is one measured recovery time. The missing orders require timestamped loss measurement and reconciliation to assess RPO and correctness. Restore alert routing, retest in a scenario with independent detection and document the gaps.'
    },
    {
      id: 'platform-choice', weeks: [4, 5, 14, 23], title: 'A platform team of two', artifact: 'Constructive design review and ADR', skill: 'Simplicity, leverage and decision reversibility',
      brief: 'A six-person product team proposes splitting a service into eight workloads on Kubernetes with a mesh. Next quarter it must ship tenant exports and reduce on-call alerts. You review the plan with the author.',
      evidence: [
        ['Baseline', 'The service deploys weekly and the API team owns all changes. 70% of pages relate to dependency timeouts. Export jobs need independent scaling and can run asynchronously.'],
        ['Costs and constraints', 'No policy currently requires service-to-service mTLS for this single deployment. Managed container service and queue fit existing skills. The proposed topology needs a new on-call dependency and at least six weeks of platform work.']
      ],
      options: ['Keep a modular API and separate the async worker on managed compute.', 'Adopt managed Kubernetes for the API and worker, with a staged mesh decision.', 'Make the service boundaries explicit now and trial a single split with a rollback path.'],
      analysis: [
        'The API/worker split gives independent scaling with little platform work. Define contracts, isolation and managed-service runbooks. Track what requirement would trigger a move later.',
        'Managed Kubernetes can make sense if there is a shared platform that already owns rollout, security, quotas and incident support. List that dependency explicitly and postpone a mesh until a measured need or policy requirement exists.',
        'A small vertical slice tests the hard assumptions and creates evidence quickly. Avoid distributing shared business transactions before owning the contracts. Define who will remove the trial path if results are weak.'
      ],
      checkpoint: 'Ask the author what customer outcome changes. Compare opportunity cost, incident load, migration risk and reversibility. Offer a testable next step and a review date.',
      transfer: 'A second team now needs independent deployments and policy requires authenticated service-to-service traffic. How does the decision change?',
      transferReview: 'The added team and policy create new requirements. Compare explicit identity/TLS on managed services with a shared platform or mesh. Confirm ownership, migration scope and ways to measure adoption and page burden.'
    },
    {
      id: 'quarter-plan', weeks: [18, 22, 23, 24], title: 'Pick the quarter’s reliability work', artifact: 'One-page roadmap and operator handoff', skill: 'Prioritization, product judgment and leverage',
      brief: 'You have four engineering weeks. Sales wants premium exports. Support wants fewer duplicate orders. Infra wants a 15% cloud saving. All three are technically feasible.',
      evidence: [
        ['Signals from last month', 'Duplicate orders: 90 affected out of 180,000 operations, 20 support hours and $9,000 in credits. Exports: estimate $20,000 annual recurring revenue with one pilot customer. Cloud spend: $24,000/month, of which about $3,000 is idle capacity.'],
        ['Work estimates', 'Idempotency and reconciliation: 2 weeks. Targeted right-sizing with canary: 1 week. Export preview with quotas and pilot feedback: 2 weeks. The same owner is needed for the first review of each.']
      ],
      options: ['Fix duplicate orders, right-size, and spend the remaining week measuring export demand.', 'Fix duplicates and ship a scoped export preview.', 'Right-size first and ship the export preview, with a short-term duplicate-order mitigation.'],
      analysis: [
        'This plan addresses observed correctness and gives a reversible cost experiment. Sales may lose timing if the discovery week gives no customer-visible value. Confirm what a discovery deliverable buys and measure realized savings under load.',
        'This supports correctness and a real customer pilot. Prioritize an export slice, reserve on-call bandwidth, and quantify the delayed savings. The revenue estimate depends on adoption and contract terms.',
        'A bounded mitigation can buy time if it meaningfully reduces duplicate effects while preserving checkout. Quantify the remaining credits and missed SLO, and get an explicit decision from the owner accepting residual risk.'
      ],
      checkpoint: 'Compare customer impact, dollars, engineering time, uncertainty and reversibility. Assign owners, measurable baselines, review dates and a runbook or handoff for every shipped change.',
      transfer: 'Credits double after a new client rollout. Sales also signs an export pilot with a cancellation date. Explain what you will sequence, negotiate or split.',
      transferReview: 'State both time constraints and what changed in the data. Pick a smallest corrective slice and a smallest contract-valid preview, confirm owners and scope with stakeholders, and explicitly defer or gate the remaining work.'
    }
  ];
})(globalThis);
