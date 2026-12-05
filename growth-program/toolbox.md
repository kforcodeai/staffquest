# Debugging Toolbox

**The tools used in production debugging, and how to reason with their output.** For each tool:
- **Use when:** the question it answers.
- **Read it:** what in the output matters.
- **Conclude:** what the output proves.
- **Don't conclude:** the wrong inference people often draw from it. Most debugging mistakes are this row.

Scenarios that use these tools are in [failure-field-guide.md](failure-field-guide.md).

## Which tool answers which question

| Question | Start with |
|---|---|
| Is it broken for users, and since when? | Grafana RED dashboard, SLO panel, error logs |
| Which hop is slow or failing? | Traces (Jaeger/Tempo/Cloud Trace), `curl -w`, Envoy access logs |
| Can A reach B? | `nc -vz`, `curl -v`, `dig`, Connectivity Tests, all run **from A** |
| Is the certificate valid? | `openssl s_client` |
| Is this host or container starved? | `top`, `vmstat`, `iostat`, `free`, cgroup files, `kubectl top` |
| Why did the pod restart or never start? | `kubectl describe pod`, `kubectl logs --previous`, `kubectl get events` |
| What is the process doing right now? | Profiler, `strace`, `lsof`, `ss` |
| Why is the database slow? | `pg_stat_activity`, `pg_stat_statements`, `EXPLAIN (ANALYZE, BUFFERS)` |
| Why is Redis full or slow? | `INFO`, `SLOWLOG`, `--bigkeys`, `--latency` |
| How much load can it take? | k6 or Locust, plus the dashboards above |

Two habits apply to every tool. **Run it from where the failure is** (inside the pod, on the node, in that region), not from your laptop. **Compare against a known-good baseline**: a healthy pod, yesterday's graph, the previous version.

---

## Hosts and processes (Linux)

### top / htop

```bash
top            # press 1 for per-CPU, H for threads, M to sort by memory
```

- **Use when:** you need a first look at CPU, memory and load on one host or container.
- **Read it:**
  - `%us` (user) and `%sy` (kernel) CPU.
  - `%wa`: CPU idle while waiting for I/O.
  - `%st` (steal): the hypervisor gave your CPU to someone else.
  - `RES`: resident memory per process.
  - Load average over 1, 5 and 15 minutes.
- **Conclude:** which process uses the CPU or memory, and whether the host is CPU-bound, I/O-bound or losing CPU to steal.
- **Don't conclude:**
  - A high load average means CPU saturation. On Linux, load also counts tasks blocked on disk I/O (D state).
  - Low "free" memory means trouble. The page cache uses spare memory and gives it back.
  - That you are looking at the container's real limit. `top` inside a container usually shows the **host's** CPUs and memory, not the cgroup limit.

### vmstat, iostat, free

```bash
vmstat 1           # r = run queue, b = blocked, si/so = swap, wa, st
iostat -xz 1       # per device: r/s, w/s, await, %util
free -m            # look at "available", not "free"
```

- **Use when:** you need to know whether the bottleneck is CPU, memory, swap or disk.
- **Read it:**
  - `r` consistently above the CPU count means CPU saturation.
  - Non-zero `si`/`so` means the host is swapping.
  - High `await` means slow storage.
  - `available` is memory that can be used without swapping.
- **Conclude:** saturation of a resource on the host.
- **Don't conclude:** that a device is saturated because `%util` is near 100%. On SSDs and network disks, which serve many requests in parallel, 100% `%util` only means "busy at some point in each interval". Look at `await` and queue size.

See Brendan Gregg's [USE method](https://www.brendangregg.com/usemethod.html) (Utilization, Saturation, Errors per resource) and the Netflix Tech Blog article "Linux Performance Analysis in 60,000 Milliseconds".

### cgroup files (inside a container)

```bash
cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory.current   # cgroup v2
cat /sys/fs/cgroup/cpu.max      # "200000 100000" = 2 CPUs of quota per 100 ms period
cat /sys/fs/cgroup/cpu.stat     # nr_throttled, throttled_usec
```

