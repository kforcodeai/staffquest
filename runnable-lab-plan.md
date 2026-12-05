# StaffQuest — Runnable Systems Engineering Lab

Updated 10 November 2026.

**Purpose:** develop practical systems knowledge and engineering judgment through actual execution. Learn a concept, implement it, observe its limits, debug failures, and use the evidence to defend a design. Game progression makes the practice engaging and visible.

**Status:** proposed learning and implementation plan. No lab described here has been implemented or executed. All example workloads, capacities, thresholds, and configurations are illustrative until measured on a recorded environment.

**The learning contract**

Every mission combines four kinds of work:

1. **Fundamentals:** explain the relevant mechanism and predict what should happen.
2. **Implementation:** write or modify code and run the system.
3. **Investigation and judgment:** measure behavior, identify the limiting factor, compare alternatives, and verify a decision against a customer objective.
4. **Transfer:** explain the result in an interview and solve a variation with changed conditions.

Reading and targeted instruction are part of a mission. A learner can study the event loop before an experiment and return to runtime documentation when the measurements disagree with their model.

**One evolving product**

Use a small webhook delivery service as the main campaign. It accepts an event, records work, delivers it to a destination, and exposes delivery status. A separate destination service can introduce configurable latency, errors, and rate limits. It records logical events so correctness checks can distinguish delivery attempts from duplicate business actions.

Evolve the product in steps:

- A single Node.js service with explicit CPU and I/O workloads.
- PostgreSQL for durable events and delivery state.
- Redis for tenant configuration caching.
- Separate workers when asynchronous delivery becomes part of the requirement.
- Docker for reproducible environments and resource experiments.
- Jenkins for executing the build, checks, deployment, and rollback workflow.
- Kubernetes for scheduling, replicas, resources, autoscaling, and failure exercises.

The CPU workload should perform real computation. The I/O workload should make requests to a separately running destination. Simulated destination delays are useful controls; record which parts of the scenario are synthetic.

Introduce components when a mission teaches their mechanism. The first lesson should run without requiring the entire stack. Node.js is the initial runtime because it fits the learner's backend context; later missions change language or repository to check whether the understanding transfers.

The customer objective concerns correctly delivered logical events within a declared deadline. An accepted HTTP request, a delivery attempt, and a successful customer action are separate events with separate metrics.

**The mission sequence**

These are units of practice, not a fixed weekly schedule. A unit can span several sessions. Begin with M00–M03 and expand after the execution and evidence loop works.

