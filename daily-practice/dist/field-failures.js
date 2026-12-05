(function (root) {
  'use strict';
  // IDs f01–f36 are the existing handbook sections.
  const titles = [
    'HTTP 500, 502, 503 or 504', 'Latency rises while traffic is flat', 'Retry storm and cascading failure',
    'Works locally, fails in production', 'Growing memory: leak or normal?', 'CPU spike or blocked event loop',
    'Errors during each deploy', 'Duplicate operations', 'Success returned with inconsistent data',
    'Database connection exhaustion', 'Slow queries and missing indexes', 'Locks, deadlocks and long transactions',
    'Replication lag', 'Database storage exhaustion', 'Redis out of memory', 'Cache stampede and penetration',
    'Redis hot keys, big keys and slow commands', 'Redis unavailable or failing over', 'Distributed lock failure',
    'DNS resolution failure', 'TLS certificate or handshake failure', 'Connection resets, latency or timeouts',
    'NAT and ephemeral port exhaustion', 'Firewall and network policy', 'Load balancer, ingress or egress failure',
    'CrashLoopBackOff', 'OOMKilled', 'CPU throttling despite low mean CPU', 'Pending or ImagePullBackOff',
    'Queue backlog and consumer lag', 'Poison messages and dead-letter queue', 'Out-of-order events',
    'Job fails halfway through', 'Telemetry cardinality and blind spots', 'Disk full on node or container',
    'Clock skew and time bugs'
  ];
  root.SQ_FIELD_FAILURES = Object.fromEntries(titles.map((title, i) => {
    const id = 'f' + String(i + 1).padStart(2, '0');
    return [id, {title, href: 'guides/failure-field-guide.html#' + id}];
  }));

  Object.assign(root.SQ_FIELD_FAILURES, {
    f37: {
      title: 'Slow startup, failed drain or node loss',
      symptom: 'New pods take 80 seconds to initialize. Status reads fail briefly while an old node drains. Some interrupted writes eventually appear.',
      evidence: 'Compare startup events, image pulling time, readiness and EndpointSlice timestamps, proxy health propagation, in-flight request counts and application shutdown logs. A SIGKILL after the grace window means you need evidence of what was still running. Compare one affected node and route with survivors.',
      action: 'Pause rollout or drain and reserve serving capacity. Stop advertising readiness before closing listeners and pools. Make startup and termination budgets explicit, and test interrupted writes with stable operation IDs. Check status reads and the durable order count after repeated rollouts.',
      prevention: 'Test termination and rescheduling with traffic. Set a disruption budget for voluntary evictions and independent replica placement for node failures. Track startup time and successful in-flight completion.',
    },
    f38: {
      title: 'Green canary with incompatible schema or config',
      symptom: 'Health checks pass but old mobile clients fail to read orders after a field change.',
      evidence: 'Segment real success by version and client cohort. Inspect the schema migration ledger, effective configuration and old/new reads against real-shaped test rows. Reproduce the failing version pair before changing traffic.',
      action: 'Stop exposure. Roll back only after checking that the restored version can read the already-written state. Otherwise isolate the affected write path or roll forward with a compatibility fix. Reconcile affected records, then verify mixed-version reads, queued jobs and customer behavior.',
      prevention: 'Exercise both orders of change, expand before contract, make backfills restartable and conditional, and enforce a reviewed cleanup window.',
    },
    f39: {
      title: 'Application thread pool or database resource saturation',
      symptom: 'The service p99 rose after a release, even though request count remained steady.',
      evidence: 'Split request time into admission, executor wait, pool acquire, execution and response. Compare runnable and blocked thread profiles, DB CPU, I/O and memory pressure, and one fast trace from the same interval. Increasing pool slots while DB saturation rises can move the wait into the database.',
      action: 'Cap the offending workload or revert the change if safe. Measure the exact resource before expanding it. Verify successful throughput, rejection rate, p99 and time spent waiting at the same offered load.',
      prevention: 'Set bounded executor and connection budgets across replicas. Keep an isolation test under mixed workload and instrument wait and active work separately.',
    },
    f40: {
      title: 'Replication, divergence and suspected data corruption',
      symptom: 'A paid order is absent from reporting after failover, or a checksum/reconciliation check fails.',
      evidence: 'Compare known operation IDs, authoritative records, replica receive/apply positions, migration history and validation logs. Check referential, ledger and application invariants against a sample. Distinguish an old view, a bad application write and storage corruption before picking recovery.',
      action: 'Stop affected writes or consumers if they can worsen the divergence. Preserve the relevant snapshots and positions. Verify a restored copy in isolation, compare accepted operations, and plan how to reconcile valid writes since the recovery point before swapping readers or writers.',
      prevention: 'Add invariant checks, retain recoverable points and exercise read-only validation, restore and reconciliation at measured scale. Verify correct customer outcomes before resuming writes.',
    },
    f41: {
      title: 'Stale cache, invalidation and unexpected TTL',
      symptom: 'Price corrections reach the database immediately but one cohort sees the previous price long after the stated freshness bound.',
      evidence: 'Check the stored version and TTL for one controlled key, cache hit/miss, origin version, invalidation event age and the process-local cache. A TTL of -1 on an existing Redis key means no expiry. Test whether a slow reader can repopulate an older value after invalidation.',
      action: 'Stop serving stale price for affected keys and bound origin reads. Keep checkout validation authoritative. Verify both the new price and acceptable origin load from the affected path.',
      prevention: 'Document ownership and freshness by field. Test update/read races, negative entries, TTL refresh on writes and cache outage behavior.',
    },
    f42: {
      title: 'Packet loss and cross-region connectivity',
      symptom: 'Requests between two regions occasionally pause before the first response, while same-region requests remain healthy.',
      evidence: 'Compare protocol-stage timings from the affected source, TCP retransmits or QUIC loss, path/flow logs and gateway limits. Separate repeated connects from slow reads and packet loss from higher RTT. Intermediate-hop ICMP loss alone does not prove loss at the destination.',
      action: 'Shift only the affected route when data locality and write ownership permit it, or cap low-priority cross-region calls. Compare customer behavior, error rate and end-to-end elapsed time before and after.',
      prevention: 'Instrument latency by region pair, set cross-region budgets, verify return paths and test route changes and failback under load.',
    },
    f43: {
      title: 'Secret rotation or suspected data exposure',
      symptom: 'An expected credential change breaks one workload, or a customer reports an export that appears to belong to another tenant.',
      evidence: 'From synthetic identities compare allowed/denied outcomes, effective credential version, access scope and audit metadata. Establish which customers, operation and time window could be affected. Preserve identifiers and evidence only in the approved response system.',
      action: 'Engage the service and security owners. Restrict the affected route or role if required for containment, preserve shared dependencies where safe, and track credentials already issued. Verify both authorized functionality and denial of unrelated identities.',
      prevention: 'Test rotation overlap and revocation, exercise tenant-scoped contracts, and carry a communication and evidence plan in the response runbook.',
    },
    f44: {
      title: 'Analytics is stale while transactions stay healthy',
      symptom: 'The order API succeeds, but new orders are absent from the finance report for 12 minutes.',
      evidence: 'Follow a known order across source, outbox or CDC, broker age, consumer outcome, dead-letter path and the materialized view. Compare event time and processing time. Check whether the measured lag is isolated or global.',
      action: 'Stop or quarantine bad input safely, assign ownership to replay, and publish an accurate freshness status. Bound replay throughput to protect checkout. Reconcile known IDs, counts and totals after restoring freshness.',
      prevention: 'Own separate freshness and correctness indicators, track the oldest unprocessed age, and test schema, deletion and replay together.',
    },
  });
})(globalThis);
