# StaffQuest review and improvement plan

Reviewed 5 December 2026. Intended learner: a junior engineer building toward dependable service ownership and stronger technical interviews. Budget: 5–7 hours per week, with six hours as the default. Technology context is sanitized; no internal code, paths, service names, cloud identifiers, or incidents are included.

## What to retain

The active daily hub already has a useful 24-week sequence, 120 short missions, 48 explained recall questions, first-answer history, notes, and browser-local backups. It starts with production debugging and delays deeper coordination and architecture topics. Keep the dependency-free delivery: a learner should start before provisioning a platform. The old React/server source is inactive according to the repository README; this review targets the static daily hub rather than reviving it.

## Gaps and implemented changes

| Gap | Resulting change | Limit |
|---|---|---|
| Terminology and platform stages are spread across lessons and guides | Four clickable journeys: request, release, signal, event; 13 stops and contextual term lookup | An illustrative model, not a discovered live topology |
| Short quizzes alone offer little practice choosing between competing failure explanations | Four fictional evidence packets with inspection requirements, diagnosis/mitigation/verification decisions, preserved first choices, hints, and written debriefs | A simulation cannot establish executed operational skill |
| Generic database material overemphasizes Postgres relative to the relevant application stack | MongoDB pool/query behavior and Firestore transaction semantics are explicit; SQL stays a comparison | Engine-specific behavior must be checked against the actual version/configuration |
| Workplace transfer is mostly left to the learner | Every week has a tool focus, concrete tasks, evidence artifact, interview prompt, and mentor-created variant | Work is performed in authorized labs/development environments and recorded manually |
| Completion and readiness can look similar | Four observed practical gates and separate evidence stages; delayed-variant reminders after seven days | Review status is self-reported, not authenticated or automatically graded |
| New learning surfaces need durable personal records | A combined backup includes daily notes, incident history, and workplace evidence; legacy daily-only backups remain supported | Browser-local, single-user storage; export/import is the device migration path |

## Teaching design

Use **symptom → prediction → mechanism → experiment → diagnosis → mitigation → verification → explanation → delayed transfer**. Start with a worked example, move to a guided packet, then a real lab, and finally an unfamiliar observed fault. Fade hints across those stages. Ask learners to predict before revealing evidence and to state what would disprove their hypothesis.

Give each week one primary explanation and one real exercise. Rotate investigator, incident lead, and scribe. Recognize disproved hypotheses, clear handoffs, useful tests, and verified recovery. Learners can invent fault variants after they can explain the mechanism. Avoid speed rankings and large reading backlogs.

The six-hour budget is 45 minutes learning, 90 practical lab/coding, 60 incident/debrief, 60 coding interview, 45 design/teach-back, 30 retrieval, and 30 mentor/peer review. Daily mission estimates total five hours; retrieval and review use the remaining hour. Gate sessions replace ordinary lab/incident sessions. A 90-minute mock every fourth week replaces coding and mentor review.

## Sequence and assessment

Weeks 1–6 cover investigation, protocol stages, telemetry, containers, and Kubernetes serving/routing. Weeks 7–12 cover API contracts, ambiguity/idempotency, database waits, Redis, workers, and measured capacity. Weeks 13–18 connect networking, mesh policy, CI/artifacts, release safety, identity/secrets, and incident operations. Weeks 19–24 deepen analytics flow, consistency, coordination, capacity/recovery, architecture decisions, and an integrated capstone.

At weeks 6, 12, 18, and 24, an observer introduces a fault the learner has not memorized. Score impact framing, distinguishing investigation, scoped mitigation, correctness/recovery verification, and explanation separately: 0 not observed/unsafe, 1 substantial help, 2 independent in the declared scope, 3 delayed transfer under a changed constraint. Pass when every dimension is at least 2 and no critical scope/correctness failure remains. Record environment, help, reviewer alias, and recency. These are proposed program rules, not externally validated certification thresholds.

Interview preparation runs throughout: timed coding with tests, debugging explanation, quantitative system design, and truthful ownership/collaboration stories. Use target-role requirements when applying. Six months can establish a strong foundation; staff-level judgment and major-company hiring outcomes require evidence beyond completing this curriculum.

For an active application cycle, add a 6–8 week focused preparation phase within the same weekly budget: three hours of coding and review, 90 minutes of system-design mocks, one hour of debugging/domain practice, and 30 minutes of behavioral story practice. Replace normal lessons during this phase. Use unseen tasks and feedback to determine readiness: working code with edge-case tests and clear complexity, a design defended against failure/capacity changes, and specific honest accounts of ownership and collaboration. Adjust the mix to the role and observed gaps rather than treating a completed syllabus as interview readiness.

## Use the external resources selectively

[Fanout](https://fanout.sh/system/overview) is a useful optional reading index; its public index distinguishes curated free material from protected content. [Designed to Scale](https://designed-to-scale.vercel.app/) describes animated step-through explanations, but its full interactive coverage was not verified. [learnsystem.design](https://learnsystem.design/) was inaccessible to the research fetch during this review, so exact exercises should be trialed before assignment. Keep these external links rather than assuming embedding is permitted or technically supported.

Use prepared Linux/Kubernetes labs from the existing resource list for execution. The local packets remove setup friction for learning the method; they do not replace operating real processes. Official references anchor the mechanisms: [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/), [Node process memory](https://nodejs.org/api/process.html#processmemoryusage), [Redis eviction](https://redis.io/docs/latest/develop/reference/eviction/), [Cloud NAT](https://cloud.google.com/nat/docs/overview), [Pub/Sub guarantees](https://cloud.google.com/pubsub/docs/exactly-once-delivery), [MongoDB pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/), [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), and [Istio traffic policy](https://istio.io/latest/docs/concepts/traffic-management/). Pin lesson behavior to the versions actually in use.

## Pilot and next work

Pilot with 3–4 learners and roughly one mentor per pair. Before kickoff, preflight four real exercises and backup/restore. Track setup time, mentor effort, help used, and performance on changed faults. After four weeks, continue if the evidence improves and the workload fits; otherwise narrow the weekly scope and strengthen prerequisites.

Add more packets only for demonstrated learner gaps. A useful next set is pool starvation, silent telemetry failure, incompatible schema rollback, and analytics freshness. Defer multi-user accounts, automatic cloud labs, AI grading, and integrations until the teaching pilot demonstrates a need. No internal source or production access is needed to distribute this sanitized material.
