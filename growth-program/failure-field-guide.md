# Production Failure Field Guide

**36 failures that cause most real production incidents, each written as the same ten-step investigation.** Use it two ways:
- **As a reference during real work.**
- **As drills.** The Incident Friday host gives only the **Symptoms** row, flips the matching failure flag or sets up the fault, and the team works through the rest.

The aim is a repeatable way of thinking, not memorized commands. Commands are in [toolbox.md](toolbox.md); terms are in [glossary.md](glossary.md).

## The ten steps

1. **Symptoms:** what users and engineers observe.
2. **Look at:** which metrics, logs and traces to open first.
3. **Hypotheses to separate:** the competing explanations, and what would distinguish them.
4. **Tools:** the commands and dashboards that produce that evidence.
5. **Isolate and size the blast radius:** which component, and who is affected (all users, one tenant, one zone, one version).
6. **Mitigate now:** stop the harm before understanding it fully.
7. **Usual root causes.**
8. **Permanent fix.**
9. **Prevent recurrence:** architecture, monitoring, tests, process.
10. **Practice:** where to rehearse it without hurting anyone.

## The first 10 minutes of any incident

1. **Scope:** what is failing, for whom, since when? Get one concrete failing example (request ID, tenant, timestamp).
2. **What changed?** Deploys, config, feature flags, traffic, dependencies, infrastructure, certificates, data volume.
3. **Is it getting worse?** If customers are hurt, choose a mitigation now: roll back, turn off a flag, shed load, fail over, scale.
4. **Declare** if it is spreading or lasting. Name a commander and open an incident channel.
5. **Write down** every hypothesis and observation with a timestamp. That becomes the postmortem timeline.

**Contents:**
- Application and runtime: F01–F09
- Databases: F10–F14
- Redis and caching: F15–F19
- Networking: F20–F25
- Kubernetes and containers: F26–F29
- Asynchronous work: F30–F33
- Observability and hosts: F34–F36

---

## Application and runtime

### F01 API returning 500, 502, 503 or 504

| Step | |
|---|---|
| Symptoms | Error-rate alert; users see failures; the mix of status codes shifts |
| Look at | Error rate by status code, endpoint, version, pod, zone and tenant; the change log (deploys, config, flags); dependency error rates; load balancer and proxy logs |
| Hypotheses to separate | The status code points the way. **500**: your app threw. **502**: a proxy got a bad or closed response from upstream (crashed pod, reset, keep-alive mismatch). **503**: no healthy upstream, overload, or circuit open. **504**: upstream timed out. Then: new code, a dependency, capacity, or infrastructure? |
| Tools | Grafana RED split by version; `kubectl get pods` (restarts); `kubectl rollout history`; Envoy access-log response flags (`UH` no healthy upstream, `UF` connect failure, `UO` overflow/circuit breaker, `UT` timeout, `URX` retries exhausted); traces of failing requests |
| Isolate and blast radius | All endpoints or one? One version, pod, zone or tenant? Does the start time match a change? |
| Mitigate now | Started with a change: roll back or turn off the flag. Saturated: scale out or shed load. Dependency down: fail over or degrade the feature. |
| Usual root causes | Bad deploy or config; dependency outage; pool exhaustion (F10); crash loops (F26); expired certificate (F21); capacity |
| Permanent fix | Fix the defect; add timeouts and circuit breakers around the dependency; add capacity |
| Prevent recurrence | Canary with automatic rollback on error rate; burn-rate alerts; contract tests between services |
| Practice | Demo flags `paymentFailure`, `productCatalogFailure`, `paymentUnreachable` |

### F02 Latency rises while traffic is flat

| Step | |
|---|---|
| Symptoms | p95/p99 latency up while the average may look fine; timeouts; request rate unchanged |
| Look at | Latency per endpoint and per dependency span; saturation (CPU throttling, pool wait time, event-loop lag, GC time); database slow queries; Redis latency |
| Hypotheses to separate | A slower dependency, or waiting for a resource inside your service (pool, lock, event loop)? Infrastructure (throttling, noisy neighbor, network)? A changed request mix (bigger payloads, one heavy tenant)? |
| Tools | Traces: find the span that grew; `histogram_quantile` per dependency; pool "pending acquire" metrics; `pg_stat_activity` wait events; Redis `SLOWLOG`; cgroup `nr_throttled` |
| Isolate and blast radius | One endpoint, one tenant, one pod, node or zone? |
| Mitigate now | Roll back a recent change; disable the expensive feature; fail fast with timeouts. Add replicas or pool size only if the downstream has headroom. |
| Usual root causes | Slow query after growth (F11); lock contention (F12); GC pauses; CPU throttling (F28); undersized pool; N+1 queries; a degraded dependency; a cold cache |
| Permanent fix | Fix the query or index; right-size resources; add caching; add timeouts and bulkheads |
| Prevent recurrence | p99 latency SLO per endpoint; per-dependency latency panels; load tests at expected growth |
| Practice | `imageSlowLoad`, `adManualGc`, `adHighCpu` with CPU limits, `productCatalogLockContention` |

### F03 Retry storm and cascading failure

| Step | |
|---|---|
| Symptoms | Calls to a dependency multiply while user traffic is flat; errors spread from one service to its callers; the dependency recovers, then falls over again |
| Look at | Requests per hop divided by user requests (the amplification ratio); retry counters; Envoy `URX`; caller pool saturation; queue depth |
| Hypotheses to separate | Retries amplifying load, real traffic growth, or a slow dependency holding everyone's threads and connections (missing timeouts)? |
| Tools | Rate per hop in Grafana; traces showing repeated child spans; mesh retry config (`VirtualService`); HTTP client retry settings |
| Isolate and blast radius | Draw the call graph with retry counts per layer: 3 layers × 3 attempts = up to 27 calls per user request |
| Mitigate now | Shed load at the edge; turn off retries in inner layers; open circuit breakers; lower concurrency. Do not just scale the struggling dependency if it shares a bottleneck. |
| Usual root causes | Retries at several layers; no jitter; no retry budget; inner timeouts longer than outer ones; liveness probes restarting overloaded pods |
| Permanent fix | Retry at one layer with a budget and jitter; propagate deadlines; circuit breakers; prioritized load shedding |
| Prevent recurrence | A written retry and timeout standard; an amplification-ratio alert; a quarterly "slow dependency" drill |
| Practice | `paymentFailure` with client retries added; Istio fault injection plus retries; [SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/) |

