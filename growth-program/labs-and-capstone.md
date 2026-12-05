# Labs and Capstone

**Use a prepared environment for each exercise:**
- [Checkout on call](../daily-practice/dist/guides/checkout-lab.html), a small local Node API with Redis and two injected faults;
- the OpenTelemetry demo;
- a local kind cluster;
- SadServers, iximiuz Labs, Killercoda;
- Gossip Glomers;
- vendor tutorials.

Have learners write configuration, pipelines, runbooks, and focused patches to a working application. Introduce a tested behavior change in week 8 and carry it into a capstone where feasible.

Weekly labs are listed in [roadmap.md](roadmap.md). This file covers:
- how to run them so they build judgment, not just familiarity;
- the shared environment;
- the lab cards;
- the capstone.

## How every lab runs

1. **Predict first (Monday).** Write what you expect to see, then compare after the lab. A wrong prediction, written down and explained, is worth more than a correct answer copied from a guide.
2. **Record evidence.** Commands, output and screenshots go in lab notes linked from the ledger ([competency-map.md](competency-map.md)). No notes, no level.
3. **Break it on purpose.** Every lab ends with "now break it and watch": remove a label, set a limit too low, block a port. Watch how the failure shows up in telemetry.
4. **Debrief in five sentences:**
   - what I expected;
   - what happened;
   - why;
   - what I'd check first next time;
   - how I'd explain it in an interview.

## Ambiguity levels

Real incidents arrive vague. Labs get vaguer as the program goes on, so learners practise working without a clear specification.

| Level | What the learner gets | Used in |
|---|---|---|
| A0 Guided | Step-by-step instructions and the expected result | Weeks 1–4, first contact with a tool |
| A1 Symptom only | "Checkout is failing for some users." No flag name, no service name. | Incident Fridays from week 2 |
| A2 Red herring | Symptom plus an unrelated change at the same time (a harmless deploy, a noisy log line) | From week 7 |
| A3 Compound | Two faults at once, or a fault plus degraded telemetry (a Collector pipeline turned off) | From week 13, chaos days |
| A4 Real-world | An unseen scenario with partial access and stakeholders asking for updates | Gates 3 and 4, capstone defense |

**The hint ladder:** learners can ask for a hint at any time, and hints are recorded. That is the "Assisted" column in the ledger.
1. "Look at layer X."
2. "Look at signal Y."
3. "Compare A with B."
4. The answer.

## The shared environment

A mentor can prepare the OpenTelemetry demo for connected labs and the capstone. Keep the early exercises on the local checkout lab or a prepared browser environment when that starts faster.

