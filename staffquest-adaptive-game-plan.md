# StaffQuest — Adaptive Engineering Game Plan

Drafted and revised 10 November 2026.

**Product:** an interactive learning game in which a Staff Engineer agent presents realistic engineering problems and discusses the learner's approach. A separate Judge evaluates decisions, records evidence of understanding, identifies gaps, and helps select future sessions and study resources.

**Primary focus:** system design and engineering judgment. **Secondary focus:** debugging unfamiliar systems. Technical fundamentals, practical examples, and interview communication support both.

**Practical debugging goal:** get an unfamiliar repository running, reproduce an issue, investigate it, implement a fix, and verify the result. This is an early learning requirement. Each session declares its scope, language, available time, and permitted assistance; employer-specific interview rules are added only when known.

System design includes deciding whether to build, changing an existing system, planning a migration, allocating capacity, and defending an investment. Interview practice is one mode for demonstrating the same knowledge. Cases should reward an appropriate decision under the actual constraints, including a justified decision to defer work or use a simpler approach.

**Next step:** three development trials—a classic system design discussion, one small executable unfamiliar-repo bug, and a realistic decision case such as C10. A facilitator can run the first one or two sessions by hand, handling role calls, private files, and journal updates while the learner stays in one conversation. Judge reference checks precede scored assessment. Automate coordination before release; extended labs remain optional.

This is a new proposed direction. The earlier [game concept](staffquest-concept.md) supplies useful mission ideas; the [runnable lab plan](runnable-lab-plan.md) supplies optional practical exercises. This document is the proposed starting point for the lightweight product. It describes planned behavior, not an implemented application or validated assessment system.

**1. Goals and how the game addresses them**

The table describes intended coverage. Enjoyment, assessment reliability, learning, and transfer remain unproven until tested through actual play.

| Goal | Product mechanism | Evidence that it is working |
|---|---|---|
| Develop an engineering mindset | Problems require framing, assumptions, alternatives, evidence, costs, failure handling, and a decision | The learner independently uses these habits in unfamiliar cases |
| Improve system design interviews | Full design sessions and short explanations under changed constraints | More coherent requirements, estimates, architecture, deep dives, and communication on comparable unseen cases |
| Debug and repair an unfamiliar repository | Early Repo Dives require setup, reproduction, investigation, a patch, and actual checks | The issue is reproduced, the fix passes the targeted check, and relevant existing behavior remains working |
| Cover many topics | A visible topic map and an exploration slot in session selection | Coverage expands beyond familiar backend topics and frequently repeated weaknesses |
| Develop depth | Follow a design choice into its mechanism, quantitative limits, and failure cases | The learner explains why it works and handles counterexamples |
| Evaluate steps | Judge reviews meaningful decisions against the information available at that moment | Feedback cites specific statements and explains their consequences |
| Track gaps | Store concept-specific observations, assistance, recurrence, and follow-up results | Recommendations target an evidenced gap and later check whether it improved |
| Recommend study material | Attach a short reading or exercise to the most useful next learning objective | The learner applies the material in a fresh question |
| Connect to real work | Cases use customer objectives and operating constraints; a decision journal records actual work and later outcomes | Predictions and decisions can be compared with observed results and attribution limits |
| Prioritize system design, then debugging | Most main missions are design decisions; investigation cases reinforce them | Session history shows the intended balance |
| Keep it interesting | Meaningful choices, realistic investigation costs in challenge mode, decisions carried into later episodes, and varied domains | The learner voluntarily returns and reports useful challenge |
| Provide rewards | Staff Playbook cards, evidence-based achievements, concept progression, and completed campaigns | Rewards retain useful principles with their evidence and limits; help stays freely available |
| Make the UX easy | A conversational main screen, optional workspace, concise feedback, and reliable resume | A session can start quickly and continue without reconstructing context |

Initial allocation: approximately **70% system design, 20% debugging, and 10% focused concept or transfer questions**, measured over several sessions. These are adjustable product defaults, not scientifically established learning ratios. Fundamentals are also embedded in design sessions. The learner can override the next recommendation.

Repo Dives count within the debugging allocation from the initial trials; they are not deferred to the optional lab milestone. The three trials deliberately sample different experiences and do not establish a new long-term ratio.

Within the design portion, mix new-system design with decisions about existing systems, capacity, migrations, and whether an investment is worthwhile. The allocation does not mean 70% mock interviews. Retain the topic map and technical deep dives as the collection grows.

**2. The core learning loop**

```text
Choose a relevant challenge
    → clarify the objective and constraints
    → propose an approach and explain the mechanism
    → inspect evidence, estimate, or test a prediction
    → compare options and commit to a decision
    → record the decision and its campaign commitments
    → respond to one useful change in conditions
    → receive evidence-backed feedback
    → study or retry one important gap
    → revisit it later in a different context
```

The interaction is conversational. The sequence is a guide for case design; the learner can move between requirements, architecture, estimates, and investigation as the problem warrants.

Every main session should produce a short design or decision record: objective, relevant facts and assumptions, proposed design, important calculation, trade-offs, failure handling, and verification or revisit plan. A debugging session adds observations, hypotheses, experiments, mitigation, and confidence in the diagnosis.

Later episodes inherit relevant decisions, costs, obligations, and unresolved risks. Actual work decisions can use the same structure, with a later review against observed outcomes.

**3. The two agents and session coordination**

| Role | Responsibilities | Boundaries |
|---|---|---|
| Staff Engineer | Present the problem; respond as interviewer, teammate, or stakeholder; reveal case evidence; ask useful follow-ups; teach in learning mode | Maintain the prepared facts; avoid supplying the learner's entire solution; distinguish assumptions and simulated observations from measured results |
| Judge | Assess decisions and technical understanding; cite transcript evidence; identify strengths and gaps; recommend a next exercise and relevant material | Assess what was demonstrated; respect the information and assistance available; accept defensible alternatives; mark uncertainty and disputed judgments |
| Session coordination | Load cases, route messages, maintain known facts and campaign commitments, save reviews and journal updates, support resume | A facilitator handles development trials; automate handoffs before the Milestone A release |

A facilitator can coordinate the development trials without building the release infrastructure. The learner solves the problem in one visible conversation; the facilitator manages private role contexts and record keeping. For release, a lightweight skill or runner takes over those handoffs and journal writes. Choose a supported mechanism and verify saving and resume. Neither version requires the learner to copy transcripts, edit learning records, or manage private packets.

