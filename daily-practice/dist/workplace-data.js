/* Technology-level tailoring only. No company internals. */
window.SQ_WORK_DATA = {
  "weeks": [
    {
      "title": "First response and process memory",
      "tools": "Node.js, Linux, NestJS",
      "tasks": [
        "Draw one API request from entrypoint to response using a small local service. Identify its listener and process.",
        "Compare managed heap, external buffers, RSS, and container accounting. Explain why these measures cannot simply be added.",
        "Practice an unfamiliar process/disk incident in a prepared lab; use an impact → hypothesis → observation → mitigation → verification timeline."
      ],
      "proof": "A sanitized timeline with two competing hypotheses, one rejected explanation, recovery checks, and help received.",
      "interview": "A restart restored traffic. What can you now claim, and what remains unknown?",
      "variant": "Keep heap stable but raise external/buffer memory, or exhaust file descriptors instead of CPU."
    },
    {
      "title": "Follow a network request",
      "tools": "DNS, TCP, TLS, HTTP, ports",
      "tasks": [
        "Test a local endpoint by name and address. Separate name resolution, connection establishment, TLS, and HTTP response.",
        "Compare a refused connection with a timeout from the affected client location.",
        "Use the system map to place ingress, Service, listener, egress, and provider on one journey."
      ],
      "proof": "A protocol-stage table with commands/results sanitized and uncertainty stated.",
      "interview": "Why can a pod fail while a laptop succeeds?",
      "variant": "Move the failure from DNS to certificate validation without changing the user-facing symptom."
    },
    {
      "title": "Find the slow hop",
      "tools": "Prometheus, Grafana, OpenTelemetry",
      "tasks": [
        "Follow one prepared trace and its overlapping spans; find the wall-clock critical path.",
        "Compare p95/p99, error rate, request volume, logs, and dependency metrics. Check sampling and missing instrumentation.",
        "Review a bounded metric label set; move hypothetical high-cardinality identifiers to controlled logs/traces."
      ],
      "proof": "A trace interpretation, one corroborating signal, one blind spot, and an alert proposal.",
      "interview": "How do you tell a quiet service from broken instrumentation?",
      "variant": "Remove a dependency span or make the latency affect only a small request cohort."
    },
    {
      "title": "Know the artifact and runtime",
      "tools": "Docker, Node.js, registry, cgroups",
      "tasks": [
        "Inspect image command, user, working directory, filesystem, and immutable digest in an existing lab.",
        "Explain image versus running container, bind address versus exposed port, and request versus limit.",
        "Diagnose an unfamiliar image/config/runtime problem and verify a request afterward."
      ],
      "proof": "Artifact identity, relevant config difference, and before/after serving evidence.",
      "interview": "Why can the same source revision build different artifacts?",
      "variant": "Change the runtime Node version or mounted configuration while keeping the application source fixed."
    },
    {
      "title": "From desired replicas to service",
      "tools": "Kubernetes, pods, Deployment, HPA",
      "tasks": [
        "Compare desired, scheduled, running, ready, and serving state.",
        "Inspect events for a Pending pod and distinguish requests, limits, quota, and placement.",
        "Explain startup/readiness/liveness independently, then test a probe failure in a prepared lab."
      ],
      "proof": "A workload state table and an unfamiliar scheduling/probe diagnosis.",
      "interview": "Why should a database outage not automatically restart every API process?",
      "variant": "Make the bottleneck downstream capacity instead of pod CPU."
    },
    {
      "title": "Repair the routing boundary",
      "tools": "Kubernetes Service, ingress, Helm, YAML",
      "tasks": [
        "Compare selectors with labels, EndpointSlices, Service ports/targetPorts, and the pod listener.",
        "Follow one values field through a generic Helm render; distinguish values from generated manifests and live state.",
        "Run the routing packet, then solve a different real Service/networking fault with a peer observing."
      ],
      "proof": "Gate 1: an unseen process/network/workload fault, recovered customer request, and a clear handoff.",
      "interview": "A pod works directly but the Service fails. What are your next observations?",
      "variant": "Correct the selector but introduce a wrong targetPort or a subset of unready endpoints."
    },
    {
      "title": "Make API contracts dependable",
      "tools": "NestJS, validation, authorization, HTTP",
      "tasks": [
        "Review a toy endpoint for resource names, methods, status/error behavior, pagination, and compatibility.",
        "Separate validation, authentication, tenant/resource authorization, and rate limits.",
        "Write one meaningful test for an authorization boundary or old/new-client compatibility edge."
      ],
      "proof": "A small API contract, one implementation boundary, and a focused failing/passing test.",
      "interview": "Where must tenant isolation be enforced when a client supplies a tenant ID?",
      "variant": "Use a valid identity with access to the wrong resource rather than a malformed request."
    },
    {
      "title": "Handle ambiguous completion",
      "tools": "Deadlines, retries, idempotency",
      "tasks": [
        "Compute possible attempts when app, client, and proxy each retry. Bound total time and in-flight work.",
        "Test sequential duplicates, concurrent duplicates, payload mismatch, and a crash after effect but before response.",
        "Define a durable operation identity, retention window, and recovery/reconciliation behavior."
      ],
      "proof": "A failure schedule and tests that target the actual duplicate or ambiguity window.",
      "interview": "The API timed out. How do you decide whether retrying is safe?",
      "variant": "Delay the response after the effect commits; then run two callers concurrently."
    },
    {
      "title": "Find the database wait",
      "tools": "MongoDB, Firestore, SQL comparison, connection pools",
      "tasks": [
        "In the database used by your lab, separate pool wait, execution, lock/contention, and network time.",
        "Explain an index/query plan and the transaction/retry semantics of that specific engine; do not assume SQL behavior transfers unchanged.",
        "Calculate the total connection budget across replicas and services before changing concurrency."
      ],
      "proof": "An engine-specific wait-path explanation, a query/pool observation, and a measured improvement.",
      "interview": "Why can adding application replicas make a database incident worse?",
      "variant": "Keep queries fast but increase connection acquisition wait, or introduce a hot document/key."
    },
    {
      "title": "Manage Redis by key meaning",
      "tools": "Redis/Valkey, TTL, memory, eviction",
      "tasks": [
        "Classify toy keys as disposable cache, session, lock, rate limit, or idempotency state.",
        "Inspect bounded key/TTL samples and memory/policy metrics in a lab; distinguish maxmemory write rejection from process OOM.",
        "Run the Redis packet, then test a changed fault while monitoring origin load and correctness."
      ],
      "proof": "A key contract table, headroom/growth explanation, and recovery verification beyond PING.",
      "interview": "Which keys may be evicted, and what fails when they disappear?",
      "variant": "Hold logical memory steady while RSS rises; or make cache misses overload the origin."
    },
    {
      "title": "Reason across worker crash windows",
      "tools": "Pub/Sub, workers, acknowledgment, DLQ",
      "tasks": [
        "Draw durable write → publish → consume → effect → acknowledgment and put a crash between every pair.",
        "Use the duplicate packet, then test a toy consumer with concurrency and redelivery.",
        "Define retry bounds, oldest-work age, poison-message handling, tenant fairness, and a controlled replay plan."
      ],
      "proof": "A logical-event history, invariant-focused tests, and a replay stop condition.",
      "interview": "Which guarantee does an outbox provide, and which duplicates still remain?",
      "variant": "Move the effect from a transactional database to an external provider."
    },
    {
      "title": "Measure useful capacity",
      "tools": "Profiling, load tests, queueing",
      "tasks": [
        "Declare workload, resources, correctness checks, and baseline before a load experiment.",
        "Measure useful completed requests, p95/p99, errors, backlog age, and dependency saturation.",
        "Use a profile to choose one change, then repeat the workload and inspect regressions."
      ],
      "proof": "Gate 2: unfamiliar application/data incident, a focused patch/check, and useful-throughput comparison.",
      "interview": "What measurement would convince you to scale, reduce concurrency, or fix a query?",
      "variant": "Keep average latency flat but make tail latency and error rate rise."
    },
    {
      "title": "Explain the outbound path",
      "tools": "VPC, subnet, routes, firewall, egress, NAT",
      "tasks": [
        "Draw a private dependency path and an internet-provider path using only generic labels.",
        "For each boundary, list the evidence needed to confirm DNS, route, policy, source translation where used, TLS, and identity.",
        "Run the egress packet; then solve a source-specific fault in a prepared networking environment."
      ],
      "proof": "A verified-versus-unknown network map and a diagnosis from the failing client context.",
      "interview": "How would you distinguish NAT port pressure from a provider allowlist failure?",
      "variant": "Change only the failing workload network identity or connection churn."
    },
    {
      "title": "Read effective mesh behavior",
      "tools": "Istio, mesh, mTLS, deadlines",
      "tasks": [
        "Use prepared effective routes/policies to trace application calls through a mesh boundary.",
        "Compare app and proxy retry/deadline policies; estimate amplification and remaining end-to-end budget.",
        "Explain service identity, mTLS, authorization policy, and whether the mesh is justified for the use case."
      ],
      "proof": "A policy interaction example with an alternative and a verification plan.",
      "interview": "What does mTLS establish, and what authorization decision still remains?",
      "variant": "Give the app and mesh individually reasonable retries that exceed the combined budget."
    },
    {
      "title": "Connect CI to running bytes",
      "tools": "GitHub Actions, Jenkins, images, registry",
      "tasks": [
        "Compare workflow event/path triggers with affected tests; follow a generic Jenkins shared-library entrypoint.",
        "Record source revision → check result → build identity → image digest → intended environment.",
        "Compare tested artifact promotion with rebuilding, including transitive dependencies and supported runtime checks."
      ],
      "proof": "A sanitized release provenance table and one demonstrated check-coverage gap in a toy pipeline.",
      "interview": "A pipeline is green. What would you inspect before trusting the release?",
      "variant": "Make the relevant suite absent from the trigger or move a mutable tag after testing."
    },
    {
      "title": "Design a reversible release",
      "tools": "Kubernetes rollout, canary, schema migration",
      "tasks": [
        "State canary success/abort criteria and watch customer behavior plus dependency budgets.",
        "Model old/new code and schema coexistence; use expand/migrate/contract where suitable.",
        "Test rollback or roll-forward in a lab, including shutdown/draining and worker version compatibility."
      ],
      "proof": "A rollout/recovery plan with artifact/config identity and explicit data compatibility.",
      "interview": "When is code rollback insufficient or unsafe?",
      "variant": "Introduce a migration that old code cannot read, or a worker with a changed event schema."
    },
    {
      "title": "Trace identity and secrets",
      "tools": "IAM, service account, Secret Manager",
      "tasks": [
        "Draw workload principal → permission → secret reference/version → delivery → process use.",
        "Distinguish deployment-time injection from runtime fetch, cache, refresh, and rotation.",
        "Use metadata or toy values to test permission denial and rotation; never record real secret material."
      ],
      "proof": "A generic identity chain and a rotation verification plan covering long-lived processes.",
      "interview": "Why might a new secret version fail to change running behavior?",
      "variant": "Rotate a value while one process keeps an old cached version or identity loses permission."
    },
    {
      "title": "Operate the incident loop",
      "tools": "Grafana alerts, Prometheus, SLOs, runbooks",
      "tasks": [
        "Define the customer operation, SLI population/window, SLO, and actionable page.",
        "Trace rule evaluation → routing → owner → runbook → escalation using a test route.",
        "Rotate investigator, incident lead, and scribe; communicate impact/uncertainty and verify recovery."
      ],
      "proof": "Gate 3: unfamiliar delivery/network/identity incident, an actionable alert, and a clear handoff.",
      "interview": "What makes an alert actionable, and when should you page versus create follow-up work?",
      "variant": "Make telemetry partially unavailable or the first mitigation restore availability but violate correctness."
    },
    {
      "title": "Follow data into analytics",
      "tools": "ClickHouse, OLTP/OLAP, event pipelines",
      "tasks": [
        "Contrast transactional lookup/update needs with columnar analytical scans and aggregations.",
        "Follow a synthetic source change through an event, worker transform, and analytical row.",
        "Measure freshness and reconcile sample values; define late/duplicate handling, backfill bounds, and DLQ ownership."
      ],
      "proof": "A data-lineage sketch, freshness measure, and replay/backfill checks.",
      "interview": "The API is healthy but analytics are wrong. How do you distinguish freshness from correctness?",
      "variant": "Keep ingestion fast while making the transform produce a duplicate or incorrect field."
    },
    {
      "title": "State the consistency contract",
      "tools": "Replication, consistency, partitions",
      "tasks": [
        "Choose a client-visible guarantee before naming a consistency model.",
        "Write two-client read/write schedules, then predict behavior under lag, loss of response, and a partition.",
        "Compare availability, latency, and correctness tradeoffs for the stated business operation."
      ],
      "proof": "A failure schedule and a guarantee with explicit assumptions and counterexample.",
      "interview": "Does a healthy replica guarantee read-your-writes?",
      "variant": "Read from a lagging replica immediately after a successful write."
    },
    {
      "title": "Enforce coordination safely",
      "tools": "Leases, fencing, concurrency",
      "tasks": [
        "Model a worker pausing beyond lease expiry while another worker takes ownership.",
        "Explain why a lease alone cannot stop the old worker from writing; enforce ordering at the protected resource where supported.",
        "Test stale-owner, concurrent-owner, and retry schedules in a toy implementation."
      ],
      "proof": "A two-client schedule and a test showing stale work rejected or otherwise contained.",
      "interview": "What can go wrong with a distributed lock after a long pause?",
      "variant": "Delay the old holder until after a new holder has completed work."
    },
    {
      "title": "Budget capacity and recovery",
      "tools": "Autoscaling, dependency limits, RTO/RPO, cost",
      "tasks": [
        "Estimate steady/burst load, service time, concurrency, scaling lag, and per-dependency budgets.",
        "Validate one estimate under a declared load; identify the first saturated resource and cost implication.",
        "Define recovery time/data-loss objectives and test a bounded restore/replay in a sandbox."
      ],
      "proof": "A capacity worksheet with measured headroom, assumptions, recovery result, and uncertainty.",
      "interview": "Why does autoscaling not eliminate the need for overload control?",
      "variant": "Double arrivals faster than new capacity can become ready, or reduce downstream quota."
    },
    {
      "title": "Make a difficult decision",
      "tools": "ADRs, ownership, technical leadership",
      "tasks": [
        "Frame a real class of problem using constraints, invariants, scale, and stakeholders.",
        "Compare the simplest viable option with one alternative using measured evidence, cost, and operational burden.",
        "Write an owner, rollout/recovery plan, revisit trigger, and follow-up measurement date."
      ],
      "proof": "A short sanitized ADR and a peer challenge that changes one constraint.",
      "interview": "What evidence would make you reverse your architecture decision?",
      "variant": "Cut the available team capacity or make correctness stricter without increasing budget."
    },
    {
      "title": "Restore, improve, and teach",
      "tools": "Integrated production engineering",
      "tasks": [
        "Attempt an unfamiliar connected-system fault with declared access and assistance rules.",
        "Restore the customer operation, verify correctness/dependency behavior, and explain remaining uncertainty.",
        "Defend a proportionate improvement, complete a coding/design/behavioral mock, and teach a peer the mechanism."
      ],
      "proof": "Gate 4: observed transfer, verified recovery, a reviewed improvement, and a scoped next ownership step.",
      "interview": "Explain impact, evidence, rejected alternatives, decision, verification, and what you learned.",
      "variant": "Reintroduce a similar symptom through a different layer after a delay."
    }
  ],
  "gates": [
    {
      "title": "Week 6 · Find the failure",
      "task": "Unfamiliar process/network/Kubernetes fault. Learner identifies the customer operation and chooses discriminating observations.",
      "proof": "Recovered requests, causal explanation, and a scoped handoff."
    },
    {
      "title": "Week 12 · Protect correctness",
      "task": "Unfamiliar API/data/worker fault plus a focused code or configuration change.",
      "proof": "Relevant failing/passing checks, concurrency/crash edge where applicable, and no hidden correctness loss."
    },
    {
      "title": "Week 18 · Operate the platform",
      "task": "Unfamiliar delivery, identity, or network incident; rotate responder roles.",
      "proof": "Effective policy/config evidence, useful communication, recovery checks, and an actionable follow-up."
    },
    {
      "title": "Week 24 · Transfer and own",
      "task": "Connected-system incident with a changed constraint after a delay, then a design defense.",
      "proof": "Independent work in the declared scope, customer/data verification, justified improvement, and reviewer-approved next scope."
    }
  ]
};