- **Use when:** you need the limits the container actually runs under, and whether it is being throttled.
- **Read it:** `nr_throttled` growing between two reads means CPU throttling. `memory.current` near `memory.max` means close to an OOM kill.
- **Conclude:** the real limits and throttling, regardless of what `top` shows.
- **Don't conclude:** that the container is "using only 40% CPU, so it can't be CPU-bound". A container can be throttled in short bursts while its average looks moderate.

### strace

```bash
strace -f -tt -T -p <pid>        # live syscalls with timestamps and durations
strace -c -f -p <pid>            # summary: which syscalls, how many, how long (Ctrl-C to stop)
```

- **Use when:** a process hangs or is slow, and you need to know what it is waiting on (file, socket, lock, DNS lookup).
- **Read it:** long durations (`<2.003>`) on `connect`, `read`, `futex` or `poll`. Errors such as `ENOENT`, `EACCES`, `ECONNREFUSED`, `EADDRNOTAVAIL`.
- **Conclude:** what the process is waiting for at the operating-system level.
- **Don't conclude:** that the timings are normal. strace slows the traced process down a lot, so use it briefly. A `futex` wait shows *that* a thread waits, not *which* application lock; you need a profiler for that.

### lsof

```bash
lsof -p <pid>             # open files and sockets of a process
lsof -i :8080             # who uses port 8080
lsof +L1                  # deleted files still held open (disk "full" but du disagrees)
```

- **Use when:** you suspect a file-descriptor leak, need to know who holds a port, or `df` and `du` disagree.
- **Read it:** a count of entries growing over time (a leak); entries marked `(deleted)`.
- **Conclude:** which process holds a file, socket or port.
- **Don't conclude:** that the descriptor limit is fine. Compare the count against `ulimit -n` or `/proc/<pid>/limits`.

### dmesg / journalctl -k

```bash
dmesg -T | grep -i -E "oom|killed process"
journalctl -k --since "1 hour ago"
```

- **Use when:** a process died with no log line from itself, which often means the OOM killer.
- **Read it:** `Out of memory: Killed process <pid> (node)`; `memory cgroup out of memory`.
- **Conclude:** the kernel killed it, and when.
- **Don't conclude:** why memory grew. That needs F05 work: heap snapshots and memory trends.

---

## Networking

### curl

```bash
curl -sv https://api.example.com/health
curl -s -o /dev/null -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\n' https://api.example.com/
```

- **Use when:** you want one request with full detail: status, headers, TLS, redirects and timing.
- **Read it:**
  - The `-w` timings are cumulative from the start.
  - DNS slow: `time_namelookup` is high.
  - Network or handshake slow: the gap from `namelookup` to `connect` is large.
  - TLS slow: the gap from `connect` to `appconnect` is large.
  - Server slow: the gap from `appconnect` to `starttransfer` is large.
  - `-v` shows the certificate, the negotiated protocol and every header.
- **Conclude:** for this one request, from this place, where the time went and what came back.
- **Don't conclude:** that it works for the service. Your laptop has a different network path, DNS, identity and egress than the pod. Run it from the pod (`kubectl exec` or `kubectl debug`). One request also says nothing about p99.

### dig / nslookup

```bash
dig api.example.com            # status, ANSWER section, TTL, which server answered
dig +short api.example.com
dig +trace api.example.com     # follow delegation from the root servers
cat /etc/resolv.conf           # in a pod: nameserver, search domains, ndots
```

- **Use when:** a name doesn't resolve, resolves to the wrong address, or resolves slowly.
- **Read it:**
  - `status: NOERROR`: the name resolved.
  - `NXDOMAIN`: the name doesn't exist.
  - `SERVFAIL`: the resolver failed.
  - Also check the TTL in the answer and the query time.
- **Conclude:** what this resolver returns right now.
- **Don't conclude:** that the application sees the same thing. Applications may cache (some runtimes cache DNS for a long time), use different resolvers, or apply search domains (Kubernetes `ndots:5`).

