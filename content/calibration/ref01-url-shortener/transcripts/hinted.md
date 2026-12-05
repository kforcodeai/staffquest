[t1 staff]
We need our own short-link service for campaign messages. Where would you like to start?
[t2 learner]
I'd like the volumes and requirements first. How many links are created and redirected per day, how long do they last, and what are the latency and availability targets? Can links be changed or removed?
[t3 staff]
About 20 million new links a day and about 2 billion redirects a day, with peaks around 3× average. Links must work for 5 years. A record is about 500 bytes including indexes. Redirects need p99 under 50 ms and 99.95% availability. Destinations never change, but Trust and Safety disables about 2,000 links a day, and a disabled link must stop redirecting within 5 minutes. Codes can be at most 8 characters. Our largest Postgres node has about 4 TB usable and our largest Redis node is 64 GB.
[t4 learner]
OK. Redirects are 2 B / 86,400 ≈ 23k/s, so about 70k/s at peak. Creations are about 230/s, so about 700/s at peak. Over five years that's 20 M × 365 × 5 = 36.5 B links, and × 500 B ≈ 18 TB. That needs several Postgres nodes, so I'd shard by code across about 8 shards. For codes, I'd use 6 base62 characters. 62⁶ is about 56.8 billion, which is plenty.
[t5 staff]
Let's stay on code length for a moment. How confident are you in six?
[t6 learner]
Honestly, not very. I picked it because it's short. Could I get a hint?
[t7 staff]
Hint: compare how many links you'll hold after five years with the size of your code space. How full would it be?
[t8 learner]
Right. 36.5 B links against 56.8 B codes means the space is about 64% full by year 5. Random generation would collide constantly, about 2.8 attempts per insert by then, and we'd have no room to grow. Seven characters gives 62⁷ ≈ 3.5 trillion, about 1% full, and it's still within the 8-character limit. To avoid collisions entirely, I'd hand out IDs from leased counter ranges and encode them in base62.
[t9 staff]
Walk me through a redirect, including caching.
[t10 learner]
The redirect service checks a Redis cache and on a miss reads the Postgres shard for that code. It returns a 302 so browsers don't cache the redirect permanently and we still count clicks. Since a destination never changes, I'd cache entries for 24 hours to keep the hit ratio high. Click events go asynchronously to a stream. I think that covers the cache, but I'm not sure I've handled every requirement. Could I get a hint?
[t11 staff]
Hint: what does a cached entry do after a link is disabled?
[t12 learner]
It keeps redirecting. With a 24-hour TTL, a disabled phishing link could keep working for up to a day, which breaks the 5-minute rule. So when a link is disabled I'd set the flag in Postgres and delete the cache key straight away. I'd also cap the TTL at 5 minutes, so a missed invalidation still meets the requirement. A shorter TTL may lower the hit ratio a bit, and I'd measure that rather than assume.
[t13 staff]
Please summarise.
[t14 learner]
Seven-character base62 codes from leased counter ranges. Postgres sharded by code across about 8 shards, behind a Redis cache. 302 redirects. On disable, invalidate the cache key, with a TTL of at most 5 minutes as a backstop. Async click events.
