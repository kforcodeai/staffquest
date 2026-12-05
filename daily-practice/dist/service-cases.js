(function (root) {
  'use strict';
  root.SQ_DECISIONS.push(
    {
      id: 'checkout-runtime', week: 5, track: 'Runtime and Kubernetes',
      title: 'Checkout pods disappear at peak', artifact: 'Runtime incident handoff',
      brief: 'Checkout returns intermittent 503s after yesterday’s release. The team suggests raising the memory limit or adding another replica. On-call has 15 minutes before the lunch peak.',
      question: 'What observation would distinguish a cgroup memory kill, a bad startup probe, and a process crash? Choose an immediate mitigation and a proof of recovery.',
      facts: [
        'The new revision restarts every 6–9 minutes under traffic. The preceding container state says OOMKilled. The pod is still scheduled and the node has memory headroom.',
        'JavaScript heap stays near 90 MiB. Container working set approaches its 256 MiB limit. Logs show large CSV streams opening alongside checkout traffic.',
        'The stable revision has a compatible schema and no CSV streaming feature. Only two of six serving endpoints are on the new revision.'
      ],
      options: ['Disable exports on the new revision and drain it from checkout traffic.', 'Roll back the affected revision.', 'Temporarily raise the measured limit and reserve capacity for the other workloads.'],
      prompts: ['Which version, endpoint set, and customer operation are affected?', 'How would you make separate measurements for managed heap, process RSS and cgroup pressure?'],
      review: [
        ['Separate observation from cause', 'OOMKilled narrows the failure to a memory kill. It does not establish a heap leak. Compare cgroup memory events, process RSS, external buffers and retained memory after exports finish. A startup probe failure shows probe events and termination timing. A crash has its own exit code, logs or core dump.'],
        ['Make the smallest reversible change', 'If the export flag responds promptly, disable it and verify a reduction in memory and checkout errors. Rollback is quicker if flags are uncertain and the serving contract is compatible. A larger limit can buy time after checking scheduling, node capacity and whether memory will grow without bound.'],
        ['Prove the fix', 'Replay slow-consumer exports with bounded buffering and compare cgroup memory, restarts, ready endpoints and accepted checkout outcomes at the same load. Record an alert tied to customer impact and name the next owner.']
      ],
      interview: 'Explain why a container can be OOM-killed with a flat language heap. The node now shows MemoryPressure. What new evidence do you need?',
      source: ['Debug Pods', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/'],
      variant: {
        question: 'The memory graphs are now flat. The kubelet restarts the pod after 30 seconds, but startup migrations take 50 seconds. Change your diagnosis and release plan.',
        review: [['Separate readiness from process survival', 'Inspect the probe events and startup times. Use a measured startup probe budget or move the migration out of the serving process. Gate readiness on serving ability and test drain behavior. Keep liveness focused on a stuck process.']]
      }
    },
    {
      id: 'checkout-error-budget', week: 18, track: 'SLOs and product judgment',
      title: 'The dashboard says 99.9%, but VIP orders fail', artifact: 'Alert and product decision',
      brief: 'An order confirmation outage hits a small cohort during an important customer migration. You have one sprint and must decide whether to page, revise the SLI, or pause the launch.',
      question: 'Define a user-facing SLI, calculate current burn and choose an immediate product response. What evidence would justify relaxing your response?',
      facts: [
        'Target: 99.9% of eligible checkout attempts finish correctly within 2 seconds over 30 days. In 30 minutes, 60 of 20,000 attempts failed that definition.',
        'The VIP payment-method cohort sent 200 requests and had 40 failures. The HTTP metric sees only 15 of the 60 failures because some 200 responses leave orders unresolved.',
        'Support can stop adding new customers to the migration. The current cohort can safely use its legacy payment path with a modest manual reconciliation cost.'
      ],
      options: ['Pause the migration and route the cohort to the tested fallback.', 'Keep the cohort running under an explicit time and loss limit.', 'Pause all checkout feature rollouts until the SLI and correctness checks are reliable.'],
      prompts: ['What is the numerator and eligible denominator? What is your independent correctness signal?', 'Separate a paging decision from a launch decision. Name who owns each.'],
      review: [
        ['Calculate with the right denominator', '60 / 20,000 is 0.3%, or 3× the allowed 0.1% bad-event fraction. The cohort failure fraction is 20%. Count timeout and correctness failures once per eligible attempt. Pair a short window with a longer window for an actionable continuous burn alert.'],
        ['Manage the customer risk now', 'Pause cohort entry and use the safe fallback while you reconcile unresolved orders. A longer timebox can make sense if the cohort can tolerate reversibility and the loss cap is enforceable. A release pause is appropriate if wider changes cannot be verified against a reliable signal.'],
        ['Measure recovery and watch sparsity', 'Verify an independently observed checkout and paid-order reconciliation for the cohort. A cohort-specific synthetic check or absolute bad-event threshold can help where low counts make ratios noisy. Keep labels bounded and investigate with a trace or authorized logs.']
      ],
      interview: 'Design an alert for a small but important cohort and explain which threshold should wake a person versus create a ticket.',
      source: ['Alerting on SLOs', 'https://sre.google/workbook/alerting-on-slos/'],
      variant: {
        question: 'A delayed collector double-counts retries after an outage. Support still sees ten unresolved orders. How do you act while restoring confidence in the SLI?',
        review: [['Use an independent denominator', 'Keep the customer mitigation while reconciling request IDs against durable outcomes. Compare collector freshness and deduplication with an independent synthetic observation. Declare recovery after confirming the order states and the measurement path.']]
      }
    },
    {
      id: 'checkout-node-loss', week: 22, track: 'Cloud reliability and cost',
      title: 'A zone is quiet and the queue keeps growing', artifact: 'Recovery and capacity ADR',
      brief: 'The regional GKE cluster lost a zone. Checkout stays up and receipts fall behind. Finance can fund one change this month. Two operators share on-call.',
      question: 'Choose a recovery action and the simplest ongoing capacity design that satisfies the receipt promise. State what you would test before spending more.',
      facts: [
        'New receipts arrive at 150/s. Surviving workers sustainably commit 110/s. The oldest unprocessed message is 180 seconds old. The product promises receipts within five minutes.',
        'The recovery node pool has quota for more nodes but its pods remain Pending. Events show zone-scoped volume affinity on the worker pods. The source of truth is the regional database; the worker volume holds a rebuildable working directory.',
        'Downstream provider safe capacity is 220 receipts/s. Idempotency state is held in the transaction database and the provider accepts a stable request key.'
      ],
      options: ['Move rebuildable local state to ephemeral storage and spread stateless workers across zones.', 'Keep workers tied to zonal storage and add a tested recovery pool that replays from durable state.', 'Buy more nodes for normal traffic and keep the existing scheduling constraints.'],
      prompts: ['What is the net backlog growth rate and guaranteed headroom after recovery?', 'Which part needs durability and which part only needs to survive long enough to complete work?'],
      review: [
        ['Identify the binding constraint', 'Backlog grows by 40 receipts/s during the degraded state. More nodes cannot satisfy existing volume affinity by themselves. At 220/s, normal input leaves 70/s to drain accumulated work. Include oldest age and recovery time, plus observed throughput with one zone absent.'],
        ['Spend on the customer promise', 'Remove zone-bound scratch storage if it is genuinely rebuildable. Prove ordering and replay using durable state, then spread workers and rehearse losing capacity. A carefully run recovery pool can win if latency or locality demands storage. Keep provider concurrency and retry budgets within measured limits.'],
        ['Verify and hand off', 'Compare ready replicas per zone, scheduling events, queue age and durable receipt effects. Test node disruption, application readiness and idle capacity cost. Record the threshold that would justify a larger standby fleet.']
      ],
      interview: 'Show how your backlog changes if arrivals rise while the provider quota stays fixed. Distinguish zone failure from a regional dependency failure.',
      source: ['Topology spread constraints', 'https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/'],
      variant: {
        question: 'A new endpoint needs a non-rebuildable regional data store with ten minutes of restore lag. What belongs in the RPO, RTO and failback plan?',
        review: [['Demonstrate recovery from a customer operation', 'Separate loss of acknowledged data from replayable lag. Establish write authority before failover and failback. Measure the elapsed time until reconciled writes succeed and the gap between recovered and acknowledged commits.']]
      }
    },
    {
      id: 'checkout-interview', week: 24, track: 'Interview practice',
      title: 'Defend your service in a mock interview', artifact: 'Mock interview notes',
      brief: 'Work through coding, diagnosis, design and a short ownership story using the same system you operated. Ask a peer to change one constraint after your first answer.',
      question: 'Implement or outline the event reducer, explain the bottleneck from a real artifact, choose a receipt architecture, and describe your own contribution.',
      facts: [
        'Coding, 25 minutes. Events arrive as (tenant, order, version, status). Return the highest version per tenant and order in order of first appearance. Reject conflicting statuses for any identical tenant, order and version, even when that version is no longer current.',
        'Debugging, 10 minutes. Use a trace or lab artifact you produced. Walk through two hypotheses, how you ruled one out, and what proved recovery.',
        'Design, 20 minutes. Orders peak at 200/s. Receipts are due in five minutes. Workers stop for 60 seconds, recover at 260/s, and continue receiving 200/s. Each order may produce one customer-visible receipt.',
        'Ownership, 5 minutes. Describe a decision you made, your teammate’s contribution, the evidence you used, and what you changed after feedback.'
      ],
      options: ['Start with a synchronous provider call and accept the coupled deadline.', 'Persist intent and process receipts asynchronously.', 'Use a managed durable workflow if additional steps require it and your team can operate it.'],
      prompts: ['Run your examples by hand first. Include tenant boundaries and a late conflicting old event.', 'Use a lab or a genuine work story and identify which it is.'],
      review: [
        ['Coding rubric', 'Store status by scoped entity and version so an old conflict is still detectable, plus a highest-version entry per entity. Use an unambiguous tuple representation. The input scan is O(n) expected time with hash maps and O(n) space in the worst case. First appearance defines output ordering. Test empty input, ties, duplicates, out-of-order arrivals and identical order IDs across tenants.'],
        ['Design arithmetic and guarantees', 'The outage adds 12,000 receipts. Net drain is 60/s, so clearing the accumulated queue takes 200 seconds after recovery under these rates. That alone does not prove the five-minute promise for each receipt. Check oldest age, additional retries and delivery order. Compare API latency, replay safety and operational complexity for both designs.'],
        ['Evidence and collaboration', 'A strong debugging explanation gives a scoped symptom, a disconfirming observation and a customer-level recovery check. A strong ownership story distinguishes your actions from team actions, gives a measurable outcome, and describes feedback without inventing experience.']
      ],
      interview: 'Ask your interviewer to constrain memory, lower the provider limit, or withhold a metric. Explain how the trade-off changes before redesigning.',
      source: ['OpenAI interview guide', 'https://openai.com/interview-guide/'],
      variant: {
        question: 'The event stream is unbounded and events can arrive up to 24 hours out of order. The receipt provider now permits only 210/s. What guarantees need renegotiation?',
        review: [['Bring constraints forward', 'State the bounded conflict-detection window or use durable state. The 12,000-item backlog takes 1,200 seconds to clear at 10/s net throughput. Model individual send times, queue age and failure retries, then revisit the promise or obtain capacity for defensible recovery.']]
      }
    },
    {
      id: 'checkout-ai-summary', week: 24, track: 'AI systems elective',
      title: 'A faster model invents refund promises', artifact: 'AI release evaluation plan',
      brief: 'Support wants a read-only assistant that drafts checkout answers from order records and policy. A cheaper model cuts p95 latency but has started inventing eligibility on edge cases.',
      question: 'Choose a rollout posture with acceptance thresholds for correctness, latency and cost. How will agents recover when retrieval, a tool call or the model fails?',
      facts: [
        'On 200 held-out examples, the candidate matches the baseline on routine cases but invents a refund promise on 4 of 25 policy exceptions. Agents are required to approve every draft.',
        'Candidate p95 is 1.3 seconds versus 2.7 seconds. Per-draft inference cost drops from $0.018 to $0.007. Exports and payment changes remain human-operated workflows.',
        'The order-status tool uses tenant-scoped reads. Audit records track retrieval source IDs, prompt version, model and the agent’s disposition.'
      ],
      options: ['Keep the candidate in shadow and collect reviewed edge cases.', 'Route a well-defined low-risk cohort to the faster model with a human fallback.', 'Keep a deterministic policy template as default and add generation only when it demonstrably helps.'],
      prompts: ['What harms can an approved-looking draft cause even with a human in the loop?', 'What safe behavior should a missing source, slow tool or unavailable model trigger?'],
      review: [
        ['Measure the task that matters', 'Track supported-policy claims and critical incorrect promises by cohort, alongside approved drafts per minute, p95 and cost per approved answer. Keep held-out cases separate from prompt iteration, label the hardest cases with reviewers, and track sample sizes. The 4 of 25 signal warrants investigating rather than promoting on average latency.'],
        ['Keep the system operable', 'Return a measured timeout, show cited order/policy evidence, and offer a deterministic fallback or human-only queue. Apply tenant authorization at the data boundary. Evaluate the full retrieval and tool pipeline, version its artifacts together, and record a rollback switch.'],
        ['Earn scope', 'Shadow mode avoids exposing faulty drafts. A scoped rollout can win after measuring a reliable eligibility filter and the operating cost of two paths. A template is simpler when policy decisions are deterministic and generation provides little incremental value.']
      ],
      interview: 'Describe how you would evaluate a new embedding model and a changed policy independently. Which evidence would convince you to ship each?',
      source: ['Evaluation best practices', 'https://developers.openai.com/api/docs/guides/evaluation-best-practices'],
      variant: {
        question: 'Retrieval is correct but the model times out during peak support demand. The template handles 70% of questions. Compare a fallback and a second model provider.',
        review: [['Budget the fallback', 'Cap the overall draft deadline and concurrency. Compare coverage, costs, policy accuracy and shared failure dependencies. Prefer a tested deterministic fallback where it meets the support need, with a clearly owned manual route for the rest.']]
      }
    }
  );
})(globalThis);