### F04 Works locally or in staging, fails in production

| Step | |
|---|---|
| Symptoms | The same code fails only in production: permission denied, connection refused, timeouts, wrong behavior |
| Look at | Everything except the code: environment variables, secrets, flags, IAM and Workload Identity bindings, firewall rules and NetworkPolicies, egress allowlists, data volume and shape, traffic, dependency versions, resource limits, quotas |
| Hypotheses to separate | Configuration difference, identity or permission, network path, data or scale, or version skew? |
| Tools | `helm diff` or compare rendered manifests between environments; `kubectl exec` and `curl` from the production pod; the full error text; GCP Policy Troubleshooter; image digests per environment |
| Isolate and blast radius | Reproduce from inside a production pod (same network and identity). Try production-shaped data in staging. |
| Mitigate now | Roll back or turn off the flag; correct config through the normal pipeline |
| Usual root causes | Missing env var or secret; IAM binding only in staging; egress blocked; production data exposes a slow query; different instance sizes; quota |
| Permanent fix | Put the missing config or binding in code (GitOps, Terraform) |
| Prevent recurrence | One chart with minimal per-environment values; config validated at startup; post-deploy smoke tests in every environment |
| Practice | SadServers Bucharest (an authentication change); a gate tabletop |

### F05 Memory growth: leak or normal?

| Step | |
|---|---|
| Symptoms | Memory climbs over hours or days; periodic OOM restarts; GC time and latency rise before each restart |
| Look at | Working set and RSS versus heap over time; does it plateau or keep climbing with total requests? GC metrics; restart pattern; deploy times |
| Hypotheses to separate | A leak (grows with total work, never plateaus), bounded growth (a cache filling, then flat), native or off-heap memory (RSS grows, heap flat), or a limit too low for the normal peak? |
| Tools | Two heap snapshots a few minutes apart, compared (`node --inspect`, `--heapsnapshot-signal`); `process.memoryUsage()`; Clinic.js; `kubectl top pod`; `container_memory_working_set_bytes` |
| Isolate and blast radius | One version? Started after which deploy? One pod type? |
| Mitigate now | Raise the limit temporarily; roll back; scheduled restarts only as a labeled stopgap |
| Usual root causes | Unbounded in-memory maps and caches; event listeners never removed; closures holding requests; buffers instead of streams |
| Permanent fix | Bound caches (LRU with a maximum size); remove listeners; stream large payloads |
| Prevent recurrence | Memory per version on the dashboard; soak tests; alert on working set above 85% of the limit |
| Practice | `emailMemoryLeak`, `recommendationCacheFailure` |

### F06 CPU spike or blocked event loop

