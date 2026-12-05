[t1 staff]
We need our own short-link service for campaign messages. Where would you like to start?
[t2 learner]
I'd like to pin down scale and guarantees first. How many links are created a day, and how many redirects? How long must links keep working? What latency and availability do redirects need? Can a link's destination be changed or removed? And what do customers need from click counts?
[t3 staff]
About 20 million new links a day and about 2 billion redirects a day. Peak is roughly 3× the daily average for both. Links must work for 5 years. A record is about 500 bytes including indexes. Redirects need p99 under 50 ms at the service and 99.95% availability. Destinations never change, but Trust and Safety disables about 2,000 phishing links a day, and a disabled link must stop redirecting within 5 minutes. Customers see per-link click counts that may be up to an hour behind, and losing 0.1% of clicks is fine. Codes can be at most 8 characters, and case-sensitive is OK.
[t4 learner]
Thanks. Before I size anything, can I see the prototype traffic and cache measurements, and the limits of the stores you run?
[t5 evidence:redirect-traffic-profile]
**Simulated case data. A one-week shadow prototype that mirrored the third-party shortener's traffic.**

| Measure | Daily average | Peak |
|---|---|---|
| Link creations | ~231/s (20 M/day) | ~690/s |
| Redirects | ~23,100/s (2 B/day) | ~69,000/s |

- Distinct links redirected per day: about 100 million.
- 80% of redirects go to links created in the last 7 days.
- Hit ratio of an in-memory LRU cache of link records, by cache size:

| Cache size | Hit ratio |
|---|---|
| 10 GB | 85% |
| 50 GB | 95% |
| 100 GB | 97% |
[t6 evidence:storage-node-limits]
**Simulated case data. Limits of the configurations the team already runs.**

| Technology | Largest node or account limit the team runs | Measured throughput |
|---|---|---|
| PostgreSQL | 4 TB usable storage per node; primary + 2 replicas | ~20,000 indexed point reads/s and ~5,000 inserts/s per node |
| Redis | 64 GB memory per node; primary + 1 replica | ~100,000 simple ops/s per node |
| Managed key-value store | No practical storage limit; account limits of 100,000 reads/s and 10,000 writes/s per table | Single-digit ms reads, strongly consistent reads available |
| Global CDN | Honours `Cache-Control` on any response. Purge by URL takes ~1–2 min. Access logs stream to Plumtrail's pipeline with ~5 min delay | — |
[t7 learner]
Here are the numbers.

Redirects: 2 B / 86,400 ≈ 23k/s on average, so about 70k/s at peak. Creations: 20 M / 86,400 ≈ 230/s, so about 700/s at peak. It's very read-heavy.

Total links: 20 M × 365 × 5 = 36.5 billion. At 500 B each that's 36.5 × 10⁹ × 500 B ≈ 18.25 TB, or about 55 TB with three copies, growing about 3.65 TB a year. That's far more than one 4 TB Postgres node, so I'd shard Postgres by short code. Eight shards keeps each around 2.3 TB, about 60% full at year 5. We can start with fewer and split as we grow.

Code length: 62⁶ ≈ 56.8 B, which would be about 64% full after 5 years. 62⁷ ≈ 3.5 T, which is about 1% full. So 7 characters, within the 8-character limit.

Reads: a 50 GB cache gives 95% hits, so about 3.5k reads/s reach Postgres at peak. That's spread over 8 shards and is tiny.
[t8 staff]
How do you generate the codes?
[t9 learner]
I'd use range allocation. Each redirect-service instance leases a block of, say, a million IDs from a small allocator table in Postgres, using one transactional update per block. It then hands out IDs from memory and encodes them as 7 base62 characters. At about 700 creations a second, the allocator is touched a few times an hour, and IDs never collide, so there's no read-before-write. If an instance crashes we lose the rest of its block, which is fine at 1% utilisation. Sequential codes are guessable, so I'd run each ID through a reversible permutation over the 62⁷ space before encoding. Customers can't then enumerate other campaigns' links. Random codes with a conditional insert would also work at this fill level. I prefer ranges because nothing ever needs a retry.
[t10 staff]
Walk me through a redirect, including disabled links and clicks.
[t11 learner]
A GET for the code goes to the redirect service, which looks in the Redis cache and on a miss reads the Postgres shard, then populates the cache. It returns a 302, not a 301. A 301 is cacheable by browsers by default, so repeat clicks would never reach us. We'd undercount, and we couldn't stop a disabled link the browser had already cached.

For disabling, Trust and Safety sets the disabled flag in Postgres and we delete the cache key through an invalidation message. As a backstop, cache entries have a TTL of at most 5 minutes, so even a lost invalidation meets the 5-minute rule. A disabled link returns 410 with the "link disabled" page.

For clicks, the service emits a click event asynchronously to a stream after responding. It never blocks the redirect on analytics. A consumer aggregates per link and writes counts every few minutes, well inside the hour, and losing 0.1% is acceptable, so a buffered fire-and-forget producer is fine.
[t12 staff]
What happens if the Redis cache goes down at peak?
[t13 learner]
All 70k/s would fall through to Postgres. Over 8 shards that's about 8.75k reads/s each, under the ~20k/s per node, so it's survivable: slower, but not an outage. I'd still protect against a thundering herd while it refills: coalesce concurrent misses for the same code, and use short connection-pool timeouts. If one Postgres shard's primary fails, reads can go to its replicas, because links are immutable apart from the disable flag. Creations on that shard pause until failover. Since IDs come from leased blocks, new links can be routed to other shards during that time.
[t14 staff]
We're near time. Summarise, and tell me what you're least sure of.
[t15 learner]
Summary: 7-character base62 codes from leased ID ranges with a permutation. Postgres sharded by code, about 8 shards by year 5, behind a ~50 GB read-through Redis cache. 302 redirects. Disables invalidate the cache, with a TTL of at most 5 minutes as a backstop. Async click events aggregated every few minutes. To verify: synthetic redirect probes for p99 and availability, a measured disable-to-blocked time from test links, and a load test at 70k/s with the cache cold. The assumption I'm least sure of is the 500-byte record, which drives shard count. I'd measure it on real data before committing to eight shards.
