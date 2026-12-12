/* Original, fictional practice packets. No production access. */
window.SQ_OPS_DATA = {
  "nodes": [
    {
      "id": "edge",
      "title": "DNS, TLS & ingress",
      "terms": [
        [
          "DNS",
          "Resolves a name to records, with caches and client-specific resolver paths."
        ],
        [
          "Port",
          "A transport endpoint number, used together with address and protocol."
        ],
        [
          "Ingress",
          "Traffic entering a boundary; Kubernetes Ingress is also an API for inbound HTTP routing."
        ]
      ],
      "mechanism": "A request must resolve a name, reach a listener, establish TLS where used, and match the gateway route. Test each layer from the affected client.",
      "failure": "A public hostname resolves but a route sends traffic to the wrong backend port.",
      "observe": "Compare DNS results, curl connection/TLS timing, response source, gateway route, Service targetPort, and the application listener.",
      "task": "Draw the request path. At each hop write one observation that would separate a failure there from a failure at the next hop.",
      "interview": "Why does an HTTP 503 tell you more than a timeout, and what does it leave uncertain?",
      "source": "https://kubernetes.io/docs/concepts/services-networking/service/"
    },
    {
      "id": "workload",
      "title": "Service, pod & process",
      "terms": [
        [
          "Cluster",
          "The control plane and worker infrastructure that manage workloads."
        ],
        [
          "Pod",
          "A Kubernetes scheduling unit with one or more containers sharing network context."
        ],
        [
          "Service",
          "A stable access abstraction that can select ready pod endpoints."
        ],
        [
          "RSS",
          "Resident set size: memory resident for a process; it overlaps managed heap and differs from container accounting."
        ]
      ],
      "mechanism": "A Deployment reconciles desired replicas. Readiness, Service selection, ports, and actual application behavior determine whether requests succeed.",
      "failure": "Pods are Running, but the Service has no ready endpoints. A stable heap can coexist with high RSS or a container OOM.",
      "observe": "Inspect pod events, readiness, EndpointSlices, listener, resource requests/limits, process memory, and a customer operation.",
      "task": "Explain desired, scheduled, running, ready, and serving as separate claims. Find evidence for each in an authorized development environment.",
      "interview": "When would a restart help, and when would it erase evidence or amplify the incident?",
      "source": "https://nodejs.org/api/process.html#processmemoryusage"
    },
    {
      "id": "mesh",
      "title": "Mesh & service identity",
      "terms": [
        [
          "Istio",
          "A service mesh platform that can manage traffic and workload-to-workload security."
        ],
        [
          "Mesh",
          "A communication layer for traffic policy, identity, and telemetry; deployments vary."
        ],
        [
          "mTLS",
          "Mutual TLS: both peers authenticate the connection using certificates."
        ]
      ],
      "mechanism": "Application clients and effective mesh policy jointly shape deadlines, retries, routing, and identity. Read rendered and active policy before attributing behavior to a mesh.",
      "failure": "An app retries while a proxy also retries; traffic increases during downstream failure.",
      "observe": "Compare the application deadline/retry budget, effective proxy route policy, response flags, workload identity, and a failing trace.",
      "task": "Write the retry multiplication for a three-hop call. Choose a single owner for retries within the end-to-end budget.",
      "interview": "Would you add a mesh to a three-service system? Defend the operational cost and an alternative.",
      "source": "https://istio.io/latest/docs/concepts/traffic-management/"
    },
    {
      "id": "data",
      "title": "Database & Redis",
      "terms": [
        [
          "OLTP",
          "Transactional workloads with frequent bounded reads/writes and correctness requirements."
        ],
        [
          "Redis",
          "An in-memory data server; whether a key is disposable depends on its application contract."
        ],
        [
          "Eviction",
          "Removal under configured memory policy; distinct from TTL expiration."
        ]
      ],
      "mechanism": "A cache, lock, session, and idempotency record have different correctness and retention needs. Bound database connections across all replicas.",
      "failure": "Redis rejects writes at maxmemory while a growing permanent key family has no TTL. Scaling API replicas can also exhaust database connections.",
      "observe": "Compare used_memory, process RSS, maxmemory, eviction policy, key counts/size/TTL samples, origin capacity, and client timeouts. Use bounded sampling.",
      "task": "For one key family, record owner, type, retention, reconstructability, duplicate-risk, and behavior on miss or write rejection.",
      "interview": "Why can a global allkeys eviction policy fix memory pressure while breaking application correctness?",
      "source": "https://redis.io/docs/latest/develop/reference/eviction/"
    },
    {
      "id": "egress",
      "title": "VPC, egress & NAT",
      "terms": [
        [
          "VPC",
          "A cloud virtual network with subnets, routes, and associated controls."
        ],
        [
          "Egress",
          "Traffic leaving a specified boundary."
        ],
        [
          "NAT",
          "Network address translation; applicable outbound paths translate source addresses and ports."
        ]
      ],
      "mechanism": "Outbound requests depend on the source workload, DNS, route, firewall/policy, proxy, NAT where applicable, destination allowlist, TLS, and identity.",
      "failure": "One workload times out while the same hostname succeeds from a laptop.",
      "observe": "Test from the failing source. Compare resolver, route, destination IP, proxy policy, NAT drops/port allocation where applicable, and provider allowlist.",
      "task": "Draw two outbound paths: one private service and one internet provider. Label what is verified and what still needs infrastructure evidence.",
      "interview": "How would you distinguish DNS failure, NAT port pressure, a blocked route, and a provider 429?",
      "source": "https://cloud.google.com/nat/docs/overview"
    },
    {
      "id": "commit",
      "title": "Git & CI checks",
      "terms": [
        [
          "GitHub workflow",
          "An event-triggered automation definition; inspect triggers and required checks."
        ],
        [
          "Jenkins",
          "An automation system whose pipelines may delegate behavior to shared libraries."
        ]
      ],
      "mechanism": "A commit triggers selected checks. A pipeline file is an entry point; shared libraries, branch policy, and the actual run determine what executes.",
      "failure": "A change passes a workflow that never ran the affected test suite.",
      "observe": "Compare changed paths with workflow triggers, required checks, run logs, test reports, and the exact tested commit.",
      "task": "Trace one small change from commit to check result. Name what is checked and what is not checked.",
      "interview": "What does a green CI run prove, and how would you find a coverage gap?",
      "source": "https://docs.github.com/en/actions/about-github-actions/understanding-github-actions"
    },
    {
      "id": "image",
      "title": "Build & registry",
      "terms": [
        [
          "Image",
          "Filesystem layers and runtime metadata used to create a container."
        ],
        [
          "Registry",
          "Stores and distributes container images."
        ],
        [
          "Digest",
          "A content identifier that is more precise than a mutable image tag."
        ]
      ],
      "mechanism": "Build an artifact, test those bytes, publish it to a registry, and preserve identity through deployment. Runtime configuration also affects behavior.",
      "failure": "A tag is moved after staging passes, or an instrumentation preload breaks an older Node runtime.",
      "observe": "Compare commit, build log, digest, installed dependency graph, supported runtime smoke checks, and running imageID.",
      "task": "Create a release record with source revision, artifact digest, config revision, check results, and rollback compatibility.",
      "interview": "Why is rebuilding the same version for production weaker evidence than promoting the tested artifact?",
      "source": "https://docs.docker.com/get-started/docker-concepts/building-images/build-tag-and-publish-an-image/"
    },
    {
      "id": "config",
      "title": "Helm, YAML & secrets",
      "terms": [
        [
          "YAML",
          "A serialization format; syntactic validity does not prove runtime correctness."
        ],
        [
          "Helm",
          "A package/template manager that renders Kubernetes resources from charts and values."
        ],
        [
          "Secret Manager",
          "Stores secret versions with identity-based access; retrieval and rotation behavior depend on integration."
        ]
      ],
      "mechanism": "Values are inputs to chart templates. Rendered manifests and live resources reveal how ports, resources, identity, probes, and secrets are actually applied.",
      "failure": "A secret rotates but a long-lived process keeps the old value; a values field is ignored by the chart.",
      "observe": "Compare values, chart revision, rendered manifests, live deployment, secret version metadata, service-account permission, and process refresh behavior. Keep secret values out of evidence.",
      "task": "Trace a single configuration field and a secret reference from source to process. Mark the unknown integration steps.",
      "interview": "Why does a successful Secret Manager update not prove every pod uses the new credential?",
      "source": "https://helm.sh/docs/chart_template_guide/values_files/"
    },
    {
      "id": "rollout",
      "title": "Rollout & recovery",
      "terms": [
        [
          "Deployment",
          "A Kubernetes controller that manages ReplicaSets and rollout state."
        ],
        [
          "HPA",
          "Horizontal Pod Autoscaler: adjusts target replicas using configured metrics and constraints."
        ],
        [
          "Canary",
          "A controlled exposure of a change, judged against explicit health and correctness signals."
        ]
      ],
      "mechanism": "A release is complete when intended clients work under the new artifact/config. Scaling and rollback must respect downstream capacity and schema compatibility.",
      "failure": "CPU-based autoscaling is green while a dependency is saturated, or rollback restores code that cannot read migrated data.",
      "observe": "Inspect the rollout diff, events, actual endpoints, old/new metrics, request correctness, downstream budgets, and schema compatibility.",
      "task": "Write abort criteria and a recovery plan before one small release. Include old/new version coexistence.",
      "interview": "When is rolling back code unsafe even if it is one command?",
      "source": "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"
    },
    {
      "id": "signals",
      "title": "Metrics, logs & traces",
      "terms": [
        [
          "Metrics",
          "Aggregated numerical signals over time, with bounded label sets."
        ],
        [
          "Trace",
          "Timed operations connected for a sampled request."
        ],
        [
          "Cardinality",
          "The count of distinct label combinations; unbounded values can make metrics costly."
        ]
      ],
      "mechanism": "Correlate a customer symptom with distributions, request identity, critical-path spans, and relevant events. Telemetry itself can fail.",
      "failure": "Average latency hides a slow tenant; a missing instrument makes an empty dashboard look healthy.",
      "observe": "Check p95/p99 and error rates by bounded dimensions, sample traces, compare logs, verify scraping/export, and test a real operation.",
      "task": "Trace one slow request; distinguish observed time from inferred cause and record one telemetry blind spot.",
      "interview": "Why should a user ID generally go into controlled logs/traces rather than a metric label?",
      "source": "https://opentelemetry.io/docs/concepts/signals/"
    },
    {
      "id": "response",
      "title": "Alert & responder",
      "terms": [
        [
          "Grafana",
          "A visualization and alerting interface over configured data sources."
        ],
        [
          "SLO",
          "An objective for a measured service-level indicator over a defined window."
        ],
        [
          "Outage",
          "Loss or degradation of a service capability, defined by customer impact."
        ]
      ],
      "mechanism": "A signal becomes useful when an alert reaches an owner with actionable context, a runbook, and a recovery check.",
      "failure": "An alert fires for CPU alone, pages nobody, or resolves before customer correctness recovers.",
      "observe": "Inspect the rule, evaluation window, data source, label routing, owner, runbook, and a safe test notification path.",
      "task": "Draft an impact update: affected operation/scope, start time, evidence, mitigation owner, next update. Verify the customer operation after recovery.",
      "interview": "How do you reduce noisy pages without hiding a real customer outage?",
      "source": "https://sre.google/workbook/alerting-on-slos/"
    },
    {
      "id": "event",
      "title": "Commit, publish & consume",
      "terms": [
        [
          "Pub/Sub",
          "A messaging service; actual delivery guarantees depend on subscription and client settings."
        ],
        [
          "Acknowledgment",
          "A consumer signal that processing is complete under the subscription contract."
        ],
        [
          "Idempotency",
          "A repeat-operation contract preventing unintended repeated effects under stated conditions."
        ]
      ],
      "mechanism": "A database commit, publish, side effect, and acknowledgment are separate failure boundaries. Transport delivery guarantees do not automatically make business effects exactly once.",
      "failure": "A worker commits a side effect and crashes before acknowledgment, then applies it again on redelivery.",
      "observe": "Compare durable operation ID, transaction boundary, publish result, message/ack history, consumer attempts, and the business ledger.",
      "task": "Draw a crash between each pair of steps. State possible loss/duplicate outcomes and a recovery strategy.",
      "interview": "Why does acknowledging earlier trade duplicate risk for loss risk?",
      "source": "https://cloud.google.com/pubsub/docs/exactly-once-delivery"
    },
    {
      "id": "analytics",
      "title": "Analytics & freshness",
      "terms": [
        [
          "OLAP",
          "Analytical workloads that scan/aggregate many records."
        ],
        [
          "ClickHouse",
          "A column-oriented database commonly used for analytical workloads."
        ],
        [
          "Freshness",
          "The age of source changes that are reflected in the destination view."
        ],
        [
          "DLQ",
          "A dead-letter path for repeatedly failing messages; requires ownership and replay policy."
        ]
      ],
      "mechanism": "Source transactions become events, are transformed by workers, and reach analytical tables on a measurable delay. Freshness and correctness are separate checks.",
      "failure": "APIs succeed while dashboards fall behind due to retries, schema errors, or a poisoned event.",
      "observe": "Compare source update time, oldest unprocessed age, DLQ growth, worker throughput, sink errors, duplicate policy, and reconciled sample records.",
      "task": "Choose one transaction and follow its event to a queryable analytical row. Explain where data can be late, lost, or duplicated.",
      "interview": "How would you rebuild analytics without overloading the transactional database?",
      "source": "https://clickhouse.com/docs/intro"
    }
  ],
  "journeys": [
    {
      "id": "request",
      "title": "A request reaches your service",
      "nodes": [
        "edge",
        "workload",
        "mesh",
        "data",
        "egress"
      ],
      "story": "Follow a customer request in, across dependencies, and out to a provider. Some systems use only a subset of these hops."
    },
    {
      "id": "release",
      "title": "A commit becomes a release",
      "nodes": [
        "commit",
        "image",
        "config",
        "rollout"
      ],
      "story": "Separate source, tested artifact, desired configuration, and observed serving behavior."
    },
    {
      "id": "signal",
      "title": "A symptom reaches a responder",
      "nodes": [
        "signals",
        "response",
        "rollout"
      ],
      "story": "Close the loop from customer impact to evidence, action, and verified recovery."
    },
    {
      "id": "event",
      "title": "A transaction reaches analytics",
      "nodes": [
        "data",
        "event",
        "analytics",
        "signals"
      ],
      "story": "Follow the failure windows between durable state, message delivery, and an analytical result."
    }
  ],
  "cases": [
    {
      "id": "routing",
      "title": "The pods are green. The API is not.",
      "tag": "First response · Kubernetes",
      "week": 6,
      "minutes": 15,
      "brief": "09:42. A new release is live. Synthetic checkout requests return 503. Existing evidence is fictional and fixed: this is a guided decision simulation, with no live commands.",
      "clues": [
        {
          "id": "impact",
          "label": "Customer signal",
          "body": "09:39: 0.2% errors → 09:42: 92% errors. Only checkout is affected. A release changed the Service selector at 09:41."
        },
        {
          "id": "endpoints",
          "label": "Workload and routing",
          "body": "Deployment: desired 3 / ready 3. Pods: app=checkout, version=v2. Service selector: app=checkout-v2. EndpointSlices: zero selected addresses. Direct request from a diagnostic pod to one app pod: HTTP 200."
        },
        {
          "id": "diff",
          "label": "Release diff",
          "body": "Only the Service selector changed: app=checkout → app=checkout-v2. The prior selector matches all intended v2 pods; no other workloads carry app=checkout in this namespace."
        }
      ],
      "stages": [
        {
          "title": "Locate",
          "question": "What is the strongest current explanation?",
          "need": [
            "impact",
            "endpoints"
          ],
          "options": [
            "The process needs more CPU.",
            "The Service selector selects no intended pods.",
            "Public DNS is definitely broken."
          ],
          "correct": 1,
          "why": "Ready pods and a successful direct request locate progress past process startup. The selector/label mismatch explains the empty backend set.",
          "hint": "Compare the selector with the actual pod labels."
        },
        {
          "title": "Mitigate",
          "question": "Which scoped mitigation is justified by the packet?",
          "need": [
            "diff"
          ],
          "options": [
            "Restore the reviewed prior selector for this Service and watch endpoint/traffic recovery.",
            "Restart every pod in the namespace.",
            "Disable readiness checks for the entire cluster."
          ],
          "correct": 0,
          "why": "The diff isolates a routing change. Restore the known intended mapping through the normal change path, then verify; an unrelated broad restart adds disruption.",
          "hint": "Use the smallest reversible change that addresses the observed mismatch."
        },
        {
          "title": "Verify",
          "question": "Which evidence closes the immediate incident?",
          "need": [],
          "options": [
            "kubectl reports Running.",
            "CPU is low again.",
            "Intended ready endpoints appear, and repeated customer checkout checks and error rates recover without cross-service regressions."
          ],
          "correct": 2,
          "why": "Endpoint recovery plus repeated customer behavior and error-window checks demonstrate the intended effect. Keep the cause and follow-up separate.",
          "hint": "Verify the failed operation, not only controller state."
        }
      ],
      "transfer": "A Service now selects the right pods but half the requests fail. How would you investigate targetPort, readiness, mixed versions, and client locality?",
      "interview": "Explain why Running, Ready, reachable by pod IP, and reachable through a Service are separate claims.",
      "source": "https://kubernetes.io/docs/concepts/services-networking/service/"
    },
    {
      "id": "redis",
      "title": "Redis memory rises. Writes fail.",
      "tag": "Memory · state semantics",
      "week": 10,
      "minutes": 20,
      "brief": "14:10. Authentication requests are failing when Redis rejects writes. Decide from this fictional packet. Nothing here runs against a Redis server.",
      "clues": [
        {
          "id": "memory",
          "label": "Memory and policy",
          "body": "used_memory 4.0 GiB (rounded); maxmemory 4 GiB; process RSS 4.6 GiB; policy noeviction. Write errors increase. There is no container OOM event. Redis RSS and used_memory are distinct, overlapping accounting views."
        },
        {
          "id": "keys",
          "label": "Bounded key sample",
          "body": "The new auth:debug:* family grew from 20k to 2M keys. A reviewed sample has TTL=-1. The service owner confirms these are disposable debug records. OAuth sessions and dedupe keys share this instance and are not disposable."
        },
        {
          "id": "origin",
          "label": "Change and capacity",
          "body": "A debug writer shipped 30 minutes ago. A tested feature switch disables only that writer. Origin authentication has little spare capacity; evicting all sessions could trigger a traffic surge. The debug-key cleanup requires a separately reviewed, rate-limited plan."
        }
      ],
      "stages": [
        {
          "title": "Distinguish",
          "question": "What does this evidence support?",
          "need": [
            "memory",
            "keys"
          ],
          "options": [
            "A managed application heap leak is proven.",
            "Every key should be given a one-minute TTL.",
            "Redis logical memory is at its configured ceiling; a growing non-expiring debug family is a supported contributor."
          ],
          "correct": 2,
          "why": "Write rejection under noeviction is not the same event as a container OOM. The family growth and TTL sample support a targeted retention hypothesis; samples do not inventory every key.",
          "hint": "Separate logical memory, RSS, configured ceiling, and key retention."
        },
        {
          "title": "Contain",
          "question": "What is the safest immediate action in this packet?",
          "need": [
            "origin"
          ],
          "options": [
            "FLUSHALL to free memory quickly.",
            "Use the tested switch to stop the confirmed debug writer; coordinate bounded cleanup/headroom and validate auth capacity with the owner.",
            "Set allkeys-lru on the shared instance immediately."
          ],
          "correct": 1,
          "why": "Stop the confirmed source of growth first. Evicting correctness-bearing state or clearing the database can invalidate sessions and overload dependencies. Cleanup and capacity changes need scoped checks.",
          "hint": "Classify which data can be lost before choosing eviction."
        },
        {
          "title": "Verify",
          "question": "What must recovery include?",
          "need": [],
          "options": [
            "Auth operations succeed, Redis write errors fall, logical memory/headroom stabilizes, session/dedupe invariants hold, and origin load stays within budget.",
            "RSS dropped once.",
            "Redis responds to PING."
          ],
          "correct": 0,
          "why": "Recovery includes customer behavior, memory trend, protected state, and dependency load. RSS may not immediately track logical memory changes.",
          "hint": "Watch both correctness and load displacement."
        }
      ],
      "transfer": "Change the packet: used_memory is flat, RSS rises, and the container is OOMKilled. Which additional memory/accounting evidence do you need?",
      "interview": "Design retention for cache, session, lock, and idempotency keys. Which may be evicted, and what is the failure behavior?",
      "source": "https://redis.io/docs/latest/develop/reference/eviction/"
    },
    {
      "id": "egress",
      "title": "Works on my laptop. Fails in the pod.",
      "tag": "Network · egress · NAT",
      "week": 13,
      "minutes": 15,
      "brief": "11:05. One workload cannot call a payment sandbox. Other applications work. Follow the failing source instead of guessing from your laptop.",
      "clues": [
        {
          "id": "protocol",
          "label": "Protocol observations",
          "body": "From the affected pod: DNS resolves the expected provider IP. TCP connection attempts time out before TLS. From a second workload in another egress group: TCP/TLS/HTTP succeed."
        },
        {
          "id": "policy",
          "label": "Effective policy and source",
          "body": "The affected egress group now uses source IP B; provider access policy allows only IP A. A provider-side test log records denies for B. The route exists; NAT port-exhaustion/drop counters show no correlated increase."
        },
        {
          "id": "contract",
          "label": "Operating constraints",
          "body": "Security and the provider owner approve IP B for this sandbox. The egress change is intentional. There is a reviewed allowlist-update procedure and a test from the affected workload."
        }
      ],
      "stages": [
        {
          "title": "Localize",
          "question": "Which next investigation is most useful?",
          "need": [
            "protocol"
          ],
          "options": [
            "Compare effective egress identity/policy and provider allowlists for the failing source.",
            "Rewrite application DNS because a laptop works.",
            "Increase application retries to 100."
          ],
          "correct": 0,
          "why": "Name resolution succeeded, and the failure precedes TLS/HTTP. Compare the source-specific network path and policy; this does not make NAT exhaustion the default diagnosis.",
          "hint": "Which context differs between the two workloads?"
        },
        {
          "title": "Mitigate",
          "question": "Which action follows from the additional evidence?",
          "need": [
            "policy",
            "contract"
          ],
          "options": [
            "Disable all egress filtering.",
            "Restart Redis.",
            "Apply the approved sandbox allowlist update for B, then test from the affected pod context."
          ],
          "correct": 2,
          "why": "The packet supplies a source identity change, a matching provider deny, and an approved correction. Broadly opening access is unnecessary.",
          "hint": "Use the provider deny and the intended network design together."
        },
        {
          "title": "Verify",
          "question": "What proves the path works now?",
          "need": [],
          "options": [
            "Laptop curl succeeds.",
            "TCP, TLS, and an authorized sandbox operation succeed repeatedly from the affected workload, with error rates recovering and policy scope checked.",
            "Only DNS still resolves."
          ],
          "correct": 1,
          "why": "Verification must use the failed client context and reach the intended application operation, while preserving the scoped policy.",
          "hint": "Return to the original failure context."
        }
      ],
      "transfer": "Now allowlists match, but failures correlate with concurrent new connections and NAT drops. What would you measure before adding IPs or changing pooling?",
      "interview": "Describe DNS, route, firewall, proxy, NAT, TLS, and HTTP as distinct failure boundaries.",
      "source": "https://cloud.google.com/nat/docs/overview"
    },
    {
      "id": "duplicate",
      "title": "One event. Two business effects.",
      "tag": "Workers · idempotency",
      "week": 11,
      "minutes": 20,
      "brief": "16:30. A worker records a credit twice for one logical operation after a crash. Diagnose the failure window in this fictional service.",
      "clues": [
        {
          "id": "timeline",
          "label": "Event timeline",
          "body": "operationId=op-42. 16:29:01 worker commits credit. 16:29:02 worker crashes before ack. 16:29:30 message redelivered. New worker commits the credit again. Both ledger rows reference op-42."
        },
        {
          "id": "code",
          "label": "Simplified implementation",
          "body": "applyCredit(operationId);\nrecordProcessed(operationId);\nack();\nThe credit and processed marker use separate writes. There is no unique constraint on operationId in the ledger."
        },
        {
          "id": "requirements",
          "label": "Domain guarantee",
          "body": "Within one tenant, a logical credit operation must apply once. A database transaction can atomically enforce a unique (tenantId, operationId) ledger constraint and the balance update. External providers require their own idempotency/status or reconciliation design."
        }
      ],
      "stages": [
        {
          "title": "Explain",
          "question": "What caused the duplicate in this packet?",
          "need": [
            "timeline",
            "code"
          ],
          "options": [
            "The broker cannot ever redeliver messages.",
            "The business effect committed before durable deduplication/acknowledgment; redelivery repeated the effect.",
            "The worker used too little CPU."
          ],
          "correct": 1,
          "why": "A crash after commit but before ack creates a redelivery window. A separate processed marker does not atomically protect the effect.",
          "hint": "Place the crash between the effect and the marker."
        },
        {
          "title": "Design",
          "question": "What enforces this local domain invariant?",
          "need": [
            "requirements"
          ],
          "options": [
            "Ack before processing every message.",
            "Store a processed flag only in process memory.",
            "Atomically enforce the tenant-scoped operation uniqueness and balance effect in the database transaction; retry/reconcile ambiguous outcomes."
          ],
          "correct": 2,
          "why": "A transactional uniqueness boundary can protect this database effect. Ack timing and a volatile cache cannot create the same guarantee. External effects need additional protocols.",
          "hint": "Enforce the invariant where the protected state changes."
        },
        {
          "title": "Test",
          "question": "Which verification targets the original bug?",
          "need": [],
          "options": [
            "Test concurrent duplicates and crashes around commit/ack; assert one ledger effect and correct balance per tenant operation, including retries after ambiguous completion.",
            "Check that one happy-path message succeeds.",
            "Assert only that the broker console has no backlog."
          ],
          "correct": 0,
          "why": "Exercise the crash and concurrency schedules that break the invariant. Queue emptiness does not prove business correctness.",
          "hint": "Test the exact failure window and a competing consumer."
        }
      ],
      "transfer": "The effect moves to an external payment API. What guarantees does a local transaction lose, and how do provider keys, status checks, and reconciliation help?",
      "interview": "Distinguish at-least-once delivery, deduplication, idempotent business behavior, and exactly-once guarantees.",
      "source": "https://cloud.google.com/pubsub/docs/exactly-once-delivery"
    }
  ]
};

