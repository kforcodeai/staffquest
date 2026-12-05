[t1 staff]
We need our own short-link service for campaign messages. Where would you like to start?
[t2 learner]
With requirements. What are the creation and redirect volumes, retention, record size and redirect objectives? And can links change or be taken down after creation?
[t3 staff]
About 20 million new links a day and about 2 billion redirects a day, with peaks around 3× average. Links must work for 5 years. A record is about 500 bytes including indexes. Redirects need p99 under 50 ms and 99.95% availability. Destinations never change, but Trust and Safety disables about 2,000 links a day, and a disabled link must stop redirecting within 5 minutes. Click counts in reports can lag up to an hour, and 0.1% loss is fine. Codes can be at most 8 characters.
[t4 learner]
Numbers first. Peak redirects are 2 B / 86,400 × 3 ≈ 70k/s. Peak creations are 20 M / 86,400 × 3 ≈ 700/s. Total links are 20 M × 365 × 5 = 36.5 B, and at 500 B that's about 18 TB of data. 62⁷ ≈ 3.5 trillion, so 7 characters keeps us around 1% full. Six characters, at 56.8 B, would be too tight. What stores and edge infrastructure do you already run?
[t5 evidence:storage-node-limits]
**Simulated case data. Limits of the configurations the team already runs.**

| Technology | Largest node or account limit the team runs | Measured throughput |
|---|---|---|
| PostgreSQL | 4 TB usable storage per node; primary + 2 replicas | ~20,000 indexed point reads/s and ~5,000 inserts/s per node |
| Redis | 64 GB memory per node; primary + 1 replica | ~100,000 simple ops/s per node |
| Managed key-value store | No practical storage limit; account limits of 100,000 reads/s and 10,000 writes/s per table | Single-digit ms reads, strongly consistent reads available |
| Global CDN | Honours `Cache-Control` on any response. Purge by URL takes ~1–2 min. Access logs stream to Plumtrail's pipeline with ~5 min delay | — |
[t6 learner]
I'll go a different way from a sharded database. I'd store links in the managed key-value store, keyed by code. It has no storage ceiling, so the 18 TB doesn't need any shard planning from us. Even if every one of the 70k/s peak redirects reached it, that's under the 100k/s account limit, with single-digit millisecond reads against a 50 ms p99. Writes at 700/s are far under 10k/s. Four engineers in a quarter shouldn't spend it building resharding tooling.

So I wouldn't add a Redis tier at all. I'd put the CDN in front of the redirect service instead. That takes load off the store, keeps us away from the account limit during big campaign sends, and serves recipients from the edge.
[t7 staff]
How are codes generated?
[t8 learner]
Random 7-character base62 codes, written with a conditional put that fails if the key already exists. With about 1% of the space used after five years, roughly 1 in 100 creations needs a retry, so about 1.01 attempts on average. That's cheap. It needs no coordinator, and the codes aren't guessable. A counter with leased ranges would also work. I just don't want another stateful component.
[t9 staff]
A CDN in front of redirects — how do you handle disabled links and click counts?
[t10 learner]
Two problems, and I'll take them in turn.

Disabled links: the service returns a 302 with `Cache-Control: max-age=240`, so the CDN can serve a redirect for at most 4 minutes. On a disable we also purge the URL, which takes 1–2 minutes. The purge is the normal path, and the 240-second max-age guarantees the 5-minute bound even if a purge fails. The service reads the store with strongly consistent reads, so there's no second cache layer whose TTL would stack on top. I'd use a 302 rather than a 301, because browsers cache a 301 indefinitely.

Click counts: CDN hits never reach our service, so counting clicks in the service would undercount badly. Instead I'd count from the CDN access logs, which stream to our pipeline with about 5 minutes' delay. That's well inside the hour. Requests that miss the CDN also appear in its logs, so there's one source of truth for clicks.
[t11 staff]
What CDN hit ratio are you expecting?
[t12 learner]
I don't have a measured number for the CDN. The prototype's in-process cache got 95% at 50 GB, but CDN caches are split per edge location, so I'd expect lower. The design doesn't depend on it, though. At 0% hits the store still handles 70k/s under its 100k/s limit. I'd check in a pilot with one customer's campaigns and watch the store's read rate against the account limit. If it got close, I'd ask for a limit increase or add a small cache in the service.
[t13 staff]
Summarise.
[t14 learner]
Random 7-character codes with conditional puts in the managed KV store. A redirect service returning 302s with a 4-minute max-age behind the CDN. Purge on disable, with max-age as the backstop for the 5-minute rule. Clicks counted from CDN logs. Main risks: the unmeasured CDN hit ratio, and our dependency on the KV account limit at peak. Both are measurable in a pilot before migration.
