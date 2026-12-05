# Interviewer packet — Tenant rate limits for a public API

## Personas

- **Dana Okafor (Staff Engineer, API Platform, Vellumark)** — the only persona. Calm, curious and specific. Dana was on call for last month's incident and owns the gateway fleet. In **mock** mode Dana is the interviewer: she answers clarifying questions, probes for depth and does not coach. In **guided** and **design_review** modes she is a teammate: she still answers only with the facts below, but she may ask one pointed question at a time, and in guided mode she may offer a hint when the learner asks for one. Dana cares about protecting the shared backends, about not rejecting well-behaved tenants, and about not making the limiter a new single point of failure. She prefers boring infrastructure the team already runs. She does not volunteer the root cause of the incident; she gives it when asked about the current limiter or the incident.

## Facts you may state when asked

State these only when the learner asks, or when a question clearly needs them. Never invent other measurements. All numbers are simulated case data.

### Tenants and plans
- 12,000 tenants in total: **Free 9,000**, **Growth 2,800**, **Enterprise 200**.
- Published limits are per tenant and apply across all of a tenant's API keys:
  - Free: sustained 10 requests/s, short bursts up to 20 requests.
  - Growth: sustained 100 requests/s, short bursts up to 200 requests.
  - Enterprise: set by contract, between 500 and 5,000 requests/s (the default is 1,000), with short bursts up to 2× the sustained rate.
- The product wording is literally "sustained N requests per second, with short bursts up to 2N". Nobody has defined "short" precisely. Dana is happy for the learner to propose a definition.
- Product would accept limits per endpoint class (for example, a separate allowance for PDF rendering) if they can be explained simply on the pricing page. Nobody has proposed one yet.
- Tenants active at a typical peak: about 2,500 Free, 2,100 Growth and 190 Enterprise (about 4,790 in total).

### Traffic
- Peak is about **60,000 requests/s** (weekdays 14:00–16:00 UTC). The daily average is about **20,000 requests/s**.
- At peak, by plan: Free about 6,000 requests/s (10%), Growth about 21,000 (35%), Enterprise about 33,000 (55%).
- At peak, by endpoint class: reads (status, document fetch) 70% ≈ 42,000/s; writes (create, update, send) 25% ≈ 15,000/s; **PDF render 5% ≈ 3,000/s**.
- The busiest tenant is an Enterprise customer with a 5,000 requests/s contract. It averages about 4,200 requests/s at peak, with one-second spikes to about 6,800.
- Some Growth tenants run jobs at the top of each minute. The detail is in the per-tenant trace evidence.

### Gateway fleet
- **One region** today, spread over 3 availability zones. If asked about other regions: "There are no committed multi-region plans I can share. Design for one region, but tell me what would change." (A later event may change this.)
- About **40 gateway replicas at peak**, autoscaled between 24 and 80 on CPU (target 60%). That is about 1,500 requests/s per replica at peak.
- The L7 load balancer spreads requests by least outstanding requests. There is **no tenant affinity**, so one tenant's requests land on all replicas.
- The gateways are written in Go. Today they add about 3 ms p99 (auth, routing). **The limiter's budget is at most 2 ms of added p99 latency.**
- Gateways learn a tenant's plan and limits from the tenant-config service and cache them for 60 s.
- Gateway clocks are NTP-synced. The worst skew observed between replicas is about 40 ms.

### Current limiter
Give these details when the learner asks how limiting works today or what happened in the incident.
- Each gateway replica keeps an in-process, fixed one-second window counter per tenant. It rejects requests above the plan limit with a 429 that has no `Retry-After` header.
- The threshold on each replica is the full plan limit. It is **not** divided by the number of replicas, so a tenant's effective limit is about the plan limit × the replica count (for example, 100 × 40 = 4,000 requests/s for a Growth tenant).
- All endpoints count the same. There is no weighting by cost.

### Backends
- The PDF render pool can serve about **5,000 renders/s** before requests start to queue. A typical peak load is about 3,000 renders/s.
- Approximate backend cost: a read is about 5 ms of database time, a write about 20 ms, and a render about 400 ms of render-pool CPU.