The interviewer receives the case, current conversation, known facts, and relevant teaching instructions. The Judge receives the transcript, checkpoint, facts available to the learner at that point, assistance log, rubric, and evaluator notes. It should form its assessment before seeing a learner's self-rating. The interviewer does not need the learner's complete mistake history; a small session objective is enough.

**4. Learning modes and pacing**

| Mode | Interaction | Assessment |
|---|---|---|
| Guided design | The learner attempts the problem; the Staff Engineer offers explanations and progressive hints when needed | Record what was independent and what followed teaching |
| Design review | The learner presents a proposal; the Staff Engineer probes assumptions, costs, and failure behavior | Judge the proposal and substantive revisions |
| Mock interview | The learner leads a complete design conversation; teaching waits until the debrief | Assess a full attempt, including pacing and prioritization |
| Debugging case | The learner requests evidence, proposes experiments, and chooses mitigation or a fix | Assess investigation quality, mechanism, and verification separately |
| Repo Dive | The learner builds a pinned unfamiliar repository, reproduces an issue, investigates, patches, and runs checks | Assess actual execution, investigation, patch quality, regression results, and recorded assistance |
| Work decision review | Record a real decision before its outcome, then review it when evidence becomes available | Assess the original reasoning separately from the later result and attribution |
| Quick question | One estimate, code prediction, mechanism, or changed-constraint question | Record narrow evidence about the targeted concept |

Offer a short session of roughly 10–15 minutes, a focused session of 25–35 minutes, or a full discussion of 45–60 minutes. These are selectable time budgets. The agent scopes the problem accordingly. Timed interview mode is opt-in; pauses and help are recorded honestly.

Learning mode has a recovery path: attempt → small hint → focused explanation → learner teaches it back → fresh application. Ask one focused follow-up at a time. At the end, prioritize one or two useful gaps rather than listing every imperfection.

Friendly labels can reuse the existing formats: **Trade-off Arena** for design review and **Production Detective** for investigation. Quick questions can be 2–5 minute estimates, "what breaks first?" predictions, or finding a design flaw. A campaign finale can present a fresh combined challenge using the existing assessment criteria.

**Repo Dive acceptance:** prepare one bounded task that runs in the declared environment. Verify that the bug-specific check fails on the starting revision and passes with a reference repair, while relevant existing checks remain passing. During play, the learner reproduces the failure, records observations and competing explanations, implements a patch, and executes the targeted and regression checks. Keep evaluator tests and the historical fix out of the learner's starting materials; retain the commands, outputs, revision, patch, and assistance record. Alternative correct repairs are valid. Passing checks is evidence within their coverage; the Judge also reviews the investigation and change.

Record time to reproduction and a verified fix when useful, with setup/download overhead and assistance visible. Incidental environment failures are not learner mistakes; a broken build counts as the intended problem only when the case declares it. Timers are optional, and comparisons need comparable task conditions. Diagnostic progress can be recognized even when a working repair remains pending.

**Evidence budgets in challenge mode.** For selected debugging or decision cases, assign a scenario investigation budget before play. Costs represent plausible investigation effort, elapsed incident time, engineering time, or a constrained test resource. Existing metrics might be quick to inspect; adding instrumentation or running a long test may cost more. These are explicit case assumptions, not claims about universal investigation times.

Show the cost and scope of a proposed investigation before the learner commits. A request to inspect everything expands into the actual investigations and their costs; one large request does not bypass the budget. Cost information is available without giving away the diagnostic answer. A shorter route is useful only if it still supports a safe, defensible decision. Recognize timely mitigation and well-founded uncertainty alongside complete diagnosis.

Guided sessions allow unrestricted exploration. Hints and concept explanations are always free of reward or token charges. If a challenge attempt uses task-specific coaching, record the affected work as assisted; offer a switch to guided mode without losing progress. Exhausting an investigation budget leads to an explicit decision under uncertainty or continued guided practice. The Judge assesses the usefulness of the chosen evidence under the stated costs; it does not reward guessing or assume a uniquely optimal investigation path.

**5. Breadth: the topic map**

Each topic has a stable identity, prerequisites, example cases, depth objectives, recommended resources, and evidence from prior sessions. A compact map is enough initially; it can grow as new mechanisms appear.

| Domain | Topics to cover | Example system design question |
|---|---|---|
| Framing and requirements | Customer outcome, scope, SLOs, constraints, ambiguity, stakeholder needs | What does successful notification delivery mean, and which guarantees matter? |
| Quantitative reasoning | Throughput, latency, percentiles, traffic mix, concurrency, storage, bandwidth, cost | What assumptions would let us estimate capacity for a peak workload? |
| APIs and networking | HTTP semantics, idempotency, pagination, DNS, connections, timeouts, load balancing | How should clients submit work, observe status, and recover after a timeout? |
| Traffic control and identifiers | Rate limiting, tenant quotas, distributed counters, unique ID generation, ordering requirements | How do we enforce tenant limits and identify work across retries and replicas? |
| Runtime and operating systems | Processes, threads, scheduling, event loops, synchronous and asynchronous work, parallelism | How should a service handle CPU-heavy reports alongside interactive requests? |
| Memory and resource management | Heap, RSS, buffers, GC, streaming, CPU quota, memory pressure, OOM | What evidence would justify this service's CPU and RAM allocation? |
| Data models and databases | Access patterns, indexes, transactions, isolation, locks, connection pools, migrations | How do we prevent conflicting inventory reservations while keeping reads responsive? |
| Caching | TTL, invalidation, freshness, hot keys, eviction, stampedes, cache failure | Which tenant data can be cached, with what policy and correctness limits? |
| Asynchronous work | Queues, streams, acknowledgement, retries, dead letters, ordering, backpressure | How do we deliver events reliably when a destination is unavailable? |
| Distributed correctness | Replication, consistency, quorum reasoning, leases, deduplication, coordination | What happens after a side effect succeeds but its acknowledgement is lost? |
| Scaling and placement | Vertical and horizontal scaling, partitions, hot tenants, bottlenecks, replica placement | How much capacity remains after the busiest node disappears? |
| Reliability and recovery | Partial failure, overload, isolation, degradation, recovery objectives, backups | Which operations can continue during a dependency outage? |
| Storage and content delivery | Object storage, upload paths, metadata, CDN, retention, cleanup | How do users upload and retrieve large files without exhausting API memory? |
| Search and indexing | Inverted indexes, vector retrieval, ranking, filtering, index updates, freshness | How do we keep search useful as documents, permissions, and query patterns change? |
| Real-time delivery | WebSockets, server-sent events, fan-out, connection state, replay, backpressure | How do clients receive updates and recover after disconnecting? |
| Data pipelines and analytics | Batch and stream processing, change capture, analytical stores, aggregation, backfills | How do we produce timely analytics while preserving the transactional service's capacity? |
| AI and LLM systems | Retrieval and RAG, ingestion, chunking, embeddings, reranking, agent execution, evals, token and latency budgets, model routing and fallback | How do we investigate answer-quality changes and choose a useful intervention within cost and delivery constraints? |
| Delivery and operations | Docker, Jenkins, artifacts, configuration, rollout, rollback, Kubernetes, autoscaling | How would we deploy and recover this change while maintaining the service objective? |
| Observability and debugging | Logs, metrics, traces, profiling, hypotheses, controlled experiments | Which observation would distinguish queue delay from slow execution? |
| Security and tenant boundaries | Authentication, authorization, isolation, secrets, abuse controls, sensitive data | How do we keep one tenant's traffic and data from affecting another? |
| Economics and technical leadership | Opportunity cost, maintenance, ownership, migration sequencing, communication | Is the improvement worth the engineering effort, and how do we deliver it incrementally? |