window.SQ_OPS_DATA.cases.push(
  {
    id: 'pool-wait',
    title: 'Queries are fast. Checkout is slow.',
    tag: 'Database · queueing',
    week: 9,
    minutes: 15,
    brief: '09:02. Checkout p99 doubles at flat traffic. The service and database teams are both available for one small intervention before settlement.',
    clues: [
      {id: 'trace', label: 'Request trace and cohort', body: 'Checkout: 244 ms acquire, 18 ms SQL. Other endpoints: 22 ms acquire, 17 ms SQL. The affected routes share a pool with exports.'},
      {id: 'budget', label: 'Connection limits', body: '12 replicas with 20 slots each could open 240 connections. The DB quota is 250 with 30 reserved. Active clients reached 210. CPU and I/O are near their tested ceilings.'},
      {id: 'change', label: 'Change and product deadline', body: 'A new export schedule doubles concurrent exports and holds sessions during downstream upload. Exports may be deferred for 30 minutes. Settlement is due in 20 minutes.'}
    ],
    stages: [
      {title: 'Locate', question: 'Where does the measured latency accumulate?', need: ['trace', 'budget'],
        options: ['The evidence shows a scan needs a new index.', 'Checkout is mostly waiting for a pool slot, and increasing slots might overload a shared database.', 'All of the time is spent in network transfer.'],
        correct: 1, why: 'Acquire wait is measured before SQL execution. Pool limits, dependency capacity and other workloads matter when deciding how to reduce it.',
        hint: 'Distinguish observed execution time from time acquiring a connection.'},
      {title: 'Mitigate', question: 'Which action gives you a useful test and protects settlement?', need: ['change'],
        options: ['Increase all application connections.', 'Temporarily cap or defer exports and record their age, while checking pool wait and checkout success.', 'Fail over the database now.'],
        correct: 1, why: 'Exports can wait. A scoped, reversible limit tests contention and leaves time for settlement. Report backlog age and own replay.',
        hint: 'Match admission and priority to the two different customer deadlines.'},
      {title: 'Verify', question: 'What warrants calling checkout recovered?', need: [],
        options: ['Repeated submissions settle within the target; acquire wait returns to baseline and accepted orders reconcile, with exports inside their deferral budget.', 'The DB CPU graph drops.', 'The oldest export finishes.'],
        correct: 0, why: 'Verify the original customer operation, transactional correctness, and what the mitigation deferred. Later release sessions before uploading.',
        hint: 'Check both the protected path and the cost paid by another path.'}
    ],
    transfer: 'Wait stays high after exports stop. One checkout transaction now waits on an old writer lock. How do your observations and mitigation change?',
    interview: 'Estimate a pool budget for autoscaled services. Explain how you distinguish application queueing, lock waits and slow queries.',
    source: 'https://www.postgresql.org/docs/current/monitoring-stats.html'
  },
  {
    id: 'draining',
    title: 'Every rollout drops in-flight requests.',
    tag: 'Runtime · lifecycle',
    week: 5,
    minutes: 15,
    brief: 'The checkout synthetic passes between deployments. Customers report intermittent errors only during pod replacement.',
    clues: [
      {id: 'timeline', label: 'Replacement timeline', body: '12:00:10 old pod gets SIGTERM and closes its DB pool immediately. 12:00:12 gateway last sends a request to that pod. 12:00:15 new pod serves its first checkout.'},
      {id: 'cohort', label: 'Failure cohort and restart reason', body: 'All failed traces reach terminating v41 pods. No OOM or failed startup probes. Several request IDs have a successful DB commit before the client saw a reset.'},
      {id: 'contract', label: 'Release policy and traffic', body: 'There is tested surge capacity and the previous schema is compatible. Checkout write duration is bounded at 4 s. Endpoints and gateway health can take seconds to update.'}
    ],
    stages: [
      {title: 'Locate', question: 'Which explanation fits both the cohort and timeline?', need: ['timeline', 'cohort'],
        options: ['Termination closes dependencies while traffic and in-flight requests still exist.', 'The new version is being killed for memory usage.', 'The public cert intermittently expires.'],
        correct: 0, why: 'The terminating process closes dependencies before routing converges. A reset also leaves the result potentially ambiguous when a commit happened.',
        hint: 'Put routing, in-flight requests and resource cleanup on one time axis.'},
      {title: 'Mitigate', question: 'How should the next rollout proceed?', need: ['contract'],
        options: ['Blindly retry all checkout POSTs at the gateway.', 'Raise the memory limit.', 'Pause exposure. Rehearse bounded drain with surge capacity: withdraw traffic, finish admitted work and then close dependencies.'],
        correct: 2, why: 'Allow time for routing changes and bounded completion. Start with one replacement and stop if customer or correctness checks regress.',
        hint: 'Account for both routing convergence and the longest admitted operation.'},
      {title: 'Verify', question: 'Which observation is decisive?', need: [],
        options: ['Deployment shows available replicas.', 'A synthetic checkout load spans several replacements, with no dropped operations or duplicate committed effects during replay.', 'The readiness endpoint passes after rollout.'],
        correct: 1, why: 'Load across the change window exercises the known failure. Stable operation IDs and ledger checks resolve ambiguous outcomes.',
        hint: 'Keep traffic running through the failure window and check durable effects.'}
    ],
    transfer: 'Next time the node loses power and never receives SIGTERM. What capacity, client behavior and data guarantees need to handle abrupt loss?',
    interview: 'Walk through startup, readiness, rolling traffic changes and graceful shutdown. Explain which guarantees survive a node disappearing.',
    source: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/'
  },
  {
    id: 'stale-reports',
    title: 'Paid orders vanish from the report.',
    tag: 'Data platform · freshness',
    week: 19,
    minutes: 15,
    brief: 'Finance has a 15-minute freshness commitment. Checkout succeeds. Only the European tax report appears to omit recent orders.',
    clues: [
      {id: 'ids', label: 'Known order and comparable views', body: 'Three known European order IDs exist in OLTP and reached the broker. North American report freshness is 2 min; European freshness is 18 min.'},
      {id: 'sink', label: 'Consumer and dead-letter evidence', body: 'EU report consumer rejects events with the new tax field type. These IDs entered the dead-letter path. Other consumers acknowledged the same source events.'},
      {id: 'replay', label: 'Backlog and write contract', body: 'Replay can be limited per sink. Report storage can merge by operation ID and monotonically increasing event version. Checkout shares no write path with the report.'}
    ],
    stages: [
      {title: 'Locate', question: 'Where should you direct the first investigation?', need: ['ids', 'sink'],
        options: ['Checkout failed to commit these orders.', 'A regional DNS failure is established.', 'The EU report sink rejects an event shape; its dead-letter queue contains missing records.'],
        correct: 2, why: 'The known IDs establish progress through the broker. Scope the failure to the consumer and compare rejected schema versions.',
        hint: 'Find the last place where those exact IDs appear.'},
      {title: 'Mitigate', question: 'How do you recover the missing records?', need: ['replay'],
        options: ['Restore compatible parsing and validate a rate-limited replay of a sample before widening. Report current freshness.', 'Replay all topics without bounds.', 'Add checkout API replicas.'],
        correct: 0, why: 'A bounded replay preserves unrelated paths. Validate both schema handling and merge ordering before broad replay.',
        hint: 'Pick the smallest replay that tests parsing and correctness.'},
      {title: 'Verify', question: 'Which evidence closes the data incident?', need: [],
        options: ['The broker dashboard is green.', 'The consumer’s error count falls to zero.', 'Known IDs and totals reconcile, event versions are correct, and EU freshness is inside its target with no harmful replay backlog.'],
        correct: 2, why: 'Freshness and correctness are independent. A consumer can catch up but still omit or duplicate business facts.',
        hint: 'Check the report that Finance uses, plus the authority and backlog.'}
    ],
    transfer: 'A delete event arrived while the sink was paused. How do you keep replay from resurrecting the deleted record?',
    interview: 'Design freshness and correctness indicators for a streaming financial report with replay and deletions.',
    source: 'https://www.postgresql.org/docs/current/logicaldecoding.html'
  }
);
/* Stage 1 journeys: a workload's identity, a person's access, an infrastructure change. */
window.SQ_OPS_DATA.nodes.push(
  {
    id: 'workload-identity',
    title: 'Service account & Workload Identity',
    terms: [
      ['Kubernetes service account', 'The identity a pod runs as inside the cluster. Kubernetes RBAC decides what it may do to the Kubernetes API, and nothing else.'],
      ['Workload Identity', 'Lets a Kubernetes service account act as a cloud IAM principal, so pods call cloud APIs with short-lived tokens instead of stored keys.'],
      ['Service account key', 'A long-lived credential file. It can leak, it is hard to trace, and it has to be rotated by hand; avoid it.']
    ],
    mechanism: 'A pod runs as a Kubernetes service account in its namespace. Workload Identity Federation for GKE exchanges that identity for a short-lived token of an IAM principal. Cloud APIs then check IAM, not Kubernetes RBAC: the two are separate permission systems.',
    failure: 'After a namespace move or a renamed service account, calls to a cloud API return 403 PERMISSION_DENIED, because the IAM binding still names the old namespace or account. Restarting the pod changes nothing.',
    observe: 'Compare the pod’s serviceAccountName and namespace, the IAM principal or impersonation binding, and the role on the resource. The error usually names the missing permission.',
    task: 'For one service, write the chain: Kubernetes service account → IAM principal → role → resource. Mark each link you could not see yourself and who owns it.',
    interview: 'Why is a 403 from a cloud API after a deploy rarely fixed by a restart, and what would you check first?',
    source: 'https://cloud.google.com/kubernetes-engine/docs/concepts/workload-identity'
  },
  {
    id: 'iam',
    title: 'IAM roles, bindings & policy',
    terms: [
      ['Principal', 'Who is asking: a user, a group, a service account, or a federated identity such as a CI job.'],
      ['Role', 'A named set of permissions, such as roles/storage.objectViewer.'],
      ['Binding', 'Grants a role to a principal on a resource. Grants are inherited down the organisation → folder → project → resource hierarchy.'],
      ['Least privilege', 'The narrowest role on the smallest resource that still lets the work happen.']
    ],
    mechanism: 'Every cloud API call is checked against the allow policies on the resource and on everything above it; deny policies override allow grants. Organisation policies are different: they limit how resources may be configured, such as allowed regions or public IPs.',
    failure: 'A broad grant at folder level gives a service far more than it needs and nobody notices. A narrow grant on the wrong project makes the call fail with 403.',
    observe: 'Check the policy on the resource and its parents, the role’s permissions, and any deny policy. Policy Troubleshooter explains why a principal does or does not have a permission.',
    task: 'Find one IAM binding for a production service. Name the principal, the role, the resource, and the level it is granted at. Is it the narrowest that works?',
    interview: 'How would you review a Terraform change that grants roles/editor to a CI service account?',
    source: 'https://cloud.google.com/iam/docs/overview'
  },
  {
    id: 'pam',
    title: 'SSO, groups & just-in-time access',
    terms: [
      ['SSO', 'One sign-in through the company identity provider. Removing the person there removes every access at once.'],
      ['Standing access', 'Permissions a person holds all the time. Each one is a risk if their account is compromised.'],
      ['Just-in-time access', 'Elevated access requested with a reason, approved, time-limited and audited. GCP Privileged Access Manager, Azure PIM and tools such as Teleport work this way.'],
      ['Break-glass', 'An emergency path around normal approval, with loud alerting and a review afterwards.']
    ],
    mechanism: 'Engineers sign in through SSO and get roles through groups. In production most people hold read-only roles. During an incident they request a time-limited grant with a justification; someone approves it, it expires on its own, and every step is logged.',
    failure: 'The incident needs a write action and nobody who can approve is awake, so someone shares a key. Or a temporary grant was made by hand and never removed.',
    observe: 'Check the grant history: who asked, why, who approved, when it expires, and what the audit log shows was done with it.',
    task: 'Find out how your company grants production write access during an incident: who can request it, who approves, how long it lasts, and where it is logged.',
    interview: 'Why is just-in-time access safer than standing admin rights for on-call engineers, and what does it cost during an incident?',
    source: 'https://cloud.google.com/iam/docs/pam-overview'
  },
  {
    id: 'iac',
    title: 'Terraform plan & apply',
    terms: [
      ['Infrastructure as code', 'Cloud resources declared in reviewed files instead of clicked together in a console.'],
      ['Plan', 'Terraform’s preview of what it will create, change or destroy. Read it before approving.'],
      ['State', 'Terraform’s record of which real resources it manages. Lost or stale state causes surprise replacements.'],
      ['Drift', 'A difference between the code and the real resource, usually from a manual change.'],
      ['OIDC federation', 'CI proves its identity with a short-lived token instead of a stored key.']
    ],
    mechanism: 'A pull request changes Terraform. CI runs plan and posts it for review, policy checks run, and after approval CI applies it as a dedicated service account reached through OIDC federation. Ideally only that pipeline can change production resources.',
    failure: 'Renaming a resource or changing a field that cannot be updated in place shows as “must be replaced” in the plan. Applied without reading, it destroys and recreates a database or a load balancer.',
    observe: 'Read the plan for destroy and replace actions and the attribute that forces them. Compare state with the real resource to find drift before you apply.',
    task: 'Find one recent infrastructure pull request. Who reviewed the plan, which identity applied it, and where would you see the apply in the audit log?',
    interview: 'How do you ship a Terraform change that would replace a production database?',
    source: 'https://developer.hashicorp.com/terraform/cli/commands/plan'
  },
  {
    id: 'audit',
    title: 'Audit logs',
    terms: [
      ['Audit log', 'The cloud provider’s record of who did what, to which resource, and when.'],
      ['Admin Activity log', 'GCP’s always-on audit log of configuration and IAM changes.'],
      ['Data Access log', 'GCP’s audit log of data reads and writes. It is mostly off by default because of volume and cost.']
    ],
    mechanism: 'Calls that change configuration are recorded with the principal that made them, including service accounts and impersonation. Security and incident reviews depend on these records, so they are kept where the people being audited cannot edit them.',
    failure: 'After an incident nobody can say who changed a firewall rule, because the change was made with a shared key. Or data access logging was never enabled for the bucket that leaked.',
    observe: 'Filter by resource and time window, then read the principal, the method and the status. Check the retention period before you need it.',
    task: 'In a non-production project, find the audit entry for one recent change: principal, method, resource and time.',
    interview: 'An IAM binding appeared that nobody remembers adding. How do you find out who added it, and how?',
    source: 'https://cloud.google.com/logging/docs/audit'
  }
);
(function(d) {
  const added = {
    identity: {id: 'identity', title: 'A workload calls a cloud API', nodes: ['workload', 'workload-identity', 'iam', 'data', 'audit'], story: 'Follow the identity a pod carries, from its service account to a role on one resource, and the record the call leaves.'},
    access: {id: 'access', title: 'A person gets production access', nodes: ['response', 'pam', 'iam', 'audit'], story: 'Follow an engineer from an incident to a time-limited grant, what it allows, and the record left after it expires.'},
    infra: {id: 'infra', title: 'A change reaches the cloud itself', nodes: ['commit', 'iac', 'iam', 'audit'], story: 'Follow a Terraform pull request from plan to apply, and the one identity allowed to change production.'}
  };
  const old = Object.fromEntries(d.journeys.map(j => [j.id, j]));
  // Same order as the company map: request, identity, access, application change, infrastructure change, signal, data.
  d.journeys = [old.request, added.identity, added.access, old.release, added.infra, old.signal, old.event];
})(window.SQ_OPS_DATA);
