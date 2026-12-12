# Competency Map and Tracking

**Each competency is tracked on five evidence levels that separate knowing about something from being able to do it.** A level counts only with a link to evidence and an explicit environment/scope. Week-28 targets below are stretch directions, not a requirement to master every row. Select a smaller core from the learner's baseline and job. Sustained ownership (L5) is a longer-term goal; see [assessment.md](assessment.md).

## Evidence levels

| Level | Name | Means | Evidence that counts | Kind |
|---|---|---|---|---|
| L1 | Familiar | Can define it and explain how it works on a whiteboard | A written explanation or prediction that a mentor checked | Theory |
| L2 | Practised | Has used or configured it in a lab, with guidance available | Lab notes with commands, output and the prediction compared with the result | Practice |
| L3 | Debugs | Diagnosed a failure involving it in an unfamiliar setup, with evidence | Drill log or real incident timeline: hypotheses, the observation that decided it, the fix | Practice |
| L4 | Transfer | Repeated independently in a different setting after at least two weeks | Two evidence items including a delayed transfer task; distinguish lab and work scope | Independent transfer |
| L5 | Sustained ownership | Others rely on repeated operational judgment and follow-through | Multiple reviewed work outcomes over time, handling recurrence/change and sharing useful knowledge | Operational ownership |

Rules:
- **Assisted work is recorded as assisted.** A drill solved after a hint counts as L2, not L3. Hints are always allowed; the record stays honest.
- **Recency matters.** After 8–12 weeks without use, mark a skill refresh due and run a transfer check. Preserve historical evidence and record the latest result separately.
- **Self-rating is collected but never counts.** The gap between self-rating and observed level is itself useful information.

## The map

Targets are for week 28, the end of the [learning path](roadmap.md). Module codes (M01…) refer to [curriculum.md](curriculum.md). Failure codes (F01…) refer to [failure-field-guide.md](failure-field-guide.md).

### Production debugging and operations (25%)

| Competency | Week-28 target | Modules | Proof at L3+ |
|---|---|---|---|
| Systematic debugging method (scope, hypotheses, discriminating test, mitigate first) | L4 | M01 | Unseen incident solved with a written timeline |
| Linux process and memory inspection (RSS vs heap, signals, file descriptors, OOM) | L3 | M01 | F05 or F27 solved from process-level evidence |
| Reading metrics, logs and traces to locate a fault | L4 | M03 | Slow hop found from a trace with no hints |
| PromQL and Grafana: query, dashboard, alert rule | L3 | M03, M18 | Wrote an alert that fired correctly in a drill |
| Blast radius and mitigation choice (rollback, flag, shed, scale) | L4 | M18 | Gate incident mitigated within 30 minutes |
| Incident command and communication | L3 | M18 | Ran a full-format drill as commander |
| Postmortems and runbooks | L4 | M18 | A real runbook or postmortem merged |
| SLOs, error budgets, burn-rate alerting | L3 | M18 | SLO and burn-rate alert defined for one demo service |

### Platform engineering, Kubernetes, DevOps (25%)

| Competency | Week-28 target | Modules | Proof at L3+ |
|---|---|---|---|
| Networking fundamentals (DNS, TCP, TLS, HTTP, ports, proxies) | L3 | M02 | F20–F22 solved with packet- or command-level evidence |
| Containers and images (namespaces, cgroups, layers, registries) | L3 | M04 | Container failure diagnosed from cgroup files and image metadata |
| Kubernetes workloads, scheduling, probes, resources | L4 | M05 | Unseen broken Deployment fixed (F26–F29) |
| Kubernetes networking, Services, Ingress, NetworkPolicy | L3 | M06 | Service with no endpoints, or a blocked policy, fixed in a drill |
| Helm, YAML, configuration, Secrets, RBAC | L3 | M06 | Demo deployed and reconfigured through Helm values only |
| Cloud networking on the employer's cloud (VPC, firewall rules, NAT, load balancing, private access) | L2–L3 | M13 | Map establishes reasoning evidence; L3 needs actual diagnosis in an unfamiliar lab or work environment |
| Service mesh (Istio, Envoy, mTLS, traffic policy) | L2–L3 | M14 | Canary traffic split and fault injection run, with the effects read in telemetry |
| CI/CD pipelines (GitHub Actions, Jenkins, artifacts, supply chain) | L3 | M15 | A working workflow that builds, tests, scans and pushes an image |
| Deployment engineering (GitOps, canary, rollback, migrations during deploys) | L4 | M16 | Canary with automatic rollback demonstrated |
| Identity, secrets, IAM, Workload Identity | L3 | M17 | Secret delivered to a pod from a secrets manager, then rotated without downtime |
| Infrastructure as code (Terraform) | L2 | M15 | Tutorial infrastructure created, changed and destroyed from code |
| Whole-platform model (how the parts are tied together) | L4 | [platform-map.md](platform-map.md) | Our company's platform map filled in from evidence and reviewed by its owners |

