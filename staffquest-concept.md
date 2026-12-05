# StaffQuest — Engineering Judgment Game Concept

**Core requirement, clarified 10 November 2026:** StaffQuest is a hands-on systems engineering lab with game progression. Missions require running code, measuring behavior, changing a system, and verifying the result. The learner develops fundamentals, operational skills, engineering judgment, and system design interview explanations together. Fictional company constraints provide context; infrastructure behavior comes from actual lab execution.

The [runnable lab plan](runnable-lab-plan.md) defines the curriculum, experiments, measurement rules, and progression. The game formats below provide mission variety within that practical learning system. This document and the lab plan describe the design; lab software has not yet been implemented or benchmarked.

I’d turn this into a **persistent engineering campaign**: you inherit a software business, encounter unfamiliar problems, make decisions with limited resources, and live with the consequences over several rounds.

The central game mechanic would be:

**Understand → predict → implement → run under load or failure → measure → explain → solve an unseen variation.**

That captures what stood out in the interview: understanding the situation, choosing an appropriate investment, and producing a useful outcome.

Here are five game formats I think could work particularly well.

**1. Production Detective — solve an engineering mystery**

You receive an incomplete report:

> “Some customers say their automations take several minutes. CPU looks normal. Yesterday’s deployment passed all tests.”

You can inspect logs, trace requests, read code, interview teammates, or run experiments against real lab services. Record the actual investigation time and resource use; a mission can also impose a fictional delivery deadline or budget.

The challenge is choosing your next investigation intelligently.

Before running an experiment, record:

- What do I currently believe?
- What result would support that explanation?
- What result would make me reject it?
- What will I do differently depending on the result?

**The fun:** uncovering a coherent explanation from confusing clues.

**What it trains:** debugging, hypothesis formation, evidence interpretation, and knowing when you have enough information to act.