| Mission | Knowledge to develop | Actual experiment | Evidence required to finish |
|---|---|---|---|
| M00 — Establish the baseline | Latency, throughput, errors, goodput, percentiles, measurement boundaries | Run a small service under increasing offered load; observe when it stops meeting a declared objective | Reproducible workload, raw results, environment record, and a description of the first limiting factor |
| M01 — Synchronous and asynchronous work | Event loop, blocking, non-blocking I/O, promises, CPU work | Compare sequential I/O, bounded overlapping I/O, and CPU-heavy JavaScript placed inside an async function | Predicted versus measured latency and event-loop behavior; explanation of why async syntax does not move CPU work to another core |
| M02 — Processes and threads | Address spaces, isolation, IPC, shared memory, scheduling overhead | Run equivalent CPU work in a bounded thread pool and process pool; inspect process and thread identities; terminate one worker | Correctness checks, CPU and memory observations, communication overhead, and the actual failure boundary |
| M03 — Concurrency and parallelism | In-flight work, CPU parallelism, contention, backpressure | Sweep concurrency under a fixed CPU budget, then vary available CPU capacity; use CPU-heavy and I/O-heavy workloads separately | Throughput, tail latency, memory, errors, and a justified concurrency cap |
| M04 — Memory and CPU budgets | Heap, RSS, buffers, GC, memory growth, CPU throttling, OOM, streaming | Compare buffering with streaming; vary container CPU and memory constraints; distinguish a leak from bounded workload growth | Memory timeline, resource-limit evidence, GC or event-loop observations where applicable, and a resource recommendation |
| M05 — Database bottlenecks | Indexes, access patterns, locks, connection pools, transactions | Increase data size, introduce a slow query, change an index, and vary pool size while observing the database | Query evidence and end-to-end results; explanation of a case where more connections or workers makes behavior worse |
| M06 — Choose a Redis TTL | Freshness, hit rate, invalidation, key cardinality, eviction, stampedes | Compare cache policies and TTLs under a recorded read/write distribution; include a hot key, an update, a cold cache, and Redis unavailability | Freshness checks, origin load, memory, hit rate, tail latency, and a decision tied to key semantics |
| M07 — Durable asynchronous delivery | Queues, acknowledgement, retries, idempotency, ordering, poison jobs | Terminate a worker before a delivery, after the destination commits, and before local success is recorded; replay duplicate inputs | A logical-event ledger demonstrating the declared loss, duplication, and recovery behavior |
| M08 — Slow and failed dependencies | Timeouts, cancellation, retry budgets, backoff, connection reuse, partial failure | Make the destination slow, unavailable, rate limited, or ambiguously successful; interrupt a connection after a side effect | Bounded in-flight work and retry amplification, recorded failure behavior, and an explicit recovery policy |
| M09 — Reproducible delivery | Docker images, configuration, signals, Jenkins stages, artifacts, rollout and rollback | Build a versioned image, run checks in Jenkins, deploy locally, inject a bad version, and recover | Pipeline execution logs, image identity, actual application checks, and evidence of restoring the prior behavior |
| M10 — Service and replica sizing | VM resources, pod requests and limits, placement, per-replica capacity | Measure safe capacity per replica; deploy different replica counts; compare the prediction with whole-system behavior | A sizing calculation, observed results, downstream capacity checks, and a placement-aware failure assumption |
| M11 — Autoscaling | Signals, control delay, readiness, minimum capacity, stabilization, node capacity | Exercise a CPU-based HPA with step and burst load; compare with a queue-based signal when the worker mission supports it | A timeline of load, metric values, desired and ready replicas, queue age, and missed objectives |
| M12 — Pod and node failure | Graceful termination, abrupt failure, rescheduling, placement, recovery time | Compare stopping a process, terminating a pod, draining a node, and abruptly stopping a lab worker node | Observed effects on requests and accepted jobs, recovery timeline, surviving capacity, and remaining single points of failure |
| M13 — Unfamiliar system | Reading code, reconstructing behavior, discriminating hypotheses | Enter an unfamiliar service or a peer-prepared lab variant with a reproducible fault | A useful system map, an evidence-backed diagnosis, a verified change, and an explanation another engineer can follow |
| M14 — Interview and design transfer | Requirements, estimates, trade-offs, architecture, failure analysis | Defend the product design, then adapt it to a new workload or customer constraint without running the lab during the discussion | Explicit assumptions, coherent estimates, alternatives, failure handling, and an honest account of what remains unmeasured |

For M01 and M02, use the runtime's documented mechanisms. Node.js distinguishes event-loop execution, its internal worker pool, and application-created worker threads. Worker threads can execute CPU-intensive JavaScript in parallel; built-in asynchronous I/O usually serves I/O-heavy work more appropriately. Node worker threads have separate JavaScript isolates, with explicit mechanisms for shared memory. See [the event-loop guide](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop) and [worker threads documentation](https://nodejs.org/api/worker_threads.html).

**What a mission actually looks like**

Example: "The delivery API becomes unresponsive while a background transformation runs."