### Production application engineering (20%)

| Competency | Week-28 target | Modules | Proof at L3+ |
|---|---|---|---|
| API design: conventions, errors, pagination, versioning, compatibility | L4 | M07 | API design reviewed and merged in real work |
| Authentication, authorization, multi-tenant isolation | L3 | M07, M17 | Tenant-isolation review of a real service, with findings fixed |
| Idempotency and deduplication | L4 | M08 | Idempotency implemented and tested in real code |
| Timeouts, retries, circuit breakers, bulkheads, load shedding | L4 | M08 | A retry storm (F03) diagnosed and a retry policy written |
| Caching strategy and invalidation | L3 | M10 | Stampede (F16) diagnosed and fixed |
| Async design: queues, DLQs, outbox, sagas, ordering | L3 | M11 | Duplicate and out-of-order events handled in a design |
| Graceful shutdown, health checks, configuration | L4 | M07 | Deploy-time errors (F07) eliminated in a real service |
| Performance: event loop, profiling, load testing, capacity | L3 | M12 | Load test report naming the first bottleneck, with evidence |

### Distributed systems and engineering trade-offs (15%)

| Competency | Week-28 target | Modules | Proof at L3+ |
|---|---|---|---|
| Replication, consistency, partitions, clocks | L2–L3 | M20 | Gossip Glomers broadcast passing under partitions |
| Consensus, leader election, locks with fencing, distributed transactions | L2 | M21 | Gossip Glomers counter; lock design with fencing defended |
| Scaling, autoscaling, multi-region, disaster recovery, cost | L3 | M22 | Capacity and cost estimate checked against a measurement |
| Trade-off reasoning and architecture decision records | L4 | M23 | Unseen decision exercise defended before a panel; real ADR merged |

### Databases and data infrastructure (10%)

| Competency | Week-28 target | Modules | Proof at L3+ |
|---|---|---|---|
| Postgres in production: plans, locks, pools, migrations, replication lag | L4 | M09 | F10–F13 solved; zero-downtime migration planned in real work |
| Redis internals and operations | L4 | M10 | F15–F18 solved with `INFO` evidence |
| OLTP vs OLAP, ClickHouse, search, time series, streams | L2 | M19 | Explained why each store exists in our stack; queries on ClickHouse Playground |

### AI infrastructure (5%, preview)

| Competency | Week-28 target | Modules | Proof |
|---|---|---|---|
| Mapping AI workloads to platform fundamentals (sandboxing, durable execution, model gateways, inference routing) | L1–L2 | M23 | Design session on an agent sandbox or a model gateway |

### Interview readiness (throughout)

| Competency | Week-28 target | Proof |
|---|---|---|
| Coding (data structures and algorithms) | Passes role-specific internal mock | Unseen relevant tasks with correct code, tests, reasoning, and clear explanation; no universal problem-count rule |
| Practical coding (multi-stage build-a-component) | Passes internal mock | Progressive exercise completed with tests ([interview-prep.md](interview-prep.md)) |
| System and infrastructure design | Passes role-specific internal mock | Mentor-reviewed decisions, failure analysis, estimates, and adaptation to changed constraints; model feedback alone does not pass the gate |
| Behavioral stories | 8 stories ready | Story bank reviewed by a mentor |

## The tracking system

Use the static daily notebook for manual learning records, with backup export. Use one Markdown ledger per learner when a mentor needs to review capability evidence separately.

**File:** `ledger/<name>.md`. Each line is a dated claim with its evidence:

```markdown
| Date | Competency | Level | Evidence | Assisted | Verified by |
|---|---|---|---|---|---|
| 2027-01-15 | Redis internals and operations | L3 | [Drill log: valkeyMemoryPressure](link) | No | mentor |
| 2027-01-22 | Kubernetes workloads | L2 | [Lab notes: kind + Helm demo](link) | Yes (hint on probes) | mentor |
```

**Monthly summary**, filled in at the 1:1. A mentor writes it in five minutes from the ledger:

```markdown
| Area | Competencies at L1 | L2 | L3 | L4 | L5 | Change since last month |
|---|---|---|---|---|---|---|
| Production debugging | 1 | 3 | 3 | 1 | 0 | +2 at L3 |
```

**What gets reviewed at each 1:1 (30 minutes):**
1. New ledger entries: is the evidence real, and was help recorded?
2. Gaps by priority: the highest-weight area with the most competencies below target.
3. The next week's focus, and one transfer check (a skill from 2–4 weeks ago in a new setting).

The daily notebook records practice and conceptual recall. It does not automatically grant capability levels. Conversations establish reasoning evidence; operational L3 needs actual unfamiliar-system diagnosis and verification. Use the fuller [ledger template](templates/learner-ledger.md) for mentor-reviewed scope, environment, assistance, and delayed checks.
