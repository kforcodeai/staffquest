/* Read the graph: dashboard-reading reps. Each round shows simulated panels from a fictional service and asks
   what is happening. The series are generated (deterministic, seeded) to show a real failure shape; the shapes
   and the reasoning are what transfer to real dashboards. One point per minute unless `step` says otherwise. */
(function (root) {
  'use strict';
  // Seeded noise so every learner sees the same curve.
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function series(n, f, noise = 0, seed = 1, digits = 1) {
    const r = rng(seed), p = 10 ** digits;
    return Array.from({length: n}, (_, i) => Math.round((f(i) + (r() - 0.5) * 2 * noise) * p) / p);
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const N = 60;

  root.SQ_SIGNALS = {rounds: [
    {
      id: 'sawtooth', title: 'The sawtooth', service: 'agent-runtime workers · GKE', level: 'Starter', window: 'Last 60 min',
      context: 'Workers run long agent tasks. No deploy in the last 24 h. Users report tasks occasionally restarting from the beginning.',
      charts: [
        {title: 'Memory working set, worker pod', unit: 'MiB', series: [{name: 'worker-7c4f', pts: series(N, i => 310 + ((i + 6) % 19) * 38, 6, 3, 0)}], limit: {value: 1024, label: 'limit 1,024 MiB'}},
        {title: 'Container restarts (cumulative)', unit: '', series: [{name: 'worker-7c4f', pts: Array.from({length: N}, (_, i) => Math.floor((i + 6) / 19) + 11)}], stepped: true}
      ],
      ask: 'What is the most likely explanation?',
      options: ['Normal garbage-collection behaviour: memory always looks like a sawtooth', 'A memory leak: each pod grows until the kernel OOM-kills it at the limit, then restarts', 'Traffic spikes every 19 minutes', 'The node is evicting pods for disk pressure'],
      answer: 1, band: {chart: 0, from: 7, to: 13},
      why: 'Memory climbs steadily to the 1,024 MiB limit, then drops to baseline at exactly the moments the restart counter steps up. A GC sawtooth has small teeth (seconds, a fraction of the heap) and never touches the limit. Here the process is killed and restarted, which also explains tasks starting over.',
      check: 'kubectl describe pod worker-7c4f → Last State: Terminated, Reason: OOMKilled, Exit Code: 137. Then take two heap snapshots a few minutes apart and diff them.',
      misread: '“It is GC, ignore it.” Or raising the limit: a leak with more room just takes longer to crash.',
      shift: 'sawtooth', weeks: [1, 4]
    },
    {
      id: 'deploy-step', title: 'Step after the deploy', service: 'checkout-api · NestJS', level: 'Starter', window: 'Last 60 min',
      context: 'Peak shopping hour. Payments team shipped v2.14.0 at the marker.',
      charts: [
        {title: 'Error rate (5xx)', unit: '%', series: [{name: 'checkout-api', pts: series(N, i => i < 32 ? 0.12 : 4.05, 0, 5, 2).map((v, i) => Math.round((i < 32 ? 0.12 + Math.sin(i) * 0.05 : v + Math.sin(i * 1.7) * 0.35) * 100) / 100)}], limit: {value: 0.5, label: 'SLO 0.5%'}, marks: [{at: 32, label: 'deploy v2.14.0'}]},
        {title: 'Requests per second', unit: 'req/s', series: [{name: 'checkout-api', pts: series(N, i => 1780 + i * 1.2, 25, 8, 0)}]}
      ],
      ask: 'Traffic is steady. What do you do first?',
      options: ['Scale up: the service is overloaded', 'Roll back v2.14.0, then investigate', 'Open the logs and find the root cause before touching anything', 'Wait 10 minutes to see if it settles'],
      answer: 1, band: {chart: 0, from: 31, to: 40},
      why: 'Errors step from ~0.1% to ~4% at the deploy marker while traffic is flat, so load didn’t change and the release did. Rolling back is the fastest reversible mitigation; diagnosis can continue on the rolled-back version. Every minute spent reading logs first is ~2,000 failed requests per minute at this traffic.',
      check: 'Split the error rate by version label (or pod template hash) to confirm only new pods fail, then kubectl rollout undo and watch the same panel recover.',
      misread: 'Scaling up a broken release multiplies the broken pods. Debugging first feels responsible but leaves customers failing.',
      shift: 'friday-deploy', weeks: [5, 16]
    },
    {
      id: 'tail-not-cpu', title: 'Slow, but CPU is idle', service: 'orders-service · Cloud SQL Postgres', level: 'Core', window: 'Last 60 min',
      context: 'A new “send receipt” step shipped yesterday. The email provider has been slow this afternoon.',
      charts: [
        {title: 'Latency', unit: 'ms', series: [{name: 'p50', pts: series(N, i => 85, 6, 11, 0)}, {name: 'p99', pts: series(N, i => i < 22 ? 240 : clamp(240 + (i - 22) * 95, 0, 2400), 30, 12, 0)}]},
        {title: 'CPU utilisation (of request)', unit: '%', series: [{name: 'orders-service', pts: series(N, i => 31, 4, 13, 0)}]}
      ],
      ask: 'p99 climbs to 2.4 s while p50 stays flat and CPU sits at ~30%. What is the most likely bottleneck?',
      options: ['Not enough CPU: add more pods', 'Requests are waiting for a scarce resource, like a connection pool or lock, held by slow work', 'A garbage-collection problem', 'Packet loss on the network'],
      answer: 1, band: {chart: 0, from: 22, to: 59},
      why: 'If CPU were the bottleneck, CPU would be high. A flat p50 with a rising tail means most requests are fine while some wait in a queue. Here the queue is the database pool: requests that send a receipt hold a connection during a slow HTTP call, and everyone else waits for one.',
      check: 'SELECT state, wait_event, count(*) FROM pg_stat_activity GROUP BY 1,2; look for “idle in transaction”. Check pool wait-time metrics and traces for the span that holds the connection.',
      misread: 'Adding pods adds more requests competing for the same database connections, which can make the wait worse.',
      shift: 'pool-starvation', weeks: [9, 12]
    },
    {
      id: 'cache-miss-storm', title: 'Hit ratio falls off a cliff', service: 'catalog-api · Memorystore + Cloud SQL', level: 'Core', window: 'Last 60 min',
      context: 'Memorystore did a planned maintenance failover at the marker. Catalog reads are about 95% cache hits on a normal day.',
      charts: [
        {title: 'Cache hit ratio', unit: '%', series: [{name: 'catalog-api', pts: series(N, i => i < 25 ? 95 : clamp(40 + (i - 25) * 1.1, 0, 82), 1.2, 21, 1)}], marks: [{at: 25, label: 'failover'}]},
        {title: 'Database queries per second', unit: 'q/s', series: [{name: 'Cloud SQL', pts: series(N, i => i < 25 ? 820 : clamp(9300 - (i - 25) * 150, 3000, 9300), 120, 22, 0)}]}
      ],
      ask: 'Why did database load jump 11×?',
      options: ['A traffic surge hit at the same moment', 'The cache came back empty, so misses went straight to the database (a cold-cache stampede)', 'The database became slow, so queries piled up', 'A bad query plan was chosen after a statistics update'],
      answer: 1, band: {chart: 1, from: 25, to: 40},
      why: 'At ~95% hits only 1 in 20 reads reaches the database. When the failover empties the cache, hits fall to ~40%: the miss rate rises 12× (5% → 60%). Database load follows the miss rate, not traffic. The slow climb back is the cache refilling.',
      check: 'redis-cli INFO stats (keyspace_hits, keyspace_misses), INFO server (uptime_in_seconds) and INFO keyspace (key count) to confirm a cold cache.',
      misread: 'Blaming the database. Also: a cache that the database can’t survive losing is a capacity dependency. Plan for cold starts with request coalescing or warm-up.',
      shift: 'cache-cliff', weeks: [10]
    },
    {
      id: 'backlog', title: 'The queue that never drains', service: 'fulfillment-worker · Pub/Sub', level: 'Core', window: 'Last 60 min',
      context: 'Publishers didn’t change. Worker pods are healthy and CPU is low.',
      charts: [
        {title: 'Unacked messages (backlog)', unit: 'msgs', series: [{name: 'orders-fulfilment', pts: series(N, i => i < 20 ? 40 : (i - 20) * 182 + 40, 15, 31, 0)}]},
        {title: 'Message rate', unit: 'msg/s', series: [{name: 'published', pts: series(N, i => 3.1, 0.25, 32, 2)}, {name: 'acked', pts: series(N, i => i < 20 ? 3.1 : 0.05, 0.08, 33, 2).map(v => Math.max(0, v))}]}
      ],
      ask: 'Publish rate is flat; acks dropped to ~0 at minute 20. What is the best next move?',
      options: ['Scale the workers to 3× to drain the backlog', 'Find what is failing to ack: likely one message that always fails and is redelivered (a poison message)', 'Seek the subscription to now to clear the backlog', 'Ask publishers to slow down'],
      answer: 1, band: {chart: 1, from: 20, to: 59},
      why: 'Throughput went to zero while input stayed the same, which is a stuck consumer, not a capacity problem. More workers would pull the same failing message again. Look at redelivery counts and error logs for one message id.',
      check: 'Worker logs grouped by messageId; the subscription’s oldest_unacked_message_age; then attach a dead-letter policy (max delivery attempts) so the bad message is parked and the rest flows.',
      misread: '“Seek to now” acknowledges every message in the backlog. That is irreversible data loss dressed up as a fix.',
      shift: 'poison-message', weeks: [11]
    },
    {
      id: 'retry-amplification', title: 'It recovered. Why is load still 3×?', service: 'llm-gateway · internal', level: 'Advanced', window: 'Last 60 min',
      context: 'The model provider had a 3-minute error spike at the marker. Their status page now says resolved.',
      charts: [
        {title: 'Requests to provider', unit: 'req/s', series: [{name: 'gateway → provider', pts: series(N, i => i < 18 ? 410 : i < 21 ? 900 : 1250, 30, 41, 0)}], marks: [{at: 18, label: 'provider errors'}]},
        {title: 'Provider error rate', unit: '%', series: [{name: 'provider', pts: series(N, i => i < 18 ? 0.4 : i < 21 ? 22 : 14, 1.2, 42, 1).map(v => Math.max(0, v))}]}
      ],
      ask: 'Client traffic didn’t change. What keeps load at 3×?',
      options: ['Organic traffic growth', 'Retries: errors trigger retries, retries add load, load causes errors, a self-sustaining (metastable) loop', 'A DDoS attack', 'The provider’s status page is wrong'],
      answer: 1, band: {chart: 0, from: 18, to: 59},
      why: 'The trigger (a 3-minute blip) has ended, but the system stays degraded: each failed call is retried several times, so offered load stays ~3× and errors stay high enough to keep retries going. This is a metastable failure: removing the trigger doesn’t restore the system; you have to remove the amplifier.',
      check: 'Break down gateway requests by attempt number. Mitigate by cutting the amplifier: disable or cap retries via flag (retry budget), shed low-priority traffic, then restore gradually.',
      misread: 'Waiting for the provider to fix it. The provider is healthy now; your retries are the load.',
      shift: 'retry-storm', weeks: [8, 18]
    },
    {
      id: 'disk-runway', title: 'How long until the disk is full?', service: 'orders-db · Cloud SQL', level: 'Core', window: 'Last 6 h (5-min points)',
      context: 'Storage auto-increase is off for this instance. Write traffic is normal.',
      charts: [{title: 'Disk used', unit: '%', series: [{name: 'orders-db', pts: series(72, i => 62 + i * 0.41, 0.15, 51, 1)}], limit: {value: 100, label: 'full'}, every: 5}],
      ask: 'Usage grows ~5 points per hour and is at 91%. When does the disk fill?',
      options: ['In about 30 minutes', 'In about 2 hours', 'In about 6 hours', 'Never: it will plateau'],
      answer: 1, band: {chart: 0, from: 54, to: 71},
      why: '9 points left at ~5 points per hour is ~1.8 hours. Saying the runway out loud turns “disk is high” into a deadline: it tells everyone how urgent this is and when to escalate. A database that fills its disk stops accepting writes.',
      check: 'Find what is growing (WAL vs table data): SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) FROM pg_replication_slots; then buy time with a reversible step (increase storage) while the owner fixes the cause.',
      misread: 'Treating a linear climb as “high but stable”. Also: Cloud SQL storage can grow but not shrink, so size the emergency increase deliberately.',
      shift: 'wal-slot', weeks: [19, 22]
    },
    {
      id: 'nightly-alert', title: 'The alert that fires every night', service: 'storefront · traffic', level: 'Starter', window: 'Last 3 days (hourly points)',
      context: 'An alert “traffic dropped below 40% of normal” pages on-call at about 02:00 every night. Errors and latency are flat.',
      charts: [
        {title: 'Requests per second', unit: 'req/s', series: [{name: 'storefront', pts: series(72, i => 900 + 700 * Math.sin((i - 8) / 24 * 2 * Math.PI), 40, 61, 0)}], limit: {value: 640, label: 'alert threshold'}, every: 60},
        {title: 'Error rate', unit: '%', series: [{name: 'storefront', pts: series(72, i => 0.2, 0.05, 62, 2)}], every: 60}
      ],
      ask: 'What should happen next?',
      options: ['Investigate the nightly outage', 'Nothing is broken: traffic follows a daily cycle. Fix the alert (alert on errors or SLO burn, or compare with the same hour last week)', 'Add capacity at night', 'Silence the alert permanently and move on'],
      answer: 1, band: {chart: 0, from: 16, to: 22},
      why: 'Traffic falls below the static threshold at the same time every night: that is the daily cycle, while errors stay flat. The alert is the defect. Pages that require no action train people to ignore pages, which is how real incidents get missed.',
      check: 'Review the alert’s history (how often it fired, how often someone acted). Replace it with an SLO burn-rate alert, or a week-over-week comparison if a traffic drop really matters.',
      misread: 'Silencing without replacing. If a traffic drop matters (for example, broken DNS), you still need a signal for it, just a seasonal-aware one.',
      shift: null, weeks: [3, 18]
    },
    {
      id: 'cpu-throttling', title: 'Average CPU is fine, latency isn’t', service: 'search-api · Node.js on GKE', level: 'Advanced', window: 'Last 60 min',
      context: 'limits.cpu is 500m. A dashboard shows average CPU at 45% of the limit, so the team says “it isn’t CPU”.',
      charts: [
        {title: 'Throttled CFS periods', unit: '%', series: [{name: 'search-api', pts: series(N, i => i < 15 ? 4 : 34, 4, 71, 1).map(v => Math.max(0, v))}]},
        {title: 'p99 latency', unit: 'ms', series: [{name: 'search-api', pts: series(N, i => i < 15 ? 180 : 620, 70, 72, 0)}]}
      ],
      ask: 'Average CPU is 45% of the limit. Why is p99 bad?',
      options: ['The averages prove CPU isn’t the issue', 'CFS throttling: bursts use the whole quota early in each 100 ms period, and the container is paused for the rest of it', 'The network is slow', 'Node.js is single-threaded, so latency is always like this'],
      answer: 1, band: {chart: 0, from: 15, to: 59},
      why: 'A CPU limit is enforced per 100 ms period. A request burst can use the 50 ms quota in the first 20 ms, after which the container is paused until the period ends. A per-minute average of 45% hides those pauses; the throttled-periods ratio and the tail latency show them.',
      check: 'cat /sys/fs/cgroup/cpu.stat (nr_periods, nr_throttled, throttled_usec) or container_cpu_cfs_throttled_periods_total. Mitigate by raising or removing the CPU limit (keep the request) through a reviewed rollout.',
      misread: 'Scaling out to many small, throttled pods. Each pod still hits its own quota during bursts.',
      shift: null, weeks: [4, 12]
    },
    {
      id: 'one-bad-pod', title: 'One pod drags the tail', service: 'checkout-api · 6 pods', level: 'Core', window: 'Last 60 min',
      context: 'The service-wide p99 is up 4× since minute 30. Five pods look normal.',
      charts: [{title: 'p99 latency by pod', unit: 'ms', series: [{name: 'median of 5 healthy pods', pts: series(N, i => 140, 12, 81, 0)}, {name: 'checkout-api-7d9f-x2kq', pts: series(N, i => i < 30 ? 150 : 1450, 14, 82, 0).map((v, i) => i < 30 ? v : v + Math.round(Math.sin(i * 1.3) * 110))}]}],
      ask: 'What is the best next step?',
      options: ['Roll back the last release', 'Look at what is different about that one pod (its node, zone, version, neighbours), and take it out of rotation', 'Scale the whole deployment up', 'Raise the latency SLO'],
      answer: 1, band: {chart: 0, from: 30, to: 59},
      why: 'An aggregate hid a per-instance outlier. One pod at 1.4 s, receiving one-sixth of the traffic, is enough to move the service p99. A bad release would affect all pods on the new version. Look for what is unique to this pod: a noisy neighbour, a bad node, or a stuck connection.',
      check: 'kubectl get pod -o wide (node), kubectl top node, kubectl describe node (pressure, events). Mitigate by deleting or cordoning; investigate the node afterwards.',
      misread: 'Treating it as global. Always split latency by instance, zone and version before acting.',
      shift: null, weeks: [3, 5]
    },
    {
      id: 'nat-ports', title: 'Only one partner times out', service: 'checkout-api egress · Cloud NAT', level: 'Advanced', window: 'Last 60 min',
      context: 'Calls to the payments provider time out on connect; calls to other partners are fine. A config change disabled HTTP keep-alive yesterday.',
      charts: [
        {title: 'NAT allocation failures', unit: '/min', series: [{name: 'OUT_OF_RESOURCES drops', pts: series(N, i => i < 24 ? 0 : (i - 24) * 14, 6, 91, 0).map(v => Math.max(0, v))}]},
        {title: 'Connections opened to payments', unit: '/s', series: [{name: 'new connections', pts: series(N, i => i < 24 ? 260 : 520, 25, 92, 0)}]}
      ],
      ask: 'What is running out?',
      options: ['The payments provider’s capacity', 'Source ports on the NAT gateway for that one destination: every request opens a new connection, and closed ones sit in TIME_WAIT', 'DNS resolution', 'Pod CPU'],
      answer: 1, band: {chart: 0, from: 24, to: 59},
      why: 'Cloud NAT allocates each VM a fixed set of source ports (64 by default). Connections to different destinations can share a port, but every connection to the same destination IP and port needs its own, and a closed one waits in TIME_WAIT before reuse. Without keep-alive, every call opens a fresh connection, so churn to one destination exhausts the ports while other destinations are fine.',
      check: 'gcloud compute routers get-nat-mapping-info and the NAT dropped_sent_packets_count metric by reason. Mitigate with keep-alive (pooling) or more min ports per VM / dynamic port allocation.',
      misread: 'Blaming the partner, or scaling pods: pods on the same node share that node’s NAT port allocation.',
      shift: 'nat-ports', weeks: [13, 2]
    },
    {
      id: 'burn-rate', title: 'Page or ticket?', service: 'checkout-api · 99.9% availability SLO (30 days)', level: 'Advanced', window: 'Last 6 h (5-min points)',
      context: 'The error rate has been steady at ~0.4% for six hours. The SLO allows 0.1% errors over 30 days.',
      charts: [{title: 'Error rate', unit: '%', series: [{name: 'checkout-api', pts: series(72, i => 0.4, 0.04, 101, 2)}], limit: {value: 0.1, label: 'SLO budget rate 0.1%'}, every: 5}],
      ask: 'Burn rate is 4× (0.4% ÷ 0.1%). How urgent is this?',
      options: ['Page now: any error rate above the SLO is an emergency', 'Urgent but not a page: at 4× the monthly budget is gone in ~7.5 days, so open a high-priority ticket and fix it this week', 'Ignore it: 99.6% success is fine', 'Roll back the last deploy immediately'],
      answer: 1, band: {chart: 0, from: 0, to: 71},
      why: '30 days ÷ 4 = 7.5 days until the budget is exhausted. Common multi-window burn-rate alerting (from the Google SRE Workbook) pages at ~14.4× over 1 h or ~6× over 6 h, and tickets slower burns. 4× sustained is a real problem with days, not minutes, to fix it, so it belongs in working hours with the right owner.',
      check: 'Group errors by route and cause; check what changed six hours ago; decide whether the fix fits the remaining budget or needs a feature freeze.',
      misread: 'Treating every SLO breach as a page (alert fatigue), or ignoring it until the budget is gone.',
      shift: null, weeks: [18]
    }
  ]};
})(globalThis);
