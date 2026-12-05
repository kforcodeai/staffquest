/* Each chapter follows changes to the same fictional checkout service. */
(function (root) {
  'use strict';
  const chapters = [
    {
      id: 'first-page', phase: 'Production foundations', title: 'Take your first page', time: 25,
      weeks: [1, 2, 3, 10], decision: 'payday', action: 'Run the checkout lab', href: 'guides/checkout-lab.html',
      situation: 'It’s 09:02 on payroll day. Support reports that some customers can browse but cannot place an order. Finance needs orders settled by 10:00. You’re first on call.',
      path: ['Customer clicks Pay', 'Edge routes checkout', 'API waits on pool', 'Order commits', 'Receipt follows'],
      predict: 'Where did the request stop? Name two plausible boundaries and an observation that would rule one out.',
      mechanics: 'Start with the failed customer operation. Split by route, region, version and tenant cohort. Follow one slow trace across DNS, TCP, TLS, HTTP, the application and its dependencies. A gateway timeout describes what the caller observed. Compare dependency duration, wait time and the durable result before classifying a root cause.',
      experiment: 'Establish a successful baseline. Introduce one controlled fault in Checkout on call. Compare a failing request with a healthy one using curl timing, request IDs, logs and Redis evidence. Choose a reversible action and repeat the same customer operation.',
      evidence: 'An incident update with affected cohorts, an evidence-backed hypothesis, a safe mitigation, and the result of one correctness check.',
      mindset: 'Ask which customer promise is broken and who needs your next update. Let the evidence, time limit and reversibility determine the first move.'
    },
    {
      id: 'api-contract', phase: 'Production foundations', title: 'Ship a payment change', time: 30,
      weeks: [7, 8, 9, 11], decision: 'ambiguous-charge', action: 'Run the worker crash lab', href: 'guides/order-worker.html',
      situation: 'Product wants checkout to feel immediate. A payment call returns a timeout after the provider may have accepted it. Retrying would fix some bad experiences and could double-charge others.',
      path: ['Tenant-scoped request', 'Validate and deduplicate', 'Commit order and intent', 'Provider effect', 'Reconcile result'],
      predict: 'What should a caller see when an outcome is unknown? Decide which request identity and durable state must survive a retry.',
      mechanics: 'Keep the tenancy and idempotency scope explicit. Persist an operation identity and request fingerprint, and use the same provider key after ambiguity. An outbox makes write and publication intent atomic in one database. A worker still needs replay-safe effects. A pending response and reconciliation can protect both correctness and request latency.',
      experiment: 'Run the crash-between-effect-and-acknowledgment variant. Compare stable and unstable provider keys. Sketch a compatible API response for accepted, pending and settled. Include authorization, malformed input, duplicate requests and conflicting payloads in the contract test.',
      evidence: 'A small API contract and a result proving one durable effect across interrupted or repeated requests, including the scope of that guarantee.',
      mindset: 'Choose the minimum customer-visible guarantee. Price the support and operational work of introducing a second workflow.'
    },
    {
      id: 'runtime', phase: 'Production foundations', title: 'Keep the service alive', time: 30,
      weeks: [4, 5, 6, 12, 13, 14], decision: 'checkout-runtime', action: 'Practise container diagnosis', href: 'guides/runtime-lab.html',
      situation: 'The receipt export shipped yesterday. Today checkout pods restart during the lunch peak. One engineer wants more replicas. Another wants to increase the memory limit.',
      path: ['Process and threads', 'Container cgroup', 'Kubelet and probes', 'Ready endpoints', 'Customer errors'],
      predict: 'What evidence separates process exit, cgroup OOM, CPU throttling and a failed health probe? Which one would leave the language heap mostly flat?',
      mechanics: 'The scheduler places pods from requests and constraints. Cgroups enforce limits. Memory pressure can kill a process and CPU quotas can throttle it. Startup probes protect slow initialization, readiness controls traffic eligibility and liveness can restart a stuck container. Inspect events, previous logs and process counters from the actual failing revision.',
      experiment: 'In the local Kubernetes exercise, compare a process that exits during startup with a healthy process that is excluded from Service traffic. Change one variable at a time and verify the endpoint and customer response before and after recovery.',
      evidence: 'A before/after timeline with an exit or probe observation, one excluded hypothesis, serving endpoints and a successful request.',
      mindset: 'Treat a restart as an observation. Identify the mechanism before choosing between rollback, reducing demand, changing a limit or buying capacity.'
    },
    {
      id: 'release', phase: 'Production foundations', title: 'Own the rollout', time: 25,
      weeks: [15, 16, 17], decision: 'schema-rollback', action: 'Open the rollout simulator', href: '#rollout',
      situation: 'You are shipping a schema-backed pricing change. The new revision looks healthy on the overall dashboard. The release manager asks you to go from 5% to 25% traffic.',
      path: ['Reviewed commit', 'CI tests and digest', 'GitOps reconciliation', 'Canary versus control', 'Customer proof'],
      predict: 'What observation would make you stop? Before picking a traffic split, check whether the older revision can read new writes.',
      mechanics: 'Build the artifact once, promote by digest, and track configuration separately. Compare the canary with a contemporaneous control for the same operation and cohort. A promotion gate needs exposure, a reliable signal, and a recovery path. Expand and contract schemas over multiple releases so both versions can coexist.',
      experiment: 'Read version and cohort evidence in the simulator, make a call, then step through the next five minutes. Compare rollback, flag and hold. Inspect release provenance in your lab or weekly exercise and propose a reversible change with a verification window.',
      evidence: 'A release note with the digest, traffic decision, stop threshold, schema-compatibility check and a customer operation verified after rollout or mitigation.',
      mindset: 'Separate easy traffic reversal from irreversible data changes. Agree who can stop the rollout and what evidence they need.'
    },
    {
      id: 'signals', phase: 'Production foundations', title: 'Page on customer harm', time: 25,
      weeks: [3, 12, 18], decision: 'checkout-error-budget', action: 'Follow telemetry to the on-call', href: 'guides/platform-map.html#journey-3-the-life-of-a-signal-telemetry-to-a-person',
      situation: 'Support sees a small but important cohort of unresolved orders. The aggregate uptime panel is green and the tracing backend samples few failures.',
      path: ['Eligible attempts', 'Order outcomes', 'Metrics and traces', 'Burn and cohort view', 'On-call action'],
      predict: 'What is a good checkout event? Pick an independent measurement and decide when a person needs to act.',
      mechanics: 'Use rates and percentiles with their denominator and window. RED describes a service’s request rate, errors and duration. USE describes a resource’s utilization, saturation and errors. Use a bounded cohort metric and traces or logs for detail. An error budget counts bad events against the agreed SLO. Burn compares the observed bad fraction with the allowed fraction.',
      experiment: 'Calculate the burn from the decision packet. Use a histogram, a slow trace and an order reconciliation count to investigate different hypotheses. Sketch a page with runbook, owner and action. Pair short and long windows, and handle missing telemetry separately.',
      evidence: 'An SLI that captures the customer contract, a worked burn calculation, a dashboard or query, and a page or ticket policy with an owner.',
      mindset: 'If the measurement and customer reports disagree, reduce customer risk and investigate both paths. Avoid optimizing for a green screen.'
    },
    {
      id: 'data', phase: 'Production foundations', title: 'Recover a partially completed job', time: 30,
      weeks: [9, 10, 11, 19, 20, 21], decision: 'analytics', action: 'Trace the order and receipt', href: 'guides/order-worker.html',
      situation: 'Checkout is accepting orders, some receipts are late, and Finance’s dashboard is missing recent orders. A replay is available but could overload the primary database.',
      path: ['Transactional write', 'Outbox or CDC', 'Broker and workers', 'Analytics sink', 'Freshness and reconciliation'],
      predict: 'Which system owns each truth? List the smallest set of observations that separates delayed data, a bad transformation and lost or duplicated effects.',
      mechanics: 'A transactional store protects writes and invariants. A cache reduces work but can be stale or unavailable. Change data capture reads a durable change stream. Brokers may redeliver. Analytics storage optimizes scans and may expose late data. Track source position, consumer lag, sink watermarks, retries and unique effect keys separately.',
      experiment: 'Use the worker lab for failure between effect and acknowledgment. Model an OLTP-to-OLAP freshness check with a small sample and a bounded replay. Compare EXPLAIN evidence with pool wait, and estimate how replay traffic shares DB, cache and provider capacity.',
      evidence: 'A source-to-sink reconciliation, one replay proof, and a recovery decision that protects checkout while catching analytics up.',
      mindset: 'Make freshness an explicit product promise. Keep ordering, completeness, durability and one visible effect separate when choosing a design.'
    },
    {
      id: 'cloud', phase: 'Cloud and distributed systems', title: 'Lose a zone without losing orders', time: 35,
      weeks: [19, 20, 21, 22, 23, 24], decision: 'checkout-node-loss', action: 'Open the GKE practicum', href: 'guides/cloud-practicum.html',
      situation: 'The GKE service loses a zone. Kubernetes has quota for recovery nodes, yet worker pods are Pending and receipt lag grows. The team needs to recover within the customer promise.',
      path: ['Regional ingress', 'Surviving zones', 'Placement and volumes', 'Worker capacity', 'Durable effects'],
      predict: 'What can still serve? Identify one hard placement or dependency limit that bigger autoscaler settings cannot fix.',
      mechanics: 'Separate node scheduling, workload identity, traffic routing and data authority. Check volume affinity, quotas and dependency capacity in surviving zones. Leader elections and leases need a way to prevent an old owner from writing. Replication lag sets possible loss on asynchronous promotion. An RTO includes routing, validation and reconciliation.',
      experiment: 'Use a local or sandboxed cluster and the cloud practicum. Inspect placement events, follow an affected workload’s egress, calculate backlog growth and drain using observed rates, and rehearse restoring a customer write. Compare single-region multi-zone with a managed cross-region option using cost and operator time.',
      evidence: 'A topology and identity map, capacity and cost estimates under a failed zone, a restore timeline, and an ADR with a change-of-mind threshold.',
      mindset: 'Start with the smallest architecture that meets the observed availability and recovery objectives. Include on-call staffing and the cost of rehearsals.'
    },
    {
      id: 'ownership', phase: 'Cloud and distributed systems', title: 'Hand the service to another engineer', time: 35,
      weeks: [16, 17, 18, 22, 23, 24], decision: 'quarter-plan', action: 'Prepare the ownership defense', href: 'guides/ownership.html',
      situation: 'You own next quarter’s reliability plan. The roadmap asks for exports, international growth and a faster checkout. The incident history points to pool pressure, unsafe migrations and a slow recovery process.',
      path: ['Customer goal', 'Current evidence', 'Alternatives and budget', 'Safe change', 'Handoff and learning'],
      predict: 'What is the smallest investment with measurable value? Identify one hidden assumption and ask someone to challenge it.',
      mechanics: 'Review a design through compatibility, security boundaries, failure modes, capacity, operability and cost. An ADR records the context, alternatives, decision and revisit trigger. A postmortem connects triggers and contributors to owned actions. An operator handoff explains impact, safe actions, recovery checks and escalation.',
      experiment: 'Pick a one-sprint bet. Give a peer your runbook and let them diagnose a fault without your help. Have them review your migration against a changed constraint. Use the Staff Mindset Gym to drill any weak reasoning step.',
      evidence: 'A short ADR, a reviewed change or lab artifact, a runbook another engineer successfully used, and one measurable improvement backed by evidence.',
      mindset: 'Use first principles and constructive dissent. Change your mind when the data changes, and equip the next operator to succeed without you.'
    },
    {
      id: 'interview', phase: 'Interview transfer', title: 'Defend what you built', time: 60,
      weeks: [24], decision: 'checkout-interview', action: 'Set up a role-specific mock', href: 'guides/interview-prep.html#checkout-mock',
      situation: 'A peer is your interviewer. You have an hour to write code, reason through a failure, design for a deadline, and describe a decision you personally made.',
      path: ['Clarify constraints', 'Code and test', 'Diagnose from evidence', 'Design and defend', 'Adapt to a follow-up'],
      predict: 'What experience are you able to support with a real artifact? Pick a role and one gap to practise in the mock.',
      mechanics: 'Use a clear contract and edge cases for code. Size the design with arrival and service rates. State correctness and recovery guarantees. Describe your role, evidence, alternatives and measurable result in the ownership story.',
      experiment: 'Set a timer, attempt the four prompts in the Decision Desk, then ask for one changed constraint. Score independently demonstrated skills, assisted skills and gaps. Check the actual role and interview instructions before tailoring your next mock.',
      evidence: 'A tested implementation or clear pseudocode, a timed design with explicit assumptions, and a real ownership story with a concrete outcome.',
      mindset: 'Communication is part of the solution. Expose uncertainty, invite opposing evidence and recover when a first assumption fails.'
    },
    {
      id: 'ai', phase: 'AI systems elective', title: 'Operate a support assistant', time: 30,
      weeks: [], decision: 'checkout-ai-summary', action: 'Read evaluation best practices', href: 'https://developers.openai.com/api/docs/guides/evaluation-best-practices',
      situation: 'Support wants a model to draft answers about checkout and refunds. A faster candidate reduces cost and latency but invents promises on policy exceptions.',
      path: ['Support intent', 'Authorized retrieval', 'Model and read-only tools', 'Human review', 'Eval and rollout'],
      predict: 'What would count as a customer-harming answer? What should the product do when the underlying system cannot supply an answer?',
      mechanics: 'Version prompts, model, retrieval and tool contracts. Cap an end-to-end deadline and record inference, retrieval latency, tokens and cost by bounded cohort. Evaluate factual grounding and high-impact errors on held-out cases. Check authorization at retrieval and tool boundaries and rehearse a deterministic fallback.',
      experiment: 'Write a small synthetic evaluation set with routine requests, policy exceptions, missing sources and slow tooling. Compare a template, shadow traffic and a narrow assisted rollout. Propose quality, latency and cost gates before seeing the review.',
      evidence: 'A versioned test set, a failure taxonomy, a candidate-versus-baseline release decision, and a handoff with fallback and rollback.',
      mindset: 'Earn the extra system complexity through measured product value. Carry the same production engineering discipline into model-dependent systems.'
    }
  ];

  const coverage = [
    ['1 · Production ownership', 'Start with finding impact, forming a hypothesis and proving recovery. Finish by defending a change and handing off to another operator.', [['Take your first page', '#service-first-page'], ['Ownership defense', '#service-ownership']]],
    ['2 · Everyday debugging', 'Trace HTTP errors and intermittent latency, heap and CPU, pools and locks, Redis TTL and eviction, DNS/TLS, routing and egress through concrete failure packets.', [['Field guide and failure lookup', '#field'], ['Incident room', '#drills'], ['Runtime exercise', '#service-runtime']]],
    ['3 · Production application practices', 'Design tenant-scoped APIs, backward-compatible contracts, safe retries, pagination, isolation, transactions and bounded asynchronous work. Practise schema changes, probes, flags and load budgeting.', [['Ship a payment change', '#service-api-contract'], ['Pattern workbench', 'guides/pattern-workbench.html'], ['Capacity and performance', '#field-12']]],
    ['4 · Platform foundations', 'Connect process scheduling and memory, Linux isolation, network hops, containers, Kubernetes controllers and managed cloud resources. Explain failures and locate the owning boundary.', [['Runtime exercise', '#service-runtime'], ['Networking field guide', '#field-02'], ['Kubernetes workloads', '#field-05'], ['Cloud service equivalents', 'guides/glossary.html#cloud-services-gcp-aws-and-azure-equivalents']]],
    ['5 · Delivery and CI/CD', 'Follow PR, checks, builds, provenance, registry, configuration and GitOps to customer traffic. Practise a canary decision, rollout verification and compatible rollback.', [['Own the rollout', '#service-release'], ['Delivery field guide', '#field-15'], ['Rollout simulator', '#rollout']]],
    ['6 · Observability and SRE', 'Use metrics, traces, logs and resource profiles to narrow a failure. Define SLIs and SLOs, compute burn, manage a page and prove recovery.', [['Page on customer harm', '#service-signals'], ['Incident leadership', '#field-18'], ['Telemetry journey', 'guides/platform-map.html#journey-3-the-life-of-a-signal-telemetry-to-a-person']]],
    ['7 · Data and storage', 'Compare OLTP, caches, indexes, replica lag, queues, CDC, data lakes and analytics stores by guarantees, freshness, performance and cost.', [['Follow the order and receipt', '#service-data'], ['Database diagnosis', '#field-09'], ['Caching and Redis', '#field-10'], ['Data infrastructure', '#field-19']]],
    ['8 · The whole platform', 'Trace traffic, change, telemetry and event paths. Walk through scaling, node and region loss, rotation, failover, replay and rollback across shared dependencies.', [['System map', '#system'], ['Operational flows', 'guides/platform-map.html#ten-operational-flows'], ['Lose a zone', '#service-cloud']]],
    ['9 · Distributed systems and trade-offs', 'Work through consistency, replication, leases, clock skew, fencing, partitioning, regional recovery, resource allocation and cost. Defend a simpler alternative.', [['Consistency and replication', '#field-20'], ['Coordination and durable execution', '#field-21'], ['Cloud practicum and capacity', '#service-cloud'], ['Judgment calls', '#mindset']]],
    ['10 · How to practise', 'Predict, inspect a real signal, test a competing hypothesis, change one thing, prove the outcome and teach it back. Use a locally repeatable exercise and log how much help you needed.', [['Toolbox and interpretation', 'guides/toolbox.html'], ['Daily practice', '#today'], ['Workplace exercises', '#workplace']]],
    ['11 · Production laboratories', 'Choose from twenty experiments, including a local API incident, a worker crash and a Kubernetes startup/readiness repair. Use the cloud practicum for sandbox exercises and demonstrate transfer with an unfamiliar fault.', [['Twenty lab briefs', 'guides/lab-playbook.html'], ['Checkout on call', 'guides/checkout-lab.html'], ['Worker crash', 'guides/order-worker.html'], ['Kubernetes lab', 'guides/runtime-lab.html'], ['Cloud lab', 'guides/cloud-practicum.html'], ['Practical gates', 'guides/assessment.html']]],
    ['12 · Staff-level judgment', 'Work the 18 skills and 12 judgment calls. Practise ADRs, design review, reversibility, leadership, migration and constructive challenge under changed constraints.', [['Staff Mindset Gym', '#mindset'], ['Decision Desk', '#decisions'], ['Handoff and review', '#service-ownership'], ['Interview transfer', '#service-interview']]]
  ];

  root.SQ_SERVICE = {chapters, coverage};
})(globalThis);
