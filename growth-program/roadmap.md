# 24-Week Roadmap

Use the [daily practice hub](../daily-practice/dist/index.html) and the [strategy](strategy.md). The hub has five missions per topic: understand, inspect, debug, code/explain, and prove/reflect. Use **System map** to connect terms, **Incident room** for guided fictional packets, and **Decision desk** for open-ended trade-offs, and **At work** for sanitized tool-specific tasks, practical gates, and evidence records. Continue where you left off; the calendar does not advance you automatically.

## Budget and prerequisites

Five daily missions total roughly five hours; reserve another hour for retrieval, evidence review, or a mentor/peer discussion. The six-hour budget includes coding and tracking. Every fourth week, use a focused mock in place of coding and part of review. Every sixth week, a gate replaces ordinary practice; do not add extra mandatory homework.

Learners without basic code-reading, git, HTTP, and test-writing skills first get a 2–4 week foundation block in their usual language. Week 0 is low-stakes onboarding: attempt a small browser incident, explain one request, try a coding task, and record gaps. Do not require deploying a complete platform.

## Core sequence

Module IDs refer to [curriculum.md](curriculum.md). Its additional tools and labs are optional depth. Choose one primary explanation and one existing exercise. Exact provider exercises should be checked for access and suitability before a cohort session.

