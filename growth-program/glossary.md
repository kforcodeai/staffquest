# Platform Glossary

**The terms an engineer meets on a modern cloud platform, grouped by where they sit on the [platform map](platform-map.md).** Each entry says what the term is, when you run into it, and how it usually goes wrong. Learn each group in the week its module runs ([roadmap.md](roadmap.md)). Failure codes (F01–F36) refer to [failure-field-guide.md](failure-field-guide.md).

Knowing a term's name does not mean understanding it. Self-test: cover the middle columns, and explain the term aloud: what it is, why it exists, and one way it breaks. That is close to what an interviewer, or an incident, will ask.

## Cloud services: GCP, AWS and Azure equivalents

GCP is the primary environment for this program. Use this table to translate. Full mapping: [Google's comparison](https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison).

| Purpose | GCP | AWS | Azure |
|---|---|---|---|
| Managed Kubernetes | GKE (Standard, Autopilot) | EKS | AKS |
| Virtual machines | Compute Engine | EC2 | Virtual Machines |
| Private network | VPC (global; subnets are regional) | VPC (regional) | Virtual Network (VNet) |
| Outbound internet for private resources | Cloud NAT | NAT gateway | NAT Gateway |
| Firewall | VPC firewall rules and policies | Security groups, network ACLs | Network security groups |
| Load balancing | Cloud Load Balancing | ELB (ALB, NLB) | Load Balancer, Application Gateway |
| Edge | Cloud CDN, Cloud Armor | CloudFront, AWS WAF | Front Door, Azure WAF |
| DNS | Cloud DNS | Route 53 | Azure DNS |
| Private access to managed services | Private Service Connect, private services access | PrivateLink | Private Link |
| Image registry | Artifact Registry | ECR | Azure Container Registry |
| Identity for workloads | IAM service accounts + Workload Identity | IAM roles + IRSA / EKS Pod Identity | Managed identities + Workload Identity |
| Secrets | Secret Manager | Secrets Manager | Key Vault |
| Keys | Cloud KMS | KMS | Key Vault |
| Postgres | Cloud SQL, AlloyDB | RDS, Aurora | Azure Database for PostgreSQL |
| Redis | Memorystore | ElastiCache | Azure Cache for Redis |
| Messaging | Pub/Sub | SNS + SQS, Kinesis, MSK | Service Bus, Event Hubs |
| Analytics warehouse | BigQuery | Redshift, Athena | Synapse, Fabric |
| Object storage | Cloud Storage | S3 | Blob Storage |
| CI/CD | Cloud Build, Cloud Deploy | CodeBuild, CodePipeline | Azure Pipelines |
| Logs / metrics / traces | Cloud Logging, Cloud Monitoring, Managed Service for Prometheus, Cloud Trace | CloudWatch, Managed Prometheus, X-Ray | Azure Monitor, Application Insights |
| Change data capture | Datastream | DMS | Data Factory (CDC) |

## Operating systems and compute

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| Process / thread | A process is a running program with its own memory; threads share a process's memory | `top`, `ps`, thread pools | Too many threads cause context-switch overhead; a shared-memory race |
| CPU core and scheduling | The kernel decides which thread runs on which core, for how long | Latency under load | Run-queue saturation: high load average, slow everything |
| Context switch | The CPU saving one thread's state and loading another's | `vmstat` (`cs` column) | Thousands per second from lock contention or oversized pools |
| System call | A program asking the kernel to do something (read, write, connect) | `strace` | A hot loop of tiny syscalls; a blocking syscall on an event loop |
| Virtual memory | Each process sees its own address space, mapped to RAM by the kernel | Memory investigations | Confusing reserved virtual memory with real usage |
| VSZ | Virtual memory size: everything mapped, used or not | `ps` output | Large and alarming, but usually meaningless on its own |
| RSS | Resident set size: the physical RAM the process holds right now | `ps`, `top`, container metrics | Grows beyond the heap (buffers, native memory, fragmentation) |
| Working set | Memory in active use. In Kubernetes, roughly usage minus inactive page cache; compared against the memory limit. | `kubectl top`, OOM investigations | Close to the limit means an OOM kill is coming (F27) |
| Heap / stack | Heap: memory the runtime manages for objects. Stack: per-thread memory for function calls. | Leaks, stack overflows | Unbounded caches grow the heap (F05); deep recursion overflows the stack |
| File descriptor / socket | A handle to an open file or network connection | `EMFILE: too many open files`, `lsof` | Leaked sockets; limit too low |
| Signal (SIGTERM, SIGKILL) | SIGTERM asks a process to stop; SIGKILL forces it | Pod shutdown: Kubernetes sends SIGTERM, then SIGKILL after the grace period | App ignores SIGTERM, so in-flight requests fail on every deploy (F07) |
| OOM killer / exit code 137 | The kernel kills a process when memory runs out; 137 = 128 + SIGKILL | `OOMKilled` in `kubectl describe` | Limit too low, or a leak (F27) |
| Linux namespace | Gives a process its own view of PIDs, network, mounts. Containers use it. | Understanding container isolation | Not a strong enough boundary for untrusted code on its own |
| cgroup | Limits a group of processes' CPU, memory and I/O. Containers use it. | CPU and memory limits | CPU throttling (F28); OOM kill at the memory limit |
| Disk IOPS vs throughput | Operations per second versus bytes per second | Database and log volumes | Small random writes hit the IOPS cap while throughput looks low |
| Load average | Processes running or waiting for CPU (and, on Linux, uninterruptible I/O) | `uptime`, `top` | High load with low CPU usually means I/O waits |
| VM / hypervisor | A virtual machine runs its own kernel on a hypervisor; containers share the host kernel | Choosing isolation | Assuming a container is as isolated as a VM |

## Networking

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| IP address / subnet / CIDR | An address; a range of addresses; range notation (`10.0.0.0/16` contains 65,536 addresses) | Network design, GKE pod and service ranges | Ranges too small (pods run out of IPs); overlapping ranges block peering |
| Port | A 16-bit number identifying an endpoint on a host: 443 HTTPS, 5432 Postgres, 6379 Redis | Firewalls, Services, `ss -tlnp` | Wrong port in a Service; port already in use; ephemeral ports exhausted (F23) |
| TCP / UDP | TCP: reliable, ordered connection with a handshake. UDP: individual datagrams, no connection. | Almost everything is TCP; DNS and QUIC use UDP | TCP connect hangs without a timeout; resets (F22) |
| HTTP/1.1, HTTP/2, HTTP/3 | 1.1: one request at a time per connection. 2: many multiplexed streams on one TCP connection. 3: over QUIC (UDP). | gRPC (HTTP/2), load balancer settings | HTTP/2 multiplexing breaks per-connection load balancing (all requests stick to one backend) |
| DNS (A, AAAA, CNAME, TTL) | Names to addresses; how long resolvers may cache the answer | Migrations, service discovery | Outage looks like "everything is down"; stale caches (F20) |
| TLS / mTLS | Encrypts traffic and proves the server's identity. mTLS: both sides present certificates. | HTTPS; service mesh | Expired certificate (F21); mTLS policy mismatch causes resets |
| NAT, SNAT, DNAT | Rewriting addresses. SNAT changes the source (outbound through NAT); DNAT changes the destination (port forwarding, Services). | Cloud NAT, kube-proxy | Port exhaustion (F23); confusing source IPs in logs |
| Connection tracking (conntrack) | Kernel table of active connections that NAT and firewalls rely on | Very high connection rates | Table full, so new connections dropped |
| Keep-alive | Reusing a TCP connection for many requests | HTTP client pools | Client reuses a connection the server just closed, so a reset (F22) |
| Reverse proxy / forward proxy | Reverse: sits in front of servers (NGINX, Envoy). Forward: sits in front of clients for outbound traffic. | Ingress, egress control | Proxy timeouts shorter than the app's; proxy becomes the bottleneck |
| API gateway | Reverse proxy with authentication, rate limiting and routing for APIs | Public APIs | Gateway latency or outage hits every API |
| Load balancer, L4 vs L7 | L4 balances TCP connections; L7 understands HTTP (paths, headers) | Every public service | No healthy backends (502/503); health check checks the wrong thing (F25) |
| VPC, public and private subnets | Your private cloud network. Public subnets route to the internet; private ones do not. | Every cloud resource | Database reachable from the internet by mistake |
| Route table / gateway | Rules for where traffic goes next | "Connection timed out" with no errors anywhere | Missing route, so traffic silently dropped |
| Firewall rule / security group | Allow or deny rules for traffic to instances | New service can't reach the database | Timeouts rather than refusals: dropped packets look like a slow network (F24) |
| Cloud NAT / NAT gateway | Lets private resources make outbound connections from a fixed IP | Calling external APIs from GKE | Port allocation exhausted on busy nodes (F23) |
| Private Service Connect / PrivateLink / peering / VPN | Private connectivity to managed services, other VPCs, or offices | Reaching Cloud SQL privately; partner integrations | Overlapping ranges; asymmetric routes |
| Ingress / egress traffic | Traffic entering / leaving a network or cluster | Firewall and allowlist design; data-transfer bills | New dependency blocked by egress rules; surprise egress costs |
| North-south / east-west | Traffic in and out of the system / between services inside it | Mesh and firewall design | — |
| CDN / WAF | Edge caching / filtering malicious traffic | Static assets; protecting APIs | Private data cached; a WAF rule blocks real users |

## Containers and Kubernetes

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| Image / layer / Dockerfile | Read-only file system layers built from a recipe | CI builds | Huge images slow scale-out; secrets baked into a layer |
| Tag vs digest | A tag is a movable name; a digest (`sha256:…`) identifies exact content | Pinning production versions | `latest` drifts, so two pods run different code |
| Registry | Stores images (Artifact Registry, ECR, Docker Hub) | Pushes and pulls | Permissions, deleted tags or rate limits cause `ImagePullBackOff` (F29) |
| Container runtime | Software that runs containers on a node (containerd) | Node-level debugging | Rarely the cause; check it last |
| Cluster / control plane / etcd | The cluster's brain: API server, scheduler, controllers, etcd (its database) | Every `kubectl` command | When it is down, running pods keep serving, but nothing can change |
| Node / node pool | A machine that runs pods; a group of identical machines | Capacity, cost, GPUs | Pool full, so pods stay `Pending` |
| GKE Autopilot vs Standard | Autopilot: Google manages nodes and you pay per pod request. Standard: you manage node pools. | Choosing a cluster mode | Autopilot's constraints on privileged workloads; Standard's node management work |
| kubelet / kube-proxy / CNI | Node agent that runs pods / implements Service networking / gives pods IP addresses | Node and network issues | Node `NotReady`; pod IP range exhausted |
| Pod | Smallest deployable unit: containers sharing a network and storage | Every investigation | `CrashLoopBackOff` (F26), `OOMKilled` (F27), `Pending` (F29) |
| Deployment / ReplicaSet | Keeps N identical pods running and manages rolling updates | Stateless services | Rollout stuck; new pods never ready |
| StatefulSet | Pods with stable names and their own storage | Databases, Kafka in a cluster | Slow ordered rollouts; volume attach delays |
| DaemonSet | One pod on every node | Log agents, monitoring agents | A bad update breaks every node at once |
| Job / CronJob | Run-to-completion work, once or on a schedule | Migrations, reports | Overlapping runs; silent failures |
| Namespace | A folder for resources, with quotas and permissions | `kubectl -n` | Resource created in the wrong namespace |
| Service (ClusterIP, NodePort, LoadBalancer, headless) | Stable virtual IP and DNS name for a set of pods | Service-to-service calls | Selector matches no pods, so no endpoints |
| Service discovery / CoreDNS | Finding services by name (`svc.namespace.svc.cluster.local`) | Every in-cluster call | CoreDNS overloaded, so intermittent lookup failures (F20) |
| Ingress / ingress controller / Gateway API | Rules and the controller that route outside HTTP traffic to Services; Gateway API is the newer standard | Exposing services | Wrong host or path; missing TLS secret (F25) |
| containerPort / targetPort | The port the app listens on, and the port a Service forwards to | Wiring Services | Mismatch, so connection refused |
| Liveness / readiness / startup probes | Restart me / send me traffic / wait before checking | Every Deployment | Liveness that checks a dependency restarts everything at once (F07) |
| Requests and limits | Request: what the scheduler reserves. Limit: the maximum (CPU throttled, memory killed). | Sizing | CPU throttling (F28); OOM kills (F27); overpacked nodes |
| HPA / VPA / cluster autoscaler | Scale pod count / pod size / node count | Traffic changes | Scaling on the wrong metric; lag longer than the spike |
| PodDisruptionBudget | Limits voluntary disruptions at once | Node upgrades | Too strict, so drains hang; missing, so all replicas go together |
| Taints, tolerations, affinity | Rules for which pods run on which nodes | GPU pools, zone spreading | Pods unschedulable |
| ConfigMap / Secret | Configuration / sensitive values for pods. Secrets are base64-encoded, not encrypted, by default. | Configuration changes | Pods not restarted after a change; Secret committed to git |
| PersistentVolume / PVC / StorageClass | Storage for pods: the volume, the request for it, and the type to provision | Stateful workloads | Volume stuck attaching to a dead node; zone mismatch |
| RBAC / ServiceAccount | Who may do what in the cluster; the identity a pod runs as | Access errors, security reviews | `forbidden` errors; over-privileged service accounts |
| YAML / manifest | The indentation-based format describing desired state | Every config change | Tabs; unquoted `on`, `yes`, `no` read as booleans by some parsers; `1.10` read as the number 1.1 |
| Helm chart / values / release | Templated YAML package / its settings / an installed instance with history | Deploying services | Template renders something unexpected (check `helm template`) |
| Kustomize | Patches YAML per environment without templates | Clusters not using Helm | Overlays diverge silently |
| Operator / CRD | A controller plus custom resource types that manage software the Kubernetes way | cert-manager, database operators, Argo CD | Operator down, so its resources stop reconciling |
| Service mesh / Istio / Envoy / sidecar | A traffic layer for mTLS, retries, routing and telemetry. Istio's control plane is istiod; Envoy proxies (often sidecars) carry traffic. Istio also has a sidecar-less ambient mode. | Canaries, mTLS, traffic policy | Mesh retries stack with app retries (F03); sidecar starts after the app |
| Egress gateway | A proxy all outbound mesh traffic must pass through | Restricting external destinations | Missing allowlist entry for a new vendor (F25) |
| NetworkPolicy | Kubernetes firewall rules between pods | Isolating namespaces | Default-deny that forgets DNS breaks everything (F24) |

## Delivery: CI/CD and deployments

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| CI / CD | Build and test every change / release it continuously (delivery: can release; deployment: does release automatically) | Every pull request | Flaky tests rerun until green |
| GitHub Actions workflow / job / step / runner | YAML in `.github/workflows/`, triggered by events, made of jobs and steps, executed on runners | CI on GitHub | Secrets exposed to forked PRs; long-lived cloud keys instead of OIDC |
| Jenkins / Jenkinsfile / agent | Long-established CI server; pipeline as code; worker machines | Self-hosted CI | Plugin upgrades break pipelines; controller overloaded |
| Cloud Build / Cloud Deploy | GCP's managed build and delivery services | GCP-native pipelines | — |
| Artifact | Versioned build output (image, binary, chart) promoted through environments | Releases | Rebuilding per environment means production runs untested bits |
| SBOM / signing / provenance | Software bill of materials / cryptographic signature / record of how it was built (Sigstore, SLSA) | Supply-chain security | Unsigned images accepted; vulnerable dependency unnoticed |
| Terraform / IaC / state | Infrastructure declared in code; a state file tracks what exists | Cloud changes | Manual console change causes drift; state locked or corrupted |
| GitOps / Argo CD | Git holds the desired state; an agent applies it and corrects drift | Deployments | `OutOfSync`; manual hotfix reverted by the agent |
| Rolling / canary / blue-green | Replace gradually / small share of traffic first / switch between two full environments | Releases | Canary watching averages misses one tenant's failures |
| Argo Rollouts | Canary and blue-green controller with metric analysis | Progressive delivery | Wrong analysis query promotes a bad version |
| Feature flag | Turn behavior on or off at runtime | Separating deploy from release; kill switches | Stale flags; flag service down without safe defaults |
| Rollback / roll forward | Revert to the previous version / ship a fix on top | Incidents | Irreversible migration blocks rollback |
| Expand and contract | Schema changes in steps so old and new code both work | Zero-downtime migrations | Skipped steps cause errors during the rollout |
| DORA metrics | Deployment frequency, lead time, change failure rate, time to restore | Measuring delivery ([dora.dev](https://dora.dev/)) | Measured but not acted on |

## Security and identity

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| IAM principal / role / policy | Who may do what on which resource | Granting access | Overly broad roles; a missing permission causes a confusing failure |
| Service account | An identity for software, not a person | Pods and jobs calling cloud APIs | Downloaded keys that leak and never expire |
| Workload Identity | Lets a Kubernetes service account act as a cloud service account without keys | GKE pods calling GCP APIs | Binding missing, so "permission denied" only in production (F04) |
| Secret Manager / Vault / Key Vault | Central, audited secret storage | Database passwords, API keys | Rotation breaks apps that cache credentials forever |
| Cloud KMS | Managed encryption keys | Encryption at rest, envelope encryption | Key permissions block a service; a destroyed key means unreadable data |
| External Secrets Operator / CSI driver | Bring secrets from a secrets manager into pods | Secret delivery | Sync failure leaves pods with stale or missing values |
| Tenant isolation | Guaranteeing one customer cannot see or affect another | Multi-tenant SaaS | A query missing its tenant filter leaks data |
| SSRF | A server tricked into fetching an internal URL (such as cloud metadata) | Webhooks, URL previews, agents with web tools | Credentials stolen from the metadata server |
| Audit log | Who did what, when | Security incidents, compliance | Not enabled; not retained long enough |

## Observability and reliability

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| Log / metric / trace / span | Event record / numeric time series / one request's path / one step in that path | Every investigation | Can't correlate without a shared trace ID |
| Structured logging / correlation ID | Logs as fields (JSON); an ID carried through every service | Searching logs across services | Free-text logs need regexes; IDs lost at a queue |
| OpenTelemetry / OTLP / Collector | Open standard and SDKs; its wire protocol; the service that receives, processes and exports telemetry | Instrumentation | Collector overloaded, so data dropped |
| Prometheus / PromQL / scrape / exporter | Metrics database that pulls `/metrics`; its query language; an adapter exposing a system's metrics | Dashboards, alerts | High-cardinality labels overload it (F34) |
| Grafana / alert rule / contact point / notification policy | Dashboards and alerting; condition + duration; where to send; routing by labels | Being on call | No `for` duration, so flapping; wrong labels, so wrong team |
| Alertmanager | Routes, groups and silences Prometheus alerts | Alert routing | A silence left on after maintenance hides an outage |
| Loki / Elasticsearch / OpenSearch / Cloud Logging | Log storage and search | Searching logs | Ingest limits drop logs; full-text indexing is expensive |
| Tempo / Jaeger / Cloud Trace | Trace storage and search | Finding the slow hop | Sampling drops the rare failing request |
| p50 / p95 / p99 / p99.9 | The latency that 50% / 95% / 99% / 99.9% of requests are faster than | Latency SLOs | Averages hide a bad tail |
| RED / USE / golden signals | Rate, errors, duration (services); utilization, saturation, errors (resources); latency, traffic, errors, saturation | Choosing what to monitor | Monitoring only utilization and missing saturation |
| Cardinality | Number of distinct label combinations (time series) | Metrics cost and stability | A user or trace ID as a label (F34) |
| Sampling | Keeping a subset of traces: head-based (decided at the start) or tail-based (decided after seeing the outcome) | Tracing cost | Head sampling discards most errors |
| SLI / SLO / SLA | What you measure / your internal target / the contractual promise with penalties | Reliability goals | SLO nobody agreed to; SLA tighter than the SLO |
| Error budget / burn rate | Failure the SLO allows / how fast it is being spent | Paging decisions | Alerts not tied to the budget |
| Synthetic monitoring | Scripted requests from outside that check user journeys | Detecting outages before customers do | Checks that test a path no user takes |
| Profiling | Measuring where CPU time or memory goes inside a process | Performance work | Profiling the wrong environment |
| On-call / runbook / escalation | Who responds / step-by-step response / who is next | Incidents | Runbook out of date; escalation points at someone who left |
| MTTD / MTTR | Mean time to detect / to restore | Incident metrics | Averages hide the long incidents |
| Outage / incident / SEV level / postmortem | Customer harm / organized response / agreed impact scale / blameless write-up with owned actions | Incidents | Declared late; action items without owners |

## Data

| Term | What it is | You meet it when | How it goes wrong |
|---|---|---|---|
| OLTP / OLAP | Many small transactions / big scans and aggregations | Choosing a store ([platform map](platform-map.md#why-a-company-runs-several-data-stores)) | Analytics on the production primary; OLAP used for transactional updates |
| Row vs columnar storage | Rows stored together / each column stored and compressed separately | Postgres vs ClickHouse, BigQuery | `SELECT *` on a wide columnar table is slow and costly |
| B-tree / LSM tree | Update-in-place index (Postgres) / append-and-merge structure (RocksDB, Cassandra; ClickHouse's MergeTree is similar) | Write-heavy versus read-heavy workloads | LSM compaction stalls; B-tree index bloat |
| Write-ahead log (WAL) | Changes are logged before being applied, for durability and replication | Replication, CDC, crash recovery | WAL fills the disk when a replica or CDC slot stops consuming (F14) |
| Transaction / isolation level | Group of operations that succeed or fail together / how much concurrent transactions see of each other | Correctness | Lost updates and write skew under Read Committed (F09) |
| Replication / read replica / lag | Copies of data; copies that serve reads; how far behind they are | Scaling reads, failover | Users read stale data (F13) |
| Partitioning / sharding | Splitting a table or dataset by key across partitions or servers | Growth beyond one node | Hot partition; cross-shard queries |
| Connection pool / PgBouncer | Reusing database connections; a pooling proxy | Scaling services | Pool exhaustion (F10) |
| Redis / Memorystore | In-memory store for cache, rate limits, ephemeral state | Caching, idempotency keys | Out of memory (F15); one slow command blocks all (F17) |
| ClickHouse | Open-source columnar OLAP database (MergeTree tables) | Analytics, logs and traces at scale | Too many small inserts, so "too many parts"; frequent updates |
| BigQuery | GCP's serverless analytics warehouse | Company analytics | Unbounded scans cost money |
| Elasticsearch / OpenSearch | Search engines with inverted indexes | Search, log search | Mapping explosions; cluster turns red |
| Time-series database | Stores timestamped measurements efficiently (Prometheus, InfluxDB) | Metrics | Cardinality (F34) |
| Document database | Stores JSON-like documents (MongoDB, Firestore) | Flexible schemas | Joins and multi-document transactions are hard |
| Object storage | Cheap, durable blobs (Cloud Storage, S3) | Files, backups, data lakes | Public bucket by mistake |
| Pub/Sub topic / subscription / ack deadline / ordering key / dead-letter topic | Named stream / a consumer's view of it / time to acknowledge before redelivery / key for ordered delivery / destination for repeatedly failing messages | Async communication on GCP | Processing longer than the ack deadline causes duplicates (F08); unwatched dead letters (F31) |
| Kafka topic / partition / offset / consumer group | Named log / ordered shard / position / consumers sharing the work | Event streaming | Lag (F30); rebalances cause duplicates (F08) |
| CDC / ETL / ELT | Streaming row changes from the database log / extract-transform-load / load-then-transform | Moving OLTP data to OLAP | Silent lag; schema change breaks the pipeline |
| Batch vs stream processing | Process data in scheduled chunks / continuously as it arrives | Analytics pipelines | Late data; reprocessing costs |
| Data warehouse / data lake | Structured analytical store / cheap raw storage for any data | Company analytics | Stale or ungoverned data |
| Retention | How long data is kept before deletion | Cost, compliance | Disk fills (F14, F35); data kept that legally should be deleted |
