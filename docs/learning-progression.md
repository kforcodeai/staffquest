# StaffQuest learning progression

A design for taking a beginner from "what is a pod?" to staff-level judgment without any big jumps. It reorders the path, adds scaffolding that fades, and keeps the hard, real-world practice at the end of each step instead of at the start.

Status: approved 12 December 2026. **P1 (order and onboarding) and P2 (stage 1 content) are built**, with two changes from the approved draft: the path is 28 weeks instead of 24 (see [Why 28 weeks](#why-28-weeks-not-24)), and free hints in shifts moved to P3. P3–P5 are not built yet. See [Build plan](#build-plan).

## Summary

1. **See the whole company first.** The first four weeks build one map of how a large company runs: org and environments, cloud projects, networks, clusters, pods, service accounts, IAM, privileged access, deployments, infrastructure changes, telemetry, data and team ownership. Every later topic zooms into a box on that map.
2. **Every topic follows the same ladder:** learn → see an expert do it → practise with support → bridge to the real tools → test on something unseen → transfer check two weeks later. The rungs line up with the L1–L4 evidence levels the program already uses.
3. **Separate reasoning from syntax.** Learners first act through *intents* ("check what changed recently"). Then they pick the matching command, fill in a blank in one, and finally type it. The terminal stays, but as the test, not the entry point.
4. **Practice is safe; tests are separate.** Hints are free in practice. Only an unseen test attempt is scored, and using help there is recorded as assisted (L2), as [assessment.md](../growth-program/assessment.md) already says.
5. **Raise one kind of difficulty at a time:** layers involved, signal clarity, time pressure, tool interface, support, role.
6. **Teach distributed systems as workplace expectations** (timeouts, retries, idempotency, at-least-once delivery, replica lag, failure domains), not as consensus theory.

## What went wrong before P1 and P2

A beginner who opened the [Friday deploy shift](../daily-practice/dist/index.html#oncall-friday-deploy) had to do three new things at once: reason about an incident, understand Deployments, ReplicaSets and Secrets, and type `kubectl` commands such as `kubectl rollout history deployment/checkout-api -n checkout`. When they failed, they couldn't tell which of the three caused it. The code showed this was structural, not a one-off. The first, second, fifth and sixth rows are fixed by P1 and P2; the third and fourth wait for P3.

| Observation | Where |
|---|---|
| The welcome card's second button, "Take your first page · 15 min", opens the first shift in the file, `friday-deploy`. That shift is tagged for weeks 5, 16 and 17. | `daily-practice/dist/app.js` `welcome()`; `oncall-data.js` |
| Today's graph, on-call shift and pull request are each "the next unfinished item in file order". None looks at the learner's week. Only the staff rep is matched to the week (`mind.daily(week)`). | `app.js` `dailySteps()`; `oncall.js`, `review.js`, `signals.js` `next()` |
| Every shift asks for real CLI commands (`kubectl`, `gcloud`, `redis-cli`, `psql`) from the first attempt. Suggestions exist, but there is no lower-syntax mode. | `oncall.js` |
| The first attempt is scored, and each hint costs 4 points (up to 12). A beginner's first try is therefore also their test, and asking for help is penalised. | `oncall.js` scoring |
| The platform map is good but sits under "Reference". It has no org or environment layout, no human access or PAM flow, and Workload Identity appears in only one line. | [platform-map.md](../growth-program/platform-map.md); `app.js` `navGroups` |
| The original 24-week path started with process debugging (M01). Cloud networking (M13), CI/CD (M15) and IAM (M17) came in weeks 13–17, long after the shifts that depend on them. | [roadmap.md](../growth-program/roadmap.md) |

Several parts already work and should be kept:

- the weekday missions already form a ladder (Understand → Inspect → Debug → Code & explain → Prove & reflect)
- learners commit before the expert answer is revealed
- the review puts the learner's path next to the expert's
- the L1–L5 evidence levels
- each shift's commands already carry a plain-English description, a signal/risky/fix tag, and a time cost, which is most of what an intent mode needs

## Design principles

Each principle comes with its reason, so it can be checked against the evidence later.

1. **Big picture first, then zoom (elaboration).** Begin with the simplest *complete* picture, then add detail one box at a time. A learner who already knows where "Workload Identity" sits treats it as "the thing at this hop", not another unconnected term. This also follows the goal document's demand that infrastructure "not be taught as isolated technologies" (Section 8).
2. **Short loops, not a block of theory.** The goal document rejects concepts taught in isolation (Section 10), and definitions learned without a use are quickly forgotten. Novices still need a mental model *before* an unguided problem. Trying first and failing only helps when the learner can actually start, and nobody who has never seen `kubectl` can. So each topic gives just enough concept for the practice that follows it, right before that practice.
3. **Whole tasks, from simple to complex.** Practise realistic tasks from the start, such as tracing a request or handling a page, but simplified ones. Grow complexity across *task classes* rather than splitting the job into drills.
4. **Fade support.** Within each topic, move from a worked example to a partly done task to an independent one. Support that helps a novice slows down someone more experienced, so experienced learners can test out of a rung.
5. **Separate thinking from typing.** Syntax is a different skill from diagnosis. Practise diagnosis at the intent level first, then add syntax gradually. Keep the cost and consequences of risky moves at every level, so the judgment stays in the exercise.
6. **Practice is safe; a test is unseen and scored.** Free hints while practising; honest records when tested.
7. **Space and mix later.** Teach one mechanism per week in stages 1 and 2. From stage 3, mix them ("you don't know which topic this page is about") so learners learn to tell causes apart. Bring every skill back two or more weeks later as a transfer check.
8. **Soft gates.** Recommend the next step and explain why, but never hard-lock anything. A 3-question check lets someone skip a primer.

## The path: four stages over 28 weeks

The stages reuse the four phases the app already names, renamed where the order changes. Module IDs refer to [curriculum.md](../growth-program/curriculum.md). The content stays the same; only the order changes. In the app, [path.js](../daily-practice/dist/path.js) holds this order: content keeps its module tags, and `SQPath.week(tag)` gives the week a learner reaches it.

| Stage | Weeks | The learner's question | Role | Default interface | Support | Gate |
|---|---|---|---|---|---|---|
| **1 · See the company** | 1–4 | How does a large company actually run, and how is it connected? | Observer, map-maker | Trace flows, read real artifacts, place failures on the map. No typing. | Worked examples, free hints | Week 4: map an unseen company from its artifacts |
| **2 · Zoom into the platform** | 5–14 | What is inside each box, and how do I investigate it when it breaks? | Investigator | Intent mode → choose → complete → type commands (P3; typed today) | Fades across the stage | Week 14: unseen platform failure (container, workload, routing, identity or delivery) |
| **3 · Reliable systems on that platform** | 15–22 | How do services and data behave correctly when parts fail? This is everyday distributed systems. | Investigator under time pressure, reviewer | Terminal, code review and graph reads. Topics mixed. | Hints recorded | Week 22: unseen application or data failure plus a code review |
| **4 · Operate and decide** | 23–28 | How do I lead incidents, plan capacity and recovery, and make decisions others can rely on? | Incident lead, owner, decider | Full shifts with partial information, decisions, ADRs | None in tests | Week 28: capstone and defense |

### Week by week

"Shift", "PR" and "graph" are the On-call sim, Review queue and Read the graph items that first appear that week. Weeks without one use the daily missions and the field guide. Items marked **planned** don't exist yet.

| Week | Topic | Module | Practice and test material |
|---|---|---|---|
| 0 | Orientation, optional placement | — | Placement is **planned** (P5). Until then, the welcome card offers Gate 0 to anyone who already knows cloud and Kubernetes. |
| 1 | How the company is laid out, and where a click goes | Platform map | Company map: org and environment layout; request journey |
| 2 | Identity, the glue: who or what can do what | M17 (first pass) | Workload-identity and person's-access journeys, including PAM |
| 3 | How changes reach production: application and infrastructure | M15, M16 (first pass) | Application-change and infrastructure-change journeys |
| 4 | Signals, data and who owns what · **Gate 0** | M03, M19 (first pass) | Signal and data journeys; ownership; mapping your own company |
| 5 | Processes, memory and first response | M01 | Shift: *The 40-minute sawtooth*; graph: *The sawtooth* |
| 6 | Images, containers and limits | M04 | Graph: *Average CPU is fine, latency isn't* |
| 7 | Pods, scheduling and probes | M05 | Shift: *Friday deploy, Friday page*; graph: *Step after the deploy*; PR: probes, autoscaling and a larger heap |
| 8 | Services, ingress and YAML | M06 | *Friday deploy* again, as the test once P3 separates test runs |
| 9 | DNS, TCP, TLS and ports | M02 | Shift: *All green, nothing arriving* (certificate expiry) |
| 10 | VPC, routes, NAT and egress | M13 | Daily missions; the NAT shift waits for week 23 |
| 11 | Identity, secrets and rotation | M17 | PR: Terraform reporting database; **planned** (P4) shift: a cloud API returns 403 after a namespace move |
| 12 | GitHub Actions, Jenkins and artifacts | M15 | Daily missions |
| 13 | Canaries, rollback and migrations | M16 | PR: index and rename a column; **planned** (P4) shift: a Terraform apply replaced a resource |
| 14 | Metrics, logs and traces · **Gate 1** | M03 | Graphs: *The alert that fires every night*, *One pod drags the tail*; PR: request logging |
| 15 | API contracts and service design | M07 | Daily missions |
| 16 | Timeouts, retries and idempotency | M08 | PRs: payment retries, inventory timeouts, LLM summaries; graph: *It recovered. Why is load still 3×?* |
| 17 | Database queries, waits and connection pools | M09 | Shift: *Slow, but every CPU is idle*; PR: receipt in the transaction |
| 18 | Redis memory and cache failure | M10 | Shift: *Cache cliff*; PR: cache product reads |
| 19 | Queues, workers and partial completion | M11 | Shift: *One bad message*; PR: ack early; order worker lab |
| 20 | OLTP, OLAP and ClickHouse | M19 | Graph: *How long until the disk is full?* |
| 21 | Replication, consistency and partitions | M20 | Shift: *Disk at 97%* (WAL slot) |
| 22 | Profiling, load and useful throughput · **Gate 2** | M12 | Shift: *Slow at 45% CPU*; mixed unseen page |
| 23 | SLOs, alerts and incident leadership | M18 | *The retry storm* (SEV-1), *Latency in five-second steps*, *Only the payment calls time out*; graph: *Page or ticket?* |
| 24 | Leases, fencing and coordination | M21 | Decision desk; mindset reps |
| 25 | Capacity, recovery and cost | M22 | Cloud practicum; decision desk |
| 26 | Istio, mesh and service policy (elective) | M14 | Field guide only |
| 27 | Architecture decisions and ownership | M23 | ADR, design-doc review |
| 28 | Capstone · **Gate 3** | — | [Capstone](../growth-program/labs-and-capstone.md#capstone) |

The service mesh (M14) becomes an elective. Shifts that touch several modules are placed in the week their hardest module is taught, so *The retry storm* and the two network shifts wait for stage 4.

### Why 28 weeks, not 24

The approved draft fitted 23 modules and the capstone into the 20 weeks after stage 1. It did that by doubling up three weeks (M02 with M13, M15 with M16, M19 with M20), pairing M03 with the basics of M18, and giving the mesh no week. A doubled week is about twelve hours of work in a six-hour budget, which is exactly the kind of jump this design is meant to remove. The built path keeps one module per week and takes four more weeks: three for the undone doubles and one for the elective mesh week. The stages, their order and the gates are as approved; each gate moved to the end of its longer stage.

**What this costs:** application reliability (retries, idempotency, databases, caches, queues) moves from weeks 7–12 to weeks 15–22, and the whole path takes four weeks longer. That is the right trade for the stated first goal. Those failures make more sense once the learner knows the platform they run on, and the request journey from week 1 already previews each of them.

## Stage 1 in detail: see the company

This is the stage that delivers the first goal: understand how a large company runs on cloud infrastructure and how the parts connect.

### The one-screen map

Learners see this picture on day 1 and see it again every week, each time with one more box filled in. It uses the same fictional company and services as the shifts (`acme-prod`, `checkout-api`, `orders-service`, `agent-runtime`), so every later incident has a known place on the map.

```text
ORGANISATION  acme.example
│  people sign in through SSO (Google Workspace / Okta) and belong to groups
│  org policies and IAM grants are inherited downward
│
├─ folder: shared-platform
│    ├─ project: network-host     Shared VPC, subnets per region, firewall rules, Cloud NAT, DNS
│    ├─ project: delivery         Artifact Registry, CI runners, Terraform state
│    └─ project: observability    logs, metrics, traces, alerting
│
├─ folder: prod                   (staging mirrors it at a smaller size, dev and sandboxes are looser)
│    ├─ project: acme-prod-apps
│    │    └─ GKE cluster prod-us-central1 (regional: 3 zones, node pools)
│    │         ├─ namespace checkout   Deployment checkout-api → ReplicaSet → pods
│    │         │                        each pod runs as Kubernetes service account "checkout-api"
│    │         │                        → Workload Identity → IAM principal with narrow roles
│    │         ├─ namespace orders     orders-service, fulfillment-worker
│    │         └─ namespace agents     agent-runtime workers
│    └─ project: acme-prod-data   Cloud SQL (Postgres), Memorystore (Redis), Pub/Sub, BigQuery / ClickHouse
│
└─ TEAMS
     product teams own services · platform team owns clusters, CI/CD, golden paths
     SRE owns SLOs and incident process · security owns IAM policy, PAM, audit
```

Each concept gets one sentence on this map before it gets a lesson. A *project* is the unit of billing, IAM and quotas. A *VPC* is the private network that projects share. A *cluster* is a fleet of machines that Kubernetes schedules work onto. A *namespace* is a team's area inside a cluster. A *pod* is one running copy of a service. A *service account* is the identity a program uses instead of a person.

### Seven journeys

The existing platform map has four journeys. Stage 1 adds three, because identity and infrastructure changes are what tie a company's platform together, and they're what beginners find most mysterious.

| Week | Journey | Status | What it connects |
|---|---|---|---|
| 1 | **A request:** click → DNS → load balancer → gateway → Service → pod → Redis / Postgres / another service → response | Existing (J1) | Network, runtime and data layers |
| 2 | **A workload's identity:** pod → Kubernetes service account → Workload Identity → IAM principal → role binding on one bucket or database → API call → audit log. Kubernetes RBAC and cloud IAM are two separate permission systems. | **New** (J6) | Runtime, cloud IAM and security |
| 2 | **A person's access:** engineer → SSO → group → read-only role in prod → incident needs write access → just-in-time request through PAM (justification, approval, time limit) → audit log → access expires. Break-glass is the emergency path, with alerting. | **New** (J7) | People, IAM, security and incident process |
| 3 | **An application change:** PR → CI → image → registry → GitOps → rollout → probes → traffic | Existing (J2) | Developer experience, delivery and runtime |
| 3 | **An infrastructure change:** Terraform PR → `plan` in CI → review and policy check → `apply` by the CI service account (OIDC federation, no stored keys) → cloud resources → drift detection | **New** (J5) | Who can change the cloud itself, and how it's reviewed |
| 4 | **A signal:** code emits telemetry → collector → store → alert rule → page → on-call engineer | Existing (J3) | Observability and people |
| 4 | **Data:** write → OLTP → change events → analytics store → dashboards | Existing (J4) | Data layer and teams |

The app teaches them in this order. [platform-map.md](../growth-program/platform-map.md) keeps J1–J4 where they were, so existing links still work, and adds the new ones as J5–J7. The in-app System map shows all seven, in the teaching order.

For every journey, the learner answers the same five **connection questions**. Asking them over and over is what turns a list of tools into a mental model:

1. **Who or what starts it?**
2. **What identity does it carry at each hop?** (user token, Kubernetes service account, IAM principal, CI's OIDC token, a person's elevated grant)
3. **Which boundary does it cross?** (network, trust, project, team)
4. **Who owns each hop?** That is who you call when it breaks.
5. **What breaks it, and what would you see?** (`403 PERMISSION_DENIED`, `ImagePullBackOff`, a timeout at the NAT, an `OutOfSync` app)

**Equivalents on other clouds**, shown beside the GCP terms:

| Concept | GCP | AWS | Azure |
|---|---|---|---|
| Hierarchy | Organisation → folders → projects | Organization → OUs → accounts | Management groups → subscriptions → resource groups |
| Pod-to-cloud identity | Workload Identity Federation for GKE | EKS Pod Identity / IRSA | Microsoft Entra Workload ID |
| Just-in-time privileged access | Privileged Access Manager (PAM) | IAM Identity Center with a temporary-elevation tool | Entra Privileged Identity Management (PIM) |
| CI without stored keys | Workload Identity Federation (OIDC) | IAM OIDC identity provider | Federated credentials |

Teach PAM as a concept first: standing access is a risk, so grant elevated access just in time, time-boxed and audited. The GCP product is one example of it; dedicated tools such as Teleport or CyberArk are others.

### Practice formats in stage 1 (no typing)

| Format | What the learner does | Can reuse |
|---|---|---|
| **Trace it** | Put the hops of a journey in order and give the identity at each hop | Mindset "Sort it" |
| **Read the artifact** | Click lines in a Deployment YAML, an IAM policy, a Terraform plan, an audit log entry or an Argo CD app, and say which hop each line configures | Review queue line-flagging |
| **Where does it break?** | Given a symptom (`403` from Cloud Storage, pods `Pending`, a timeout only to the payment provider), mark the hop on the map and name who owns it | Mindset "Make the call" |
| **Predict** | "If we delete this IAM binding, which step fails, and what error does the caller see?" Commit first, then see the answer. | Commit-before-reveal pattern |
| **Map your own company** | Fill in the map for the learner's real employer, from evidence, and have an owner review it | Existing exercise in platform-map.md |

**Gate 0 (week 4):** the learner gets the artifacts of an unseen fictional company: a few YAML files, an IAM policy, a Terraform plan, an alert and a trace. They draw its map, trace one request and one deploy, and place three failures. Mapping their own company counts as the first transfer evidence for this stage.

**As built:** each stage 1 week is five steps in the app's Company map (Learn, See it, Practise, Bridge, Test). See it uses four or five annotated artifacts, Practise uses trace-it ordering and where-does-it-break questions, and Bridge shows the real command behind each question without asking the learner to type it. Every Test, and Gate 0, uses Tidewell, a fictional clinic-booking company the learner hasn't seen before. Gate 0 is 10 questions that mix all four weeks, with a 70% pass mark; the first attempt is kept and later attempts count as practice. Week 4's Bridge holds the map-your-own-company exercise as seven written fields. Passing Gate 0, or choosing to skip stage 1, opens week 5.

## What distributed systems actually expect at work

Most of the distributed-systems work a company expects is "assume the network and other services will fail, and design for it". Building consensus algorithms is rarely part of the job. Teach in this order:

| When | Expectation | What it means in practice | Where it is practised |
|---|---|---|---|
| Stage 1 | Every call crosses a network and can fail, hang or succeed without you knowing | Each hop on the request journey has a timeout and a failure symptom | Journey 1, "Where does it break?" |
| Stage 1 | Multi-zone is the default; multi-region is a costly, deliberate choice | The regional cluster across 3 zones on the map; RPO/RTO previewed | Company map |
| Stage 3 | Set a timeout on every call and pass deadlines along | No call waits forever; a retry budget fits inside the caller's deadline | Week 16; *The retry storm* in week 23 |
| Stage 3 | Retries need idempotency | Back off with jitter, cap attempts, use idempotency keys for anything that charges or sends | Week 16, payment PR |
| Stage 3 | Messages arrive at least once and in no guaranteed order | Consumers must be idempotent; ordering per key only when designed | Week 19, poison message |
| Stage 3 | There are no transactions across services | Outbox, sagas and reconciliation jobs | Week 19, order worker lab |
| Stage 3 | Replicas lag and caches are stale on purpose | Decide where read-your-writes matters; choose TTLs and invalidation knowingly | Weeks 18 and 21 |
| Stage 3 | Capacity is finite | Backpressure, rate limits, queues; Little's Law for sizing | Week 22 |
| Stage 4 | Don't order events with wall clocks | Use database sequences or versions | Week 24 |
| Stage 4 | Rely on managed coordination; fence what a lock protects | Kubernetes Lease, a database lock, or a managed store, plus fencing tokens at the protected resource | Week 24 |
| Stage 4 | Blast radius and failure domains are design inputs | Per-tenant limits, cells, dependency budgets, a DR rehearsal | Week 25 |
| Stage 4 | State the guarantee in the design doc | "Payments are exactly-once at the provider through an idempotency key; analytics is up to 5 minutes behind" | Week 27, ADR |

**What staff engineers add** is choosing the consistency model per operation, quantifying RPO, RTO and cost, planning migrations without downtime (expand/contract, dual writes, backfill), and preferring the simple option. One Postgres database often wins.

**Rarely expected at work:** implementing Raft or Paxos, CRDTs, vector clocks, Byzantine fault tolerance, or building your own queue or database. Know what they are for interviews and design reviews, but don't build them.

## The ladder inside every topic

Every week runs the same six rungs. Stage 1 in the app runs the first five; the scheduled transfer check comes with P5. They line up with the existing weekday missions and with the L1–L4 evidence levels in [assessment.md](../growth-program/assessment.md), so no new vocabulary is needed.

| Rung | Day (existing mission) | What the learner does | Support | Evidence |
|---|---|---|---|---|
| 1 · **Learn** | Mon · Understand (45 min) | Read the hook and write a prediction, which needs no tools. Then read a short primer: the mental model, one diagram and 4–8 terms placed on the company map. Finish with a 3-question check. | Full | L1 |
| 2 · **See it done** | Tue · Inspect (60–90 min) | A worked example: an expert's investigation replayed step by step with commentary. "How to read this output" cards annotate real tool output. Two-minute graph read. | Full | — |
| 3 · **Practise** | Wed · Debug (60 min) | The guided version of the task. In stage 2 that's a shift in intent mode. Hints are free and feedback is immediate. Nothing is scored. | Fading | L2 |
| 4 · **Bridge and build** | Thu · Code & explain (60 min) | See the real commands behind each intent, run an existing lab (SadServers, iximiuz, Killercoda, the local labs), or review a pull request | Partial | L2 |
| 5 · **Test** | Fri · Prove & reflect (45 min) | An unseen variant in the stage's interface. Scored on the first attempt. Help is allowed but recorded as assisted. Write a short reflection. | None counted | L3 |
| 6 · **Transfer** | Two or more weeks later, scheduled | The same mechanism in a different service or layer. It comes back automatically as a warm-up or a mixed page. | None | L4 |

"Test" means *unseen and unassisted*, not necessarily *typed*. In stage 1 the test uses map formats. In early stage 2 it uses choose or complete mode. Full typing starts once the learner has used that tool in practice.

The budget stays at about six hours a week. The ladder changes the order of activities, not their amount.

## The command ladder: from intent to terminal

This is the pseudo-code idea, made general. A shift can be played at four levels. Learners move up as they pass tests at the level below, and can always try a higher level.

| Level | The learner sees or types | Example from *Friday deploy* |
|---|---|---|
| **Intent** | A plain-English action from a list of about 8 that includes tempting and risky ones | "Check what changed in this service recently" · "Restart every pod" (risky) · "Put the missing setting in with a temporary value" (risky) |
| **Choose** | The intent, then the right command picked from three | `kubectl rollout history …` vs `kubectl get events …` vs `kubectl logs …` |
| **Complete** | A command with one or two blanks | `kubectl rollout ____ deployment/checkout-api -n checkout` |
| **Type** | The free terminal that exists today | — |

Command chains are taught as steps written in plain words before the pipe appears. For example, "get the Secret as JSON → keep only the key names, never the values" comes before `kubectl get secret … -o json | jq '.data | keys'`.

Three rules keep the judgment in the exercise:

1. Risky and wasted intents stay on the list, cost the same simulated minutes, and show the same second-order effects. Otherwise intent mode becomes a quiz with no consequences.
2. Every clue appears exactly as in the typed mode, as real tool output with annotations, so learners learn to *read* output before they learn to *produce* commands.
3. After the run, a "your personal runbook" card maps each intent the learner used to its real command. This is the bridge.

The data model is mostly ready. Each command already has `desc` (close to intent wording), `tag` (signal, risky, fix…), `t` (minutes) and `clue`. A shift needs a short `intent` string per command and a blanked form for complete mode.

## Difficulty: raise one dimension at a time

| Dimension | Beginner | → | Advanced |
|---|---|---|---|
| Layers involved | One process or pod | A service plus one dependency | Several services across application, platform and network |
| Signal clarity | One clear chain of clues | A red herring | Misleading symptoms, partial or missing telemetry |
| Time pressure | No clock | A par time | Live customer impact and a SEV-1 countdown |
| Tool interface | Intent | Choose or complete | Type, with command chains |
| Support | Worked example | Free hints | Hints recorded, none in tests |
| Role | Observer | Investigator | Incident lead who writes the status updates |

Today's first shift is at "advanced" on four of these six dimensions. Under this design:

- Stage 1 is the beginner column on every dimension.
- Stage 2 raises the layers involved and the interface.
- Stage 3 adds time pressure and red herrings, and mixes topics.
- Stage 4 adds the SEV-1 role and partial information.

The existing shifts get new places in the path; none of them is thrown away. *Retry storm* and *Latency in five-second steps* become stage 4 tests.

## Scoring and records

- **Practice runs** earn XP for finishing and record which hints were used, without a penalty. Learners can repeat them as often as they like.
- **Test runs** use today's scoring and keep the first attempt. Each hint records the attempt as assisted (L2), as the competency map's rule already says. That label replaces the point penalty.
- **Scoring weights change by stage.** Today, 30 of 100 points reward mitigation speed. In stages 1 and 2 those points go to method instead: a stated hypothesis, the observation that decided it, safe moves. Speed starts counting in stage 3, and incident communication in stage 4.
- **The Job readiness page** shows L1–L4 per competency, from in-app evidence. L5 stays a mentor-reviewed record from real work.
- **XP ranks** stay as motivation. Readiness, not rank, is what a mentor reviews.

## Example: a beginner's first week

Week 1: *how the company is laid out, and where a click goes*. There is no terminal this week.

| Day | Time | Activity |
|---|---|---|
| Day 0 | 20 min | Welcome. The one-screen company map. Optional placement check. |
| Mon · Learn | 45 min | Hook: "A customer clicks *Pay*. Write down every place that request touches." The learner commits a list. Then a primer: the org, project, VPC, cluster, namespace and pod layout, and the request journey at low detail, with 10 terms each placed on the map. 3-question check. |
| Tue · See it | 60 min | The same click, followed through real artifacts: a DNS record, a load-balancer backend, a Gateway route, a Service, a Deployment, a pod, a log line and a trace. "This line configures that hop." Graph read: *Step after the deploy*. |
| Wed · Practise | 45 min | Trace it: put the hops in order and name the identity at each. Where does it break: place five symptoms on the map. Hints are free. |
| Thu · Bridge | 60 min | Optional look-only lab: on a playground cluster, list pods and show a Service's endpoints in intent mode, with the real commands displayed. Or follow one slow request in the OpenTelemetry demo's trace view. |
| Fri · Test | 45 min | Unseen: a different service's request path from its artifacts, plus three failures to place. Reflection: "What can I now explain that I couldn't on Monday?" |

By Friday a beginner can explain where a request goes in a company they have never worked at, and they haven't been asked to type anything they don't understand.

## Build plan

Smallest and most valuable first. Each phase can ship on its own.

| Phase | What changes | Size | Status |
|---|---|---|---|
| **P1 · Order and onboarding** | Add a "path week → module" mapping, so content keeps its module tags and only the order changes. Today picks the graph, shift and PR for the learner's path week. The welcome card opens week 1, not a shift. Shifts not yet reached show "Recommended from week N · preview anyway". Hints become free outside tests. | Code only, small | **Built**, except free hints: they need separate practice and test runs, so they moved to P3 |
| **P2 · Stage 1 content** | Company map; the three new journeys (infrastructure change, workload identity, human access and PAM); the ownership lens; four weeks of Learn, See, Practise and Test items in the trace, artifact, where-does-it-break and predict formats; Gate 0. Update [platform-map.md](../growth-program/platform-map.md) and `#system` to match. | Mostly content, reuses existing components | **Built** |
| **P3 · Command ladder and practice/test split** | Intent, choose and complete modes for shifts; a "your personal runbook" card; separate practice and test records, kept compatible with existing backups. Free hints in practice runs. | Medium: UI, storage, tests | Not started |
| **P4 · Primers, worked examples and gap shifts** | One primer per shift (about 300 words, 3 questions); expert replays built from each shift's existing expert path; new shifts for identity (week 11) and an infrastructure change (week 13) | Content, medium | Not started |
| **P5 · Placement, transfer and readiness** | Week 0 placement; automatic transfer checks two weeks later; L1–L4 shown on Job readiness | Medium | Not started |

[roadmap.md](../growth-program/roadmap.md), [competency-map.md](../growth-program/competency-map.md) and the gate weeks in [assessment.md](../growth-program/assessment.md) follow the new order.

## How we'll know it works

Run it with the 3–4 learner pilot described in [learning-review.md](learning-review.md) and compare against the current order:

- Stage 1: Gate 0 results, and whether learners can map their own company with an owner signing off.
- Time to a first successful shift, and drop-off after the first shift. This is the problem raised in the first place.
- Hint use per learner falling across the four-level command ladder, which shows support fading as intended.
- First-attempt test scores, and especially delayed transfer results (L4), which measure retention rather than familiarity.
- Where learners say they got lost. Use that to fix the primer, not to add more content.

## Decisions

Approved on 12 December 2026 as recommended.

1. **The new order.** Stage 1 (the company map) first, then the platform, then application reliability; the mesh becomes an elective. *Recommended.* Built as weeks 5–14 and 15–22 instead of the draft's 5–12 and 13–19 (see [Why 28 weeks](#why-28-weeks-not-24)).
2. **Soft or hard gates.** *Recommended: soft*, with "preview anyway" and a short check to skip ahead.
3. **How to teach PAM.** *Recommended:* a vendor-neutral concept (just-in-time, time-boxed, audited access), with GCP Privileged Access Manager as the worked example and Azure PIM noted as an equivalent.
4. **What to build first.** *Recommended:* P1 and P2 together, so the first week a beginner meets is the company map.
