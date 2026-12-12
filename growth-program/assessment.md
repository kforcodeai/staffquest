# Assessment and Program Operations

Measure what someone can do, how independently, in which environment, and whether the skill transfers. Course completion, time spent, badges, and confident explanations are insufficient on their own. The [strategy](strategy.md) governs scope and time; these checks require no new software.

## Baseline

Use week 0 for access, orientation, and a low-stakes baseline. After a brief environment introduction, run a 30-minute browser incident, a 15-minute request-map explanation, and a 30-minute coding task. Reserve roughly 45 minutes for review. The remaining onboarding week supports tool familiarity and a guided first exercise.

Record separate observations for debugging, platform mental model, coding, and communication. Ask for a prediction, useful observation, verification, and admission of uncertainty. No pass/fail label: use results to choose the starting level and pairings. Lack of familiarity with a provider UI should not be mistaken for lack of engineering ability.

## Evidence levels

| Level | Demonstration | Evidence and limit |
|---|---|---|
| L1 · Explain | Describes a mechanism and predicts a simple case | Checked explanation; theory evidence |
| L2 · Practise | Configures, uses, or fixes it with help | Real lab record with assistance declared |
| L3 · Debug | Independently diagnoses and verifies an unfamiliar fault | Unseen real-system lab or incident; documentation allowed under declared rules |
| L4 · Transfer | Repeats independently in a different setting after at least two weeks | Two evidence items, including a delayed transfer task; label lab versus work scope |
| L5 · Sustained ownership | Others rely on repeated operational judgment and follow-through | Multiple reviewed work outcomes over time, handling recurrence/change, and useful knowledge transfer |

L5 is a long-term objective, not a six-month requirement. Teaching one session or writing one runbook does not establish it. L4 in a lab is not permission to operate production independently. Track assistance and environment separately from level. An answered hint in practice is useful learning; a fault-revealing hint prevents that attempt from establishing independent diagnosis.

## Gates

