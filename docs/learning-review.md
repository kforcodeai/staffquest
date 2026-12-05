# StaffQuest review and improvement plan

Reviewed 5 December 2026. The aim is to build engineers people turn to when a production system fails, an architecture needs improvement, or a difficult technical decision needs a clear owner. Start with the everyday work and build toward broader ownership through repeated practice.

## What changed

| Finding | Improvement | Evidence it produces |
|---|---|---|
| The 24-week notebook already covers the right topics, with 120 missions, 48 recall questions, four platform journeys, and four fictional incident packets. Most execution depends on outside labs. | **Checkout on call** supplies a small, runnable Node API with an isolated Redis instance, two injected faults, correlated logs, and a replay check. | A baseline, distinguishing observation, scoped change, and verified customer operation. Save the trace of decisions and the assistance used. |
| Multiple-choice packets teach evidence selection. Staff-level decisions often have several credible approaches. | **Decision desk** adds six open-ended cases covering checkout retries, Redis, schema rollback, degraded telemetry, cloud egress, and regional failover. | The learner records impact/evidence, a decision, an alternative, and verification before seeing the expert analysis. A changed constraint opens 14 days later. |
| Several program surfaces used different practical-gate rubrics. | Use the six-dimension [assessment rubric](../growth-program/assessment.md) in the website and mentor guide. | A consistent, observed bar for investigation, mitigation, verification, customer impact, communication, and prevention. |
| Cloud content named useful concepts but lacked a clear line from deployment to recovery. | The [roadmap](../growth-program/roadmap.md#cloud-and-distributed-systems-practicum) now follows an existing service through network and identity boundaries, data guarantees, capacity, cost, and a recovery drill. | A cloud path diagram, measured capacity or recovery evidence, reviewed infrastructure change, and an ADR. |
| Interview advice was scattered across daily notes and guides. | Link the interview guide from everyday practice and connect decision reviews to interviews. Add official employer guides and a 6–8 week application sprint within the same budget. | Code and tests, a debugging walkthrough, a defended system design, and truthful ownership stories tied to a role. |

Keep the static website as the entry point. It opens directly in a browser. The local lab is a separate download for macOS, Linux, or WSL with Node.js and Redis. Use a prepared browser lab for learners who cannot run it locally. The four existing incident packets remain quick preparation for the real exercises.

## Teach judgment in the work

For every exercise, ask for the customer impact, a causal model, two hypotheses, the test that separates them, a scoped change, and a verification step that covers correctness. Ask what evidence would change the plan. Record whether the learner used documentation, a peer, or AI. Review the first attempt, then ask the learner to apply the same reasoning to an unfamiliar constraint.

Inspect a real redacted artifact in every weekly review. Rotate investigator, incident lead, and scribe. Recognize a useful disproof, a safe recovery, or a handoff another person can use. Challenge an ADR by stating an assumption, quantifying its downside, and proposing a test or a lower-complexity alternative. For migrations, identify the point after which rollback becomes unsafe and who owns reconciliation.

Six hours per week includes learning, a real lab, incident practice, coding, design, retrieval, and review. Every fourth week, use a mock in place of coding and the mentor slot. At weeks 6, 12, 18, and 24, use the lab and incident slots for an unseen practical gate. The proposed threshold is at least 70/100, 3/4 in evidence, mitigation, and verification, at least 2/4 elsewhere, and no critical scope or correctness failure.

## Four-week pilot

| Week | Practice | Evidence to review |
|---|---|---|
| 1 | Establish a baseline, then run Checkout on call with a mentor or use a prepared Linux process lab. | An impact statement, a hypothesis that could be disproved, one successful recovery check. |
| 2 | Investigate a DNS/TCP/TLS failure from the failing client. | A protocol-stage distinction supported by timing or direct client evidence. |
| 3 | Follow a slow request and design an alert for the affected customer operation. | A critical-path span, supporting signal, and proposed owner/action. |
| 4 | Diagnose a container fault, then revisit an earlier mechanism in a changed setting. | A repeatable observation and verified recovery with less help. |

Run the pilot with 3–4 learners and about one mentor per pair. Preflight one exercise per week and rehearse backup/restore. At the end, compare unseen-task results, help required, setup time, and mentor effort. Review individual artifacts before adding more lessons. The [strategy](../growth-program/strategy.md) defines initial pilot targets.

## External resources and boundaries

Use sysdojo to make a prediction, change one input, and explain the result. Start with [cache eviction](https://learnsystem.design/playground/cache-eviction/), [retries and circuit breakers](https://learnsystem.design/playground/retries-and-breakers/), or [idempotency and the outbox](https://learnsystem.design/playground/idempotent-outbox/). Use [Fanout](https://fanout.sh/system/overview) for focused reading on APIs, reliability, and later coordination. Use [Designed to Scale](https://designed-to-scale.vercel.app/) for step-through diagrams. Links open the provider's site. Check the exact lesson and access before assigning it. Use the [OpenTelemetry demo](https://opentelemetry.io/docs/demo/feature-flags/) for integration, and prepared Kubernetes/Linux labs when learners need real execution.

Progress is stored in the learner's browser. The combined backup includes decision records, incident debriefs, daily notes, and workplace evidence. A submitted decision is a reasoning artifact. A practical gate requires a reviewer and an actual system exercise. Continued supervised service ownership is the path from the program to staff-level scope.
