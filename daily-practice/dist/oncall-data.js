/* On-call simulator shifts. Fictional company and services; real tools, real failure mechanics.
   Each shift: a page, a terminal with realistic read-only and change commands, hidden clues,
   tempting-but-harmful actions, a debrief and an expert path. Times are simulated minutes. */
(function (root) {
  'use strict';
  root.SQ_ONCALL = {shifts: [
    {
      id: 'friday-deploy',
      title: 'Friday deploy, Friday page',
      day: 'Fri 04 Dec 2026',
      level: 'Starter', sev: 'SEV-2', weeks: [5, 16, 17], par: 10,
      service: 'checkout-api · NestJS on GKE',
      skills: ['kubectl triage', 'Rollback before diagnosis', 'Config is part of the release'],
      impact: {perMinute: 38, unit: 'failed checkouts'},
      page: {at: '17:42', title: 'checkout-api availability SLO burn rate 14.4× (1h window)', body: '5xx and timeouts on POST /checkout. Evening peak traffic. Error budget for the month will be gone in ~2 hours at this rate.'},
      brief: ['You are primary on-call. Secondary is commuting.', 'checkout-api runs 4 replicas in namespace checkout (RollingUpdate, maxSurge 1, maxUnavailable 1).', 'Payments team deployed v2.14.0 at 17:31.'],
      path: ['Browser', 'Ingress', 'checkout-api', 'Redis', 'Postgres'],
      clues: [
        {id: 'change', text: 'A release (v2.14.0) started 11 minutes before the page.'},
        {id: 'crash', text: 'New pods crash-loop; 3 old pods still carry all traffic.'},
        {id: 'exit1', text: 'The new container exits with code 1 two seconds after start: a startup failure.'},
        {id: 'secret', text: 'v2.14.0 requires PAYMENTS_WEBHOOK_SECRET, which the Secret does not contain.'},
        {id: 'capacity', text: 'The stalled rollout removed a pod: the survivors are CPU-saturated at peak.'}
      ],
      starter: ['dash checkout-api', 'kubectl get pods -n checkout', 'kubectl rollout history deployment/checkout-api -n checkout'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash checkout-api', desc: 'Team dashboard: errors, latency, traffic', t: 1, tag: 'signal', clue: 'change',
          out: `checkout-api · last 60 min                         deploy v2.14.0 ▼ 17:31
5xx + timeouts   ▁▁▁▁▁▁▁▁▁▂▅▇█▇█   5.2%   (SLO 0.5%)
p99 latency      ▁▁▁▁▁▁▁▁▁▂▄▆██▇   2.9s   (SLO 800ms)
requests/s       ▅▅▅▆▆▆▇▇▇▇▇▇▇▇▇   1,840  (evening peak)
ready pods       ████████▆▆▆▆▆▆▆   3 / 4`,
          when: {mitigated: `checkout-api · last 60 min           rollback ▼ 17:46
5xx + timeouts   ▁▁▁▂▅▇█▇█▇▃▁▁▁▁   0.08%  (SLO 0.5%)
p99 latency      ▁▁▁▂▄▆██▇▆▂▁▁▁▁   410ms
requests/s       ▆▆▇▇▇▇▇▇▇▇▇▇▇▇▇   1,850
ready pods       ██▆▆▆▆▆▆▆▆▆████   4 / 4`}},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], cmd: 'kubectl get pods -n checkout', desc: 'List pods and their status', t: 1, tag: 'signal', clue: 'crash',
          out: `NAME                           READY   STATUS             RESTARTS      AGE
checkout-api-6c9b7f9d4-8hxqz   1/1     Running            0             3d4h
checkout-api-6c9b7f9d4-kq2lm   1/1     Running            0             3d4h
checkout-api-6c9b7f9d4-w7r5t   1/1     Running            0             3d4h
checkout-api-7d9f8c6b5-x2k4p   0/1     CrashLoopBackOff   6 (41s ago)   11m
checkout-api-7d9f8c6b5-zr8nd   0/1     CrashLoopBackOff   6 (28s ago)   11m`,
          when: {mitigated: `NAME                           READY   STATUS    RESTARTS   AGE
checkout-api-6c9b7f9d4-8hxqz   1/1     Running   0          3d4h
checkout-api-6c9b7f9d4-kq2lm   1/1     Running   0          3d4h
checkout-api-6c9b7f9d4-p4c9j   1/1     Running   0          52s
checkout-api-6c9b7f9d4-w7r5t   1/1     Running   0          3d4h`}, verify: true},
        {id: 'history', keys: ['kubectl', 'rollout', 'history'], cmd: 'kubectl rollout history deployment/checkout-api -n checkout', desc: 'What changed? Deployment revisions', t: 1, tag: 'signal', clue: 'change',
          out: `deployment.apps/checkout-api
REVISION  CHANGE-CAUSE
40        v2.13.1 (cart: coupon rounding)
41        v2.13.2 (payments: retry tweak)
42        v2.14.0 (payments: verify webhook signatures)`},
        {id: 'status', keys: ['kubectl', 'rollout', 'status'], cmd: 'kubectl rollout status deployment/checkout-api -n checkout', desc: 'Is the rollout progressing?', t: 1, tag: 'signal', clue: 'crash',
          out: `Waiting for deployment "checkout-api" rollout to finish: 2 out of 4 new replicas have been updated...
error: deployment "checkout-api" exceeded its progress deadline`,
          when: {mitigated: `deployment "checkout-api" successfully rolled out`}, verify: true},
        {id: 'describe', keys: ['kubectl', 'describe', 'pod'], cmd: 'kubectl describe pod checkout-api-7d9f8c6b5-x2k4p -n checkout', desc: 'Container state, exit codes, events', t: 2, tag: 'signal', clue: 'exit1',
          out: `Name:         checkout-api-7d9f8c6b5-x2k4p
Namespace:    checkout
Containers:
  api:
    Image:          us-docker.pkg.dev/acme-prod/apps/checkout-api:2.14.0
    State:          Waiting
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       Error
      Exit Code:    1
      Started:      Fri, 04 Dec 2026 17:41:02 +0000
      Finished:     Fri, 04 Dec 2026 17:41:04 +0000
    Ready:          False
    Restart Count:  6
    Limits:         cpu: 1, memory: 512Mi
    Environment Variables from:
      checkout-api-config    ConfigMap  Optional: false
      checkout-api-secrets   Secret     Optional: false
Events:
  Type     Reason   Age                From     Message
  Warning  BackOff  31s (x46 over 10m) kubelet  Back-off restarting failed container api`},
        {id: 'logs-prev', keys: ['kubectl', 'logs', 'prev'], cmd: 'kubectl logs checkout-api-7d9f8c6b5-x2k4p -n checkout --previous', desc: 'Logs from the last crashed container', t: 1, tag: 'signal', clue: 'secret',
          out: `[Nest] 1  - 12/05/2026, 5:41:03 PM     LOG [NestFactory] Starting Nest application...
[Nest] 1  - 12/05/2026, 5:41:03 PM     LOG [InstanceLoader] ConfigModule dependencies initialized +12ms
[Nest] 1  - 12/05/2026, 5:41:04 PM   ERROR [ExceptionHandler] Config validation error: "PAYMENTS_WEBHOOK_SECRET" is required
Error: Config validation error: "PAYMENTS_WEBHOOK_SECRET" is required
    at Object.validate (/app/node_modules/@nestjs/config/dist/config.module.js:85:23)`},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs checkout-api-7d9f8c6b5-x2k4p -n checkout', desc: 'Logs from the current container', t: 1, tag: 'signal', clue: 'secret',
          out: `[Nest] 1  - 12/05/2026, 5:42:20 PM     LOG [NestFactory] Starting Nest application...
[Nest] 1  - 12/05/2026, 5:42:21 PM   ERROR [ExceptionHandler] Config validation error: "PAYMENTS_WEBHOOK_SECRET" is required`,
          note: 'When a container keeps restarting, add --previous to read the instance that just died.'},
        {id: 'secret', keys: ['kubectl', 'get', 'secret'], cmd: "kubectl get secret checkout-api-secrets -n checkout -o json | jq '.data | keys'", desc: 'Which keys does the Secret hold?', t: 1, tag: 'signal', clue: 'secret',
          out: `[
  "DATABASE_URL",
  "PAYMENTS_API_KEY",
  "REDIS_URL"
]`},
        {id: 'events', keys: ['kubectl', 'get', 'event'], cmd: 'kubectl get events -n checkout --sort-by=.lastTimestamp', desc: 'Recent cluster events', t: 1, tag: 'signal', clue: 'capacity',
          out: `LAST SEEN   TYPE      REASON              OBJECT                              MESSAGE
11m         Normal    ScalingReplicaSet   deployment/checkout-api             Scaled up replica set checkout-api-7d9f8c6b5 to 1
11m         Normal    ScalingReplicaSet   deployment/checkout-api             Scaled down replica set checkout-api-6c9b7f9d4 to 3 from 4
11m         Normal    ScalingReplicaSet   deployment/checkout-api             Scaled up replica set checkout-api-7d9f8c6b5 to 2 from 1
28s         Warning   BackOff             pod/checkout-api-7d9f8c6b5-zr8nd    Back-off restarting failed container api`},
        {id: 'top', keys: ['kubectl', 'top'], cmd: 'kubectl top pods -n checkout', desc: 'CPU and memory per pod', t: 1, tag: 'signal', clue: 'capacity',
          out: `NAME                           CPU(cores)   MEMORY(bytes)
checkout-api-6c9b7f9d4-8hxqz   962m         301Mi
checkout-api-6c9b7f9d4-kq2lm   948m         296Mi
checkout-api-6c9b7f9d4-w7r5t   971m         310Mi`,
          note: 'CPU limit is 1 core. Three pods at ~96% of their limit are throttled at peak.',
          when: {mitigated: `NAME                           CPU(cores)   MEMORY(bytes)
checkout-api-6c9b7f9d4-8hxqz   702m         298Mi
checkout-api-6c9b7f9d4-kq2lm   689m         295Mi
checkout-api-6c9b7f9d4-p4c9j   655m         241Mi
checkout-api-6c9b7f9d4-w7r5t   711m         306Mi`}},
        {id: 'nodes', keys: ['kubectl', 'get', 'node'], cmd: 'kubectl get nodes', desc: 'Node health', t: 1, tag: 'noise',
          out: `NAME                               STATUS   ROLES    AGE   VERSION
gke-prod-pool-a-7f3c-k2lq          Ready    <none>   12d   v1.31.4-gke.1183000
gke-prod-pool-a-7f3c-m9vd          Ready    <none>   12d   v1.31.4-gke.1183000
gke-prod-pool-a-7f3c-t1zx          Ready    <none>   12d   v1.31.4-gke.1183000`},
        {id: 'undo', keys: ['kubectl', 'rollout', 'undo'], cmd: 'kubectl rollout undo deployment/checkout-api -n checkout', desc: 'Roll back to the previous revision', t: 3, tag: 'fix', sets: ['mitigated'],
          out: `deployment.apps/checkout-api rolled back`,
          note: 'Rollback starts new v2.13.2 pods and removes the crashing ones. Verify with the dashboard or rollout status.'},
        {id: 'delete', keys: ['kubectl', 'delete', 'pod'], cmd: 'kubectl delete pod checkout-api-7d9f8c6b5-x2k4p -n checkout', desc: 'Delete a pod', t: 1, tag: 'risky',
          out: `pod "checkout-api-7d9f8c6b5-x2k4p" deleted`,
          note: 'The ReplicaSet immediately creates a new pod from the same broken template. It will crash in 2 seconds.'},
        {id: 'restart', keys: ['kubectl', 'rollout', 'restart'], cmd: 'kubectl rollout restart deployment/checkout-api -n checkout', desc: 'Restart all pods of a deployment', t: 2, tag: 'risky', harm: true, rate: 1.4,
          out: `deployment.apps/checkout-api restarted`,
          note: 'A restart re-rolls the same v2.14.0 template and is allowed to take down another healthy pod (maxUnavailable: 1). Errors climb.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/checkout-api --replicas=6 -n checkout', desc: 'Change the replica count', t: 2, tag: 'risky', rate: 0.8,
          out: `deployment.apps/checkout-api scaled`,
          note: 'During a stalled rollout, extra replicas are split across both ReplicaSets, so some of the new pods are broken too. It helps a little and hides the cause.'},
        {id: 'patch-secret', keys: ['kubectl', 'secret', 'webhook'], cmd: 'kubectl create secret generic checkout-api-secrets --from-literal=PAYMENTS_WEBHOOK_SECRET=temp123 ...', desc: 'Create or patch a Secret value', t: 3, tag: 'risky', harm: true,
          out: `error: failed to create secret secrets "checkout-api-secrets" already exists`,
          note: 'You do not have the real webhook secret. An invented value would make the new pods start and then reject every genuine payment webhook: a loud failure becomes a silent one.'}
      ],
      cause: {options: [
        'Node memory pressure on the GKE pool is evicting checkout pods.',
        'v2.14.0 requires PAYMENTS_WEBHOOK_SECRET, which was never added to the Secret. New pods exit at startup, the rollout stalls, and 3 pods carry peak traffic.',
        'Redis is unreachable, so readiness probes fail on every pod.',
        'The ingress is routing traffic to the new ReplicaSet before it is ready.'
      ], answer: 1},
      followup: {options: [
        'Run 8 replicas permanently so a stalled rollout never matters.',
        'Ban deploys after 15:00 on Fridays.',
        'Check in CI or a deploy preflight that every config key the new version declares exists in the target environment, and alert when a rollout exceeds its progress deadline.',
        'Remove startup config validation so pods always boot.'
      ], answer: 2, why: 'The failure was a mismatch between code and environment that could have been caught before production. Startup validation did its job by failing loudly. A Friday ban moves the risk around without removing it. Removing validation would turn a crash into silently rejected webhooks.'},
      expert: {
        path: [
          ['dash', 'Confirm customer impact and timing. Errors start 2 minutes after the 17:31 deploy marker.'],
          ['history', 'Ask what changed. Revision 42 (v2.14.0) went out 11 minutes before the page.'],
          ['pods', 'New pods are crash-looping and 3 old pods carry everything. That is enough to act on.'],
          ['undo', 'Mitigate before you diagnose. The previous version was healthy 11 minutes ago, and rollback is cheap and reversible.'],
          ['status', 'Verify the recovery from Kubernetes’ side and on the customer metric.'],
          ['logs-prev', 'Then, calmly: the missing secret explains the crash. Fix forward with the payments team in daylight.']
        ],
        update: '17:49 UTC: Checkout errors resolved. Impact: from 17:33 to 17:46 about 5% of checkout attempts failed or timed out during peak. Cause: release v2.14.0 could not start because of missing configuration, and the stalled rollout reduced capacity. Mitigation: rolled back to v2.13.2 at 17:46, and the error rate is below 0.1%. Next: payments will add the secret and re-release on Monday with a preflight check. No further updates unless the status changes.',
        mechanism: 'A rolling update keeps old pods until new pods become Ready. New pods that never become Ready stall the rollout instead of completing it. But maxUnavailable: 1 had already removed a healthy pod, so 3 pods served peak traffic, hit their CPU limit and timed out. The crash itself was the app doing the right thing by failing fast on missing config.',
        trap: 'Deleting pods, restarting the rollout or inventing a secret all feel like action. The first two recreate the same broken template. The third turns a loud failure into silently rejected payment webhooks.',
        staff: 'Treat configuration as part of the release contract. The app declares the keys it needs, CI checks that the target environment has them, and a rollout that exceeds progressDeadlineSeconds pages someone within minutes, before the SLO burns.',
        interview: 'This is a classic answer to “tell me about an incident you handled.” Walk through impact, what changed, mitigation before diagnosis, verification, then the systemic fix. In a design round, mention progressive delivery and config contracts.'
      }
    },
    {
      id: 'sawtooth',
      title: 'The 40-minute sawtooth',
      level: 'Starter', sev: 'SEV-2', weeks: [1, 4, 5], par: 12,
      service: 'agent-runtime · Node.js workers on GKE',
      skills: ['Exit code 137', 'Leak vs load', 'Cgroup memory limits'],
      impact: {perMinute: 22, unit: 'agent sessions dropped'},
      page: {at: '09:20', title: 'agent-runtime session failure rate 6.2% (SLO 1%): "stream interrupted"', body: 'Users report agent conversations cutting off mid-answer. The failures come in bursts.'},
      brief: ['agent-runtime runs long-lived LLM agent sessions with streaming responses.', '4 replicas in namespace agents, memory limit 1Gi.', 'v3.2.0 shipped yesterday at 14:10.'],
      path: ['Client', 'Gateway', 'agent-runtime', 'Tools', 'LLM provider'],
      clues: [
        {id: 'saw', text: 'Memory climbs steadily to the 1Gi limit, then the pod restarts. CPU is flat.'},
        {id: 'restarts', text: 'Each pod has restarted about 27 times in 19 hours: every ~40 minutes.'},
        {id: 'oom', text: 'Last state: OOMKilled, exit code 137 (128 + SIGKILL). The kernel killed it at the limit.'},
        {id: 'change', text: 'Restarts began after v3.2.0 added a per-session tool-result cache.'},
        {id: 'leak', text: 'The cache is a module-level Map keyed by session and nothing ever deletes from it.'}
      ],
      starter: ['dash agent-runtime', 'kubectl get pods -n agents', 'kubectl describe pod agent-runtime-5f7c9d8b6-fn6tz -n agents'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash agent-runtime', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'saw',
          out: `agent-runtime · last 6h                    deploy v3.2.0 ▼ yesterday 14:10
sessions failed   ▁▁▃▁▁▃▁▁▃▁▁▃▁▁   6.2%    (SLO 1%)
restarts / 10m    ▁▁█▁▁█▁▁█▁▁█▁▁   bursts every ~40 min
memory / pod      ▂▄▆█▂▄▆█▂▄▆█▂▄   sawtooth up to the 1.0Gi limit
cpu / pod         ▃▃▃▃▃▃▃▃▃▃▃▃▃▃   35%
active sessions   ▅▅▅▅▅▅▅▅▅▅▅▅▅▅   ~410, flat`,
          when: {mitigated: `agent-runtime · last 30 min               rollback ▼
sessions failed   ▃▁▁▁▁▁▁▁▁▁▁▁▁▁   0.4%
restarts / 10m    █▁▁▁▁▁▁▁▁▁▁▁▁▁   0 since rollback
memory / pod      ▆▃▃▃▃▃▃▃▃▃▃▃▃▃   flat at 370–400Mi (v3.2.0 grew ~15Mi/min)
cpu / pod         ▃▃▃▃▃▃▃▃▃▃▃▃▃▃   34%`}, verify: true},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], cmd: 'kubectl get pods -n agents', desc: 'List pods', t: 1, tag: 'signal', clue: 'restarts',
          out: `NAME                            READY   STATUS    RESTARTS       AGE
agent-runtime-5f7c9d8b6-2kd9w   1/1     Running   27 (12m ago)   19h
agent-runtime-5f7c9d8b6-9xq4m   1/1     Running   28 (31m ago)   19h
agent-runtime-5f7c9d8b6-fn6tz   1/1     Running   27 (4m ago)    19h
agent-runtime-5f7c9d8b6-s8v2c   1/1     Running   26 (38m ago)   19h`,
          when: {mitigated: `NAME                            READY   STATUS    RESTARTS   AGE
agent-runtime-79b4d6c5f-5lq2n   1/1     Running   0          6m
agent-runtime-79b4d6c5f-8vb7k   1/1     Running   0          6m
agent-runtime-79b4d6c5f-hp3xw   1/1     Running   0          5m
agent-runtime-79b4d6c5f-tz9rd   1/1     Running   0          5m`}, verify: true},
        {id: 'describe', keys: ['kubectl', 'describe', 'pod'], cmd: 'kubectl describe pod agent-runtime-5f7c9d8b6-fn6tz -n agents', desc: 'Container state and last termination', t: 2, tag: 'signal', clue: 'oom',
          out: `Name:         agent-runtime-5f7c9d8b6-fn6tz
Namespace:    agents
Containers:
  runtime:
    Image:          us-docker.pkg.dev/acme-prod/apps/agent-runtime:3.2.0
    State:          Running
      Started:      Sat, 05 Dec 2026 09:14:51 +0000
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
      Started:      Sat, 05 Dec 2026 08:33:07 +0000
      Finished:     Sat, 05 Dec 2026 09:14:49 +0000
    Restart Count:  27
    Limits:
      memory:  1Gi
    Requests:
      cpu:     500m
      memory:  1Gi`},
        {id: 'logs-prev', keys: ['kubectl', 'logs', 'prev'], cmd: 'kubectl logs agent-runtime-5f7c9d8b6-fn6tz -n agents --previous --tail=4', desc: 'Last lines before the crash', t: 1, tag: 'signal', clue: 'leak',
          out: `{"level":"info","msg":"tool call complete","session":"s_8f2a","tool":"search_docs","ms":412}
{"level":"info","msg":"session turn","session":"s_91bc","turn":14,"toolCacheEntries":182344}
{"level":"info","msg":"tool call complete","session":"s_77d0","tool":"run_sql","ms":1290}
{"level":"info","msg":"session turn","session":"s_a03e","turn":3,"toolCacheEntries":182391}`,
          note: 'No error at the end. An OOM kill is SIGKILL: the process gets no chance to log. Notice toolCacheEntries: 182k entries with only ~410 live sessions.'},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs agent-runtime-5f7c9d8b6-fn6tz -n agents --tail=3', desc: 'Current logs', t: 1, tag: 'noise',
          out: `{"level":"info","msg":"session turn","session":"s_c1d2","turn":2,"toolCacheEntries":5120}
{"level":"info","msg":"tool call complete","session":"s_c1d2","tool":"search_docs","ms":388}
{"level":"info","msg":"session turn","session":"s_d7e4","turn":1,"toolCacheEntries":5133}`},
        {id: 'top', keys: ['kubectl', 'top'], cmd: 'kubectl top pods -n agents', desc: 'Memory and CPU now', t: 1, tag: 'signal', clue: 'saw',
          out: `NAME                            CPU(cores)   MEMORY(bytes)
agent-runtime-5f7c9d8b6-2kd9w   171m         612Mi
agent-runtime-5f7c9d8b6-9xq4m   180m         903Mi
agent-runtime-5f7c9d8b6-fn6tz   166m         148Mi
agent-runtime-5f7c9d8b6-s8v2c   175m         1004Mi`,
          when: {mitigated: `NAME                            CPU(cores)   MEMORY(bytes)
agent-runtime-79b4d6c5f-5lq2n   169m         384Mi
agent-runtime-79b4d6c5f-8vb7k   174m         391Mi
agent-runtime-79b4d6c5f-hp3xw   162m         377Mi
agent-runtime-79b4d6c5f-tz9rd   171m         388Mi`}},
        {id: 'history', keys: ['kubectl', 'rollout', 'history'], cmd: 'kubectl rollout history deployment/agent-runtime -n agents', desc: 'Deployment revisions', t: 1, tag: 'signal', clue: 'change',
          out: `deployment.apps/agent-runtime
REVISION  CHANGE-CAUSE
17        v3.1.4 (streaming backpressure fix)
18        v3.2.0 (cache tool results per session)`},
        {id: 'diff', keys: ['git', 'diff'], cmd: 'git diff v3.1.4 v3.2.0 -- src/agent/tools.ts', desc: 'Read the code change', t: 2, tag: 'signal', clue: 'leak',
          out: `@@ src/agent/tools.ts @@
+// Cache tool results so retries within a session don't re-run tools.
+const toolResults = new Map<string, ToolResult>();
+
 export async function runTool(session: Session, call: ToolCall) {
+  const key = \`\${session.id}:\${call.id}\`;
+  const hit = toolResults.get(key);
+  if (hit) return hit;
   const result = await tools[call.name](call.args);
+  toolResults.set(key, result);
   return result;
 }`},
        {id: 'events', keys: ['kubectl', 'get', 'event'], cmd: 'kubectl get events -n agents --sort-by=.lastTimestamp', desc: 'Recent events', t: 1, tag: 'noise',
          out: `LAST SEEN   TYPE      REASON    OBJECT                              MESSAGE
4m          Normal    Pulled    pod/agent-runtime-5f7c9d8b6-fn6tz   Container image already present on machine
4m          Normal    Started   pod/agent-runtime-5f7c9d8b6-fn6tz   Started container runtime`,
          note: 'Container restarts after an OOM kill show up here as ordinary Started events. The reason is in describe.'},
        {id: 'undo', keys: ['kubectl', 'rollout', 'undo'], cmd: 'kubectl rollout undo deployment/agent-runtime -n agents', desc: 'Roll back to the previous revision', t: 3, tag: 'fix', sets: ['mitigated'],
          out: `deployment.apps/agent-runtime rolled back`},
        {id: 'limits', keys: ['kubectl', 'set', 'resources'], cmd: 'kubectl set resources deployment/agent-runtime -n agents --limits=memory=2Gi --requests=memory=2Gi', desc: 'Change memory requests and limits', t: 3, tag: 'partial', sets: ['mitigated', 'partial'],
          out: `deployment.apps/agent-runtime resource requirements updated`,
          note: 'Pods now crash every ~80 minutes instead of ~40, and each needs 2Gi of node memory. That buys time. It is a reasonable stopgap only if rollback is unsafe.'},
        {id: 'restart', keys: ['kubectl', 'rollout', 'restart'], cmd: 'kubectl rollout restart deployment/agent-runtime -n agents', desc: 'Restart all pods', t: 2, tag: 'risky', harm: true, burst: 160,
          out: `deployment.apps/agent-runtime restarted`,
          note: 'This kills ~410 in-flight sessions now to reset a 40-minute timer. It is a snooze button, not a fix.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/agent-runtime --replicas=8 -n agents', desc: 'Change the replica count', t: 2, tag: 'risky', rate: 0.75,
          out: `deployment.apps/agent-runtime scaled`,
          note: 'Spreading sessions across more pods slows each pod’s leak at twice the cost. The memory still grows without bound.'}
      ],
      cause: {options: [
        'CPU throttling stalls the event loop, so the liveness probe kills the pods.',
        'The tool-result cache added in v3.2.0 is a module-level Map that keeps every session’s results forever, so memory grows until the kernel kills the container at its 1Gi limit.',
        'The LLM provider is dropping streaming connections.',
        'The node pool is overcommitted and the kubelet evicts pods under memory pressure.'
      ], answer: 1},
      followup: {options: [
        'Raise the memory limit to 4Gi so the pods never reach it.',
        'Restart the deployment every 30 minutes with a CronJob.',
        'Bound the cache (LRU with max entries and TTL, delete on session end) and add a soak test that fails if heap grows across many simulated sessions.',
        'Silence the restart alert because Kubernetes recovers the pods automatically.'
      ], answer: 2, why: 'Memory that grows with total sessions served rather than concurrent sessions is always a bug. Bigger limits and scheduled restarts make the leak slower or quieter. A bound plus a soak test removes it and keeps it from coming back.'},
      expert: {
        path: [
          ['dash', 'Sawtooth memory with flat CPU and flat traffic points to a leak, not load.'],
          ['describe', 'OOMKilled with exit code 137 means the cgroup limit, not an app error.'],
          ['history', 'The leak began with v3.2.0 yesterday.'],
          ['undo', 'Stop the bleeding. v3.1.4 was stable for weeks.'],
          ['dash', 'Verify that memory is flat and restarts have stopped.'],
          ['diff', 'Find the unbounded Map, then fix forward with an LRU and a soak test.']
        ],
        update: '09:34 UTC: Mitigated. Since yesterday 14:10, about 6% of agent sessions were cut off when worker pods ran out of memory roughly every 40 minutes. We rolled back to v3.1.4 at 09:31. Memory is flat and there have been no restarts since. A fix for the memory leak in the new tool cache will ship with a soak test before we re-release. Next update at 12:00 or sooner if anything changes.',
        mechanism: 'The kernel enforces a container’s memory limit through its cgroup. When the process exceeds it, the OOM killer sends SIGKILL, which is exit code 137 (128 + 9). The process cannot log or drain, so every in-flight stream dies. A module-level Map keyed by session ID outlives every session. Nothing deletes entries, so the heap grows with every session ever served.',
        trap: 'Raising the limit or restarting on a schedule turns a fast leak into a slow one. Removing the limit is worse: the leak grows until the node is under memory pressure, and then the kubelet evicts other teams’ pods.',
        staff: 'For every cache, ask two questions: what is the bound, and what evicts entries? Put memory-per-version on the dashboard so a leak is obvious on day one, not after 27 restarts.',
        interview: 'In debugging rounds, explain cgroup limits, exit code 137, why the logs are silent, and how to confirm a leak by comparing heap snapshots over time. In coding rounds, LRU cache is a classic. Now you know why it matters.'
      }
    },
    {
      id: 'cache-cliff',
      title: 'Cache cliff',
      level: 'Core', sev: 'SEV-2', weeks: [10, 8, 12], par: 14,
      service: 'catalog-api · Redis (Memorystore) + Cloud SQL',
      skills: ['Redis INFO', 'UNLINK vs DEL vs FLUSHALL', 'Victim vs cause'],
      impact: {perMinute: 120, unit: 'slow or failed page loads'},
      page: {at: '19:05', title: 'catalog-api p99 latency 4.2s (SLO 400ms); Cloud SQL CPU 96%', body: 'Product and price pages are crawling during the holiday sale launch. The database team is asking whether they should fail over.'},
      brief: ['Marketing launched a holiday sale 30 minutes ago (+40% traffic).', 'Redis: Memorystore Standard tier, 4 GB, maxmemory-policy allkeys-lru, shared by several features.', 'Yesterday the exports team shipped “bulk price export”, which caches generated CSVs.'],
      path: ['Browser', 'catalog-api', 'Redis cache', 'Postgres'],
      clues: [
        {id: 'hit', text: 'The cache hit ratio fell from 97% to 61%, and database CPU followed: the DB is the victim.'},
        {id: 'full', text: 'Redis is at maxmemory and evicting keys (allkeys-lru).'},
        {id: 'bigkey', text: 'Two export CSV keys hold about 2.5 GB, more than half of the cache.'},
        {id: 'ttl', text: 'The export keys have no TTL.'},
        {id: 'block', text: 'Reads of the 1.3 GB key block Redis’s single command thread for ~0.9s.'}
      ],
      starter: ['dash catalog-api', 'redis-cli INFO memory', 'redis-cli INFO stats'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash catalog-api', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'hit',
          out: `catalog-api · last 2h                         sale launch ▼ 18:35
p99 latency       ▁▁▁▁▁▁▁▁▃▆████   4.2s   (SLO 400ms)
cache hit ratio   ██████████▆▄▃▃   61%    (normally 97%)
db cpu            ▃▃▃▃▃▃▃▃▄▆████   96%
requests/s        ▄▄▄▄▄▄▅▅▆▆▆▆▆▆   +40%`,
          when: {flushed: `catalog-api · last 2h
p99 latency       ▁▁▁▁▃▆████████   9.8s   (timeouts)
cache hit ratio   █████▆▄▃▃▁▁▁▂▃   8% and climbing slowly
db cpu            ▃▃▃▄▆█████████   100%
requests/s        ▄▄▄▅▆▆▆▆▆▆▆▆▆▆   +40%`,
          mitigated: `catalog-api · last 2h                         UNLINK ▼
p99 latency       ▁▁▁▃▆████▇▄▂▁▁   380ms
cache hit ratio   ███████▆▄▃▃▅▇█   93% and rising
db cpu            ▃▃▃▄▆████▇▅▃▃▃   41%
requests/s        ▄▄▅▅▆▆▆▆▆▆▆▆▆▆   +40%`}, verify: true},
        {id: 'mem', keys: ['redis-cli', 'info', 'memory'], cmd: 'redis-cli INFO memory', desc: 'Memory usage and eviction policy', t: 1, tag: 'signal', clue: 'full',
          out: `# Memory
used_memory:4294505128
used_memory_human:4.00G
used_memory_peak_human:4.00G
maxmemory:4294967296
maxmemory_human:4.00G
maxmemory_policy:allkeys-lru
mem_fragmentation_ratio:1.08`,
          when: {mitigated: `# Memory
used_memory:1612077312
used_memory_human:1.50G
maxmemory_human:4.00G
maxmemory_policy:allkeys-lru
lazyfree_pending_objects:0
mem_fragmentation_ratio:1.11`}, verify: true},
        {id: 'stats', keys: ['redis-cli', 'info', 'stats'], cmd: 'redis-cli INFO stats', desc: 'Hits, misses, evictions', t: 1, tag: 'signal', clue: 'full',
          out: `# Stats
instantaneous_ops_per_sec:48211
keyspace_hits:9182733112
keyspace_misses:612304551
evicted_keys:18294412
expired_keys:2210391`,
          note: 'evicted_keys was 0 last week. Run it again a minute later and it has grown by ~400k.'},
        {id: 'info', keys: ['redis-cli', 'info'], cmd: 'redis-cli INFO', desc: 'Everything (long)', t: 2, tag: 'noise',
          out: `# Server
redis_version:7.2.4
uptime_in_days:41
# Clients
connected_clients:1184
blocked_clients:0
# Memory
used_memory_human:4.00G
maxmemory_policy:allkeys-lru
# Stats
evicted_keys:18294412
... (180 more lines)`,
          note: 'INFO with no section is a firehose. Ask for the section that answers your question: memory, stats, clients.'},
        {id: 'bigkeys', keys: ['redis-cli', 'bigkeys'], cmd: 'redis-cli --bigkeys -i 0.1', desc: 'Scan for the largest keys (throttled)', t: 3, tag: 'signal', clue: 'bigkey',
          out: `# Scanning the entire keyspace to find biggest keys as well as
# average sizes per key type. Sleeping 0.1 sec per 100 SCAN commands.

[00.00%] Biggest string found so far '"product:sku:88213"' with 2214 bytes
[12.41%] Biggest string found so far '"export:prices:2026-12-04:all-regions"' with 1288490188 bytes
[31.02%] Biggest string found so far '"export:prices:2026-12-05:all-regions"' with 1395864371 bytes

-------- summary -------
Sampled 1840221 keys in the keyspace!
Biggest string found '"export:prices:2026-12-05:all-regions"' has 1395864371 bytes
1840221 strings with 4023719455 bytes (100.00% of keys, avg size 2186.53)`},
        {id: 'ttl', keys: ['redis-cli', 'ttl'], cmd: 'redis-cli TTL export:prices:2026-12-05:all-regions', desc: 'Time to live of a key', t: 1, tag: 'signal', clue: 'ttl',
          out: `(integer) -1`, note: '-1 means the key exists and never expires.'},
        {id: 'slowlog', keys: ['redis-cli', 'slowlog'], cmd: 'redis-cli SLOWLOG GET 2', desc: 'Slowest recent commands', t: 1, tag: 'signal', clue: 'block',
          out: `1) 1) (integer) 88121
   2) (integer) 1764961472
   3) (integer) 912345
   4) 1) "GET"
      2) "export:prices:2026-12-05:all-regions"
2) 1) (integer) 88120
   2) (integer) 1764961466
   3) (integer) 887012
   4) 1) "GET"
      2) "export:prices:2026-12-05:all-regions"`,
          note: 'The third field is microseconds: ~0.9s per GET. Redis runs commands on one thread, so everyone waits.'},
        {id: 'pg', keys: ['psql', 'pg_stat_statements'], cmd: 'psql -c "select calls, mean_exec_time, left(query,50) from pg_stat_statements order by total_exec_time desc limit 3"', desc: 'Top database queries', t: 2, tag: 'signal', clue: 'hit',
          out: `  calls   | mean_exec_time |                        left
----------+----------------+----------------------------------------------------
 18822104 |          38.41 | SELECT p.*, pr.amount FROM products p JOIN prices
  4120933 |          12.07 | SELECT * FROM inventory WHERE sku = $1
   201877 |           3.92 | SELECT id FROM promotions WHERE active AND region
(3 rows)`,
          note: 'The usual product lookup, called far more than normal. There is no new bad query: these are cache misses arriving at the database.'},
        {id: 'unlink', keys: ['redis-cli', 'unlink'], cmd: 'redis-cli UNLINK export:prices:2026-12-04:all-regions export:prices:2026-12-05:all-regions', desc: 'Remove keys, freeing memory in the background', t: 2, tag: 'fix', sets: ['mitigated'],
          out: `(integer) 2`, note: 'UNLINK removes the keys instantly and frees the memory on a background thread. The hot product keys fit again, and the hit ratio recovers as the cache warms.'},
        {id: 'del', keys: ['redis-cli', 'del'], cmd: 'redis-cli DEL export:prices:2026-12-04:all-regions export:prices:2026-12-05:all-regions', desc: 'Delete keys', t: 2, tag: 'risky', harm: true, burst: 900, sets: ['mitigated'],
          out: `(integer) 2
(3.81s)`, note: 'DEL freed 2.5 GB on Redis’s main thread. Every client was blocked for 3.8 seconds, and checkout and sessions (same Redis) timed out too. It worked, but loudly. UNLINK frees memory in the background.'},
        {id: 'flush', keys: ['redis-cli', 'flushall'], cmd: 'redis-cli FLUSHALL', desc: 'Delete every key in every database', t: 1, tag: 'risky', harm: true, rate: 3, sets: ['flushed'],
          out: `OK`, note: 'The memory graph looks perfect, and the hit ratio is now 0% at peak. Every request goes to Postgres at once: a thundering herd onto a database that was already at 96%. Sessions and carts stored in the same Redis are gone too.'},
        {id: 'config', keys: ['redis-cli', 'config'], cmd: 'redis-cli CONFIG SET maxmemory 8gb', desc: 'Change Redis config at runtime', t: 1, tag: 'noise',
          out: `(error) ERR unknown command 'CONFIG', with args beginning with: 'SET' 'maxmemory' '8gb'`,
          note: 'Memorystore is managed: CONFIG is disabled. Size and settings change through gcloud.'},
        {id: 'resize', keys: ['gcloud', 'redis', 'size'], cmd: 'gcloud redis instances update catalog-cache --size=8 --region=us-central1', desc: 'Resize the Memorystore instance', t: 15, tag: 'partial', sets: ['mitigated', 'partial'],
          out: `Request issued for: [catalog-cache]
Waiting for operation [operations/...] to complete...done.
Updated instance [catalog-cache].`,
          note: 'The resize took 15 minutes and included a failover. It doubles the monthly bill, and tomorrow’s export will park another 1.3 GB.'},
        {id: 'flag', keys: ['flags', 'set', 'export'], cmd: 'flags set exports.cache_in_redis off', desc: 'Toggle a feature flag', t: 1, tag: 'fix', sets: ['contained'],
          out: `exports.cache_in_redis: on → off (by you, 19:1x UTC)`,
          note: 'This stops the export feature from writing new blobs to the shared cache. Exports still work by streaming from GCS.'},
        {id: 'flags', keys: ['flags', 'list'], cmd: 'flags list', desc: 'List feature flags', t: 1, tag: 'noise',
          out: `FLAG                         VALUE   UPDATED
catalog.sale_banner          on      18:35 today
exports.cache_in_redis       on      yesterday 11:02
search.semantic_rerank       10%     3 days ago`}
      ],
      cause: {options: [
        'Sale traffic (+40%) exceeds Postgres capacity, and the cache is irrelevant.',
        'Two export CSVs (~2.5 GB, no TTL) filled the shared Redis, so allkeys-lru evicted hot product keys and the misses overloaded Postgres.',
        'Redis memory fragmentation is wasting most of the RAM.',
        'Yesterday’s release introduced a slow SQL query.'
      ], answer: 1},
      followup: {options: [
        'Double the Redis size so there is headroom.',
        'Switch maxmemory-policy to noeviction so keys are never thrown out.',
        'Keep large artifacts out of the shared cache (GCS plus signed URL), enforce a maximum value size and TTLs per key prefix, and alert on evicted_keys and hit ratio.',
        'Add a Postgres read replica.'
      ], answer: 2, why: 'The cache was healthy until one tenant parked artifacts in it. Bigger Redis postpones the next cliff. noeviction makes cache writes fail when memory is full. A read replica treats the victim. Tenancy rules plus eviction alerts fix the class of problem.'},
      expert: {
        path: [
          ['dash', 'The hit ratio dropped before DB CPU rose: the database is a victim, so don’t fail it over.'],
          ['mem', 'Redis is at maxmemory with allkeys-lru, so something is crowding out the working set.'],
          ['bigkeys', 'Two export keys hold 2.5 GB. (Throttle the scan with -i in production.)'],
          ['unlink', 'Free the memory without blocking the single command thread.'],
          ['flag', 'Stop the writer so the cache doesn’t refill.'],
          ['dash', 'Verify that the hit ratio is recovering and p99 is back under SLO.']
        ],
        update: '19:21 UTC: Mitigated. From 18:40, product and price pages were slow (p99 up to 4s) because large export files filled our shared cache and pushed out product data. We removed them at 19:16 and turned off export caching. Latency is back under 400ms and the database has recovered. Exports still work. Next update tomorrow 10:00 with follow-ups.',
        mechanism: 'allkeys-lru keeps Redis accepting writes by evicting approximately least-recently-used keys. When one feature parks 2.5 GB of blobs in a 4 GB shared cache, the product working set no longer fits. Each eviction becomes a miss, each miss becomes a Postgres query, and +40% sale traffic multiplies that. Redis executes commands on one thread, so a 1.3 GB GET or DEL stalls every client.',
        trap: 'FLUSHALL makes the memory graph look healthy and turns a 61% hit rate into 0% at peak, sending a thundering herd straight to Postgres. DEL on a huge key frees memory on the main thread and stalls everyone. UNLINK frees it in the background.',
        staff: 'Shared caches need tenancy rules: a maximum value size, mandatory TTLs and a named owner per key prefix. “Put it in Redis” is a fine default for small, hot data. It is never right for artifacts.',
        interview: 'In system design, cover cache sizing (working set × value size), eviction policy and thundering-herd protection (request coalescing, jittered TTLs). Say out loud that Redis is single-threaded for commands, so big values hurt everyone.'
      }
    },
    {
      id: 'pool-starvation',
      title: 'Slow, but every CPU is idle',
      level: 'Core', sev: 'SEV-2', weeks: [9, 8], par: 14,
      service: 'orders-service · NestJS + TypeORM + Cloud SQL Postgres',
      skills: ['pg_stat_activity', 'Little’s Law', 'Network calls inside transactions'],
      impact: {perMinute: 64, unit: 'failed orders'},
      page: {at: '10:21', title: 'orders-service p95 latency 9.8s; gateway 504s at 8%', body: 'Customers can’t place orders. No deploys today.'},
      brief: ['orders-service runs 12 pods with a TypeORM pool of 15 connections each (180 total).', 'Cloud SQL max_connections is 400, shared with inventory-service.', 'The runbook lives at runbook.md in the service repo.'],
      path: ['Client', 'Gateway', 'orders-service', 'Postgres', 'Payment provider'],
      clues: [
        {id: 'idle', text: 'Latency is high but every CPU is low: requests are waiting on something.'},
        {id: 'provider', text: 'The payment provider’s p99 jumped from 300ms to ~8s.'},
        {id: 'pool', text: 'The app times out waiting for a connection from its own pool.'},
        {id: 'iit', text: '170 of 180 pooled connections are “idle in transaction”.'},
        {id: 'http', text: 'placeOrder holds a DB transaction open across the payment HTTP call.'}
      ],
      starter: ['dash orders-service', 'kubectl logs deploy/orders-service -n orders --tail=5', 'cat runbook.md'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash orders-service', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'idle',
          out: `orders-service · last 60 min
p95 latency        ▁▁▁▁▁▁▂▅████   9.8s
504 at gateway     ▁▁▁▁▁▁▁▃▆███   8.1%
pod cpu            ▂▂▂▂▂▂▂▂▂▂▂▂   18%
db cpu             ▂▂▂▂▂▂▂▂▂▂▂▂   22%
payments p99       ▁▁▁▁▁▁▃▇████   7.9s   (normally 300ms)`,
          when: {mitigated: `orders-service · last 60 min               defer_payment_capture ▼
p95 latency        ▁▂▅████▇▃▁▁▁   230ms
504 at gateway     ▁▁▃▆███▅▂▁▁▁   0.1%
payments p99       ▃▇██████████   7.6s   (provider still degraded; capture is queued)
capture queue      ▁▁▁▁▁▁▁▂▃▃▃▃   1,940 pending, draining at the provider's pace`}, verify: true},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs deploy/orders-service -n orders --tail=5', desc: 'Recent application logs', t: 1, tag: 'signal', clue: 'pool',
          out: `[Nest] 1  - ERROR [OrdersController] POST /orders 500 - Error: timeout exceeded when trying to connect
[Nest] 1  - ERROR [OrdersController] POST /orders 500 - Error: timeout exceeded when trying to connect
[Nest] 1  -  WARN [PaymentsClient] chargeCard took 8113ms (order ord_9Kd2)
[Nest] 1  - ERROR [OrdersController] POST /orders 500 - Error: timeout exceeded when trying to connect
[Nest] 1  -  WARN [PaymentsClient] chargeCard took 7920ms (order ord_9Kd7)`,
          note: '“timeout exceeded when trying to connect” comes from node-postgres’s pool: the app waited for a free connection and gave up. The database itself is not refusing anything.'},
        {id: 'states', keys: ['psql', 'state', 'count'], cmd: `psql -c "select state, count(*) from pg_stat_activity where datname='orders' group by state"`, desc: 'Connection states in Postgres', t: 2, tag: 'signal', clue: 'iit',
          out: `        state        | count
---------------------+-------
 active              |     6
 idle                |     4
 idle in transaction |   170
(3 rows)`,
          when: {mitigated: `        state        | count
---------------------+-------
 active              |     9
 idle                |   168
 idle in transaction |     3
(3 rows)`}, verify: true},
        {id: 'xact', keys: ['psql', 'xact_start'], cmd: `psql -c "select pid, now()-xact_start as xact_age, wait_event, left(query,58) from pg_stat_activity where state='idle in transaction' order by xact_age desc limit 3"`, desc: 'What are the open transactions doing?', t: 2, tag: 'signal', clue: 'http',
          out: `  pid  |  xact_age    | wait_event |                            left
-------+--------------+------------+-------------------------------------------------------------
 48211 | 00:00:08.913 | ClientRead | UPDATE orders SET status = 'payment_pending' WHERE id = $1
 48207 | 00:00:08.402 | ClientRead | UPDATE orders SET status = 'payment_pending' WHERE id = $1
 48233 | 00:00:07.981 | ClientRead | UPDATE orders SET status = 'payment_pending' WHERE id = $1
(3 rows)`,
          note: 'ClientRead means Postgres is waiting for the application to send the next statement. The app is busy doing something else in the middle of a transaction.'},
        {id: 'code', keys: ['cat', 'orders.service'], cmd: 'cat src/orders/orders.service.ts', desc: 'Read the order code path', t: 2, tag: 'signal', clue: 'http',
          out: `async placeOrder(dto: PlaceOrderDto) {
  return this.dataSource.transaction(async (tx) => {
    const order = await tx.save(Order, { ...dto, status: 'payment_pending' });
    // charge inside the transaction so a failed charge rolls the order back
    const charge = await this.payments.chargeCard(order, { timeoutMs: 15000 });
    order.status = charge.ok ? 'paid' : 'payment_failed';
    return tx.save(order);
  });
}`},
        {id: 'runbook', keys: ['cat', 'runbook'], cmd: 'cat runbook.md', desc: 'The service runbook', t: 1, tag: 'signal', clue: 'provider',
          out: `# orders-service runbook
## Payment provider degraded
Symptoms: chargeCard latency > 2s, order latency rising.
Check: provider status page; dash orders-service (payments p99).
Degraded mode: \`flags set orders.defer_payment_capture on\`
  Orders are accepted as payment_pending and committed immediately.
  The capture-worker charges cards from a queue with idempotency keys.
  Turn off once the provider p99 < 1s for 15 minutes.`},
        {id: 'provider', keys: ['curl', 'status'], cmd: 'curl -s https://status.payments.example/api/v2/status.json', desc: 'Provider status page', t: 1, tag: 'signal', clue: 'provider',
          out: `{"status":{"indicator":"minor","description":"Degraded performance: elevated latency on card authorizations"},"updated_at":"2026-12-05T10:07:12Z"}`},
        {id: 'top', keys: ['kubectl', 'top'], cmd: 'kubectl top pods -n orders', desc: 'CPU and memory per pod', t: 1, tag: 'noise',
          out: `NAME                              CPU(cores)   MEMORY(bytes)
orders-service-6b8d5c7f9-2xk8l    41m          212Mi
orders-service-6b8d5c7f9-5mq7d    38m          208Mi
... 10 more pods, all under 50m`},
        {id: 'defer', keys: ['flags', 'set', 'defer'], cmd: 'flags set orders.defer_payment_capture on', desc: 'Toggle a feature flag', t: 2, tag: 'fix', sets: ['mitigated'],
          out: `orders.defer_payment_capture: off → on (by you)`,
          note: 'Transactions now commit in milliseconds, so connections return to the pool. Cards are charged from the capture queue at whatever pace the provider manages.'},
        {id: 'timeout', keys: ['flags', 'set', 'timeout'], cmd: 'flags set payments.timeout_ms 3000', desc: 'Toggle a feature flag', t: 2, tag: 'partial', sets: ['mitigated', 'partial'],
          out: `payments.timeout_ms: 15000 → 3000 (by you)`,
          note: 'Connections are released after at most 3s, so the pools breathe. But charges that take longer than 3s are marked payment_failed even when the provider later captures them, and someone now has to reconcile charged-but-failed orders.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/orders-service --replicas=24 -n orders', desc: 'Change the replica count', t: 2, tag: 'risky', harm: true, rate: 1.5,
          out: `deployment.apps/orders-service scaled`,
          note: 'Twelve more pools of 15 means 180 more connections, all waiting on the same slow provider. Postgres is near max_connections, and inventory-service starts logging “FATAL: sorry, too many clients already”.'},
        {id: 'kill', keys: ['psql', 'terminate'], cmd: `psql -c "select pg_terminate_backend(pid) from pg_stat_activity where state='idle in transaction'"`, desc: 'Terminate sessions', t: 1, tag: 'risky', harm: true,
          out: ` pg_terminate_backend
----------------------
 t
 t
 ... (170 rows)`,
          note: 'This rolled back 170 orders whose cards may already have been charged at the provider: money taken, no order. The pools fill up again within seconds.'}
      ],
      cause: {options: [
        'A slow query is overloading Postgres.',
        'The pool is too small: 15 connections per pod can’t handle the traffic.',
        'Each order holds a DB transaction open across the payment HTTP call. When the provider slowed to ~8s, connections stayed checked out until every pool was exhausted.',
        'The orders-service pods are CPU throttled.'
      ], answer: 2},
      followup: {options: [
        'Raise the pool to 50 connections per pod.',
        'Add a Postgres read replica.',
        'Move the external call out of the transaction: commit the order, then capture payment from a queue (outbox) with idempotency keys, behind a timeout and circuit breaker.',
        'Ask the provider for an SLA credit.'
      ], answer: 2, why: 'Pool size wasn’t the problem. Connection hold time was, and it was tied to someone else’s latency. A bigger pool exhausts Postgres instead. The outbox pattern decouples your database from the provider and makes the charge safe to retry.'},
      expert: {
        path: [
          ['dash', 'Latency is up while CPUs are low and the provider is slow: something is waiting.'],
          ['logs', 'Pool acquisition timeouts: requests are starved of connections.'],
          ['states', '170 connections are idle in transaction, held open but doing nothing.'],
          ['code', 'An HTTP call sits inside the transaction, so hold time equals provider latency.'],
          ['runbook', 'There is a pre-built degraded mode for exactly this.'],
          ['defer', 'Accept orders now and capture payments asynchronously.'],
          ['states', 'Verify that the connections are back to idle and latency has recovered.']
        ],
        update: '10:36 UTC: Mitigated. From 10:08, up to 8% of order attempts failed because our payment provider slowed down and our order flow waited on it. At 10:33 we switched to accepting orders immediately and charging cards from a queue. Orders are succeeding normally. Some customers will see their charge a few minutes after ordering. Next update at 11:30 or when the provider recovers.',
        mechanism: 'A pool is a fixed set of connections. By Little’s Law, throughput ≈ pool size ÷ hold time. Holding a transaction across an HTTP call ties hold time to the provider’s latency. At 300ms, 180 connections serve ~600 orders/s. At 8s, they serve ~22/s. CPU stays low because everyone is waiting.',
        trap: 'Scaling out adds pools, not capacity: more connections wait on the same slow provider, and now the shared database nears max_connections for every service. Killing the idle transactions rolls back orders whose cards may already be charged.',
        staff: 'Never hold a lock, a transaction or a pooled connection across a network call you don’t control. Give every external dependency a timeout, a circuit breaker and a degraded mode, and put the kill switch in the runbook.',
        interview: 'Little’s Law shows up in every capacity question. In system design, the outbox pattern plus idempotency keys is the standard answer to “how do you charge a card and record the order reliably?”'
      }
    },
    {
      id: 'poison-message',
      title: 'One bad message',
      level: 'Core', sev: 'SEV-2', weeks: [11, 7], par: 14,
      service: 'fulfillment-worker · Pub/Sub consumer on GKE',
      skills: ['At-least-once delivery', 'Dead-letter queues', 'One-way doors'],
      impact: {perMinute: 3900, unit: 'order events delayed'},
      page: {at: '09:58', title: 'Pub/Sub order-events-fulfillment: oldest unacked message 47 min (SLO 5 min)', body: 'Orders are not being sent to the warehouse. Support is seeing “where is my order” tickets.'},
      brief: ['fulfillment-worker consumes order-events through streaming pull (6 pods, no deploy in 6 days).', 'A partner integration, marketplace-sync, started publishing to order-events this morning.', 'A topic named order-events-dlq exists but is not wired to anything.'],
      path: ['Publishers', 'Topic', 'Subscription', 'fulfillment-worker', 'Warehouse API'],
      clues: [
        {id: 'stall', text: 'Acks dropped to ~0 while the backlog grows. The workers restart continuously.'},
        {id: 'crash', text: 'Every worker is crash-looping, with no recent deploy.'},
        {id: 'same', text: 'Every crash is processing the same messageId.'},
        {id: 'schema', text: 'The message comes from the new publisher and has no total.currency field.'},
        {id: 'nodlq', text: 'The subscription has no dead-letter policy, so a failing message is redelivered forever.'}
      ],
      starter: ['dash fulfillment-worker', 'kubectl get pods -n fulfillment', 'gcloud pubsub subscriptions describe order-events-fulfillment'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash fulfillment-worker', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'stall',
          out: `fulfillment-worker · last 2h
oldest unacked age   ▁▁▁▁▂▃▅▆▇█   47 min
undelivered msgs     ▁▁▁▁▂▃▅▆▇█   182,400
acks/s               ▆▆▆▆▃▁▁▁▁▁   ~0
worker restarts      ▁▁▁▁▅█████   continuous`,
          when: {dataloss: `fulfillment-worker · last 2h                 seek ▼
oldest unacked age   ▁▁▂▃▅▆▇█▁▁   0 min
undelivered msgs     ▁▁▂▃▅▆▇█▁▁   0
acks/s               ▆▆▃▁▁▁▁▁▆▆   normal (new messages only)
worker restarts      ▁▁▅█████▁▁   0
warehouse orders     ▆▆▆▃▁▁▁▁▆▆   182,400 orders never sent`,
          mitigated: `fulfillment-worker · last 2h                 dead-letter policy ▼
oldest unacked age   ▂▃▅▆▇█▇▅▃▂   9 min and falling
undelivered msgs     ▂▃▅▆▇█▇▅▃▂   61,200 and draining at ~1,900/s
acks/s               ▃▁▁▁▁▁████   catching up
worker restarts      ▅█████▁▁▁▁   0 in the last 5 min
dlq messages         ▁▁▁▁▁▁▁▁▂▂   1`}, verify: true},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], cmd: 'kubectl get pods -n fulfillment', desc: 'List pods', t: 1, tag: 'signal', clue: 'crash',
          out: `NAME                                 READY   STATUS             RESTARTS       AGE
fulfillment-worker-84d6c7b9f-4tq8z   0/1     CrashLoopBackOff   14 (2m ago)    6d
fulfillment-worker-84d6c7b9f-7mzx2   1/1     Running            15 (9s ago)    6d
fulfillment-worker-84d6c7b9f-c2wpl   0/1     CrashLoopBackOff   14 (1m ago)    6d
fulfillment-worker-84d6c7b9f-hh5rk   0/1     CrashLoopBackOff   13 (4m ago)    6d
fulfillment-worker-84d6c7b9f-q8f3n   1/1     Running            15 (31s ago)   6d
fulfillment-worker-84d6c7b9f-vx7jd   0/1     CrashLoopBackOff   14 (3m ago)    6d`,
          when: {mitigated: `NAME                                 READY   STATUS    RESTARTS       AGE
fulfillment-worker-84d6c7b9f-4tq8z   1/1     Running   18 (6m ago)    6d
fulfillment-worker-84d6c7b9f-7mzx2   1/1     Running   19 (6m ago)    6d
... 4 more, all Running, no new restarts`}, verify: true},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs -l app=fulfillment-worker -n fulfillment --previous --tail=2 --prefix', desc: 'Last lines from every crashed worker', t: 2, tag: 'signal', clue: 'same',
          out: `[pod/fulfillment-worker-84d6c7b9f-4tq8z/worker] {"level":"info","msg":"processing","messageId":"11402277361893312","orderId":"ord_7Qm2"}
[pod/fulfillment-worker-84d6c7b9f-4tq8z/worker] TypeError: Cannot read properties of undefined (reading 'currency')
[pod/fulfillment-worker-84d6c7b9f-7mzx2/worker] {"level":"info","msg":"processing","messageId":"11402277361893312","orderId":"ord_7Qm2"}
[pod/fulfillment-worker-84d6c7b9f-7mzx2/worker] TypeError: Cannot read properties of undefined (reading 'currency')
[pod/fulfillment-worker-84d6c7b9f-c2wpl/worker] {"level":"info","msg":"processing","messageId":"11402277361893312","orderId":"ord_7Qm2"}
[pod/fulfillment-worker-84d6c7b9f-c2wpl/worker] TypeError: Cannot read properties of undefined (reading 'currency')`,
          note: 'The handler throws outside any try/catch, which crashes the whole process. Every in-flight message in that process goes unacked and comes back too.'},
        {id: 'describe-sub', keys: ['gcloud', 'subscriptions', 'describe'], cmd: 'gcloud pubsub subscriptions describe order-events-fulfillment', desc: 'Subscription configuration', t: 1, tag: 'signal', clue: 'nodlq',
          out: `ackDeadlineSeconds: 60
messageRetentionDuration: 604800s
name: projects/acme-prod/subscriptions/order-events-fulfillment
retryPolicy:
  maximumBackoff: 600s
  minimumBackoff: 10s
state: ACTIVE
topic: projects/acme-prod/topics/order-events`,
          note: 'There is no deadLetterPolicy, so nothing caps delivery attempts.'},
        {id: 'pull', keys: ['gcloud', 'subscriptions', 'pull'], cmd: 'gcloud pubsub subscriptions pull order-events-fulfillment --limit=1 --format=json', desc: 'Peek at a message (lease, no ack)', t: 2, tag: 'signal', clue: 'schema',
          out: `[{
  "ackId": "RVNEUAYWLF1GSFE3GQhoUQ5PXiM...",
  "message": {
    "attributes": {"publisher": "marketplace-sync", "schemaVersion": "3"},
    "data": {"orderId": "ord_7Qm2", "total": {"amountMinor": 4200}, "items": [{"sku": "88213", "qty": 1}]},
    "messageId": "11402277361893312",
    "publishTime": "2026-12-05T09:12:44.118Z"
  }
}]`,
          note: 'Every other publisher sends total: {amount, currency}. Without --auto-ack this only leases the message, which is safe.'},
        {id: 'dlq', keys: ['gcloud', 'subscriptions', 'update', 'dead-letter'], cmd: 'gcloud pubsub subscriptions update order-events-fulfillment --dead-letter-topic=order-events-dlq --max-delivery-attempts=5', desc: 'Add a dead-letter policy', t: 2, tag: 'fix', sets: ['mitigated'],
          out: `Updated subscription [projects/acme-prod/subscriptions/order-events-fulfillment].`,
          note: 'After 5 failed deliveries the poison message moves to order-events-dlq and stops crashing workers. (The Pub/Sub service agent needs publisher on the DLQ topic and subscriber on this subscription. The platform team granted both last quarter.)'},
        {id: 'seek', keys: ['gcloud', 'seek'], cmd: 'gcloud pubsub subscriptions seek order-events-fulfillment --time=2026-12-05T09:58:00Z', desc: 'Seek a subscription to a time or snapshot', t: 1, tag: 'risky', harm: true, sets: ['mitigated', 'dataloss'], burst: 182400,
          out: `ackIds: []
subscriptionId: projects/acme-prod/subscriptions/order-events-fulfillment`,
          note: 'Seeking to now marks every message published before now as acknowledged. The alert clears, and 182,400 real orders will never reach the warehouse. There was no snapshot, so this cannot be undone.'},
        {id: 'restart', keys: ['kubectl', 'rollout', 'restart'], cmd: 'kubectl rollout restart deployment/fulfillment-worker -n fulfillment', desc: 'Restart all pods', t: 2, tag: 'noise',
          out: `deployment.apps/fulfillment-worker restarted`,
          note: 'Fresh pods receive the same poison message and crash within seconds.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/fulfillment-worker --replicas=20 -n fulfillment', desc: 'Change the replica count', t: 2, tag: 'risky',
          out: `deployment.apps/fulfillment-worker scaled`,
          note: 'More workers means more processes for the poison message to crash. Throughput stays near zero.'},
        {id: 'ack-deadline', keys: ['gcloud', 'update', 'ack-deadline'], cmd: 'gcloud pubsub subscriptions update order-events-fulfillment --ack-deadline=600', desc: 'Change the ack deadline', t: 2, tag: 'noise',
          out: `Updated subscription [projects/acme-prod/subscriptions/order-events-fulfillment].`,
          note: 'A longer deadline helps slow consumers. These workers are not slow: they crash, and the poison message keeps coming back.'},
        {id: 'ack', keys: ['gcloud', 'ack'], cmd: 'gcloud pubsub subscriptions ack order-events-fulfillment --ack-ids=RVNEUAYWLF1GSFE3GQhoUQ5PXiM...', desc: 'Acknowledge a specific message', t: 2, tag: 'partial',
          out: `ERROR: (gcloud.pubsub.subscriptions.ack) INVALID_ARGUMENT: Some acknowledgement ids in the request were invalid.`,
          note: 'The lease from your pull expired after 60s and the message was redelivered with a new ackId. Hand-acking a poison message also deletes it rather than quarantining it.'}
      ],
      cause: {options: [
        'Pub/Sub is having a regional outage.',
        'A message from the new publisher lacks total.currency. The worker throws an uncaught exception that crashes the process and drops in-flight messages, and with no dead-letter policy the message is redelivered forever.',
        'The 60s ack deadline is too short for the workers.',
        'The workers are running out of memory.'
      ], answer: 1},
      followup: {options: [
        'Raise the ack deadline to 600s.',
        'Seek the subscription to now whenever the backlog alert fires.',
        'Wire up the DLQ with an alert and an owner, handle per-message errors without crashing the process, and validate events against a versioned schema at publish time.',
        'Run twice as many workers.'
      ], answer: 2, why: 'A consumer must survive any single message. The DLQ caps the blast radius, per-message error handling keeps one bad event from becoming a fleet-wide crash, and schema validation at publish time catches contract breaks before they reach consumers.'},
      expert: {
        path: [
          ['dash', 'Acks are near zero and restarts are continuous: consumption has stopped, not slowed.'],
          ['pods', 'Every worker is crash-looping with no deploy, so the input changed.'],
          ['logs', 'Every crash names the same messageId: a poison message.'],
          ['describe-sub', 'No dead-letter policy means infinite redelivery.'],
          ['dlq', 'Quarantine the bad message and keep everything else flowing.'],
          ['dash', 'Verify that the backlog is draining. Then inspect the DLQ, fix the mapper and replay.']
        ],
        update: '10:14 UTC: Mitigated. Since 09:12, new orders were not reaching the warehouse because a malformed event from a new integration crashed our fulfillment workers. At 10:11 we isolated that event, and the backlog of ~180k orders is draining. It should clear in about 15 minutes. No orders were lost. Next update at 10:45.',
        mechanism: 'At-least-once delivery means an unacknowledged message is redelivered, forever unless a dead-letter policy caps attempts. The damage here came from a process crash, not one slow message. Each crash dropped every in-flight message, CrashLoopBackOff slowed the restarts, and throughput fell to zero for all orders, not just the bad one.',
        trap: 'Seeking the subscription to now clears the alert by acknowledging 182,400 real orders that will never ship. Without a snapshot it is a one-way door.',
        staff: 'A consumer must survive any single message. Per-message try/catch, a DLQ with an alert and an owner, and a replay tool are table stakes. Contract changes between teams need a schema registry or consumer-driven contract tests.',
        interview: 'Queue questions cover delivery semantics (at-least-once means idempotent consumers), poison messages, DLQ and replay, and backpressure. Saying “seek is a one-way door” signals real experience.'
      }
    },
    {
      id: 'nat-ports',
      title: 'Only the payment calls time out',
      level: 'Advanced', sev: 'SEV-2', weeks: [13, 2, 8], par: 16,
      service: 'checkout-api · private GKE cluster behind Cloud NAT',
      skills: ['connect vs read timeout', 'Cloud NAT port allocation', 'Symptom vs amplifier'],
      impact: {perMinute: 210, unit: 'failed payment authorizations'},
      page: {at: '18:23', title: 'checkout: payment authorization errors 12% (ETIMEDOUT)', body: 'Promo traffic is 3× normal. The payment provider says their API is healthy and they see no errors from us.'},
      brief: ['checkout-api runs on a private GKE cluster (6 nodes, ~40 pods each). Egress to the internet goes through Cloud NAT.', 'Internal service calls stay inside the VPC.', 'Last April, keep-alive was disabled in the payments client after stale-socket ECONNRESET errors (INC-2291).'],
      path: ['checkout pod', 'Node', 'Cloud NAT', 'Internet', 'Payment API'],
      clues: [
        {id: 'external', text: 'Only calls leaving the VPC fail. Internal calls are fine.'},
        {id: 'connect', text: 'Failures happen at TCP connect (connect ETIMEDOUT), before any request is sent.'},
        {id: 'dropped', text: 'Cloud NAT logs show allocation_status: DROPPED. NAT is out of ports.'},
        {id: 'ports', text: 'Each node VM gets a fixed 64 NAT ports. Dynamic allocation is off.'},
        {id: 'keepalive', text: 'Keep-alive is off: every call opens a new connection, and each closed one holds its port for 120s.'}
      ],
      starter: ['dash checkout-api', 'kubectl logs deploy/checkout-api -n checkout --tail=4', 'dig +short api.payments.example'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash checkout-api', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'external',
          out: `checkout-api · last 60 min
payment auth errors   ▁▁▁▁▁▂▅▇██   12% (ETIMEDOUT)
internal call errors  ▁▁▁▁▁▁▁▁▁▁   0.0%
requests/s            ▃▃▃▄▆▇████   3.1× normal
node count            ▃▃▃▃▃▃▃▃▃▃   6 nodes (autoscaler idle: CPU 52%)`,
          when: {mitigated: `checkout-api · last 60 min                     NAT update ▼
payment auth errors   ▁▂▅▇████▃▁   0.2%
internal call errors  ▁▁▁▁▁▁▁▁▁▁   0.0%
requests/s            ▃▄▆▇██████   3.1× normal`}, verify: true},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs deploy/checkout-api -n checkout --tail=4', desc: 'Recent logs', t: 1, tag: 'signal', clue: 'connect',
          out: `WARN [PaymentsClient] authorize failed after 10001ms: connect ETIMEDOUT 203.0.113.10:443
WARN [PaymentsClient] authorize failed after 10000ms: connect ETIMEDOUT 203.0.113.10:443
LOG  [CartService] GET inventory-service/stock 200 14ms
WARN [PaymentsClient] authorize failed after 10002ms: connect ETIMEDOUT 203.0.113.10:443`},
        {id: 'dig', keys: ['dig'], cmd: 'dig +short api.payments.example', desc: 'Resolve the provider hostname', t: 1, tag: 'noise',
          out: `203.0.113.10`, note: 'DNS answers instantly with the expected IP. DNS is not the problem.'},
        {id: 'laptop', keys: ['curl', 'payments'], cmd: 'curl -sv --max-time 5 https://api.payments.example/health', desc: 'Call the provider from your laptop', t: 1, tag: 'signal', clue: 'external',
          out: `*   Trying 203.0.113.10:443...
* Connected to api.payments.example (203.0.113.10) port 443
< HTTP/2 200
{"ok":true}`,
          note: 'From your laptop the provider answers in 180ms. The difference is the path: your laptop does not go through the cluster’s Cloud NAT.'},
        {id: 'curl', keys: ['kubectl', 'exec', 'curl'], cmd: 'kubectl exec deploy/checkout-api -n checkout -- curl -sv --max-time 5 https://api.payments.example/health', desc: 'Call the provider from inside a pod', t: 2, tag: 'signal', clue: 'connect',
          out: `*   Trying 203.0.113.10:443...
* Connection timed out after 5001 milliseconds
* Closing connection
curl: (28) Connection timed out after 5001 milliseconds`,
          when: {mitigated: `*   Trying 203.0.113.10:443...
* Connected to api.payments.example (203.0.113.10) port 443
* SSL connection using TLSv1.3 / TLS_AES_128_GCM_SHA256
> GET /health HTTP/2
< HTTP/2 200
{"ok":true}`},
          note: 'It hangs at “Trying”, so the TCP handshake never completes. A TLS or HTTP problem would fail later.'},
        {id: 'natlogs', keys: ['gcloud', 'logging', 'nat'], cmd: `gcloud logging read 'resource.type="nat_gateway" AND jsonPayload.allocation_status="DROPPED"' --limit=1 --format=json`, desc: 'Cloud NAT drop logs', t: 2, tag: 'signal', clue: 'dropped',
          out: `[{
  "jsonPayload": {
    "allocation_status": "DROPPED",
    "connection": {"src_ip": "10.8.2.41", "dest_ip": "203.0.113.10", "dest_port": 443, "protocol": 6},
    "endpoint": {"vm_name": "gke-prod-pool-a-7f3c-k2lq"},
    "gateway_identifiers": {"gateway_name": "nat-us-central1", "router_name": "router-us-central1"}
  },
  "timestamp": "2026-12-05T18:22:41.902Z"
}]`,
          when: {mitigated: `[]`}, verify: true},
        {id: 'natconf', keys: ['gcloud', 'nats', 'describe'], cmd: 'gcloud compute routers nats describe nat-us-central1 --router=router-us-central1 --region=us-central1', desc: 'Cloud NAT configuration', t: 1, tag: 'signal', clue: 'ports',
          out: `enableDynamicPortAllocation: false
enableEndpointIndependentMapping: false
logConfig:
  enable: true
  filter: ERRORS_ONLY
minPortsPerVm: 64
name: nat-us-central1
natIpAllocateOption: MANUAL_ONLY
natIps:
- https://www.googleapis.com/compute/v1/projects/acme-prod/regions/us-central1/addresses/nat-ip-1
sourceSubnetworkIpRangesToNat: ALL_SUBNETWORKS_ALL_IP_RANGES
tcpTimeWaitTimeoutSec: 120`},
        {id: 'code', keys: ['cat', 'payments'], cmd: 'cat src/payments/payments.client.ts', desc: 'Read the payments HTTP client', t: 2, tag: 'signal', clue: 'keepalive',
          out: `import https from 'node:https';
// keepAlive disabled after ECONNRESET on stale sockets (INC-2291, April)
const agent = new https.Agent({ keepAlive: false, timeout: 10_000 });

export const paymentsHttp = axios.create({ baseURL: PAYMENTS_URL, httpsAgent: agent });`,
          note: 'Node’s default agent keeps connections alive (Node 19+). This one opts out, so every authorization opens a new TCP connection through NAT.'},
        {id: 'netpol', keys: ['kubectl', 'networkpolic'], cmd: 'kubectl get networkpolicy -n checkout', desc: 'Network policies', t: 1, tag: 'noise',
          out: `NAME                 POD-SELECTOR       AGE
allow-egress-https   app=checkout-api   211d
default-deny         <none>             211d`, note: 'Unchanged for 211 days, and they allow 443 egress. A policy block would also fail 100% of calls, not 12%.'},
        {id: 'nat-update', keys: ['gcloud', 'nats', 'update', 'port'], cmd: 'gcloud compute routers nats update nat-us-central1 --router=router-us-central1 --region=us-central1 --min-ports-per-vm=1024', desc: 'Change NAT port allocation', t: 3, tag: 'fix', sets: ['mitigated'],
          out: `Updating nat [nat-us-central1] in router [router-us-central1]...done.`,
          note: '6 VMs × 1,024 ports fits easily in one NAT IP (~64k ports). If the autoscaler adds many nodes you would need more IPs, or dynamic port allocation with a max.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/checkout-api --replicas=60 -n checkout', desc: 'Change the replica count', t: 2, tag: 'risky', harm: true, rate: 1.3,
          out: `deployment.apps/checkout-api scaled`,
          note: 'The new pods land on the same 6 nodes and share the same 64 ports per node. More callers, same ports: errors rise.'},
        {id: 'timeout', keys: ['flags', 'set', 'timeout'], cmd: 'flags set payments.timeout_ms 30000', desc: 'Toggle a feature flag', t: 1, tag: 'risky', rate: 1.2,
          out: `payments.timeout_ms: 10000 → 30000 (by you)`,
          note: 'A dropped SYN never succeeds no matter how long you wait. Requests now hang for 30s, holding threads and customer patience.'},
        {id: 'restart', keys: ['kubectl', 'rollout', 'restart'], cmd: 'kubectl rollout restart deployment/checkout-api -n checkout', desc: 'Restart all pods', t: 2, tag: 'noise',
          out: `deployment.apps/checkout-api restarted`, note: 'There is a brief dip while traffic shifts, then the same exhaustion. The ports are per node, not per pod.'}
      ],
      cause: {options: [
        'The payment provider is down.',
        'DNS resolution for api.payments.example is failing.',
        'Each node gets 64 NAT ports. With keep-alive off, every call opens a new connection whose port then sits in TIME_WAIT for 120s, so at 3× traffic Cloud NAT ran out of ports and dropped new connections.',
        'A NetworkPolicy blocks egress to the provider.'
      ], answer: 2},
      followup: {options: [
        'Add more NAT IP addresses and stop there.',
        'Move checkout to public nodes with external IPs.',
        'Restore connection reuse (keep-alive with an idle timeout shorter than the provider’s), use dynamic port allocation with a max, and alert on NAT dropped allocations and port usage per VM.',
        'Raise the payments client timeout to 30s.'
      ], answer: 2, why: 'Port exhaustion was the cause, and disabling keep-alive was the amplifier. More IPs help only if ports per VM change too. Public nodes trade a capacity problem for a security one. Reusing connections cuts port demand by orders of magnitude, and the alert makes the next limit visible before customers notice.'},
      expert: {
        path: [
          ['dash', 'Only external calls fail, so look at the path out of the VPC.'],
          ['logs', 'connect ETIMEDOUT means the SYN got no answer. This is a network-layer failure.'],
          ['natlogs', 'NAT is dropping allocations: it has run out of ports.'],
          ['natconf', '64 ports per VM, no dynamic allocation, 120s TIME_WAIT.'],
          ['nat-update', 'Give each VM more ports, now.'],
          ['natlogs', 'Verify there are no new drops, and that payment errors are back to baseline.'],
          ['code', 'Then fix the amplifier: restore keep-alive, carefully, with an idle timeout.']
        ],
        update: '18:41 UTC: Mitigated. From 18:10, about 12% of card payments failed during promo traffic because our network gateway ran out of outbound connection capacity. We increased that capacity at 18:37 and payment errors are back to normal (0.2%). Customers who saw an error can retry. Next: we will restore connection reuse in our payments client this week. Next update tomorrow 10:00.',
        mechanism: 'Cloud NAT maps each outbound connection to a (NAT IP, source port) pair. Each VM gets a fixed block of ports (64 by default), shared by every pod on that node, and concurrent connections to the same destination IP and port each need their own. A closed connection holds its port for tcpTimeWaitTimeoutSec (120s). Without keep-alive, ports in use ≈ connection rate × (request time + 120s). At 3× traffic a dense node ran through 64 ports. NAT dropped the SYNs, and the app reported them as connect ETIMEDOUT.',
        trap: 'Scaling pods on the same nodes splits the same 64 ports among more callers. Raising timeouts holds ports and request slots longer. The symptom says “payment provider timeout”, but the cause is inside your own VPC.',
        staff: 'Every NAT, load balancer and connection pool has a finite table. Know where yours are, graph their utilisation, and treat “disable keep-alive” as a change that needs a capacity review.',
        interview: 'This shows networking depth: explain SNAT, ephemeral ports, TIME_WAIT and connection reuse. “Connect timeout or read timeout?” tells you which layer failed, and it is a great diagnostic question to ask out loud.'
      }
    },
    {
      id: 'retry-storm',
      title: 'The retry storm',
      level: 'Advanced', sev: 'SEV-1', weeks: [8, 16, 18], par: 12,
      service: 'llm-gateway · internal gateway to a model provider',
      skills: ['Flags are deploys', 'Retry amplification', 'Backoff, jitter, retry budgets'],
      impact: {perMinute: 520, unit: 'agent requests failed'},
      page: {at: '14:19', title: 'agent sessions failing 64%: 429 Too Many Requests from model provider', body: 'The model provider’s status page is green. Their support says our org is “well above” its usual request rate.'},
      brief: ['agent-runtime calls llm-gateway, which calls the model provider’s API.', 'The gateway retries failed calls (llm.max_attempts) and enforces a per-call timeout (llm.request_timeout_ms).', 'User traffic looks normal.'],
      path: ['agent-runtime', 'llm-gateway', 'Retries', 'Model provider'],
      clues: [
        {id: 'amplify', text: 'Gateway → provider calls are 4.1× baseline while user traffic is flat.'},
        {id: 'timeout', text: 'The client timeout is 2s, but the model’s median latency is 3.4s.'},
        {id: 'retryafter', text: 'Retries fire immediately and ignore the provider’s retry-after header.'},
        {id: 'change', text: 'At 14:02 an experiment changed llm.request_timeout_ms from 30000 to 2000.'}
      ],
      starter: ['dash llm-gateway', 'kubectl logs deploy/llm-gateway -n ai --tail=5', 'flags history'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash llm-gateway', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'amplify',
          out: `llm-gateway · last 60 min
user sessions/min     ▅▅▅▅▅▅▅▅▅▅   normal
gateway → provider    ▃▃▃▃▅▇████   4.1× baseline req/s
provider 429s         ▁▁▁▁▃▆████   58%
client timeouts       ▁▁▁▁▆█████   71% of attempts
provider p50 latency  ▅▅▅▅▅▅▅▆▆▆   3.4s`,
          when: {mitigated: `llm-gateway · last 60 min                     flag revert ▼
user sessions/min     ▅▅▅▅▅▅▅▅▅▅   normal
gateway → provider    ▃▅▇█████▃▃   1.05× baseline
provider 429s         ▁▃▆█████▂▁   0.3% (retry-after windows expiring)
client timeouts       ▁▆██████▁▁   0.4%
provider p50 latency  ▅▅▅▆▆▆▆▆▅▅   3.1s`}, verify: true},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs deploy/llm-gateway -n ai --tail=5', desc: 'Recent logs', t: 1, tag: 'signal', clue: 'timeout',
          out: `WARN  [ProviderClient] attempt 1/4 timed out after 2000ms model=large-2 session=s_1f9e
WARN  [ProviderClient] attempt 2/4 timed out after 2000ms model=large-2 session=s_1f9e
WARN  [ProviderClient] attempt 3/4 failed: 429 Too Many Requests (retry-after: 20) session=s_1f9e
WARN  [ProviderClient] attempt 4/4 failed: 429 Too Many Requests (retry-after: 20) session=s_1f9e
ERROR [Gateway] session=s_1f9e failed after 4 attempts in 4.1s`},
        {id: 'retry-code', keys: ['cat', 'retry'], cmd: 'cat src/provider/retry.ts', desc: 'Read the retry policy', t: 2, tag: 'signal', clue: 'retryafter',
          out: `export async function withRetry<T>(fn: () => Promise<T>, attempts = flags.int('llm.max_attempts')) {
  for (let i = 1; ; i++) {
    try { return await fn(); }
    catch (err) {
      if (i >= attempts || !isRetryable(err)) throw err;  // timeouts and 429 are "retryable"
      // TODO: backoff
    }
  }
}`},
        {id: 'history', keys: ['flags', 'history'], cmd: 'flags history', desc: 'Recent feature-flag changes', t: 1, tag: 'signal', clue: 'change',
          out: `TIME (UTC)     ACTOR                 FLAG                      OLD      NEW
14:02:11 today exp-runner@acme       llm.request_timeout_ms    30000    2000
3 days ago     platform-team         agent.parallel_tools      off      on
11 Nov         platform-team         llm.max_attempts          2        4`,
          note: 'exp-runner applies latency experiments. This one was meant for the staging tenant.'},
        {id: 'flags', keys: ['flags', 'list'], cmd: 'flags list', desc: 'Current feature flags', t: 1, tag: 'noise',
          out: `FLAG                       VALUE
agent.parallel_tools       on
llm.max_attempts           4
llm.request_timeout_ms     2000
llm.model_default          large-2`},
        {id: 'deploys', keys: ['kubectl', 'rollout', 'history'], cmd: 'kubectl rollout history deployment/llm-gateway -n ai', desc: 'Deployment revisions', t: 1, tag: 'noise',
          out: `deployment.apps/llm-gateway
REVISION  CHANGE-CAUSE
22        v1.8.3 (metrics labels)
23        v1.9.0 (streaming usage accounting)   ← 2 days ago`,
          note: 'No deploy for two days. If you only look at deploys, you will miss config and flag changes.'},
        {id: 'revert', keys: ['flags', 'set', 'timeout'], re: 'timeout_ms\\s+[1-9]\\d{4,}', cmd: 'flags set llm.request_timeout_ms 30000', desc: 'Set a feature flag', t: 1, tag: 'fix', sets: ['mitigated'],
          out: `llm.request_timeout_ms: 2000 → 30000 (by you)`,
          note: 'First attempts now complete. Retries collapse, and 429s fade as the provider’s retry-after windows expire.'},
        {id: 'attempts', keys: ['flags', 'set', 'attempts'], cmd: 'flags set llm.max_attempts 1', desc: 'Set a feature flag', t: 1, tag: 'partial', rate: 0.75,
          out: `llm.max_attempts: 4 → 1 (by you)`,
          note: 'The amplification stops, but with a 2s timeout ~70% of first attempts still time out. Sessions keep failing.'},
        {id: 'undo', keys: ['kubectl', 'rollout', 'undo'], cmd: 'kubectl rollout undo deployment/llm-gateway -n ai', desc: 'Roll back the deployment', t: 3, tag: 'noise',
          out: `deployment.apps/llm-gateway rolled back`,
          note: 'v1.8.3 reads the same flags. Nothing changes except a few minutes lost and in-flight streams dropped.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/llm-gateway --replicas=20 -n ai', desc: 'Change the replica count', t: 2, tag: 'risky', harm: true, rate: 1.3,
          out: `deployment.apps/llm-gateway scaled`,
          note: 'More gateways means more concurrent retriers hitting a provider that is already rate-limiting you.'}
      ],
      cause: {options: [
        'The model provider cut our rate limit.',
        'A flag change cut the request timeout to 2s, below the model’s normal latency. Nearly every call timed out and was retried up to 4 times without backoff, quadrupling traffic until the provider rate-limited us.',
        'A surge in user traffic.',
        'The gateway pods are CPU throttled.'
      ], answer: 1},
      followup: {options: [
        'Remove retries entirely.',
        'Negotiate a 4× higher rate limit.',
        'Treat flag changes like deploys (review, staged rollout, annotations on dashboards), and use exponential backoff with jitter, honour retry-after, and cap retries with a retry budget.',
        'Lower llm.max_attempts to 2.'
      ], answer: 2, why: 'Retries are useful. Unbounded, synchronized retries are the problem, and an unreviewed flag change was the trigger. Budgets, backoff and change visibility fix both. More quota pays for your bug.'},
      expert: {
        path: [
          ['dash', 'Provider calls are 4× while users are flat: something is multiplying calls.'],
          ['logs', 'Attempts time out at 2s against a 3.4s median, then hit 429s.'],
          ['history', 'What changed? A flag at 14:02, not a deploy.'],
          ['revert', 'Revert the change. It is the cheapest, most reversible mitigation.'],
          ['dash', 'Verify that the provider rate is back to ~1× and 429s are fading.'],
          ['retry-code', 'Then fix the amplifier: backoff, jitter, retry-after and a budget.']
        ],
        update: '14:27 UTC: Mitigated. From 14:03, up to 64% of agent requests failed. A configuration change made our gateway give up on model calls too early and retry them aggressively, so the model provider throttled us. We reverted the change at 14:24, and error rates are back to normal. Next: add review for this class of configuration and backoff to our retries. Next update tomorrow 10:00.',
        mechanism: 'Retries multiply load. With a 2s timeout and a 3.4s median, ~70% of first attempts fail, and each is retried immediately up to 3 more times, so the provider sees ~3–4× normal traffic exactly when it is strained. A client timeout doesn’t cancel the work at the provider, so abandoned generations still consume capacity. 429s trigger more retries: a positive feedback loop.',
        trap: 'Rolling back code does nothing because the change was a flag. Scaling the gateway adds more retriers. Cutting retries alone leaves the 2s timeout failing most calls.',
        staff: 'Changes trigger most outages (the Google SRE book puts it at roughly 70%), and flag changes are changes. Annotate dashboards with flag changes as well as deploys, require review for risky flags, and give every client a retry budget.',
        interview: 'Distributed systems interviews love retries: idempotency, exponential backoff with jitter, retry budgets, circuit breakers and load shedding. Tie it to LLM serving: abandoned requests still burn GPU time.'
      }
    },
    {
      id: 'wal-slot',
      title: 'Disk at 97%',
      level: 'Advanced', sev: 'SEV-2', weeks: [19, 20, 22], par: 16,
      service: 'orders-db · Cloud SQL for PostgreSQL',
      skills: ['Replication slots and WAL', 'Owners of one-way decisions', 'Moves that make it worse'],
      impact: {perMinute: 0, unit: 'failed orders', deadline: 50, after: 90},
      page: {at: '15:10', title: 'Cloud SQL orders-db: disk utilization 97% (485 / 500 GB)', body: 'At the current growth rate the disk is full in about 50 minutes. When it fills, Postgres stops accepting writes and every order fails.'},
      brief: ['Storage auto-increase is off on orders-db (cost policy).', 'An analytics CDC pipeline (Debezium → warehouse) reads orders-db through logical replication.', 'Analytics is mid-migration to ClickHouse. Their on-call is reachable with: page analytics-oncall.'],
      path: ['orders-service', 'Postgres', 'WAL', 'Replication slot', 'CDC connector'],
      clues: [
        {id: 'wal', text: 'Table data is flat at 68 GB. WAL accounts for the growth.'},
        {id: 'slot', text: 'An inactive logical replication slot is retaining 409 GB of WAL.'},
        {id: 'paused', text: 'The CDC connector was paused 5 days ago and its old sink is decommissioned.'},
        {id: 'oneway', text: 'Cloud SQL storage can grow but never shrink. Dropping a slot loses the CDC position.'}
      ],
      starter: ['dash orders-db', `psql -c "select slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) from pg_replication_slots"`, 'cat runbook.md'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash orders-db', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'wal',
          out: `orders-db · last 7 days
disk used        ▃▄▄▅▅▆▆▇▇█   97% (485 / 500 GB), ~9 GB/hour
table data       ▃▃▃▃▃▃▃▃▃▃   68 GB, flat
WAL on disk      ▁▂▃▄▅▅▆▇▇█   ~412 GB
write tps        ▅▅▅▅▅▅▅▅▅▅   normal`,
          when: {dropped: `orders-db · last 7 days                   slot dropped ▼
disk used        ▄▅▅▆▆▇▇█▂▂   16% of disk
table data       ▃▃▃▃▃▃▃▃▃▃   68 GB
WAL on disk      ▂▃▄▅▅▆▇█▁▁   ~3 GB`,
          mitigated: `orders-db · last 7 days                   storage 1000 GB ▼
disk used        ▃▄▅▅▆▇▇█▅▅   49% (490 / 1000 GB), still ~9 GB/hour
table data       ▃▃▃▃▃▃▃▃▃▃   68 GB, flat
WAL on disk      ▁▂▃▄▅▆▇▇██   ~414 GB and growing`}, verify: true},
        {id: 'slots', keys: ['psql', 'replication_slots'], cmd: `psql -c "select slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) as retained from pg_replication_slots"`, desc: 'Replication slots and the WAL they retain', t: 2, tag: 'signal', clue: 'slot',
          out: `     slot_name      | active | retained
--------------------+--------+----------
 debezium_analytics | f      | 409 GB
(1 row)`,
          when: {dropped: ` slot_name | active | retained
-----------+--------+----------
(0 rows)`}},
        {id: 'sizes', keys: ['psql', 'database_size'], cmd: `psql -c "select pg_size_pretty(pg_database_size('orders'))"`, desc: 'Size of the database itself', t: 1, tag: 'signal', clue: 'wal',
          out: ` pg_size_pretty
----------------
 68 GB
(1 row)`},
        {id: 'connector', keys: ['curl', 'connector'], cmd: 'curl -s http://connect.analytics:8083/connectors/orders-cdc/status', desc: 'CDC connector status', t: 1, tag: 'signal', clue: 'paused',
          out: `{"name":"orders-cdc","connector":{"state":"PAUSED","worker_id":"10.8.4.17:8083"},"tasks":[{"id":0,"state":"PAUSED"}],"type":"source"}`,
          note: 'Paused 5 days ago (ANA-412: “pause orders-cdc during ClickHouse cutover”). Nobody resumed it.'},
        {id: 'resume', keys: ['curl', 'connectors', 'resume'], cmd: 'curl -X PUT http://connect.analytics:8083/connectors/orders-cdc/resume', desc: 'Resume the CDC connector', t: 2, tag: 'noise',
          out: `HTTP/1.1 202 Accepted
(30s later) {"tasks":[{"id":0,"state":"FAILED","trace":"org.apache.kafka.connect.errors.ConnectException: Connection refused: legacy-warehouse.internal:5439"}]}`,
          note: 'The connector’s downstream was decommissioned during the migration. Resuming can’t consume the backlog.'},
        {id: 'runbook', keys: ['cat', 'runbook'], cmd: 'cat runbook.md', desc: 'The database runbook', t: 1, tag: 'signal', clue: 'oneway',
          out: `# orders-db runbook
## Disk filling
1. Find what is growing: data, WAL, temp files.
2. Buy time first: gcloud sql instances patch orders-db --storage-size=<GB>
   NOTE: Cloud SQL storage cannot be decreased. Each 100 GB is a recurring monthly cost.
3. Never delete rows or VACUUM FULL to free space during an incident (more WAL, needs free space).
4. Replication slots belong to their consumers. Agree with the owner before dropping one.`},
        {id: 'grow', keys: ['gcloud', 'sql', 'storage-size'], cmd: 'gcloud sql instances patch orders-db --storage-size=1000', desc: 'Increase instance storage', t: 4, tag: 'fix', sets: ['mitigated'],
          out: `The following message will be used for the patch API method.
{"name": "orders-db", "settings": {"dataDiskSizeGb": "1000"}}
Patching Cloud SQL instance...done.
Updated [https://sqladmin.googleapis.com/sql/v1beta4/projects/acme-prod/instances/orders-db].`,
          note: 'Customers are safe for days: no restart, no risk to orders. It is a one-way door for cost, though: the extra 500 GB can never be removed from this instance.'},
        {id: 'page', keys: ['page', 'analytics'], cmd: 'page analytics-oncall "orders-db disk 97%: inactive slot debezium_analytics retains 409 GB. OK to drop it?"', desc: 'Page another team', t: 3, tag: 'signal', sets: ['owner'],
          out: `Paged analytics-oncall… acknowledged in 2m.
analytics-oncall: "Legacy warehouse is gone. ClickHouse will start from a fresh snapshot anyway. OK to drop debezium_analytics. We'll recreate CDC with a WAL cap next week."`},
        {id: 'drop', keys: ['psql', 'drop_replication_slot'], cmd: `psql -c "select pg_drop_replication_slot('debezium_analytics')"`, desc: 'Drop a replication slot', t: 1, tag: 'fix', sets: ['mitigated', 'dropped'], harmUnless: 'owner',
          out: ` pg_drop_replication_slot
--------------------------

(1 row)`,
          note: 'WAL segments are recycled at the next checkpoint and the disk frees up within minutes. The CDC consumer has permanently lost its position and must re-snapshot.'},
        {id: 'checkpoint', keys: ['psql', 'checkpoint'], cmd: 'psql -c "CHECKPOINT"', desc: 'Force a checkpoint', t: 1, tag: 'noise',
          out: `CHECKPOINT`, note: 'A checkpoint can recycle WAL only once no slot needs it. The slot still needs all 409 GB.'},
        {id: 'delete', keys: ['psql', 'delete'], cmd: `psql -c "delete from orders where created_at < now() - interval '2 years'"`, desc: 'Delete old rows', t: 3, tag: 'risky', harm: true, deadlineDelta: -8,
          out: `DELETE 4128830`, note: 'Deleting 4M rows wrote ~6 GB of new WAL, which the slot retains, and freed nothing on disk (the dead rows wait for vacuum). You just shortened the time to full.'},
        {id: 'vacuum', keys: ['psql', 'vacuum'], cmd: 'psql -c "VACUUM FULL orders"', desc: 'Rewrite a table to reclaim space', t: 3, tag: 'risky', harm: true, deadlineDelta: -3,
          out: `ERROR:  could not extend file "base/16384/2619931": No space left on device
HINT:  Check free disk space.`,
          note: 'VACUUM FULL writes a complete new copy of the table first and holds an exclusive lock, blocking every order while it runs. It needs free space you don’t have.'}
      ],
      cause: {options: [
        'Order volume growth filled the disk with table data.',
        'A paused CDC connector left an inactive logical replication slot that forces Postgres to keep every WAL segment written since it paused.',
        'Autovacuum is broken, so dead rows are bloating the tables.',
        'Cloud SQL backups are stored on the instance disk.'
      ], answer: 1},
      followup: {options: [
        'Turn on storage auto-increase and move on.',
        'Delete orders older than a year every week.',
        'Alert on inactive slots and retained WAL per slot, cap retained WAL (max_slot_wal_keep_size where your platform allows it), and make pausing a CDC connector a tracked change with an owner and an expiry.',
        'Run VACUUM FULL nightly.'
      ], answer: 2, why: 'Auto-increase would have silently grown the disk to ~900 GB, a bill that can’t be undone. The slot was the cause, and the missing signal was “inactive slot retaining WAL”. Deleting rows and VACUUM FULL attack table size, which was never the problem.'},
      expert: {
        path: [
          ['dash', 'Data is flat and WAL is growing, so this isn’t organic growth.'],
          ['slots', 'An inactive slot is holding 409 GB.'],
          ['runbook', 'Buy time first, and treat the slot as somebody else’s decision.'],
          ['grow', 'More disk makes customers safe in minutes. Name the cost, because it is permanent.'],
          ['page', 'Bring in the slot’s owner and agree the one-way decision together.'],
          ['drop', 'With consent, drop the slot. WAL is recycled.'],
          ['dash', 'Verify that the disk is falling and writes are healthy.']
        ],
        update: '15:31 UTC: Mitigated, no customer impact. The orders database was ~50 minutes from running out of disk because a paused analytics data feed made it retain old change logs. We added disk at 15:18 and, with the analytics team, removed the stale feed at 15:27. Disk usage is now 16%. Analytics data will be re-synced by their team. Next: alerting on this condition and a cost review of the extra disk.',
        mechanism: 'A logical replication slot is a promise to keep every WAL record until the consumer confirms it. Postgres keeps that promise even when the consumer has been paused for five days, so WAL grows with every write while table data stays flat. When the disk fills, Postgres can’t write WAL and stops accepting writes.',
        trap: 'Deleting old rows or running VACUUM FULL generates more WAL and needs free space, so both bring the outage closer. CHECKPOINT can’t recycle WAL a slot still needs. Dropping the slot works instantly, but it is another team’s irreversible decision: they lose their position and must re-snapshot.',
        staff: 'Under time pressure, take the step that is reversible for customers first (more disk), then make the one-way decision with its owner. Name the cost: Cloud SQL storage can’t shrink, so the extra 500 GB stays on the bill until you migrate.',
        interview: 'This shows depth on WAL, replication slots and CDC, plus judgment about one-way doors, owners and cost. It is a strong behavioral story for “a decision you made with incomplete information under time pressure.”'
      }
    },
    {
      id: 'cert-expiry',
      title: 'All green, nothing arriving',
      level: 'Core', sev: 'SEV-2', weeks: [2, 17, 18], par: 14,
      service: 'partner-webhooks · NestJS behind ingress-nginx on GKE, cert-manager',
      skills: ['openssl s_client and SNI', 'cert-manager: Certificate to Challenge', 'Probes that skip the edge'],
      impact: {perMinute: 226, unit: 'partner webhooks rejected'},
      page: {at: '07:52', title: 'partner-webhooks: inbound events −94% vs same hour last week', body: 'Error rate 0%, every pod Ready, uptime check green. Two partners have emailed support about “TLS handshake failure” when calling hooks.acme.example.'},
      brief: ['partner-webhooks receives payment and shipping callbacks from 6 partners at https://hooks.acme.example (~240 events/min at this hour).', 'TLS terminates at ingress-nginx, shared by every public host. cert-manager gets the certificate from Let’s Encrypt through a DNS-01 ClusterIssuer on Cloud DNS.', 'The DNS-01 solver authenticates as dns01-solver@acme-prod.iam.gserviceaccount.com with a JSON key stored in a Secret.', 'Partners retry failed webhooks with backoff: most for 72 hours, one for 24.'],
      path: ['Partner', 'Load balancer', 'ingress-nginx', 'partner-webhooks'],
      clues: [
        {id: 'silent', text: 'Inbound volume fell off a cliff at 05:13 while the error rate stayed at 0%: the failing requests never reach the app.'},
        {id: 'expired', text: 'The edge serves a Let’s Encrypt certificate that expired at 05:12:44 UTC today.'},
        {id: 'probes', text: 'The uptime check and the pod probes call :8080 over plain HTTP. Nothing that watches this service goes through TLS at the edge.'},
        {id: 'stuck', text: 'cert-manager is stuck mid-renewal: the Certificate is not Ready and its Order and Challenge sit in pending.'},
        {id: 'creds', text: 'The DNS-01 Challenge cannot publish its TXT record: Google rejects the solver’s key with invalid_grant.'},
        {id: 'disabled', text: 'The solver’s only key was disabled on 3 Nov by a key-hygiene job, two days before the renewal window opened.'}
      ],
      starter: ['dash partner-webhooks', 'curl -v https://hooks.acme.example/healthz', 'kubectl get pods -n partners'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash partner-webhooks', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'silent',
          out: `partner-webhooks · last 6h
inbound events/min  ▂▂▂▃▃▁▁▁▁▁▁▁▁▁   14 since 05:13  (same hour last week: 240)
5xx rate            ▁▁▁▁▁▁▁▁▁▁▁▁▁▁   0.0%
p99 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▂▂   38ms
ready pods          ██████████████   3 / 3
uptime check        ██████████████   100%`,
          when: {mitigated: `partner-webhooks · last 6h                     new certificate ▼
inbound events/min  ▂▂▂▃▃▁▁▁▁▁▁▁▃█   1,910  (partners replaying their retries)
5xx rate            ▁▁▁▁▁▁▁▁▁▁▁▁▂▁   0.1%
p99 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▅▃   92ms
ready pods          ██████████████   3 / 3`}, verify: true,
          note: 'The 14 events/min that still arrive come from one partner whose HTTP client skips certificate verification. That is their security bug, not a health signal.'},
        {id: 'curl', keys: ['curl', 'hooks'], cmd: 'curl -v https://hooks.acme.example/healthz', desc: 'Call the public endpoint the way partners do', t: 1, tag: 'signal', clue: 'expired',
          out: `*   Trying 198.51.100.24:443...
* Connected to hooks.acme.example (198.51.100.24) port 443
* ALPN: curl offers h2,http/1.1
* TLSv1.3 (OUT), TLS handshake, Client hello (1):
* TLSv1.3 (IN), TLS handshake, Server hello (2):
* TLSv1.3 (IN), TLS handshake, Certificate (11):
* TLSv1.3 (OUT), TLS alert, certificate expired (557):
* SSL certificate problem: certificate has expired
curl: (60) SSL certificate problem: certificate has expired
More details here: https://curl.se/docs/sslcerts.html`,
          when: {mitigated: `*   Trying 198.51.100.24:443...
* Connected to hooks.acme.example (198.51.100.24) port 443
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384
* Server certificate:
*  subject: CN=hooks.acme.example
*  expire date: Mar  5 07:01:11 2027 GMT
*  issuer: C=US; O=Let's Encrypt; CN=R11
*  SSL certificate verify ok.
> GET /healthz HTTP/2
< HTTP/2 200
{"status":"ok"}`,
          selfsigned: `*   Trying 198.51.100.24:443...
* Connected to hooks.acme.example (198.51.100.24) port 443
* TLSv1.3 (IN), TLS handshake, Certificate (11):
* SSL certificate problem: self-signed certificate
curl: (60) SSL certificate problem: self-signed certificate`,
          fakecert: `*   Trying 198.51.100.24:443...
* Connected to hooks.acme.example (198.51.100.24) port 443
* TLSv1.3 (IN), TLS handshake, Certificate (11):
* SSL certificate problem: self-signed certificate
curl: (60) SSL certificate problem: self-signed certificate`}, verify: true,
          note: 'It fails inside the TLS handshake, before any HTTP request exists. That is why the app logs nothing and the 5xx rate is 0%.'},
        {id: 'openssl', keys: ['openssl', 's_client', 'servername'], cmd: 'openssl s_client -connect hooks.acme.example:443 -servername hooks.acme.example </dev/null', desc: 'Inspect the certificate the edge serves for this host', t: 1, tag: 'signal', clue: 'expired',
          out: `CONNECTED(00000003)
depth=0 CN = hooks.acme.example
verify error:num=10:certificate has expired
notAfter=Dec  5 05:12:44 2026 GMT
---
Certificate chain
 0 s:CN = hooks.acme.example
   i:C = US, O = Let's Encrypt, CN = R11
   v:NotBefore: Sep  6 05:12:45 2026 GMT; NotAfter: Dec  5 05:12:44 2026 GMT
 1 s:C = US, O = Let's Encrypt, CN = R11
   i:C = US, O = Internet Security Research Group, CN = ISRG Root X1
---
Verify return code: 10 (certificate has expired)`,
          when: {mitigated: `CONNECTED(00000003)
depth=2 C = US, O = Internet Security Research Group, CN = ISRG Root X1
depth=1 C = US, O = Let's Encrypt, CN = R11
depth=0 CN = hooks.acme.example
---
Certificate chain
 0 s:CN = hooks.acme.example
   i:C = US, O = Let's Encrypt, CN = R11
   v:NotBefore: Dec  5 07:01:12 2026 GMT; NotAfter: Mar  5 07:01:11 2027 GMT
 1 s:C = US, O = Let's Encrypt, CN = R11
   i:C = US, O = Internet Security Research Group, CN = ISRG Root X1
---
Verify return code: 0 (ok)`,
          selfsigned: `CONNECTED(00000003)
depth=0 CN = hooks.acme.example
verify error:num=18:self-signed certificate
---
Certificate chain
 0 s:CN = hooks.acme.example
   i:CN = hooks.acme.example
   v:NotBefore: Dec  5 08:03:40 2026 GMT; NotAfter: Mar  5 08:03:40 2027 GMT
---
Verify return code: 18 (self-signed certificate)`,
          fakecert: `CONNECTED(00000003)
depth=0 O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
verify error:num=18:self-signed certificate
---
Certificate chain
 0 s:O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
   i:O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
---
Verify return code: 18 (self-signed certificate)`}, verify: true,
          note: '-servername sends SNI, the hostname the client asks for. ingress-nginx uses it to pick the certificate, exactly as partners’ clients do.'},
        {id: 'nosni', keys: ['openssl', 's_client'], cmd: 'openssl s_client -connect hooks.acme.example:443 </dev/null', desc: 'Inspect the edge certificate without SNI', t: 1, tag: 'noise',
          out: `CONNECTED(00000003)
depth=0 O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
verify error:num=18:self-signed certificate
---
Certificate chain
 0 s:O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
   i:O = Acme Co, CN = Kubernetes Ingress Controller Fake Certificate
---
Verify return code: 18 (self-signed certificate)`,
          note: 'Without -servername there is no SNI, so ingress-nginx cannot tell which host you mean and serves its default “fake” certificate (Acme Co is its placeholder, not you). This is not the bug. Always pass -servername to see what clients see.'},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], cmd: 'kubectl get pods -n partners', desc: 'List pods', t: 1, tag: 'noise',
          out: `NAME                                READY   STATUS    RESTARTS   AGE
partner-webhooks-7b9c6d5f8-k2x4q    1/1     Running   0          6d
partner-webhooks-7b9c6d5f8-q8wn3    1/1     Running   0          6d
partner-webhooks-7b9c6d5f8-z5r7m    1/1     Running   0          6d`,
          note: 'Ready means the readiness probe (GET :8080/ready, plain HTTP) passes. TLS ends at ingress-nginx, before the pod, so the pods can be perfect while every partner fails.'},
        {id: 'uptime', keys: ['gcloud', 'uptime'], cmd: 'gcloud monitoring uptime list-configs --filter="displayName:partner-webhooks"', desc: 'What does the uptime check actually call?', t: 1, tag: 'signal', clue: 'probes',
          out: `displayName: partner-webhooks /healthz
httpCheck:
  path: /healthz
  port: 8080
  requestMethod: GET
  useSsl: false
monitoredResource:
  type: servicedirectory_service
  labels: {namespace_name: gke-prod, service_name: partner-webhooks}
period: 60s`,
          note: 'A private uptime check against the Service, over HTTP. It proves the app answers. It cannot see the certificate partners get, because it never passes through the edge.'},
        {id: 'certs', keys: ['kubectl', 'get'], re: 'certificate|challenge|\\border', cmd: 'kubectl get certificate,certificaterequest,order,challenge -n partners', desc: 'cert-manager resources for this namespace', t: 1, tag: 'signal', clue: 'stuck',
          out: `NAME                                               READY   SECRET                 AGE
certificate.cert-manager.io/partner-webhooks-tls   False   partner-webhooks-tls   2y

NAME                                                            APPROVED   DENIED   READY   ISSUER        AGE
certificaterequest.cert-manager.io/partner-webhooks-tls-4nq7x   True                False   letsencrypt   2d

NAME                                                               STATE     AGE
order.acme.cert-manager.io/partner-webhooks-tls-4nq7x-2917440185   pending   2d

NAME                                                                                STATE     DOMAIN               AGE
challenge.acme.cert-manager.io/partner-webhooks-tls-4nq7x-2917440185-1458021393   pending   hooks.acme.example   2d`,
          when: {mitigated: `NAME                                               READY   SECRET                 AGE
certificate.cert-manager.io/partner-webhooks-tls   True    partner-webhooks-tls   2y

NAME                                                            APPROVED   DENIED   READY   ISSUER        AGE
certificaterequest.cert-manager.io/partner-webhooks-tls-4nq7x   True                True    letsencrypt   2d

NAME                                                               STATE   AGE
order.acme.cert-manager.io/partner-webhooks-tls-4nq7x-2917440185   valid   2d`,
          selfsigned: `NAME                                               READY   SECRET                 AGE
certificate.cert-manager.io/partner-webhooks-tls   True    partner-webhooks-tls   2y

NAME                                                            APPROVED   DENIED   READY   ISSUER       AGE
certificaterequest.cert-manager.io/partner-webhooks-tls-9w2rb   True                True    selfsigned   40s`,
          fakecert: `NAME                                               READY   SECRET                 AGE
certificate.cert-manager.io/partner-webhooks-tls   False   partner-webhooks-tls   2y

NAME                                                            APPROVED   DENIED   READY   ISSUER        AGE
certificaterequest.cert-manager.io/partner-webhooks-tls-h7c4m   True                False   letsencrypt   50s

NAME                                                                                STATE     DOMAIN               AGE
challenge.acme.cert-manager.io/partner-webhooks-tls-h7c4m-1170583342-3348120057   pending   hooks.acme.example   48s`},
          note: 'ACME issuance is a chain: Certificate → CertificateRequest → Order → Challenge. Follow it to the first link that is stuck, and describe that one.'},
        {id: 'describe-cert', keys: ['kubectl', 'describe', 'certificate'], cmd: 'kubectl describe certificate partner-webhooks-tls -n partners', desc: 'Certificate conditions, dates and events', t: 2, tag: 'signal', clue: 'stuck',
          out: `Name:         partner-webhooks-tls
Namespace:    partners
Spec:
  Common Name:  hooks.acme.example
  Issuer Ref:   ClusterIssuer/letsencrypt
  Secret Name:  partner-webhooks-tls
Status:
  Conditions:
    Type:     Ready
    Status:   False
    Reason:   Expired
    Message:  Certificate expired on 2026-12-05 05:12:44 UTC
    Type:     Issuing
    Status:   True
    Reason:   Renewing
    Message:  Renewing certificate as renewal was scheduled at 2026-11-05 05:12:44 +0000 UTC
  Failed Issuance Attempts:  4
  Not After:                 2026-12-05T05:12:44Z
  Renewal Time:              2026-11-05T05:12:44Z
Events:
  Type     Reason     Age   From                                       Message
  Normal   Issuing    30d   cert-manager-certificates-trigger          Renewing certificate as renewal was scheduled at 2026-11-05 05:12:44 +0000 UTC
  Warning  Failed     2d    cert-manager-certificates-issuing          The certificate request has failed to complete and will be retried: order is in "expired" state
  Normal   Requested  2d    cert-manager-certificates-request-manager  Created new CertificateRequest resource "partner-webhooks-tls-4nq7x"`,
          when: {mitigated: `Name:         partner-webhooks-tls
Namespace:    partners
Status:
  Conditions:
    Type:     Ready
    Status:   True
    Reason:   Ready
    Message:  Certificate is up to date and has not expired
  Not After:     2027-03-05T07:01:11Z
  Not Before:    2026-12-05T07:01:12Z
  Renewal Time:  2027-02-03T07:01:11Z
Events:
  Normal   Issuing   3m   cert-manager-certificates-issuing   The certificate has been successfully issued`,
          selfsigned: `Name:         partner-webhooks-tls
Namespace:    partners
Spec:
  Issuer Ref:   ClusterIssuer/selfsigned
Status:
  Conditions:
    Type:     Ready
    Status:   True
    Reason:   Ready
    Message:  Certificate is up to date and has not expired
Events:
  Normal   Issuing   1m   cert-manager-certificates-trigger   Issuing certificate as Secret was previously issued by "ClusterIssuer.cert-manager.io/letsencrypt"
  Normal   Issuing   1m   cert-manager-certificates-issuing   The certificate has been successfully issued`,
          fakecert: `Name:         partner-webhooks-tls
Namespace:    partners
Status:
  Conditions:
    Type:     Ready
    Status:   False
    Reason:   DoesNotExist
    Message:  Issuing certificate as Secret does not exist
Events:
  Normal   Issuing    1m   cert-manager-certificates-trigger          Issuing certificate as Secret does not exist
  Normal   Requested  1m   cert-manager-certificates-request-manager  Created new CertificateRequest resource "partner-webhooks-tls-h7c4m"`},
          note: 'Renewal started 30 days ago and has failed ever since. Ready stayed True the whole time, because Ready only means “the certificate in the Secret is valid right now”. It turned False at 05:12, when partners were already failing. Let’s Encrypt stopped sending expiry emails in 2025, so no warning came from outside either.'},
        {id: 'challenge', keys: ['kubectl', 'describe', 'challenge'], cmd: 'kubectl describe challenge -n partners', desc: 'Why is the ACME challenge stuck?', t: 2, tag: 'signal', clue: 'creds',
          out: `Name:         partner-webhooks-tls-4nq7x-2917440185-1458021393
Namespace:    partners
Spec:
  Dns Name:  hooks.acme.example
  Solver:
    dns01:
      Cloud DNS:
        Project:  acme-dns
        Service Account Secret Ref:
          Key:   key.json
          Name:  clouddns-dns01-solver-svc-acct
  Type:      DNS-01
Status:
  Presented:   false
  Processing:  true
  Reason:      oauth2: cannot fetch token: 400 Bad Request
               Response: {"error":"invalid_grant","error_description":"Invalid JWT Signature."}
  State:       pending
Events:
  Type     Reason        Age                 From                     Message
  Warning  PresentError  2m (x388 over 2d)   cert-manager-challenges  Error presenting challenge: oauth2: cannot fetch token: 400 Bad Request`,
          when: {mitigated: `No resources found in partners namespace.`},
          note: '“invalid_grant: Invalid JWT Signature” is Google’s answer when the key that signed the token request is disabled or deleted. Without a token the solver cannot create the _acme-challenge TXT record, so Let’s Encrypt has nothing to validate.'},
        {id: 'cm-logs', keys: ['kubectl', 'logs', 'cert-manager'], cmd: 'kubectl logs deploy/cert-manager -n cert-manager --tail=2', desc: 'cert-manager controller logs', t: 1, tag: 'signal', clue: 'creds',
          out: `E1205 07:49:31.402117       1 sync.go:190] "error presenting challenge" err="oauth2: cannot fetch token: 400 Bad Request\\nResponse: {\\"error\\":\\"invalid_grant\\",\\"error_description\\":\\"Invalid JWT Signature.\\"}" logger="cert-manager.challenges" resource_namespace="partners" resource_name="partner-webhooks-tls-4nq7x-2917440185-1458021393" type="DNS-01"
E1205 07:49:31.402388       1 controller.go:157] "re-queuing item due to error processing" err="oauth2: cannot fetch token: 400 Bad Request ..." logger="cert-manager.challenges" key="partners/partner-webhooks-tls-4nq7x-2917440185-1458021393"`,
          when: {mitigated: `I1205 08:00:58.118020       1 dns.go:90] "presenting DNS01 challenge for domain" logger="cert-manager.challenges.Present" dnsName="hooks.acme.example" type="DNS-01"
I1205 08:01:41.552907       1 acme.go:236] "certificate issued" logger="cert-manager.certificaterequests-issuer-acme.sign" resource_name="partner-webhooks-tls-4nq7x"`}},
        {id: 'secret', keys: ['kubectl', 'get', 'secret'], cmd: "kubectl get secret partner-webhooks-tls -n partners -o jsonpath='{.data.tls\\.crt}' | base64 -d | openssl x509 -noout -dates", desc: 'Dates of the certificate stored in the Secret', t: 1, tag: 'signal', clue: 'expired',
          out: `notBefore=Sep  6 05:12:45 2026 GMT
notAfter=Dec  5 05:12:44 2026 GMT`,
          when: {mitigated: `notBefore=Dec  5 07:01:12 2026 GMT
notAfter=Mar  5 07:01:11 2027 GMT`,
          selfsigned: `notBefore=Dec  5 08:03:40 2026 GMT
notAfter=Mar  5 08:03:40 2027 GMT`,
          fakecert: `Error from server (NotFound): secrets "partner-webhooks-tls" not found`},
          note: 'The Secret and the edge agree: ingress-nginx is serving exactly what cert-manager last stored. The problem is upstream of the ingress, in renewal.'},
        {id: 'keys', keys: ['gcloud', 'keys', 'list'], cmd: 'gcloud iam service-accounts keys list --iam-account=dns01-solver@acme-prod.iam.gserviceaccount.com --managed-by=user', desc: 'Keys of the DNS-01 solver’s service account', t: 1, tag: 'signal', clue: 'disabled',
          out: `KEY_ID                                    CREATED_AT            EXPIRES_AT            DISABLED
3f9c2a7e5b81d04c6e2f9a1b7d3c8e4f5a6b7c8d  2025-08-14T10:02:31Z  9999-12-31T23:59:59Z  True`,
          when: {mitigated: `KEY_ID                                    CREATED_AT            EXPIRES_AT            DISABLED
3f9c2a7e5b81d04c6e2f9a1b7d3c8e4f5a6b7c8d  2025-08-14T10:02:31Z  9999-12-31T23:59:59Z  False`},
          note: 'The solver’s only user-managed key, from August 2025. Security’s key-hygiene job (SEC-1180) disabled every user-managed key older than 90 days on 3 Nov, two days before this certificate’s renewal window opened. The ticket went to a team that no longer exists.'},
        {id: 'enable', keys: ['gcloud', 'keys', 'enable'], cmd: 'gcloud iam service-accounts keys enable 3f9c2a7e5b81d04c6e2f9a1b7d3c8e4f5a6b7c8d --iam-account=dns01-solver@acme-prod.iam.gserviceaccount.com', desc: 'Re-enable a service-account key', t: 4, tag: 'fix', sets: ['mitigated'],
          out: `Enabled key [3f9c2a7e5b81d04c6e2f9a1b7d3c8e4f5a6b7c8d] for service account [dns01-solver@acme-prod.iam.gserviceaccount.com].

(3 min later, cert-manager)
challenge  partner-webhooks-tls-4nq7x-…   presented → valid
order      partner-webhooks-tls-4nq7x-…   valid
certificate partners/partner-webhooks-tls  Ready=True, notAfter 2027-03-05T07:01:11Z`,
          note: 'One scoped key, re-enabled on purpose and reversible in one command. cert-manager retried the stalled Challenge by itself, the TXT record went up, Let’s Encrypt validated it, and ingress-nginx served the new Secret without a restart. Tell security in the incident channel now. Their job will disable the key again tonight, which is fine: the follow-up is Workload Identity, so there is no key left to disable.'},
        {id: 'renew', keys: ['cmctl', 'renew'], cmd: 'cmctl renew partner-webhooks-tls -n partners', desc: 'Force cert-manager to attempt issuance now', t: 1, tag: 'noise',
          out: `Manually triggered issuance of Certificate partners/partner-webhooks-tls`,
          note: 'Renew forces a fresh attempt. While the credential is broken, the new Challenge stalls on the same invalid_grant: a retry cannot fix a deterministic failure. Once the credential works, cert-manager retries on its own anyway.'},
        {id: 'selfsigned', keys: ['kubectl', 'patch', 'issuerref'], cmd: `kubectl patch certificate partner-webhooks-tls -n partners --type=merge -p '{"spec":{"issuerRef":{"name":"selfsigned","kind":"ClusterIssuer"}}}'`, desc: 'Point the Certificate at a different issuer', t: 2, tag: 'risky', harm: true, sets: ['selfsigned'],
          out: `certificate.cert-manager.io/partner-webhooks-tls patched`,
          note: 'The SelfSigned issuer needs no outside call, so a certificate lands in seconds and the Certificate turns Ready=True. The one cert-manager alert that was firing clears. Partners now fail with “x509: certificate signed by unknown authority”: nobody recovers, your best signal just went green, and this change has to be reverted later.'},
        {id: 'delete-secret', keys: ['kubectl', 'delete', 'secret'], cmd: 'kubectl delete secret partner-webhooks-tls -n partners', desc: 'Delete the TLS Secret to force a re-issue', t: 1, tag: 'risky', harm: true, sets: ['fakecert'],
          out: `secret "partner-webhooks-tls" deleted`,
          note: 'A popular tip for forcing a re-issue. cert-manager does start a new issuance, and it stalls on the same invalid_grant. Meanwhile ingress-nginx has no certificate for the host and serves its built-in “Kubernetes Ingress Controller Fake Certificate”. Partners still fail, now with “x509: certificate is valid for ingress.local”, which sends their engineers looking in the wrong place.'},
        {id: 'insecure', keys: ['page', 'partner-success'], cmd: 'page partner-success "Ask partners to turn off certificate verification for hooks.acme.example until we fix it"', desc: 'Page the partner team', t: 3, tag: 'risky', harm: true,
          out: `Paged partner-success… acknowledged in 3m.
partner-success: "Asked all six. Two refused: their security policy forbids it. One has turned verification off and says they will turn it back on after your fix. Three have not replied."`,
          note: 'You asked partners to accept any certificate for traffic that carries payment events. The one that agreed is now open to interception, and nothing guarantees they turn verification back on. The certificate is yours, and so is the fix.'}
      ],
      cause: {options: [
        'Let’s Encrypt had an outage and could not issue certificates.',
        'ingress-nginx cached an old certificate and needs a restart.',
        'A key-hygiene job disabled the service-account key cert-manager uses for DNS-01 challenges. Every renewal for 30 days failed quietly, and the certificate expired at the edge, where no probe looks.',
        'The partner-webhooks pods are failing their health checks, so the load balancer drops traffic.'
      ], answer: 2},
      followup: {options: [
        'Buy a commercial certificate with the longest validity available, so renewals are rare.',
        'Alert when a cert-manager Certificate’s Ready condition turns False.',
        'Probe every public hostname from outside, with SNI, and alert below 21 days to expiry; move the DNS-01 solver to Workload Identity so there is no key to disable; give credential clean-up jobs a dry run and an owner list.',
        'Exempt cert-manager’s key from the key-hygiene job.'
      ], answer: 2, why: 'Ready turns False only once the certificate has expired, so that alert fires at the moment of impact. An outside-in probe measures what partners see and, at 21 days, fires after nine days of failed renewals with three weeks left to fix them. Workload Identity removes the key the hygiene job rightly disabled. Long-lived certificates make renewal rare and unpractised, and public certificates are capped at 200 days since March 2026, falling to 47 days by 2029.'},
      expert: {
        path: [
          ['dash', 'Volume fell off a cliff at 05:13 with 0% errors and green probes. Requests are failing before they reach anything that measures errors.'],
          ['openssl', 'Look from where partners stand, with SNI: the edge serves a certificate that expired at 05:12:44.'],
          ['certs', 'cert-manager owns this certificate. Follow its chain: Certificate not Ready, Order and Challenge stuck in pending.'],
          ['challenge', 'The stuck Challenge says why: Google rejects the DNS-01 solver’s key with invalid_grant.'],
          ['keys', 'The solver’s only key is disabled. Now you know the fix, and who to tell.'],
          ['enable', 'Re-enable that one key: scoped, reversible, and it lets the stalled renewal finish on its own.'],
          ['openssl', 'Verify from outside, the way partners connect: a new certificate and verify return code 0.'],
          ['uptime', 'Then close the blind spot: the only check skips TLS. Add an outside-in probe that alerts 21 days before expiry.']
        ],
        update: '08:06 UTC: Resolved. From 05:13 to 08:01 UTC, partners could not deliver webhooks to hooks.acme.example because our TLS certificate had expired. Payment and shipping events were delayed, not lost: partners retry, and the backlog is arriving now. We restored the credential our certificate automation uses, and a new certificate went live at 08:01. Next: an external expiry check on every public hostname. Next update at 10:00, once the backlog has drained.',
        mechanism: 'Certificates are checked by the client, at the edge. ingress-nginx serves whatever certificate is in the Secret, so when it expired, partners’ clients aborted the handshake before any HTTP request existed: no 5xx, no log line, just missing traffic. Behind it, cert-manager renews through ACME: Certificate, CertificateRequest, Order, Challenge. A DNS-01 Challenge needs Cloud DNS credentials to publish a TXT record. With the key disabled, every attempt for 30 days failed while Ready stayed True, because Ready only says the current certificate is still valid.',
        trap: 'Switching to a self-signed issuer turns the Certificate Ready and clears the only alert while every partner still fails. Deleting the Secret to force a re-issue retries the same broken credential and leaves ingress-nginx serving its fake default certificate. Asking partners to turn off verification makes their security your workaround, and you cannot make them turn it back on.',
        staff: 'Monitor what the customer experiences, from where they stand: an outside-in probe with SNI on every public hostname, alerting on days to expiry rather than controller health. Prefer credentials that cannot lapse quietly (Workload Identity over JSON keys), and give jobs that revoke credentials a dry run and an owner list, so a good security control does not cause an outage 30 days later.',
        interview: 'TLS questions are common: what the handshake checks (chain, name via SNI, validity dates), why the error appears on the client, and how ACME HTTP-01 and DNS-01 prove control of a domain. In behavioural rounds this is a story about silent failure: health checks that bypass the edge, and an alert redesigned around what customers see.'
      }
    },
    {
      id: 'dns-ndots',
      title: 'Latency in five-second steps',
      level: 'Advanced', sev: 'SEV-2', weeks: [2, 13, 16], par: 14,
      service: 'tax-api · Node.js on GKE, cluster DNS (kube-dns)',
      skills: ['resolv.conf, ndots and search domains', 'Shared-resource blast radius', 'Fix the source, not the platform'],
      impact: {perMinute: 450, unit: 'checkouts failed'},
      page: {at: '14:16', title: 'checkout p99 latency 5.2s (SLO 800ms); tax-api p99 5.1s', body: 'Checkout errors at 2.9%. Three other teams in the incident channel report “random 5 second stalls” in services that have nothing to do with tax.'},
      brief: ['tax-api computes tax for every cart and checkout by calling an external partner, api.taxpartner.example (~2,000 calls/s at this hour).', 'The cluster (42 nodes) uses GKE’s default kube-dns. NodeLocal DNSCache is not enabled. The platform team owns everything in kube-system.', 'tax-api v4.2.0 shipped at 13:58.'],
      path: ['tax-api pod', 'resolv.conf', 'kube-dns', 'Upstream DNS', 'Tax partner'],
      clues: [
        {id: 'steps', text: 'tax-api latency peaks at 5 s and 10 s, and all the extra time is in DNS: the resolver’s 5 s retry timeout.'},
        {id: 'shared', text: 'Cluster DNS traffic jumped ~12× at 14:00, 83% of answers are NXDOMAIN, and 11 services now stall.'},
        {id: 'saturated', text: 'dnsmasq in every kube-dns pod is pinned at one core and dropping queries over its in-flight limit.'},
        {id: 'ndots', text: 'Pods use ndots:5 and five search domains, so one lookup of api.taxpartner.example is 12 queries, 10 of them NXDOMAIN.'},
        {id: 'change', text: 'v4.2.0 removed the DNS cache and builds a new HTTPS agent per call: no connection reuse, one lookup per request.'}
      ],
      starter: ['dash tax-api', 'kubectl logs deploy/tax-api -n tax --tail=4', 'dash kube-dns'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash tax-api', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'steps',
          out: `tax-api · last 60 min                                deploy v4.2.0 ▼ 13:58
p50 latency        ▂▂▂▂▂▂▂▂▃▃▃▃▃▃▃   94ms
p99 latency        ▁▁▁▁▁▁▁▁▆██████   5.1s   (SLO 800ms)
latency histogram  peaks at ~90ms, 5.0s and 10.0s
partner errors     ▁▁▁▁▁▁▁▁▃▅▅▅▅▅▅   3.8%   (EAI_AGAIN)
cpu / pod          ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃   31%
requests/s         ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆   2,050  (normal)`,
          when: {mitigated: `tax-api · last 60 min                                rollback ▼
p50 latency        ▂▂▂▂▂▂▃▃▃▃▃▂▂▂▂   61ms
p99 latency        ▁▁▁▁▁▆██████▂▁▁   240ms
latency histogram  one peak at ~60ms
partner errors     ▁▁▁▁▁▃▅▅▅▅▅▁▁▁▁   0.02%
requests/s         ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆   2,060`}, verify: true},
        {id: 'dash-dns', keys: ['dash', 'dns'], cmd: 'dash kube-dns', desc: 'Platform dashboard for cluster DNS', t: 1, tag: 'signal', clue: 'shared',
          out: `kube-dns · prod-us-central1 · last 60 min
queries/s            ▂▂▂▂▂▂▂▂▅██████   26,400  (normally ~2,100)
NXDOMAIN share       ▃▃▃▃▃▃▃▃▇██████   83%
dropped queries      ▁▁▁▁▁▁▁▁▃▇█████   ~1,100/s
kube-dns pods        ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃   3
services p99 > 5s    ▁▁▁▁▁▁▁▁▄██████   11 of 38`,
          when: {upstream: `kube-dns · prod-us-central1 · last 60 min      kube-dns ConfigMap edited ▼
private zones        ▁▁▁▁▁▁▁▁▁▁▁▁▁▆█   *.internal → NXDOMAIN (8.8.8.8 has never heard of them)
services erroring    ▁▁▁▁▁▁▁▁▁▁▁▁▁▅█   orders-service, inventory-service and 6 more`,
          mitigated: `kube-dns · prod-us-central1 · last 60 min      tax-api rollback ▼
queries/s            ▂▂▂▂▂▂▅█████▂▂▂   2,300
NXDOMAIN share       ▃▃▃▃▃▃▇█████▃▃▃   31%
dropped queries      ▁▁▁▁▁▁▃▇████▁▁▁   0
services p99 > 5s    ▁▁▁▁▁▁▄█████▁▁▁   0 of 38`}, verify: true},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs deploy/tax-api -n tax --tail=4', desc: 'Recent application logs', t: 1, tag: 'signal', clue: 'steps',
          out: `WARN  [TaxClient] POST /v2/quote 200 5047ms  dns=5012 connect=11 tls=18 ttfb=44
LOG   [TaxClient] POST /v2/quote 200 88ms    dns=6 connect=10 tls=17 ttfb=41
WARN  [TaxClient] POST /v2/quote 200 10061ms dns=10019 connect=12 tls=16 ttfb=40
ERROR [TaxClient] POST /v2/quote failed: getaddrinfo EAI_AGAIN api.taxpartner.example`,
          when: {mitigated: `LOG   [TaxClient] POST /v2/quote 200 52ms
LOG   [TaxClient] POST /v2/quote 200 47ms
LOG   [TaxClient] POST /v2/quote 200 61ms`},
          note: 'Connect, TLS and the partner itself are fast. The time is in dns=, in multiples of 5 s. And every call pays for connect and TLS, so no connection is being reused.'},
        {id: 'resolv', keys: ['kubectl', 'resolv'], cmd: 'kubectl exec deploy/tax-api -n tax -- cat /etc/resolv.conf', desc: 'How does a pod resolve names?', t: 1, tag: 'signal', clue: 'ndots',
          out: `search tax.svc.cluster.local svc.cluster.local cluster.local c.acme-prod.internal google.internal
nameserver 10.12.0.10
options ndots:5`,
          note: 'ndots:5 means any name with fewer than 5 dots is tried with every search domain first. api.taxpartner.example has 2: five wrong names, then the right one, each asked for A and AAAA. That is 12 queries per lookup, 10 of them NXDOMAIN.'},
        {id: 'dig', keys: ['kubectl', 'dig'], cmd: 'kubectl debug -it tax-api-6f8d9c7b5-2mxkq -n tax --image=nicolaka/netshoot -- dig +search +showsearch api.taxpartner.example', desc: 'Resolve the partner name from inside the pod, showing each search step', t: 2, tag: 'signal', clue: 'ndots',
          out: `;; Got answer: NXDOMAIN  api.taxpartner.example.tax.svc.cluster.local.   A
;; Got answer: NXDOMAIN  api.taxpartner.example.svc.cluster.local.       A
;; Got answer: NXDOMAIN  api.taxpartner.example.cluster.local.           A
;; communications error to 10.12.0.10#53: timed out
;; Got answer: NXDOMAIN  api.taxpartner.example.c.acme-prod.internal.    A
;; Got answer: NXDOMAIN  api.taxpartner.example.google.internal.         A
;; Got answer: NOERROR   api.taxpartner.example.                         A  203.0.113.40

;; Query time: 5,031 msec  (6 names, 1 retry)`,
          when: {mitigated: `;; Got answer: NXDOMAIN  api.taxpartner.example.tax.svc.cluster.local.   A
;; Got answer: NXDOMAIN  api.taxpartner.example.svc.cluster.local.       A
;; Got answer: NXDOMAIN  api.taxpartner.example.cluster.local.           A
;; Got answer: NXDOMAIN  api.taxpartner.example.c.acme-prod.internal.    A
;; Got answer: NXDOMAIN  api.taxpartner.example.google.internal.         A
;; Got answer: NOERROR   api.taxpartner.example.                         A  203.0.113.40

;; Query time: 9 msec  (6 names, 0 retries)`},
          note: 'dig asked only for A records. getaddrinfo in your app asks for A and AAAA, so double it. One dropped packet cost 5 seconds. After a rollback the six names are still there: the rollback removes the volume, not the waste.'},
        {id: 'dig-fqdn', keys: ['kubectl', 'dig', 'example.'], re: 'example\\.(\\s|$)', cmd: 'kubectl debug -it tax-api-6f8d9c7b5-2mxkq -n tax --image=nicolaka/netshoot -- dig +search +showsearch api.taxpartner.example.', desc: 'Same lookup with a trailing dot', t: 2, tag: 'signal', clue: 'ndots',
          out: `;; Got answer: NOERROR   api.taxpartner.example.   A  203.0.113.40

;; Query time: 3 msec  (1 name)`,
          note: 'A trailing dot makes the name absolute, so the search list is skipped: one name instead of six. For the pod, the clean fix is dnsConfig options ndots: "2": external names go straight out, and short in-cluster names still work.'},
        {id: 'top-dns', keys: ['kubectl', 'top', 'kube-'], cmd: 'kubectl top pods -n kube-system -l k8s-app=kube-dns --containers', desc: 'CPU per kube-dns container', t: 1, tag: 'signal', clue: 'saturated',
          out: `POD                        NAME      CPU(cores)   MEMORY(bytes)
kube-dns-5c9b8d7f6-4xq2n   dnsmasq   998m         14Mi
kube-dns-5c9b8d7f6-4xq2n   kubedns   436m         38Mi
kube-dns-5c9b8d7f6-9kd7w   dnsmasq   1000m        13Mi
kube-dns-5c9b8d7f6-9kd7w   kubedns   451m         37Mi
kube-dns-5c9b8d7f6-tz6pl   dnsmasq   997m         14Mi
kube-dns-5c9b8d7f6-tz6pl   kubedns   429m         39Mi`,
          when: {mitigated: `POD                        NAME      CPU(cores)   MEMORY(bytes)
kube-dns-5c9b8d7f6-4xq2n   dnsmasq   121m         14Mi
kube-dns-5c9b8d7f6-4xq2n   kubedns   48m          37Mi
kube-dns-5c9b8d7f6-9kd7w   dnsmasq   117m         13Mi
kube-dns-5c9b8d7f6-9kd7w   kubedns   51m          37Mi
kube-dns-5c9b8d7f6-tz6pl   dnsmasq   124m         14Mi
kube-dns-5c9b8d7f6-tz6pl   kubedns   46m          38Mi`}, verify: true,
          note: 'dnsmasq is single-threaded, so about 1000m is its ceiling however much the node has free. Three pods means three cores of DNS for the whole cluster, and all three are full.'},
        {id: 'logs-dns', keys: ['kubectl', 'logs', 'dns'], cmd: 'kubectl logs -n kube-system -l k8s-app=kube-dns -c dnsmasq --tail=3', desc: 'dnsmasq logs from kube-dns', t: 1, tag: 'signal', clue: 'saturated',
          out: `dnsmasq[14]: Maximum number of concurrent DNS queries reached (max: 150)
dnsmasq[14]: Maximum number of concurrent DNS queries reached (max: 150)
dnsmasq[14]: Maximum number of concurrent DNS queries reached (max: 150)`,
          when: {mitigated: `(no new lines in the last 5 minutes)`},
          note: 'At its in-flight limit, dnsmasq stops forwarding new queries. The client hears nothing and waits out its 5 s timeout: that is the step in your latency graph. kube-dns runs dnsmasq with --no-negcache, so every NXDOMAIN is forwarded again, never cached.'},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], re: '^(?!.*kube-)', cmd: 'kubectl get pods -n tax', desc: 'List pods', t: 1, tag: 'noise',
          out: `NAME                       READY   STATUS    RESTARTS   AGE
tax-api-6f8d9c7b5-2mxkq    1/1     Running   0          18m
tax-api-6f8d9c7b5-8qw4n    1/1     Running   0          18m
tax-api-6f8d9c7b5-lz7c2    1/1     Running   0          17m
... 9 more, all Running`,
          note: 'Nothing is crashing and every probe passes. The pods are healthy. They are waiting.'},
        {id: 'history', keys: ['kubectl', 'rollout', 'history'], cmd: 'kubectl rollout history deployment/tax-api -n tax', desc: 'Deployment revisions', t: 1, tag: 'signal', clue: 'change',
          out: `deployment.apps/tax-api
REVISION  CHANGE-CAUSE
31        v4.1.7 (rates: holiday table)
32        v4.2.0 (partner client: drop axios and cacheable-lookup, use node:https)`,
          note: 'Rolled out at 13:58. Cluster DNS traffic jumped at 14:00.'},
        {id: 'diff', keys: ['git', 'diff'], cmd: 'git diff v4.1.7 v4.2.0 -- src/partner/tax-client.ts', desc: 'Read the code change', t: 2, tag: 'signal', clue: 'change',
          out: `@@ src/partner/tax-client.ts @@
-import CacheableLookup from 'cacheable-lookup';
-const dnsCache = new CacheableLookup({ maxTtl: 60 });
-const agent = new https.Agent({ keepAlive: true, maxSockets: 256 });
-dnsCache.install(agent);
+import https from 'node:https';

 export async function quote(cart: Cart) {
-  return post(PARTNER_URL + '/v2/quote', cart, { agent });
+  return post(PARTNER_URL + '/v2/quote', cart, { agent: new https.Agent({ keepAlive: true }) });
 }`,
          note: 'keepAlive: true on a brand-new Agent does nothing, because each Agent has its own empty pool. Every call now opens a new connection, and every connection starts with a lookup: ~2,000 lookups/s × 12 queries ≈ 24,000 queries/s.'},
        {id: 'autoscaler', keys: ['kubectl', 'autoscaler'], re: '^(?!.*\\b(edit|patch|apply)\\b)', cmd: 'kubectl get configmap kube-dns-autoscaler -n kube-system -o yaml', desc: 'How kube-dns decides its replica count', t: 1, tag: 'noise',
          out: `apiVersion: v1
kind: ConfigMap
metadata:
  name: kube-dns-autoscaler
  namespace: kube-system
data:
  linear: '{"coresPerReplica":256,"nodesPerReplica":16,"preventSinglePointFailure":true}'`,
          note: 'Replicas = max(cores ÷ 256, nodes ÷ 16), so 42 nodes gives 3. kube-dns capacity follows cluster size, not query rate, and a 12× jump in queries meets the same 3 pods. Tuning this is the platform team’s change.'},
        {id: 'undo', keys: ['kubectl', 'rollout', 'undo'], cmd: 'kubectl rollout undo deployment/tax-api -n tax', desc: 'Roll back to the previous revision', t: 3, tag: 'fix', sets: ['mitigated'],
          out: `deployment.apps/tax-api rolled back`,
          note: 'v4.1.7 reuses connections and caches lookups, so DNS queries fall by ~90% as the old pods take traffic back. Every service on the cluster recovers, because you removed the load you added.'},
        {id: 'delete-dns', keys: ['kubectl', 'delete', 'kube-dns'], cmd: 'kubectl delete pods -n kube-system -l k8s-app=kube-dns', desc: 'Delete pods by label', t: 1, tag: 'risky', harm: true, burst: 6000,
          out: `pod "kube-dns-5c9b8d7f6-4xq2n" deleted
pod "kube-dns-5c9b8d7f6-9kd7w" deleted
pod "kube-dns-5c9b8d7f6-tz6pl" deleted`,
          note: 'All three resolvers went away at once. For about 30 s every lookup in every namespace failed, not 3% of them, and the replacements came up cold into the same 24,000 queries/s. A PodDisruptionBudget does not stop kubectl delete.'},
        {id: 'upstream', keys: ['kubectl', 'configmap', 'kube-dns'], re: '^(?!.*autoscaler).*\\b(edit|patch|apply)\\b', cmd: 'kubectl edit configmap kube-dns -n kube-system', desc: 'Edit cluster DNS configuration', t: 2, tag: 'risky', harm: true, rate: 1.3, sets: ['upstream'],
          out: `# in the editor you added:
#   upstreamNameservers: |
#     ["8.8.8.8", "1.1.1.1"]
configmap/kube-dns edited`,
          note: 'upstreamNameservers replaces the metadata server as the upstream for every pod in the cluster. Public resolvers know nothing about Cloud DNS private zones, so orders-db.acme.internal and every other private name stopped resolving, for every team. It did nothing for the bottleneck: dnsmasq was full before any query left the cluster.'},
        {id: 'nodelocal', keys: ['gcloud', 'nodelocaldns'], cmd: 'gcloud container clusters update prod-us-central1 --region=us-central1 --update-addons=NodeLocalDNS=ENABLED', desc: 'Enable the NodeLocal DNSCache add-on', t: 2, tag: 'risky', harm: true, rate: 1.25,
          out: `Updating prod-us-central1...done.
Upgrading default-pool to enable NodeLocal DNSCache: recreating 42 nodes (max surge 1).`,
          note: 'NodeLocal DNSCache is the right long-term fix, and it is the platform team’s call. Enabling it on an existing cluster recreates every node: every pod in the cluster is evicted and rescheduled over the next few hours, mid-incident, into the same DNS storm.'},
        {id: 'scale-dns', keys: ['kubectl', 'scale', 'kube-dns'], re: '\\bscale\\b', cmd: 'kubectl scale deployment kube-dns -n kube-system --replicas=10', desc: 'Change the replica count', t: 1, tag: 'risky',
          out: `deployment.apps/kube-dns scaled`,
          note: 'Ten seconds later kube-dns-autoscaler set it back to 3. On GKE the autoscaler owns that number and computes it from nodes and cores in its ConfigMap. Resolver capacity is the platform team’s lever: page them in parallel, and remove the load you added.'}
      ],
      cause: {options: [
        'The tax partner’s DNS servers are slow to answer.',
        'A conntrack race on the nodes drops parallel A and AAAA queries.',
        'kube-dns pods are crash-looping.',
        'v4.2.0 dropped the DNS cache and connection reuse, so every partner call did a fresh lookup. With ndots:5 each lookup is 12 queries, mostly NXDOMAIN. ~24,000 queries/s saturated kube-dns, which dropped queries, and each dropped query cost a 5 s resolver timeout, cluster-wide.'
      ], answer: 3},
      followup: {options: [
        'Double kube-dns replicas permanently.',
        'Point kube-dns at public resolvers, which are faster.',
        'Set dnsConfig ndots: "2" on pods that call external hosts, reuse connections and cache lookups in the client, run NodeLocal DNSCache (platform-owned), and alert on cluster DNS query rate, NXDOMAIN share and dropped queries.',
        'Hard-code the partner’s IP address in the pod’s /etc/hosts.'
      ], answer: 2, why: 'The query rate was the cause and kube-dns capacity was the victim. A lower ndots removes 10 of the 12 queries per lookup, connection reuse and a cache remove most lookups, and NodeLocal DNSCache gives every node its own cache so one service cannot saturate the shared resolver. More replicas only buy headroom for the next amplifier, public resolvers break private zones, and a hard-coded IP fails silently when the partner moves.'},
      expert: {
        path: [
          ['dash', 'Peaks at 5 s and 10 s, with normal traffic, CPU and partner. Five seconds is the resolver’s retry timeout: suspect dropped DNS packets.'],
          ['logs', 'Confirmed: the time is in dns=. Connect and TLS on every call also say no connection is being reused.'],
          ['dash-dns', 'Cluster DNS is at 12× normal, mostly NXDOMAIN, and 11 services stall. A shared system is hurting, not just you.'],
          ['top-dns', 'dnsmasq is pinned at one core in every pod: saturated, not broken.'],
          ['history', 'What changed? tax-api v4.2.0 at 13:58, two minutes before the query rate jumped.'],
          ['undo', 'Roll back the amplifier. It is your change, it is reversible, and it relieves every team on the cluster.'],
          ['dash-dns', 'Verify on the shared system, not only your service: ~2,300 queries/s, nothing dropped, no services stalling.'],
          ['resolv', 'Then explain the 12×: ndots:5 and five search domains. Fix forward with ndots:2 and a reused agent, and hand resolver capacity to the platform team.']
        ],
        update: '14:28 UTC: Mitigated. From 14:00 to 14:24, about 3% of checkouts failed and many requests across the site stalled for 5 seconds or more. A change to our tax service multiplied lookups to the cluster’s internal DNS until it was overloaded, which slowed other services too. We rolled the change back at 14:24, and DNS, checkout and the other affected services are back to normal. Next: fix and load-test the client before re-releasing. Next update at 16:00.',
        mechanism: 'Kubernetes writes ndots:5 into every pod’s resolv.conf. A name with fewer than five dots is tried against each search domain first; on GKE that is five domains, each asked for A and AAAA, so one lookup of api.taxpartner.example is 12 queries and 10 are NXDOMAIN. That was harmless while the client reused connections and cached lookups. v4.2.0 made every call a fresh connection and a fresh lookup, and 2,000 calls/s became ~24,000 queries/s. dnsmasq in each kube-dns pod is single-threaded and caps in-flight forwards, so it started dropping queries. glibc waits 5 s before retrying, which is why latency came in 5 s steps, and why every service on the cluster felt it.',
        trap: 'Deleting every kube-dns pod at once leaves the whole cluster without a resolver until replacements are Ready, and they return into the same storm. Pointing kube-dns at public resolvers breaks every private name for every team. Enabling NodeLocal DNSCache mid-incident recreates every node. All three change shared infrastructure to fix a problem one service created.',
        staff: 'Fix the amplifier at its source, then make the shared system resilient to the next one. Own your client’s DNS behaviour (ndots:2 or absolute names, connection reuse, a TTL-respecting cache), and let the platform team own resolver capacity: NodeLocal DNSCache, scaling on query rate, alerts on NXDOMAIN share and dropped queries. Changes to cluster-wide DNS go through its owner, especially during an incident.',
        interview: 'DNS inside Kubernetes is a favourite debugging question: search domains, ndots, A and AAAA, and why a 5 s step means a dropped packet. In system design it is a case study in shared-resource blast radius, where one tenant’s change degrades every tenant, and in the per-tenant limits and caches that prevent it.'
      }
    },
    {
      id: 'cpu-throttle',
      title: 'Slow at 45% CPU',
      level: 'Advanced', sev: 'SEV-2', weeks: [4, 12, 22], par: 12,
      service: 'search-api · Node.js on GKE with an HPA',
      skills: ['CFS quota and throttling', 'HPA behavior and stabilisation', 'Averages hide stalls'],
      impact: {perMinute: 2800, unit: 'searches slower than 500ms'},
      page: {at: '09:40', title: 'search-api p99 latency 1.4s (SLO 500ms) during the morning peak', body: 'The team channel says “it can’t be CPU, the pods are at 45%”. The replica count on the dashboard looks like a saw blade.'},
      brief: ['search-api serves product search (~3,900 req/s at peak). It does CPU-heavy ranking and gzips its responses.', 'Deployed with Helm. An HPA targets 60% CPU of request, with 6 to 30 replicas.', 'Yesterday at 17:05 a FinOps pilot shipped chart 2.9.0 to search-api: “right-size resources” (FIN-88).', 'Nodes are e2-standard-8 with plenty of spare CPU.'],
      path: ['Client', 'Gateway', 'search-api pod', 'cgroup CPU quota', 'HPA'],
      clues: [
        {id: 'stalls', text: 'p99 is 1.4 s while p50 is 38 ms and average CPU is 45% of the limit: intermittent stalls, not steady overload.'},
        {id: 'flap', text: 'The HPA rescales between 6 and 14 replicas every ~3 minutes, with a scale-down stabilisation window of 0 s.'},
        {id: 'throttled', text: '38% of 100 ms CFS periods are throttled: the container spends its 50 ms quota early in a period, then waits.'},
        {id: 'limit', text: 'requests.cpu and limits.cpu are both 500m: Guaranteed QoS, and a hard cap on every burst.'},
        {id: 'change', text: 'Chart 2.9.0 (yesterday 17:05) cut the CPU limit from 2 cores to 500m and the scale-down window from 300 s to 0.'}
      ],
      starter: ['dash search-api', 'kubectl top pods -n search', 'kubectl describe hpa search-api -n search'],
      commands: [
        {id: 'dash', keys: ['dash'], cmd: 'dash search-api', desc: 'Team dashboard', t: 1, tag: 'signal', clue: 'stalls',
          out: `search-api · last 60 min
p50 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂   38ms
p99 latency         ▂▂▃▅▇▅█▆█▇█▆█▇█   1.4s   (SLO 500ms)
cpu / pod (1m avg)  ▄▄▄▄▅▅▅▅▅▅▅▅▅▅▅   45% of limit
replicas            ▆▆▃█▃█▄█▃█▄█▃█▃   6 ↔ 14, every ~3 min
requests/s          ▃▃▄▄▅▅▆▆▇▇▇▇▇▇▇   3,900  (morning peak)`,
          when: {full: `search-api · last 60 min                         helm rollback ▼
p50 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂   35ms
p99 latency         ▂▃▅▇█▆█▇█▆▃▂▂▂▂   310ms
cpu / pod (1m avg)  ▄▅▅▅▅▅▅▅▅▅▂▂▂▂▂   12% of limit (the limit is 2 cores again)
replicas            ▆▃█▃█▄█▃█▄█████   13, steady
requests/s          ▃▄▄▅▅▆▆▇▇▇▇▇▇▇▇   3,950`,
          nohpa: `search-api · last 60 min                         HPA deleted ▼
p99 latency         ▂▃▅▇█▆█▇█▆█████   2.3s
cpu / pod (1m avg)  ▄▅▅▅▅▅▅▅▅▅█████   92% of limit
replicas            ▆▃█▃█▄█▃█▃▃▃▃▃▃   6, frozen
requests/s          ▃▄▄▅▅▆▆▇▇▇▇▇▇▇▇   4,100 and climbing`,
          unthrottled: `search-api · last 60 min                         cpu limit 2 ▼
p50 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂   36ms
p99 latency         ▂▃▅▇█▆█▇█▆▄▃▅▃▅   620ms  (blips after each scale-up)
cpu / pod (1m avg)  ▄▅▅▅▅▅▅▅▅▅▂▂▂▂▂   12% of limit
replicas            ▆▃█▃█▄█▃█▄█▃█▄█   still 6 ↔ 14
requests/s          ▃▄▄▅▅▆▆▇▇▇▇▇▇▇▇   3,950`,
          steady: `search-api · last 60 min                         HPA window 300s ▼
p50 latency         ▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂   37ms
p99 latency         ▂▃▅▇█▆█▇█▆▅▅▅▅▅   780ms  (still throttled)
cpu / pod (1m avg)  ▄▅▅▅▅▅▅▅▅▅▄▄▄▄▄   34% of limit
replicas            ▆▃█▃█▄█▃█▄█████   14, steady
requests/s          ▃▄▄▅▅▆▆▇▇▇▇▇▇▇▇   3,950`}, verify: true},
        {id: 'top', keys: ['kubectl', 'top'], cmd: 'kubectl top pods -n search', desc: 'CPU and memory per pod', t: 1, tag: 'noise',
          out: `NAME                          CPU(cores)   MEMORY(bytes)
search-api-5d7f8b9c6-2kq8x    231m         512Mi
search-api-5d7f8b9c6-7wz4n    244m         498Mi
search-api-5d7f8b9c6-b9t2m    219m         507Mi
search-api-5d7f8b9c6-hx5rl    238m         520Mi
... 4 more, 210m–250m`,
          note: '~230m of a 500m limit looks like headroom. kubectl top reports an average over the metrics-server window, tens of seconds. The quota is enforced every 100 ms.'},
        {id: 'top-nodes', keys: ['kubectl', 'top', 'node'], cmd: 'kubectl top nodes', desc: 'CPU and memory per node', t: 1, tag: 'noise',
          out: `NAME                          CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)
gke-prod-pool-b-3c1e-4kqz     3104m        39%      14822Mi         51%
gke-prod-pool-b-3c1e-8wd2     2876m        36%      13910Mi         48%
gke-prod-pool-b-3c1e-p7mv     3311m        42%      15240Mi         53%`,
          note: 'The nodes have cores to spare. A CPU limit is a per-container quota: a throttled container waits even while the core next to it sits idle.'},
        {id: 'pods', keys: ['kubectl', 'get', 'pod'], cmd: 'kubectl get pods -n search', desc: 'List pods', t: 1, tag: 'signal', clue: 'flap',
          out: `NAME                          READY   STATUS        RESTARTS   AGE
search-api-5d7f8b9c6-2kq8x    1/1     Running       0          16h
search-api-5d7f8b9c6-7wz4n    1/1     Running       0          16h
... 4 more, Running, 16h
search-api-5d7f8b9c6-c4n8p    0/1     Running       0          38s
search-api-5d7f8b9c6-f2x7k    0/1     Running       0          38s
search-api-5d7f8b9c6-m6r3d    1/1     Terminating   0          3m
search-api-5d7f8b9c6-q9l5t    1/1     Terminating   0          3m`,
          when: {full: `NAME                          READY   STATUS    RESTARTS   AGE
search-api-7c9d6f5b8-4lq2z    1/1     Running   0          6m
search-api-7c9d6f5b8-9xw7d    1/1     Running   0          6m
... 11 more, Running, 5–6m`}, verify: true,
          note: 'Six long-lived pods and a churn of young ones: new pods still warming up while others, three minutes old, are already being removed.'},
        {id: 'hpa', keys: ['kubectl', 'hpa'], cmd: 'kubectl describe hpa search-api -n search', desc: 'Autoscaler targets, behavior and recent decisions', t: 1, tag: 'signal', clue: 'flap',
          out: `Name:                                                  search-api
Reference:                                             Deployment/search-api
Metrics:                                               ( current / target )
  resource cpu on pods  (as a percentage of request):  47% (236m) / 60%
Min replicas:                                          6
Max replicas:                                          30
Behavior:
  Scale Down:
    Stabilization Window: 0 seconds
    Policies:
      - Type: Percent  Value: 100  Period: 15 seconds
Deployment pods:                                       8 current / 8 desired
Events:
  Type    Reason             Age   From                       Message
  Normal  SuccessfulRescale  11m   horizontal-pod-autoscaler  New size: 14; reason: cpu resource utilization (percentage of request) above target
  Normal  SuccessfulRescale  8m    horizontal-pod-autoscaler  New size: 6; reason: All metrics below target
  Normal  SuccessfulRescale  6m    horizontal-pod-autoscaler  New size: 13; reason: cpu resource utilization (percentage of request) above target
  Normal  SuccessfulRescale  3m    horizontal-pod-autoscaler  New size: 7; reason: All metrics below target
  Normal  SuccessfulRescale  52s   horizontal-pod-autoscaler  New size: 14; reason: cpu resource utilization (percentage of request) above target`,
          when: {full: `Name:                                                  search-api
Metrics:                                               ( current / target )
  resource cpu on pods  (as a percentage of request):  51% (255m) / 60%
Behavior:
  Scale Down:
    Stabilization Window: 300 seconds
Deployment pods:                                       13 current / 13 desired
Events:
  Normal  SuccessfulRescale  4m   horizontal-pod-autoscaler  New size: 13; reason: cpu resource utilization (percentage of request) above target`,
          nohpa: `Error from server (NotFound): horizontalpodautoscalers.autoscaling "search-api" not found`,
          steady: `Name:                                                  search-api
Metrics:                                               ( current / target )
  resource cpu on pods  (as a percentage of request):  44% (221m) / 60%
Behavior:
  Scale Down:
    Stabilization Window: 300 seconds
Deployment pods:                                       14 current / 14 desired
Events:
  Normal  SuccessfulRescale  3m   horizontal-pod-autoscaler  New size: 14; reason: cpu resource utilization (percentage of request) above target`}, verify: true,
          note: 'The default scale-down window is 300 s: the HPA scales down to the highest recommendation of the last five minutes. At 0 s it acts on every dip, so each burst adds cold pods and each lull removes warm ones.'},
        {id: 'cpustat', keys: ['kubectl', 'cpu.stat'], cmd: 'kubectl exec deploy/search-api -n search -- cat /sys/fs/cgroup/cpu.stat', desc: 'The container’s cgroup CPU accounting', t: 1, tag: 'signal', clue: 'throttled',
          out: `usage_usec 14018226417
user_usec 11590734208
system_usec 2427492209
nr_periods 412604
nr_throttled 157190
throttled_usec 6904113201
nr_bursts 0
burst_usec 0`,
          when: {full: `usage_usec 151220984
user_usec 124811020
system_usec 26409964
nr_periods 5904
nr_throttled 3
throttled_usec 9120
nr_bursts 0
burst_usec 0`,
          unthrottled: `usage_usec 148870112
user_usec 122950431
system_usec 25919681
nr_periods 5871
nr_throttled 4
throttled_usec 11302
nr_bursts 0
burst_usec 0`}, verify: true,
          note: 'nr_throttled ÷ nr_periods = 38% of 100 ms periods hit the quota, and each throttled period waited ~44 ms on average. Node is not one thread underneath: gzip runs on the libuv threadpool and V8 collects garbage on helper threads, so a burst can spend 50 ms of CPU in 20 ms of wall time. Then every thread waits for the next period.'},
        {id: 'deploy', keys: ['kubectl', 'deploy'], re: '\\b(get|describe)\\s+deploy', cmd: 'kubectl get deploy search-api -n search -o yaml | grep -A6 resources', desc: 'Container resource requests and limits', t: 1, tag: 'signal', clue: 'limit',
          out: `        resources:
          limits:
            cpu: 500m
            memory: 768Mi
          requests:
            cpu: 500m
            memory: 768Mi`,
          when: {full: `        resources:
          limits:
            cpu: "2"
            memory: 768Mi
          requests:
            cpu: 500m
            memory: 768Mi`,
          unthrottled: `        resources:
          limits:
            cpu: "2"
            memory: 768Mi
          requests:
            cpu: 500m
            memory: 768Mi`},
          note: 'Limits equal to requests gives Guaranteed QoS, which is what the FinOps pilot wanted. It also caps the container at 50 ms of CPU per 100 ms period, and search needs to burst past that.'},
        {id: 'logs', keys: ['kubectl', 'logs'], cmd: 'kubectl logs deploy/search-api -n search --tail=4', desc: 'Recent application logs', t: 1, tag: 'signal', clue: 'stalls',
          out: `WARN [EventLoop] event loop delay p99=142ms over 10s
LOG  [Search] GET /search 200 31ms
WARN [Search] GET /search 200 1180ms (ranking 1093ms wall, 41ms cpu)
LOG  [Search] warmup: synonym cache 0 → 120k entries (pod started 40s ago)`,
          when: {full: `LOG  [Search] GET /search 200 29ms
LOG  [Search] GET /search 200 44ms
WARN [EventLoop] event loop delay p99=11ms over 10s`},
          note: '1,093 ms of wall time for 41 ms of CPU work: the request spent most of its life waiting for CPU it was not allowed to use.'},
        {id: 'history', keys: ['helm', 'history'], cmd: 'helm history search-api -n search', desc: 'Helm release revisions', t: 1, tag: 'signal', clue: 'change',
          out: `REVISION  UPDATED            STATUS      CHART              APP VERSION  DESCRIPTION
39        2026-11-24 10:12   superseded  search-api-2.8.1   5.4.0        Upgrade complete
40        2026-12-02 15:40   superseded  search-api-2.8.2   5.4.1        Upgrade complete
41        2026-12-04 17:05   deployed    search-api-2.9.0   5.4.1        Upgrade complete`,
          when: {full: `REVISION  UPDATED            STATUS      CHART              APP VERSION  DESCRIPTION
40        2026-12-02 15:40   superseded  search-api-2.8.2   5.4.1        Upgrade complete
41        2026-12-04 17:05   superseded  search-api-2.9.0   5.4.1        Upgrade complete
42        2026-12-05 09:46   deployed    search-api-2.8.2   5.4.1        Rollback to 40`},
          note: 'Same app version in 40 and 41: only the chart changed. Traffic was low last evening, so this is its first peak.'},
        {id: 'gitlog', keys: ['git', 'log'], cmd: 'git log -p -1 -- charts/search-api/values-prod.yaml', desc: 'Last change to the production values', t: 1, tag: 'signal', clue: 'change',
          out: `commit a41c9e2  (FIN-88)
    finops: limits = requests for Guaranteed QoS; faster HPA scale-down

--- a/charts/search-api/values-prod.yaml
+++ b/charts/search-api/values-prod.yaml
   resources:
     requests: { cpu: 500m, memory: 768Mi }
-    limits:   { cpu: "2",  memory: 768Mi }
+    limits:   { cpu: 500m, memory: 768Mi }
   hpa:
     targetCPUUtilizationPercentage: 60
-    scaleDownStabilizationSeconds: 300
+    scaleDownStabilizationSeconds: 0   # react faster, save cost`},
        {id: 'rollback', keys: ['helm', 'rollback'], cmd: 'helm rollback search-api 40 -n search', desc: 'Roll the Helm release back to a revision', t: 3, tag: 'fix', sets: ['mitigated'],
          out: `Rollback was a success! Happy Helming!`,
          note: 'Revision 40’s values ran for months: a 2-core limit and a 300 s scale-down window. One known-good, reviewed step fixes both mechanisms, and pods roll with surge so capacity never dips. Tell the FinOps owner before the pilot goes wider.'},
        {id: 'set-limits', keys: ['kubectl', 'set', 'resources'], re: 'limits=(\\S*,)?cpu=([1-9]\\d*(\\.\\d+)?|[1-9]\\d{3,}m)(,|\\s|$)', cmd: 'kubectl set resources deployment/search-api -n search --limits=cpu=2', desc: 'Change container resource limits', t: 3, tag: 'partial', sets: ['mitigated', 'partial', 'unthrottled'],
          out: `deployment.apps/search-api resource requirements updated`,
          note: 'Throttling stops as pods roll, but the HPA still flaps, so cold pods keep arriving every few minutes. Helm does not know about this change either: the next helm upgrade puts 500m back.'},
        {id: 'hpa-patch', keys: ['kubectl', 'patch', 'hpa'], cmd: `kubectl patch hpa search-api -n search --type=merge -p '{"spec":{"behavior":{"scaleDown":{"stabilizationWindowSeconds":300}}}}'`, desc: 'Change the autoscaler behavior', t: 2, tag: 'partial', sets: ['mitigated', 'partial', 'steady'],
          out: `horizontalpodautoscaler.autoscaling/search-api patched`,
          note: 'The flapping stops and replicas settle at 14, but each pod still gets 50 ms of CPU per 100 ms. p99 improves and still breaches. The next helm upgrade reverts this too.'},
        {id: 'scale', keys: ['kubectl', 'scale'], cmd: 'kubectl scale deployment/search-api -n search --replicas=40', desc: 'Change the replica count', t: 2, tag: 'risky', harm: true, burst: 3000,
          out: `deployment.apps/search-api scaled`,
          note: 'The HPA owns the replica count. Within 15 s it computed a size from utilisation and, with a 0 s scale-down window, cut you back to 7. Meanwhile 34 cold pods started, warmed their caches for a few seconds and were killed, and the cluster autoscaler added nodes you will pay for. Per-pod throttling never changed.'},
        {id: 'delete-hpa', keys: ['kubectl', 'delete', 'hpa'], cmd: 'kubectl delete hpa search-api -n search', desc: 'Delete the autoscaler', t: 1, tag: 'risky', harm: true, rate: 1.4, sets: ['nohpa'],
          out: `horizontalpodautoscaler.autoscaling "search-api" deleted`,
          note: 'Autoscaling is gone, and replicas freeze at whatever the last flap left: 6. As the peak climbs, every pod runs hotter and throttles more. The flapping stopped. So did the capacity.'},
        {id: 'restart', keys: ['kubectl', 'rollout', 'restart'], cmd: 'kubectl rollout restart deployment/search-api -n search', desc: 'Restart all pods', t: 2, tag: 'risky', burst: 900,
          out: `deployment.apps/search-api restarted`,
          note: 'Every pod is replaced with the same 500m limit, and each new pod starts with a cold cache. The flapping continues. You paid for a latency spike and reset nothing.'}
      ],
      cause: {options: [
        'Chart 2.9.0 cut the CPU limit to 500m, so bursts use up the 50 ms-per-100 ms CFS quota and requests stall while average CPU looks low. It also set scale-down stabilisation to 0, so the HPA flaps and keeps adding cold pods.',
        'The nodes run out of CPU at the morning peak.',
        'A memory leak causes long garbage-collection pauses.',
        'The HPA target of 60% is too high, so it scales up too late.'
      ], answer: 0},
      followup: {options: [
        'Set CPU limits equal to requests on every service, so every pod gets Guaranteed QoS.',
        'Pin the HPA at 30 replicas.',
        'For latency-sensitive services, size CPU requests from measured usage and leave CPU limits off or well above bursts; alert on throttled-period ratio next to latency; keep a scale-down stabilisation window; and pilot resource changes on one service, with throttling data, before rolling them wider.',
        'Rewrite search-api in Go.'
      ], answer: 2, why: 'Average CPU said 45% while 38% of periods were throttled, so the alert has to measure what stalls requests. Requests drive scheduling and the HPA; a CPU limit only caps bursts, and for a latency-sensitive service a tight cap turns bursts into stalls. Guaranteed QoS everywhere would spread this incident to every service, and a pinned HPA pays for the peak all day.'},
      expert: {
        path: [
          ['dash', 'p99 is 1.4 s, p50 is 38 ms, CPU averages 45%, and replicas are a saw blade. Something stalls requests intermittently.'],
          ['hpa', 'The HPA rescales every ~3 minutes with a 0 s scale-down window: each scale-up adds cold pods, each scale-down removes warm ones.'],
          ['cpustat', '38% of 100 ms periods throttled. The quota is stalling requests, not the node, and averages hide it.'],
          ['history', 'What changed? Only the chart, yesterday at 17:05, and this is its first peak.'],
          ['gitlog', 'One commit explains both mechanisms: CPU limit 2 → 500m and scale-down window 300 → 0.'],
          ['rollback', 'Roll back to revision 40: known-good values in one reviewed step, rolled out with surge.'],
          ['dash', 'Verify: p99 back under 500 ms and replicas steady.'],
          ['cpustat', 'Confirm on the mechanism too: nr_throttled has stopped climbing. Then take the numbers to the FinOps pilot before it reaches other services.']
        ],
        update: '09:52 UTC: Mitigated. From about 09:05, product search was intermittently slow during the morning peak: 1 to 2% of searches took over half a second, some over 2 seconds. A cost-saving configuration change shipped yesterday capped how much processing power each search server could use in short bursts and made autoscaling unstable. We reverted it at 09:48 and search latency is back to normal. Next: re-plan the cost change with measurements. Next update at 12:00.',
        mechanism: 'The kernel enforces a CPU limit with CFS bandwidth control: 500m means 50 ms of CPU time per 100 ms period, shared by every thread in the container. A Node process has more threads than its event loop, so a burst of ranking, gzip and garbage collection can spend the quota early in a period, and then every thread waits until the next one. A one-minute average of 45% hides 100 ms windows at 100%. The HPA amplified it: with a 0 s scale-down window it removed pods on every dip, the survivors ran hotter and throttled more, and each scale-up added cold pods.',
        trap: 'Scaling to 40 replicas looks like adding CPU, but the HPA owns the replica count and takes it back within seconds, and the new pods arrive cold. Deleting the HPA freezes replicas wherever the last flap left them. Neither changes the 50 ms each pod gets per period, which is what stalls requests.',
        staff: 'Know what each resource setting does. Requests drive scheduling and autoscaling; CPU limits only cap bursts, and they cost latency when they bite. Measure throttling (nr_throttled ÷ nr_periods) next to latency before changing limits, and roll resource changes like code: one service first, with a metric to watch and a rollback ready.',
        interview: 'Kubernetes resource questions come up constantly: requests vs limits, QoS classes, CFS quota and throttling, and how the HPA computes desired replicas (ceil of current × utilisation ÷ target) with stabilisation windows. A strong answer separates the cost argument from the latency argument and says what you would measure.'
      }
    }
  ]};
})(globalThis);
