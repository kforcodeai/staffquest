/* Staff Mindset Gym: original, fictional scenarios. Commit your reasoning before the expert analysis opens. */
(function (root) {
  'use strict';
  root.SQ_MINDSET = {
    loop: ['Clarify the goal', 'Map the system', 'Name assumptions', 'Test cheaply', 'Decide & size the bet', 'Verify outcome', 'Write it down'],
    groups: [
      {id: 'diagnose', title: 'See clearly', blurb: 'Separate what you know from what you assume. Find the cause, not the loudest symptom.'},
      {id: 'decide', title: 'Decide well', blurb: 'Compare real options. Size the bet by how reversible it is. Choose the simplest thing that meets the goal.'},
      {id: 'lead', title: 'Lead & communicate', blurb: 'Write decisions down, review designs kindly and firmly, run incidents, and build systems others can operate.'}
    ],
    numbers: [
      ['L1 cache / main memory read', '~1 ns / ~100 ns'],
      ['Redis GET in the same zone', '~0.2–1 ms round trip'],
      ['Postgres indexed point read', '~1–5 ms incl. network'],
      ['Same-region cross-zone hop', '~0.5–2 ms'],
      ['US ↔ Europe round trip', '~70–100 ms'],
      ['Seconds in a day', '86,400 (≈ 10⁵)'],
      ['1M requests/day', '≈ 12 requests/s average'],
      ['99.9% monthly availability', '43.2 min of error budget'],
      ['99.99% monthly availability', '4.3 min of error budget'],
      ['Peak vs average traffic', 'often 2–10×; measure yours'],
      ['A loaded engineer-month', 'often > $15k; count it as a cost'],
      ['Retries across 3 layers × 3 attempts', 'up to 27× load on the bottom']
    ],
    skills: [
      {
        id: 'first-principles', group: 'diagnose', title: 'Reason from first principles',
        move: 'Ask what must physically be true for the symptom to occur. Do not reach for the fashionable fix.',
        why: 'Most bad fixes come from pattern-matching on a label ("Redis doesn’t scale") instead of the mechanism (one slow command blocks a single-threaded executor).',
        junior: '“Single Redis can’t handle our load. We need Redis Cluster.”',
        staff: '“Redis runs commands one at a time. A p99 spike every 60 seconds means something is blocking that thread. Let’s find the command before we change the topology.”',
        questions: ['What is the resource that is actually saturated (CPU, a lock, a thread, a connection, the network)?', 'What does the mechanism guarantee, and what does it not?', 'Would the proposed fix change that mechanism, or only the label around it?', 'What is the cheapest observation that would prove me wrong?'],
        diagram: {type: 'chain', nodes: ['p99 spikes to 900 ms every 60 s', 'All clients wait at the same moment', 'The single command thread is busy', 'One O(N) command: HGETALL on a 380 MB hash, run by a cron'], caption: 'Follow the mechanism down until you reach something you can change.'},
        interview: 'In system design rounds, derive limits from mechanisms (“one thread, ~100k simple ops/s, so…”) rather than quoting products.',
        weeks: [1, 10, 12],
        drill: {
          type: 'choose',
          scenario: 'Your NestJS session API uses one Memorystore Redis primary. Every minute p99 jumps from 4 ms to 900 ms for about 2 seconds, then recovers. Average CPU on Redis is 35%. A teammate opens a ticket: “Migrate to Redis Cluster — single Redis doesn’t scale.”',
          facts: ['Traffic is ~12k ops/s and flat over the day.', 'SLOWLOG shows `HGETALL tenant:settings:all` taking 1.6 s, once per minute, from a reporting cron.', 'That hash has grown to 380 MB over two years.'],
          ask: 'What do you do first?',
          options: [
            {label: 'Migrate to Redis Cluster (about two weeks of work).', cost: 3, complexity: 3, risk: 2, analysis: 'A key lives on exactly one slot, so the 380 MB hash still lands on one shard and still blocks it. You pay for client changes, cross-slot limits and new failure modes, and the spike remains.'},
            {label: 'Scale the instance up to a bigger memory tier.', cost: 2, complexity: 1, risk: 1, analysis: 'Easy and reversible, but command execution is still single-threaded. A bigger box runs the same 1.6 s O(N) command almost as slowly. You spend money and learn little.'},
            {label: 'Stop the cron’s full-hash read, then split the big key and read only the fields needed (HMGET/HSCAN).', cost: 1, complexity: 1, risk: 1, analysis: 'This targets the mechanism directly. Pausing or rewriting the cron removes the spike within minutes. Splitting the key prevents it from coming back. Verify by watching p99 and SLOWLOG at the next minute boundary.'},
            {label: 'Put an in-process cache in front of Redis in every API pod.', cost: 1, complexity: 2, risk: 2, analysis: 'This hides the spike for cached reads, but it adds staleness and invalidation work. The cron still blocks every uncached command. It treats the symptom.'}
          ],
          best: 2,
          expert: 'Redis executes commands on one thread. One O(N) command over a huge key stalls every client, so the spikes line up with the cron. Neither sharding nor a bigger instance changes that. Removing the full-hash read is cheap, fast and reversible. Then add a guardrail: alert on SLOWLOG entries above 10 ms and on keys larger than a set size (`redis-cli --bigkeys` or memory sampling).',
          flip: 'If CPU were a steady 90% from many small commands and traffic were growing 3× a year, horizontal sharding would become a reasonable conversation. That is a capacity problem, not a blocking problem.'
        }
      },
      {
        id: 'diagnostic-questions', group: 'diagnose', title: 'Ask the right diagnostic questions',
        move: 'In the first five minutes, ask questions that shrink the search space: what changed, who is affected, and is it getting worse?',
        why: 'Good questions cut the hypothesis space in half. Bad questions feel productive but leave every cause equally likely.',
        junior: 'Opens the code and starts reading the checkout service from the top.',
        staff: '“Is this every tenant or one cohort? Did anything change in the last hour? Is the error rate rising, flat or recovering? What does the customer actually see?”',
        questions: ['What changed (deploys, flags, config, traffic, dependencies, certificates)?', 'Who is affected: all users, a region, a version, a tenant tier, a client type?', 'When did it start, and is it getting worse?', 'What does the customer experience, in numbers?', 'What do we already know is healthy?'],
        diagram: {type: 'flow', nodes: ['What does the customer see?', 'Who is affected?', 'What changed?', 'Worse, flat or recovering?', 'Pick one test'], hot: 2, caption: 'Each question removes a whole class of causes before you open any code.'},
        interview: 'In debugging interviews, ask scoping questions aloud before proposing fixes. Interviewers score the order of your questions.',
        weeks: [1, 3, 18],
        drill: {
          type: 'sort',
          scenario: 'You are paged at 14:05: “Checkout error rate 6% (normal 0.2%).” You have five minutes before the first status update.',
          ask: 'Sort each question: ask it in the first five minutes, or park it for later.',
          buckets: ['Ask now', 'Park for later'],
          items: [
            {text: 'Did anything deploy, change a flag or change config in the last 2 hours?', bucket: 0, why: 'Most incidents follow a change. This is the highest-yield question.'},
            {text: 'Is it all tenants, one region, one app version or one payment method?', bucket: 0, why: 'Scope points you to the component and sets the severity.'},
            {text: 'Is the error rate rising, flat or recovering?', bucket: 0, why: 'This sets urgency and tells you whether the cause is still active.'},
            {text: 'Who wrote the code in the failing endpoint?', bucket: 1, why: 'Blame doesn’t shrink the search space. You may need an expert later, not an author now.'},
            {text: 'Should we move checkout to a separate service next quarter?', bucket: 1, why: 'This is an architecture discussion. Note it for the postmortem.'},
            {text: 'What does the customer see: an error page, a slow spinner, or a double charge?', bucket: 0, why: 'Customer impact decides the mitigation, and double charges change everything.'},
            {text: 'What is the exact root cause in the code?', bucket: 1, why: 'Mitigate first. The root cause often becomes clear only after the bleeding stops.'},
            {text: 'Which dependencies are healthy right now (DB, Redis, payment provider status)?', bucket: 0, why: 'Ruling out healthy components is as valuable as finding the broken one.'}
          ],
          expert: 'The first five minutes are about scope, change and trend. They decide severity, who to page and the first safe mitigation, often a rollback or a flag. Root cause, ownership and redesign are real questions, but they don’t help the customer in the next ten minutes.'
        }
      },
      {
        id: 'hidden-assumptions', group: 'diagnose', title: 'Identify hidden assumptions',
        move: 'For every design sentence, ask “what must be true for this to work?” Then ask what happens when it isn’t.',
        why: 'Systems fail at the assumptions nobody wrote down: clocks agree, a message arrives once, a job finishes before its lock expires.',
        junior: 'Reads the design and checks that the happy path works.',
        staff: 'Rewrites each line as “this assumes X” and asks for the evidence or the guardrail behind every X.',
        questions: ['What must be true for this line to hold?', 'Who guarantees it: the platform, the vendor, our code, or nobody?', 'What happens to customers when it is false?', 'How would we notice?'],
        diagram: {type: 'quad', x: 'Impact if wrong', y: 'Likelihood it is wrong', quads: [['Watch', 'Likely but harmless. Monitor it.'], ['Fix before launch', 'Likely and harmful. Design it out or add a guardrail.'], ['Ignore for now', 'Unlikely and cheap. Write it down.'], ['Test it', 'Rare but severe. Prove it with a chaos test or a game day.']], fills: ['#edf2ff', '#fff1e8', '#f3f6fb', '#fff7e0'], caption: 'Rank assumptions by likelihood and impact, then spend effort top-right first.'},
        interview: 'Say your assumptions out loud in design rounds (“I’m assuming at-least-once delivery, so the consumer must be idempotent”).',
        weeks: [11, 20, 21],
        drill: {
          type: 'spot',
          scenario: 'A teammate’s design for “Send each invoice exactly once” in your billing worker (GKE, Pub/Sub, Redis).',
          ask: 'Flag every line that hides a risky assumption. Then write one review comment.',
          doc: {title: 'Design: invoice sender', lines: [
            {text: 'A Cloud Scheduler job publishes one message per tenant to the `invoices-due` Pub/Sub topic at 02:00 UTC.', flaw: ''},
            {text: 'Pub/Sub delivers each message exactly once, so each tenant’s invoice is sent once.', flaw: 'Pub/Sub delivers at least once by default. Exactly-once delivery is an opt-in pull-subscription feature with its own limits, and it never covers the side effect (the email). The consumer must be idempotent.'},
            {text: 'Before sending, the worker takes a Redis lock `lock:invoice:{tenant}` with a 30 s TTL.', flaw: ''},
            {text: 'Invoices take 5–20 s to render, so the lock never expires mid-send.', flaw: 'This assumes no GC pause, slow PDF render, network stall or node preemption. When the lock expires mid-send, a second worker sends again. You need a fencing token or a durable “sent” record.'},
            {text: 'The worker records `sent_at` in Postgres after the email provider returns 200.', flaw: 'This assumes the process never crashes between the provider call and the commit. A crash there causes a resend on redelivery. Use an idempotency key with the provider, or record intent first.'},
            {text: 'Worker pods drain in-flight messages on SIGTERM within the 30 s grace period.', flaw: ''},
            {text: 'All worker clocks are in sync, so `due_date <= now()` is evaluated consistently.', flaw: 'Clock skew between nodes is small but nonzero. Evaluate time-based eligibility in one place (the DB’s `now()`) rather than on each worker.'},
            {text: 'Failed sends go to a dead-letter topic after 5 attempts and page the billing on-call.', flaw: ''}
          ]},
          prompt: 'Write one constructive review comment for the riskiest line (assumption → consequence → suggestion).',
          expert: 'Four lines rest on assumptions that will eventually be false: exactly-once delivery, a lock that outlives the work, no crash between side effect and record, and agreeing clocks. They share one fix: make the side effect idempotent with a durable key (tenant + billing period) checked inside a transaction, and pass the same key to the email provider. Then duplicates become harmless, whatever the queue or lock does.'
        }
      },
      {
        id: 'symptom-vs-cause', group: 'diagnose', title: 'Separate symptoms from root causes',
        move: 'Sort every observation into symptom, amplifier or cause. Fix the cause, remove the amplifier, and use the symptom to verify.',
        why: 'The loudest graph is usually a symptom. Fixing symptoms (more pods, bigger DB) often makes the outage worse.',
        junior: '“The DB CPU is at 95%. Let’s upgrade the database.”',
        staff: '“DB CPU is a symptom. What started using it? Something changed at 10:12, and the autoscaler then multiplied connections.”',
        questions: ['Which observation appeared first?', 'Would removing this observation stop customer impact, or only hide it?', 'Is something multiplying the problem (retries, autoscaling, cache misses)?', 'What single change explains every symptom?'],
        diagram: {type: 'chain', nodes: ['Customers see 504s (symptom)', 'API waits 2 s for a DB connection (symptom)', 'HPA scales pods 6 → 20, opening 3× the connections (amplifier)', 'Migration dropped the index on orders.tenant_id; each query scans 40M rows (root cause)'], caption: 'The cause sits at the bottom. The amplifier explains why it got worse after the cause began.'},
        interview: 'In incident stories (behavioural rounds), name the root cause and the amplifier separately. It shows depth.',
        weeks: [3, 9, 18],
        drill: {
          type: 'sort',
          scenario: 'Postmortem of a 40-minute checkout outage. The timeline is in the facts below. Classify each observation.',
          ask: 'Sort each observation as a symptom, an amplifier or the root cause.',
          buckets: ['Symptom', 'Amplifier', 'Root cause'],
          items: [
            {text: 'Customers saw HTTP 504 from the load balancer.', bucket: 0, why: 'This is what users experience. It tells you something is slow, not what.'},
            {text: 'Cloud SQL CPU rose to 95%.', bucket: 0, why: 'Real and important, but it is the result of the expensive queries.'},
            {text: 'A migration at 10:12 replaced an index and left `orders.tenant_id` unindexed.', bucket: 2, why: 'This is the change that turned millisecond lookups into full scans. Restoring the index ends the incident.'},
            {text: 'The HPA scaled API pods from 6 to 20 on CPU, each with a pool of 10 connections.', bucket: 1, why: 'More pods meant more concurrent slow queries and connection exhaustion. Scaling multiplied the damage.'},
            {text: 'Clients retried failed checkouts up to 3 times with no backoff.', bucket: 1, why: 'Retries without backoff added roughly 3× load at the worst moment.'},
            {text: 'API p99 rose from 180 ms to 30 s.', bucket: 0, why: 'This shows how bad things got, not why.'},
            {text: 'Pool wait time (time waiting for a DB connection) rose to 2 s.', bucket: 0, why: 'Pool waits point to the DB being slow or saturated. They are evidence, not the cause.'}
          ],
          expert: 'One change, the missing index, explains every symptom. Two amplifiers turned a slowdown into an outage: autoscaling on CPU that multiplied DB connections, and retries without backoff. The permanent fixes are separate. Restore the index and add a migration check (EXPLAIN on hot queries in CI). Cap total DB connections, for example with PgBouncer and pool size × max pods ≤ DB limit. Add retry budgets with jitter.'
        }
      },
      {
        id: 'incomplete-information', group: 'diagnose', title: 'Decide with incomplete information',
        move: 'When you can’t know yet, compare the cost of being wrong in each direction. Take the cheapest reversible action that bounds the worst case.',
        why: 'Waiting for certainty is itself a decision, and during privacy, security or data-loss events it is usually the most expensive one.',
        junior: '“I can’t reproduce it, so I’ll wait for more reports.”',
        staff: '“We have one credible report of cross-tenant data. Being wrong about ‘it’s nothing’ is catastrophic. Being wrong about ‘contain it’ costs an hour of a minor feature. Contain, preserve evidence, investigate.”',
        questions: ['What is the worst plausible outcome if I do nothing?', 'What is the cost if I act and turn out to be wrong?', 'Which action is cheap to undo?', 'What evidence would change my mind, and how soon can I get it?'],
        diagram: {type: 'quad', x: 'Cost of being wrong', y: 'Reversibility of the action', quads: [['Act now', 'Cheap to undo. Just do it and watch.'], ['Act now, carefully', 'High stakes but undoable. Contain first.'], ['Decide fast, low ceremony', 'Hard to undo but low stakes. Pick and move on.'], ['Slow down', 'Hard to undo and high stakes. Get more evidence and a second reviewer.']], caption: 'Uncertainty is normal. Match the size of the step to how easily it can be undone.'},
        interview: 'When asked “what would you do with limited information?”, describe a bounded, reversible first step and what evidence would change your plan.',
        weeks: [1, 17, 18],
        drill: {
          type: 'choose',
          scenario: 'Friday 16:40. One customer emails a screenshot: their invoice PDF shows another company’s name in the header. Support cannot reproduce it. PDFs are rendered by a worker and cached in a shared GCS bucket keyed by `invoice-{number}.pdf`.',
          facts: ['Invoice numbers restarted per tenant after last week’s release. Before that they were global.', 'About 300 invoice PDFs are downloaded per hour. Customers can also see invoice data as HTML in the app.', 'Disabling the PDF download button is a feature flag that takes 1 minute.'],
          ask: 'What do you do in the next 30 minutes?',
          options: [
            {label: 'Wait until it can be reproduced. One screenshot is not proof.', cost: 1, complexity: 1, risk: 3, analysis: 'The cache key no longer includes the tenant now that numbers restart per tenant, which makes collisions plausible. Every hour of waiting can leak about 300 more documents. The cost of being wrong is regulatory and reputational.'},
            {label: 'Flag off PDF downloads now, open a privacy incident, keep the bucket and access logs, and fix the cache key to include the tenant.', cost: 1, complexity: 1, risk: 1, analysis: 'This takes a minute, is fully reversible and bounds the blast radius at once. HTML invoices keep customers working. Preserved logs let you work out who saw what, which you will need for any notification.'},
            {label: 'Roll back last week’s release.', cost: 2, complexity: 2, risk: 2, analysis: 'This may stop new collisions, but it also undoes other changes. Cached PDFs that already collide stay in the bucket and keep being served. It doesn’t contain the problem.'},
            {label: 'Delete the whole PDF cache bucket.', cost: 1, complexity: 1, risk: 2, analysis: 'This stops collisions until the cache refills, and then they come back. It also destroys the access evidence you need to work out who was exposed. That evidence can’t be recovered.'}
          ],
          best: 1,
          expert: 'The costs are lopsided. A minute of a minor feature against possible cross-tenant exposure. Pick the smallest reversible action that bounds the worst case: flag off PDFs, keep the evidence, and declare the incident early so legal and privacy people get time. Then fix the cache key with a tenant prefix, regenerate the affected PDFs, and use access logs to scope who downloaded what. Certainty comes after containment.',
          flip: 'If the evidence pointed to a rendering bug inside one tenant (wrong logo, same company), it would be a lower-severity bug. You would investigate during working hours without disabling anything.'
        }
      },
      {
        id: 'second-order', group: 'diagnose', title: 'Think in second-order consequences',
        move: 'For each fix, ask “and then what?” twice. Look at load, cost, duplicates and the people who will operate it.',
        why: 'The first-order effect of a fix is usually the one you wanted. The second-order effect is the next incident.',
        junior: '“Payment calls fail sometimes. Let’s retry 5 times.”',
        staff: '“If the provider is overloaded, 5 retries multiply its load 5× and hold our connections 5× longer. Without an idempotency key, a slow success plus a retry means a double charge.”',
        questions: ['What does this change do to the load on the thing that is already struggling?', 'What happens to resources we hold while waiting (threads, connections, memory)?', 'Can this cause a duplicate, a reorder or stale data?', 'What new thing will on-call need to understand?'],
        diagram: {type: 'bars', items: [['No retries', 1, '1× load'], ['1 layer × 3 attempts', 3, '3×'], ['2 layers × 3 attempts', 9, '9×'], ['3 layers × 3 attempts', 27, '27× on the bottom service']], hot: 3, caption: 'Retries multiply across layers. A well-meant fix becomes a retry storm.'},
        interview: 'After proposing a design, add “the trade-off is…” and “this creates a new risk of…”. It shows maturity.',
        weeks: [8, 12, 14],
        drill: {
          type: 'choose',
          scenario: 'Your checkout API calls a payment provider with a 2 s timeout. About 1.5% of calls time out at peak and customers see errors. A PM asks for “retries so customers stop seeing failures”.',
          facts: ['The provider’s status page shows elevated latency at peak, and its rate limit is 300 requests/s.', 'Your peak is 180 requests/s, and the NestJS service holds an HTTP connection while waiting.', 'The provider supports an `Idempotency-Key` header, but you don’t send it today.'],
          ask: 'What retry design do you choose?',
          options: [
            {label: 'Retry up to 5 times immediately.', cost: 1, complexity: 1, risk: 3, analysis: 'At peak, 5 immediate retries can push load toward 300 requests/s and hit the rate limit just when the provider is slow. Without an idempotency key, a timeout that actually succeeded plus a retry charges twice.'},
            {label: 'Send an idempotency key, retry at most 2 times with exponential backoff and jitter, and cap retries to about 10% of traffic.', cost: 1, complexity: 2, risk: 1, analysis: 'The idempotency key makes retries safe against double charges. Backoff and jitter avoid synchronized bursts. The retry budget stops a slow provider turning into a storm. Total wait still fits the user’s patience if you shorten each attempt’s timeout.'},
            {label: 'Raise the timeout from 2 s to 10 s instead of retrying.', cost: 1, complexity: 1, risk: 2, analysis: 'Fewer failures, but each slow call holds a connection 5× longer. At 180 requests/s that exhausts your pool and slows every other endpoint. It moves the failure rather than fixing it.'},
            {label: 'Accept the order, then charge asynchronously through a queue with retries.', cost: 2, complexity: 3, risk: 2, analysis: 'This works well for non-interactive flows and removes the user-facing timeout. But it changes the product: customers must be told “payment pending”, and you need failure handling for declined cards after the order is accepted.'}
          ],
          best: 1,
          expert: 'Retries are only safe when the operation is idempotent and the extra load is bounded. Option B makes the side effect safe (idempotency key) and bounds the load (few attempts, backoff, jitter, budget). Then watch the second-order signals: provider 429s, your pool waits, and duplicate-charge reconciliation, which should stay at zero.',
          flip: 'If the business can accept “payment pending” (B2B invoicing, for example), the async design (D) is the most robust. It turns a latency problem into a queue you can drain at the provider’s pace.'
        }
      },
      {
        id: 'failure-patterns', group: 'diagnose', title: 'Recognise common failure patterns',
        move: 'Name the pattern quickly: retry storm, stampede, resource exhaustion, bad change, hot partition, or split brain. Each name comes with a standard first move.',
        why: 'Most outages are re-runs of maybe a dozen patterns. Naming one turns panic into a playbook.',
        junior: 'Treats every incident as brand new.',
        staff: '“Load spiked right after the cache flush and every miss hits the DB. That’s a stampede. Coalesce requests and warm the hot keys.”',
        questions: ['Did this start right after a change? (bad change)', 'Is load multiplying on itself? (retry storm, stampede)', 'Is something running out: connections, memory, disk, ports, file descriptors? (exhaustion)', 'Is one key, tenant or partition much hotter than the rest? (hot spot)'],
        diagram: {type: 'loop', nodes: ['Dependency slows', 'Callers time out', 'Callers retry', 'Load rises further'], center: 'Retry storm: a feedback loop', caption: 'Feedback loops are the signature of the worst outages. Break the loop (backoff, shed load, circuit breaker).'},
        interview: 'Name patterns explicitly in system design: “to avoid a thundering herd on expiry, I’d add jittered TTLs and request coalescing.”',
        weeks: [8, 10, 12],
        drill: {
          type: 'sort',
          scenario: 'Six short incident stories from different teams across the company, pulled from last quarter’s postmortems.',
          ask: 'Match each story to its failure pattern.',
          buckets: ['Retry storm', 'Cache stampede', 'Resource exhaustion', 'Bad change'],
          items: [
            {text: 'A popular product’s cache key expired at 12:00. 4,000 requests missed together and the DB fell over for 90 seconds.', bucket: 1, why: 'Many concurrent misses on one hot key. Fix with request coalescing, early refresh or jittered TTL.'},
            {text: 'The payment provider slowed. Three layers of services each retried 3×, and the provider started returning 429 to everyone.', bucket: 0, why: 'Retries at every layer multiplied load up to 27×. Fix with a retry budget at one layer only, plus backoff.'},
            {text: 'A worker pod logs `EMFILE: too many open files` after running for 3 days.', bucket: 2, why: 'A leak of file descriptors (often unclosed sockets) exhausts the per-process limit.'},
            {text: 'Errors began 4 minutes after v2.31 reached 50% of pods, and v2.30 pods are healthy.', bucket: 3, why: 'The error rate correlates with a version cohort. Roll back first and investigate after.'},
            {text: 'Outbound calls from one node pool fail with timeouts. Cloud NAT logs show dropped connections due to port allocation.', bucket: 2, why: 'NAT source-port exhaustion: too many concurrent connections to one destination per NAT IP.'},
            {text: 'After a config change set the HTTP client timeout to 0 (meaning “no timeout”), requests piled up until pods ran out of memory.', bucket: 3, why: 'A config change caused it. Exhaustion was the symptom, and the change is what to revert.'}
          ],
          expert: 'Patterns come with first moves. For a bad change, roll back or flag off. For a retry storm, shed load and cut retries. For a stampede, coalesce and warm. For exhaustion, find the leak or limit and add headroom. Notice the last story: exhaustion was the visible symptom, but the pattern that tells you what to do is the bad change.'
        }
      },
      {
        id: 'tradeoffs', group: 'decide', title: 'Evaluate trade-offs systematically',
        move: 'Score each option on the dimensions the business cares about now: cost, complexity, risk, time to value, reversibility. Then state which dimension you are trading for which.',
        why: 'Without explicit dimensions, the loudest engineer or the newest technology wins.',
        junior: '“Elasticsearch is the industry standard for search.”',
        staff: '“For 50 searches a second on data we already store in Postgres, a GIN index ships this week with no new system to run. Elasticsearch wins once we need fuzzy relevance and facets across 100M docs. Let’s write down the trigger.”',
        questions: ['Which dimensions matter most right now (time to market, cost, reliability, team skills)?', 'What does each option cost to build, run, and staff on-call?', 'What would make us switch later, and how expensive is switching?', 'Which option is simplest to delete if we are wrong?'],
        diagram: {type: 'quad', x: 'Operational cost', y: 'Capability', quads: [['Sweet spot', 'Enough capability, low running cost.'], ['Earn it', 'Powerful but expensive. Adopt when a requirement forces it.'], ['Fine for now', 'Cheap and limited. Note the upgrade trigger.'], ['Avoid', 'Costly and weak.']], fills: ['#eaf7f0', '#edf2ff', '#f3f6fb', '#fff1e8'], caption: 'Most good decisions start bottom-left or top-left, with a written trigger for moving right.'},
        interview: 'Use a small trade-off table in design interviews. Say which dimension you are optimising and which you are giving up.',
        weeks: [19, 22, 23],
        drill: {
          type: 'choose',
          scenario: 'Your B2B CRM (Postgres on Cloud SQL, 5 backend engineers) needs “search contacts by name, email and company” inside each tenant. The largest tenant has 2M contacts. The product target is p95 under 300 ms at about 50 searches/s. Launch is in 6 weeks.',
          facts: ['There is no one with Elasticsearch operations experience on the team.', 'Contacts are already in Postgres with `tenant_id` on every row.', 'Sales mentions that “typo tolerance would be nice” next year.'],
          ask: 'Which search approach do you pick for launch?',
          options: [
            {label: 'Postgres full-text and trigram (pg_trgm) GIN indexes, scoped by tenant_id.', cost: 1, complexity: 1, risk: 1, analysis: 'This uses data and skills you already have. There is no sync pipeline and no new on-call surface. Trigram indexes handle partial and fuzzy-ish matching. At 2M rows per tenant, indexed queries usually land in tens of milliseconds. Measure with EXPLAIN ANALYZE.'},
            {label: 'Self-managed Elasticsearch on GKE, synced by CDC.', cost: 3, complexity: 3, risk: 3, analysis: 'This is the most capable option, but you would own a stateful cluster, upgrades, reindexing, CDC lag and drift between two sources of truth, all with no in-house experience. Six weeks is tight, and this cost is paid every month.'},
            {label: 'A managed search service (Elastic Cloud, Algolia, or Vertex AI Search).', cost: 2, complexity: 2, risk: 2, analysis: 'Less operational work than self-managed, with great relevance features. You still build and run a sync pipeline, handle tenant isolation in the index, and pay per record or query. This is a reasonable step 2 when relevance becomes a product differentiator.'},
            {label: 'Use `ILIKE %term%` queries and optimise later.', cost: 1, complexity: 1, risk: 2, analysis: 'This is the fastest to write, but a leading-wildcard ILIKE can’t use a B-tree index. It scans the tenant’s rows, so p95 degrades as the largest tenants grow. It is fine for a prototype, risky for launch.'}
          ],
          best: 0,
          expert: 'Optimise for time to value and low operational load now, and record the trigger for moving on. Postgres FTS and pg_trgm meet the target with zero new infrastructure. Write a short ADR with the triggers that would justify a managed search service: typo-tolerant relevance as a sales requirement, cross-field ranking, or searches growing past what one primary handles. Revisit when one of them fires.',
          flip: 'If search relevance were the core product (a marketplace, say) or the data were 500M documents, a managed search service would be worth its cost from day one.'
        }
      },
      {
        id: 'reversibility', group: 'decide', title: 'Distinguish reversible from irreversible decisions',
        move: 'Classify each decision as a one-way or a two-way door. Move fast through two-way doors, slow down at one-way doors, and look for ways to turn one-way doors into two-way ones.',
        why: 'Teams waste weeks debating flags and rush the public API schema. Rigour should match how hard the decision is to undo.',
        junior: 'Gives every decision the same review process.',
        staff: '“The log library is a two-way door. Pick one today. The public webhook payload is a one-way door. Customers will build on it, so let’s review it properly and version it.”',
        questions: ['If this is wrong, what does undoing it cost, and who pays?', 'Does anyone outside our team (customers, partners, data) depend on it once shipped?', 'Can we make it reversible: a flag, versioning, dual-write, a pilot cohort?', 'What is the last safe point to change our mind?'],
        diagram: {type: 'quad', x: 'Cost to undo', y: 'Stakes', quads: [['Two-way, high stakes', 'Flag it, canary it, decide quickly.'], ['One-way door', 'Slow down: review, write an ADR, prototype.'], ['Just decide', 'Low stakes, easy to undo. Don’t hold a meeting.'], ['Hidden trap', 'Looks small but is hard to undo (public IDs, data formats).']], fills: ['#edf2ff', '#fff1e8', '#eaf7f0', '#fff7e0'], caption: 'Spend your review energy on the right-hand column.'},
        interview: 'In leadership and behavioural rounds, describe how you matched process to reversibility. It is a classic staff signal.',
        weeks: [7, 16, 23],
        drill: {
          type: 'sort',
          scenario: 'Ten decisions your team made this quarter. Some took five minutes, others took a month of meetings.',
          ask: 'Sort each one as a two-way door (cheap to reverse) or a one-way door (expensive to reverse).',
          buckets: ['Two-way door', 'One-way door'],
          items: [
            {text: 'Change a feature flag’s default for 10% of tenants.', bucket: 0, why: 'Flip it back in seconds.'},
            {text: 'Rename a field in the public REST API response.', bucket: 1, why: 'External clients break. Add the new field, keep the old one, and deprecate with a timeline.'},
            {text: 'Switch the Redis eviction policy from noeviction to allkeys-lru.', bucket: 0, why: 'This is a config change you can revert. Do check first that Redis holds no data you can’t lose.'},
            {text: 'Choose the ID format customers see in URLs and invoices.', bucket: 1, why: 'Customers store and print IDs. Changing them means a long migration.'},
            {text: 'Drop the old `user_name` column after migrating.', bucket: 1, why: 'Data is gone once dropped. Wait until reads have moved and backups have aged.'},
            {text: 'Add an index with CREATE INDEX CONCURRENTLY.', bucket: 0, why: 'You can drop it if it doesn’t help. Watch write overhead.'},
            {text: 'Sign a 3-year committed-use discount for compute.', bucket: 1, why: 'This is a financial commitment. Right-size first, then commit to the steady baseline only.'},
            {text: 'Replace the logging library inside one service.', bucket: 0, why: 'This is internal and contained. Just try it.'},
            {text: 'Publish the webhook payload schema to partners.', bucket: 1, why: 'Partners will build on it. Version it from day one.'},
            {text: 'Move a stateless service from 3 to 4 replicas.', bucket: 0, why: 'Trivially reversible.'}
          ],
          expert: 'The trap is decisions that look small but leak outside your team: public fields, IDs, schemas, contracts and deleted data. Make one-way doors more reversible with expand/contract, versioning, flags and delayed deletes. For two-way doors, the right process is usually “decide today and watch the metric.”'
        }
      },
      {
        id: 'reduce-complexity', group: 'decide', title: 'Reduce unnecessary architectural complexity',
        move: 'Do the math first. Then choose the simplest design that meets the real requirement with headroom, and write down what would justify the next step.',
        why: 'Every new component is a new on-call surface, a new failure mode and a new thing to upgrade. Complexity is a cost you pay every month.',
        junior: '“Let’s use Kafka, CQRS and four microservices for notifications.”',
        staff: '“20k emails a day is 0.2 per second. A table and one worker, or a managed queue, handles 1,000× that. Let’s spend the saved time on retries and observability.”',
        questions: ['What are the actual numbers (per second, at peak, in two years)?', 'What is the simplest design that meets them with 10× headroom?', 'Who will operate each new component at 3 a.m.?', 'What evidence would justify the bigger design later?'],
        diagram: {type: 'bars', items: [['Need today: 20k/day', 0.23, '0.23 /s'], ['2-year growth ×10', 2.3, '2.3 /s'], ['Postgres SKIP LOCKED worker', 500, '~hundreds /s'], ['Kafka cluster', 5000, 'many thousands /s']], hot: 0, caption: 'When the requirement is a sliver of the simple option’s capacity, the complex option is pure cost.'},
        interview: 'Interviewers reward “start simple, here is when I’d evolve it” far more than an overbuilt first design.',
        weeks: [11, 22, 23],
        drill: {
          type: 'choose',
          scenario: 'A team of 4 proposes a notification platform: Kafka, a CQRS read model, and four microservices (ingest, template, schedule, deliver). Volume is 20k emails a day, expected to grow 3× in a year. The company already runs Postgres on Cloud SQL and uses GCP.',
          facts: ['Emails must retry on provider failure, and none may be sent twice.', 'Some emails must be enqueued in the same transaction that creates an order.', 'Nobody on the team has run Kafka in production.'],
          ask: 'What architecture do you recommend?',
          options: [
            {label: 'Build it as proposed: Kafka, CQRS and four services.', cost: 3, complexity: 3, risk: 3, analysis: 'This is built for millions of events a second and multiple independent consumers, neither of which exists. Four deployables, a broker to run, and consistency between the CQRS model and the source of truth. Months of work before the first email.'},
            {label: 'An `outbox_emails` table in Postgres plus one worker using `FOR UPDATE SKIP LOCKED`.', cost: 1, complexity: 1, risk: 1, analysis: 'Enqueueing in the same transaction as the order comes free (an outbox). Retries and dedupe are columns. This comfortably handles hundreds of messages a second. Watch table bloat and vacuum, and archive sent rows.'},
            {label: 'Cloud Tasks or Pub/Sub with a single worker service.', cost: 1, complexity: 2, risk: 1, analysis: 'Managed retries, rate limits and DLQ with no broker to run. But enqueueing in the same transaction as the order needs an outbox anyway, or you risk “order saved, email never queued.”'},
            {label: 'Send emails synchronously in the request.', cost: 1, complexity: 1, risk: 2, analysis: 'This is the simplest, but provider latency and outages leak into checkout, and nothing retries after a crash. It fails the requirements.'}
          ],
          best: 1,
          expert: 'The numbers decide this. 60k emails a day after growth is under 1 per second. The outbox table meets the hardest requirement (transactional enqueue) with infrastructure you already run, and turns dedupe into a unique constraint. Record the triggers for evolving it: several independent consumers, replay or event-history needs, or more than a few hundred messages a second sustained. Then Pub/Sub, with the outbox as the publisher, is the natural step.',
          flip: 'If marketing wanted to fan the same events out to analytics, CRM sync and webhooks (several consumers) at millions a day, a managed broker like Pub/Sub would earn its place.'
        }
      },
      {
        id: 'business-impact', group: 'decide', title: 'Prioritise work by business impact',
        move: 'Rank work by customer harm prevented, revenue or cost, and deadlines, with risk adjusted for likelihood. Engineering preference comes last.',
        why: 'There is always more good engineering work than time. The skill is choosing what matters to the business this quarter.',
        junior: 'Picks the most interesting technical project.',
        staff: '“Duplicate charges cost us $4k a month and customer trust. The GKE version leaves support in 6 weeks. The Rust rewrite saves $600 a month. The order is obvious once you write the numbers down.”',
        questions: ['Who is harmed today, how often, and how badly?', 'Is there a hard deadline (end of support, a contract, compliance)?', 'What does it cost in engineer-weeks, and what does it return?', 'What risk does it remove, multiplied by its likelihood?'],
        diagram: {type: 'quad', x: 'Effort', y: 'Impact', quads: [['Do first', 'High impact, low effort.'], ['Plan it', 'High impact, high effort. Break it down.'], ['Fill-in', 'Low impact, low effort.'], ['Question it', 'Low impact, high effort. Usually a pet project.']], fills: ['#eaf7f0', '#edf2ff', '#f3f6fb', '#fff1e8'], caption: 'Put numbers on impact (money, customers, risk) before placing anything on the grid.'},
        interview: 'Behavioural rounds ask “tell me about a time you prioritised.” Answer with the numbers you used, not with feelings.',
        weeks: [18, 22, 23],
        drill: {
          type: 'rank',
          scenario: 'You lead a 5-person backend team for one quarter. Each item takes about 2–4 engineer-weeks.',
          ask: 'Order these from most to least important for this quarter.',
          items: [
            {text: 'Add idempotency keys to payment webhooks: 3 duplicate-charge tickets a week, about $4k a month in refunds.', why: 'Active customer and money harm every week, plus trust damage. Highest impact, modest effort.'},
            {text: 'Upgrade GKE: the cluster version leaves support in 6 weeks.', why: 'A hard deadline. Forced auto-upgrades on the provider’s schedule are riskier than a planned upgrade. Do it before the deadline.'},
            {text: 'Add checkout SLOs and burn-rate alerts: customers currently detect outages first (MTTD 25 min).', why: 'This shortens every future incident. A big but indirect reduction in customer impact.'},
            {text: 'Fix the flaky checkout integration test that caused 2 bad rollbacks a month.', why: 'Real delivery drag and occasional risk. Cheap, but the impact is smaller than the items above.'},
            {text: 'Migrate CI from Jenkins to GitHub Actions (the team prefers it).', why: 'Quality-of-life work with no measured customer or cost impact yet. Do it when it unblocks something specific.'},
            {text: 'Rewrite the pricing service in Rust to save 15% CPU (about $600 a month).', why: 'Lowest return: a few engineer-months to save $7k a year, plus a new language to support.'}
          ],
          expert: 'Rank on a few numbers you can say aloud: harm per week, deadline risk, and how much future work each item speeds up or reduces. Duplicate charges and the support deadline are close. Some leads put GKE first because its deadline is immovable. Either is defensible if you say why. What isn’t defensible is the Rust rewrite above customer harm.'
        }
      },
      {
        id: 'quantify', group: 'decide', title: 'Quantify reliability, performance and cost',
        move: 'Turn adjectives into numbers. Instead of “faster”, say “p99 from 800 to 300 ms”. Instead of “more reliable”, say “error budget burn down 4×”. Instead of “cheaper”, say “$3.2k a month”.',
        why: 'Numbers expose the non-obvious. A 10-point drop in cache hit rate doubles database load.',
        junior: '“The cache hit rate dropped a bit, from 90% to 80%. Probably fine.”',
        staff: '“Misses went from 10% to 20%. The database now gets twice the reads. We’re at 70% DB CPU, so we have no headroom left.”',
        questions: ['What is the number today, and what is the target?', 'What is the per-second rate at peak?', 'What does a change of x% do to the downstream load?', 'What is it worth in money, minutes of error budget, or customers?'],
        diagram: {type: 'bars', items: [['Hit rate 95% → misses 5%', 100, '100 DB reads/s'], ['Hit rate 90% → misses 10%', 200, '200 /s'], ['Hit rate 80% → misses 20%', 400, '400 /s (2× !)'], ['Cache down → misses 100%', 2000, '2,000 /s']], hot: 2, caption: 'DB load scales with the miss rate, not the hit rate. Small hit-rate drops are big load jumps.'},
        interview: 'Do back-of-envelope maths out loud in system design rounds: QPS, storage and bandwidth. Round aggressively and say so.',
        weeks: [10, 12, 22],
        drill: {
          type: 'estimate',
          scenario: 'Your product catalog API serves 2,000 reads/s at peak through a Redis cache with a 90% hit rate. Misses go to Postgres. After a deploy changed the cache key format, the hit rate settles at 80%.',
          facts: ['Postgres is at 55% CPU at today’s miss rate, and read cost is roughly linear in queries.', 'Each miss is one Postgres query.'],
          ask: 'How many reads per second now reach Postgres at peak?',
          unit: 'queries/s',
          answer: 400,
          range: [380, 420],
          work: ['Before: misses = 10% × 2,000 = 200 queries/s.', 'After: misses = 20% × 2,000 = 400 queries/s.', 'That is 2× the database load. At 55% CPU today, a doubling means about 110%. Saturation.'],
          expert: 'A drop from 90% to 80% sounds small, but the miss rate doubled, so database load doubled. That turns a cosmetic deploy into an outage risk. Alert on the miss rate and DB headroom, not only on the hit rate. And know your “cache down” number: 2,000 queries/s with no cache tells you whether Redis has become a load-bearing dependency.',
          flip: 'If Postgres had 5× headroom, the same drop would be a cost blip rather than an incident. Always pair a ratio with the downstream capacity.'
        }
      },
      {
        id: 'write-adr', group: 'lead', title: 'Write architecture decision records',
        move: 'Record the context, the options considered, the decision, and its consequences, including what you are giving up and when to revisit.',
        why: 'In a year nobody will remember why. An ADR stops the team re-arguing settled decisions and makes reversals deliberate.',
        junior: '“We decided to use Pub/Sub because it’s the best.”',
        staff: '“Context: 3 consumers need order events within 5 s. Options: outbox polling, Pub/Sub, Kafka. Decision: Pub/Sub with an outbox publisher. Consequences: at-least-once delivery, so consumers dedupe. Revisit if we need replay beyond 7 days.”',
        questions: ['What forced a decision now (the context and constraints)?', 'Which options were seriously considered, and why did each lose?', 'What are the consequences, including the bad ones?', 'What signal would make us revisit?'],
        diagram: {type: 'flow', nodes: ['Context & forces', 'Options considered', 'Decision', 'Consequences (+ and −)', 'Revisit trigger'], hot: 3, caption: 'The consequences section, especially the negative ones, is what reviewers value most.'},
        interview: 'Mention ADRs when describing past projects. “I wrote the ADR comparing X and Y” is a strong ownership signal.',
        weeks: [16, 23, 24],
        drill: {
          type: 'spot',
          scenario: 'A teammate asks you to review their draft ADR before Friday’s architecture sync. The team has never run MongoDB.',
          ask: 'Flag the lines that make this ADR weak. Then write the most useful review comment.',
          doc: {title: 'ADR-014: Use MongoDB for the new audit log', lines: [
            {text: 'Status: Accepted.', flaw: 'This was marked accepted before review. Use “Proposed” until reviewers have agreed.'},
            {text: 'Context: We need an audit log of who changed what, retained for 7 years for compliance, about 2M events a day.', flaw: ''},
            {text: 'Decision: Use MongoDB because it is web-scale and the industry standard for logs.', flaw: 'A slogan instead of reasoning. It gives no link to the stated forces (immutability, 7-year retention, query patterns) and no numbers.'},
            {text: 'Alternatives considered: none; MongoDB is clearly the best fit.', flaw: 'Missing alternatives is the most common ADR flaw. At least compare an append-only Postgres table (already operated), BigQuery or ClickHouse for analytics, and GCS with retention locks for compliance.'},
            {text: 'Audit events are written asynchronously via the existing outbox, so request latency is unaffected.', flaw: ''},
            {text: 'Consequences: everything gets faster.', flaw: 'Consequences must include the costs: a new database to operate, back up and secure, its compliance stance on immutability, and the team’s missing experience.'},
            {text: 'Revisit: never.', flaw: 'Every decision should have a revisit trigger (for example, volume over 20M events a day, or a new query pattern).'}
          ]},
          prompt: 'Write one review comment that would most improve the decision (not just the formatting).',
          expert: 'A strong review asks for the missing alternatives and the honest consequences, tied to the forces in the context. For a 7-year compliance log, immutability and retention matter more than write speed. GCS with a retention-policy lock plus BigQuery for queries, or an append-only Postgres table with partitioning, might meet them with far less new operational surface. The goal of the ADR is a decision others can trust and revisit, not the right product name.'
        }
      },
      {
        id: 'review-design', group: 'lead', title: 'Review technical design documents',
        move: 'Review in a fixed order: the problem and requirements, failure modes, data correctness, operations, cost, migration and rollback. Look at the API surface last.',
        why: 'Most design bugs are missing requirements or missing failure modes, not wrong code. A structured review finds them before they are expensive.',
        junior: 'Comments on naming and diagram style.',
        staff: '“What’s the availability target that requires multi-region? Last-write-wins with wall clocks will drop billing changes during clock skew. And what’s the rollback if replication lags?”',
        questions: ['Is the problem worth solving, and is the requirement measurable (SLO, scale, deadline)?', 'What happens when each dependency is slow, down or returns bad data?', 'Can data be lost, duplicated or reordered?', 'How will on-call know it’s broken, and what is the rollback?', 'What does it cost per month at the expected scale?'],
        diagram: {type: 'flow', nodes: ['Problem & SLO', 'Failure modes', 'Data correctness', 'Ops & rollback', 'Cost'], hot: 1, caption: 'Read a design in this order. Each stage catches a different class of expensive mistake.'},
        interview: 'System design interviews mirror design reviews. Cover failure modes, data correctness and operations without being asked.',
        weeks: [16, 20, 23],
        drill: {
          type: 'spot',
          scenario: 'An excerpt from a design doc: “Active-active multi-region tenant settings”.',
          ask: 'Flag the lines a staff reviewer would challenge. Then write your top comment.',
          doc: {title: 'Design: multi-region tenant settings', lines: [
            {text: 'Goal: make tenant settings available in us-central1 and europe-west1 so both regions can read locally.', flaw: ''},
            {text: 'Requirement: “highly available”.', flaw: 'This isn’t measurable. What availability target, recovery time and recovery point justify the cost and complexity of active-active?'},
            {text: 'Both regions accept writes. Conflicts are resolved by last-write-wins using each server’s wall-clock timestamp.', flaw: 'Wall clocks drift. During skew, an older write can “win” and silently discard a newer one. Use a single-writer region, version vectors, or per-field merge rules.'},
            {text: 'Settings include the tenant’s billing plan and SSO configuration.', flaw: 'This is data where a lost or reordered write is a security or billing incident. It may need strong consistency (a single writer) even if other settings don’t.'},
            {text: 'Reads are served from the local regional replica with a 1-minute cache.', flaw: ''},
            {text: 'Failure modes: N/A — both regions are independent.', flaw: 'Replication lag, partitions, split brain and a region’s data falling behind are the main failure modes of active-active. They need explicit handling and alerts.'},
            {text: 'Rollout: enable for all tenants at once on launch day.', flaw: 'There is no cohort rollout and no rollback plan for a data-replication change. Start with internal tenants and define the point after which rollback is unsafe.'},
            {text: 'Estimated cost: one additional regional database replica and cross-region egress.', flaw: ''}
          ]},
          prompt: 'Write your top review comment. Be specific and kind, and propose an alternative or a test.',
          expert: 'The biggest issue is unmeasured requirements driving the most complex topology. Ask for the target first. Often a single write region with read replicas in the other region gives local reads and simple consistency. Then address correctness: wall-clock last-write-wins on billing and SSO data is a data-loss bug waiting to happen. Finally, failure modes and a cohort rollout. The best comments pair a concern with a cheaper alternative or a test.'
        }
      },
      {
        id: 'challenge-constructively', group: 'lead', title: 'Challenge engineering proposals constructively',
        move: 'Separate the person from the proposal. Ask about the goal, state your concern with evidence, offer an alternative or a cheap experiment, and agree how to decide.',
        why: 'A “no” without a path forward kills trust. A “yes” without challenge ships risk. Constructive challenge gets you a better outcome and keeps the relationship.',
        junior: 'Either stays silent, or writes “this is overkill.”',
        staff: '“What problem are we solving? If it’s p99 under load, can we profile first? If the profile shows the event loop is the bottleneck, I’ll back the rewrite. Want to pair on it this week?”',
        questions: ['What goal does the proposal serve, and do we agree on it?', 'What evidence supports the diagnosis behind it?', 'What is the cheapest experiment that would settle the disagreement?', 'Who decides, and by when?'],
        diagram: {type: 'flow', nodes: ['Agree on the goal', 'Share evidence & concern', 'Offer option or experiment', 'Agree how to decide'], caption: 'Challenge the idea, support the person, and leave with a next step.'},
        interview: 'Behavioural rounds ask about disagreements. Show the goal, the evidence, the experiment, and the outcome, including when you were wrong.',
        weeks: [12, 14, 23],
        drill: {
          type: 'choose',
          scenario: 'A respected senior engineer proposes rewriting the Node.js job scheduler in Rust: “Node can’t handle our load.” The scheduler runs 400 jobs a minute. Its p99 dispatch delay rose from 200 ms to 4 s last month. No one has profiled it. Your team has no Rust experience.',
          facts: ['A rewrite is estimated at one quarter for two engineers.', 'Dispatch delay rose after a feature that loads full tenant configs (about 2 MB of JSON) for every job.'],
          ask: 'What do you post as your design-review comment?',
          options: [
            {label: '“This is overkill. Node is fine. Let’s not do this.”', cost: 1, complexity: 1, risk: 2, analysis: 'This may well be right, but it offers no evidence and no path forward, so it will be read as opinion against opinion. It damages trust and doesn’t settle anything.'},
            {label: '“LGTM. Rust is faster.”', cost: 3, complexity: 3, risk: 3, analysis: 'This approves a quarter of work and a new language on an untested diagnosis. If the 2 MB JSON parse is the cause, it will be slow in Rust too, just a bit less slow.'},
            {label: '“Agree the 4 s p99 is a real problem. Before choosing a fix, can we profile one busy minute? Delay started with the config-loading change, and parsing 2 MB of JSON per job would block the event loop in any runtime. If the profile shows runtime overhead dominating, I’ll support the rewrite. Happy to pair on the profile tomorrow.”', cost: 1, complexity: 1, risk: 1, analysis: 'It agrees on the goal, brings a specific piece of evidence, proposes a cheap experiment of about a day, states what would change your mind, and offers help. It leads to a better decision and a stronger relationship.'},
            {label: 'Escalate to the director to block the project.', cost: 2, complexity: 1, risk: 3, analysis: 'This skips the conversation. Escalation is for when peers can’t agree after sharing evidence, not a first move.'}
          ],
          best: 2,
          expert: 'Constructive challenge is a sequence: shared goal, evidence, cheap test, explicit criteria, offer of help. Here the evidence (delay began with 2 MB of JSON per job) suggests event-loop blocking, which a cache or a lighter config load fixes in days. You stay open to being wrong. If the profile shows the runtime itself is the limit, you support the rewrite.',
          flip: 'If profiling showed most time in runtime overhead even after removing the JSON work, and the scheduler had to grow 50×, a rewrite or a different runtime would be worth discussing on evidence.'
        }
      },
      {
        id: 'lead-incidents', group: 'lead', title: 'Lead incident investigations',
        move: 'As incident lead, coordinate rather than debug alone. Set roles, state the customer impact, communicate on a clock, mitigate first, verify with a customer metric, then find the cause.',
        why: 'Incidents go long when everyone debugs and nobody leads. Clear roles and a mitigation-first habit cut recovery time more than any tool.',
        junior: 'Jumps into the logs. Ten people in the channel, each running their own theory.',
        staff: '“I’m incident lead. Priya, you’re ops. Sam, you handle comms. Updates every 15 minutes. Impact: 8% of checkouts failing in EU. A change at 13:58 is our lead. Priya, roll it back. We’ll confirm with the checkout success rate.”',
        questions: ['Who leads, who operates, who communicates?', 'What is the customer impact right now, in one sentence?', 'What is the safest mitigation we can take in the next 10 minutes?', 'How will we know customers have recovered?', 'When is the next update, and to whom?'],
        diagram: {type: 'loop', nodes: ['Declare & assign roles', 'State impact & scope', 'Mitigate (rollback / flag / shed)', 'Verify with customer metric', 'Update stakeholders', 'Investigate cause'], center: 'Incident loop', caption: 'Mitigate before you fully understand. Investigate the cause after customers recover.'},
        interview: 'For “tell me about an incident”, use this structure: impact, roles, mitigation, verification, root cause, prevention.',
        weeks: [1, 18, 24],
        drill: {
          type: 'rank',
          scenario: 'A SEV-2 page: EU checkout success has dropped from 99.5% to 91%. You are the first senior engineer to join. Six people are already in the channel, each investigating something different.',
          ask: 'Put your actions in the order you would take them.',
          items: [
            {text: 'Declare yourself incident lead and assign an ops lead and a comms lead.', why: 'Coordination first. Otherwise six parallel theories and nobody to make decisions.'},
            {text: 'State the impact and scope in one line in the channel (who, what, since when).', why: 'It aligns everyone and sets the severity. It is also the first sentence of every update.'},
            {text: 'Post the first status update to Support and stakeholders, with the time of the next one.', why: 'Support is getting tickets now. A predictable update cadence stops interruptions.'},
            {text: 'Check what changed recently (deploys, flags, config, dependencies).', why: 'This is the highest-yield lead for a fast mitigation.'},
            {text: 'Apply the safest mitigation: roll back or flag off the suspect change.', why: 'Stop customer harm before you understand everything.'},
            {text: 'Verify recovery with the checkout success rate, not only “errors went down”.', why: 'Only the customer metric proves recovery. Errors can drop because traffic dropped.'},
            {text: 'Investigate the root cause and schedule a blameless postmortem.', why: 'After recovery, with evidence preserved and a calm team.'}
          ],
          expert: 'Mitigation-first doesn’t mean skipping understanding. It means sequencing it. The first minutes are coordination, impact and communication, because they make everything after them faster. Then look for changes, mitigate, and verify with the metric customers feel. Root cause and prevention belong to the calm period after.'
        }
      },
      {
        id: 'plan-migrations', group: 'lead', title: 'Plan migrations without disrupting customers',
        move: 'Use expand → migrate → contract. Every step stays backward compatible, can be verified, and can be rolled back until the last one.',
        why: 'Big-bang migrations fail in ways you can’t undo. Small compatible steps let you stop, check and reverse at every point.',
        junior: '“Rename the column, deploy the code, done.”',
        staff: '“Add the new column, dual-write, backfill in batches, switch reads behind a flag, check parity, stop old writes, and drop the old column a release later. Rollback is possible right up to the drop.”',
        questions: ['Can old and new code run at the same time against this schema?', 'How do we verify the data matches before switching reads?', 'Where is the point of no return, and who signs off on it?', 'How do we backfill without locking the table or starving production traffic?'],
        diagram: {type: 'flow', nodes: ['Expand (add new)', 'Dual-write', 'Backfill & verify', 'Switch reads (flag)', 'Contract (remove old)'], hot: 4, caption: 'Only the final contract step is a one-way door. Everything before it is reversible.'},
        interview: 'Zero-downtime migration is a frequent senior interview question. Answer with expand/contract and name the point of no return.',
        weeks: [16, 19, 24],
        drill: {
          type: 'rank',
          scenario: 'Rename `customers.user_name` to `display_name` on a hot Postgres table (40M rows, 3k writes/s) with zero downtime. Three API versions may be running during a rollout.',
          ask: 'Order the migration steps.',
          items: [
            {text: 'Add a nullable `display_name` column (a metadata-only change, no table rewrite).', why: 'Expand: harmless to old code, and fast because a nullable column with no default doesn’t rewrite the table.'},
            {text: 'Deploy code that writes both columns and still reads `user_name`.', why: 'Dual-write keeps new rows in sync while old code keeps working.'},
            {text: 'Backfill `display_name` in small batches (for example 5k rows) with throttling.', why: 'Small batches avoid long locks, replication lag and WAL spikes on a hot table.'},
            {text: 'Verify parity: count rows where the columns differ, and alert if the count is not zero.', why: 'Prove the data matches before anything reads it.'},
            {text: 'Switch reads to `display_name` behind a flag, falling back to `user_name` if null.', why: 'A reversible read switch. Flip back instantly if something breaks.'},
            {text: 'Stop writing `user_name` once all running versions read the new column.', why: 'Wait until no old binaries remain, including rollback targets.'},
            {text: 'Drop `user_name` one or more releases later, after backups have aged.', why: 'Contract: the only irreversible step, done last and on purpose.'}
          ],
          expert: 'Every step before the drop can be undone, and every step has a check. The common mistakes are backfilling in one giant UPDATE (lock contention and replication lag), switching reads before verifying parity, and dropping the old column while a rollback target still reads it. Name the point of no return explicitly in the plan.'
        }
      },
      {
        id: 'operable-systems', group: 'lead', title: 'Build systems others can operate confidently',
        move: 'Design for the on-call engineer who has never seen your code: symptom-based alerts, a runbook with a first safe action, clear dashboards, kill switches, and predictable shutdown.',
        why: 'A system only one person can operate is a liability. Operability is what lets a team own a service, and lets you go on holiday.',
        junior: '“It works. The README explains how to run it locally.”',
        staff: '“Every alert links to a runbook whose first step is safe. Dashboards show RED per endpoint and tenant tier. There’s a flag to disable enrichment, and SIGTERM drains jobs within 25 seconds.”',
        questions: ['Would a new on-call engineer know what is broken from the alert alone?', 'Does every alert have a runbook with a first safe action?', 'Is there a kill switch or degradation path for each risky feature?', 'Can we deploy, roll back and restart without losing work?'],
        diagram: {type: 'flow', nodes: ['Symptom alert', 'Runbook: first safe action', 'Dashboard: where & who', 'Kill switch / rollback', 'Verify with SLI'], caption: 'Each link in the chain should work for someone who has never seen the code.'},
        interview: 'In design rounds, end with operability: metrics, alerts, rollout, rollback. Interviewers at large companies look for it specifically.',
        weeks: [3, 5, 18],
        drill: {
          type: 'spot',
          scenario: 'A launch-readiness checklist for a new “agent run executor” service (GKE, Redis, Pub/Sub), written by its author.',
          ask: 'Flag the items that would leave on-call unable to operate this service confidently. Then write your top request.',
          doc: {title: 'Launch readiness: agent-run-executor', lines: [
            {text: 'Alert: page when pod CPU exceeds 80% for 5 minutes.', flaw: 'This is a cause-based alert with no customer meaning. It is noisy at peak and silent when runs fail at low CPU. Page on symptoms instead: run success rate and run start latency against the SLO.'},
            {text: 'Alert: page when the run success rate burns the 99.5% SLO budget 14× faster than sustainable over 1 h.', flaw: ''},
            {text: 'Logs: console.log with free-text messages.', flaw: 'Unstructured logs can’t be filtered by run ID, tenant or error class. Use structured JSON with correlation and trace IDs.'},
            {text: 'Runbook: “If anything is wrong, restart the pods.”', flaw: 'Restarting can lose in-flight runs and hides evidence. A runbook needs diagnosis steps and a first safe action per alert.'},
            {text: 'A feature flag can disable the new tool-calling step per tenant.', flaw: ''},
            {text: 'On SIGTERM the executor stops pulling, checkpoints run state to Redis, and exits within 25 s (grace period 30 s).', flaw: ''},
            {text: 'Only the author knows how to replay a stuck run (manual Redis commands).', flaw: 'This is a single point of human failure. Script the replay as a safe, idempotent tool and document it in the runbook.'},
            {text: 'Dashboard shows run rate, error rate and duration (RED) per tenant tier and per model provider.', flaw: ''}
          ]},
          prompt: 'Write your single most important request to the author before launch.',
          expert: 'Operable systems page on what customers feel (SLO burn), explain themselves (structured logs, traces, dashboards by tenant and provider), and give on-call safe levers (flags, scripted replay, graceful shutdown). The two strongest requests are to replace the CPU page with symptom alerts, and to turn the author-only replay into a documented, idempotent tool. Both remove a 3 a.m. dependency on one person.'
        }
      }
    ],
    calls: [
      {
        id: 'scale-up-or-out', title: 'Scale vertically or horizontally?', question: 'When should we scale horizontally versus vertically?',
        move: 'Fix the expensive work first. Scale up when it is quick and stateful. Scale out when the workload is stateless or a single machine’s ceiling is near.',
        weeks: [9, 12, 22],
        diagram: {type: 'flow', nodes: ['Measure the bottleneck', 'Remove waste (queries, N+1)', 'Scale up (minutes, reversible)', 'Read replicas / scale out', 'Shard (last resort)'], caption: 'An escalation ladder: each step costs more complexity than the one before.'},
        drill: {
          type: 'choose',
          scenario: 'Cloud SQL Postgres (8 vCPU) runs at 85% CPU at peak and growing 5% a month. Query Insights shows the top 3 query shapes use 70% of DB CPU. One of them is an N+1 pattern from a recent dashboard feature.',
          facts: ['The read/write ratio is 9:1.', 'Upgrading to 16 vCPU means a short restart (about a minute) in a maintenance window and costs about $900 a month more.', 'The team has two engineers available this sprint.'],
          ask: 'What is your plan?',
          options: [
            {label: 'Shard by tenant across 4 databases.', cost: 3, complexity: 3, risk: 3, analysis: 'This is a quarter-long, mostly one-way change for a problem that query fixes may solve. Cross-tenant queries, migrations and operations all get harder.'},
            {label: 'Fix the top 3 queries (the N+1 and missing indexes) this sprint, and pre-approve a vertical upgrade as a safety net.', cost: 1, complexity: 1, risk: 1, analysis: 'If 70% of CPU comes from three query shapes, fixing them might halve the load within days. The vertical upgrade is a quick, reversible buffer if the fixes slip.'},
            {label: 'Add 2 read replicas and route reads to them.', cost: 2, complexity: 2, risk: 2, analysis: 'This suits a 9:1 read ratio, but it introduces replica lag and read-your-writes bugs, and it pays twice for the same inefficient queries.'},
            {label: 'Upgrade to 16 vCPU and move on.', cost: 2, complexity: 1, risk: 1, analysis: 'Quick and low-risk, but it pays $10k+ a year to keep the waste, and the 5% monthly growth comes back to the ceiling.'}
          ],
          best: 1,
          expert: 'Remove the waste first, because the profile tells you where it is. Keep vertical scaling as a cheap, reversible buffer. Use read replicas when reads dominate after optimisation and the product tolerates lag on those reads. Shard only when a single primary’s write capacity or storage is the real limit.',
          flip: 'If the load were already well-optimised (no dominant query shapes) and writes were hitting the largest instance size, scaling out or sharding becomes the honest answer.'
        }
      },
      {
        id: 'introduce-queue', title: 'When should we introduce a queue?', question: 'When should we introduce a queue?',
        move: 'Add a queue when the work doesn’t need to finish before the response, when it must survive failures, or when producers and consumers run at different speeds.',
        weeks: [11, 8, 22],
        diagram: {type: 'flow', nodes: ['API accepts job (202)', 'Queue (durable)', 'Worker pool', 'Job status store', 'Client polls / webhook'], hot: 1, caption: 'A queue decouples speed and failure. It also adds retries, dedupe, DLQ and visibility to design.'},
        drill: {
          type: 'choose',
          scenario: 'Users export reports as PDFs. Generation takes 8–40 s in the request. The load balancer times out at 30 s, so about 15% of exports fail. During month-end, export traffic is 6× normal and slows the whole API.',
          facts: ['Exports are not needed instantly. Users wait for them today anyway.', 'A failed export currently means the user clicks again, which starts a second generation.'],
          ask: 'What do you do?',
          options: [
            {label: 'Raise the load balancer and server timeouts to 120 s.', cost: 1, complexity: 1, risk: 2, analysis: 'Fewer timeouts, but 40-second requests tie up API capacity. Month-end spikes still starve other endpoints, and a deploy still kills in-flight exports.'},
            {label: 'Return 202 with a job ID, enqueue to Cloud Tasks or Pub/Sub, generate in a worker, and notify the user when ready.', cost: 2, complexity: 2, risk: 1, analysis: 'This isolates slow work from the API, absorbs month-end bursts, and survives deploys. Make jobs idempotent (dedupe on user + report + params) so repeated clicks don’t duplicate work. Add a DLQ and a stuck-job alert.'},
            {label: 'Make generation faster first.', cost: 1, complexity: 1, risk: 2, analysis: 'Always worth profiling, but going from 40 s to under 2 s is unlikely for big reports, and month-end bursts still compete with interactive traffic.'},
            {label: 'Run exports on a nightly batch and email them.', cost: 1, complexity: 1, risk: 2, analysis: 'This is simple, but users who need the report now lose most of the product value.'}
          ],
          best: 1,
          expert: 'This is a textbook queue case: the work is slow, it doesn’t need to finish before the response, it’s bursty, and it should survive failures. The queue brings its own design work: idempotency, a DLQ, job status, and alerts on queue age (not just depth). Profiling the generator is still a good parallel task.',
          flip: 'If 95% of exports finished in under 2 s and only a few giant ones were slow, optimising those few (or capping report size) might avoid a new moving part.'
        }
      },
      {
        id: 'monolith-or-micro', title: 'Monolith or microservices?', question: 'When is a monolith better than microservices?',
        move: 'Split services along team ownership and different scaling or failure needs, not along nouns. A well-structured modular monolith is often the best default.',
        weeks: [7, 15, 23],
        diagram: {type: 'quad', x: 'Teams / independent ownership', y: 'Divergent scaling or failure needs', quads: [['Extract that hot part', 'One component scales differently. Split it alone.'], ['Microservices earn it', 'Many teams and divergent needs.'], ['Modular monolith', 'Few teams, similar needs. Best default.'], ['Split by team boundary', 'Many teams, similar needs. Enforce modules first.']], fills: ['#edf2ff', '#eaf7f0', '#eaf7f0', '#f3f6fb'], caption: 'Microservices are an organisational scaling tool first, and a technical one second.'},
        drill: {
          type: 'choose',
          scenario: 'A NestJS monolith is owned by 9 engineers in 2 teams. CI takes 40 minutes and teams block each other’s releases. One part, webhook ingestion, gets 50× more traffic than everything else during partner bursts and sometimes slows the whole app.',
          facts: ['Modules already exist in code, but they import each other’s internals freely.', 'There is no platform team. Each new service needs its own pipeline, dashboards and on-call.'],
          ask: 'What do you propose?',
          options: [
            {label: 'Split into 6 microservices by domain over two quarters.', cost: 3, complexity: 3, risk: 3, analysis: 'This creates 6× the pipelines, dashboards and network failure modes for 9 people, and distributed transactions where there used to be function calls. It solves the release coupling, at a very high price.'},
            {label: 'Enforce module boundaries (lint rules on imports, public module APIs), speed up CI (affected-only tests, sharding), and extract webhook ingestion as one separate service behind a queue.', cost: 2, complexity: 2, risk: 1, analysis: 'This targets the real pains: slow CI, coupling, and one component with a different scaling profile. Extracting the hot part behind a queue isolates bursts. Everything else stays simple.'},
            {label: 'Keep everything as-is and add more pods.', cost: 2, complexity: 1, risk: 2, analysis: 'This helps the burst a little, but webhook bursts still compete with user traffic in the same process, and the team-coupling pain remains.'},
            {label: 'Rewrite as serverless functions.', cost: 3, complexity: 3, risk: 3, analysis: 'This is a platform change that doesn’t address the coupling. It moves the problem and adds cold starts and fragmentation.'}
          ],
          best: 1,
          expert: 'Match the architecture to the actual pressures. Release coupling is mostly a CI and module-boundary problem. One component with a different scaling profile is an extraction case. Microservices make sense when many teams need independent deploys and the organisation can afford the operational cost of each service.',
          flip: 'With 60 engineers in 8 teams and a platform team providing paved-road pipelines, splitting along team boundaries would be worth it.'
        }
      },
      {
        id: 'cache-reliability', title: 'When does caching make a system less reliable?', question: 'When does caching make a system less reliable?',
        move: 'A cache is safe while the system survives without it. Once the backend can’t carry the load on a cache miss, the cache has become a critical dependency.',
        weeks: [10, 12, 22],
        diagram: {type: 'chain', nodes: ['Add cache to cut latency', 'Traffic grows, DB shrinks to match the cached load', 'Cache restarts or flushes', 'Full traffic hits the DB: outage'], edge: 'then', caption: 'The slow drift that turns a performance optimisation into a single point of failure.'},
        drill: {
          type: 'choose',
          scenario: 'A pricing API reads from Postgres at p95 80 ms. Product wants p95 under 50 ms. Prices change a few times a day per product, and showing a wrong price at checkout is a legal and support issue. The DB currently handles peak load with 3× headroom.',
          facts: ['EXPLAIN shows the main query joins 4 tables and sorts in memory, and a covering index is missing.', 'The team already runs Redis for sessions.'],
          ask: 'How do you get to under 50 ms?',
          options: [
            {label: 'Add a Redis cache with a 5-minute TTL.', cost: 1, complexity: 2, risk: 2, analysis: 'Fast, but a 5-minute TTL can show stale prices at checkout. Invalidation on price change and stampede protection become new work, and over time the DB may be shrunk to match, until a cache failure takes pricing down.'},
            {label: 'Add the covering index and fix the in-memory sort, then measure.', cost: 1, complexity: 1, risk: 1, analysis: 'This removes the cost at the source, with no staleness and no new dependency. With a 4-table join and a missing index, getting from 80 ms to under 20 ms is plausible. Verify with EXPLAIN ANALYZE and the p95.'},
            {label: 'An in-process cache with a 10-second TTL and request coalescing.', cost: 1, complexity: 2, risk: 1, analysis: 'Bounded staleness (10 s), no network hop, and it degrades gracefully because the DB can still take the full load. A good second step if the query fix isn’t enough.'},
            {label: 'Precompute a denormalised price table when prices change.', cost: 2, complexity: 2, risk: 1, analysis: 'This makes reads very fast and the data is fresh at write time, but it adds a write path to keep correct. Worth it if the query stays expensive after indexing.'}
          ],
          best: 1,
          expert: 'Fix the query before caching a slow one. When you do cache, prefer designs where the backend can still take the full load (cache as an accelerator, not a load-bearing wall), keep staleness bounded by what the business can tolerate, and add stampede protection. For prices at checkout, re-validate against the source of truth at the moment of purchase, whatever you cache.',
          flip: 'If the query were already optimal and read traffic were 50× the DB’s capacity, a cache becomes necessary. Then treat Redis as tier-1: replicas, alerts, warmup and load shedding for the case where it is down.'
        }
      },
      {
        id: 'sync-or-async', title: 'Synchronous or asynchronous?', question: 'Should a service use synchronous or asynchronous communication?',
        move: 'Keep a call synchronous only when the caller needs the answer to respond to the user. Move everything else off the request path, with an outbox if it must not be lost.',
        weeks: [8, 11, 20],
        diagram: {type: 'flow', nodes: ['Place order', 'Sync: inventory + payment', 'Commit order + outbox row', 'Async: email, analytics, CRM', 'Consumers dedupe'], hot: 2, caption: 'The outbox row commits in the same transaction as the order, so the event can’t be lost or invented.'},
        drill: {
          type: 'choose',
          scenario: 'Order placement synchronously calls inventory, payment, email, analytics and CRM sync. p99 is 2.1 s, and whenever the CRM vendor is slow, orders fail.',
          facts: ['Customers must know whether payment succeeded and the item is reserved.', 'Email, analytics and CRM can lag by minutes.', 'Losing an analytics event is tolerable. Losing a confirmation email isn’t.'],
          ask: 'How do you restructure it?',
          options: [
            {label: 'Make everything async with events, and tell the customer “order received”.', cost: 2, complexity: 3, risk: 2, analysis: 'Fully decoupled, but customers no longer learn at once whether payment worked, and you need compensations (a saga) for declined payments after acceptance. That is a real product change.'},
            {label: 'Keep inventory and payment synchronous. Write an outbox row in the order transaction, and publish email, analytics and CRM events asynchronously.', cost: 2, complexity: 2, risk: 1, analysis: 'The customer gets a definitive answer about what they care about. Slow vendors no longer fail orders. The outbox guarantees the email event exists exactly when the order exists. Consumers must be idempotent.'},
            {label: 'Keep everything synchronous but call the five services in parallel.', cost: 1, complexity: 1, risk: 2, analysis: 'This lowers latency, but a CRM outage still fails orders. Availability is still the product of all five dependencies.'},
            {label: 'Call email, analytics and CRM asynchronously with fire-and-forget calls after responding.', cost: 1, complexity: 1, risk: 3, analysis: 'This looks async, but a crash or deploy after the response loses the emails silently. There is nothing durable to retry from.'}
          ],
          best: 1,
          expert: 'Draw the line at what the user must know now. Everything that can lag goes async, but durably: fire-and-forget isn’t async, it’s lossy. The outbox pattern makes “order committed” and “event will be published” atomic. Availability improves because the request path now depends on 2 services instead of 5.',
          flip: 'If the business accepted “payment pending” (subscriptions, B2B invoicing), moving payment async with a saga could improve availability further.'
        }
      },
      {
        id: 'when-shard', title: 'When should a database be sharded?', question: 'When should a database be sharded?',
        move: 'Shard when one primary’s write throughput or storage is the proven limit after you have optimised, partitioned, archived and moved analytics elsewhere. Not before.',
        weeks: [9, 19, 20],
        diagram: {type: 'flow', nodes: ['Optimise queries', 'Partition big tables', 'Archive / retention', 'Move analytics out', 'Shard'], hot: 4, caption: 'Each step is cheaper and more reversible than sharding. Most teams stop before the last box.'},
        drill: {
          type: 'choose',
          scenario: 'A Postgres database holds 2.1 TB. 1.5 TB is an `events` table that is append-only and mostly read in the first 30 days. Writes are 4k/s with plenty of headroom on the primary. Storage grows 8% a month and vacuum on `events` takes hours.',
          facts: ['Product analytics run heavy aggregation queries on `events` against the primary.', 'Compliance requires keeping events for 2 years, though rarely queried.'],
          ask: 'What do you do?',
          options: [
            {label: 'Shard the whole database by tenant (Citus or app-level).', cost: 3, complexity: 3, risk: 3, analysis: 'This solves a write-throughput problem you don’t have. Cross-tenant queries, migrations and operations get harder, and it is a one-way door.'},
            {label: 'Partition `events` by month, move partitions older than 90 days to cold storage (GCS or BigQuery), and run analytics on a warehouse copy.', cost: 2, complexity: 2, risk: 1, analysis: 'This targets the actual pain: the table is huge but cold. Dropping or detaching partitions is instant, vacuum shrinks, and analytics stop competing with production. Compliance is met in cheap storage.'},
            {label: 'Move to Spanner or AlloyDB for unlimited scale.', cost: 3, complexity: 2, risk: 2, analysis: 'Powerful, but a migration project and a cost step for data that is mostly cold. It doesn’t fix analytics running on the primary.'},
            {label: 'Buy bigger disks and keep going.', cost: 2, complexity: 1, risk: 2, analysis: 'This buys months, but vacuum and backup times keep growing and analytics still compete with production.'}
          ],
          best: 1,
          expert: 'Storage size alone rarely justifies sharding. Most of this data is cold, and the hot path has headroom. Partitioning plus retention and moving analytics out solve the real problems with reversible steps. Write down the shard trigger: sustained writes near the largest primary’s limit, or a hot dataset that no longer fits one node, after these steps.',
          flip: 'If writes were at 40k/s and climbing toward the largest instance’s limit on hot data, sharding by tenant would be on the table, along with a move to a horizontally scalable database.'
        }
      },
      {
        id: 'build-or-buy', title: 'Build internally or use a managed service?', question: 'When should we build a platform internally versus use a managed service?',
        move: 'Build only what differentiates your product, or what no vendor can meet (cost at scale, compliance, latency). Buy or adopt everything else, and count the hidden costs of building.',
        weeks: [17, 22, 23],
        diagram: {type: 'quad', x: 'Differentiates our product', y: 'Scale / special constraints', quads: [['Self-host OSS', 'Commodity, but special constraints (residency, cost at scale).'], ['Build', 'Core to the product and needs special control.'], ['Buy / managed', 'Commodity and normal constraints. The usual answer.'], ['Build thin on top of managed', 'Differentiating features on commodity foundations.']], fills: ['#edf2ff', '#fff1e8', '#eaf7f0', '#f3f6fb'], caption: 'Building has a sticker price (the first version) and a running price (upgrades, on-call, features).'},
        drill: {
          type: 'choose',
          scenario: '12 engineers want feature flags with per-tenant targeting, percentage rollouts, an audit log and a UI for product managers. An engineer offers to build it in “two weeks” on Redis.',
          facts: ['Flag evaluation must work if the flag service is unreachable (fail-safe defaults).', 'There are no special data-residency constraints.', 'Managed services cost roughly $500–2,000 a month at this size. An engineer-month costs more than $15k.'],
          ask: 'What do you choose?',
          options: [
            {label: 'Build it in-house on Redis.', cost: 2, complexity: 3, risk: 2, analysis: 'The first version takes two weeks. Then come SDKs for each language, local evaluation and caching, the audit log, targeting rules, the UI, permissions and on-call, for years. A common internal tool that quietly costs a fraction of an engineer forever.'},
            {label: 'Use a managed feature-flag service, or self-host an open-source one (Unleash, Flagsmith, OpenFeature-compatible).', cost: 1, complexity: 1, risk: 1, analysis: 'Battle-tested SDKs with local evaluation and fallbacks, an audit log, and a UI for product managers from day one. OpenFeature keeps switching costs low, so this is fairly reversible.'},
            {label: 'Use environment variables and redeploy to change flags.', cost: 1, complexity: 1, risk: 2, analysis: 'This is fine for a few kill switches, but it can’t do per-tenant targeting or percentage rollouts, and every change needs a deploy.'},
            {label: 'Store flags in a Postgres table read on every request.', cost: 1, complexity: 2, risk: 2, analysis: 'Simple, but it adds a DB read to every request (or needs caching and invalidation), with no UI and no audit log. This is how you start building option A by accident.'}
          ],
          best: 1,
          expert: 'Feature flags aren’t your product. A managed or open-source solution costs less in a year than the engineer-time to build and maintain one, and it comes with the hard parts done (local evaluation, safe defaults, audit). Choose a standard SDK interface (OpenFeature) so the decision stays reversible.',
          flip: 'With strict data residency, or at a scale where per-seat pricing explodes, self-hosting open source is the usual answer. Building from scratch rarely is.'
        }
      },
      {
        id: 'introduce-kubernetes', title: 'When should we introduce Kubernetes?', question: 'When should we introduce Kubernetes?',
        move: 'Adopt Kubernetes when you need what it uniquely gives: many services sharing a standard platform, fine-grained scheduling, long-running stateful workers, custom controllers. Not just “containers in production”.',
        weeks: [4, 5, 6],
        diagram: {type: 'flow', nodes: ['Cloud Run / App Engine', 'GKE Autopilot', 'GKE Standard', 'Multi-cluster + mesh'], caption: 'Each step right gives you more control and more to operate. Move only when you need the control.'},
        drill: {
          type: 'choose',
          scenario: 'A 4-engineer startup runs 3 stateless NestJS services on Cloud Run with Cloud SQL. A new hire suggests moving to GKE “because that’s what real companies use.” There are no current scaling or reliability problems. The roadmap adds a long-running background worker next quarter.',
          facts: ['Cloud Run handles deploys, scaling, TLS and revisions today, with no cluster to manage.', 'No one on the team has run Kubernetes in production.'],
          ask: 'What do you recommend?',
          options: [
            {label: 'Move everything to GKE Standard now.', cost: 3, complexity: 3, risk: 2, analysis: 'You take on node pools, upgrades, networking, RBAC and ingress, and gain nothing the product needs today. That is roughly a quarter of distraction for 4 engineers.'},
            {label: 'Stay on Cloud Run. Run the background worker as a Cloud Run job or worker pool, or on Pub/Sub push, and write down the triggers for GKE.', cost: 1, complexity: 1, risk: 1, analysis: 'This keeps the operating cost near zero. Cloud Run jobs and Pub/Sub cover most background work. The ADR lists the triggers: many services needing shared policy, GPUs or special scheduling, daemons, heavy steady-state cost, or operators.'},
            {label: 'Move to GKE Autopilot to “be ready for scale”.', cost: 2, complexity: 2, risk: 1, analysis: 'Less node management than Standard, but you still operate Kubernetes objects, networking and upgrades. Readiness for a scale you don’t have is premature.'},
            {label: 'Move to VMs with docker-compose for more control.', cost: 2, complexity: 2, risk: 2, analysis: 'More control, but you give up autoscaling, revisions and managed TLS, and you take on patching. It is a step backwards.'}
          ],
          best: 1,
          expert: 'Kubernetes is a platform for building platforms. It pays off when you have many workloads that benefit from shared scheduling, policy and tooling, and people to run it. For a small team on a serverless platform that meets its needs, the simplest path is to stay and write down the trigger conditions.',
          flip: 'With 25 services, GPU inference workers, a need for sidecars and network policy, and a platform engineer, GKE (Autopilot first) becomes the simpler option overall.'
        }
      },
      {
        id: 'service-mesh', title: 'When does a service mesh add unnecessary complexity?', question: 'When does a service mesh introduce unnecessary complexity?',
        move: 'A mesh earns its keep when many services need uniform mTLS, traffic policy and telemetry, and someone owns the mesh. With a few services and no owner, libraries and network policy are simpler.',
        weeks: [14, 17, 6],
        diagram: {type: 'flow', nodes: ['App', 'Sidecar proxy', 'Network', 'Sidecar proxy', 'App'], hot: 1, caption: 'Every request crosses two extra proxies. They add policy and telemetry, plus latency, resources and upgrades.'},
        drill: {
          type: 'choose',
          scenario: 'Five services on GKE need service-to-service timeouts, retries and encryption in transit for a SOC 2 audit in 3 months. The team of 6 has no platform engineer. One engineer proposes self-managed Istio.',
          facts: ['GKE offers a managed service mesh, and network policies are available in the cluster.', 'The services all use a shared NestJS HTTP client module.', 'p99 budgets between services are tight (about 50 ms).'],
          ask: 'What do you choose?',
          options: [
            {label: 'Self-managed Istio across the cluster.', cost: 2, complexity: 3, risk: 3, analysis: 'This works, but you own the control plane, sidecar injection, upgrades and debugging of Envoy configs with no platform engineer. Retries in both the mesh and the app can multiply. Expect some added latency per hop.'},
            {label: 'Timeouts and retries in the shared HTTP client, Kubernetes NetworkPolicy, and a managed mesh only for mTLS if the auditor requires service-level identity.', cost: 1, complexity: 2, risk: 1, analysis: 'Timeouts and retries belong in one shared library you already have. NetworkPolicy restricts who can talk to whom. Use the managed mesh only if encryption needs service identity beyond what the platform already provides.'},
            {label: 'Do nothing. GKE traffic is private.', cost: 1, complexity: 1, risk: 3, analysis: 'This may fail the audit requirement and leaves timeouts inconsistent. A private network is not the same as authenticated, encrypted service identity.'},
            {label: 'Linkerd instead of Istio.', cost: 2, complexity: 2, risk: 2, analysis: 'Lighter than Istio, but it is still a mesh to own without an owner. The real question is whether you need a mesh at all.'}
          ],
          best: 1,
          expert: 'Start from the requirement: consistent timeouts, retries and encryption for an audit. A shared library and network policies meet most of it with no new infrastructure. A managed mesh can provide mTLS identity if required, without you running the control plane. Self-managed Istio becomes reasonable with dozens of services, polyglot clients and a team that owns it.',
          flip: 'With 60 services in 5 languages, zero-trust requirements and a platform team, a mesh would be the simpler way to apply uniform policy.'
        }
      },
      {
        id: 'optimise-or-capacity', title: 'Optimise, or buy capacity?', question: 'When should we optimise performance versus increase infrastructure capacity?',
        move: 'Compare engineer-time with infrastructure money over the same horizon. Buy capacity for urgent or small gaps. Optimise when waste is large, recurring and easy to find.',
        weeks: [12, 22, 4],
        diagram: {type: 'bars', items: [['Right-size requests', 5400, 'save ~$5.4k/mo, 1 week'], ['Spot nodes for workers', 2700, '~$2.7k/mo, 3 days'], ['Committed-use discount', 2000, '~$2k/mo, commit after sizing'], ['Rewrite hot path', 1800, '~$1.8k/mo, 2 months']], caption: 'Illustrative savings for this scenario. The sequence matters: right-size before you commit.'},
        drill: {
          type: 'choose',
          scenario: 'Your GKE bill is $18k a month and the CFO asks for a 30% cut this quarter. Latency SLOs are met comfortably. Pods request 2 vCPU each but use 0.4 vCPU at p95. Batch workers run on regular on-demand nodes and tolerate restarts.',
          facts: ['One engineer is available for about 3 weeks.', 'Committed-use discounts give a further discount for 1–3 year commitments.'],
          ask: 'What is your plan?',
          options: [
            {label: 'Sign a 3-year committed-use discount for the current usage right away.', cost: 1, complexity: 1, risk: 3, analysis: 'This locks in a discount on 5× over-provisioned capacity. You commit to paying for waste for 3 years. It is a one-way door made in the wrong order.'},
            {label: 'Right-size requests using observed usage (VPA recommendations), move batch workers to Spot VMs, then commit to the new steady baseline.', cost: 1, complexity: 1, risk: 1, analysis: 'The biggest saving is the 5× over-request. Spot suits restart-tolerant batch work. Committing after right-sizing locks in a discount on the correct size. This plausibly exceeds 30% within weeks.'},
            {label: 'Rewrite the hottest service in Go to reduce CPU.', cost: 3, complexity: 3, risk: 2, analysis: 'This takes months, and the waste isn’t CPU work but unused requested CPU. Even a perfect rewrite saves less than fixing requests.'},
            {label: 'Cut replicas in half across the board.', cost: 1, complexity: 1, risk: 3, analysis: 'This saves money quickly but cuts redundancy and burst headroom blindly. You risk the SLOs you were meeting.'}
          ],
          best: 1,
          expert: 'Look for the waste before optimising code. Requesting 2 vCPU and using 0.4 is mostly paying for air. Sequence matters: right-size, then move suitable work to cheaper capacity, then commit to the new baseline. Quantify each step and track the SLOs during the change. Code optimisation wins when the code itself is the dominant cost, which the numbers here don’t show.',
          flip: 'If requests already matched usage and one service burned 60% of the CPU on inefficient serialisation, profiling and optimising that code would be the highest-return move.'
        }
      },
      {
        id: 'unknown-dependency', title: 'Unknown downstream reliability', question: 'How should we design a system when the reliability of downstream dependencies is unknown?',
        move: 'Assume the dependency will be slow, down or wrong. Use timeouts, idempotent retries, a circuit breaker, a queue for non-interactive work, and a defined degraded mode, then measure the dependency’s real behaviour.',
        weeks: [8, 11, 14],
        diagram: {type: 'flow', nodes: ['Our service', 'Timeout + budgeted retry', 'Circuit breaker', 'Vendor API', 'Fallback / queue'], hot: 3, caption: 'Wrap what you don’t control. Decide the degraded experience before the vendor decides it for you.'},
        drill: {
          type: 'choose',
          scenario: 'You are integrating a new SMS vendor for login one-time codes and appointment reminders. The vendor publishes no SLA, and early tests show occasional 10-second stalls.',
          facts: ['Login codes are interactive: the user is waiting.', 'Reminders can go out any time within an hour.', 'An email fallback exists for login codes.'],
          ask: 'How do you integrate it?',
          options: [
            {label: 'Call the vendor synchronously everywhere with 3 retries.', cost: 1, complexity: 1, risk: 3, analysis: 'Stalls of 10 s × 3 retries block login threads and stack up during vendor incidents. Without an idempotency key, users may get duplicate codes.'},
            {label: 'Login codes: a 2 s timeout, one retry, a circuit breaker and an email fallback. Reminders: a queue with retries, backoff, a DLQ and dedupe keys. Measure vendor latency and errors from day one.', cost: 2, complexity: 2, risk: 1, analysis: 'It treats interactive and background paths differently, bounds the wait, defines a degraded mode, and builds the evidence (measured vendor reliability) for the next decision.'},
            {label: 'Integrate two SMS vendors with automatic failover from day one.', cost: 3, complexity: 3, risk: 2, analysis: 'Highly resilient, but it doubles integration and testing work before you know whether one vendor is good enough. It may be justified later by measured data.'},
            {label: 'Ask the vendor for an SLA before building anything.', cost: 1, complexity: 1, risk: 2, analysis: 'Worth asking, but an SLA is a refund policy, not a reliability guarantee. You still need timeouts and fallbacks.'}
          ],
          best: 1,
          expert: 'Design for the dependency you can’t see. Bound waits with timeouts, retry only idempotently and within budget, fail fast when it is clearly down (breaker), and give users a degraded path. Put non-interactive work on a queue. Then let measured data decide whether a second vendor is worth the cost.',
          flip: 'If SMS were the product itself (a messaging platform) or legally required with tight delivery times, multi-vendor failover would be justified from day one.'
        }
      },
      {
        id: 'premature-optimisation', title: 'Recognise premature optimisation', question: 'How do we recognise premature optimisation or overengineering?',
        move: 'Do the capacity maths before choosing the architecture. If the simple design handles 10× the projected need, the complex one is premature.',
        weeks: [22, 10, 23],
        diagram: {type: 'flow', nodes: ['Rate per second', '× time kept', '= items alive', '× size each', '= memory needed'], caption: 'Little’s Law in one line: items in the system = arrival rate × time each stays.'},
        drill: {
          type: 'estimate',
          scenario: 'Your agent platform stores each run’s execution state in Redis while the run is active, with a 1-hour TTL as the upper bound. Another team argues you “obviously need a Redis Cluster” for next year’s target of 5 million runs a day. Each run’s state is about 200 KB.',
          facts: ['Assume every run keeps its state for the full hour (the worst case).', 'Use an even daily rate first, then think about peaks separately.'],
          ask: 'How much memory does the live run state need, in GB (decimal)?',
          unit: 'GB',
          answer: 41.7,
          range: [35, 50],
          work: ['Rate: 5,000,000 runs / 86,400 s ≈ 58 runs/s.', 'Items alive (Little’s Law): 58/s × 3,600 s ≈ 208,000 runs.', 'Memory: 208,000 × 200 KB ≈ 41.7 GB.', 'With a 2× peak factor and about 30% headroom for fragmentation and replication buffers, plan for roughly 100 GB at peak.'],
          expert: 'About 42 GB on average, or around 100 GB at peak with headroom. Managed single-primary Redis instances exist in that range, so a cluster isn’t “obviously” needed. But the numbers show cheaper levers worth more than topology: shrink state (compress, keep large artifacts in GCS), cut the TTL to the real run duration (if p99 is 10 minutes, memory drops about 6×), and evict on completion. Re-check command throughput too. Throughput, not memory, is often what forces sharding.',
          flip: 'If run state were 2 MB, or command throughput approached a single primary’s limit, sharding (Redis Cluster) would be the honest answer. Then you would design keys by run ID to avoid cross-slot operations.'
        }
      }
    ]
  };
})(globalThis);
