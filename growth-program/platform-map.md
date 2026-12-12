# How a Company's Platform Fits Together

**Seven journeys explain almost everything on a modern cloud platform:**
1. How a request reaches the database and back.
2. How a change reaches production.
3. How a signal from code becomes a page to a person.
4. How data moves from the product database into analytics.
5. How an infrastructure change reaches the cloud.
6. How a workload proves who it is to a cloud API.
7. How a person gets, and loses, access to production.

Every tool name (pod, Cloud NAT, Istio, Helm, Argo CD, Grafana, ClickHouse, Workload Identity, Privileged Access Manager) has a place on one of these journeys. Learn the journeys first, and a new tool becomes "the thing at this step." Ten operational flows (failover, node loss, a 10× spike, secret rotation…) then show the journeys under stress.

This map is stage 1 of the learning path: weeks 1–4, practised in the app's [company map](../daily-practice/dist/index.html#map) before any terminal work. See [learning-progression.md](../docs/learning-progression.md). For every journey, ask the same five questions: who or what starts it, what identity it carries at each hop, which boundary it crosses (network, trust, project, team), who owns each hop, and what breaks it and what you would see.

GCP names come first, with AWS and Azure equivalents where they differ. Definitions are in [glossary.md](glossary.md). Failure codes (F01–F36) refer to [failure-field-guide.md](failure-field-guide.md).

## The layers

```text
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ DEVELOPER EXPERIENCE  git · pull requests · CI (GitHub Actions / Jenkins / Cloud Build) ·   │
│                       service templates · developer portal                                 │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ DELIVERY              Artifact Registry · Helm charts · GitOps (Argo CD) · progressive      │
│                       rollout (Argo Rollouts, Istio traffic split) · feature flags          │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ RUNTIME               GKE cluster: control plane, node pools, pods, Services, Ingress /     │
│                       Gateway, service mesh (Istio / Cloud Service Mesh), autoscalers       │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ NETWORK               Cloud DNS · Cloud CDN + Cloud Armor (WAF) · Cloud Load Balancing ·    │
│                       VPC, subnets, firewall rules, Cloud NAT · Private Service Connect     │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ DATA                  Cloud SQL / AlloyDB (Postgres) · Memorystore (Redis) · Pub/Sub, Kafka │
│                       · ClickHouse / BigQuery · Cloud Storage (objects)                     │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ SECURITY (everywhere) IAM · service accounts · Workload Identity · Secret Manager · Cloud   │
│                       KMS · mTLS · NetworkPolicy · image scanning and signing              │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ OBSERVABILITY (everywhere) OpenTelemetry · Prometheus / Managed Service for Prometheus ·    │
│                       Loki / Cloud Logging / ClickHouse · Tempo / Jaeger · Grafana ·       │
│                       alerting · PagerDuty / Opsgenie                                      │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

## How a large company lays it out

The layers above exist inside a hierarchy. Permissions, billing, quotas and policies attach to it, so knowing it tells you where a grant lives and how far a mistake can spread.

```text
ORGANISATION  acme.example
│  people sign in through SSO and belong to groups · org policies and IAM grants flow downward
│
├─ folder: shared-platform ·························· owned by the platform team
│    ├─ project: acme-net-host       Shared VPC · subnets per region · firewall rules · Cloud NAT · DNS
│    ├─ project: acme-delivery       Artifact Registry · CI service accounts · Terraform state
│    └─ project: acme-observability  logs · metrics · traces · alert routing
│
├─ folder: prod ····································· staging mirrors it, smaller · dev is looser
│    ├─ project: acme-prod
│    │    └─ GKE cluster prod-us-central1 ··········· regional: nodes in 3 zones, grouped in node pools
│    │         ├─ namespace checkout   Deployment checkout-api → pods
│    │         │                        each pod runs as Kubernetes service account "checkout-api"
│    │         │                        → Workload Identity → an IAM principal with narrow roles
│    │         ├─ namespace orders     orders-service · fulfillment-worker
│    │         └─ namespace agents     agent-runtime workers
│    └─ project: acme-prod-data      Cloud SQL (Postgres) · Memorystore (Redis) · Pub/Sub · BigQuery
│
└─ PEOPLE AND OWNERSHIP
     product teams own services and carry their pager · platform team owns clusters, CI/CD, paved paths
     SRE owns SLOs and the incident process · security owns IAM policy, privileged access and audit
