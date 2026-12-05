[t1 staff]
We need our own short-link service for campaign messages. This is a short session, about 12 minutes. Where would you like to start?
[t2 learner]
Scale. How many links a day, how many redirects, how long do links live, and how big is a record?
[t3 staff]
About 20 million new links a day and about 2 billion redirects a day, with peaks around 3× average. Links must work for 5 years. A record is about 500 bytes including indexes. Codes can be at most 8 characters.
[t4 learner]
Redirects are 2 B / 86,400 ≈ 23k/s, about 70k/s at peak. Creations are about 230/s, about 700/s at peak. Over five years that's 36.5 B links, and at 500 B each about 18 TB. For the ID space, 62⁶ ≈ 56.8 B would be about 64% used, so 7 characters: 62⁷ ≈ 3.5 T, about 1% used. What stores does the team run?
[t5 staff]
Postgres, Redis and a managed key-value store. Our largest Postgres node has about 4 TB usable, with about 20,000 point reads a second. Our largest Redis node is 64 GB.
[t6 learner]
Then the link table can't live on one Postgres node. 18 TB over 4 TB nodes means at least 5 shards, and I'd plan for about 8 so each is roughly 60% full. Shard by the short code, since every redirect is a point lookup by code. The table is just code → destination, customer id, campaign id, created at and expires at, with the code as the primary key.

Codes come from counter ranges. Each app instance leases a block of IDs and encodes them in base62, so there are no collisions and no read-before-write.
[t7 staff]
What does the redirect path look like?
[t8 learner]
A GET for the code hits the redirect service, which checks a Redis read-through cache and falls back to the Postgres shard. It responds with a 302 so the browser comes back to us each time and the click gets counted. Clicks are written asynchronously to a stream and aggregated for reports. For cache size, at 500 B per record a few tens of gigabytes would hold the links that are clicked on any given day, and Redis handles the volume easily. Peak reads that miss the cache are a small fraction of 70k/s.
[t9 staff]
Fine. What would the creation API look like?
[t10 learner]
POST /links with the destination, customer id and campaign id, returning the code and the full short URL. A campaign send can create links in bulk, so I'd also accept a batch of up to a few thousand destinations in one request to cut round trips. It's idempotent on a client-supplied request id, so a retried batch doesn't create duplicate links.
[t11 staff]
We're out of time. Thanks, that's where we'll stop.