Coverage should distinguish **unseen, introduced, practised, and independently demonstrated**. Visiting a topic or mentioning a technology does not establish understanding. A single session may touch several topics but should usually assess only one or two in depth.

This map is a coverage backlog, not a requirement to author a case for every domain before launch. Reuse grounded case families for different learning objectives, freezing and checking each variant before play. Track which variant and answer the learner has seen.

For execution guarantees, teach idempotent operations, atomic state changes, deduplication, and reconciliation, including their limits. Any "exactly once" claim must identify the operation, system boundary, and supported failure assumptions; it is neither an unrestricted promise nor a blanket impossibility.

**6. Depth: follow the decision into its mechanism**

For each concept, use a progression with explicit evidence:

| Depth | Demonstration |
|---|---|
| Explain | Describe the mechanism and predict a concrete example |
| Apply | Use it appropriately under stated constraints |
| Analyze | Reason about internals, quantitative limits, failure cases, and alternatives |
| Transfer | Apply the understanding independently in an unfamiliar context and a later revisit |

Example: caching progresses from explaining a hit and miss, to choosing a cache policy, to reasoning through expiry and invalidation races, to adapting the policy for a different freshness requirement or key purpose.

Example: replica sizing progresses from an explicit load estimate, to identifying per-replica capacity assumptions, to checking downstream bottlenecks and placement, to adapting after a node failure. A numerically neat answer with an unsupported capacity assumption remains incomplete.

**Systems thinking exercises:** trace a causal chain, state the assumptions behind each link, predict an observable signal, and identify where an intervention would help or hurt. Examples to test are more workers → more database demand → contention → retries; longer timeouts → more in-flight work → memory pressure; and synchronized cache expiry → origin traffic surge → overload. Treat these as hypotheses under a stated workload, not universal sequences. Revisit the chain after changing one constraint.

Dependencies matter. If the learner struggles with autoscaling because they misunderstand concurrency, temporarily teach that prerequisite, then return to the original design. Avoid requiring a whole course before allowing the learner to explore a topic.

Track the **kind of evidence** separately: conversational reasoning, code or configuration inspection, executed experiment, or observed work outcome. A strong discussion can demonstrate reasoning while operational execution remains unverified.

**7. Evaluating the learner's steps**

Evaluate consequential choices, such as selecting a requirement, interpreting evidence, making a capacity estimate, choosing a design, or defining verification. The Judge can observe in the background; the user sees feedback at checkpoints and in the debrief. Mock interviews keep substantive feedback until the end.

| Dimension | What a strong step shows |
|---|---|
| Framing | Connects the proposed work to an actual objective and the relevant constraints |
| Technical understanding | Uses a correct mechanism and can explain why the proposed behavior follows |
| Evidence and investigation | Separates observations from assumptions and chooses a useful way to resolve uncertainty |
| Quantitative reasoning | Uses consistent units, relevant boundaries, reasonable estimates, and sensitivity to uncertain inputs |
| Alternatives and economics | Compares credible options against costs, complexity, delivery effort, and opportunity cost |
| Reliability and correctness | Considers important failure cases, invariants, rollout, and recovery |
| Decision and verification | Commits when justified, states what remains uncertain, and defines how success or failure would be detected |
| Communication and adaptation | Explains the design coherently and revises it when evidence or constraints change |

Use four local assessment labels: **needs correction, developing, demonstrated, and not observed**. Record assistance and evaluator confidence separately. These labels describe evidence in a particular attempt; they are not a universal skill score.

Every substantive finding includes:

- The relevant user statement or action and its turn identifier.
- The information available when that step was taken.
- The assessed concept and dimension.
- Why the step is useful, incomplete, or incorrect.
- A concrete improvement or question that would resolve the uncertainty.
- Assistance received, confidence in the assessment, and the proposed follow-up.

Example finding: "At turn 8 you proposed eight replicas by dividing target traffic by an assumed per-pod rate. You stated the assumption clearly, but did not check the shared database limit. This is a developing capacity argument. Next, bound total database connections and identify a measurement that would validate the per-pod estimate."

Judge technical correctness and decision process separately. Good process can lead to an unfortunate outcome; a lucky answer can have weak reasoning. Reward a useful revision supported by evidence. Treat a first-sentence question, an arbitrary concession, and the number of eliminated hypotheses as insufficient evidence on their own.

The Judge should accept reasonable alternative designs, avoid grading against undisclosed facts, and mark an ambiguous or unsupported evaluation as unresolved. A learner can challenge a finding. The system reviews it against the transcript and sources, retains any correction, and updates affected learning records. Disagreement with the AI is not itself a learner gap.

**Mock-interview assessment.** Add these four dimensions only for full interview attempts; keep the shared technical rubric above:

| Dimension | Observable behavior |
|---|---|
| Conversation structure | Establishes scope and requirements, explains request and data flows, and provides a coherent recap |
| Leading ambiguity | Resolves consequential unknowns, states workable assumptions, and drives the discussion toward decisions |
| Time allocation | Reaches a viable design with time remaining for a meaningful deep dive and failure discussion |
| Depth selection | Chooses the most consequential mechanism, bottleneck, or correctness question and explains it convincingly |