- Establish the expected behavior of the API and record the current implementation.
- Read a short explanation of event-loop execution and CPU versus I/O work.
- Predict the behavior of a synchronous implementation, an async wrapper around the same CPU computation, a thread pool, and a process pool.
- Run the same workload with the same resource budget against each relevant implementation.
- Measure health-route latency, business-operation latency, correct completed work, event-loop delay, CPU, and memory.
- Inspect the cause when a prediction fails. Include serialization overhead and pool startup or warm-up in the experiment record.
- Choose an implementation and verify it against an additional workload that was not used for tuning.
- Explain the mechanism and decision in five minutes. Then consider a one-core environment, a much smaller payload, or an I/O-dominated workload.

The workload target is calibrated to the machine before assessment. A result on one laptop establishes evidence about that implementation and environment; capacity estimates for a different deployment remain hypotheses until validated there.

**How to answer "What should the Redis TTL be?"**

First identify the key's role. A profile cache, session, idempotency record, lock lease, and rate-limit counter have different correctness requirements. A TTL experiment for one role does not establish an appropriate duration for another.

For the tenant configuration cache:

1. Declare the permitted user-visible staleness and which fields can be cached.
2. Record read/write rates, hot-key skew, payload sizes, key cardinality, origin latency, and origin capacity.
3. Compare no cache and several candidate policies. Example TTLs of 5, 30, and 300 seconds are experiment inputs, not recommended defaults.
4. Measure cache hit rate, database work, memory, observed stale reads, and customer-operation latency.
5. Exercise update/read races, cache fill racing with invalidation, synchronized expiry, cold start, and cache failure.
6. Compare periodic expiry with explicit invalidation or versioned keys where the requirement warrants it.
7. Record the chosen policy, evidence, correctness limits, and the change in workload or freshness requirement that would trigger reconsideration.