| Step | |
|---|---|
| Symptoms | High CPU on some pods; every request on one pod slows at once; health checks time out; event-loop lag rises |
| Look at | Event-loop lag and utilization; CPU per pod; unusual requests (very large payloads); recent changes; GC |
| Hypotheses to separate | CPU-heavy synchronous work on the event loop, a regex with catastrophic backtracking, GC pressure, a saturated libuv thread pool (file system, `dns.lookup`, crypto; 4 threads by default), or simply more traffic? |
| Tools | CPU profile or flame graph (`node --cpu-prof`, Clinic flame); `top -H`; request-size logs |
| Isolate and blast radius | Does the slow pod correlate with one endpoint or payload? |
| Mitigate now | Block or limit the expensive request type; scale out; roll back |
| Usual root causes | Synchronous `JSON.parse` of huge bodies; synchronous crypto or compression; regex backtracking ([Cloudflare 2019](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/)); large sorts in the request path |
| Permanent fix | Move CPU work to worker threads or a separate service; payload limits; stream; fix the regex |
| Prevent recurrence | Event-loop lag alert; request-size limits; performance tests |
| Practice | `adHighCpu`; [Don't Block the Event Loop](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop) |

### F07 Errors during every deploy

| Step | |
|---|---|
| Symptoms | A burst of 502s, 503s or connection resets during each rollout, lasting as long as the rollout |
| Look at | Errors lined up with pod terminations and starts; readiness timing; load balancer and ingress logs |
| Hypotheses to separate | Old pods killed before traffic stops reaching them (no graceful shutdown)? New pods receiving traffic before they are ready? Long-lived connections not drained? Too many pods replaced at once? |
| Tools | `kubectl rollout status`, events; app logs around SIGTERM; probe settings; `terminationGracePeriodSeconds` |
| Isolate and blast radius | Do the errors come from terminating pods or starting pods? |
| Mitigate now | Pause the rollout; set `maxUnavailable: 0` with a surge |
| Usual root causes | App exits immediately on SIGTERM; no `preStop` delay while endpoints update; readiness passes before warm-up; liveness checks dependencies; grace period shorter than the longest request |
| Permanent fix | Graceful shutdown (stop accepting, drain, close pools; `app.enableShutdownHooks()` in NestJS); a short `preStop` sleep; honest readiness; startup probes |
| Prevent recurrence | Measure errors during deploys as an SLI; rolling-restart test under load before release |
| Practice | kind plus load plus `kubectl rollout restart`; the week 7 NestJS exercise |

### F08 Duplicate operations

| Step | |
|---|---|
| Symptoms | Customers charged twice; duplicate emails or orders; counts higher than they should be |
| Look at | The duplicates' timestamps, request IDs, idempotency keys and message IDs; redelivery and rebalance logs |
| Hypotheses to separate | Client retry after a timeout, a double submission, queue redelivery (ack deadline or visibility timeout exceeded, consumer rebalance), our own retries, or a replay? |
| Tools | Logs grouped by business key; Pub/Sub delivery-attempt and ack-latency metrics; Kafka rebalance logs; unique-constraint violations |
| Isolate and blast radius | Which path produced the duplicates, since when, how many customers |
| Mitigate now | Pause the consumer if it is ongoing; deduplicate records; refund or compensate |
| Usual root causes | Non-idempotent handlers with at-least-once delivery; processing longer than the ack deadline; check-then-insert races; idempotency key scoped wrongly |
| Permanent fix | Idempotency keys behind unique constraints; idempotent consumers (deduplicate by message or business ID in the same transaction); ack deadline extension |
| Prevent recurrence | Tests that deliver the same message twice; alert when deduplication fires unusually often |
| Practice | `kafkaQueueProblems` (sends duplicates); the week 8 idempotency exercise |

### F09 Success returned, but the data is inconsistent

| Step | |
|---|---|
| Symptoms | The API said OK but the record is wrong or missing; counters drift; two systems disagree |
| Look at | The write path for one entity (trace); concurrent writes to the same row; partial failures across the database, cache and queue; reads from replicas or cache right after a write |
| Hypotheses to separate | A lost update (read-modify-write race), a dual-write partial failure (database committed, event not published, or the reverse), a stale read (replica or cache), or async work not finished yet? |
| Tools | Logs and history for one entity ID; the outbox table; cache TTLs; replica-lag metrics |
| Isolate and blast radius | Rebuild one entity's timeline; then count how many entities match the pattern |
| Mitigate now | Repair with a reconciliation script; disable the racing path |
| Usual root causes | No concurrency control; dual writes without an outbox; missing cache invalidation; read-your-writes not handled |
| Permanent fix | Transactions with the right isolation, `SELECT … FOR UPDATE` or optimistic concurrency; transactional outbox; send reads after writes to the primary; reconciliation jobs |
| Prevent recurrence | Scheduled invariant checks ("every paid order has a payment"); concurrency tests |
| Practice | Decision exercises in [patterns-and-decisions.md](patterns-and-decisions.md); StaffQuest design cases |

---

## Databases

### F10 Database connection exhaustion

| Step | |
|---|---|
| Symptoms | `too many connections` or `remaining connection slots are reserved`; pool acquire timeouts; latency, then errors. Often follows a scale-out or a deploy. |
| Look at | `pg_stat_activity` grouped by application and state; pool metrics (active, idle, waiting); replicas × pool size; `idle in transaction` sessions |
| Hypotheses to separate | More pods than the connection budget (HPA scale-out), leaked connections, slow queries holding connections, or idle-in-transaction sessions? |
| Tools | `SELECT application_name, state, count(*) FROM pg_stat_activity GROUP BY 1, 2;` with `now() - xact_start`; Cloud SQL connection metrics |
| Isolate and blast radius | Which service or pod holds the most connections? |
| Mitigate now | End idle-in-transaction sessions; reduce replicas or pool size; restart leaking pods |
| Usual root causes | Pool per pod too large for the replica count; autoscaling multiplies connections; connections not released on error paths; long transactions |
| Permanent fix | A connection budget (pods × pool ≤ `max_connections` minus reserved); a pooler such as PgBouncer; `idle_in_transaction_session_timeout`; statement timeouts |
| Prevent recurrence | Alert at 80% of `max_connections`; cap HPA maximums against the budget |
| Practice | Scale a demo service's replicas against a small `max_connections` on kind |

### F11 Slow queries after data growth

| Step | |
|---|---|
| Symptoms | An endpoint slows gradually over weeks; database CPU or I/O rises; one query dominates |
| Look at | `pg_stat_statements` ordered by total time; `EXPLAIN (ANALYZE, BUFFERS)`; table sizes; index usage |
| Hypotheses to separate | A missing or unused index, a plan change after statistics went stale, N+1 queries from an ORM, bloat, or lock waits (F12)? |
| Tools | `pg_stat_statements`; `EXPLAIN`; `pg_stat_user_tables` (sequential-scan counts); Cloud SQL Query Insights |
| Isolate and blast radius | Which query, with which parameters? One large tenant? |
| Mitigate now | `CREATE INDEX CONCURRENTLY`; cancel runaway queries; cache the result; rate-limit the endpoint |
| Usual root causes | A new access pattern without an index; ORM N+1; deep offset pagination; stale statistics; bloat |
| Permanent fix | Index or query rewrite; cursor pagination; batch loading |
| Prevent recurrence | Query review in PRs; slow-query alerts; tests against production-sized data |
| Practice | [Use the Index, Luke](https://use-the-index-luke.com/); `EXPLAIN` on the demo's Postgres |

### F12 Locks, deadlocks and long transactions

| Step | |
|---|---|
| Symptoms | Many requests hang, then time out together while database CPU is low; `deadlock detected`; a migration "hangs" |
| Look at | Blocked and blocking sessions; long transactions; any migration in progress |
| Hypotheses to separate | DDL waiting for an `ACCESS EXCLUSIVE` lock and blocking everything queued behind it? A long transaction holding row locks? A deadlock between two code paths? An idle-in-transaction session? |
| Tools | `SELECT pid, pg_blocking_pids(pid), state, query FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;`; `log_lock_waits` |
| Isolate and blast radius | Find the head of the blocking chain |
| Mitigate now | `pg_cancel_backend`, then `pg_terminate_backend` on the blocker; abort the migration |
| Usual root causes | Migrations without `lock_timeout`; transactions that include network calls; inconsistent lock ordering; large batch updates |
| Permanent fix | `lock_timeout` plus retry for DDL; short transactions with no external calls; consistent ordering; small batches |
| Prevent recurrence | Migration review or linting; long-transaction alerts; `idle_in_transaction_session_timeout` |
| Practice | `productCatalogLockContention` |

### F13 Replication lag

| Step | |
|---|---|
| Symptoms | Users see old data right after updating it; replica-lag alerts; CDC falling behind |
| Look at | Replica lag; write bursts; long queries on the replica; replica resources |
| Hypotheses to separate | A write burst (bulk job, migration), an undersized replica, long-running replica queries, or the network? |
| Tools | `pg_stat_replication` on the primary; `now() - pg_last_xact_replay_timestamp()` on the replica; Cloud SQL replica-lag metric |
| Isolate and blast radius | Which replicas, since when, correlated with which job |
| Mitigate now | Send critical reads to the primary; throttle bulk writes; stop heavy replica queries |
| Usual root causes | Bulk updates; replica smaller than the primary; analytics running on the replica |
| Permanent fix | Read-your-writes routing (a session reads from the primary for N seconds after it writes); batched writes; right-sized replicas |
| Prevent recurrence | Lag alerts; designs that state how stale each read may be |
| Practice | SadServers Helsingør (Postgres replication) |

### F14 Database storage full

| Step | |
|---|---|
| Symptoms | Writes fail (`could not extend file`, `No space left on device`); the database goes read-only or crashes |
| Look at | Disk usage trend; largest tables and indexes; WAL size; inactive replication slots; temp files; bloat |
| Hypotheses to separate | Data growth, WAL retained by an inactive replication slot (a stopped CDC consumer), bloat, or temp files from large sorts? |
| Tools | `pg_total_relation_size`; `pg_replication_slots` (`active`, `restart_lsn`); `pg_stat_user_tables` (`n_dead_tup`); Cloud SQL storage metrics |
| Isolate and blast radius | Which database, how many days of headroom remain |
| Mitigate now | Increase storage (Cloud SQL can grow storage automatically); drop an abandoned slot after confirming it is unused; archive old data; vacuum |
| Usual root causes | Abandoned CDC slot; no retention policy; bloat |
| Permanent fix | Retention jobs; partitioning with dropping of old partitions; slot monitoring |
| Prevent recurrence | "Days until full" forecast alert; inactive-slot alert |
| Practice | Tabletop; SadServers Kihei (disk space) |

---

## Redis and caching

### F15 Redis out of memory

| Step | |
|---|---|
| Symptoms | `OOM command not allowed when used memory > 'maxmemory'` on writes (`noeviction` policy); or rising evictions and misses (eviction policies); latency; Redis restarted by the kernel or container |
| Look at | `INFO memory`: `used_memory`, `used_memory_rss`, `mem_fragmentation_ratio`, `maxmemory`, `maxmemory_policy`. `INFO stats`: `evicted_keys`, `expired_keys`, hits and misses. `INFO keyspace`: keys versus keys with expiry. `INFO clients`. |
| Hypotheses to separate | Keys without TTL accumulating, big keys, fragmentation, client output buffers (slow pub/sub subscribers, replicas), copy-on-write growth during a save, or real traffic growth? |
| Tools | `redis-cli --bigkeys`, `--memkeys`; `MEMORY USAGE <key>`; `MEMORY DOCTOR`; sampling with `SCAN` + `TTL`; `CLIENT LIST` (`omem`) |
| Isolate and blast radius | Which key prefix (which feature, which owner) is growing? Which features depend on Redis writes? |
| Mitigate now | Raise `maxmemory` or resize the instance (Memorystore); remove or expire the offending keys with `SCAN` + `UNLINK`; kill clients with huge output buffers; switch to an eviction policy if the data is pure cache |
| Usual root causes | Cache writes without TTL; unbounded lists, sets or streams; durable data and cache in one instance; `maxmemory` set above the container limit |
| Permanent fix | TTL on every cache key, enforced in a shared wrapper; size limits; separate instances for durable and cache data; the right eviction policy |
| Prevent recurrence | Alerts at 70% and 85% of `maxmemory`; key ownership by prefix; a memory dashboard |
| Practice | `valkeyMemoryPressure` |

### F16 Cache stampede and cache penetration

| Step | |
|---|---|
| Symptoms | Database load spikes when a hot key expires, or after a cache flush, restart or deploy. Penetration: steady database load from lookups of keys that never exist. |
| Look at | Hit ratio; database queries per second for the cached query; expiry timing; misses for nonexistent keys |
| Hypotheses to separate | Synchronized expiry, a cold cache after restart, penetration (nonexistent IDs, possibly abuse), or eviction under memory pressure (F15)? |
| Tools | Redis hits and misses; database query stats; logs of missed keys |
| Isolate and blast radius | Which keys and which query; which endpoints share that database |
| Mitigate now | Warm the cache; rate-limit calls to the origin; serve stale data; block abusive callers |
| Usual root causes | Same TTL for many keys; no request coalescing; no negative caching |
| Permanent fix | Request coalescing (single flight); jittered TTLs; stale-while-revalidate; short-TTL negative caching; a Bloom filter for existence checks |
| Prevent recurrence | Cold-start tests; hit-ratio alerts |
| Practice | Restart the demo's Valkey under load; post-deployment course (caching section) |

### F17 Hot keys, big keys, slow commands

| Step | |
|---|---|
| Symptoms | Redis latency spikes for every caller; one cluster shard at 100% CPU; entries in `SLOWLOG`; client timeouts |
| Look at | `SLOWLOG GET`; `LATENCY DOCTOR`; `INFO commandstats`; per-shard CPU and operations |
| Hypotheses to separate | An O(N) command on a big key (`KEYS`, `HGETALL` or `SMEMBERS` on huge collections, deleting a huge key), a hot key on one shard, slow Lua scripts, or fork latency during persistence? |
| Tools | `redis-cli --bigkeys`; `--hotkeys` (needs an LFU eviction policy); `redis-cli --latency`; `MONITOR` only for seconds (it is expensive) |
| Isolate and blast radius | Which caller issues the slow command, and which keys |
| Mitigate now | Stop the offending caller; `UNLINK` big keys; cache hot keys in process |
| Usual root causes | Unbounded collections; `KEYS` in code; heavy Lua; one very active tenant |
| Permanent fix | `SCAN` and paginated reads; split big keys; local caching; spread a hot key across several keys |
| Prevent recurrence | Ban `KEYS` in code review or lint; collection size limits; slow-log alerts |
| Practice | Create a big key in the demo's Valkey and compare `DEL` with `UNLINK` latency |

### F18 Redis unavailable or failing over

| Step | |
|---|---|
| Symptoms | Connection errors or timeouts to Redis; write failures for a few seconds during failover; recent writes missing afterwards |
| Look at | Memorystore operations and failover events; client errors; how each feature behaves without Redis (fails open or closed) |
| Hypotheses to separate | Failover in progress (maintenance or failure), network or firewall, clients not reconnecting (stale connections or DNS), or the client limit reached? |
| Tools | `redis-cli PING`; `INFO replication`; `INFO clients` (`connected_clients` versus `maxclients`); Memorystore logs |
| Isolate and blast radius | Which features are in Redis's critical path? |
| Mitigate now | Degrade: bypass the cache to the origin with load shedding; apply the agreed fail-open or fail-closed policy for rate limits; restart clients stuck on dead connections |
| Usual root causes | Maintenance window; primary crash; clients without reconnect and backoff; Redis used as the only copy of important data |
| Permanent fix | Client reconnect with backoff and timeouts; fallback paths; a high-availability tier |
| Prevent recurrence | "Redis down" in drills; document which features fail open and which fail closed |
| Practice | Stop the demo's Valkey container and watch the cart service |

### F19 Distributed lock failure

| Step | |
|---|---|
| Symptoms | Two workers process the same job despite a lock; or jobs never run because a lock is stuck |
| Look at | Lock TTL versus job duration; process pauses (GC, CPU throttling); Redis failovers; how the lock is acquired |
| Hypotheses to separate | Lock expired while the holder was still working, lock lost in a failover (asynchronous replication), lock never released (crash without TTL), or a non-atomic acquire (`GET` then `SET`)? |
| Tools | Logs with lock tokens and timings; the exact commands used (`SET key token NX PX ttl`); job duration distribution |
| Isolate and blast radius | Which jobs ran twice, and what side effects they had |
| Mitigate now | Stop duplicate processors; release a stuck lock carefully |
| Usual root causes | Locks without fencing; TTL shorter than worst-case work; a lock used for correctness when it only gives efficiency |
| Permanent fix | Fencing tokens checked by the protected resource; idempotent work; database constraints or `SELECT … FOR UPDATE SKIP LOCKED`; a consensus-backed lock (etcd) when correctness depends on it |
| Prevent recurrence | Design review question: is this lock for efficiency or for correctness? |
| Practice | M21 design duel; [Kleppmann on distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html) |

---

## Networking

### F20 DNS failure

| Step | |
|---|---|
| Symptoms | `ENOTFOUND`, `EAI_AGAIN`, `getaddrinfo` errors; "everything is down"; intermittent lookup timeouts inside the cluster |
| Look at | Which names fail, from where; CoreDNS errors and latency; recent DNS changes; TTLs; `/etc/resolv.conf` (search domains, `ndots`) |
| Hypotheses to separate | A wrong or missing record, an authoritative DNS outage, overloaded cluster DNS, a stale cache after a change, or a NetworkPolicy blocking port 53? |
| Tools | `dig`, `dig +trace`, `nslookup` from inside the pod; CoreDNS logs (`kubectl -n kube-system logs`); `cat /etc/resolv.conf` |
| Isolate and blast radius | Internal names, external names, or both? All pods or some nodes? |
| Mitigate now | Revert the DNS change; scale CoreDNS or enable NodeLocal DNSCache; use fully qualified names (with a trailing dot) for external hosts |
| Usual root causes | A typo or expired domain. Kubernetes' default `ndots:5` makes short external names try every search domain first, multiplying lookups. An underprovisioned CoreDNS. |
| Permanent fix | DNS changes through code review; NodeLocal DNSCache; fully qualified names or lower `ndots`; client caching that respects TTL |
| Prevent recurrence | Synthetic DNS checks; CoreDNS error alerts |
| Practice | `paymentUnreachable`; the week 6 default-deny NetworkPolicy lab |

### F21 TLS certificate failure

| Step | |
|---|---|
| Symptoms | All clients fail at once with `certificate has expired` or `unable to verify`; or only some clients fail (old trust stores, missing intermediate certificate) |
| Look at | Certificate expiry and chain; which endpoint; recent rotations; client clocks |
| Hypotheses to separate | Expired certificate, missing intermediate, hostname mismatch, client trust store, clock skew (F36), or an mTLS policy? |
| Tools | `openssl s_client -connect host:443 -servername host -showcerts`; `curl -v`; `kubectl get certificate` (cert-manager); managed certificate status |
| Isolate and blast radius | Which hostnames and which client types |
| Mitigate now | Renew and redeploy the certificate; roll back the rotation |
| Usual root causes | Manual renewal forgotten; automated renewal failing quietly (for example a DNS challenge); chain not installed |
| Permanent fix | Automated renewal with monitoring |
| Prevent recurrence | Synthetic checks alerting 30, 14 and 7 days before expiry; a certificate inventory |
| Practice | SadServers Geneva (renew a certificate) and Valletta (find expiring certificates) |

### F22 Connection resets and timeouts

| Step | |
|---|---|
| Symptoms | Intermittent `ECONNRESET`, `socket hang up`, `ETIMEDOUT`, `upstream connect error`, often after idle periods; a small percentage of requests |
| Look at | When errors happen (after idle?), which hop, the timeout settings at every hop (client, mesh, load balancer, server), connect versus read timeouts |
| Hypotheses to separate | Keep-alive idle mismatch (the server closes first), pods restarting, an mTLS or policy mismatch, an overloaded backend dropping connections, or packet loss? |
| Tools | `curl -w` timings; `tcpdump` for RST and FIN packets; Envoy flags (`UC`, `UF`); timeout settings in code and config |
| Isolate and blast radius | Reproduce between specific pod pairs, hop by hop |
| Mitigate now | Retry idempotent requests once; lower the client's idle timeout |
| Usual root causes | Node.js servers close idle keep-alive connections after 5 seconds by default (`server.keepAliveTimeout`), while load balancers and clients often keep them longer, so they reuse a connection the server just closed. Also: missing connect timeouts. |
| Permanent fix | Server keep-alive longer than the load balancer's idle timeout, and client idle timeout shorter than the server's; explicit connect and request timeouts |
| Prevent recurrence | A documented timeout and keep-alive standard per hop |
| Practice | A small Node server behind a proxy with mismatched timeouts; an Istio mTLS mismatch |

### F23 NAT and ephemeral port exhaustion

| Step | |
|---|---|
| Symptoms | Outbound calls to one external destination fail or time out at peak, only from some nodes, while internal calls are fine; `EADDRNOTAVAIL` locally |
| Look at | Cloud NAT dropped-packet metrics and error logs; NAT ports allocated per VM; connections per destination per node; `TIME_WAIT` counts; whether clients reuse connections |
| Hypotheses to separate | Cloud NAT ports per VM exhausted, the local ephemeral port range exhausted (no keep-alive, many `TIME_WAIT`), destination rate limiting, or a firewall rule? |
| Tools | Cloud NAT logging (enable error logs) and metrics; `ss -s`; `ss -tan state time-wait \| wc -l`; HTTP client pool settings |
| Isolate and blast radius | One node pool? Nodes running many pods that call the same API (LLM provider, payments)? |
| Mitigate now | Raise minimum ports per VM or enable dynamic port allocation; add NAT IPs; enable connection reuse; spread the pods out |
| Usual root causes | A new connection per request; many pods per node sharing a node's NAT ports (default minimum 64 per VM under static allocation); bursts to a single external API |
| Permanent fix | Keep-alive connection pools; tune Cloud NAT allocation; more NAT IPs; an egress proxy that pools connections |
| Prevent recurrence | Alerts on NAT drops and port usage; a capacity check whenever a high-fan-out workload is added |
| Practice | Week 13 tabletop; [Cloud NAT ports and addresses](https://cloud.google.com/nat/docs/ports-and-addresses) |

### F24 Blocked by a firewall rule or network policy

| Step | |
|---|---|
| Symptoms | Connection timeouts (not refusals) to one destination; works from one place but not another; started after a rule or policy change |
| Look at | Recent firewall, NetworkPolicy, Istio policy or egress changes; source and destination IPs and ports; firewall logs |
| Hypotheses to separate | A GCP firewall rule, a Kubernetes NetworkPolicy (default-deny that forgot DNS), an Istio authorization or egress policy, or routing? |
| Tools | `nc -vz host port` and `curl -v` from the source pod; Firewall Rules Logging; Connectivity Tests (Network Intelligence Center); `kubectl get networkpolicy -A` |
| Isolate and blast radius | Which sources are blocked, and which destinations |
| Mitigate now | Revert the change; add an allow rule through the normal process |
| Usual root causes | Default-deny without allow rules for DNS and dependencies; rules targeting the wrong tag or service account; a new dependency not on the allowlist |
| Permanent fix | Policies as code with tests; a documented egress allowlist |
| Prevent recurrence | Connectivity tests after every network change |
| Practice | Week 6 NetworkPolicy lab |

### F25 Load balancer, ingress or egress failure

| Step | |
|---|---|
| Symptoms | 502, 503 or 404 from the edge while pods are healthy; some hosts or paths fail; external calls blocked at an egress gateway |
| Look at | Load balancer backend health; ingress or gateway config and logs; certificates; recent routing changes; egress allowlist (Istio `ServiceEntry`) |
| Hypotheses to separate | A failing health check (wrong path or port), a routing rule mismatch, backend capacity, a missing TLS secret, or a missing egress entry? |
| Tools | `gcloud compute backend-services get-health`; `kubectl describe ingress`, `gateway`, `httproute`; `istioctl proxy-config`; load balancer logs |
| Isolate and blast radius | Which hosts, paths and regions |
| Mitigate now | Revert the routing change; fix the health check; add the `ServiceEntry` |
| Usual root causes | Health check hitting an endpoint that needs authentication; path rewrites; readiness and health check disagreeing |
| Permanent fix | A standard health endpoint; reviewed and staged routing changes |
| Prevent recurrence | Synthetic checks per public route |
| Practice | Istio egress task; misconfigure the demo's ingress on kind |

---

## Kubernetes and containers

### F26 CrashLoopBackOff

| Step | |
|---|---|
| Symptoms | A pod restarts repeatedly with growing back-off; the rollout is stuck |
| Look at | Logs of the previous container; `Last State` (exit code, reason); events; recent config or secret changes |
| Hypotheses to separate | App error at startup (missing env, secret or config), a dependency unreachable at startup, the liveness probe killing it, OOM at startup (exit 137), or a wrong command or entrypoint? |
| Tools | `kubectl logs <pod> --previous`; `kubectl describe pod`; `kubectl get events --sort-by=.lastTimestamp`; `kubectl debug` (ephemeral container) |
| Isolate and blast radius | New version only, or old pods too? One node or everywhere? |
| Mitigate now | Roll back; fix config; relax the liveness probe or add a startup probe |
| Usual root causes | Missing configuration; crash on a transient dependency failure; probes too aggressive |
| Permanent fix | Validate config at startup with a clear message; retry dependencies with backoff instead of crashing; startup probes |
| Prevent recurrence | Config schema checks in CI; post-deploy smoke tests |
| Practice | Week 5 Friday; SadServers Buenos Aires |

### F27 OOMKilled

| Step | |
|---|---|
| Symptoms | `Last State: Terminated, Reason: OOMKilled, Exit Code: 137`; restarts; a sawtooth memory graph |
| Look at | `container_memory_working_set_bytes` against the limit; heap versus RSS; what was happening at the time (a large request or batch) |
| Hypotheses to separate | Limit too low for the normal peak, a leak (F05), one huge request (buffering a file), or a runtime heap setting larger than the container limit? |
| Tools | `kubectl describe pod`; `kubectl top pod`; heap snapshots |
| Isolate and blast radius | Which workload, which version, triggered by which requests |
| Mitigate now | Raise the limit; roll back; restrict large requests |
| Usual root causes | Limits guessed rather than measured; buffering instead of streaming; Node's `--max-old-space-size` or JVM heap set above the container limit |
| Permanent fix | Limits from measured peak plus headroom; stream large payloads; align runtime heap settings with the container limit |
| Prevent recurrence | Alert at 85% of the limit; use VPA recommendations |
| Practice | `emailMemoryLeak` on kind with a memory limit set |

### F28 CPU throttling

| Step | |
|---|---|
| Symptoms | p99 latency spikes and timeouts while average CPU looks moderate; health checks time out under load |
| Look at | The throttled ratio, `container_cpu_cfs_throttled_periods_total / container_cpu_cfs_periods_total`; CPU limit versus usage; thread counts |
| Hypotheses to separate | A limit too low for bursts (the quota is used up early in each scheduling period, then the container waits), genuinely CPU-bound work, or a noisy neighbor on the node? |
| Tools | PromQL on the throttling ratio; `cat /sys/fs/cgroup/cpu.stat` (`nr_throttled`, `throttled_usec`); `kubectl top` |
| Isolate and blast radius | Which workloads, at which times |
| Mitigate now | Raise the CPU limit (keep the request); scale out |
| Usual root causes | CPU limit equal to the request for bursty work; multithreaded runtimes using the quota in parallel |
| Permanent fix | Requests set from measurement; for latency-sensitive services, many teams drop CPU limits and keep requests (a policy decision with trade-offs) |
| Prevent recurrence | A throttling panel and alert |
| Practice | `adHighCpu` with limits set |

### F29 Pending or ImagePullBackOff

| Step | |
|---|---|
| Symptoms | Pods stuck `Pending`, or `ImagePullBackOff` / `ErrImagePull`; rollout stuck; autoscaling didn't help |
| Look at | Events in `kubectl describe pod` (for example `0/5 nodes are available: insufficient cpu`); taints; affinity; volume binding; ResourceQuota; image name, tag and registry permissions |
| Hypotheses to separate | **Pending:** not enough resources, taints or affinity, volume in the wrong zone, quota, or cluster autoscaler limits (including the project's regional CPU quota)? **Image pull:** tag doesn't exist, permissions (the node's service account can't read Artifact Registry), or a registry outage or rate limit? |
| Tools | `kubectl describe pod`; `kubectl get events`; cluster autoscaler events; `gcloud` quota checks; `docker manifest inspect` for the tag |
| Isolate and blast radius | One workload or all new pods? |
| Mitigate now | Lower requests; add a node pool; fix the tag; grant registry read access |
| Usual root causes | Oversized requests; quotas never raised; a typo in the tag; missing IAM binding |
| Permanent fix | Measured requests; planned quotas; deploy by digest; IAM in code |
| Prevent recurrence | Alert on pods `Pending` for more than a few minutes; CI checks that the image exists before deploying |
| Practice | Week 5 Friday |

---

## Asynchronous work

### F30 Queue backlog and consumer lag

| Step | |
|---|---|
| Symptoms | Oldest-message age climbing; delayed emails or updates; customers notice the delay |
| Look at | Oldest unacknowledged message age (Pub/Sub `oldest_unacked_message_age`); backlog; Kafka consumer lag; consumer throughput and errors; downstream latency |
| Hypotheses to separate | Producers sent more, consumers got slower (slow downstream, poison retries), consumers stopped (not polling), rebalance storms, or too few partitions or too little concurrency? |
| Tools | Pub/Sub metrics; `kafka-consumer-groups --describe`; consumer logs; traces through the consumer |
| Isolate and blast radius | Which subscription or consumer group; which customer-facing features depend on it |
| Mitigate now | Scale consumers if the downstream has headroom; pause non-critical producers; set aside poison messages (F31) |
| Usual root causes | Downstream bottleneck; processing time growth; consumer crash; partition count limiting parallelism |
| Permanent fix | Autoscale on message age or backlog (KEDA, or HPA on external metrics); more partitions; faster processing |
| Prevent recurrence | An SLO on message age; lag alerts |
| Practice | `kafkaQueueProblems`, `kafkaConsumerDead` |

### F31 Poison messages and dead-letter queues

| Step | |
|---|---|
| Symptoms | The same message fails again and again; a partition or ordering key is stuck; the dead-letter queue grows; retries eat capacity |
| Look at | Delivery attempts per message; errors grouped by message type and schema version; dead-letter size and age |
| Hypotheses to separate | A malformed or unexpected payload (schema change), a bug for an edge case, a dependency failing for one tenant, or an oversized message? |
| Tools | Delivery-attempt counts (Pub/Sub with dead-lettering enabled); dead-letter inspection; logs by message ID |
| Isolate and blast radius | Which message types, which producers, how many stuck messages behind them |
| Mitigate now | Route to the dead-letter topic after N attempts to unblock the stream; fix; replay |
| Usual root causes | No maximum attempts; schema changes without compatibility; ordering keys blocking later messages |
| Permanent fix | Dead-letter topics with an owner and an alert; schema versioning; replay tooling |
| Prevent recurrence | Dead-letter size alert; producer–consumer contract tests |
| Practice | [Pub/Sub dead-letter topics](https://cloud.google.com/pubsub/docs/handling-failures); tabletop |

### F32 Out-of-order events

| Step | |
|---|---|
| Symptoms | State moves backwards (an order shows "paid" after "shipped"); last-write-wins overwrites newer data |
| Look at | Event timestamps versus processing order; partition and ordering keys; retries; number of producers |
| Hypotheses to separate | No ordering key or different partitions, an older message retried after a newer one, parallel consumers for the same key, or skewed timestamps? |
| Tools | Logs with sequence numbers or versions; Pub/Sub ordering-key configuration; Kafka partition assignment |
| Isolate and blast radius | Which entity types, how many affected entities |
| Mitigate now | Rebuild affected entities from the source of truth |
| Usual root causes | Assuming global ordering; no version on events |
| Permanent fix | Ordering keys per entity; versions or sequence numbers with "ignore older than current"; state machines that reject invalid transitions |
| Prevent recurrence | Tests with shuffled delivery order |
| Practice | [Pub/Sub ordering](https://cloud.google.com/pubsub/docs/ordering); week 11 exercises |

### F33 A job fails halfway through

| Step | |
|---|---|
| Symptoms | Partial results (email sent, record not updated); retries repeat finished steps; records stuck "in progress" |
| Look at | Step logs and checkpoints; which step failed; whether retry is automatic; whether each step is idempotent |
| Hypotheses to separate | A crash mid-job (OOM, deploy, preemption), a timeout, or a dependency failure at step N? |
| Tools | Logs by job ID; traces; workflow engine history (for example Temporal's UI) |
| Isolate and blast radius | How many jobs are partial, and in which state |
| Mitigate now | Resume from the checkpoint or run compensations; reconcile by hand if needed |
| Usual root causes | Multi-step work without checkpoints; non-idempotent steps; no compensation logic |
| Permanent fix | Durable execution, or an explicit state machine with persisted step state; idempotent steps; sagas with compensation; outbox |
| Prevent recurrence | "Kill at every step" tests; detectors for jobs stuck in progress |
| Practice | M11 and M21; directly relevant to agent runtimes (curriculum A2) |

---

## Observability and hosts

### F34 Metric cardinality explosion and blind spots

| Step | |
|---|---|
| Symptoms | Prometheus memory and CPU spike or it crashes; dashboards slow; queries time out; the monitoring bill jumps; or no data exactly when an incident starts |
| Look at | Series counts by metric name; labels added in recent deploys; dropped-data metrics in the Collector |
| Hypotheses to separate | A high-cardinality label (user ID, trace ID, raw URL), an explosion of scrape targets, or an overloaded Collector? |
| Tools | Prometheus TSDB status page; `topk(10, count by (__name__) ({__name__=~".+"}))` (heavy, run with care); Collector self-metrics |
| Isolate and blast radius | Which metric and label; which teams lose visibility |
| Mitigate now | Drop the label with relabeling; roll back the instrumentation change |
| Usual root causes | Unbounded label values; raw paths instead of route templates |
| Permanent fix | Review labels in PRs; use route templates; use exemplars to link traces instead of labels |
| Prevent recurrence | Cardinality limits and alerts; monitor the monitoring |
| Practice | `cartMetricCardinalityOverflow` |

### F35 Disk full on a node or in a container

| Step | |
|---|---|
| Symptoms | Pods evicted with `DiskPressure`; writes fail with `ENOSPC`; logs stop; image pulls fail |
| Look at | Node conditions; `df -h` and `du`; container log sizes; `emptyDir` usage; files deleted but still held open |
| Hypotheses to separate | Log volume, temp files, accumulated images, or a deleted file still held open by a process? |
| Tools | `df -h`; `du -sh`; `lsof +L1`; `kubectl describe node` |
| Isolate and blast radius | Which nodes and workloads |
| Mitigate now | Clear temp files and old images; restart the process holding a deleted file; grow the disk |
| Usual root causes | Debug logging in production; no log rotation; unbounded temp files |
| Permanent fix | Log rotation and limits; ephemeral-storage requests and limits; cleanup jobs |
| Prevent recurrence | Disk usage alerts; ephemeral-storage limits |
| Practice | SadServers Saint John, Kihei, Oaxaca |

### F36 Clock skew and time bugs

| Step | |
|---|---|
| Symptoms | Token errors ("not yet valid", "expired") from some hosts only; TLS validation failures; cron jobs run twice or not at all (daylight saving changes); wrong ordering by timestamp |
| Look at | Host clock offset and NTP status; time zone configuration; scheduler logic |
| Hypotheses to separate | Broken time sync on a host, time zone or daylight-saving logic, comparing timestamps across machines, or overlapping cron runs? |
| Tools | `timedatectl`; `chronyc tracking`; the same event's timestamps from several hosts |
| Isolate and blast radius | Which hosts, which features depend on time |
| Mitigate now | Fix time sync; allow a small leeway in token validation |
| Usual root causes | Wall clocks used for ordering; local time zones on servers |
| Permanent fix | UTC everywhere; monotonic clocks for durations; leeway; sequence numbers or logical clocks for ordering; locks to prevent overlapping cron runs |
| Prevent recurrence | Clock-offset alert |
| Practice | M20 (time and clocks) |
