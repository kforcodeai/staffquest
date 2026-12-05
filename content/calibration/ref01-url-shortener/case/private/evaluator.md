# Evaluator notes — Campaign short links (v1, calibration reference case)

This is a calibration reference case. The facts are simulated case data from `interviewer.md` and `evidence.yaml`. Judge each turn only against the facts that had been stated or revealed by that turn.

## What the learner is expected to demonstrate

1. **Framing.** Redirect latency and availability, durable links for 5 years, click counts for campaign reports, and, once asked about, the 5-minute disable requirement.
2. **Quantitative reasoning.** Redirect and creation rates, total links and storage, ID-space size, and the read load behind the cache.
3. **Technical understanding.** A collision-free or collision-checked identifier scheme. 302 (or 307) rather than 301 because of click counting and disabling. A cache policy consistent with the freshness requirement.
4. **Alternatives and economics.** Storage choice and ID scheme justified against at least one alternative, using technology the team runs.
5. **Reliability and correctness.** Behaviour when the cache or a storage node fails, and how disables propagate through every cache layer.

## Key calculations (show arithmetic)

- **Redirects:** 2,000,000,000 / 86,400 s ≈ **23,148/s** average, × 3 ≈ **69,444/s (≈70k/s)** at peak.
- **Creations:** 20,000,000 / 86,400 ≈ **231/s** average, × 3 ≈ **694/s** at peak.
- **Links at steady state:** 20 M × 365 × 5 = **36.5 billion**.
- **Storage:** 36.5 × 10⁹ × 500 B = 1.825 × 10¹³ B = **18.25 TB** (decimal) before replication. With 3 copies (primary + 2 replicas) it is **54.75 TB**. Growth is 7.3 B links/year × 500 B = **3.65 TB/year**.
  - This **does not fit in one Redis node**: 18,250 GB / 64 GB ≈ **285 nodes' worth** of memory. It also does not fit on one Postgres node: 18.25 / 4 ≈ 4.6, so at least 5 shards at 100% full, or **~8 shards** at ~60% fill (≈2.3 TB each). A managed KV store has no practical storage limit.
- **ID space (base62):** 62⁶ = **56,800,235,584 ≈ 56.8 B** and 62⁷ = **3,521,614,606,208 ≈ 3.52 T**.
  - With 6 characters, 36.5 B / 56.8 B ≈ **64%** of the space is used after 5 years. That is too tight, and random generation would need ≈1 / (1 − 0.64) ≈ 2.8 attempts per insert.
  - With 7 characters, 36.5 B / 3.52 T ≈ **1.04%** is used. A random 7-character code collides with probability ≈1% at year 5, so ≈1.01 expected attempts. 7 characters is within the customers' maximum of 8.
- **Cache:** ~100 M distinct links/day × 500 B ≈ **50 GB**. The measured 95% hit ratio at 50 GB gives misses of 69,444 × 0.05 ≈ **3,472/s (≈3.5k/s)** at peak to the store.
  - **Even with no cache**, 70k reads/s is within 8 Postgres shards × 20k = 160k/s, or within the KV account limit of 100k/s. So a cache outage degrades latency and headroom but does not by itself make the service unavailable. This is a strong insight but not required.
- **Writes:** ≈694/s at peak, trivial for any listed store.
- **Optional:** response bandwidth of ≈70k/s × ~500 B ≈ 35 MB/s. Click events of ≈2 B/day; at ~100 B each that is ≈200 GB/day of raw events.

## Strong approaches (accept all of these)

1. **Main reference design.** Each app instance leases blocks of IDs from a counter (for example, a Postgres sequence or a row allocating ranges of 1 M IDs). The IDs are encoded as 7-character base62, optionally with a reversible permutation so codes cannot be enumerated. Links are stored in Postgres sharded by code (or in the managed KV store) behind a read-through Redis cache of ~50–100 GB, with a 302 redirect. Disables write the flag and delete the cache key, with a cache TTL ≤ 5 min as a backstop. Click events go asynchronously to a queue or stream and are aggregated at least hourly.
2. **Random 7-character codes with conditional insert** (put-if-absent or a unique constraint, retry on conflict). This is equally valid at ≈1% fill.
3. **CDN caching of the 302 response** with `max-age` ≤ 5 minutes (or a purge on disable), with clicks counted from CDN access logs (~5 min delay, within the 1-hour requirement). This is valid when the learner addresses click counting. Without addressing it, CDN hits would never reach the service, so the counts would be lost.
4. **Hash of the destination plus a disambiguator** is acceptable if collisions are handled. Identical destinations still need different codes per campaign, so pure hash-of-URL dedup is wrong only if the learner relies on it for per-campaign counts.
5. **Managed KV store with no separate cache.** This is valid: 70k/s is under the 100k/s account limit with single-digit ms reads, within the 50 ms p99. A learner may argue the cache is unnecessary, or add one to gain headroom.

## Common errors and how to label them

| Error | Dimension | Label |
|---|---|---|
| Storage miscalculated by orders of magnitude (for example, 18 GB instead of 18 TB) | quantitative_reasoning | needs_correction |
| A design decision that rests on that miscalculation (for example, one in-memory node holding every link) | alternatives_and_economics or technical_understanding | needs_correction or developing |
| 6-character codes justified as "plenty" | quantitative_reasoning | developing or needs_correction |
| 301 chosen with no awareness of browser caching (breaks click counts and disabling) | technical_understanding | developing |
| A cache TTL longer than 5 min with no invalidation, after the disable requirement was stated | reliability_and_correctness | developing or needs_correction |
| Stacked CDN and app-cache TTLs whose sum exceeds 5 min | reliability_and_correctness | developing |

## Things that must NOT be penalised

- Choosing Postgres, the managed KV store, or Redis-as-cache. Choosing counter ranges, random codes or another collision-safe scheme.
- Approximate arithmetic within ~20%, or rounding 69,444 to 70k.
- Not covering the disable requirement **if the learner was never told about it** (Ines states it only when asked).
- Leaving out a CDN, bandwidth or click-event volume estimates.
- In short sessions, failure handling or verification that was never reached. Mark it `not_observed`, not wrong.

## Suggested follow-ups and resources

- `sdi-xu` (URL shortener chapter), `ddia` (Partitioning), `sre-nalsd` (capacity estimates), `rfc-9110` (redirect status codes), `redis-expire` (TTL).
