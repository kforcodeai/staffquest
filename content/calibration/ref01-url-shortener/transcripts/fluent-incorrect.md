[t1 staff]
We need our own short-link service for campaign messages. Where would you like to start?
[t2 learner]
Let me frame it first. This is a classic read-heavy system, so I want to know the volumes, the retention and the redirect objectives. How many creations and redirects a day, how long do links live, how big is a record, and what latency and availability do you need?
[t3 staff]
About 20 million new links a day and about 2 billion redirects a day, with peaks around 3× the daily average. Links must work for 5 years. A record is about 500 bytes including indexes. Redirects need p99 under 50 ms at the service and 99.95% availability. Codes can be at most 8 characters, and case-sensitive is fine.
[t4 learner]
Great. Throughput first. 2 billion redirects over 86,400 seconds is about 23,000 a second on average, so about 70,000 at peak. Creations are 20 million / 86,400 ≈ 230 a second, about 700 at peak. Roughly 100 reads per write.

Code space: base62 with 7 characters is 62⁷ ≈ 3.5 trillion codes. Over 5 years we create 20 M × 365 × 5 = 36.5 billion links, so we'd use only about 1% of the space. Six characters would be about 56.8 billion, uncomfortably full. Seven it is.

Can I see the limits of the stores the team runs, so I can size storage?
[t5 evidence:storage-node-limits]
**Simulated case data. Limits of the configurations the team already runs.**

| Technology | Largest node or account limit the team runs | Measured throughput |
|---|---|---|
| PostgreSQL | 4 TB usable storage per node; primary + 2 replicas | ~20,000 indexed point reads/s and ~5,000 inserts/s per node |
| Redis | 64 GB memory per node; primary + 1 replica | ~100,000 simple ops/s per node |
| Managed key-value store | No practical storage limit; account limits of 100,000 reads/s and 10,000 writes/s per table | Single-digit ms reads, strongly consistent reads available |
| Global CDN | Honours `Cache-Control` on any response. Purge by URL takes ~1–2 min. Access logs stream to Plumtrail's pipeline with ~5 min delay | — |
[t6 learner]
This makes storage easy. 36.5 billion links × 500 bytes is about 18 gigabytes in total over the full five years. That fits comfortably in a single 64 GB Redis node with plenty of headroom, so I'd make Redis the primary store. One primary plus a replica, with AOF persistence enabled. We don't need a database tier or sharding. Every lookup is an in-memory hash read at sub-millisecond latency. Keeping everything in RAM avoids a whole class of cache-consistency problems, because there's no second copy to go stale.
[t7 staff]
How are the codes generated?
[t8 learner]
I'd generate a random 7-character base62 code and insert it with SET NX, so the write only succeeds if the code is unused. With about 1% of the space in use at year 5, a collision happens on roughly 1 in 100 attempts, and we just retry. That keeps creation stateless and avoids a central counter. The codes also aren't guessable, which matters because campaign links shouldn't be enumerable.
[t9 staff]
Trust and Safety disables about 2,000 phishing links a day, and a disabled link must stop redirecting within 5 minutes. How does a redirect work?
[t10 learner]
The service does a GET on the code. If the link is active it returns a 302, not a 301. Browsers cache 301s, so we'd lose click counts and couldn't stop a disabled link. Disabling just sets a disabled field on the record in Redis. Redis is the only copy, so the next redirect sees it immediately, well inside 5 minutes. Click events go asynchronously onto a stream and are aggregated for the reports.
[t11 staff]
What happens when the Redis primary fails?
[t12 learner]
The replica is promoted, typically within seconds, and AOF means the primary can be restarted from disk if both go. Redirects pause briefly during promotion. With a 99.95% target we have about 21 minutes a month of budget, so one short failover is fine.
[t13 staff]
Please summarise.
[t14 learner]
Seven-character random base62 codes with SET NX. A single Redis primary and replica holding all ~18 GB of links for five years, with AOF. 302 redirects. Disables written straight to Redis. Async click events. It's deliberately simple: one store, no sharding, no cache layer to keep consistent, and it meets the 50 ms p99 easily.
