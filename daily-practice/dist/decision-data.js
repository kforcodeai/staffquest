/* Fictional cases for practising technical judgment under business constraints. */
(function (root) {
  'use strict';
  root.SQ_DECISIONS = [
    {
      id: 'redis-pressure', week: 10, track: 'Incident leadership',
      title: 'Redis is full during checkout',
      brief: 'Checkout write errors reach 7% during a sale. Redis holds disposable catalog entries and temporary request-deduplication records. The database has 20% read headroom. Support asks whether you can restore service within 10 minutes.',
      facts: [
        'Redis used_memory is at maxmemory. The policy is noeviction and rejected writes are rising. Cache hits are stable.',
        'A new catalog warmer started 12 minutes before the page. Memory sampling points to its release namespace. Existing deduplication records are still readable.',
        'On-call can pause the warmer and delete a verified subset of disposable keys. A capacity change needs a failover review.'
      ],
      question: 'What do you do in the first 10 minutes, and what do you tell Support?',
      options: ['Pause the warmer and free memory from a verified subset of cache keys.', 'Increase capacity temporarily if the runtime has measured headroom.', 'Change admission or isolate workloads when the customer impact and dependencies justify it.'],
      prompts: ['What distinguishes rejected writes from an unreachable Redis node?', 'Which customer operation and correctness invariant are at risk?', 'Which change can you reverse, and which deleted state cannot be recovered?'],
      review: [
        ['Containment', 'Pause the pressure source first. If the ownership and key semantics are verified, free a bounded set of warmed keys while watching origin reads and latency. Keep a rollback or stop condition for the cleanup. Give Support the affected operation, current scope, and next update time.'],
        ['Other defensible choices', 'A small capacity increase can buy time if host/container headroom, replication behavior, and approval are confirmed. Admission control can protect the database if cleanup would cause a miss storm. Each choice has a smaller blast radius than enabling global eviction for mixed-purpose state.'],
        ['Lifecycle and second-order effects', 'Compare reducing admission, splitting disposable cache from correctness-sensitive state, and moving the durable invariant to the transaction store. Evaluate capacity cost, failure modes, and owner effort. Reconcile any ambiguity from earlier rejected writes.'],
        ['Verify', 'Check a real checkout, replay its key, confirm one side effect, and watch write failures, origin load, memory headroom, and customer error rate over time. Set a threshold that halts cleanup.']
      ],
      variant: {question: 'The warmer was already stopped and the sampled keys belong to deduplication records. There is only 5% database headroom. What changes in your plan?', review: [
        ['Protect correctness', 'Keep active deduplication records. Consider throttling high-pressure paths or a scoped capacity increase with verified headroom and an explicit stop condition. Check whether expired state can be cleaned without breaking the replay contract.'],
        ['Verify and inform', 'Measure accepted and rejected checkout requests, check duplicate effects, and tell Support which requests can safely be retried. Escalate any uncertain effects for reconciliation.']
      ]},
      interview: 'Explain memory policy, key semantics, and the database consequence of your first mitigation in five minutes.',
      source: ['Redis eviction policies', 'https://redis.io/docs/latest/develop/reference/eviction/']
    },
    {
      id: 'ambiguous-charge', week: 8, track: 'Practical coding',
      title: 'A retry can charge a customer twice',
      brief: 'A checkout API returns a timeout after sending a charge request. Customers retry. Product wants an immediate response and Finance needs an auditable explanation for every charge. The client expects completion within two seconds.',
      facts: [
        'The provider accepts a stable idempotency key for 24 hours and supports lookup by merchant reference.',
        'Clients may retry for 48 hours. The process can crash after the provider commits and before the API records a result.',
        'The database can enforce a unique tenant/key pair. Provider lookup results may lag shortly after commitment.'
      ],
      question: 'Define the initial API contract and the path from an ambiguous timeout to a final answer.',
      options: ['Wait synchronously within a bounded deadline and expose a pending state when needed.', 'Return an accepted operation ID and use a durable job and status endpoint.', 'Preserve the current endpoint while adding durable deduplication and a reconciliation path.'],
      prompts: ['What guarantee can each side actually enforce?', 'How do concurrent duplicate requests and mismatched payloads behave?', 'What changes when the provider’s deduplication window expires?'],
      review: [
        ['Define the invariant', 'Use a durable tenant-scoped operation record with a stable key and request fingerprint. Return a consistent representation for repeats and define mismatched-payload behavior. Treat an ambiguous provider result as pending and retain enough state to reconcile after a restart.'],
        ['Compare contracts', 'A synchronous fast path minimizes client changes when calls finish promptly. An accepted-operation contract simplifies recovery and long tails but requires polling or callbacks and clear customer messaging. Both can preserve the invariant if they share durable state and provider keys.'],
        ['Handle the time window', 'Persist the provider reference and stop blindly resubmitting once its key protection can expire. Reconcile with lookup, account for delayed visibility, and route unresolved outcomes for investigation. A local outbox can organize dispatch without making a remote effect atomic with a local transaction.'],
        ['Verify', 'Test concurrent repeats, same key with a different amount, a lost response after commit, a crash before persisting the response, and a client retry on day two. Check charges and audit records, not just response codes.']
      ],
      variant: {question: 'The provider’s lookup endpoint is unavailable for 12 hours and the idempotency window will expire before it returns. What do you change in the recovery path and customer messaging?', review: [
        ['Bound retries', 'Keep the operation pending and prevent a second request from bypassing the key. Stop automatic retries before the provider guarantee expires. Preserve references and have a recovery runbook for delayed reconciliation.'],
        ['Escalate', 'Explain how customers can check their status without retrying manually. Surface backlog age and potential exposure to Finance. Once lookup returns, reconcile before issuing replacements.']
      ]},
      interview: 'Draw the timeout and process-crash sequence. Name one test that would fail a naive implementation.',
      source: ['AWS Builders’ Library on timeouts and retries', 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/']
    },
    {
      id: 'schema-rollback', week: 16, track: 'Design review',
      title: 'The canary fails after a schema change',
      brief: 'A new version serves 5% of order traffic. It has started writing a new status value. The older binary rejects orders containing that value. The platform team can roll back the image in two minutes.',
      facts: [
        'A webhook emits the new status before the response returns. Two partner systems have already received it.',
        'New writes are behind a flag. Stopping traffic to the canary is fast, but old readers can still see rows already changed.',
        'The business can tolerate 15 minutes of restricted status updates. Losing or duplicating an order status is materially worse than keeping it pending.'
      ],
      question: 'Choose a containment and recovery sequence. How would you lead the release review?',
      options: ['Pause new writes and limit the affected operation while patching reader compatibility.', 'Run a reversible data repair after validating its semantics and downstream effects.', 'Route affected records to a compatible reader until the fleet and downstreams can safely converge.'],
      prompts: ['What changed in state outside the image?', 'Which action can you reverse quickly and which needs a rehearsal?', 'Who must agree on the downstream meaning of a repaired status?'],
      review: [
        ['Contain and communicate', 'Freeze the rollout and stop new incompatible writes. Identify affected rows and downstream events, coordinate with partners, and give a timed update. Keep reads or status changes restricted where continuing could cause more incorrect state.'],
        ['Compare recovery paths', 'A compatible reader patch preserves stored meaning if the team can ship safely in the impact window. Scoped routing buys time if the routing boundary is trustworthy. Data repair works only when mapping is verifiable, writes are controlled, and webhook reconciliation has an owner.'],
        ['Review the design', 'Use expand/contract: deploy readers that tolerate both representations, then enable new writers and observe both versions, then retire the old shape. Record in the ADR who owns compatibility, what unblocks each step, and when rollback stops being safe.'],
        ['Verify', 'Test old and new readers against sampled affected rows, confirm real order states and emitted effects, and watch canary and baseline together. Require an explicit verification before restarting the rollout.']
      ],
      variant: {question: 'The flag system is also unavailable. The canary keeps writing the new status and partner events are irreversible. What containment changes?', review: [
        ['Control the writer', 'Remove traffic for the affected operation at a known working boundary or disable the canary’s write path using existing controls. Confirm all writer paths, including background workers.'],
        ['Reconcile', 'Keep a record of already-emitted events and coordinate a correction with partner owners. Test customer reads and the rate of new incompatible rows while recovery proceeds.']
      ]},
      interview: 'Explain why image rollback can be unsafe and show how you would change the migration plan.',
      source: ['Google SRE Workbook on canarying releases', 'https://sre.google/workbook/canarying-releases/']
    },
    {
      id: 'blind-dashboard', week: 18, track: 'Incident investigation',
      title: 'The dashboard is green and customers are failing',
      brief: 'Support reports a checkout outage in one region. A Grafana dashboard shows a 0% error rate. You have control over traffic routing and collector configuration. Moving all regional traffic would exceed the receiving region’s measured headroom.',
      facts: [
        'Regional success and error counters both stopped updating. The dashboard fills missing error values with zero.',
        'A direct regional checkout fails from a customer-like probe. The collector reports export timeouts. The global traffic-weighted dashboard is flat.',
        'The second region can absorb 20% more load. A read-only mode exists for part of the affected experience.'
      ],
      question: 'What evidence drives your customer mitigation while telemetry is degraded?',
      options: ['Use regional synthetic checks and scoped traffic shifting within measured headroom.', 'Degrade the affected write path while preserving confirmed working reads.', 'Repair telemetry in parallel and hold wider changes until independent signals resolve the scope.'],
      prompts: ['What assumptions enter into a displayed 0%?', 'Which observations are independent of the failed collector?', 'Which action might turn one regional incident into two?'],
      review: [
        ['Separate response streams', 'Give one responder customer-path triage and another telemetry repair. Use per-region synthetics, scoped request logs, and real-operation checks. Both counters going stale is a loss of visibility, while the synthetic independently establishes user impact.'],
        ['Trade in small steps', 'Shift a bounded fraction only if the receiving region and its dependencies have room. Set a stop threshold, observe both regions, and use partial degradation for operations whose correctness would otherwise be uncertain.'],
        ['Prevent false confidence', 'Monitor missing or stale data explicitly. Give synthetic probes an independent signal path where practical. Review alert routing and write a runbook that explains what a quiet dashboard can mean.'],
        ['Verify', 'Test customer operations by region and compare probe results to receipts or durable effects. Check receiver saturation and freshness after the change. Page the responsible owners if results disagree.']
      ],
      variant: {question: 'Synthetic operations are now healthy, but customer complaints continue and the collector is producing fresh metrics. What new hypothesis would you test first?', review: [
        ['Re-scope', 'Compare the real customer and synthetic paths: operation, region, tenant, auth, client version, and routing. Ask Support for timestamps and representative anonymized requests.'],
        ['Falsify', 'Reproduce from a matching vantage point and correlate the exact operation across sources. Verify that telemetry actually covers the failing cohort before treating fresh global counters as evidence of recovery.']
      ]},
      interview: 'Explain why a missing signal can look healthy and how you would make the alert actionable.',
      source: ['Google SRE Workbook on monitoring', 'https://sre.google/workbook/monitoring/']
    },
    {
      id: 'egress-growth', week: 22, track: 'Cloud design',
      title: 'More pods create more outbound failures',
      brief: 'A billing worker receives twice the normal traffic. Pods scale out, yet provider calls time out in one availability zone. The provider allowlists a small set of public IPs. Batch billing can run late by 30 minutes, and interactive updates have a two-second budget.',
      facts: [
        'From failing pods, DNS resolves and TCP connect times out. Same-zone workloads that use a separate outbound route succeed.',
        'The affected route’s NAT port-allocation failures rise with new connections. Existing connections usually work. The receiver reports no general outage.',
        'About 70% of calls are deferrable batch jobs. The worker opens new connections frequently and multiple layers retry.'
      ],
      question: 'Pick your first control and decide when a second route or NAT capacity is worth paying for.',
      options: ['Separate interactive traffic from batch and bound retries/concurrency.', 'Add verified NAT capacity and coordinate the provider allowlist.', 'Reuse connections and distribute egress if the reliability gain justifies operating more routes.'],
      prompts: ['Which signal differentiates DNS failure, security policy, and port allocation?', 'What does adding pods do to new connection demand?', 'What cost and operator burden would sit behind a second route?'],
      review: [
        ['Restore critical work', 'Throttle or pause batch work, cap new connections and retries, and use the recovered budget for interactive calls. Verify from the failing workload and zone. Compare queue age with the 30-minute tolerance and communicate the backlog.'],
        ['Compare options', 'Connection reuse reduces connection churn with modest infrastructure cost, subject to provider behavior and client limits. More NAT capacity gives headroom if quota, allowlists, cost, and address ownership line up. Zone-local paths may bound failures but add configuration and validation work.'],
        ['Make the cloud decision measurable', 'Track connection allocation failures, active and new connections per destination, and interactive latency by zone. Estimate growth and recurring egress/device costs. Define the volume or failure budget that warrants a route change.'],
        ['Verify', 'Check new versus reused connections from each zone, critical update correctness, queue age, and recovery while resuming batch in steps. Confirm the egress IPs remain allowed.']
      ],
      variant: {question: 'The batch backlog has only five minutes left before a contractual breach and the provider refuses new allowlist entries this week. What can you change, and who needs to be involved?', review: [
        ['Work within the existing route', 'Measure capacity by route and destination. Reuse existing allowed connections where supported, reduce retry amplification, and admit the oldest or highest-impact work within observed headroom. Avoid unbounded replay.'],
        ['Handle the business decision', 'Quantify which deadlines are at risk and involve billing, support, and the provider owner. Confirm which operations can move safely and reconcile partial processing before retrying.']
      ]},
      interview: 'Walk from pod to provider and explain why autoscaling can amplify this bottleneck.',
      source: ['Google Cloud NAT troubleshooting', 'https://cloud.google.com/nat/docs/troubleshooting']
    },
    {
      id: 'regional-writes', week: 24, track: 'Distributed systems',
      title: 'Fail over without accepting orders twice',
      brief: 'An order service has a primary region and an asynchronous replica. The primary goes unreachable from your team’s network. Leadership asks you to recover writes in five minutes. The order and inventory systems depend on the same ownership guarantees.',
      facts: [
        'The replica last reported lag of eight seconds before telemetry stopped. The primary could still be serving some clients.',
        'Order confirmation reserves limited inventory. The team has an established one-minute recovery point objective, but uncertain duplicate confirmations require manual compensation.',
        'A routing change controls customer traffic. Old background workers may continue processing unless their permission to write is fenced.'
      ],
      question: 'Choose a recovery posture and explain what evidence would justify promoting the replica.',
      options: ['Keep reads or a pending intake mode available until writer ownership can be verified.', 'Fence the old write path, assess lag, then promote under a defined data-loss budget.', 'Design longer-term synchronous durability for the critical invariant where the latency and cost are justified.'],
      prompts: ['Where is the invariant enforced when both sides think they are primary?', 'Which missing facts change the business decision?', 'How will you reconcile the write window and safely reintroduce traffic?'],
      review: [
        ['State guarantees and uncertainty', 'The last lag reading does not bound current loss. Verify old-writer fencing at the resources that accept writes, including workers and downstream effects. Capture replication position and define where accepted orders might be missing.'],
        ['Compare availability choices', 'Read-only or a carefully designed pending intake limits correctness risk while evidence is missing. Promotion serves critical writes sooner when ownership can be proven and the remaining recovery point risk is acceptable. Explain the choice to order operations and record the decision owner.'],
        ['Consider durable architecture', 'Cross-region synchronous coordination can narrow the loss window for the critical invariant while adding latency, cost, and partition behavior. Compare this with limiting synchronous scope or improving reconciliation, fencing, and measured recovery drills.'],
        ['Verify', 'Prove one writer, run a real order flow, reconcile orders and inventory around the cutover, and monitor for stale writers. Document the conditions for failback and rehearse them.']
      ],
      variant: {question: 'The old region may remain reachable through a partner API, and that partner cannot enforce fencing tokens. What changes before you promote?', review: [
        ['Follow the side effects', 'Evaluate whether provider operations can be paused, revoked by identity, or routed through a verified single owner. Isolate effects whose old writer cannot be excluded.'],
        ['Adjust scope', 'Restore only the parts whose correctness can be verified. Preserve pending intent and reconcile partner effects when visibility returns. Explain the recovery-time impact and seek the documented business decision.']
      ]},
      interview: 'Name your recovery time and data loss assumptions, and explain how you enforce a single writer during a partition.',
      source: ['Google SRE on managing critical state', 'https://sre.google/sre-book/managing-critical-state/']
    }
  ].sort((a, b) => a.week - b.week);
})(globalThis);