Expiry and memory-based eviction are different mechanisms. Redis documents [expiration behavior](https://redis.io/docs/latest/commands/expire/) and [eviction policies](https://redis.io/docs/latest/develop/reference/eviction/). A configured TTL controls key expiry; an end-to-end freshness guarantee also depends on what was cached, when it was read, and how writes and cache fills race. A correctness-sensitive deduplication record needs a declared replay window and durable enforcement appropriate to that requirement.

The interview explanation should connect key semantics and workload to the policy, identify failure cases, and describe validation. It should distinguish measured observations from estimates.

**How to answer "How much RAM should this service or VM have?"**

Measure idle usage, steady load, representative bursts, larger payloads, and longer execution. A short successful benchmark can miss growth over time.

Collect application heap metrics, process RSS, relevant buffer/native allocations, container memory accounting, restarts, and GC behavior. Check which metrics overlap rather than adding them blindly. Include the memory cost of queued and in-flight work. Compare bounded concurrency and streaming before assuming that extra RAM is the best intervention.

Choose a budget from the observed working set and peaks, the workload envelope, non-application overhead, and justified headroom. Validate that budget under the declared stress and failure cases. VM sizing also includes the OS, monitoring and runtime agents, and other workloads; a JavaScript heap limit is only one part of that budget.

Separate these mechanisms during experiments:

- CPU quota enforcement can throttle CPU execution.
- Memory pressure can involve reclamation, paging where available, runtime GC, and latency changes.
- Exceeding a container memory limit can cause an OOM kill.
- Linux cgroup v2 provides a `memory.high` mechanism that can throttle allocations through reclaim pressure; its availability and configuration must be checked in the actual environment.

Use the [Docker resource constraints guide](https://docs.docker.com/engine/containers/resource_constraints/), [Kubernetes requests and limits documentation](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/), and [Linux cgroup v2 documentation](https://docs.kernel.org/admin-guide/cgroup-v2.html) to interpret the observed mechanism. Record the kernel, container runtime, and configuration instead of treating every slowdown as "memory throttling."

**How to answer "How many pods should I use?"**

First measure sustainable per-replica capacity while the relevant latency, error, and correctness objectives hold. Keep the workload mix, resource allocation, cache state, and dependency conditions explicit.

An initial estimate under a roughly linear scaling assumption is:

```text
steady-state replicas = ceil(target arrival rate / measured safe per-replica rate)
```

Illustrative calculation only:

- Target: 1,000 requests per second.
- Measured safe capacity: 250 requests per second per replica under the same stated workload and resource budget.
- Initial steady-state estimate: four replicas.
- Initial estimate for maintaining that capacity after losing one replica: five replicas.

Then test the whole system. Uneven routing, shared database limits, connection pools, cache misses, worker contention, and dependencies can invalidate the linear assumption. An added replica also has memory and downstream resource costs.

Surviving one failed replica differs from surviving a failed node that hosts several replicas. Validate placement, surviving node capacity, scheduling constraints, rolling deployment capacity, and recovery behavior. Requests influence scheduling, while limits constrain execution; they answer different parts of the sizing problem. See [Kubernetes resource management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/).

For autoscaling, document the metric and its denominator. CPU utilization targets are relative to resource requests. Scaling also depends on readiness, observation delay, and stabilization. Provisioning more pods requires available scheduling capacity; additional node capacity is a separate concern. See [the HPA documentation](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/).

**Jenkins and Docker must execute the delivery workflow**

The Jenkins mission checks out a revision, runs meaningful correctness checks, builds an identified image, deploys that image to the lab, and checks actual application behavior. It archives reports and demonstrates the intended behavior when a stage fails. A later step tests recovery from a bad rollout using a known previous image and compatible state.

The learner should be able to diagnose a failed build, failed application check, missing configuration, and an unhealthy deployment. Separate the Jenkins controller or build-agent concept from an application process or Kubernetes worker node. Pipeline code belongs in version control; see [Using a Jenkinsfile](https://www.jenkins.io/doc/book/pipeline/jenkinsfile/).

Start with a small local environment and add Jenkins and Kubernetes in their own missions. Pin the chosen runtime and image versions when implementing each lab and record them with the results.

**A mission's completion record**

Each assessed attempt keeps:

- A brief: customer objective, constraints, workload, acceptance conditions, and targeted concepts.
- An initial explanation: assumptions, predictions, and what would disprove them.
- A reproducible implementation and exact commands.
- An environment record: code revision, dependency and image versions, architecture, assigned CPUs, memory, operating system, and relevant runtime settings.
- Raw workload and measurement output, including errors and unsuccessful experiments.
- A short decision record: alternatives, chosen intervention, trade-offs, and revisit triggers.
- A verification result on a fresh variant or repeated workload appropriate to the change.
- A concise interview answer: mechanism, estimates, evidence, limitations, and response to changed constraints.

Command names and folder layout should be established when the first lab is built. This plan does not imply any runnable commands already exist.

**Measurement rules**

- Define offered traffic, accepted traffic, attempted work, and correct completed work separately. Count errors, dropped work, and unfinished work.
- Keep API acknowledgement latency separate from end-to-end delivery latency and queue waiting time.
- Record workload duration, sample count, warm-up, payloads, read/write mix, cache state, skew, and resource allocation. Tail estimates need enough observations to be useful.
- Prefer controlled comparisons that change one important variable at a time. Repeat or broaden measurements when variability or a changed condition could alter the decision.
- Record the load generator's own limits. An arrival-rate test can continue offering work as the service slows; a closed-loop test couples new work to completion. Choose deliberately and report missed or dropped scheduled arrivals. See [k6 open and closed workload models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/).
- Stable averages can help build estimates: average in-flight work is approximately arrival rate multiplied by average time in the measured boundary. This relationship alone does not establish a tail-latency-safe concurrency cap.
- A local replica experiment can demonstrate mechanisms and reveal bottlenecks. It does not establish production capacity or regional resilience without corresponding environment tests.
- Dollar cost requires an explicit deployment and pricing basis. CPU time, allocated memory, and replica-hours can be recorded directly; keep simulated business budgets labeled.

**Game progression and mastery**

The learner has a concept map covering operating systems, runtime execution, networking, storage, caching, distributed work, delivery, capacity, reliability, and business decisions. Record an evidence level for each concept:

| Level | Demonstration |
|---|---|
| Explain | Describe the mechanism and predict a concrete experiment |
| Build | Implement a working example and check its behavior |
| Measure and decide | Find a limit, compare alternatives, and support a choice with evidence |
| Transfer | Diagnose or design an unfamiliar variation, with assistance recorded |

Evidence attaches to a specific attempt, workload, and scope. A later unseen mission checks whether the skill is retained. XP can recognize completed practice; advancement requires the relevant demonstrations. These are learning records, not a validated staff-engineer certification.

Maintain separate records for system outcomes and decision quality. Correctness and the customer objective remain visible alongside latency and cost. Finishing quickly or picking a particular technology does not independently demonstrate mastery.

Useful game mechanics include selecting a mission, revealing an unfamiliar subsystem through investigation, changing a workload after an initial success, revisiting an old decision, and unlocking more complex failure combinations. Learners can use an untimed teaching mode before an assessed attempt. Record hints, documentation use, and AI help so comparisons remain meaningful.

**AI and the learner's responsibilities**

AI can explain prerequisites, help with setup, create repeatable workload fixtures, challenge predictions, and critique an explanation against the experiment record. During assessment, the learner makes the prediction and explains the result; the assistance used is recorded.

Actual code execution and correctness checks establish technical outcomes. A benchmark table generated in prose is not a result. Faults in diagnostic missions should be prepared before assessment, with an evaluator record that is not shown in the learner brief. Design missions can accept several solutions that satisfy the constraints.

The learner should personally implement representative core mechanisms, inspect generated code, and diagnose failures. Increase automation after the learner can explain and verify the behavior being automated.

**Interview practice is part of every mission**

Use three short exercises after a practical result:

1. Explain the mechanism in plain language, including a concrete example.
2. Defend the decision with estimates and evidence, separating measured facts from assumptions.
3. Adapt to changed constraints: a new traffic mix, a stricter freshness requirement, fewer cores, a node failure, or a smaller delivery budget.

Also run occasional full design discussions to practise requirements, boundaries, APIs, data models, capacity estimates, bottlenecks, failure handling, and communication as one coherent conversation. Include questions where there is insufficient information for a precise RAM, TTL, or replica recommendation; the learner should identify the missing inputs and propose a useful estimate and validation plan.

**Local environment and limits**

Use native processes for the first execution-model experiments, container constraints for resource isolation, and a local Kubernetes environment for orchestration. The practical setup must account for the learner's actual hardware before defining benchmark targets.

For example, [kind runs Kubernetes nodes as local containers](https://kind.sigs.k8s.io/). Those nodes share the physical host and its resource and failure boundaries. Stopping one node container can exercise Kubernetes response to that lab failure; it does not demonstrate independence from host failure or availability-zone loss. A planned node drain and an abrupt node failure should be separate exercises.

Longer-term extensions can use separate VMs or deployment environments when the learning objective requires distinct failure domains. Keep those infrastructure choices tied to the question being tested.

**First playable milestone**

Build only the M00–M03 slice first:

- One service, a separate I/O destination, and a load runner.
- A real CPU transformation with equivalent outputs across execution variants.
- Sequential and bounded asynchronous I/O variants.
- A bounded worker-thread pool and process pool.
- A lightweight way to capture latency, errors, correct work, CPU, memory, and event-loop observations.
- A reproducible attempt record and an unseen workload variation.

Finish with a decision about execution model and concurrency under a declared resource budget. The milestone is successful when the learner can run the experiments, explain the behavior, choose an implementation, and handle a changed condition using evidence.

Subsequent missions add resource limits, persistence, caching, delivery automation, orchestration, and failure recovery. Build the training platform only as needed to support this loop.
