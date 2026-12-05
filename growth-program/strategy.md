# The Production Engineering Apprenticeship

Prepared 5 December 2026 from [your requirements](../growth-platform-engineer.md), the existing StaffQuest materials, topic excerpts from both transcripts, and the resource pages linked below.

**Build a teaching practice around existing resources.** Use the [static daily notebook](../daily-practice/dist/index.html) for lessons, links, short checks, and manual progress. Existing providers supply prepared labs. The repository also includes [Checkout on call](../daily-practice/dist/guides/checkout-lab.html), an isolated Node API and Redis exercise. The website itself opens without a backend.

The hub includes a connected platform explorer, four fictional incident packets, six decision cases, and a sanitized workplace path. Technology choices reflect the relevant tool families: Node.js/NestJS, Kubernetes/Helm, Jenkins/GitHub Actions, Redis, MongoDB/Firestore, Pub/Sub, ClickHouse, Prometheus/OpenTelemetry, Istio, and secret management. It contains no company source, service names, repository paths, infrastructure identifiers, or real incident details. The source shows integration patterns, not proof of live network topology or operational policy. See [the review](../docs/learning-review.md) for changes and limits.

The objective is to become the engineer people turn to when production fails, architecture needs improvement, or a difficult technical decision needs to be made. Six months can establish a strong foundation; staff-level scope, trust, and judgment require sustained work with real systems and other teams. Interview preparation runs throughout, without treating course completion as a hiring prediction.

## 1. The minimum setup

- Pilot with 3–4 learners, one mentor per 2–3 learners, and six protected hours per learner per week.
- Try SadServers and iximiuz Labs, then choose **one primary lab provider** for the cohort's current gaps. Assign specific exercises, not entire catalogs.
- Use one explanation resource per topic: sysdojo for mechanisms, official docs for exact behavior, selected transcript passages for context.
- Copy the [learner ledger](templates/learner-ledger.md) into an existing repository or shared document. Store evidence beside it.
- Reserve one recurring incident session. Start with a four-week pilot before committing to 24 weeks.

An instructor may optionally run the existing OpenTelemetry demo for connected-system practice. Learners do not need to deploy a complete platform before their first exercise. If setup consumes more than 30 minutes, switch to a prepared browser lab and resolve setup separately.

## 2. Priorities and sequence