### ss (and netstat)

```bash
ss -ltnp                       # listening TCP sockets and their processes
ss -tanp                       # all TCP connections with state
ss -s                          # summary counts by state
ss -tan state time-wait | wc -l
```

- **Use when:** you need to know whether a process is listening, how many connections exist, what state they are in, and whether connections are piling up.
- **Read it:**
  - A listener on `127.0.0.1` cannot be reached from outside; `0.0.0.0` or `::` can.
  - Many `TIME_WAIT` means many short-lived connections and no keep-alive.
  - Many `CLOSE_WAIT` means your app is not closing sockets (a bug).
  - On a listening socket, `Recv-Q` is the accept queue and `Send-Q` is its maximum.
  - On a connection, a large `Recv-Q` means your app isn't reading; a large `Send-Q` means the peer or network isn't keeping up.
- **Conclude:** socket state on this host or in this network namespace.
- **Don't conclude:** anything about NAT gateway ports. Cloud NAT is outside the host; use Cloud NAT metrics and logs for that.

### nc, ping, traceroute, mtr

```bash
nc -vz db.internal 5432        # can a TCP connection be opened?
mtr -rwc 50 example.com        # path and loss per hop
```

- **Use when:** you need to know whether a TCP port can be reached at all, and where on the path packets are lost.
- **Read it:**
  - `succeeded`: the TCP handshake completed.
  - `Connection refused`: the host was reached, but nothing listens there (or a reject rule).
  - A timeout: the packets were silently dropped, typically by a firewall or NetworkPolicy, or there is no route.
- **Conclude:** whether the port can be reached, and the difference between refused and dropped.
- **Don't conclude:**
  - "Ping fails, so the host is down." ICMP is often blocked.
  - "Ping works, so the service works." It only proves the host replies to ICMP.
  - That a hop is lossy because mtr shows loss on an intermediate router. Routers often deprioritize ICMP; only loss that continues to the final hop matters.

### tcpdump

```bash
tcpdump -i any -nn host 192.0.2.7 and port 5432
tcpdump -i any -nn 'tcp[tcpflags] & (tcp-rst) != 0'     # only resets
tcpdump -i any -nn -w /tmp/cap.pcap port 443             # save for Wireshark
```

- **Use when:** the logs disagree about who closed or reset a connection, packets may never arrive, or you need proof of what went over the wire.
- **Read it:** flags `[S]` SYN, `[S.]` SYN-ACK, `[.]` ACK, `[P.]` data, `[F.]` FIN, `[R]` reset. SYNs repeated with no SYN-ACK mean packets are dropped. A reset straight after a request means the peer rejected the connection or already considered it closed.
- **Conclude:** what actually happened on the wire at this capture point.
- **Don't conclude:** anything about the contents of TLS traffic (it is encrypted), or about what happened at other points on the path. Capture on both sides when you can. Be careful in production: a capture can contain personal data and adds load.

### openssl s_client