This fits the observation–hypothesis–test approach described in [Google’s troubleshooting guide](https://sre.google/sre-book/effective-troubleshooting/). Include emergency cases where containing customer harm takes priority over completing the diagnosis.

---

**2. Tiny Software Company — make engineering decisions whose costs accumulate**

You run the engineering function of a simulated company. You have customers, a small team, a budget, and a backlog.

Every turn, you choose where to invest:

- Ship a requested feature.
- Improve reliability.
- Investigate declining activation.
- Reduce operating costs.
- Pay down a specific maintenance problem.
- Prepare for a capacity limit.
- Gather more evidence before committing.

Your choices carry into later turns.

A rushed shortcut might help you land a customer, then make the next feature expensive. A migration might reduce operational risk while delaying a valuable launch. Better instrumentation might help you avoid an unnecessary rewrite.

**The fun:** building something that survives and grows, with a history shaped by your decisions.

**What it trains:** business judgment, opportunity cost, sequencing, and second-order effects.

The game needs scenarios where substantial engineering investment pays off, alongside scenarios where a small intervention is sufficient. Otherwise, you would learn the game’s preferred ideology.

---

**3. Codebase Expedition — become effective in unfamiliar territory**

You enter a repository you have never seen. Documentation is incomplete, and you have a concrete task.

For example:

> “Duplicate deliveries occasionally produce duplicate customer actions. Find the relevant execution path and make the behavior safe.”

The mission has three checkpoints:

1. Explain how the relevant part of the system works.
2. Predict where the failure could occur and demonstrate it.
3. Deliver and verify a change.

You gradually reveal the system’s map: entry points, state transitions, dependencies, ownership, and failure boundaries.

**The fun:** exploration, discovery, and earning confidence in unfamiliar territory.

**What it trains:** learning unfamiliar systems, reading code, tracing behavior, and turning partial understanding into a working change.

A useful final challenge: someone else should be able to follow your explanation and reproduce your result.

---

**4. Trade-off Arena — defend a decision as the constraints change**

You receive an engineering decision with several credible options:

> “Should we add caching, optimize the query, precompute results, or accept the current latency?”

You choose an approach and commit to assumptions, expected benefits, costs, and a revisit trigger.

Then the next round introduces a constraint:

- The data changes frequently.
- The team has limited operational capacity.
- A large customer needs stronger isolation.
- Your budget is reduced.
- The expected traffic growth fails to materialize.

You decide whether to retain, modify, or replace your approach.

**The fun:** strategic decisions and discovering which assumptions actually matter.

**What it trains:** trade-offs, reversibility, quantitative reasoning, and changing your mind appropriately.

The evaluator should accept multiple defensible answers. Architectural decisions rarely have one secret correct technology.

---

**5. Staff Engineer Co-op — succeed through other people**

You work with teammates or simulated stakeholders who have different information and priorities.

Product knows which customers are affected. Support knows the recurring symptoms. Another engineering team owns a dependency. Finance understands the budget constraint.

You must establish a shared objective, resolve disagreements, divide the work, and help the team deliver.

**The fun:** solving a problem together while negotiating competing constraints.

**What it trains:** communication, influence, coordination, and making other engineers effective.

I would include this because your ambition extends beyond personal debugging ability. Staff engineering can involve technical direction, alignment, and enabling execution across people and teams; [Will Larson’s staff archetypes](https://staffeng.com/guides/staff-archetypes/) illustrate that breadth.

**My preferred design combines these into one campaign.**

You keep returning to the same runnable product within a fictional company. Detective missions reveal problems; expeditions take you into unfamiliar components; trade-off decisions shape the company; delivery missions demonstrate whether your decisions work. Load generators, resource controls, failure injection, and correctness checks establish the technical results.

That continuity makes systems thinking tangible. Decisions made three sessions ago can affect today’s incident.

For example:

> You delayed tenant isolation to deliver an important feature. Two rounds later, a large tenant creates contention. Was the original decision reasonable given what you knew? Did you establish an early warning? Can you recover within the promised investment window?

The game can examine the original judgment and the later response separately.

**Measure progress with two separate scoreboards.**

| Scoreboard | What it records |
|---|---|
| **System and business outcomes** | Customer task success, reliability, delivery time, operating cost, maintenance effort |
| **Engineering judgment** | Problem framing, system understanding, experiment quality, trade-offs, verification, communication and adaptation |

Keeping them separate matters: a weak decision can get lucky, and a reasonable decision can encounter an unlikely failure.

For the judgment scoreboard, use a small, observable rubric:

| Skill | Evidence of a strong performance |
|---|---|
| Problem framing | Establishes the affected user outcome and a measurable objective |
| System understanding | Builds a model that correctly predicts relevant behavior |
| Investigation | Chooses experiments that distinguish plausible explanations |
| Trade-offs | Compares credible alternatives against the actual constraints |
| Delivery | Demonstrates the improvement and checks relevant failure cases |
| Adaptation and communication | Updates beliefs from evidence and makes the decision understandable to others |

A simple starting scale is **0 = missing, 1 = asserted, 2 = supported by evidence**. Treat these as practice indicators; they are not a validated measure of staff readiness.

Also track:

- How much help you needed.
- Time to a verified useful result.
- Whether your predictions were accurate.
- Whether the improvement survived later checks.
- Whether you could apply the same reasoning in a different system.

Compare performances at similar difficulty and with similar assistance.

**Make enjoyment come from discovery, agency, and visible consequences.**

A few mechanics I would use:

- **Mission choice:** select between investigation, building, architecture, and coordination challenges.
- **Unlockable difficulty:** introduce unfamiliar stacks, missing telemetry, interacting failures, and conflicting priorities.
- **Evidence-based achievements:** “Found a counterexample,” “Successful rollback,” or “Another engineer used my handoff successfully.”
- **Delayed consequences:** revisit a change after simulated growth or a dependency failure.
- **Personal replay:** examine the exact point where a different question or experiment could have changed your path.
- **Flexible weekly goals:** allow recovery and exploration without making a missed day erase progress.

Use XP to record participation. Unlock harder levels through demonstrated performance on unseen missions.

**The most important assessment is a transfer mission.**

Suppose you learn to diagnose contention in a queue worker. Later, you face a connection pool problem in an unfamiliar service.

Can you recognize the shared structure—limited capacity, waiting, resource ownership, feedback—while checking the details of the new system?

I would make that the test for advancement: **apply an idea successfully in a different context, explain its limits, and verify the result.**

**AI could make this practical, with a carefully defined role.**

It can play stakeholders, reveal requested evidence, challenge assumptions, and run the debrief. For debugging missions, the underlying fault and evidence should be fixed before play. For runnable missions, tests and measured behavior should determine technical outcomes.

The AI’s critique should refer to your recorded decisions and evidence. That keeps the exercise grounded when several solutions are plausible.

**I’d start with a four-mission pilot before building a platform.**

| Mission | Main challenge |
|---|---|
| 1 | Build and measure a service under I/O work and CPU work; explain synchronous and asynchronous execution |
| 2 | Compare a bounded worker-thread pool and a process pool under a fixed CPU budget |
| 3 | Tune concurrency and memory against measured latency, throughput, and correctness constraints |
| 4 | Diagnose an unseen variation and defend the resulting design in an interview-style discussion |

Split missions into sessions as needed; implementing and measuring a lab may take several sessions. Keep a mission brief, reproducible code, workload configuration, raw measurements, decision log, and interview explanation. Use the runnable lab plan for the practical sequence and acceptance criteria.

At the end, assess both questions: **Did I enjoy returning to the game? Can I demonstrate a better way of investigating, deciding, or delivering?**

The campaign’s promise would be: **build a company’s engineering capability while building your own.**