The first 18 weeks emphasize everyday work: debugging, networks, memory, databases, Redis, APIs, deployment, Kubernetes, identity, and observability. Introduce distributed-systems ideas whenever they explain a real failure, then follow [one service through cloud deployment, data guarantees, capacity, and recovery](roadmap.md#cloud-and-distributed-systems-practicum) in weeks 19–24. AI infrastructure is a later elective.

One of the six weekly hours is explicit coding interview practice. The other five combine practical learning, incidents, design, retrieval, and review. Design discussions and incident explanations also prepare learners for interviews. There is no additional mandatory course homework.

Prioritize a topic by its frequency in our work, the harm caused by misunderstanding it, and the later skills that depend on it. Our actual incidents and technology stack break ties.

| Period | Main outcome | Example proof |
|---|---|---|
| Week 0 | Baseline and access | Trace one request; attempt a small incident; record tool and coding gaps |
| Weeks 1–6 | Locate faults across process, network, telemetry, container, and Kubernetes layers | Resolve an unfamiliar routing/workload failure and show recovered requests |
| Weeks 7–12 | Build and debug reliable application behavior | Diagnose DB pool/Redis problems; test duplicate requests and interrupted workers |
| Weeks 13–18 | Understand delivery and platform operations | Explain egress and identity; operate a safe rollout; verify an alert and runbook |
| Weeks 19–24 | Reason about data, partial failures, capacity, and architecture | Defend an ADR and complete a capstone with unseen conditions |
| Months 7–12 | Earn bounded production ownership and deepen one specialty | Reviewed changes, supervised incident roles, follow-up outcomes, teaching others |

Use the [roadmap](roadmap.md) for weekly topics. The [curriculum](curriculum.md) is a depth menu, not a mandatory reading checklist. Test out through evidence and extend a phase when a gate exposes foundational gaps. Beginners who cannot yet read a small program, use git, write a basic test, and make an HTTP request first get a 2–4 week foundation block in their current stack.

## 3. Teach the company platform through four journeys

Every term must answer: **where does it sit, what does it do, how does it fail, and what evidence distinguishes that failure?**

```mermaid
flowchart LR
  U[User] --> N[DNS and TLS]
  N --> LB[Load balancer / ingress gateway]
  LB --> S[Kubernetes Service]
  S --> P[Pod: application container]
  P --> DB[Postgres: transactions]
  P --> C[Redis: explicitly defined state]
  P --> Q[Queue and workers]
  Q --> A[Analytics / ClickHouse]
  P --> E[Egress policy / NAT where required]
  E --> V[External provider]
  G[Git change] --> CI[GitHub Actions or Jenkins]
  CI --> I[Versioned image in registry]
  I --> D[Deployment with config / Helm]
  D --> P
  P -.-> O[Metrics, logs, traces]
  O --> AL[Grafana alert / responder]
```

This is an illustrative platform, not a deployment checklist. VPC, IAM, secrets, and network policy form surrounding boundaries. A service mesh is an optional layer for service-to-service policy; an application does not need Istio to be well engineered. NAT handles address translation on applicable outbound paths; it is not the inbound load balancer. Real routing varies, so verify the company's actual path.

Repeat four stories: **request → response; commit → running release; signal → alert → responder; transaction → event → analytics.** Expand them using [platform-map.md](platform-map.md), and use [glossary.md](glossary.md) as a lookup. Teach ten terms in one request's context rather than fifty disconnected definitions.

An RSS lesson ends with inspecting process memory and distinguishing it from managed heap and container accounting. A ports lesson ends with identifying a listener. A Secret Manager lesson ends with tracing identity, permission, retrieval, refresh, and rotation. An OLTP/OLAP lesson explains why an analytical query can interfere with customer transactions.

## 4. The repeatable learning loop

**Symptom → prediction → short explanation → experiment → failure → diagnosis → mitigation → verification → teach-back → later transfer.**

Use the [Decision desk](../daily-practice/dist/index.html#decisions) during design or incident review. Ask learners to separate symptoms from causes, challenge their assumptions, and compare at least two feasible choices. Require a stop condition, named owner, verification signal, and explicit customer consequence. Open the expert review after their first attempt and revisit a changed constraint two weeks later. Convert one response into an ADR and bring it to a peer review.

Each mission has one customer-visible problem, one core mechanism, and one useful artifact. A 10–20 minute explanation or simulation leads into an existing hands-on lab. Learners predict behavior before running it, then compare the result with their mental model.

The mentor keeps the fault and checks separate from the learner brief. After mitigation, learners verify correctness and customer behavior, give a two-minute explanation, and answer one interview question on the same mechanism. A different exercise 2–4 weeks later checks transfer; repeating a known solution does not establish independence.

Practice can use hints, documentation, and AI. Record the assistance without penalizing curiosity. Independent checks use declared assistance rules and a short oral defense. An AI conversation, a diagram simulation, a real process lab, and production work establish different kinds of evidence.

## 5. A sustainable weekly rhythm

| Activity | Minutes | Output |
|---|---:|---|
| Learn and predict | 45 | One short resource, retrieval of an earlier idea, a prediction |
| Existing hands-on lab | 90 | One reproducible experiment or verified change |
| Incident and debrief | 60 | About 40 minutes investigating and 20 reviewing evidence and recovery |
| Coding interview practice | 60 | One timed problem, tests, review, and a later retry |
| Design / practical coding / interview explanation | 45 | One focused decision or implementation discussion |
| Evidence and spaced retrieval | 30 | Ledger entry and a different question on an older skill |
| Mentor or peer review | 30 | Verify evidence, choose the next gap, clarify uncertainty |
| **Total** | **360** | **Six hours, including interviews and tracking** |

Every fourth week, a 90-minute mock replaces coding and the mentor slot. Every sixth week, gates replace the ordinary lab and incident. An optional 150-minute team challenge replaces those same two slots. Do not quietly turn the schedule into ten hours with extra courses and events.

## 6. Resource choices

Pages checked 5 December 2026. Trial exact exercises and access before assigning them; catalogs change. These are complementary roles, not claims that a provider alone establishes competence.

| Resource | Program use | Boundary |
|---|---|---|
| [sysdojo / learnsystem.design playground](https://learnsystem.design/playground/) | Predictions about retries, pools, cache eviction, tracing, delivery semantics, SLOs | Its current catalog describes seeded simulations of these mechanisms. Use for intuition before a real lab. |
| [Fanout system design](https://fanout.sh/system/overview) | Selected APIs, SQL, caching, async work, reliability, and later coordination lessons | An optional reading spine; its index distinguishes public lessons from protected Pro material. Do not require finishing the whole course. |
| [Designed to Scale](https://designed-to-scale.vercel.app/) | Optional animated explanation when another visual model helps | Its landing page describes a step-through animated course. Full interactive coverage could not be verified here; trial before depending on it. |
| [SadServers](https://sadservers.com/faq) | Short incident practice on real Linux VMs, chosen by topic and difficulty | Access differs by scenario and plan. Automated scenario completion does not assess the whole incident response. |
| [iximiuz Labs](https://labs.iximiuz.com/) | Prepared Linux, networking, Docker, and Kubernetes challenges | Use existing environments rather than maintaining our own lab infrastructure. |
| [OpenTelemetry demo](https://opentelemetry.io/docs/demo/) and [failure flags](https://opentelemetry.io/docs/demo/feature-flags/) | Optional connected-system practice: requests, dependencies, telemetry, recovery | Reuse the app after the basics. Pin a release and preflight selected faults. |
| [Google SRE Workbook](https://sre.google/workbook/table-of-contents/) | Relevant sections on SLOs, alerts, incidents, overload, releases, and postmortems | One section tied to a concrete exercise, not a prerequisite to starting. |
| [AWS: retries, backoff, jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) | Explain bounded retries and resource exhaustion during dependency failures | Read when a retry exercise creates a concrete question. |
| [Gossip Glomers](https://fly.io/dist-sys/) | Later distributed-system correctness and failure-injection practice | Start with echo and IDs; advanced broadcast/log tasks require additional time. |
| Local [senior/staff transcript](../video-transcript-senior-staff.md) and [post-deployment transcript](../video-transcript-post-deployment.md) | Searchable explanation bank: operations, schema changes, caching, resilience, deployment | Topic excerpts were reviewed, not every assertion. Check transcription errors and context-free numerical claims against official docs or measurements. |
| [StaffQuest daily notebook](../daily-practice/dist/index.html) | Daily prompts, resource links, recall checks, notes, progress, backup/restore | Plain static files; outside work is recorded manually. Quizzes are conceptual practice, not automated certification. |

For a mission, give the learner **one primary explanation and one lab**. The broader resource list is for the mentor. Choose either Fanout or sysdojo as the reading spine after a small trial; do not assign both end to end.

## 7. Make it enjoyable without confusing points with competence

Use a recurring fictional company: this week's cache decision becomes next week's origin-load incident. Rotate investigator, commander, and scribe. Recognize the best falsified hypothesis, safest useful mitigation, clearest handoff, strongest verification, and most helpful teaching.

After core checks, let learners design fault variants for peers. Keep practice low stakes and allow retries. Avoid public speed rankings: guessing a restart and restoring a green dashboard should not outrank understanding impact and checking correctness. Setup delays do not count against investigation time.

Use five evidence levels: explain; practise with help; debug an unfamiliar lab independently; repeat in a different setting after a delay; demonstrate sustained operational ownership. Record scope, assistance, environment, reviewer, and recency. A simulation never silently becomes a production ownership credential. See [assessment.md](assessment.md).

## 8. Use, create, and defer

| Use now | Create now | Defer |
|---|---|---|
| Browser labs, official docs, the static notebook, optional existing demo | Focused assignments, learning notes, mentor checks when available, sanitized incident briefs, an interview story bank | Backend, embedded terminal, cloud accounts per learner, provisioning, container runner, grading service, integrations |

The earlier [adaptive app plan](../staffquest-adaptive-game-plan.md) prioritizes design conversations. **This apprenticeship prioritizes production engineering.** Reuse its teaching and feedback ideas without inheriting its allocation or future product work. The [runnable lab plan](../runnable-lab-plan.md) is a source of optional experiments, not a build backlog.

The daily notebook opens without installing dependencies. Progress stays in the browser, with export/import for backup and device changes. If the demo is too heavy or a scenario is unavailable, substitute another existing lab; do not turn the problem into a platform project.

## 9. Launch in four weeks

Before week 1, preflight the local checkout lab or its browser fallback, select one exercise each for weeks 2–4, prepare alternate faults, and copy the ledger. A mentor records the environment and preflights each exercise. Budget roughly 3–4 hours of one-time preparation; change exercises if preparation starts growing into infrastructure work.

| Week | Learner experience | Mentor checks |
|---|---|---|
| 1 | Baseline; Checkout on call with a mentor or a browser process lab; map one request | Can learners start quickly? What prerequisite is missing? |
| 2 | DNS/TCP/TLS investigation; explain ingress and egress | Do observations actually distinguish the proposed causes? |
| 3 | Trace a slow request; propose an actionable alert | Can the learner connect a user symptom to a specific dependency? |
| 4 | Container/resource exercise; revisit a week-1/2 skill on a different fault | Has independent evidence improved on a comparable task? |

Allow a mentor about two hours weekly for a pair: a shared drill/review, preparation, and short individual checks. Record actual effort. Start with free access; buy a subscription only when selected exercises show enough value to remove substantial friction. No cloud deployment is required. For optional cloud work, budget alerts are notifications, not spending caps.

Continue if at least 3 of 4 pilot learners show stronger evidence on a comparable unseen check without critical correctness or safety failures, typical setup falls below ten minutes after onboarding, and mentor effort fits the allocation. These are proposed pilot decisions, not validated educational benchmarks. With a small cohort, inspect individual evidence rather than claiming statistical proof. If results disappoint, simplify or extend foundations before adding tooling.

## 10. What success looks like

At six weeks: explain request routing, choose useful tools, and isolate a basic unfamiliar failure. At twelve: reason about duplicate work, bounded resources, DB/Redis failures, and verify an application fix. At eighteen: connect delivery, identity, networking, telemetry, and incident response. At twenty-four: diagnose, improve, and defend a connected system under a changed constraint.

In months 7–12, service owners can authorize progressively broader responsibilities after reviewing actual evidence and escalation plans. A learner without production access can keep advancing in labs and peer-owned projects; record that scope honestly. AI systems then become an elective built on durable execution, isolation, scheduling, observability, and capacity fundamentals.

The final portfolio is small and useful: a reviewed platform map, several verified incident records, a tested code change, an alert/runbook exercise, a capacity report, two ADRs, and an interview story bank. Quality and repeatability matter more than artifact counts.