```bash
openssl s_client -connect api.example.com:443 -servername api.example.com -showcerts </dev/null
echo | openssl s_client -connect api.example.com:443 -servername api.example.com 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

- **Use when:** you see TLS errors, need a certificate's expiry date, or suspect a chain or hostname mismatch.
- **Read it:** `Verify return code: 0 (ok)`; `notAfter`; subject alternative names (SAN) covering the hostname; the full chain under `-showcerts`.
- **Conclude:** what certificate this endpoint presents for this name (SNI), and whether *this machine's* trust store accepts it.
- **Don't conclude:** that every client will accept it. Clients with older trust stores, pinned certificates or strict mTLS behave differently. And always pass `-servername`, or you may get a different certificate.

---

## Containers and Kubernetes

### kubectl

```bash
kubectl get pods -o wide                         # status, restarts, node, IP
kubectl describe pod <pod>                       # events, Last State, exit code, probes, limits
kubectl logs <pod> -c <container> --previous     # logs of the crashed instance
kubectl get events --sort-by=.lastTimestamp -A
kubectl top pod --containers                     # current CPU and memory (metrics-server)
kubectl get endpointslices -l kubernetes.io/service-name=<svc>   # which pods a Service routes to
kubectl rollout status deploy/<name>; kubectl rollout history deploy/<name>; kubectl rollout undo deploy/<name>
kubectl exec -it <pod> -- sh                     # if the image has a shell
kubectl debug -it <pod> --image=nicolaka/netshoot --target=<container>   # ephemeral debug container
kubectl auth can-i list secrets --as=system:serviceaccount:<ns>:<sa>
```

- **Use when:** a pod is failing, restarting, unready or not receiving traffic, or a rollout misbehaves.
- **Read it:**
  - In `describe`, read **Last State** (reason and exit code: 137 means killed by SIGKILL, usually OOM; 143 means SIGTERM; 1 means an app error).
  - Then **Events** at the bottom, and probe failures.
  - An empty EndpointSlice means the Service's selector matches no ready pods.
- **Conclude:** what Kubernetes did and why: scheduled, pulled, killed, marked unready.
- **Don't conclude:**
  - That events tell the whole story. They expire, about an hour by default.
  - That `kubectl top` gives you limits or throttling. It is a point-in-time sample of usage only.
  - That "Running" means "serving traffic". Check readiness and endpoints.

Practice: [Kubernetes debugging tasks](https://kubernetes.io/docs/tasks/debug/), Killercoda, SadServers Buenos Aires.

### docker / crictl

```bash
docker ps; docker logs <c>; docker stats; docker inspect <c>
docker image history <image>; docker image inspect <image>
crictl ps; crictl logs <id>; crictl inspect <id>     # on a Kubernetes node (containerd)
```

- **Use when:** you are debugging locally with Compose, inspecting an image's layers, user and entrypoint, or working on a node where `kubectl` doesn't help.
- **Read it:** `docker inspect` (`State.OOMKilled`, `RestartCount`, `Config.Env`, mounts); `image history` (layer sizes, what added bulk).
- **Conclude:** the container's actual configuration and state.
- **Don't conclude:** that production behaves the same as local Compose. Resource limits, networking, identity and secrets differ.

### helm and Argo CD

```bash
helm list -A; helm history <release>; helm get values <release> --all
helm template <chart> -f values-prod.yaml | less     # what would be applied
helm diff upgrade <release> <chart> -f values.yaml   # needs the helm-diff plugin
helm rollback <release> <revision>
argocd app diff <app>; argocd app history <app>
```

- **Use when:** you need to know what is actually deployed and from which values, what a change will do before it is applied, or how to roll back.
- **Read it:** the rendered manifests and the diff are the truth. Values files are the input.
- **Conclude:** the difference between desired and live state.
- **Don't conclude:** that the cluster matches git. Someone may have used `kubectl edit`; Argo CD shows this as drift. Also, a Helm rollback doesn't undo database migrations or external side effects.

### istioctl and Envoy

```bash
istioctl proxy-status                                  # are sidecars in sync with the control plane?
istioctl proxy-config routes|clusters|endpoints <pod>  # what this sidecar will actually do
istioctl analyze -A                                    # common misconfigurations
kubectl exec <pod> -c istio-proxy -- pilot-agent request GET stats | grep -E 'upstream_rq_retry|outlier|cx_connect_fail'
```

- **Use when:** traffic is routed unexpectedly, mTLS or authorization fails, or retries and timeouts come from the mesh rather than from your code.
- **Read it:**
  - Envoy access logs include **response flags**: `UH` no healthy upstream, `UF` upstream connection failure, `UO` overflow (circuit breaker), `UT` upstream timeout, `URX` retry limit exceeded, `NR` no route, `UC` upstream connection termination, `DC` downstream connection termination.
  - Also read the per-hop durations in the logs.
- **Conclude:** what the proxy will do for a request, and why it rejected or retried one.
- **Don't conclude:** that the app is at fault because the app's logs show errors. The mesh may have generated the 503 itself; check the response flags.

---

## Observability

### PromQL (Prometheus, Grafana, Cloud Managed Prometheus)

```promql
sum by (service) (rate(http_server_requests_total[5m]))                         # request rate
sum(rate(http_server_requests_total{code=~"5.."}[5m])) / sum(rate(http_server_requests_total[5m]))   # error ratio
histogram_quantile(0.99, sum by (le) (rate(http_server_duration_seconds_bucket[5m])))   # p99
rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])   # throttling ratio
```

(Metric names vary with the instrumentation; check which names your exporter uses.)

- **Use when:** you need trends, rates, ratios, percentiles and alert conditions.
- **Read it:**
  - `rate()` is for counters only.
  - Use a window of at least four scrape intervals.
  - Aggregate with `sum by` *before* `histogram_quantile`, and keep `le`.
- **Conclude:** trends and correlations over time, across all requests.
- **Don't conclude:**
  - That averaging percentiles across pods gives a percentile. It doesn't; aggregate the buckets instead.
  - That a histogram p99 is exact. It is an estimate bounded by the bucket edges; a p99 of "≈500 ms" may only mean "between 250 ms and 1 s".
  - That correlation is cause.
  - That data is fine because a graph is flat. A gap or a flat line may mean the scrape failed.

Practice: [Grafana Play](https://play.grafana.org/); [PromLabs PromQL cheat sheet](https://promlabs.com/promql-cheat-sheet/).

### Grafana dashboards and alerts

- **Use when:** you need the shared view during an incident, or you are designing alerts.
- **Read it:** start at the service's RED panel (rate, errors, duration), then dependencies, then USE panels for resources. Always check the time range and that panels use the same one.
- **Conclude:** what the dashboard author decided to show.
- **Don't conclude:** that "nothing on the dashboard" means nothing is wrong. Dashboards show what someone anticipated. Use Explore to query raw metrics, logs and traces for what nobody anticipated.

### Traces (Jaeger, Tempo, Cloud Trace)

- **Use when:** you want to know where the time goes in one request, which downstream call failed, or whether calls fan out or repeat.
- **Read it:** the span waterfall. Look for the longest span, gaps between spans (time not instrumented, such as waiting for a pool or the event loop), repeated child spans (retries, N+1 queries), and error tags.
- **Conclude:** the structure and timing of the sampled requests.
- **Don't conclude:**
  - That a request didn't happen because there is no trace. Most systems sample, and broken context propagation splits traces.
  - That one trace is typical. Compare several slow traces with several fast ones.

### Logs (Cloud Logging, OpenSearch, Loki)

```text
# Cloud Logging query example
resource.type="k8s_container"
resource.labels.namespace_name="checkout"
severity>=ERROR
jsonPayload.request_id="abc123"
```

- **Use when:** you need the exact error message, the details of one request or tenant, or rare events.
- **Read it:** filter by request or trace ID, then by time. Group by error message to find the dominant error.
- **Conclude:** what the code chose to log.
- **Don't conclude:**
  - That the error count is the error rate. You need the denominator, which comes from metrics.
  - That the first error you see is the cause. It is often a downstream symptom; sort by time and find the *earliest* anomaly.

---

## Data stores

### Postgres (psql)

```sql
-- What is running now, and for how long
SELECT pid, application_name, state, wait_event_type, wait_event,
       now() - xact_start AS xact_age, left(query, 80)