| Gate | Core check | Required evidence |
|---|---|---|
| Week 4 · Gate 0 | Map an unseen company from its artifacts | Its layout, one request and one deploy traced with the identity at each hop, three failures placed with their owners |
| Week 14 · Gate 1 | Unseen platform failure (container, workload, routing, identity or delivery) and signal review | Relevant request, change or identity path, distinguishing observation, justified and bounded change, recovered requests, usable handoff |
| Week 22 · Gate 2 | Unseen application/data failure and focused code review/patch | Correctness invariant, DB/cache/worker evidence, recovery plus regression check |
| Week 28 · Gate 3 | [Connected capstone](labs-and-capstone.md#capstone) and defense | Investigation, mitigation, verification, improvement, ADR, changed constraint |

The gates follow the four stages of the [learning path](roadmap.md). Gate 0 is a reasoning test with no terminal; score it as a reasoning-only task. Gates replace scheduled lab/incident time. Use one main fault; overlapping faults are an advanced extension. Select a comparable alternate when a learner already knows the scenario. Provider checks are useful evidence but do not replace the reasoning review. Give prompt feedback and a different retry after targeted practice; there is no penalty for taking longer than the nominal phase.

## A common rubric

Rate each dimension 0–4: **0** absent or materially incorrect; **1** substantial intervention needed; **2** partly correct with gaps; **3** independently sound for the task; **4** sound under a changed constraint, with clear limits. Use the evidence available at the time, not hindsight.

| Dimension | Weight | Look for |
|---|---:|---|
| Impact and system framing | 15% | Customer effect, scope, relevant request/dependency path |
| Evidence and hypothesis testing | 25% | Distinguishing observations, rejected alternatives, useful uncertainty |
| Mitigation and correctness | 20% | Appropriate scope, side-effect/data implications, a plausible recovery path |
| Verification and regression | 20% | Real customer operation, underlying condition, recovery sustained, relevant checks |
| Communication and collaboration | 10% | Clear handoff, timely updates, escalation when warranted |
| Prevention and trade-offs | 10% | Proportionate improvement, alternative, owner and follow-up |

Weighted score = sum of `weight × rating / 4`, out of 100. Proposed gate threshold: at least 70 overall, at least 3 in evidence, mitigation/correctness, and verification, and no other dimension below 2. Pilot and adjust the threshold against mentor-reviewed examples; it is not a validated psychometric measure.

A critical unapproved destructive action, crossing the exercise's access boundary, or ignoring demonstrated data corruption blocks a pass regardless of points. Intentional destructive actions inside the declared exercise are evaluated against its actual objective. A restart, scale-up, or rollback can be a correct mitigation; do not demand complete root-cause certainty before restoring service. Distinguish mitigation, diagnosis confidence, and durable remediation.

Use a suitable rubric for a reasoning-only task rather than assigning operational points for commands that were never run. A gate result establishes the task's stated scope, not universal expertise.

## Assistance, AI, and review quality

- **Practice:** docs, hints, peers, and AI allowed. Record meaningful help and what the learner can explain afterward.
- **Independent operational check:** normal docs allowed; no fault key or solution-generating help. The mentor may clarify the task without revealing its cause. An assisted attempt can continue as practice.
- **Interview simulation:** match the stated rules of the target interview; do not assume AI is permitted.

The daily notebook checks conceptual recall and records outside work manually. It does not use an AI Judge or certify operational competence. A mentor or peer should review practical evidence where possible. Model-generated feedback, if used separately, is a coaching suggestion rather than pass/fail authority. No new AI grading system is required.

Before using a case for a gate, the mentor should solve it, check alternate valid approaches, and review a weak and a strong sample response against the rubric. Occasionally have two mentors independently score the same attempt, compare material differences, and revise unclear criteria. Keep fault keys outside learner handouts; do not claim this prevents deliberate cheating on learner-controlled machines.

## Retention and adaptive next steps

Review the ledger briefly each week. Choose the next task from the most consequential observed gap that has its prerequisites in place. Keep one retrieval question from an older topic. After 2–4 weeks, use a different context; after 8–12 weeks without use, mark a capability “refresh due” and check it again. Preserve old evidence rather than rewriting history.

Examples: if someone reads traces well but cannot distinguish DNS from TCP failure, assign the networking lab before more distributed tracing. If they solve labs by following hints, repeat a similar mechanism with a different fault. If they are already independent, replace repeated introductory work with a changed constraint or a reviewed work application.

## Game mechanics

Use a recurring fictional company and rotate investigator, commander, and scribe. Offer optional recognition for strong verification, useful disproof, a clear runbook, safe mitigation, and helpful teaching. Make hints normal in practice. Public rankings and raw completion speed are unnecessary.

Once per four-week cycle, an optional team challenge can replace the ordinary lab plus incident slots. It must not add an extra half-day requirement. Learner-authored faults become an extension only after the learner can validate the fault, recovery, reset, and correctness checks.

## Program metrics

| Measure | Why it matters | Interpretation |
|---|---|---|
| Independent success on comparable unseen tasks | Transfer beyond remembered solutions | Keep scope, difficulty, assistance, and setup comparable |
| Quality of hypothesis → observation → decision → verification | Engineering method | Review the artifact; do not count commands |
| Time to a useful observation / verified mitigation | Fluency and response | Use alongside correctness; exclude setup outages and avoid a speed leaderboard |
| Delayed transfer checks passed | Retention | Count attempts and help, not just latest badges |
| Reviewed work improvements with observed outcomes | Job relevance | Distinguish contribution, team effects, and lab-only evidence |
| Setup time, learner effort, mentor effort, drop-off | Sustainability | Reduce friction or scope before building tooling |
| Role-specific mock performance | Interview readiness | Track coding, practical work, design, and communication separately |

Pilot decision: after four weeks, look for stronger independent evidence in at least 3 of 4 learners, typical post-onboarding setup under ten minutes, and mentor effort near two hours per pair weekly. These are initial operating targets, not universal standards. With a small cohort, discuss individual results and missing evidence; do not claim a causal improvement percentage from a tiny sample.

## What a six-month completion statement can say

“Demonstrated independent diagnosis and verification in these lab domains; repeated these capabilities after a delay; contributed these reviewed work artifacts; still needs practice in these areas.”

It cannot honestly say “staff engineer,” “production-ready for every service,” or “will pass Google/OpenAI interviews.” The next ownership scope comes from a service owner's judgment and real follow-through, not the calendar or aggregate score.