```

| Concept | GCP | AWS | Azure |
|---|---|---|---|
| Hierarchy | Organisation → folders → projects | Organization → OUs → accounts | Management groups → subscriptions → resource groups |
| Shared network | Shared VPC (host and service projects) | Shared VPC through RAM, Transit Gateway | Hub-and-spoke VNets |
| Pod-to-cloud identity | Workload Identity Federation for GKE | EKS Pod Identity / IRSA | Microsoft Entra Workload ID |
| Just-in-time privileged access | Privileged Access Manager | IAM Identity Center with a temporary-elevation tool | Entra Privileged Identity Management |
| CI without stored keys | Workload Identity Federation (OIDC) | IAM OIDC identity provider | Federated credentials |

Why it is shaped this way: a project is the boundary for IAM, billing and quotas, so prod gets its own projects and a staging mistake cannot reach it. Shared infrastructure (network, registry, telemetry) lives in projects the platform team owns, and application teams attach to it.

---

## Journey 1: The life of a request (user to database and back)

```text
 1  user clicks "Pay" in the web app
 2  DNS: api.example.com ─► Cloud DNS / Cloudflare ─► the load balancer's anycast IP
 3  client opens TCP + TLS (or QUIC) to that IP
 4  Cloud CDN + Cloud Armor at Google's edge          caches static content, blocks attacks
    ════════════ INGRESS: traffic entering ════════════
 5  Cloud Load Balancing (global external Application LB) ─► health-checked backends
 6  API gateway or ingress: GKE Gateway / Istio ingress gateway
    ─► authentication (JWT check), routing by host and path, rate limits
 7  Kubernetes Service ─► POD:  [ Envoy sidecar ] ─► [ NestJS container, port 3000 ]
 8  the service calls:
      ├─► another service ─ east-west, sidecar to sidecar over mTLS, mesh timeouts and retries
      ├─► Memorystore (Redis), port 6379 ─ idempotency key, cache, rate-limit counter
      ├─► Cloud SQL (Postgres), port 5432, over a private IP ─ the payment row, in one transaction
      └─► payment provider ─ egress ─► Cloud NAT (fixed public IP) ─► internet
    ════════════ EGRESS: traffic leaving ════════════
 9  publishes "payment.completed" to Pub/Sub (via the outbox table, so it isn't lost if the pod dies)
10  a worker pod consumes it later: sends the receipt email, updates analytics
11  every hop emits logs, metrics and spans with the same trace ID (Journey 3)
12  the response returns along the same path; the browser renders "Paid"
```

**Ingress and egress.** Ingress is traffic entering your network or cluster. Egress is traffic leaving it. A typical setup:
- **Ingress:** only the load balancer is public.
- **Egress:** outbound calls leave through Cloud NAT with a known IP, so partners can allowlist it, and sometimes through an egress gateway that only permits approved destinations.

**North-south and east-west.** North-south is traffic in and out of the system. East-west is service-to-service traffic inside it.

**Cloud NAT.** Nodes in private subnets have no public IPs. Cloud NAT lets them start outbound connections, and nothing outside can start a connection back in. Per [Google's documentation](https://cloud.google.com/nat/docs/ports-and-addresses):
- Each NAT IP address provides 64,512 source ports.
- With static allocation, each VM gets a minimum of 64 ports by default.
- On GKE, every pod on a node shares its node's allocation, so a node full of busy pods calling one external API can run out (F23).

On AWS, a NAT gateway supports 55,000 simultaneous connections to each unique destination per IP address, and lives in one availability zone ([AWS docs](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html)).

| Step | GCP (AWS / Azure) | What breaks if it is slow, down or misconfigured | Field guide |
|---|---|---|---|
| 2 DNS | Cloud DNS (Route 53 / Azure DNS); CoreDNS inside the cluster | Nothing resolves: looks like a total outage; stale records after a migration | F20 |
| 3 TLS | Google-managed certificates; cert-manager in the cluster | Expired certificate: every client fails at the handshake | F21 |
| 4 Edge | Cloud CDN, Cloud Armor (CloudFront + WAF / Front Door) | A bad WAF rule blocks real users; private data cached | F25 |
| 5 Load balancer | Cloud Load Balancing (ALB, NLB / Application Gateway) | No healthy backends gives 502/503; idle-timeout mismatch gives resets | F01, F22, F25 |
| 6 Gateway / ingress | GKE Gateway, Istio gateway, NGINX Ingress | Wrong route or host; auth service slow, so every request slow | F01, F25 |
| 7 Pod | Your container on a GKE node | Blocked event loop, memory leak, throttling, crash loop | F05, F06, F26–F28 |
| 8 Mesh | Istio / Cloud Service Mesh | Mesh retries stacked on app retries; mTLS mismatch | F03, F22 |
| 8 Redis | Memorystore (ElastiCache / Azure Cache for Redis) | Out of memory, failover, hot key | F15–F18 |
| 8 Postgres | Cloud SQL, AlloyDB (RDS, Aurora / Azure Database for PostgreSQL) | Pool exhaustion, locks, slow queries, replica lag | F10–F14 |
| 8 Egress | Cloud NAT (NAT gateway / Azure NAT Gateway) | Port exhaustion, firewall blocks a new vendor | F23, F24 |
| 9 Pub/Sub | Pub/Sub (SNS + SQS, Kafka / Service Bus) | Backlog, poison messages, duplicates, ordering | F30–F32 |

---

## Journey 2: The life of a change (commit to production)

```text
 developer ─ git push ─► pull request ─► code review
     ─► CI (GitHub Actions workflow / Jenkinsfile / Cloud Build): lint · tests · build · scan · sign
     ─► container IMAGE, tagged with the git SHA, pushed to Artifact Registry (ECR / ACR)
     ─► CI commits the new tag into the GitOps repo (Helm chart + values-prod.yaml)
     ─► Argo CD sees the commit, renders the YAML, applies it to the GKE cluster
     ─► Deployment creates a new ReplicaSet ─► scheduler places new pods on nodes
     ─► kubelet pulls the image; secrets arrive from Secret Manager (External Secrets / CSI driver);
        Workload Identity gives the pod its cloud identity
     ─► startup and readiness probes pass ─► pod joins the Service's endpoints ─► receives traffic
     ─► old pods get SIGTERM, drain, and exit ─► rollout complete

 Canary variant: Argo Rollouts or an Istio traffic split sends 5% → 25% → 100% of traffic,
 checks error rate and latency in Prometheus at each step, and rolls back on its own if they degrade.
```

| Step | What can break | How you check |
|---|---|---|
| CI | Flaky tests; a missing secret; long-lived cloud keys stored in CI instead of OIDC federation | Workflow logs |
| Image | Huge image (slow scale-out); `latest` tag drifting; vulnerable base image | `docker history`; the digest in the manifest |
| Registry pull | Permissions or a deleted tag leave the pod in `ImagePullBackOff` (F29) | `kubectl describe pod` → Events |
| Helm / YAML | Indentation; wrong per-environment value; a missing key renders as an empty string | `helm template`, `helm diff` |
| GitOps | Application `OutOfSync` or sync failed; someone's manual change reverted | Argo CD UI, `argocd app get` |
| Scheduling | Pod `Pending`: requests too large, no capacity, a taint (F29) | Events; node pool capacity |
| Startup | `CrashLoopBackOff`: missing environment variable or secret, bad config, failing migration (F26) | `kubectl logs --previous` |
| Readiness | Never ready, so the rollout stalls; ready too early, so errors (F07) | Probe config, `kubectl rollout status` |
| Traffic | New version fails under real traffic (F01) | Canary metrics; roll back with Argo, `kubectl rollout undo`, or a flag |

---

## Journey 3: The life of a signal (telemetry to a person)

```text
 app in a pod
   ├─ LOGS    → stdout ─► node agent (Fluent Bit / OTel Collector) ─► Cloud Logging / Loki / ClickHouse
   ├─ METRICS → /metrics ◄─ scraped by Prometheus (or Managed Service for Prometheus) ─► Grafana
   └─ TRACES  → OTLP ─► OpenTelemetry Collector (sampling, PII redaction) ─► Tempo / Jaeger / Cloud Trace
                                       │
                                       ▼
          GRAFANA: one dashboard per service (RED) and per resource (USE); trace IDs link logs ↔ traces
                                       │  alert rule: "checkout SLO burning 14× faster than allowed, for 5 min"
                                       ▼
          Grafana Alerting / Alertmanager ─► routes by labels (team, severity, service)
                                       ▼
          PagerDuty / Opsgenie ─► on-call engineer's phone
                                       ▼
          runbook linked in the alert ─► incident channel ─► mitigate ─► postmortem ─► action items
```

| Step | What breaks | Consequence |
|---|---|---|
| Instrumentation | No trace ID in logs; trace context dropped at a queue; user ID as a metric label | Can't connect signals; metrics backend overloads (F34) |
| Collection | Collector or agent down; logs dropped under load | Product keeps serving while the team is blind |
| Alert rules | Threshold on a cause (CPU) instead of a symptom (failed checkouts); no `for` duration | Pages that mean nothing; flapping; real outages missed |
| Routing | Missing `team` label; stale escalation policy | Page goes to the wrong team or nobody |
| Runbook | Missing or outdated | Slow mitigation |

---

## Journey 4: The life of data (OLTP to OLAP)

```text
 product writes ─► Cloud SQL Postgres (OLTP): rows, small transactions, indexes, millisecond latency
                     │  change data capture (Debezium reading the WAL / Datastream) or batch export
                     ▼
                  Pub/Sub or Kafka ─► ClickHouse / BigQuery (OLAP): columns, big scans and aggregations
                     ▼
                  product analytics, billing reports, dashboards, ML features
```

| | OLTP (transactional) | OLAP (analytical) |
|---|---|---|
| Typical question | "Get order 123", "insert this payment" | "Revenue by country by day for a year" |
| Storage layout | Rows stored together | Each column stored and compressed separately |
| Strength | Many small reads and writes, transactions, constraints | Scanning and aggregating billions of rows |
| Examples | Postgres, MySQL, Cloud SQL, AlloyDB | ClickHouse, BigQuery, Snowflake |
| Common mistake | Heavy analytics on the production primary | Frequent single-row updates; treating it as the source of truth for money |

### Why a company runs several data stores

No single database is good at everything, so each workload goes to the store whose trade-offs fit it. A typical split, with the cost of each choice:

| Store | Used for | Why this store | What it costs you |
|---|---|---|---|
| Postgres (Cloud SQL) | Accounts, payments, orders: the source of truth | Transactions, constraints, mature tooling | Vertical scaling limits; careful migrations; connection budget |
| Redis (Memorystore) | Cache, rate limits, idempotency keys, ephemeral execution state | Sub-millisecond reads and writes, TTLs, atomic operations | Memory is expensive and finite; durability is limited; failover can lose recent writes |
| Pub/Sub or Kafka | Async communication between services, event streams | Decoupling, buffering, fan-out, replay (Kafka) | At-least-once delivery means duplicates; ordering needs design; backlogs need watching |
| ClickHouse or BigQuery | Analytics, observability data | Fast aggregations over billions of rows | Data is copied and slightly behind; separate pipeline to operate |
| Elasticsearch or OpenSearch | Full-text search, log search | Inverted indexes, relevance ranking | Index tuning, cluster operations, cost |
| Cloud Storage (object storage) | Files, large artifacts, backups, data lake | Cheap, durable, effectively unlimited | Higher latency per request; no in-place updates or transactions |

Every extra store adds a failure mode, a consistency gap and an on-call burden. Adding one needs a workload that the existing stores genuinely cannot serve.

---

## Journey 5: The life of an infrastructure change

```text
 engineer ─ pull request to the Terraform repository
     ─► CI runs `terraform plan` and posts the diff: + create · ~ update in place · -/+ replace · - destroy
     ─► policy checks (org policy, OPA/Conftest, cost) and a reviewer read the plan, not just the code
     ─► merge ─► CI runs `terraform apply` as a deploy service account, with short-lived OIDC credentials
     ─► the cloud API creates or changes the resource ─► Terraform state records what now exists
     ─► drift detection later compares reality with state; manual "click-ops" changes show up as drift
```

| Step | What can break | How you check |
|---|---|---|
| Plan | A rename looks like destroy-and-create; a forced replacement of a database | Read every `-/+` and `must be replaced`; use `moved` blocks or `terraform state mv` |
| Review | A firewall rule open to `0.0.0.0/0`; `roles/editor` for a job that reads one table | Policy checks; least-privilege review |
| Apply | The deploy identity lacks a permission; a quota is exhausted halfway | CI logs; the plan and apply output; quota pages |
| State | Two applies at once; a lost or stale state file | Remote state with locking |
| Drift | Someone fixed prod by hand, and the next apply reverts it | Scheduled `terraform plan` with no changes expected |

## Journey 6: A workload's identity

```text
 pod starts with serviceAccountName: checkout-api            (a Kubernetes service account)
     ─► asks the GKE metadata server for credentials
     ─► Workload Identity maps ns/checkout/sa/checkout-api to an IAM principal
        (directly, or by acting as a Google service account through roles/iam.workloadIdentityUser)
     ─► Google issues a short-lived access token: no key file anywhere
     ─► the pod calls the Cloud Storage API with the token
     ─► IAM checks the bucket's policy: roles/storage.objectViewer granted?
     ─► Cloud Audit Logs record the principal, the permission and the decision
```

Two permission systems meet here, and engineers confuse them. **Kubernetes RBAC** decides actions on Kubernetes objects: list pods, read Secrets, apply a Deployment. **Cloud IAM** decides actions on cloud resources: buckets, databases, Pub/Sub. A 403 means first asking which of the two said no.

| Step | What can break | How you check |
|---|---|---|
| Service account | No `serviceAccountName`, so the pod runs as `default` and no mapping applies | `kubectl get pod -o jsonpath='{.spec.serviceAccountName}'` |
| Mapping | The workload moved namespace; the binding still names the old one | `gcloud iam service-accounts get-iam-policy` |
| Grant | Missing role, or a role on the wrong resource | The resource's IAM policy; the audit log's `permission` and `granted` |
| Keys | A downloaded key leaks and stays valid until disabled | `gcloud iam service-accounts keys list`; disable, investigate, move to Workload Identity |

## Journey 7: A person's access

```text
 engineer signs in through SSO ─► group membership ─► standing roles (often read-only in prod)
     ─► an incident needs a write action
     ─► just-in-time request: entitlement, justification, incident link
     ─► approval by another engineer (or automatic for low-risk entitlements)
     ─► time-boxed grant, e.g. two hours ─► every action written to audit logs ─► the grant expires
 break-glass: the documented emergency path when approval is impossible; using it alerts security
```

Standing privilege is a permanent risk: a stolen laptop or a typo in the wrong terminal can do whatever the account can. Just-in-time access keeps everyday access small and makes elevated actions justified, time-boxed and attributable. Google Cloud calls it Privileged Access Manager; Azure calls it Privileged Identity Management; companies also use tools such as Teleport or CyberArk.

## Who owns what

Write the owner next to every box. That is who you call at 03:00, and who reviews a change to it.

| Area | Usual owner |
|---|---|
| Services, their data and their pager | Product teams |
| Clusters, CI/CD, registries, paved paths, the shared gateway | Platform team |
| SLOs, the incident process, reliability reviews | SRE |
| IAM policy, privileged access, audit, secrets standards | Security |
| Networks, DNS, NAT, interconnects | Platform or network team |

A service catalog (Backstage, OpsLevel, or a reviewed spreadsheet) records owner, on-call and dependencies for each service. An unowned dependency is a future incident.

---

## Ten operational flows

Each flow is one or more of the four journeys under stress. For each, ask: what happens step by step, what goes wrong, and what tells you it is happening?

| Flow | What happens | What goes wrong | What to watch |
|---|---|---|---|
| **New deployment** | Journey 2 end to end | Bad version promoted; pods never ready; migration locks a table | Canary error rate, rollout status, database locks |
| **Autoscaling event** | Load rises → HPA raises the desired replica count → pods are Pending → cluster autoscaler adds nodes (minutes) → images pull → probes pass → traffic spreads | Scaling lag longer than the spike; scaling on CPU when the bottleneck is the database; new pods exhaust the database connection budget (F10) | Desired vs ready replicas, Pending pods, database connections |
| **Database failover** | Primary fails → standby promoted (Cloud SQL high availability uses a synchronously replicated standby) → clients reconnect | Tens of seconds of write errors; connection pools hold dead connections; promoting an *asynchronous* read replica instead loses its replication lag worth of writes | Error spike length, pool reconnect behavior, replication lag if a replica is promoted |
| **Kubernetes node failure** | Node `NotReady` → after a timeout (5 minutes by default), its pods are evicted and rescheduled elsewhere → Services drop the dead endpoints | Not enough spare capacity; a PodDisruptionBudget or zone imbalance; a stateful pod waits for its volume to detach | Ready pods per zone, Pending pods, volume attach events |
| **Regional outage** | Global load balancer health checks fail → traffic shifts to a healthy region (if one is serving) → data store fails over | The other region lacks capacity; data replicated asynchronously loses recent writes (RPO); DNS TTLs slow the switch | Healthy backends per region, replication lag, failover runbook timing |
| **Secret rotation** | New version in Secret Manager → synced to pods → apps reload → old version revoked after a grace period | Apps that cache credentials forever; old secret revoked too early; pods restarted all at once | Authentication errors after rotation; sync status |
| **Sudden 10× traffic spike** | Edge and load balancer absorb it → pods saturate → autoscaling starts → downstream limits are hit | Autoscaling lag; database or Redis is the real ceiling; retries amplify; one tenant starves others | Saturation (USE), queue age, 429/503 rates, per-tenant traffic |
| **Rollback after a faulty release** | Detect (alert or canary) → decide → revert (Argo sync to the previous revision, `kubectl rollout undo`, or a flag off) → verify | An irreversible migration blocks rollback; the config change was outside the deploy; rollback itself untested | Time to detect, time to revert, whether errors return to baseline |
| **Security incident** | Detect (anomaly, report) → contain (revoke keys, block traffic) → investigate (audit logs) → rotate secrets → notify → postmortem | Leaked keys with broad IAM; no audit logs; rotation breaks production | Audit logs, IAM usage, unusual egress |
| **Async job fails halfway** | Worker crashes after step 2 of 4 → message redelivered → steps 1–2 run again | Duplicate side effects (double email, double charge); half-applied state | Idempotency per step; checkpoints; dead-letter queue; durable execution (F33) |

---

## Shared dependencies: what fails together

Most platform components have a **control plane** (where configuration changes are made) and a **data plane** (what serves traffic). When a control plane fails, what is already running usually keeps working, but nothing can change.

| Component down | Keeps working | Stops |
|---|---|---|
| Kubernetes control plane | Running pods keep serving | Deploys, scaling, rescheduling failed pods |
| Istio control plane (istiod) | Existing proxies keep their last configuration | New pods may not get certificates or configuration, so they never become ready |
| Artifact Registry | Running pods | Deploys, scale-out, replacing failed pods on new nodes |
| Secret Manager | Pods that already loaded their secrets | New pods needing secrets at startup; rotation |
| DNS | Connections already open | Almost everything new. A DNS outage looks like "everything is down." |
| Cloud NAT | Internal traffic | All outbound calls: payment providers, LLM APIs, webhooks |
| Observability backend | The product | The team's ability to see; alerts stop firing |
| IAM / identity provider | Credentials already issued, until they expire | New sessions; pods fetching tokens at startup |

Asking "what does this depend on, and what happens when that is down?" for each component is a staff-level habit.

---

## Exercise: map our platform

Do this in week 4, the Bridge step of the company map, and again in week 28 ([roadmap.md](roadmap.md)). Fill every row from real evidence: a console page, a repository, a dashboard, or a conversation with the owning team.

| Layer | Question | Our answer | Owning team | Where to look |
|---|---|---|---|---|
| Layout | Org, folders or accounts, environments, the main projects | | | |
| CI | What runs on a pull request: GitHub Actions, Jenkins, Cloud Build? | | | |
| Registry | Where do images live? How are they tagged? | | | |
| Delivery | How does a new image reach production: GitOps, Helm from CI, Cloud Deploy? | | | |
| Rollout | Rolling, canary or blue-green? What triggers a rollback? | | | |
| Clusters | How many GKE clusters, in which regions? Autopilot or Standard? Who can deploy where? | | | |
| Ingress | What sits between the internet and our pods? Where is TLS terminated? | | | |
| Mesh | Is there a mesh? Which timeouts and retries does it apply? | | | |
| Egress | Which IPs do outbound calls come from? How many NAT ports per node? Is egress restricted? | | | |
| Secrets and identity | Where are secrets stored, how do they reach pods, and how are they rotated? Workload Identity? | | | |
| People's access | How does an engineer get prod access? Standing roles, just-in-time elevation, break-glass? | | | |
| Infrastructure changes | Where does Terraform run, who reviews plans, and how is drift detected? | | | |
| Data | Which OLTP databases, caches, queues and OLAP stores do we run, and why each? | | | |
| Observability | Where are logs, metrics and traces? What pages whom, and how? | | | |
| Ownership | For our main service: dashboards, alerts, runbooks, SLO, on-call rotation | | | |

## Learning the map hands-on

| Journey | Existing lab |
|---|---|
| 1. Request | The [OpenTelemetry demo on Kubernetes](https://opentelemetry.io/docs/demo/kubernetes-deployment/) (kind locally). Trace a checkout from the Envoy frontend proxy through checkout, cart (Valkey), payment, the Kafka queue, accounting and Postgres. Then Istio's [Getting Started](https://istio.io/latest/docs/setup/getting-started/) and [egress](https://istio.io/latest/docs/tasks/traffic-management/egress/) tasks. |
| 2. Change | A GitHub Actions workflow for this repository, then [Argo CD Getting Started](https://argo-cd.readthedocs.io/en/stable/getting_started/) on kind managing the demo's Helm values. |
| 3. Signal | The demo's Grafana, Prometheus, Jaeger and OpenSearch; [Grafana Play](https://play.grafana.org/); [Grafana Alerting](https://grafana.com/docs/grafana/latest/alerting/). |
| 4. Data | [ClickHouse Playground](https://play.clickhouse.com/); [why ClickHouse is fast](https://clickhouse.com/docs/concepts/why-clickhouse-is-so-fast). |
| 5. Infrastructure change | [Terraform: get started with Google Cloud](https://developer.hashicorp.com/terraform/tutorials/gcp-get-started); read the `plan` output before every `apply`. |
| 6. Workload identity | [Workload Identity Federation for GKE](https://cloud.google.com/kubernetes-engine/docs/concepts/workload-identity); `kubectl auth can-i` on any playground cluster. |
| 7. Person's access | [Privileged Access Manager overview](https://cloud.google.com/iam/docs/pam-overview). |
| All | The [CNCF Landscape](https://landscape.cncf.io/) shows the alternatives for every box above. |