FROM pg_stat_activity WHERE state <> 'idle' ORDER BY xact_age DESC NULLS LAST;

-- Who blocks whom
SELECT pid, pg_blocking_pids(pid) AS blocked_by, left(query, 80)
FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;

-- Most expensive queries overall (needs the pg_stat_statements extension)
SELECT calls, round(total_exec_time) AS total_ms, round(mean_exec_time, 1) AS mean_ms, left(query, 80)
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

EXPLAIN (ANALYZE, BUFFERS) SELECT ...;
```

- **Use when:** the database is slow, connections are exhausted, or something is stuck on locks.
- **Read it:**
  - `wait_event_type`: `Lock` (blocked), `IO` (disk), `Client` (waiting on the app: idle in transaction).
  - In `EXPLAIN ANALYZE`: estimated rows versus actual rows (a big mismatch means bad statistics), `Seq Scan` on large tables, and `Buffers: shared read` (from disk) versus `hit` (from cache).
- **Conclude:** which queries cost the most in total, which sessions block, and how a query was actually executed.
- **Don't conclude:**
  - That `EXPLAIN` without `ANALYZE` shows reality. It shows estimates.
  - That `EXPLAIN ANALYZE` is harmless. It **runs** the query; wrap writes in `BEGIN; … ROLLBACK;`.
  - That a fast query in staging means fast in production. Data volume and distribution change the plan.

Practice: [Use the Index, Luke](https://use-the-index-luke.com/), [explain.dalibo.com](https://explain.dalibo.com/) for visualizing plans, SadServers Manhattan and Helsingør.

### Redis / Valkey (redis-cli)

```bash
redis-cli INFO memory        # used_memory, used_memory_rss, mem_fragmentation_ratio, maxmemory, maxmemory_policy
redis-cli INFO stats         # evicted_keys, expired_keys, keyspace_hits/misses, instantaneous_ops_per_sec
redis-cli INFO clients       # connected_clients, blocked_clients
redis-cli INFO keyspace      # keys and keys-with-expiry per database
redis-cli SLOWLOG GET 10
redis-cli --bigkeys          # largest key per type (by element count or string length)
redis-cli --memkeys          # largest keys by memory
redis-cli --latency          # round-trip latency from this client
redis-cli MEMORY USAGE <key>
redis-cli CLIENT LIST        # per-client: idle, omem (output buffer), cmd
```

- **Use when:** Redis is out of memory, slow, refusing connections, or the hit ratio dropped.
- **Read it:**
  - `used_memory` near `maxmemory`.
  - `mem_fragmentation_ratio` well above 1.5 (fragmentation). Below 1 means swapping.
  - `evicted_keys` rising.
  - `keys` much greater than `expires` in `INFO keyspace` (keys without TTL).
  - Large `omem` for a client (a slow subscriber or replica).
- **Conclude:** how memory is used and how it is evicted, which commands are slow, and which keys are big.
- **Don't conclude:**
  - That network or queueing time is fine. `SLOWLOG` measures execution time only.
  - That `--bigkeys` found the biggest key in bytes. It ranks collections by element count; use `--memkeys` or `MEMORY USAGE` for bytes.
  - That `MONITOR` is safe to leave running. It is expensive; use it for seconds only.
  - That `KEYS *` is a harmless way to look. It blocks Redis; use `SCAN`.

Reference: [Redis latency diagnosis](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/), [memory optimization](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/).

### Kafka and Pub/Sub

```bash
kafka-consumer-groups.sh --bootstrap-server <b> --describe --group <g>   # LAG per partition, consumer per partition
gcloud pubsub subscriptions describe <sub>     # ack deadline, dead-letter policy, ordering
```

Pub/Sub metrics: `subscription/num_undelivered_messages`, `subscription/oldest_unacked_message_age`, `subscription/dead_letter_message_count`.

- **Use when:** messages are delayed, duplicated, stuck or out of order.
- **Read it:** lag concentrated on one partition means a hot key or a stuck consumer. Lag on all partitions means not enough consumer capacity. A growing oldest-message age means you are falling behind.
- **Conclude:** where the backlog is and whether consumers keep up.
- **Don't conclude:** that low lag means healthy processing. Consumers may acknowledge before the work is done, or send failures to a dead-letter queue nobody watches.

---

## Cloud (GCP-first)

| Tool | Use when | Don't conclude |
|---|---|---|
| `gcloud logging read '<filter>' --limit 50` | Query logs from the terminal or a script | That this is every log line; retention and exclusion filters may drop some |
| `gcloud compute backend-services get-health <name> --global` | Load balancer returns 502 or 503 | That the pods are fine because health is green; the health check path may be too shallow |
| Cloud NAT metrics and logs (`dropped_sent_packets_count`, `allocated_ports`; enable error logging) | Outbound calls fail from some nodes | That no drops means no NAT issue; logging may be off |
| Connectivity Tests (Network Intelligence Center) | You need a definitive allowed or blocked answer between two endpoints from config | That the app works; it analyses configuration, not the app |
| Policy Troubleshooter / `gcloud projects get-iam-policy` | Permission denied | That a role is granted because it shows in the console at some level; check the resource and the binding conditions |
| Cloud Monitoring / Managed Prometheus | Platform metrics (Cloud SQL, Memorystore, Pub/Sub, load balancer) | That managed means healthy; read the service's own metrics |
| `terraform plan` | Before any infrastructure change; to detect drift | That apply will succeed; the plan doesn't check quotas or every API constraint |

AWS and Azure equivalents are in [glossary.md](glossary.md).

---

## Load and profiling

### k6 and Locust

```bash
k6 run script.js       # use the constant-arrival-rate executor to test at a fixed request rate
locust -f locustfile.py --headless -u 200 -r 20 -t 10m --host https://staging.example.com
```

- **Use when:** you need capacity numbers, the first bottleneck, or to reproduce load-dependent bugs (F02, F10, F23).
- **Read it:** throughput versus latency as load rises. The knee in the latency curve is your practical capacity. Watch the dashboards for which resource saturates first.
- **Conclude:** capacity **for this test's traffic shape**, against this environment.
- **Don't conclude:**
  - Production capacity from a test that has a different request mix, data size, cache warmth or dependencies.
  - That latency is fine from a closed-model test. In a test where each virtual user waits for a response before sending the next one, a slow system receives *less* load, which hides queueing (coordinated omission). Prefer arrival-rate (open model) tests for latency SLOs.

### Profilers

| Runtime | CPU | Memory |
|---|---|---|
| Node.js | `node --cpu-prof`, Chrome DevTools via `--inspect`, Clinic.js (`doctor`, `flame`, `bubbleprof`), 0x | `--heapsnapshot-signal=SIGUSR2`, compare two heap snapshots in DevTools, `--heap-prof` |
| Go | `pprof` (`/debug/pprof/profile`) | `pprof` heap |
| Java/Kotlin | async-profiler, JFR | heap dumps, JFR |
| Python | py-spy | memray, tracemalloc |

- **Use when:** CPU is high, the event loop is blocked, or memory keeps growing, and you need to know *which code*.
- **Read it:** in a flame graph, width is time; look for wide plateaus. For memory, compare two snapshots and look at what grew and what retains it.
- **Conclude:** where time and memory go in this process during the sampled window.
- **Don't conclude:** that the problem isn't present because a short sample missed an intermittent spike. Profile during the problem. Leaving a heavy profiler attached in production also changes the behavior.

Reference: [Node.js diagnostics guides](https://nodejs.org/en/learn/diagnostics/memory), [Clinic.js](https://clinicjs.org/).

---

## Practicing the tools

- **[SadServers](https://sadservers.com/scenarios):** a real Linux server with one problem, timed. Covers files, disk, processes, networking, TLS, Postgres, Docker and Kubernetes.
- **[iximiuz Labs](https://labs.iximiuz.com/):** containers, networking and Kubernetes playgrounds and challenges.
- **[Killercoda](https://killercoda.com/):** Kubernetes and Linux scenarios in the browser.
- **The OpenTelemetry demo:** every failure flag in [failure-field-guide.md](failure-field-guide.md) is practice for metrics, traces and logs together.
- **[Julia Evans' zines](https://wizardzines.com/):** short illustrated explanations of networking, Linux, DNS and debugging. Good for juniors.
