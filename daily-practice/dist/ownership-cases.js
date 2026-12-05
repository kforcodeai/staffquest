/* Additional cases adapted from the preserved StaffQuest draft. */
(function (root) {
  'use strict';
  root.SQ_DECISIONS.push(...[
    {
      "id": "payday",
      "week": 1,
      "track": "Initial response and hypothesis testing",
      "title": "Payday page at 09:02",
      "artifact": "Incident handoff",
      "brief": "Order submission errors rise during payroll morning. Support is receiving tickets. You are incident lead for the first ten minutes. Finance needs orders to be settled by 10:00.",
      "question": "Which change would you make in the first ten minutes, and what is your next update to Finance and Support?",
      "facts": [
        "Customer and release timeline — 09:00: v42 reaches 25% of traffic. 09:02: order submissions exceed a 300 ms deadline for 14% of v42 traffic and 1% of v41. Browse is steady. Aggregate RPS is flat.",
        "One slow trace and pool metrics — v42 span: 240 ms waiting for a database connection, 18 ms executing SQL. v41 waits have risen slightly too. The migration ledger shows no schema change."
      ],
      "options": [
        "Route traffic back to v41 and verify order completion.",
        "Disable the new enrichment step with its flag and leave v42 running.",
        "Protect order submission by shedding background reporting traffic."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Route traffic back to v41 and verify order completion.",
          "Routing back is quick with compatible schemas and gives a clean release comparison. Expect old pods and connection pools to need time to recover. Check order creation and settlement, including requests that timed out after committing."
        ],
        [
          "Disable the new enrichment step with its flag and leave v42 running.",
          "The flag is the smaller change if the enrichment call actually uses the saturated pool and the flag takes effect promptly. Inspect a paired trace and confirm the degraded response meets the product contract."
        ],
        [
          "Protect order submission by shedding background reporting traffic.",
          "Shedding reporting buys time if workloads share the pool and reporting is deferrable. It adds a backlog and can hide v42’s remaining regression. Assign a backlog owner and cap replay."
        ],
        [
          "What a reviewer looks for",
          "Identify the exposed cohort, name an observation that separates pool wait from slow SQL, and give Support the impact and next update time. Measure recovery on successful orders and unresolved outcomes."
        ]
      ],
      "interview": "Walk through the evidence that distinguishes pool waits, a code change and downstream SQL. What changes if rollback is unsafe?",
      "source": [
        "Effective troubleshooting",
        "https://sre.google/sre-book/effective-troubleshooting/"
      ],
      "variant": {
        "question": "You learn that v42 wrote a new order status v41 cannot read. Fifteen minutes remain until the settlement cutoff. Give an updated mitigation and a two-sentence customer-impact update.",
        "review": [
          [
            "Reason through the new constraint",
            "Explain how mixed-version reads change rollback safety. A scoped kill switch or pausing the affected write path can protect correctness while a reader fix rolls out. Keep reconciliation and the settlement deadline in your next update."
          ]
        ]
      }
    },
    {
      "id": "pod-capacity",
      "week": 12,
      "track": "Bottleneck identification and quantitative reasoning",
      "title": "More pods, slower checkout",
      "artifact": "Capacity recommendation",
      "brief": "Traffic will double tomorrow. The product target is p99 below 400 ms. The platform team offers more pods. The database team has a four-hour window for a scoped change.",
      "question": "What do you change before tomorrow’s event, and what finding would reverse that choice?",
      "facts": [
        "Controlled load-test results — At 400 requests/s, 8 pods deliver p99 360 ms. At 600 requests/s, 12 pods deliver p99 790 ms. Pool acquire p99 grows from 30 to 440 ms. The same high-volume query rose from 8 to 22 ms.",
        "Resource and dependency budget — 12 pods × 20 pool slots = 240 configured connections. The managed database allows 250, of which 30 are reserved. App CPU averages 42%, and DB CPU is 79% with sustained I/O waits."
      ],
      "options": [
        "Reduce pool sizes and add bounded admission control.",
        "Tune the measured query, then rerun the load test.",
        "Buy database headroom for the event and schedule follow-up tuning."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Reduce pool sizes and add bounded admission control.",
          "A total pool cap below 220 protects the database and an admission bound protects latency under overload. The product needs a priority and error contract for rejected requests. This alone may fail the doubled demand target."
        ],
        [
          "Tune the measured query, then rerun the load test.",
          "Query tuning can free connections faster and lower unit cost. Reproduce on realistic cardinality, measure actual rows and I/O, and account for the write cost of an index. Cap application concurrency while validating."
        ],
        [
          "Buy database headroom for the event and schedule follow-up tuning.",
          "Scaling the database may be reasonable before a fixed event if it can be completed and verified inside the window. Check restart/failover impact, quota and cost. Retain admission limits because capacity still has a ceiling."
        ],
        [
          "What a reviewer looks for",
          "Account for all pools, state the limiting resource, and propose a load test with p99, errors, throughput and database saturation at the target arrival rate."
        ]
      ],
      "interview": "Estimate the size of the connection budget and design an experiment to determine where saturation starts.",
      "source": [
        "Addressing cascading failures",
        "https://sre.google/sre-book/addressing-cascading-failures/"
      ],
      "variant": {
        "question": "A trace shows the extra wait is confined to one tenant’s bulk import. Product can delay imports for an hour, and interactive requests need the same database. Revisit your plan.",
        "review": [
          [
            "Reason through the new constraint",
            "Per-tenant admission or a separate worker pool reduces the blast radius if the database still has headroom. Measure shared impact and import age. Document how and when deferred work catches up."
          ]
        ]
      }
    },
    {
      "id": "tenant-identity",
      "week": 17,
      "track": "Tenant isolation and incident leadership",
      "title": "One export looks like another tenant’s",
      "artifact": "Incident update and isolation remediation",
      "brief": "Support receives a credible report that an export included another tenant’s row after an identity change. Exports can be paused. Customers still need read access to their own records.",
      "question": "How do you contain the possible exposure, scope it and keep legitimate checkout and reads available?",
      "facts": [
        "Release and authorization boundary — The latest worker moved to a workload identity scoped to the shared export bucket. API authorization logs show tenant checks at submission. Worker logs show lookup by export ID only for the changed cohort.",
        "Evidence available — Read-only audit logs retain object access and job IDs. The restored worker still needs access to objects it owns. Support has exactly one report so far."
      ],
      "options": [
        "Pause affected exports, preserve evidence, and bring in the incident/privacy owners.",
        "Revert the worker and quarantine generated outputs before resuming gradually.",
        "Disable shared access to the export objects while leaving unrelated features serving."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Pause affected exports, preserve evidence, and bring in the incident/privacy owners.",
          "Pausing is fast, limits new affected outputs and preserves other product flows. Establish how existing artifacts can still be accessed and coordinate handling and communications with designated owners."
        ],
        [
          "Revert the worker and quarantine generated outputs before resuming gradually.",
          "Reverting can restore a known guard if behavior and job schemas are compatible. Quarantine already-generated artifacts separately. Verify tenancy through end-to-end cross-tenant regression cases with synthetic identities."
        ],
        [
          "Disable shared access to the export objects while leaving unrelated features serving.",
          "Object access revocation can stop ongoing exposure if links and policies are the active path. Confirm cached access, signed URL behavior and impact on unrelated operations. Record every policy change for recovery."
        ],
        [
          "What a reviewer looks for",
          "Establish what was observed, the possible exposure window, who owns incident decisions and how to preserve auditability. Add defense-in-depth checks across submission, worker and download."
        ]
      ],
      "interview": "Explain the boundary between application authorization, worker identity and object access. How would you demonstrate that containment worked?",
      "source": [
        "Least privilege in Google Cloud",
        "https://docs.cloud.google.com/architecture/framework/security/implement-least-privilege"
      ],
      "variant": {
        "question": "Two workload versions are using the same role during rotation. A broad revocation would halt order reconciliation. Explain a scoped route forward.",
        "review": [
          [
            "Reason through the new constraint",
            "Isolate the export role or route, confirm how long already-issued credentials remain usable, and coordinate revocation by workload. Protect reconciliation with separate credentials and prove tenancy with synthetic checks."
          ]
        ]
      }
    },
    {
      "id": "analytics",
      "week": 19,
      "track": "Freshness, product value and operating cost",
      "title": "Analytics is slow, checkout pays for it",
      "artifact": "Data architecture decision record",
      "brief": "Large exports share Postgres with checkout. BI requests 60-second freshness. Finance can accept 15 minutes if reports are accurate. The on-call team has four people.",
      "question": "What is the least complex design that protects checkout and delivers the freshness each workflow needs?",
      "facts": [
        "Load and expectations — Checkout p99 rises from 240 to 620 ms during reports. 95% of dashboards are opened once daily. The only sub-minute workflow flags order exceptions, which can query a small indexed projection.",
        "Candidate costs in this exercise — Monthly estimates: scheduled object exports $250, a read replica $800, CDC plus analytical storage $1,900. Estimates exclude on-call, retention and replay."
      ],
      "options": [
        "Move broad reports to scheduled object snapshots and serve exceptions from a small projection.",
        "Route compatible reports to a read replica with explicit freshness limits.",
        "Use CDC into a column store with reconciliation and replay."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Move broad reports to scheduled object snapshots and serve exceptions from a small projection.",
          "Batch isolates bulk reads when sourced and rate-limited correctly. It fits 15-minute freshness with monitored delivery and stable snapshots. The exception view has its own maintenance and failure lag."
        ],
        [
          "Route compatible reports to a read replica with explicit freshness limits.",
          "A replica often needs the fewest query changes. Check replica lag, replication overhead and consistency expectations. It preserves transactional query shape and may still be an expensive analytics engine."
        ],
        [
          "Use CDC into a column store with reconciliation and replay.",
          "CDC can reach tighter freshness and independent analytical capacity. Budget schema evolution, deletion propagation, retention, replay and lineage. Start with a shadow feed and compare reconciled counts."
        ],
        [
          "What a reviewer looks for",
          "Ask which business action needs freshness, quantify cost per useful report or customer, and specify freshness and correctness metrics as separate checks."
        ]
      ],
      "interview": "Explain how you would compare a replica, a batch export and CDC using both product freshness and operational cost.",
      "source": [
        "PostgreSQL logical decoding",
        "https://www.postgresql.org/docs/current/logicaldecoding.html"
      ],
      "variant": {
        "question": "New contractual deletion commitments apply to analytical copies. CDC is already running. Update the design and what you will audit.",
        "review": [
          [
            "Reason through the new constraint",
            "Trace deletes and retention across source, stream, sink, backups and exported artifacts. Verify propagation within the agreed window, and assign owners for replay and historical rebuild so deleted rows are not silently re-created."
          ]
        ]
      }
    },
    {
      "id": "platform-choice",
      "week": 23,
      "track": "Simplicity, leverage and decision reversibility",
      "title": "A platform team of two",
      "artifact": "Constructive design review and ADR",
      "brief": "A six-person product team proposes splitting a service into eight workloads on Kubernetes with a mesh. Next quarter it must ship tenant exports and reduce on-call alerts. You review the plan with the author.",
      "question": "What question do you ask the author first, and what should this team ship next quarter?",
      "facts": [
        "Baseline — The service deploys weekly and the API team owns all changes. 70% of pages relate to dependency timeouts. Export jobs need independent scaling and can run asynchronously.",
        "Costs and constraints — No policy currently requires service-to-service mTLS for this single deployment. Managed container service and queue fit existing skills. The proposed topology needs a new on-call dependency and at least six weeks of platform work."
      ],
      "options": [
        "Keep a modular API and separate the async worker on managed compute.",
        "Adopt managed Kubernetes for the API and worker, with a staged mesh decision.",
        "Make the service boundaries explicit now and trial a single split with a rollback path."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Keep a modular API and separate the async worker on managed compute.",
          "The API/worker split gives independent scaling with little platform work. Define contracts, isolation and managed-service runbooks. Track what requirement would trigger a move later."
        ],
        [
          "Adopt managed Kubernetes for the API and worker, with a staged mesh decision.",
          "Managed Kubernetes can make sense if there is a shared platform that already owns rollout, security, quotas and incident support. List that dependency explicitly and postpone a mesh until a measured need or policy requirement exists."
        ],
        [
          "Make the service boundaries explicit now and trial a single split with a rollback path.",
          "A small vertical slice tests the hard assumptions and creates evidence quickly. Avoid distributing shared business transactions before owning the contracts. Define who will remove the trial path if results are weak."
        ],
        [
          "What a reviewer looks for",
          "Ask the author what customer outcome changes. Compare opportunity cost, incident load, migration risk and reversibility. Offer a testable next step and a review date."
        ]
      ],
      "interview": "Defend a platform choice under a two-person operations budget. Give one fact that would change your answer.",
      "source": [
        "Simplicity in production",
        "https://sre.google/sre-book/simplicity/"
      ],
      "variant": {
        "question": "A second team now needs independent deployments and policy requires authenticated service-to-service traffic. How does the decision change?",
        "review": [
          [
            "Reason through the new constraint",
            "The added team and policy create new requirements. Compare explicit identity/TLS on managed services with a shared platform or mesh. Confirm ownership, migration scope and ways to measure adoption and page burden."
          ]
        ]
      }
    },
    {
      "id": "quarter-plan",
      "week": 23,
      "track": "Prioritization, product judgment and leverage",
      "title": "Pick the quarter’s reliability work",
      "artifact": "One-page roadmap and operator handoff",
      "brief": "You have four engineering weeks. Sales wants premium exports. Support wants fewer duplicate orders. Infra wants a 15% cloud saving. All three are technically feasible.",
      "question": "How do you turn four weeks into a recommendation, with trade-offs the product owner can act on?",
      "facts": [
        "Signals from last month — Duplicate orders: 90 affected out of 180,000 operations, 20 support hours and $9,000 in credits. Exports: estimate $20,000 annual recurring revenue with one pilot customer. Cloud spend: $24,000/month, of which about $3,000 is idle capacity.",
        "Work estimates — Idempotency and reconciliation: 2 weeks. Targeted right-sizing with canary: 1 week. Export preview with quotas and pilot feedback: 2 weeks. The same owner is needed for the first review of each."
      ],
      "options": [
        "Fix duplicate orders, right-size, and spend the remaining week measuring export demand.",
        "Fix duplicates and ship a scoped export preview.",
        "Right-size first and ship the export preview, with a short-term duplicate-order mitigation."
      ],
      "prompts": [
        "State the customer outcome and a constraint you should clarify.",
        "Say what you would do first, what you expect to observe and what finding would change your plan."
      ],
      "review": [
        [
          "Fix duplicate orders, right-size, and spend the remaining week measuring export demand.",
          "This plan addresses observed correctness and gives a reversible cost experiment. Sales may lose timing if the discovery week gives no customer-visible value. Confirm what a discovery deliverable buys and measure realized savings under load."
        ],
        [
          "Fix duplicates and ship a scoped export preview.",
          "This supports correctness and a real customer pilot. Prioritize an export slice, reserve on-call bandwidth, and quantify the delayed savings. The revenue estimate depends on adoption and contract terms."
        ],
        [
          "Right-size first and ship the export preview, with a short-term duplicate-order mitigation.",
          "A bounded mitigation can buy time if it meaningfully reduces duplicate effects while preserving checkout. Quantify the remaining credits and missed SLO, and get an explicit decision from the owner accepting residual risk."
        ],
        [
          "What a reviewer looks for",
          "Compare customer impact, dollars, engineering time, uncertainty and reversibility. Assign owners, measurable baselines, review dates and a runbook or handoff for every shipped change."
        ]
      ],
      "interview": "Tell a truthful story about choosing between product work, reliability and cost. Distinguish measured impact from forecasts.",
      "source": [
        "Operational excellence",
        "https://docs.cloud.google.com/architecture/framework/operational-excellence"
      ],
      "variant": {
        "question": "Credits double after a new client rollout. Sales also signs an export pilot with a cancellation date. Explain what you will sequence, negotiate or split.",
        "review": [
          [
            "Reason through the new constraint",
            "State both time constraints and what changed in the data. Pick a smallest corrective slice and a smallest contract-valid preview, confirm owners and scope with stakeholders, and explicitly defer or gate the remaining work."
          ]
        ]
      }
    }
  ]);
})(globalThis);
