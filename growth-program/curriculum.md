# Curriculum

**Reference menu, not a weekly checklist.** The current [strategy](strategy.md) uses existing browser labs, one core objective per week, manual progress updates, and no custom learning platform. Choose one explanation and one exercise. Other labs, tools, cloud deployments, advanced mesh work, and the staff-level bars below are optional depth or longer-term goals. A packet/config discussion establishes reasoning evidence; operational evidence requires actual execution. Verify version-specific commands, provider access, and demo flags before assigning an exercise.

**23 modules in dependency order, ranked by how often the skill matters in real production work.** Every module opens with a real problem and follows the same layout: how it works inside, where it fails, a hands-on lab in an existing environment, the staff-level bar, the interview questions it prepares for, and resources.

The week in each heading is the module's number in the original order. The learning path teaches the modules in a different order, after a four-week company map; [roadmap.md](roadmap.md) gives the week each one runs. Failure codes (F01–F36) refer to [failure-field-guide.md](failure-field-guide.md). Tool usage is in [toolbox.md](toolbox.md), and pattern trade-offs are in [patterns-and-decisions.md](patterns-and-decisions.md).

"Ops course" and "post-deployment course" refer to the two video transcripts in this repository:
- [video-transcript-senior-staff.md](../video-transcript-senior-staff.md): observability, deployments, security, cost, multi-region, failure handling, interview playbook.
- [video-transcript-post-deployment.md](../video-transcript-post-deployment.md): schema evolution, safe deploys, caching and queue patterns, reliability patterns, incident management, case studies.

