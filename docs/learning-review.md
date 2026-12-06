# StaffQuest review and improvement plan

Reviewed 5 December 2026. The aim is to build engineers people turn to when a production system fails, an architecture needs improvement, or a difficult technical decision needs a clear owner. Start with the everyday work and build toward broader ownership through repeated practice.

## Service journey

The topic coverage was broad, but daily lessons, exercises, staff reasoning and interview practice had separate entry points. A learner had to assemble the practical sequence and decide what evidence to keep. The [service journey](../daily-practice/dist/index.html#service) now follows a single fictional checkout service for ten chapters. Each chapter starts with a customer situation and prediction, shows the mechanism, points to an exercise, and names a reviewable artifact. Field-guide weeks link back to relevant chapters. Recorded decisions advance journey progress through the existing notebook.

Production engineering comes first. The cloud chapters carry forward the same data path, queue constraints and customer promises into zone loss, spare capacity, restore and handoff. The [growth plan](../daily-practice/dist/index.html#coverage) maps the twelve source sections to the relevant lessons, while the [lab playbook](../daily-practice/dist/guides/lab-playbook.html) translates all twenty laboratory ideas into a concrete change and measurement.

The [rollout simulator](../daily-practice/dist/index.html#rollout) gives learners a five-minute version-level replay and checks evidence review before revealing the result. The [local Kubernetes lab](../daily-practice/dist/guides/runtime-lab.html) uses real process exits, probes, endpoints and a client request. Five new open-ended cases add runtime diagnosis, a customer-facing SLI, zone loss, a timed interview and an elective on operating a support assistant. Reuse the same artifacts for a practical gate, a peer handoff and a mock interview.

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

## Production curriculum coverage

The prior notebook offered useful recall and daily notes, but learners had to find the relevant mechanism, failure reference and exercise independently. Week 24 also reused the week 23 curriculum anchor. The new [field guide](../daily-practice/dist/index.html#field) gives every week its own situation, causal diagram, prediction, practice task, evidence target and contextual links. A short brief is the starting point. Use full modules and labs for the depth and repeat work.

| Growth guide section | Where it is practised in StaffQuest |
|---|---|
| 1. Primary objective | [Roadmap](../daily-practice/dist/index.html#roadmap) starts with investigation, builds application and platform ownership, then deepens cloud and distributed systems in weeks 19–24. [Service ownership](../daily-practice/dist/guides/ownership.html) brings the work together. |
| 2. Everyday debugging | Weeks [1–3](../daily-practice/dist/index.html#field-01), [5–6](../daily-practice/dist/index.html#field-05), [8–12](../daily-practice/dist/index.html#field-08), [13–14](../daily-practice/dist/index.html#field-13) and [19–21](../daily-practice/dist/index.html#field-19) connect 44 failure guides and seven [interactive incident packets](../daily-practice/dist/index.html#drills). |
| 3. Production application practices | Weeks [7–12](../daily-practice/dist/index.html#field-07), [15–17](../daily-practice/dist/index.html#field-15) and [21](../daily-practice/dist/index.html#field-21) cover API contracts, resilience, data semantics, change safety, isolation, testing and operator behavior. The [pattern workbench](../daily-practice/dist/guides/pattern-workbench.html) adds implementation, alternatives, cost and failure experiments. |
| 4. Platform and infrastructure fundamentals | Weeks [1–6](../daily-practice/dist/index.html#field-01), [13–14](../daily-practice/dist/index.html#field-13), [17](../daily-practice/dist/index.html#field-17) and [22](../daily-practice/dist/index.html#field-22) span runtime mechanics, networking, containers, Kubernetes, cloud identity and recovery. [Cloud equivalents](../daily-practice/dist/guides/glossary.html#cloud-services-gcp-aws-and-azure-equivalents) compare GCP, AWS and Azure. |
| 5. Releases and CI/CD | Weeks [15–16](../daily-practice/dist/index.html#field-15) follow a change through PR, CI, tested artifact, Terraform or GitOps, Kubernetes rollout and customer verification. |
| 6. Observability and SRE | Weeks [3](../daily-practice/dist/index.html#field-03), [12](../daily-practice/dist/index.html#field-12) and [18](../daily-practice/dist/index.html#field-18) connect telemetry and profiling to SLOs, actionable alerts, incident leadership and prevention. |
| 7. Data infrastructure | Weeks [9–11](../daily-practice/dist/index.html#field-09) and [19–21](../daily-practice/dist/index.html#field-19) connect transactional, cache, streaming and analytical storage by latency, consistency, cost and recovery. |
| 8. Whole-platform flows | [System map](../daily-practice/dist/index.html#system) links request, release, telemetry and event journeys to [ten operational flows](../daily-practice/dist/guides/platform-map.html#ten-operational-flows). |
| 9. Distributed systems and judgment | Weeks [19–24](../daily-practice/dist/index.html#field-19) apply consistency, coordination, capacity and recovery through the [cloud practicum](../daily-practice/dist/guides/cloud-practicum.html) and the Decision Desk. All 12 “when should we…?” questions have a [judgment call](../daily-practice/dist/index.html#mindset) with a context where the fashionable answer loses: scaling, queues, monoliths, caching, sync/async, sharding, build vs buy, Kubernetes, service mesh, optimise vs capacity, unknown dependencies, and premature optimisation. |
| 10. Practice methodology | The weekly loop uses prediction, mechanism, experiment, mitigation, verification and transfer. The [toolbox](../daily-practice/dist/guides/toolbox.html) connects a tool and its limits to the question it can answer. |
| 11. Production engineering labs | Run [Checkout on call](../daily-practice/dist/guides/checkout-lab.html) and the [order worker](../daily-practice/dist/guides/order-worker.html) locally. Use prepared platforms for Kubernetes, cloud and unfamiliar faults. The [capstone](../daily-practice/dist/guides/ownership.html) requires a reviewed change, release proof, incident response and a handoff. |
| 12. Staff-level mindset | The [Staff Mindset Gym](../daily-practice/dist/index.html#mindset) has one rep for each of the 18 listed skills (see below). [Decision Desk](../daily-practice/dist/index.html#decisions) asks for impact, evidence, a plan, a credible alternative and verification before review. Cases include product sequencing, architecture simplicity and constructive review, migration safety, data freshness, and incident leadership. The [checkout mock](../daily-practice/dist/guides/interview-prep.html#checkout-mock) transfers these skills to coding, diagnosis, design and collaboration. |

Lab execution uses synthetic data. Simulations build reasoning evidence, while the observed practical gates require an actual system exercise and reviewer. The local worker models the external effect in a separate SQLite database, so the learner can prove the two durable boundaries without a broker or cloud account. The cloud practicum uses a prepared environment for actual deployment and recovery.

## Staff Mindset Gym (added 5 December 2026)

**Finding.** The technical topics in the growth guide were almost fully covered. A scripted check matched 391 of 407 concepts in the app, and most misses were spelling differences. Section 12 was different. The skill the program cares most about appeared only implicitly, inside open-text decision cases. There was no deliberate practice for premortems, back-of-envelope estimates, design-doc review, reversibility or prioritisation. Section 9’s “when should we…?” questions were not taught directly. The site was also text-heavy, with no diagrams and no sense of progress.

**Change.** A new **Staff mindset** section (`#mindset`) with 30 short reps:

- **18 mindset reps**, one per Section 12 skill, grouped into *See clearly*, *Decide well* and *Lead & communicate*.
- **12 judgment calls**, one per Section 9 question.

Each rep follows the same pattern:

1. **The move**: one sentence.
2. **A diagram**: a causal chain, flow, loop, 2×2 or bar comparison.
3. **Junior vs staff**: how each one sounds.
4. **Questions staff engineers ask.**
5. **A realistic scenario** (GCP/GKE, NestJS, Redis, Pub/Sub, Postgres, agent runtimes) where several options are technically valid.

The learner must commit before the analysis opens. That means a choice or arrangement, written reasoning, and confidence for choice drills. The reveal shows cost, complexity and risk for every option, the strongest call *for this context*, what would flip the answer, an interview transfer note, and links to the related field-guide weeks.

| Format | Skills practised |
|---|---|
| Make the call (choose + justify + confidence) | First principles, incomplete information, second-order effects, trade-offs, complexity, constructive challenge, 11 judgment calls |
| Sort it | Diagnostic questions, symptom vs amplifier vs root cause, failure patterns, one-way vs two-way doors |
| Review the doc (flag lines + write a comment) | Hidden assumptions, ADR review, design-doc review, operability/launch readiness |
| Prioritise (order a list) | Business-impact backlog, incident command sequence, expand/contract migration |
| Estimate (number + working) | Cache miss-rate maths, Little’s Law capacity before architecture |

**Pedagogy.** The design uses retrieval and commitment before feedback, contrasting cases (junior vs staff), worked examples after an attempt, and varied formats to avoid recognition-only learning. Calibration tracking (confidence vs outcome) teaches honest uncertainty. Retries are allowed, but the first attempt is kept. The “what would flip it” note is the transfer test. It shows that the answer depends on context, not on a pattern.

**Stitching.** Today shows one *staff rep* matched to the current week. Every field-guide week lists its related reps, and every rep links back to its weeks. Every daily lesson and field-guide week now has a “system behind the symptom” SVG diagram.

**Momentum.** Progress shows a practice rank (Intern → Principal) computed from XP, a daily streak, and 14 badges. XP sources: missions 20, first-try recall 5, incident packets 40, decisions 50, mindset reps 30–50. Ranks count reps only. They are not a job level and don’t replace reviewed work. The page says so.

**Data.** Mindset attempts are stored in `staffquest.mindset.v1`, included in the combined backup (`mindset` key, optional so older backups still import), validated strictly on import, and added to the learning journal. Tests: `daily-practice/mindset.test.mjs`.

## Engagement review: on-call simulator, daily loop and theme (5 December 2026, evening)

**Findings.**

1. The content was broad and accurate, but practice stopped at reading and choosing. Learners never typed a command or read raw `kubectl`, `redis-cli` or `psql` output inside the app. Those are the moments that build on-call instinct.
2. Ten flat navigation items and two competing heroes on Today left no single obvious next step.
3. The visual design was clean but generic, with nothing that felt like the work itself.
4. Interview transfer was present but separate from practice.

**Changes.**

| Problem | Change | What the learner now produces |
|---|---|---|
| No hands-on terminal practice in the app | **On-call simulator** (`#oncall`): 8 shifts (2 starter, 3 core, 3 advanced) with a terminal that matches real commands and returns realistic output. Commands cost simulated minutes while a customer-impact counter runs. A disk-full countdown turns into impact if ignored. | A timeline of commands, a mitigation time against par, a root-cause pick, a prevention pick and a written status update |
| Juniors reach for actions that feel productive | Each shift has tempting moves with modelled second-order effects: `FLUSHALL` (thundering herd), `DEL` on a 1.3 GB key (blocks Redis), scaling into pool starvation or shared NAT ports, `seek` to now (irreversible data loss), dropping another team's replication slot without its owner, restarting a leak | A safety score, and a review that names the trap |
| Experts' order of moves is invisible | The review sets the learner's timeline beside the expert path (highlighting steps they also ran), then shows the mechanism, the trap, the staff move, the expert's status update and the interview angle | A comparison the learner can discuss with a mentor |
| No clear daily path | **Today loop**: daily mission (45 min), staff rep (8 min), on-call shift (15 min), each with status and XP. A dismissible welcome explains the loop. Grouped navigation: Practice, Your path, Reference | One obvious next action |
| Generic look | **Night shift** (dark, default) and **Day shift** (light) themes built on design tokens. Diagrams take colours from the same tokens. The 17 guide pages share the theme and toggle | — |
| Field guide and simulator disconnected | Each field-guide week lists the shifts that use its mechanism. Every shift links back to its weeks. The field manual lists the simulator | — |

**Scoring.** Each shift is scored out of 100:

- mitigation speed against par: 30, with partial credit for stopgaps
- correct root cause: 25
- verified recovery after mitigation: 10
- safe actions: 15, minus 8 per harmful move, and zero for data loss
- clues found: 10
- prevention: 10
- hints: −4 each, capped at −12

Three stars at 85 or more. XP is 40 + 0.8 × score. As elsewhere in the app, the first attempt is kept and retries are practice. A data-loss "mitigation" earns no mitigation or verification credit.

**Pedagogy.**

- **Prediction before action.** An optional first hypothesis is shown beside the terminal.
- **Desirable difficulty.** Typing commands, with suggestions available but not automatic.
- **Immediate, mechanism-level feedback.** Teaching notes appear in the output.
- **Contrasting cases.** Your path and the expert path side by side.
- **Transfer.** Field-guide links and an interview angle in every review.
- **Personal runbook.** The toolbelt collects every command that gave signal, with what it tells you.

**Accuracy notes.** Outputs follow real tool formats, trimmed for teaching. The mechanics are standard and checkable:

- exit code 137 means SIGKILL from the cgroup OOM killer
- Redis executes commands on one thread, and `UNLINK` frees memory lazily
- node-postgres raises "timeout exceeded when trying to connect" on pool waits
- Pub/Sub redelivers unacked messages until a dead-letter policy caps attempts
- `seek` to a time acknowledges everything before it
- Cloud NAT defaults to 64 ports per VM with a 120 s TCP TIME_WAIT
- Node 19+ enables keep-alive by default
- logical replication slots retain WAL until confirmed
- Cloud SQL storage can grow but not shrink

The company, services and incidents are fictional.

**Boundaries.** A simulated shift trains the sequence and the judgment. It does not replace shadowing a real rotation, running the local labs, or a reviewed incident. Progress, records and backups stay in the browser. The combined backup gains an optional `oncall` key, so older backups still import and tampered records are rejected.

**Deployment.** `vercel.json` serves `daily-practice/dist` with a strict CSP (`script-src 'self'`, no inline scripts or handlers), `nosniff`, `frame-ancestors 'none'` and a restrictive Permissions-Policy. `.vercelignore` limits the upload to the hub.

**Next, if the pilot supports it.**

1. Add a mentor mode that exports a shift timeline for review.
2. Add shifts for TLS/cert-manager expiry, DNS (ndots) amplification, HPA flapping and a cross-region failover with a stale replica.
3. Add a timed "interview mode" that replays a shift as a 30-minute debugging interview with spoken-style prompts.

## Real-world skills, a clearer Today and a new theme (6 December 2026)

**Findings.**

1. Practice covered incidents and judgment well, but not the two things engineers do most often on a normal working day: reviewing code and reading dashboards. Most incidents ship through a pull request that looked fine, and most on-call decisions start from a few panels, not a terminal.
2. Today stacked six blocks (welcome, three loop cards, a second hero for the same mission, a lab callout, the workspace and four sidebar cards), so the next step was not obvious.
3. The indigo theme was clean but generic. It did not feel like the work, and status colours competed with the brand colour.
4. Learners could not see how practice maps to a real job or to interview loops.

**Changes.**

| Problem | Change | What the learner now produces |
|---|---|---|
| No code-review practice | **Review queue** (`#review`): ten realistic pull requests (NestJS, SQL migrations, Kubernetes YAML, Terraform, Pub/Sub, an LLM feature, request logging). Each hides blocker, major or minor issues and one or more decoys. One PR is good and should be approved with a non-blocking question. | Flagged lines, a verdict and the review comment they would post, then a comparison with a staff engineer’s comments, the incident each issue would cause, the fix, the interview angle and a task to try at work |
| No dashboard reading | **Read the graph** (`#signals`): twelve two-minute rounds with simulated panels for real failure shapes (OOM sawtooth, deploy step, tail without CPU, cold cache, stuck queue, metastable retries, disk runway, seasonal false alarm, CFS throttling, one bad pod, NAT port exhaustion, burn rate). Option order is shuffled per round. | A first answer and its time, then the highlighted tell, the next query to run and the common misread |
| No link from practice to the job | **Job readiness** (`#ready`): twelve responsibilities (triage, containers, dashboards, code review, safe changes, dependency safety, data systems, cloud basics, incident leadership, decisions, capacity, AI features), each with its reps, the interview loops it feeds and one way to prove it on a real system | A visible map of what they could own on Monday, and the real-world evidence still missing |
| Too many competing blocks on Today | A header with a daily meter (n/4, streak, rank, readiness), a **four-step loop** (warm-up graph, mission, staff rep, then an on-call page or a PR review on alternating days) with exactly one *Up next*, the mission header inside its card, and side quests below | One obvious next action |
| Generic look | **Control room** theme (graphite, pager amber, signal green/red, dot grid) and a warm **field notebook** Day shift. Self-hosted Space Grotesk, Inter and JetBrains Mono (SIL OFL, in `fonts/`). Text on the accent uses its own token, so contrast holds in both themes | — |
| Shift coverage | Three new on-call shifts (see the README) | — |

**Scoring.** A review scores 100: issues caught, weighted by severity (blocker 3, major 2, minor 1), 60 points; the verdict 20 (6 for “comment” when changes were needed); precision 20, minus 8 per decoy and 3 per unrelated line flagged. A flag within two lines of an issue counts toward it. Three stars at 85. XP is 30 + 0.5 × score. A graph read earns 10 XP, plus 10 if the first answer is right, plus 5 if it is right within 30 seconds. First attempts are kept; retries are practice.

**Charts.** The graph panels follow the dataviz method: 2 px lines, hairline grids, a legend for two or more series plus end labels where they do not collide, a crosshair tooltip, a data table under every panel, a text alternative on every SVG, and a “simulated data” note. The series palette (blue, orange, aqua) passed the palette validator in both modes against the real chart surfaces. Light mode is below 3:1 for two hues, so visible labels and the table are required, and present. Panels inside the dark heroes keep dark tokens in both themes.

**Accuracy notes.** The mechanics are standard and checkable:

- a plain `CREATE INDEX` blocks writes, and `CONCURRENTLY` avoids that
- a constant column default has been metadata-only since Postgres 11
- under `volatile-lru`, only keys with a TTL are evictable
- `KEYS` is O(N) on a single-threaded server
- acking a Pub/Sub message before processing gives at-most-once delivery
- liveness probes that check dependencies restart every pod together
- a V8 old-space size above the container limit ends in an OOM kill (exit 137)
- a `replicas` field fights an HPA when the manifest is re-applied
- Cloud SQL deletes automated backups with the instance by default
- multi-window burn-rate alerts page at about 14.4× over an hour and 6× over six hours
- CFS quotas are enforced per 100 ms period
- Cloud NAT ports are allocated per VM and limit concurrent connections to the same destination

The code and companies are fictional.

**Boundaries.** A review rep trains the reading. It does not replace reviewing real pull requests with a senior engineer who can tell you which comments mattered. Each PR ends with a concrete task to do at work, and each readiness item with a “prove it for real” step for that reason.

## Accounts and saved progress for a small team (6 December 2026)

**Need.** A lead wants to follow the progress of four or five learners, and learners lose progress when browser data is cleared or they switch machines.

**Approach: simplest thing that works.** A dependency-free local server (`daily-practice/server.mjs`) with Node's built-in SQLite. One database file holds three tables: `users`, `sessions` and `progress`. The browser app is unchanged: localStorage stays the working copy, and `dist/sync.js` copies every change to the signed-in person's row. It merges key by key if two browsers both changed progress, keeps working offline, and clears the browser on sign-out. The first visit creates the admin. The admin adds up to five learners (each gets a temporary password) and sees a Team table built from a small summary each browser sends with its saves.

**Deliberately left out.** No email, password-reset links, self-sign-up, roles beyond admin and learner, or hosted database. Forgotten passwords are reset from the command line. The server listens on localhost by default and uses plain HTTP, so it is for a single computer or a trusted network, not the internet. The public Vercel site is unchanged and keeps progress in the browser.

**Checks.** `sync.test.mjs` (9 tests) runs the real server against a temporary database. It covers hashed passwords and sessions, rate limiting, the learner cap, cross-site and DNS-rebinding refusals, path traversal, revision conflicts and merges, offline work, expired sessions, a second person on a shared browser, sign-out, the Team summary and the command line, including `backup`. An end-to-end browser run covered setup, adding a learner, a wrong password, signing in, a graph answer reaching the Team table, a second browser picking up the progress, and sign-out leaving nothing behind.
