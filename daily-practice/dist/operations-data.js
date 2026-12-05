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