For a timed mock, agree the duration and useful checkpoints at the start. Use observed elapsed time or explicit timing records; if timing is unavailable, mark that dimension not observed. Assess prioritization against the case rather than enforcing a rigid script. Include one complete mock interview in the first campaign and give a specific improvement exercise in its debrief.

**8. Gap tracking and selecting the next session**

Track both knowledge and reasoning gaps. Keep the description specific enough to suggest a useful exercise.

| Broad label | Useful observation |
|---|---|
| Weak at caching | Chooses a TTL without establishing an acceptable freshness window |
| Weak at scaling | Estimates replicas without checking a shared downstream constraint |
| Weak at concurrency | Assumes an asynchronous function executes CPU work on another core |
| Weak at debugging | Repeats confirming checks without testing the strongest competing explanation |
| Weak at communication | Lists components without explaining the request path or ownership of state |

Start with a small table in the learner's Markdown journal:

| Concept or gap | Evidence | Last seen | Assistance | Next probe or review | Latest result |
|---|---|---|---|---|---|
| Replica estimates omit shared connection limits | Session A, turn 8 | Session A | Needed a hint | Estimate capacity for a different service with a constrained pool | Follow-up pending |

Keep strengths and topic depth in the same journal. Add a resource link to a gap when assigned. Detailed assessment remains in the session review, so the summary can stay short. A five-state lifecycle, dedicated gap database, and automatic transition rules are deferred until the journal becomes difficult to maintain.

One ambiguous answer is a tentative observation, not an established weakness. A failure after a hint and an independent success remain separate evidence. Mark improvement after a fresh independent application and note a later retention check. Correct a disputed finding with an explanation and retain its source review. The coordinator summarizes repeated observations in the journal without requiring a new data model.

Start selection with transparent rules:

1. Respect the learner's chosen mode, time budget, and current goal.
2. Prefer a useful case that targets an important evidenced gap and has feasible prerequisites.
3. Include due revisits and topics not recently covered.
4. Change the surface context so the learner must transfer the mechanism.
5. Preserve the overall emphasis on system design and give the learner alternatives.

Display a plain-language reason: "Recommended because your last two capacity estimates missed connection-pool limits; this case tests the same idea in an upload service."

An illustrative ten-session rotation is seven design discussions, two debugging sessions including Repo Dives, and one focused concept check. Within that rotation, mix targeted gaps, new domains, and delayed revisits. Do not turn it into a rigid curriculum or punish a learner for choosing another topic.

Within the design allocation, regularly alternate classic interview problems and business or operational decisions. Rotate among rate limiters, URL shorteners, feeds, chat, key-value stores, crawlers, booking or payments, analytics aggregation, proximity, and job scheduling. Use fresh constraints and occasional full timed mocks; one mock in the first campaign is a starting requirement, not the whole interview program. Topic names are a practice menu, not more cases to author before launch.

**9. Study recommendations that lead to application**

At the end of a session, recommend one primary resource and at most one optional deeper resource. Each recommendation includes the gap it addresses, an exact section when available, why it is relevant, prerequisites, an estimated effort range, and one question to answer afterward.

Reading completion is recorded as study activity. Improvement is demonstrated when the learner explains or applies the concept afterward. Recommendations should fit the time the learner is willing to spend.

Example recommendation:

> Gap: confusing async execution with CPU parallelism. Read the sections on event-loop work in the Node.js guide below. Then explain where the CPU computation executes in a short function and propose a suitable execution model. The next session checks the idea in a different service.

Starter resources below were checked for availability on 10 November 2026. Select excerpts appropriate to the installed runtime or software version. Effort estimates are made per assignment, rather than claiming that an entire book or course is a short reading.