Tags show which area of the [time allocation](README.md#where-the-time-goes) each module counts toward: `DEBUG`, `PLATFORM`, `APP`, `DIST`, `DATA`, `AI`.

---

## Phase 1: Foundations you debug with

### M01 Debugging method, Linux processes and memory · `DEBUG` · week 1

**Problem:** "The service keeps restarting and nobody knows why. The dashboard says memory is fine."

**Learn**
- **The method:**
  1. Scope the impact: who is affected, what fails, since when.
  2. Ask what changed.
  3. List competing hypotheses.
  4. Choose the observation that separates them best.
  5. Test it.
  6. Mitigate as soon as customers are hurt.
  7. Find the root cause.
  8. Prevent recurrence.
- **Processes and threads:** scheduling, context switches, system calls, file descriptors, sockets.
- **Memory:**
  - Virtual memory, and VSZ versus RSS.
  - Working set is an estimated metric for observing memory use. Linux enforces the container memory limit through cgroup accounting.
  - Heap versus stack.
  - Page cache.
  - The out-of-memory killer, and exit code 137 (128 + SIGKILL).
- **Signals:** SIGTERM (asked to stop) versus SIGKILL (forced). What PID 1 must do inside a container.
- **Disk:** throughput versus IOPS, `iowait`, a full disk.
- **VMs, containers and hypervisors:** what is shared and what is isolated.

**Where it fails:** F05 memory growth, F06 CPU and event-loop blocking, F27 OOMKilled, F35 disk full.

**Lab:** SadServers Saint John, Bergen, Kihei, Oaxaca. Run the OpenTelemetry demo with Docker Compose and compare one service's RSS (`docker stats`, `ps`) with its runtime heap metrics.

**Staff-level bar:** runs an investigation others can follow from the notes. Owns the team's "first 10 minutes" checklist.

**Interview questions:** "Tell me about the hardest production bug you've debugged." "Error rate doubled ten minutes ago. Walk me through what you do."

**Resources:** [SRE: Effective Troubleshooting](https://sre.google/sre-book/effective-troubleshooting/) · [OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/) (processes, memory chapters) · [Brendan Gregg: Linux performance](https://www.brendangregg.com/linuxperf.html) · [MIT Missing Semester](https://missing.csail.mit.edu/) · David Agans, *Debugging* (book)

### M02 Networking fundamentals · `PLATFORM` · week 2

**Problem:** "Calls to the payments service fail about 1% of the time with `ECONNRESET`. Nothing changed."

**Learn**
- IP addresses, subnets, CIDR; ports and sockets.
- TCP: handshake, connect versus read timeout, keep-alive, `TIME_WAIT`, resets. UDP.
- HTTP/1.1, HTTP/2 (multiplexed streams) and HTTP/3 (over QUIC).
- DNS: resolution path, record types, TTLs, caching in resolvers and runtimes.
- TLS and mTLS: handshake, certificate chain, SNI, expiry.
- Proxies: reverse proxy, forward proxy, API gateway.
- NAT, including SNAT and DNAT; connection tracking (conntrack).
- Rule of thumb: a client's keep-alive idle timeout must be shorter than the server's or load balancer's. Otherwise the client reuses a connection the server has just closed, and gets a reset.

**Where it fails:** F20 DNS, F21 TLS, F22 resets and timeouts, F23 port exhaustion, F24 firewall rules.

**Lab:** `curl -w` timing breakdown (DNS, connect, TLS, first byte), `dig +trace`, `openssl s_client`, `ss -tan`, and `tcpdump` on a real request. SadServers Geneva, Kampot, Porto. iximiuz networking challenges.

**Staff-level bar:** reads a packet capture of a failing request. Sets timeout and keep-alive standards across services.

**Interview questions:** "What happens when you type a URL and press enter?" (go deep on one step). "Clients see intermittent connection resets. Debug it."

**Resources:** [High Performance Browser Networking](https://hpbn.co/) · [Julia Evans' zines](https://wizardzines.com/) · [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) · [Facebook outage, October 2021](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/)

### M03 Observability · `DEBUG` · week 3

**Problem:** "p99 latency doubled, but average latency hasn't moved. Which service is slow?"

**Learn**
- Logs, metrics and traces, and what each can and cannot show.
- Structured logs; correlation and trace IDs (W3C `traceparent`); OpenTelemetry SDKs and the Collector.
- Metric types:
  - Counter: only goes up; gives rates.
  - Gauge: current value; good for saturation.
  - Histogram: gives percentiles.
- Percentiles p50, p95, p99, p99.9, and why averages hide the tail.
- Cardinality: every distinct label value is a new time series.
- Sampling: head-based versus tail-based.
- RED (rate, errors, duration) for services. USE (utilization, saturation, errors) for resources.
- PromQL: `rate`, `sum by`, `histogram_quantile`.
- Grafana dashboards and alert rules.
- Questions telemetry should answer:
  - Did the deploy cause this?
  - Is it the application or the infrastructure?
  - Which downstream service is slow?
  - Is this a memory leak or normal growth?
  - How close are we to capacity?

**Where it fails:** F34 cardinality and blind spots; it is also the starting point for every other F-code.

**Lab:** in the demo, follow one checkout through Grafana, Jaeger and OpenSearch. Write PromQL for request rate, error ratio and p99 per service.

**Staff-level bar:** makes any request's path findable in under a minute. Designs dashboards that answer "is it healthy?" in 30 seconds.

**Interview questions:** "How do you know your service is healthy right now?" "Which metrics would you add to a new service?" "Why alert on percentiles, not averages?"

**Resources:** [SRE: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/) · [OpenTelemetry docs](https://opentelemetry.io/docs/) · [Prometheus histograms](https://prometheus.io/docs/practices/histograms/) · [USE method](https://www.brendangregg.com/usemethod.html) · [Grafana Play](https://play.grafana.org/) · ops course (observability section)

### M04 Containers and images · `PLATFORM` · week 4

**Problem:** "Average CPU is 30%, yet p99 latency spikes every few seconds."

**Learn**
- A container is a process isolated with Linux namespaces and limited with cgroups.
- Images: layers, Dockerfile, multi-stage builds, base images, tags versus digests, registries.
- Container runtimes (containerd).
- CPU limits enforced as quotas per scheduling period, which causes throttling. Memory limits enforced by the out-of-memory killer.
- Isolation strength: container versus gVisor versus microVM.

**Where it fails:** F27 OOMKilled, F28 CPU throttling, F29 image pull failures.

**Lab:** iximiuz container challenges. Inspect a demo image with `docker history`. Read `cpu.max` and `memory.max` from inside a container. Run the demo's `adHighCpu` flag with limits set and find `nr_throttled`.

**Staff-level bar:** debugs a container from first principles (cgroup files, namespaces) without relying on the orchestrator's summary.

**Interview questions:** "What is a container, really?" "How would you run untrusted code safely?"

**Resources:** [iximiuz Labs](https://labs.iximiuz.com/) · [Docker resource constraints](https://docs.docker.com/engine/containers/resource_constraints/) · [gVisor](https://gvisor.dev/) · [Firecracker](https://firecracker-microvm.github.io/)

### M05 Kubernetes core · `PLATFORM` · week 5

**Problem:** "The new version has been rolling out for 20 minutes and is stuck at 2 of 6 pods."

**Learn**
- Architecture: API server, etcd, scheduler, controllers, kubelet, kube-proxy, CNI.
- Workloads: Pods, Deployments and ReplicaSets, StatefulSets, DaemonSets, Jobs and CronJobs.
- Scheduling: requests, limits, QoS classes, taints, tolerations, affinity, node pools.
- Probes: liveness, readiness, startup.
- Rolling updates (`maxSurge`, `maxUnavailable`), rollbacks, PodDisruptionBudgets.
- Autoscaling: the Horizontal and Vertical Pod Autoscalers, and the cluster autoscaler.
- Debugging: `get`, `describe`, events, `logs --previous`, `exec`, `top`.

**Where it fails:** F26 CrashLoopBackOff, F27 OOMKilled, F29 Pending and ImagePullBackOff, F07 errors during deploys.

**Lab:** [Kubernetes Basics](https://kubernetes.io/docs/tutorials/kubernetes-basics/). A [kind](https://kind.sigs.k8s.io/) cluster with the demo [installed by Helm](https://opentelemetry.io/docs/demo/kubernetes-deployment/). SadServers Bilbao and Buenos Aires. The [learnk8s troubleshooting flowchart](https://learnk8s.io/troubleshooting-deployments).

**Staff-level bar:** diagnoses any stuck rollout from `describe` and events. Sets probes and resources so that rollouts are safe.

**Interview questions:** "A pod is stuck in Pending. Why?" "What happens during a rolling update, step by step?"

**Resources:** [Kubernetes components](https://kubernetes.io/docs/concepts/overview/components/) · [Probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/) · [Resource management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) · [Kubernetes debugging tasks](https://kubernetes.io/docs/tasks/debug/) · [Kubernetes Failure Stories](https://k8s.af/)

### M06 Kubernetes networking, configuration and packaging · `PLATFORM` · week 6

**Problem:** "The pods are healthy, but every call to the service fails."

**Learn**
- Services: ClusterIP, NodePort, LoadBalancer, headless. Selectors and endpoints.
- Service discovery through CoreDNS.
- Ingress controllers and the Gateway API.
- NetworkPolicy for ingress and egress (watch for default-deny that also blocks DNS).
- ConfigMaps and Secrets (base64-encoded, not encrypted by default).
- Persistent volumes, claims and storage classes.
- RBAC and service accounts.
- YAML pitfalls; Helm charts, values and releases; Kustomize; operators and CRDs.

**Where it fails:** F24 network policy, F25 ingress failures, F04 config differences between environments.

**Lab:**
- Change the demo only through Helm values: replicas, resources, an environment variable.
- Add a default-deny NetworkPolicy and watch what breaks.
- Break a Service selector and find it from `kubectl get endpoints`.
- Killercoda scenarios.

**Staff-level bar:** reads a chart's rendered YAML (`helm template`) and predicts what will change before deploying.

**Interview questions:** "How does a request reach a pod from the internet?" "How do pods find each other?"

**Resources:** [Services](https://kubernetes.io/docs/concepts/services-networking/service/) · [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) · [Gateway API](https://gateway-api.sigs.k8s.io/) · [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) · [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/) · [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) · [Persistent volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) · [Helm quickstart](https://helm.sh/docs/intro/quickstart/)

---

## Phase 2: Production application engineering

### M07 API design and service anatomy · `APP` · week 7

**Problem:** "A mobile client broke after we 'just renamed a field'. Every deploy also causes a burst of 502s."

**Learn**
- **API design:**
  - REST conventions and resource modeling.
  - HTTP semantics: safe methods (GET), idempotent methods (GET, PUT, DELETE).
  - Status codes clients can act on: 400, 404, 409, 422, 429 with `Retry-After`, 503.
  - Consistent error bodies with request IDs.
  - Validation at the edge.
  - Cursor pagination, filtering, sorting.
  - Long-running operations (`202 Accepted` plus a status resource).
  - Optimistic concurrency (ETag, `If-Match`).
  - Versioning and backward compatibility (additive changes, tolerant readers).
- **Security:** authentication versus authorization; multi-tenant isolation (tenant ID in every query); rate limiting and quotas; audit logging.
- **Service anatomy:**
  - Configuration from the environment, validated at startup.
  - Liveness, readiness and startup checks.
  - Graceful shutdown: fail readiness, drain, finish in-flight work, close pools.
  - Bounded pools and queues; dependency management.
  - In NestJS: `app.enableShutdownHooks()`, `@nestjs/terminus` for health checks, interceptors for cross-cutting concerns.

**Where it fails:** F07 errors during deploys, F04 works locally but not in production, F09 lost updates.

**Lab:** review one of our APIs against this list and write three findings. Add graceful shutdown and health checks to a real NestJS service.

**Staff-level bar:** owns the team's API review checklist. Predicts how clients will misuse an API, and designs so the misuse is harmless.

**Interview questions:** "Design the API for X." "How do you change an API without breaking clients?" "How do you keep tenants' data apart?"

**Resources:** [Google AIP](https://google.aip.dev/) · [Microsoft REST API Guidelines](https://github.com/microsoft/api-guidelines) · [12-factor](https://12factor.net/) · [NestJS docs](https://docs.nestjs.com/) · [OWASP API Security Top 10](https://owasp.org/API-Security/)

### M08 Resilience patterns and idempotency · `APP` · week 8

**Problem:** "A payment provider slowed down for two minutes. Our API was down for twenty, and some customers were charged twice."

**Learn**
- A remote call has three outcomes: success, failure, and **unknown** (timeout).
- **Idempotency keys:**
  - Store key, request fingerprint and response.
  - Enforce with a unique constraint.
  - Record the key and the business write in the same transaction.
  - Pass the key on to downstream side effects.
- **Retries:**
  - Only on retryable errors.
  - Exponential backoff with jitter.
  - A retry budget, for example retries capped at 10% of traffic.
  - Retry at one layer only.
  - Propagate deadlines so downstream calls give up when the caller already has.
- **Other patterns:** circuit breakers (closed, open, half-open, configured per dependency), bulkheads (separate pools per dependency), backpressure, load shedding (return 503 with `Retry-After`), graceful degradation (drop optional features first).
- **Delivery semantics:** at-most-once, at-least-once, "effectively once" (at-least-once plus idempotent processing).

**Where it fails:** F03 retry storms, F08 duplicate operations, F02 latency from a slow dependency.

**Lab:** build an idempotency interceptor and a timeout-and-retry wrapper in NestJS, with tests including two concurrent requests with the same key (about 2 hours). Use [Istio fault injection](https://istio.io/latest/docs/tasks/traffic-management/fault-injection/) or [Toxiproxy](https://github.com/Shopify/toxiproxy) to watch timeouts work.

**Staff-level bar:** can take any request through "crash at every step" and state what is guaranteed. Writes the team's retry and timeout policy.

**Interview questions:** "Make a payment API safe to retry." "Is exactly-once delivery possible?" "How do you stop one slow dependency from taking everything down?"

**Resources:** [Stripe: idempotency](https://stripe.com/blog/idempotency) · [Brandur: idempotency keys](https://brandur.org/idempotency-keys) · [Builders' Library: timeouts, retries, backoff](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) · [Builders' Library: load shedding](https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/) · [Cloud design patterns](https://learn.microsoft.com/en-us/azure/architecture/patterns/) · post-deployment course (reliability patterns)

### M09 Databases in production · `DATA` · week 9

**Problem:** "The endpoint was fine last month. Now it takes 4 seconds, and the database CPU is at 90%."

Start with the engine used by the exercise. For **MongoDB**, inspect connection checkout waits, pool counts per client/server, query plans, index selectivity, and the scope of atomic writes/transactions. For **Firestore**, inspect document contention, transaction retry behavior, index/query constraints, and how a retrying transaction callback handles side effects. Record the version, topology, and actual SDK settings. The PostgreSQL mechanisms below are an optional comparison; they do not describe every database.

Use [MongoDB Node.js connection pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/) and [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) for those paths. A useful cross-engine experiment separates admission/pool wait, execution/contention, and network time before changing concurrency.

**Learn**
- **Storage and indexes:** B-tree indexes, composite indexes (column order), covering indexes, `EXPLAIN (ANALYZE, BUFFERS)`, the write-ahead log.
- **MVCC:** vacuum, bloat, and why long transactions hurt.
- **Concurrency control:**
  - Isolation levels: Read Committed is the Postgres default. It still allows lost updates and write skew.
  - `SELECT … FOR UPDATE`, and `SKIP LOCKED` for job queues.
  - Locks and deadlocks.
  - Some PostgreSQL schema operations request strong locks; inspect the exact operation and choose a bounded `lock_timeout` where appropriate.
- **Connections (PostgreSQL):** backend processes and connection limits; pods × pool size must fit the measured shared budget; evaluate PgBouncer where appropriate. Other drivers/topologies can maintain multiple pools per process.
- **Schema evolution:** `CREATE INDEX CONCURRENTLY`; nullable column, then batched backfill; expand and contract.
- **Replication:** read replicas and lag, read-your-writes, failover. Integer primary key overflow at 2,147,483,647.

**Where it fails:** F10 connection exhaustion, F11 slow queries, F12 locks, F13 replication lag, F14 storage full, F09 inconsistent data.

**Lab:** `EXPLAIN` exercises; `productCatalogLockContention` in the demo (find the blocker in `pg_locks`); SadServers Manhattan, Bucharest, Helsingør (replication).

**Staff-level bar:** reviews any migration for lock risk and any query plan for scaling risk. Owns the connection budget across services.

**Interview questions:** "Add a column to a 500-million-row table with no downtime." "Database CPU is at 100%. What do you do?" "Explain isolation levels with a real bug."

**Resources:** [Use the Index, Luke](https://use-the-index-luke.com/) · [Postgres EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) · [Postgres locking](https://www.postgresql.org/docs/current/explicit-locking.html) · [Postgres MVCC](https://www.postgresql.org/docs/current/mvcc.html) · [Cloud SQL replication](https://cloud.google.com/sql/docs/postgres/replication) · DDIA (storage, transactions)

### M10 Redis and caching · `APP` `DATA` · week 10

**Problem:** "At 14:05, cart writes started failing with `OOM command not allowed`. Reads still work."

**Learn**
- Commands run on one thread, so one slow command blocks everyone (`KEYS *`, deleting a huge key, a long Lua script).
- **Memory:**
  - `used_memory` versus `used_memory_rss`, and fragmentation.
  - `maxmemory` and eviction policies.
  - Expiry versus eviction.
  - Copy-on-write growth during RDB or AOF rewrite forks.
  - Client output buffers.
- **Keys:** big keys, hot keys. Use `UNLINK` instead of `DEL` and `SCAN` instead of `KEYS`.
- **Cache patterns:** cache-aside; invalidation; stampede protection (coalescing, jittered TTL, stale-while-revalidate); cache penetration and negative caching.
- **Replication and failover:** Sentinel, Cluster, Memorystore. What the application does while Redis is unavailable.
- **Distributed locks** and their limits (fencing).

**Where it fails:** F15 out of memory, F16 stampede, F17 hot and big keys, F18 unavailable or failing over, F19 lock failure.

**Lab:** `valkeyMemoryPressure` and `recommendationCacheFailure` in the demo. `INFO memory`, `INFO stats`, `--bigkeys`, `SLOWLOG GET` on the demo's Valkey. SadServers Los Algodones.

**Staff-level bar:** sets the team's key policy (naming, owner, TTL, size limits) and memory alerts. Investigates live without blocking Redis.

**Interview questions:** "Redis is out of memory in production. First five minutes, then what?" "Prevent a cache stampede." "Design a distributed rate limiter."

**Resources:** [Redis eviction](https://redis.io/docs/latest/develop/reference/eviction/) · [Redis memory optimization](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/) · [Redis latency](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/) · [Redis distributed locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/) · [Kleppmann: How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html) · [Memorystore](https://cloud.google.com/memorystore/docs/redis/memorystore-for-redis-overview)

### M11 Asynchronous and event-driven systems · `APP` · week 11

**Problem:** "Order confirmations arrive twice for some customers and out of order for others. The dead-letter queue has 40,000 messages nobody looked at."

**Learn**
- **Synchronous versus asynchronous.** A queue buys burst absorption, decoupling and retries. It costs latency, ordering problems and more failure modes.
- **Delivery mechanics:** acknowledgement, leases and visibility timeouts, redelivery, at-least-once delivery.
- **Pub/Sub specifics:** [ordering keys](https://cloud.google.com/pubsub/docs/ordering), [exactly-once delivery](https://cloud.google.com/pubsub/docs/exactly-once-delivery) and its scope, [dead-letter topics](https://cloud.google.com/pubsub/docs/handling-failures).
- **Kafka specifics:** partitions, offsets, consumer groups, rebalances.
- **Patterns:** transactional outbox; sagas with compensation; durable execution (Temporal) for multi-step work.
- **Signals:** age of the oldest message (the best SLI), backlog, consumer lag.
- **Background jobs:** scheduling, overlap protection.

**Where it fails:** F30 backlog, F31 poison messages, F32 out-of-order events, F33 job fails halfway, F08 duplicates.

**Lab:** `kafkaQueueProblems` and `kafkaConsumerDead` in the demo; measure lag and decide what to alert on.

**Staff-level bar:** designs a pipeline with an explicit delivery guarantee, backpressure and an operating dashboard. Knows when not to add a queue.

**Interview questions:** "Design a notification system." "Guarantee each order is processed once." "The queue is growing. Is adding consumers the fix?"

**Resources:** [Pub/Sub overview](https://cloud.google.com/pubsub/docs/overview) · [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html) · [Temporal](https://temporal.io/) · DDIA (stream processing) · post-deployment course (queues, async workflows)

### M12 Performance, load and capacity · `APP` `DEBUG` · week 12

**Problem:** "We are launching to a customer with 10 times our current traffic in three weeks. Will we survive?"

**Learn**
- **Node.js and NestJS runtime:** the event loop, what blocks it, the libuv thread pool (4 threads by default), worker threads.
- **Memory leaks:** heap snapshots; a leak versus a large working set.
- **CPU profiling:** flame graphs.
- **Load testing:** open versus closed load models, ramps, soak tests, coordinated omission.
- **Capacity:** Little's law (concurrent requests = arrival rate × time in system), per-replica capacity measured rather than assumed, headroom for losing a node or zone, the shared downstream limit.
- **Testing strategy:** unit, integration, contract, load, chaos.

**Where it fails:** F06 blocked event loop, F05 memory growth, F02 latency under load.

**Lab:** load test the demo frontend (the demo's Locust load generator, or [k6](https://grafana.com/docs/k6/latest/)) and name the first bottleneck. Heap snapshot during `emailMemoryLeak`. [Clinic.js](https://clinicjs.org/) on a NestJS service.

**Staff-level bar:** produces a capacity plan with stated assumptions and checks it with a measurement.

**Interview questions:** "Estimate the servers needed for X." "Find the bottleneck in this system." "Async versus parallel?"

**Resources:** [Node.js: Don't Block the Event Loop](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop) · [Node.js memory diagnostics](https://nodejs.org/en/learn/diagnostics/memory) · [Flame graphs](https://www.brendangregg.com/flamegraphs.html) · [SRE Workbook: Non-Abstract Large System Design](https://sre.google/workbook/non-abstract-design/)

---

## Phase 3: Platform, delivery and operations

### M13 Cloud networking on GCP · `PLATFORM` · week 13

**Problem:** "Calls to the LLM provider time out, but only from one node pool, and only at peak."

**Learn**
- **GCP VPC:**
  - A VPC is global; its subnets are regional.
  - Firewall rules and policies.
  - Routes; Private Google Access.
  - Private service access and Private Service Connect for managed services.
  - VPC peering and Shared VPC.
- **Cloud NAT:**
  - Each NAT IP address has 64,512 source ports.
  - By default each VM gets at least 64 ports under static allocation. On GKE, all pods on a node share their node's allocation.
  - Dynamic allocation, and NAT logging.
  - Source: [Cloud NAT ports and addresses](https://cloud.google.com/nat/docs/ports-and-addresses).
- **Cloud Load Balancing:** global versus regional, external versus internal, health checks.
- **Ingress and egress paths**, cloud quotas and service limits.
- **Equivalents:** AWS (VPC, NAT gateway, ALB/NLB, security groups) and Azure (VNet, NAT Gateway, Application Gateway, NSGs). See the [comparison](https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison).

**Where it fails:** F23 NAT port exhaustion, F24 firewall rules, F25 load balancer and egress failures.

**Lab:** draw our production network from the console or Terraform: VPCs, subnets, NAT, load balancers, private access to databases. Optional: a sandbox GKE cluster with private nodes and Cloud NAT, with a budget alert, deleted afterwards.

**Staff-level bar:** explains our network to a new engineer, and names its single points of failure and cost drivers.

**Interview questions:** "Design the network for a three-tier app across zones." "Pods can't reach an external API. Debug it."

**Resources:** [VPC](https://cloud.google.com/vpc/docs/vpc) · [Cloud NAT](https://cloud.google.com/nat/docs/overview) · [Cloud Load Balancing](https://cloud.google.com/load-balancing/docs/load-balancing-overview) · [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview)

### M14 Service mesh · `PLATFORM` · week 14

**Problem:** "We enabled Istio retries, and the next dependency blip became a full outage."

**Learn**
- **What a mesh does:** mTLS between services, traffic routing and splitting, retries, timeouts and circuit breaking in the proxy, telemetry without code changes.
- **Istio components:** istiod is the control plane; Envoy proxies are the data plane. Sidecar mode versus ambient mode.
- **Resources:** VirtualService, DestinationRule, Gateway, egress gateway, PeerAuthentication.
- **Failure behavior:** when istiod is down, existing proxies keep their configuration, but new pods may not start.
- **When a mesh is unnecessary complexity:** few services, no mTLS requirement, a team without capacity to operate it.
- **Managed option:** [Cloud Service Mesh](https://cloud.google.com/service-mesh/docs/overview).

**Where it fails:** F03 retries multiplying, F22 mTLS resets, F25 egress blocked.

**Lab:** Istio [Getting Started](https://istio.io/latest/docs/setup/getting-started/), [traffic shifting](https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/), [fault injection](https://istio.io/latest/docs/tasks/traffic-management/fault-injection/), [egress](https://istio.io/latest/docs/tasks/traffic-management/egress/) on kind.

**Staff-level bar:** decides whether a mesh is worth it for a given organization, and configures retries and timeouts so they don't stack with application retries.

**Interview questions:** "What does a service mesh give you, and what does it cost?" "How would you do a canary release at the network layer?"

**Resources:** [Istio traffic management concepts](https://istio.io/latest/docs/concepts/traffic-management/) · [Envoy circuit breaking](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/circuit_breaking)

### M15 CI/CD and supply chain · `PLATFORM` · week 15

**Problem:** "The pipeline is red again. It's probably flaky. Just rerun it."

**Learn**
- **Workflow:** git branching strategies, pull requests, code review.
- **GitHub Actions:** workflows, triggers, jobs, steps, runners, secrets, environments with approvals, OIDC federation to the cloud (no long-lived keys).
- **Jenkins:** controller, agents, declarative Jenkinsfile.
- **Build and test:** build caching, test pyramid, flaky-test policy.
- **Images:** building, tagging by commit SHA, [Artifact Registry](https://cloud.google.com/artifact-registry/docs/overview).
- **Supply chain:** dependency and image scanning, SBOMs, signing ([Sigstore](https://www.sigstore.dev/)), provenance ([SLSA](https://slsa.dev/)).
- **Infrastructure as code:** Terraform state, plan and apply, modules, drift.
- **GCP options:** [Cloud Build](https://cloud.google.com/build/docs/overview), [Cloud Deploy](https://cloud.google.com/deploy/docs/overview).

**Where it fails:** broken pipelines, a secret leaked through CI logs, ImagePullBackOff from bad registry credentials (F29).

**Lab:** write a GitHub Actions workflow for this repository: `npm ci`, `npm run typecheck`, `npm test`, `npm run validate`, then build and push an image. Read one real Jenkinsfile from our CI and explain each stage. Follow a [Terraform tutorial](https://developer.hashicorp.com/terraform/tutorials).

**Staff-level bar:** makes the pipeline fast and trustworthy enough that people stop bypassing it.

**Interview questions:** "Design a CI/CD system for 200 engineers." "How do you know the artifact in production is the one you tested?"

**Resources:** [GitHub Actions docs](https://docs.github.com/en/actions) · [Jenkinsfile](https://www.jenkins.io/doc/book/pipeline/jenkinsfile/) · [DORA](https://dora.dev/)

### M16 Deployment engineering · `PLATFORM` · week 16

**Problem:** "The release passed staging. Ten minutes into production, checkout errors tripled. How fast can we undo it, and why didn't the canary catch it?"

**Learn**
- Environments and promotion of the same artifact.
- Helm deploys versus GitOps ([Argo CD](https://argo-cd.readthedocs.io/en/stable/getting_started/)).
- Strategies: rolling, canary, blue-green, feature-flag rollouts.
- Automated analysis ([Argo Rollouts](https://argoproj.github.io/argo-rollouts/)).
- Database migrations during deploys (expand and contract), deployment approvals, health verification.
- Rollback versus roll forward. A config change is a deploy.

**Where it fails:** F01 errors after a deploy, F07 errors during deploys, F04 staging-versus-production differences.

**Lab:** Argo CD on kind managing the demo's Helm values from a git repository. A canary with Argo Rollouts or an Istio traffic split, with a rollback.

**Staff-level bar:** designs the rollout and rollback plan for risky changes, including database changes.

**Interview questions:** "Roll out a risky change to millions of users." "Blue-green versus canary?" "Tell me about a deploy that went wrong."

**Resources:** [Cloudflare outage, July 2019](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/) · [Software Engineering at Google](https://abseil.io/resources/swe-book) (continuous delivery) · ops course and post-deployment course (deployment sections)

### M17 Security, identity and secrets · `PLATFORM` · week 17

**Problem:** "A database password was rotated, and half the pods started failing. Separately, a webhook feature was used to read cloud metadata."

**Learn**
- **IAM:** principals, roles, least privilege.
- **Service accounts:** [Workload Identity](https://cloud.google.com/kubernetes-engine/docs/concepts/workload-identity) gives pods cloud credentials without keys.
- **Secrets:** [Secret Manager](https://cloud.google.com/secret-manager/docs/overview), Vault, KMS; how secrets reach a pod (External Secrets Operator or a CSI driver); rotation without downtime.
- **Application security:**
  - Tenant isolation.
  - Server-side request forgery (SSRF): webhooks and agents fetching user-supplied URLs.
  - Personal data in logs and traces.
  - Audit logging.
- **Network security:** zero-trust basics.

**Where it fails:** F04 works in staging only (IAM differences), F24 blocked by policy, secret rotation outages.

**Lab:** [External Secrets Operator](https://external-secrets.io/) on kind; rotate a secret with no downtime. Demo flag `emitRawPii`: find the redaction step in the Collector. Review one of our services for SSRF and tenant filters.

**Staff-level bar:** reviews designs for trust boundaries, and makes the secure path the default (middleware, policy, templates).

**Interview questions:** "Keep one tenant's data from leaking to another." "How do services authenticate to each other?"

**Resources:** [OWASP SSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) · [AWS Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html) (equivalent) · [Vault tutorials](https://developer.hashicorp.com/vault/tutorials) · ops course (security section)

### M18 SRE and incident management · `DEBUG` · week 18

**Problem:** "We get 40 pages a week, and the last real outage still wasn't paged. Customers told us first."

**Learn**
- **Targets:** SLI, SLO and SLA; error budgets; burn-rate alerts.
- **Alerts:** alert on symptoms, not causes; route by labels; every alert links a runbook; manage alert fatigue.
- **Synthetic monitoring.**
- **On-call:** rotations and escalation.
- **Incident command:** commander, operations, communications, scribe. Severity levels. Mitigation before root cause.
- **Afterwards:** root cause analysis without blame; postmortems with owned action items.
- **Measures:** time to detect and time to restore (MTTD, MTTR). [GCP Cloud Monitoring](https://cloud.google.com/monitoring/docs/monitoring-overview) and [Cloud Logging](https://cloud.google.com/logging/docs/overview).

**Where it fails:** every scenario in the field guide; alerting gaps (F34).

**Lab:**
- Define an SLO and burn-rate alert for the demo's checkout in Grafana, and route it to a contact point.
- Write two runbooks.
- Run a full-format incident.
- Read two public postmortems: [GitHub 2018](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/), [Slack 2021](https://slack.engineering/slacks-outage-on-january-4th-2021/).

**Staff-level bar:** commands a multi-team incident. Designs alerting where pages are rare and real.

**Interview questions:** "Which alerts should wake an engineer at night?" "Tell me about an outage you handled." "How do you run a postmortem?"

**Resources:** [SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/) · [SRE: Postmortem Culture](https://sre.google/sre-book/postmortem-culture/) · [PagerDuty Incident Response](https://response.pagerduty.com/) · [Grafana Alerting](https://grafana.com/docs/grafana/latest/alerting/)

---

## Phase 4: Data infrastructure, distributed systems and judgment

### M19 Data infrastructure · `DATA` · week 19

**Problem:** "The analytics dashboard query slows down checkout every morning at 9."

**Learn**
- **OLTP versus OLAP**; row versus column storage.
- **B-trees versus LSM trees**; write-ahead logs.
- **Stores and what they are for:**
  - ClickHouse: MergeTree tables, batch inserts, used for analytics and observability.
  - Elasticsearch and OpenSearch: search and logs.
  - Time-series databases.
  - Document databases.
  - Object storage.
- **Moving data:** change data capture ([Debezium](https://debezium.io/)); batch versus stream; warehouses and lakes; data retention.
- **Why companies run several stores**, each with its own consistency, failure modes and costs. See [platform-map.md](platform-map.md#why-a-company-runs-several-data-stores).

**Lab:** queries on the [ClickHouse Playground](https://play.clickhouse.com/). Run the same aggregation on Postgres and on ClickHouse, and explain the difference.

**Staff-level bar:** chooses the right store for a workload, and says what it will cost to operate.

**Interview questions:** "Design an analytics pipeline for product events." "Why not just use Postgres for everything?"

**Resources:** [Why ClickHouse is fast](https://clickhouse.com/docs/concepts/why-clickhouse-is-so-fast) · [OpenSearch](https://opensearch.org/) · DDIA (storage and retrieval; batch and stream)

### M20 Distributed systems I: replication, consistency, time · `DIST` · week 20

**Problem:** "A user updated their profile, refreshed, and saw the old one."

**Learn**
- Failure models and network partitions.
- Leader-follower, multi-leader and leaderless replication; quorums.
- Consistency models: linearizable, causal, eventual; read-your-writes.
- CAP and PACELC as ways to frame trade-offs, not as recipes.
- Clocks and skew; Lamport clocks; unique IDs.

**Lab:** [Gossip Glomers](https://fly.io/dist-sys/) 1–3 (echo, unique IDs, broadcast including partitions) on [Maelstrom](https://github.com/jepsen-io/maelstrom).

**Interview questions:** "Design a globally replicated key-value store." "Generate unique IDs without coordination."

**Resources:** [Kleppmann's lecture notes](https://www.cl.cam.ac.uk/teaching/2122/ConcDisSys/dist-sys-notes.pdf) · DDIA (replication, consistency) · [Jepsen analyses](https://jepsen.io/analyses)

### M21 Distributed systems II: consensus, coordination, transactions · `DIST` · week 21

**Problem:** "Two workers both believed they held the lock, and both charged the customer."

**Learn**
- Raft and leader election.
- Leases, and why a paused process can wake up still believing it is leader. Fencing tokens.
- Distributed locks and their limits; coordination services (etcd, ZooKeeper).
- Distributed transactions: two-phase commit, sagas.
- Durable execution, and concurrency control across services.

**Lab:** [Raft visualization](https://thesecretlivesofdata.com/raft/). Gossip Glomers 4–5 (counter, Kafka-style log). Optional: the [MIT 6.5840](https://pdos.csail.mit.edu/6.5840/) Raft lab.

**Interview questions:** "Design a distributed lock." "Design a job scheduler that runs each job exactly once."

**Resources:** [Raft](https://raft.github.io/) · [Patterns of Distributed Systems](https://martinfowler.com/articles/patterns-of-distributed-systems/) · [Kleppmann on distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html)

### M22 Scale, resilience and cost · `DIST` `PLATFORM` · week 22

**Problem:** "A 10× traffic spike, a regional outage and a finance review, all in the same quarter."

**Learn**
- **Scaling:** horizontal versus vertical; autoscaling (HPA, cluster autoscaler, GKE Autopilot) and its lag.
- **Isolation:** load shedding, cells, [shuffle sharding](https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/).
- **High availability:** across zones and regions.
- **Disaster recovery:** RPO and RTO; backups that have actually been restored.
- **Cost:** right-sizing, committed-use versus spot capacity, storage tiers, data transfer costs, cost per unit of work.

**Lab:** HPA on the demo under load (watch the lag). Region-failover tabletop. Estimate the monthly cost of running the demo on GKE with the [pricing page](https://cloud.google.com/kubernetes-engine/pricing).

**Interview questions:** "Make this survive a region outage." "Cut this system's bill by 30%."

**Resources:** [SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/) · [SRE: Handling Overload](https://sre.google/sre-book/handling-overload/) · [Google Cloud Architecture Framework](https://cloud.google.com/architecture/framework) · [AWS Well-Architected](https://aws.amazon.com/architecture/well-architected/) · ops course (cost, multi-region)

### M23 Staff judgment and AI infrastructure preview · `DIST` `AI` · week 23

**Problem:** "Three proposals, all technically valid. Pick one, defend it, and say what would change your mind."

**Learn**
- Reasoning from first principles; separating symptoms from causes.
- Reversible versus irreversible decisions; second-order effects.
- Quantifying reliability, performance and cost; recognizing overengineering.
- Architecture decision records ([ADRs](https://adr.github.io/), [Google's guide](https://cloud.google.com/architecture/architecture-decision-records)).
- Reviewing design docs and challenging proposals constructively; planning migrations.
- **AI preview, mapped to fundamentals:**
  - Agent sandboxes: containers and isolation (M04).
  - Durable agent execution: M11 and M21.
  - Model gateways: M08 resilience patterns, plus quotas.
  - Inference routing: load balancing and autoscaling (M22).

**Lab:** three decision exercises from [patterns-and-decisions.md](patterns-and-decisions.md), one ADR, and the demo's `aiSlowResponse` and `aiRunawayAgent` flags.

**Resources:** [StaffEng](https://staffeng.com/) · [The Staff Engineer's Path](https://www.noidea.dog/staff) · [Google's code review guide](https://google.github.io/eng-practices/) · [Anthropic: Building effective agents](https://www.anthropic.com/research/building-effective-agents)

---

## Months 7–12: AI systems specialization

Start these only after Gate 4. Every AI problem maps back to a module above.

| Module | Topics | Builds on | Resources |
|---|---|---|---|
| A1 Agent execution runtimes | The agent loop, tool execution, state management, context management, token budgets | M08, M11 | [Building effective agents](https://www.anthropic.com/research/building-effective-agents), [MCP](https://modelcontextprotocol.io/) |
| A2 Durable and distributed agent orchestration | Workflow engines, checkpoints, resuming after a crash, idempotent tool calls, scheduling | M11, M21 | [Temporal](https://temporal.io/) |
| A3 Sandboxing and multi-tenant security | Untrusted code execution, gVisor or microVMs, egress control, prompt injection, data exfiltration through tools | M04, M17 | [gVisor](https://gvisor.dev/), [Firecracker](https://firecracker-microvm.github.io/), [OWASP SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) |
| A4 Model gateways and token economics | Quotas, rate limits, retries on overload, fallback models, prompt caching, cost metering | M08, M10 | [Prompt caching](https://docs.claude.com/en/docs/build-with-claude/prompt-caching), [applied-llms.org](https://applied-llms.org/) |
| A5 Inference infrastructure | Prefill and decode, KV cache, continuous batching, PagedAttention, prefix caching, GPU scheduling, routing, autoscaling on queue depth | M12, M22 | [vLLM](https://docs.vllm.ai/), [PagedAttention](https://arxiv.org/abs/2309.06180), [continuous batching](https://www.anyscale.com/blog/continuous-batching-llm-inference), [SGLang](https://lmsys.org/blog/2024-01-17-sglang/) |
| A6 Evaluation and observability for nondeterministic systems | Eval sets, judge calibration (StaffQuest's own Judge is a worked example), regression gates, LLM traces | M03, M18 | [Hamel Husain on evals](https://hamel.dev/blog/posts/evals/), [RAG evaluation](https://huggingface.co/learn/cookbook/en/rag_evaluation), [AI Engineering](https://huyenchip.com/books/) |