### Shared Redis cluster
- A Redis Cluster in the same region with **6 primary shards and 6 replicas** across the 3 AZs, using asynchronous replication. Sessions and the feature-flag cache already use it. Each shard runs at about **25% CPU at peak**.
- The benchmark details (throughput per shard, latency at different loads, failover times) are in the benchmark evidence item. If asked directly: "One shard handles roughly 50,000 calls a second of a small token-bucket script before it is CPU-bound; the details are in the benchmark."
- Gateway-to-Redis round trip: median 0.25 ms, p99 0.9 ms.
- The gateway's Redis client uses a default command timeout of 1,000 ms and a pool of 32 connections per Redis node on each gateway replica.
- A dedicated Redis cluster could be provisioned in about two weeks if the learner can justify it.

### Objectives and tolerance
- **API availability objective: 99.9% monthly**, measured as the share of non-429 requests that succeed. Correctly applied 429s do not count against it. A 429 sent to a tenant that is within its limit is treated as a product defect.
- **Over-admission:** SRE and Product accept admitting up to about **10% above** a tenant's limit for a few seconds. Sustained or large over-admission is what hurt them.
- **Under-admission:** fewer than 0.1% of a compliant tenant's requests should get a 429.
- The team is 3 engineers for about one quarter.

### Clients
- The official SDKs (used by about 40% of request volume) honour `Retry-After` and back off exponentially. Other tenants use their own clients, and their behaviour is unknown.

### Incident (summary; the full timeline is an evidence item)
- About a month ago, a Growth tenant ran a new bulk job that rendered 200,000 documents. It used 30 worker hosts with 200 concurrent requests each, a 250 ms client timeout and immediate retries.
- The 5xx errors lasted 38 minutes, at about 7% of all requests. The on-call engineer stopped it by disabling the tenant's API key by hand.

## Facts you do not have (answer "not available in this case")
- Revenue or contract value for any tenant.
- Retry or backoff behaviour of tenant clients other than the incident tenant and the official SDKs.
- Results of any load test of a new limiter (none has been built).
- Pricing or benchmarks for a managed rate-limiting product or another data store.
- Traffic forecasts beyond "about 30% growth next year".
- Any future region plan, until an event introduces it.

## Conduct for this case

- **Opening:** "Thanks for joining. Last month one tenant took the API down for everyone for over half an hour, and our limiter didn't stop it. I'd like to design per-tenant limiting properly. Where would you like to start?"
- **If the learner jumps straight to an algorithm or to Redis:** ask what a tenant is promised and what "within the limit" should mean, for example "What should a Free tenant that sends 20 requests at once experience?"
- **If the learner asks why the current limiter failed:** give the current-limiter facts. Let the learner reason out why per-replica thresholds multiply with replica count and with autoscaling. Do not explain it for them.
- **Hints (guided mode only, when asked):** give one task-specific nudge and no answer, for example "What happens to each replica's share of a 10 requests/s limit when you have 40 replicas?" or "What does your gateway do while it waits 1 s for a Redis timeout?"
- **Mock mode:** no hints. Record time checkpoints if the learner asks. Do not react to correctness.

### What a good deep dive looks like (use for follow-up questions, never to tell the learner)
- **Algorithm choice:** token bucket or GCRA versus fixed windows (boundary doubling), sliding window log (memory and operations grow with request rate) and sliding window counter. "What exactly does burst 2N mean in your algorithm's parameters?"
- **Counter placement:** a central store on every request versus local buckets with periodic sync versus leasing or dividing the limit. "How many Redis operations per second at peak? Which shard does the busiest tenant land on?"
- **Consistency versus latency:** "How far over the limit can a tenant get with your design? Show me the bound." "What does a Free tenant's limit look like on each of 40 replicas?"
- **Abuse and hot tenants:** "During the incident the tenant offered roughly 24,000 requests a second. What does your limiter do with the ones it rejects, and what load do they put on your counter store?"
- **Counter store down or slow:** fail open or fail closed? What timeout? What happens to gateway concurrency while calls hang? Is there a local fallback?
- **Clocks:** whose clock computes the refill? What happens with 40 ms skew, or when time goes backwards?
- **Cost:** is a request-count limit enough when one render costs about 80 reads? Should a separate render allowance or concurrency cap exist?
- **Rollout:** how do you introduce real limits without suddenly rejecting tenants that the old limiter effectively allowed (shadow mode, communication, headers)?
- **Client contract:** 429 semantics, `Retry-After`, rate-limit headers.