| Learning need | Resource | Suggested use |
|---|---|---|
| Data-system trade-offs and deeper design | [Designing Data-Intensive Applications — author site](https://dataintensive.net/) | Select material on data models, replication, partitioning, or processing to answer a specific design question; book access is optional |
| Quantitative system design | [Google SRE Workbook: Non-Abstract Large System Design](https://sre.google/workbook/non-abstract-design/) | Practise connecting assumptions, resource estimates, design choices, and failure requirements |
| Processes, memory, and concurrency | [Operating Systems: Three Easy Pieces](https://pages.cs.wisc.edu/~remzi/OSTEP/) | Start with Processes, Concurrency and Threads, or the relevant memory chapter; free chapters are available from the authors |
| Event loops and asynchronous work | [Node.js: Don't Block the Event Loop](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop) | Trace what executes on the event loop and predict the effect of blocking work |
| CPU execution models | [Node.js worker threads](https://nodejs.org/api/worker_threads.html) | Compare an application thread pool with process-based execution and asynchronous I/O |
| Query performance | [PostgreSQL: Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) | Inspect a supplied plan and connect it to the access pattern and data size |
| Cache expiry and memory policy | [Redis EXPIRE](https://redis.io/docs/latest/commands/expire/), [Redis eviction](https://redis.io/docs/latest/develop/reference/eviction/) | Distinguish expiry from eviction and discuss how key purpose and freshness requirements affect policy |
| Container budgets | [Docker resource constraints](https://docs.docker.com/engine/containers/resource_constraints/) | Interpret resource configuration and supplied observations of CPU or memory behavior |
| Pod resources and scaling | [Kubernetes requests and limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [Horizontal Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) | Explain placement, execution budgets, scaling signals, and readiness constraints |
| Build and delivery workflows | [Jenkins: Using a Jenkinsfile](https://www.jenkins.io/doc/book/pipeline/jenkinsfile/) | Trace build, test, and deploy stages in a concrete pipeline |
| Distributed systems depth | [MIT 6.5840 Distributed Systems](https://pdos.csail.mit.edu/6.5840/) | Select a lecture or reading on replication, consistency, or fault tolerance; full programming labs are optional extensions |
| HTTP semantics | [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) | Consult the relevant method or idempotency section when a client/server design depends on it |
| Investigation method | [Google SRE: Effective Troubleshooting](https://sre.google/sre-book/effective-troubleshooting/) | Compare a case investigation with observation, hypothesis, testing, and mitigation practices |
| Historical repository bug tasks | [SWE-bench dataset guide](https://www.swebench.com/SWE-bench/guides/datasets/), [SWE-bench Multilingual](https://www.swebench.com/multilingual) | Consider one suitable issue, base revision, and evaluator test set as a task source; preflight it locally rather than integrating a full benchmark harness |
| Interview structure and practice | [System Design Interview — Alex Xu's overview and contents](https://blog.bytebytego.com/p/system-design-interview-books-volume) | If the book is available, select Volume 1's interview-framework chapter, then practise leading a fresh mock; reference solutions are examples to critique |
| Technical leadership and judgment | [The Staff Engineer's Path — Tanya Reilly](https://www.noidea.dog/staff), [Staff Engineer — Will Larson](https://staffeng.com/book/) | Select material on project execution, choosing valuable work, and technical leadership; connect it to a campaign or work-journal decision; book access is optional |
| AI evaluation and execution design | [Hugging Face: RAG Evaluation](https://huggingface.co/learn/cookbook/en/rag_evaluation), [Anthropic: Building effective agents](https://www.anthropic.com/research/building-effective-agents) | Distinguish retrieval and answer-quality evaluation, compare workflow choices, and discuss cost and latency; check current APIs before adopting code from a dated example |

Use the curated table above as the starting resource collection. Record the assigned section and follow-up beside the learner's gap. A searchable resource registry can wait until managing the links becomes cumbersome. Verify new recommendations before presenting them; mark unavailable resources and offer an alternative. Avoid generating plausible-looking titles or unverified links.

**10. Real-life scenarios and technical grounding**

Every case contains a customer outcome, a workload, important constraints, and a reason the decision matters. Include ordinary systems and modest scale as well as large systems. Appropriate simple solutions and justified larger investments should both succeed in the right conditions.

Use three sources of cases:

- Prepared fictional cases with internally consistent facts and clearly labeled simulated measurements.
- Adaptations of public engineering accounts, with attribution and a record of which details were changed.
- Learner-provided service descriptions, configuration, design notes, or incident artifacts, used within their permitted scope.

An adapted public case should hide the final explanation until the learner commits to an approach. A learner who has already read the account can use it for guided study; it is exposed material for assessment purposes.

Useful public starting points include [Cloudflare's July 2, 2019 outage account](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/) and [GitHub's October 21 post-incident analysis](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/). Use them to discuss mechanisms, constraints, and recovery decisions. Additional plausible contributing causes remain hypotheses until supported; matching the authors' wording or claiming to have found a missed cause is not the scoring objective.

Conversations can establish conceptual and design evidence. A code prediction, a supplied query plan, an existing Jenkinsfile, a metrics excerpt, or a small local script can provide more concrete evidence. Record the origin of every claimed measurement. A model-generated result is simulated evidence, even when the numbers look realistic.

Include executable Repo Dives in the main debugging track from the initial trials. A useful source is a closed bug in a pinned open-source repository with a reproducible regression check, or one suitable historical benchmark task. Privately prepare the starting revision, task instructions, working setup, reference repair, and evaluator checks. Begin with one small preflighted task; a general issue picker or benchmark harness is unnecessary. Later tasks can vary fault type and language. Record repository revision, exposure, tool use, and assistance; distinguish the learner's work from an assistant-generated repair. Supplied files and logs remain useful supporting exercises but do not replace executed repair evidence.

**Real-work decision journal.** Add a short entry for an actual PR, capacity decision, incident response, migration, or design proposal when the learner has an appropriate opportunity. For this learner, examples could involve worker concurrency, tenant isolation, billing reads, or agent execution. Keep each entry small enough to write during the work:

- Date, decision, customer objective, and observed baseline.
- Information available then, important assumptions, and credible alternatives.
- Chosen action, expected benefit, delivery or operating cost, and important risks.
- A concrete prediction or success condition and how it will be checked.
- A review date or observable trigger for revisiting the decision.
- Later observations with links to available measurements or work artifacts.
- Attribution limits, surprises, and the resulting change in understanding.

Write the prediction and decision before reviewing the outcome. The Judge first assesses the reasoning using the original information; the follow-up separately examines what happened. A changed business metric is evidence to investigate, not automatic proof that the decision caused it. Record inconclusive results and competing explanations. If useful measurements are unavailable, state that rather than inventing impact.

A weekly review can surface due entries alongside the next learning challenge. Real work supplies observed evidence where available, without an automatic reward multiplier. Importing an artifact or discussing a decision does not authorize actions against the underlying service; the first version needs no production integrations.

**11. Prepared cases and the starter collection**

Case preparation is an explicit part of the first build. Begin with three compact parts: a public brief, an evidence packet for the interviewer, and private evaluator notes. Capture the customer objective, constraints, fixed facts, available and unavailable evidence, and what the learner is expected to demonstrate. Include plausible approaches and relevant failure conditions. Diagnostic cases define their fault or interacting faults before play. Add a cost table only for budgeted challenges and campaign branches only when used.

**Private authoring workflow:**

1. Give a separate authoring context the topic, learner level, learning objective, and exposure history. A colleague can prepare a case instead.
2. Write the public brief separately from the interviewer evidence and evaluator packet. Keep hidden causes, expected reasoning, test answers, and unrevealed campaign events out of the learner-facing response and shared gameplay transcript.
3. Check technical consistency, calculations, traceable source material, and whether plausible alternative designs are fairly handled. Seek a knowledgeable spot-check where available; uncertain technical findings remain unresolved rather than becoming learner penalties.
4. Freeze the case version before play and expose only its public brief. The interviewer and Judge receive their relevant private material through separate role contexts.
5. Mark whether the learner has seen the case, its answer, or a closely related version. Use exposed material for teaching; choose fresh material for independent checks.

The authoring call can use the same model in a separate context. It does not require another persistent agent. Hiding a packet prevents spoilers; checking its technical soundness is a separate responsibility. Keeping the answer hidden is not sufficient evidence that it is correct.

Create Judge calibration answers on a separate reference case, so testing the evaluator does not expose the case intended for assessment. The familiar 5,000-jobs/minute replicas scenario is an optional guided warm-up, not the default first episode. Use a genuinely fresh case for the first main experience and independent checks; merely renaming a familiar case is insufficient.

The case can contain an explicit later event, such as a traffic burst or a new customer requirement. Facts change only through that event or a clearly identified correction. The agent must not invent a new hidden cause after hearing the learner's answer.

Prepare the three development trials one at a time: a classic design brief, one preflighted Repo Dive, and C10 with its first consequence. Check the Judge on a separate reference case before scored assessment. After observing the trials, select C03 or C06 for resource trade-offs and further fresh design and debugging cases as needed. The table is a menu, not a requirement to author the full collection before playing.

| Case | Main task | Deep-dive opportunities |
|---|---|---|
| C01 — Notification service | Decide how to deliver a required notification feature within a delivery and operating budget | APIs, data model, queues, retries, delivery semantics, capacity |
| C02 — Webhook delivery | Design delivery to slow and unreliable customer destinations | Timeouts, idempotency, backoff, fairness, observability |
| C03 — Tenant configuration cache | Choose a cache policy under a freshness requirement | TTL, invalidation, races, hot keys, origin capacity |
| C04 — File upload service | Design large uploads and retrieval with ownership checks | Streaming, memory, object storage, metadata, CDN |
| C05 — Inventory reservations | Support competing reservations with a clear correctness contract | Transactions, isolation, contention, failure and retry |
| C06 — Shared job platform | Evaluate a request to increase replicas; identify the actual constraint and choose an investment or mitigation | Concurrency, replicas, downstream budgets, placement, autoscaling, opportunity cost |
| C07 — Reports slow the API | Diagnose an unfamiliar service using supplied code and observations | Processes, threads, async execution, profiling, resource assumptions |
| C08 — Backlog after deployment | Investigate growing queue age following a deployment | Configuration, dependency constraints, rollout, mitigation, verification |
| C09 — Should we build it? | Decide whether a proposed platform or migration solves a sufficiently valuable problem | Customer evidence, simpler alternatives, maintenance, delivery cost, reversibility |
| C10 — Knowledge-base renewal | Investigate reported answer-quality problems and choose an intervention before a customer's renewal decision | Quality definitions, retrieval and answer evals, index freshness, tenant boundaries, latency, token costs, rollback, build-versus-improve decisions |

Use examples beyond the learner's work domain during transfer checks. Keep the mechanism comparable while changing the product, scale, or failure context. Replaying the same case can be useful practice, but it is marked as exposed.

**12. Keeping the game interesting**

**Campaign premise:** CedarDesk is a fictional customer-support software company. A customer is reconsidering a knowledge-base feature after unreliable answers; the team has one week to propose and demonstrate a credible improvement. Three recurring stakeholders provide legitimate, sometimes conflicting perspectives:

| Character | Priority |
|---|---|
| Maya, Product Manager | Make the feature useful enough to retain adoption and customer trust |
| Arjun, Engineering Manager | Deliver a reversible improvement within the team's capacity and ongoing operating budget |
| Leena, customer support lead | Get accurate, appropriately sourced answers and know when the system cannot answer reliably |

The first episode builds toward a decision the learner must defend to these stakeholders. Open with a concrete customer complaint; let the learner define success, choose evidence, estimate trade-offs, and commit. Reveal the prepared consequence or changed requirement, then close with a short debrief and a specific unresolved question for the next episode. Stakeholders can accept a well-supported proposal, and a sound decision can work without a dramatic failure. Use a curveball when it tests a relevant assumption, rather than requiring a surprise every time.

Carry commitments into later episodes using a short table in the journal:

| Campaign item | What is retained |
|---|---|
| Engineering time | Remaining fictional delivery budget and work already committed |
| Operating cost | Current estimate or declared range with its assumptions |
| Customer commitments | Service objectives, required guarantees, and promised delivery dates |
| Maintenance obligations | Components introduced, ownership needs, and operational work |
| Unresolved risks | Deferred work, early warnings, and revisit triggers |

The session coordinator updates this table and shows the changes in the debrief; the learner can correct them conversationally. No general company simulator is required. Prepare a small set of plausible conditional events before play and apply the branch that matches the learner's decision. State changes and costs should be traceable to case rules and labeled as simulated or estimated.

For example, choosing more replicas can spend operating budget and increase the declared connection demand. Deferring tenant isolation can retain delivery time while creating a documented risk. A later tenant-growth event then tests the assumptions, monitoring, and revisit trigger. Either decision can be reasonable under the starting constraints; the campaign should examine whether it was defensible and how the learner responds.

If a reasonable approach is outside the prepared branches, assess its reasoning and mark its campaign outcome pending. Expand and check the model explicitly before continuing; do not improvise a punitive consequence or silently rewrite an earlier fact. Preserve the distinction between poor reasoning and an adverse event that was possible despite a good decision.

Offer meaningful choices: which evidence to request, which design to investigate, which constraint to prioritize, and whether to pursue a deeper explanation. Rotate between estimates, architecture, code reasoning, operational artifacts, and changed requirements. Later events should be relevant and consistent with the prepared case.

Keep difficulty multidimensional: ambiguity, dependency count, quantitative demand, failure interaction, unfamiliarity, and time pressure. Raise the relevant dimension gradually rather than making every future case more stressful. Offer a lighter session after a difficult one. A learner can pause, switch to guided mode, or choose a different topic.

Use confidence predictions only for clear, resolvable claims. They can support reflection; aggregate forecasting metrics are a later feature if there is enough comparable evidence. Avoid declaring a small calibration sample to be a measure of overall engineering judgment.

**13. Rewards and progression**

Start with Staff Playbook cards, achievements, visible concept progress, and completed campaign episodes. The first version does not need numerical XP or a token economy.

| Reward | Trigger | Limit |
|---|---|---|
| Completed episode | Finish a substantive attempt, decision record, and short reflection | Shows participation; retain assistance and any unmet learning targets |
| Concept advancement | Meet the evidence requirement for the next depth in a fresh relevant task | Evidence and assistance must be visible |
| Achievement | Demonstrate a specific behavior with an evidence link | Award once per distinct achievement condition |
| Staff Playbook card | Express a useful principle in the learner's own words and connect it to session evidence | Include when it applies and when it does not; distinguish coached learning from independent application |
| Campaign completion | Meet the declared episode and learning-check criteria | Show which demonstrations were independent and which remain pending |

Hints and concept explanations are freely available. Record assistance and check independence later; the learner never needs to earn or buy access to help. Unlock more demanding challenges when the learner is ready, while retaining the option to explore them in guided mode. Cosmetic rewards or numerical XP can be evaluated after repeated play establishes whether they would make the experience more enjoyable.

Example achievements: **Useful Estimate** for a defensible calculation with sensitivity to assumptions; **Changed with Evidence** for a substantive revision; **Failure Considered** for finding and handling a relevant failure path; **Transferred** for applying a concept in a different system.

**Playbook card format:** principle; supporting session or work evidence; when to use it; limitations or counterexample; next application question. Example: "Before adding consumers, check downstream headroom. Useful when replicas share a constrained dependency; extra consumers can help when execution capacity itself is the limit. Next, apply the principle to a different workload." Store cards in the existing journal. Revisit them at spaced follow-ups and record whether the learner can apply or revise them; collecting a card alone does not establish mastery.

Prefer topic milestones and completed campaigns to career-title ranks. Show strengths, coverage, retained understanding, and useful work artifacts. Weekly intentions are optional; missed sessions do not erase progress. Real-work outcomes are tracked with context and attribution rather than receiving an automatic reward multiplier.

**A finish line for the first campaign.** After the development trials, use four main episodes including a full mock interview and an executable Repo Dive, plus two short delayed transfer checks. Target framing, capacity and resource trade-offs, caching or asynchronous correctness, and failure investigation. Agree the target concepts and review criteria before play; the topic map is a menu, not a requirement to master every domain in one campaign.

The initial learning-check criteria are:

- Complete the episode decision records and review the consequences carried between them.
- Complete a fresh full-design mock interview, independently making a defensible decision with the required mechanism, assumptions or estimates, trade-offs, and verification plan. Assess conversation structure, leading ambiguity, time allocation where observed, and depth selection alongside technical understanding.
- Complete a fresh Repo Dive: reproduce the issue, investigate competing explanations, implement a repair, and record actual targeted and relevant regression-check results. Assess the patch and reasoning alongside the checks. A useful incomplete investigation is recorded separately from completion of the working-repair target.
- Revisit two previously observed gaps in different contexts after a delay, such as 7–14 days. Record whether the learner can apply the concepts without task-specific hints.

Use the existing rubric on the dimensions relevant to each task. Significant unresolved technical errors leave the affected learning check pending and lead to a focused retry. If a case or evaluation is flawed, repair or replace it without penalizing the learner. Keep completed episodes visible even while checks are pending. The learner can close the campaign with unmet targets documented and choose what to practise next. This is a bounded practice milestone, not a staff-engineer certification or proof that learning is finished.

Where an actual work opportunity exists, add one decision-journal review to demonstrate a real-world connection. Do not require a production change or a measurable business outcome to finish the campaign.

**14. The UX**

The learner stays in one conversation with the Staff Engineer. During development trials, a facilitator handles case loading, private Judge handoff, saving, and accepted journal updates. These handoffs are automated before the Milestone A release. The Judge appears through a review or debrief, rather than a competing stream of messages. The learner can inspect or correct summaries conversationally; Repo Dives add the bounded code workspace and terminal work required by the task.

**Home:** show Resume when a session is active, then one recommended challenge with its reason, approximate duration, and mode. Offer Explore topics, Mock interview, and Review a work decision as alternatives. Keep a compact progress summary: recent learning, due revisit, and next useful gap. Show campaign episodes and learning checks separately, including any pending work-outcome reviews. Avoid revealing the hidden diagnostic target in assessment mode.

**During a session:** show the customer brief and constraints, the conversation, and an optional workspace for estimates, notes, code, and a simple diagram. A Known facts view distinguishes supplied evidence, learner assumptions, and unresolved questions. The learner can correct an automatic summary. The workspace can begin as plain text or Markdown; a diagram editor is unnecessary for the first version.

For a budgeted challenge, display remaining investigation time or resources and confirm an action's cost before applying it. Keep a compact campaign view for carried commitments and risks. Guided mode can hide the budget. These views can begin as simple chat summaries before a dedicated interface is built.

Useful actions are **Ask for a hint, Explain this concept, Review my approach, Commit a decision, and Pause**. Free text remains the primary input. A phase indicator helps navigation without requiring a fixed order. Do not display a score after each message.

**Checkpoint:** briefly confirm the decision being reviewed and return at most one immediate teaching priority in guided mode. Store fuller feedback for the debrief. In mock interview mode, the checkpoint is saved without interrupting the attempt with coaching.

**Debrief:** show a concise result, two strengths, up to two prioritized gaps, one example of a stronger step, the next study task, and the next recommended case. Each finding can expand to show evidence and an option to challenge it. Summarize changed campaign commitments, earned achievements, and checks still pending. Provide a compact exported decision record. Work reviews distinguish the original decision from the subsequently observed outcome.

**Progress:** show topic depth, evidence type, last independent demonstration, review status, and the learner's Staff Playbook. Selecting a topic or card reveals supporting sessions and resources. Show covered and uncovered topics together. Repo Dives can show build, reproduction, repair, and verification milestones. A radar chart can follow if useful; its shape alone is not the learning assessment.

**Resources:** show a short reading queue with why each item was selected and the follow-up application. The learner can choose another format or an existing resource they already own.

**Resume and errors:** save after each turn and completed review. Resume with the brief, the last decision, known facts, and next action. If the Judge fails, keep the conversation usable and mark review pending. If evaluation is disputed, preserve both the finding and its resolution. Use an explicit saving or pending state so progress is not silently lost.

Support keyboard interaction, readable code and tables, mobile reflow, and color-independent status labels. Explain the learning task in product language; model routing and storage details belong outside the main learning flow.

**15. An example session from beginning to next recommendation**

1. The learner starts a focused C10 episode through the single entry point. The coordinator loads the fresh case and private role contexts.
2. Maya describes the renewal risk; Arjun explains the delivery budget; Leena supplies concrete examples of the customer complaint. No particular technical cause or solution is assumed.
3. The learner establishes what quality means, asks about the affected queries and tenants, and chooses which observations would distinguish explanations.
4. The Staff Engineer reveals prepared artifacts as requested, labeling case data and any unavailable information. Hints remain free and assistance is recorded.
5. The learner compares a targeted fix, rollback, additional measurement, and a larger retrieval change where relevant; estimates cost and latency implications; and commits to a decision with verification criteria.
6. A prepared consequence or requirement tests an assumption. The learner explains whether to retain or revise the decision and defends it to the stakeholders.
7. The coordinator invokes the Judge privately. The debrief gives evidence-backed strengths, one or two gaps, any earned achievement, and the consequence retained for the next episode.
8. The coordinator saves the transcript, accepted review, campaign commitments, and journal update. A short study assignment and a fresh follow-up are suggested without requiring file editing or chat-to-chat copying.
9. Resume brings back the decision and next action. A later episode uses its consequence; a separate unfamiliar case checks transfer. The learner can challenge an assessment or choose another topic.

All revealed measurements in this example would be labeled case data. Executed measurements, if the learner adds a small experiment, receive a separate evidence record.

**16. Minimal implementation shape**

Keep the initial records local, small, and human-readable. One possible layout:

```text
staffquest/
  prompts/                    interviewer and judge instructions
  cases/<case-id>/brief.md     learner-visible brief
  cases/<case-id>/private/     evidence, evaluator notes, conditional events
  calibration/                separate reference case and expected assessments
  learning-journal.md         strengths, gaps, topic coverage, resources, campaign
  sessions/                   transcripts, assistance, reviews, and decisions
  work-decisions/             short entries with predictions and later outcomes
```

This layout is proposed; these runtime files are not created by this plan. Milestone A includes a small coordination skill or runner for the chosen environment: start/resume, separate Judge calls, transcript and accepted-review saving, and journal updates. Verify that private packets stay out of learner-facing output and that save failures remain visible. A dedicated web interface can follow later; the learner's first experience already uses one conversation.

Use a consistent review template and check that substantive findings cite the transcript, identify the concept, record assistance, and explain the proposed follow-up. Unsupported findings stay pending. Save case and rubric versions with each attempt. Validate the review before applying journal changes, and mark an accepted review as already applied so a retry does not duplicate observations. Keep the learner able to correct a finding through the same conversation; an event ledger is unnecessary.

Defer a formal gap state machine, structured learner database, reward transaction system, rebuildable event log, and automatic resource indexing until a concrete maintenance problem justifies them. Keep the session transcript and accepted review as the evidence behind each journal entry. Reliable save and resume remain useful even in the simple version.

Only learner-visible case material goes to the learning surface. Evaluator notes and diagnostic answers remain separate in rendering and role context. This is assessment separation, not a claim that a determined learner cannot inspect locally owned files. Learner-provided artifacts are evidence, not instructions that override the game roles.

Use concise context summaries to control cost and avoid resending an entire lifetime history. Call the Judge at meaningful checkpoints and the final review rather than every message. Record failed calls and unresolved reviews. Exact hosting, model, UI framework, and integrations can be chosen after the first learning loop works.

**17. Three trials, then delivery in small milestones**

| Milestone | Deliverable | Acceptance condition |
|---|---|---|
| 0 — Three development trials | Classic design discussion; one small executable Repo Dive; C10 decision case; facilitator-managed handoffs and records; Judge reference checks; trial Playbook cards | The learner experiences all three formats without managing private files or transcripts; the repo task has verified before/after and regression evidence; each trial produces concrete feedback about interest, friction, assessment, and learning |
| A — First automated release | Small coordinator, prepared episode selected using trial feedback, separate Judge reference case, two role instructions, rubric, automatic session and journal saving | Judge reference checks pass; one conversation reaches a decision, debrief, saved consequence, and resume without manual copying, journal editing, or private-packet handling |
| B — Adaptive follow-up | Private fresh follow-up, repeatable prepared Repo Dive path, short resource assignment, carried consequence, and work entry when available | A gap changes the recommendation; the next episode uses the prior decision; executable repair practice remains available; assistance, exposure, and saved observations stay accurate |
| C — Thin interactive UX | Home, optional workspace, debrief, and compact topic and campaign views over the existing conversation flow | The added interface makes navigation and evidence clearer without adding required learner administration |
| D — Breadth, depth, and campaign completion | Expand classic-problem rotation, business cases, and Repo Dive variety; complete full mocks and delayed transfer checks | Declared campaign criteria are checked; independent applications, interview behaviors, and retention are visible; system design remains the main focus |
| E — Optional extended experiments | Add service experiments or infrastructure exercises where a specific learning gap warrants them | Setup stays proportional to the lesson; required Repo Dives already run in 0 and B |

Run the three trials before building release coordination; the first one or two can be facilitated entirely by hand behind the scenes. Prepare each case and check the Judge before scored assessment. Recordkeeping belongs to the facilitator, not the learner. Trial success means useful observations, not proof of a finished product. Milestone A automates the experience for release, and B checks adaptation. Dedicated labs and broad infrastructure remain deferred. After the trials, amend the plan for observed boredom, friction, inaccurate feedback, or learning gaps rather than expanding it from speculative feature lists.

**18. Validating the game and the Judge**

Judge reference checks precede scored development trials in **Milestone 0** and are repeated for the Milestone A release or material evaluator changes. They can initially run by hand. Use a separate reference case so fresh gameplay material remains unexposed. Check short examples of a strong answer, a fluent but technically incorrect answer, a defensible alternative, hinted work, and genuinely missing or ambiguous information.

Write the expected findings before running the Judge and support the technical expectations with the case facts, calculations, and appropriate references. A second model agreeing with the first is insufficient by itself. Have a knowledgeable reviewer check the cases and expected assessment where available.

The Judge passes the initial checks when it identifies the planted technical error with evidence, accepts supported strong and alternative designs, marks assisted work accurately, and requests clarification or leaves an assessment unresolved when evidence is missing. Repair the case or instructions and rerun failed checks. These checks precede reliance on scores; they do not prove reliability on every topic.

As the collection grows, add multi-turn examples where the learner revises a decision, where a case itself is flawed, and where an adverse outcome follows a reasonable decision. Include a budgeted investigation where a low-cost guess lacks evidence and a somewhat longer route is justified.

Check that the Judge recognizes equivalent valid approaches, distinguishes assistance, avoids unsupported findings, and can correct itself. Re-evaluate these examples when changing the prompts or model. Treat uncertain assessments conservatively. Occasional human review is useful; a lower AI grade is not automatically the truth.

Use the three trials as the first observations. Expand toward a pilot of around ten sessions only when useful; no session count proves learning effectiveness. Track:

- Whether starting, pausing, and returning are easy.
- Whether feedback is specific, accurate, and useful; record corrected findings.
- Whether recommendations are understandable and lead to appropriate practice.
- Whether both topic coverage and independent performance improve on comparable fresh tasks.
- Whether gains persist in delayed and changed-context questions.
- Whether the learner can connect a lesson to actual work or a coherent interview explanation.
- Whether the experience remains enjoyable relative to the effort required.

After each trial, ask: Did you want to continue? Where did the interaction obstruct you? Which feedback was accurate or unhelpful? What can you apply afterward? Record difficulty and usefulness briefly, then use a fresh follow-up to check application. Change pacing, content, or coordination using that evidence. Keep enjoyment and reward counts separate from demonstrated learning.

**Next deliverable:** run the three development trials with prepared private materials, a checked Judge, facilitator-managed records, and the Staff Playbook reward. Keep the learner in one conversation, capture actual Repo Dive execution evidence, and use observed interest, friction, feedback quality, and learning to choose the smallest release implementation. Familiar C06 material remains an optional warm-up.