| Item | Requirement |
|---|---|
| Machine | 16 GB RAM recommended. The demo needs about 6 GB free (about 3 GB in its minimal Docker mode) and about 14 GB of disk. |
| Week 1–4 | Docker Compose: clone [opentelemetry-demo](https://github.com/open-telemetry/opentelemetry-demo) and run `make start`. A bare `docker compose up` starts without Kafka or the observability backends. |
| Week 5 onward | [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) plus Helm 3.14+: `helm repo add open-telemetry https://open-telemetry.github.io/opentelemetry-helm-charts` then `helm install my-otel-demo open-telemetry/opentelemetry-demo`, and reach it with `kubectl port-forward svc/frontend-proxy 8080:8080` ([guide](https://opentelemetry.io/docs/demo/kubernetes-deployment/)) |
| Failure flags | The flagd UI at `localhost:8080/feature` ([flag list](https://opentelemetry.io/docs/demo/feature-flags/)) |
| Cloud (optional, weeks 13+) | A sandbox GCP project per cohort, with a [budget alert](https://cloud.google.com/billing/docs/how-to/budgets), clusters deleted the same day, and no production access |

If laptops are too small, run kind on a shared cloud VM per learner, and stop the VM at night.

---

## Lab cards

One card per week. For each:
- **Goal.**
- **Ambiguity twist:** how the lab avoids being a follow-the-steps exercise.
- **Evidence:** what goes in the ledger.
- **Done when:** the bar for marking it complete.

### Phase 1: Foundations you debug with

| Wk | Goal | Ambiguity twist | Evidence | Done when |
|---|---|---|---|---|
| 1 | Linux process and API triage | Checkout on call gives a symptom before the lab fault is known. Use a prepared SadServers exercise if needed. | Impact, one distinguishing observation, one recovery check | One verified operation and an explanation of what the evidence ruled out |
| 2 | Network debugging from the client side | `paymentUnreachable` turned on without saying which flag; is it DNS, refused, or a timeout? | `curl -w` breakdowns, `dig` output, the deciding observation | The failure class named from evidence before looking at the flag UI |
| 3 | Following one request through metrics, traces and logs | A slow checkout from `imageSlowLoad` or `adManualGc`; the host doesn't say which | Trace screenshot with the slow span; three PromQL queries | Slow component named, with the trace and the metric that confirm it |
| 4 | Containers from the inside | `adHighCpu` with a CPU limit set; the learner must find throttling, not just "high CPU" | `cpu.stat` before and after; image layer analysis | Throttling ratio shown in PromQL and from cgroup files |
| 5 | Kubernetes workloads | The host breaks the Deployment in one of three ways (bad tag, impossible request, failing probe) and doesn't say which | `describe` and events output; the fix as a Helm values change | All three fixed, each diagnosed from events in under 10 minutes |
| 6 | Kubernetes networking and configuration | A default-deny NetworkPolicy breaks "something"; find everything it broke (including DNS) | Policies written; a list of what broke and why | Shop works again with least-privilege policies; every change made through Helm values |

### Phase 2: Production application engineering

| Wk | Goal | Ambiguity twist | Evidence | Done when |
|---|---|---|---|---|
| 7 | Service anatomy (NestJS) | Errors during rolling restarts under load: is it shutdown, readiness, or both? | Before and after error counts during `kubectl rollout restart` with load running | Zero errors during a rolling restart under load |
| 8 | Idempotency and retries | The exercise below has unstated edge cases (same key with a different body; concurrent duplicates) | Tests, including a concurrency test | All edge-case tests pass; retry policy written down |
| 9 | Postgres in production | `productCatalogLockContention` turned on, plus a red-herring deploy | `pg_stat_activity` and blocking-chain output | Blocking chain found; the deploy correctly ruled out |
| 10 | Redis operations | Checkout on call variant A or `valkeyMemoryPressure`; the learner compares pressure with reachability and verifies key semantics | `INFO memory` and `INFO stats` before and after; scoped change; replay check | Root cause in Redis terms and customer recovery with correctness verified |
| 11 | Async systems | `kafkaQueueProblems`: lag, duplicates, or both? | Consumer lag numbers; duplicate evidence | Explains why duplicates happen and what the consumer needs |
| 12 | Load and capacity | Find the first bottleneck; nobody says where it is | Load-test results; the saturating resource named, with a graph | Capacity stated as a number of requests per second, with the bottleneck and the next one |

**Week 8 exercise: idempotent payments endpoint** (about 2 hours, in a scratch NestJS project, not a product).

- **Build:**
  - `POST /payments` with an `Idempotency-Key` header, backed by Postgres (Docker).
  - A unique constraint on `(tenant_id, key)`.
  - A stored request hash and response.
- **Behavior to meet:**
  - Same key and same body: the same response.
  - Same key, different body: 422.
  - Still in flight: 409.
- **Wrap the downstream call:** timeout plus retry with jitter (`cockatiel`).
- **Tests:**
  - Duplicate sequential requests.
  - 20 concurrent requests with one key (exactly one charge).
  - A downstream timeout followed by a client retry.
- **Discard the project afterwards.** The tests and notes are the evidence.

### Phase 3: Platform, delivery and operations

| Wk | Goal | Ambiguity twist | Evidence | Done when |
|---|---|---|---|---|
| 13 | Cloud networking | Tabletop: outbound LLM calls time out from one node pool only. Learners request evidence; the host provides it. | A diagram of our real network; the tabletop write-up | Cloud NAT port allocation identified as the cause, with a fix and its trade-offs |
| 14 | Service mesh | Mesh retries plus application retries during `paymentFailure`: measure the amplification | Request counts per hop with and without mesh retries | Amplification ratio measured; one retry layer chosen and justified |
| 15 | CI/CD | A pipeline breaks in one of three ways (flaky test, missing secret, registry authentication) | A working workflow; diagnosis notes | Pipeline green; each failure diagnosed from logs |
| 16 | GitOps and canary | A bad version is released. Does the canary catch it? If not, why not? | Argo CD app; Rollout or traffic-split config; the analysis result | Automatic rollback triggered by an SLI, not by a person |
| 17 | Secrets and identity | Rotate a secret while load runs; nobody says how the app picks up new values | ESO config; error counts during rotation | Rotation with zero errors, or an explanation of why the app needs a restart and how to make that safe |
| 18 | SLOs and incidents | Two flags at once, with roles (commander, operations, communications, scribe) | SLO and burn-rate rules; incident timeline; postmortem | Burn-rate alert fires in the drill; blameless postmortem written |

### Phase 4: Data, distributed systems, judgment

| Wk | Goal | Ambiguity twist | Evidence | Done when |
|---|---|---|---|---|
| 19 | OLTP versus OLAP | Tabletop: "the analytics job slows production." Learners propose the fix and its cost. | Query timing comparison (Postgres versus ClickHouse Playground); proposal | Separation proposed with CDC, with lag and cost addressed |
| 20 | Replication and partitions | Gossip Glomers broadcast under network partitions | Passing Maelstrom runs; design notes | Challenges 1–3 pass |
| 21 | Consensus and coordination | Design duel: a lock with and without fencing | Gossip Glomers 4–5 results; the duel write-up | Explains exactly when the lock without fencing corrupts data |
| 22 | Scale and resilience | HPA under a load spike; scale-up lag measured, not assumed | HPA config; latency during scale-up; cost estimate | States the spike size that HPA alone can't absorb, and what covers the gap |
| 23 | Judgment | Three decision exercises with the analysis hidden | Written decisions; one ADR | ADR reviewed by a mentor |

---

## Capstone: operate the OpenTelemetry demo like an owner

**The brief**
- You are the owner of the "Astronomy Shop" platform.
- Make it deployable, observable, safe to change and ready for its failures.
- Then defend it in front of a panel, including during an incident you haven't seen.

**What you get:** an existing realistic system with real failure modes, so all the effort goes into operating it, not building it.

**Format**
- Individual, or pairs with clearly split ownership. Each person defends alone.
- The work lives in one git repository per learner or pair, built up from week 5.

**Alternative:** with a mentor's approval, do the capstone on a real service your team owns. Same components, same defense. This is the most valuable option when it is possible.

### Components and milestones

| # | Component | Built in week | What "done" means |
|---|---|---|---|
| 1 | **Helm values in git:** the demo on kind, configured only through values files | 5–6 | `helm template` plus values reproduces the deployment from scratch |
| 2 | **NetworkPolicies:** least-privilege between demo services | 6 | Shop works; an unexpected connection is blocked and visible |
| 3 | **CI pipeline (GitHub Actions):** lint and validate everything on each PR (`helm lint`, `helm template` piped into [kubeconform](https://github.com/yannh/kubeconform), YAML lint); optional smoke install on [kind in CI](https://github.com/helm/kind-action) | 15 | A broken values change fails the PR with a clear message |
| 4 | **GitOps:** Argo CD syncs the repository to the cluster; manual changes are reverted | 16 | A merged PR changes the cluster with no `kubectl` |
| 5 | **Progressive delivery:** a canary for one service (Istio weighted routes or [Argo Rollouts with analysis](https://argo-rollouts.readthedocs.io/en/stable/features/analysis/)) between two demo release tags, with automatic rollback | 14, 16 | A bad version, simulated with a failure flag during the canary, rolls back automatically |
| 6 | **Secrets:** [External Secrets Operator](https://external-secrets.io/) (the [fake provider](https://external-secrets.io/latest/provider/fake/) locally, Secret Manager in the sandbox) | 17 | A secret rotated with no errors under load |
| 7 | **SLOs and alerts:** two SLOs (checkout availability, frontend p95 latency) with multi-window burn-rate alerts ([SRE workbook](https://sre.google/workbook/alerting-on-slos/); [Sloth](https://sloth.dev/) can generate the rules) routed to a contact point | 18 | Alerts fire for real problems in a drill and stay quiet under normal load |
| 8 | **Runbooks:** five runbooks for the demo's most likely failures, in the 10-step format of [failure-field-guide.md](failure-field-guide.md) | 18 | Another learner resolves an incident using only your runbook |
| 9 | **Capacity and cost:** load test with the demo's Locust load generator or [k6](https://grafana.com/docs/k6/latest/); HPA for the frontend; monthly cost estimate for GKE | 22 | Capacity stated with the bottleneck; cost estimate within a stated assumption range |
| 10 | **Decisions:** two ADRs, for example sidecar versus no mesh, or how to scale the Postgres behind the product catalog | 23 | Reviewed by a mentor |
| 11 | **Postmortem:** from your worst chaos day or drill | Any | Blameless, with a timeline and action items ([SRE workbook](https://sre.google/workbook/postmortem-culture/)) |
| 12 | **Platform map:** the "map our platform" template ([platform-map.md](platform-map.md#exercise-map-our-platform)) filled in for *your* deployment | 24 | Every hop names its config file and its failure codes |
| 13 | **Optional, GKE sandbox:** the same repository deployed to GKE with private nodes, Cloud NAT, a Gateway, and Workload Identity plus Secret Manager. Torn down the same day. | 22+ | Deployed, traced end to end, deleted; cost under the budget alert |

**Not in scope, on purpose:**
- Writing new services.
- Forking the demo's code.
- Building a custom dashboard app.
- Running production-grade infrastructure.

### The defense (week 24, 75 minutes, panel of two or three)

| Part | Time | What happens | Assessed |
|---|---|---|---|
| 1. Walkthrough | 15 min | Explain the platform map: one request, one change, one alert, end to end | Whole-platform model; clarity |
| 2. Live incident | 30 min | The panel triggers an unseen compound fault (A4): two flags, or a flag plus a configuration fault, with telemetry partly degraded. The candidate runs it, communicates status updates, mitigates, and finds the cause. | Debugging rubric |
| 3. Change under pressure | 10 min | "Ship this config change safely now": walk through the pipeline, the canary and the rollback | Delivery judgment |
| 4. Decision | 15 min | An unseen decision exercise (not from [patterns-and-decisions.md](patterns-and-decisions.md)); defend it and say what would change your mind | Design rubric |
| 5. Feedback | 5 min | Strengths, gaps, one focus for the next quarter | — |

Rubrics and pass bars are in [assessment.md](assessment.md). Passing the defense is evidence at L4 for every competency it exercised.

### Panel notes: writing unseen faults

- **Good compound faults:**
  - `kafkaConsumerDead` while a harmless deploy is running.
  - `valkeyMemoryPressure` with the Collector's metrics pipeline turned off, so the learner must use `redis-cli`.
  - `failedReadinessProbe` on one service plus a NetworkPolicy that blocks a second.
  - `paymentFailure` at 10% with mesh retries turned on.
- **Draft from real incidents:** our own postmortems (from the internal incident library), adapted to the demo, make the best faults.
- **Write the expected path first:**
  - the first deciding observation;
  - an acceptable mitigation;
  - the root cause.
- **Grade the reasoning, not speed alone.**