| Week | Core topic | Useful evidence |
|---|---|---|
| 1 · M01 | Processes, memory, disk, debugging method | A symptom → hypothesis → observation → mitigation → verification timeline |
| 2 · M02 | DNS, TCP, TLS, HTTP, ports | Distinguish resolution failure, refused connection, and timeout from the client location |
| 3 · M03 | Metrics, logs, traces | Locate a slow critical-path hop and name a visibility gap |
| 4 · M04 | Images, containers, cgroups | Diagnose one unfamiliar container/config/resource problem |
| 5 · M05 | Pods, Deployments, scheduling, probes | Compare desired, scheduled, ready, and actually serving state |
| 6 · M06 | Services, ingress/egress, config, Helm/YAML | Fix a request-routing problem and explain the deciding evidence |
| **Gate 1** | Process/network/workload investigation | Unseen fault and recovered customer request |
| 7 · M07 | API contracts and maintainable services | Review one endpoint, authorization boundary, compatibility edge, and test |
| 8 · M08 | Timeouts, retries, idempotency | Check concurrent duplicates and ambiguous completion |
| 9 · M09 | MongoDB/Firestore behavior, DB pools, contention, query plans; SQL comparison | Identify the engine-specific wait and verify a proportionate mitigation |
| 10 · M10 | Redis memory, TTLs, eviction, fallback | Connect key semantics, memory evidence, and origin capacity |
| 11 · M11 | Workers, acknowledgments, outbox, DLQ | Show a duplicate/loss window and bounded recovery policy |
| 12 · M12 | Profiling, load, useful throughput | A measured bottleneck and a prediction checked against results |
| **Gate 2** | Application/data correctness | Unseen incident plus focused code review/patch and checks |
| 13 · M13 | VPC, routes, NAT, egress | Map the actual outbound path and isolate one source-scoped failure |
| 14 · M14 | Mesh, Istio, mTLS, effective policy | Explain policy interactions and whether a mesh is justified |
| 15 · M15 | GitHub Actions/Jenkins, artifacts, IaC concepts | Trace commit → checked artifact → running identity |
| 16 · M16 | Releases, canaries, schema compatibility | Recovery plan that considers both application and data changes |
| 17 · M17 | Identity, IAM, secret delivery/refresh | Trace principal → permission → retrieval → process → rotation |
| 18 · M18 | SLOs, alerts, incident leadership | A useful alert/runbook exercise and clear handoff |
| **Gate 3** | Operate the platform | Unseen delivery/identity/network failure with verified recovery |
| 19 · M19 | OLTP/OLAP, ClickHouse, data flow | Query an existing playground; explain freshness/replay/ownership |
| 20 · M20 | Replication, consistency, partitions | State and check a client-visible guarantee under explicit assumptions |
| 21 · M21 | Coordination, leases, fencing | A two-client schedule and enforcement at the protected resource |
| 22 · M22 | Capacity, autoscaling delay, recovery, cost | Measured headroom, dependency budget, and RTO/RPO assumptions |
| 23 · M23 | Architecture decisions and ownership | ADR with an alternative, rollout/recovery, owner, and revisit trigger |
| 24 | Capstone | Restore, improve, explain, and adapt under a changed constraint |
| **Gate 4** | Integrated competence | [Capstone](labs-and-capstone.md#capstone) with scoped evidence and next steps |

A quiz establishes conceptual recall. Config/trace interpretation establishes reasoning. Operational claims need actual system work. A read-only packet is a useful fallback, but do not count it as an executed fix.

The hub provides authored prompts and short checks. External labs remain on their providers' sites; manually record the exact exercise, evidence, assistance, and outcome. It does not provision infrastructure or automatically verify outside completion.

## Cloud and distributed systems practicum

Use the existing capstone service in a single mentor-prepared sandbox or local Kubernetes cluster. Practise with GCP terminology when it matches your team. Use the equivalent network, identity, and managed-service boundaries when your team uses AWS or Azure. Replace that week's ordinary lab with the practicum task.

| Week | Advance the same service | Bring to review |
|---|---|---|
| 19 | Map private subnets, routes, egress, identity, and the OLTP → events → ClickHouse analytics path. Check the workload's actual egress and cloud API permissions in a sandbox or prepared lab. | An annotated route and identity map, one successful request, one scoped denial, and an analytics freshness check. [Cloud NAT](https://cloud.google.com/nat/docs/overview) · [GKE workload identity](https://cloud.google.com/kubernetes-engine/docs/how-to/workload-identity) |
| 20 | Run a prepared replica-lag experiment. Compare a write-then-read flow against a stale read and a failed dependency. | Recorded observations and a client-visible guarantee under stated assumptions. |
| 21 | Exercise worker redelivery and an old lease holder. Identify where fencing or a durable constraint actually applies. | A two-worker timeline and proof the protected side effect occurs once within the designed scope. |
| 22 | Apply load to the service, compare intended and observed scaling, and calculate a recovery point, recovery time, and monthly cost range for two configurations. | Throughput, p95 latency and failure rate at the first bottleneck, step response under load, and cost assumptions. |
| 23 | Review a small infrastructure-as-code plan. Explain the replacement/destruction risk, IAM scope, expected spend, migration ordering, and rollback owner. | A reviewed plan and ADR with measurable criteria for revisiting. [Terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan) |
| 24 | Rehearse deployment, restore, or failover in a prepared environment under one unfamiliar fault. Validate a real operation and its effects before declaring recovery. | An observed practical gate with a recovery timeline, reconciled writes, and a verified teardown if resources were created. |

Open [Checkout on call](../daily-practice/dist/guides/checkout-lab.html) in week 1 with a mentor or revisit it independently in week 10. The browser-based incident packets offer a quick first attempt and a place to rehearse the method.

## Keep the scope small

A browser lab is the default. A mentor-prepared OpenTelemetry demo or authorized staging service can connect the journeys later. Local kind, cloud sandboxes, Terraform provisioning, live mesh installation, advanced distributed-system implementations, and GPU/inference work are extensions, not prerequisites.

Incidents, communication, basic security, tests, and recovery checks start in week 1; their later modules deepen them. If a gap blocks progress, extend foundations rather than racing to a later week.

## Real work alongside the program

Map a service from evidence, shadow an experienced responder, contribute a small reviewed reliability improvement, improve an alert/runbook, and follow a design decision through its outcome. Use authorized work and the team's normal review process. If production access is unavailable, use peer-owned projects and labs with honest scope labels.

## Months 7–12

Deepen one specialty through repeated work: databases, Kubernetes/networking, application reliability, or delivery/observability. Increase responsibility only when the service owner reviews the evidence and escalation plan; no week number automatically grants primary on-call ownership.

AI systems become an elective after the foundation: durable jobs → agent workflows; queues/admission control → inference scheduling; memory/caching → capacity planning; tenant boundaries → tool isolation; telemetry/testing → evaluation infrastructure. Continue delayed transfer checks and role-specific interview practice.
