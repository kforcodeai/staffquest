/* Stage 1 · See the company. Four weeks that build one map of how a large company runs on cloud infrastructure.
   Acme is the fictional company used across StaffQuest; Tidewell is a second fictional company, used only in tests,
   so every test is unseen. Domains use the reserved .example suffix. Artifacts are real formats, trimmed for teaching;
   anything simplified says so. */
(function (root) {
  'use strict';
  const map = [
    'ORGANISATION  acme.example',
    '│  people sign in through SSO and belong to groups · org policies and IAM grants flow downward',
    '│',
    '├─ folder: shared-platform ·························· owned by the platform team',
    '│    ├─ project: acme-net-host       Shared VPC · subnets per region · firewall rules · Cloud NAT · DNS',
    '│    ├─ project: acme-delivery       Artifact Registry · CI service accounts · Terraform state',
    '│    └─ project: acme-observability  logs · metrics · traces · alert routing',
    '│',
    '├─ folder: prod ····································· staging mirrors it, smaller · dev is looser',
    '│    ├─ project: acme-prod',
    '│    │    └─ GKE cluster prod-us-central1 ··········· regional: nodes in 3 zones, grouped in node pools',
    '│    │         ├─ namespace checkout   Deployment checkout-api → pods',
    '│    │         │                        each pod runs as Kubernetes service account "checkout-api"',
    '│    │         │                        → Workload Identity → an IAM principal with narrow roles',
    '│    │         ├─ namespace orders     orders-service · fulfillment-worker',
    '│    │         └─ namespace agents     agent-runtime workers',
    '│    └─ project: acme-prod-data      Cloud SQL (Postgres) · Memorystore (Redis) · Pub/Sub · BigQuery',
    '│',
    '└─ PEOPLE AND OWNERSHIP',
    '     product teams own services and carry their pager · platform team owns clusters, CI/CD, paved paths',
    '     SRE owns SLOs and the incident process · security owns IAM policy, privileged access and audit'
  ];

  const journeys = [
    {title: 'A request', week: 1, isNew: false, path: ['Click', 'DNS', 'Load balancer', 'Gateway', 'Service → pod', 'Redis · Postgres · provider']},
    {title: 'A workload’s identity', week: 2, isNew: true, path: ['Pod', 'Kubernetes service account', 'Workload Identity', 'IAM role on a resource', 'Cloud API', 'Audit log']},
    {title: 'A person’s access', week: 2, isNew: true, path: ['SSO', 'Group', 'Read-only role', 'Just-in-time request', 'Time-boxed grant', 'Audit log · expiry']},
    {title: 'An application change', week: 3, isNew: false, path: ['Pull request', 'CI: test, build, scan', 'Registry', 'GitOps repo', 'Argo CD', 'Rollout']},
    {title: 'An infrastructure change', week: 3, isNew: true, path: ['Terraform PR', 'plan in CI', 'Review + policy', 'apply by CI identity', 'Cloud resources', 'Drift check']},
    {title: 'A signal', week: 4, isNew: false, path: ['Code emits telemetry', 'Collector', 'Store', 'Alert rule', 'Pager', 'On-call engineer']},
    {title: 'Data', week: 4, isNew: false, path: ['Write to Postgres', 'Event', 'Pub/Sub', 'Analytics store', 'Dashboard']}
  ];

  const connections = [
    'Who or what starts it?',
    'What identity does it carry at each hop?',
    'Which boundary does it cross: network, trust, project or team?',
    'Who owns each hop? That is who you call when it breaks.',
    'What breaks it, and what would you see?'
  ];

  const rungs = [
    {key: 'learn', label: 'Learn', day: 'Day 1', minutes: 45, what: 'Predict, then read a short primer and check yourself.'},
    {key: 'see', label: 'See it', day: 'Day 2', minutes: 60, what: 'Follow a worked example through real artifacts.'},
    {key: 'practise', label: 'Practise', day: 'Day 3', minutes: 45, what: 'Trace the journeys and place failures. Hints are free.'},
    {key: 'bridge', label: 'Bridge', day: 'Day 4', minutes: 60, what: 'Meet the real commands behind each question.'},
    {key: 'test', label: 'Test', day: 'Day 5', minutes: 45, what: 'An unseen company. Your first attempt is kept.'}
  ];

  const tidewell = 'Tidewell runs appointment booking for clinics. You have never seen its systems. Read its artifacts the way you would on your first week in a new job.';

  const weeks = [
    // ───────────────────────────── Week 1 ─────────────────────────────
    {
      n: 1, title: 'How the company is laid out, and where a click goes', short: 'Layout and a request',
      hook: 'A customer clicks Pay. Before you read on, write down every place you think that request touches.',
      primer: [
        'A large company’s cloud is organised like a filing cabinet. At the top is the organisation. Folders group projects by team or environment: prod, staging, dev. A project is the unit for billing, permissions (IAM) and quotas, so keeping prod in its own projects means a mistake in staging cannot reach it. Rules set higher up, such as org policies and IAM grants, are inherited by everything below.',
        'The network is shared. The platform team usually runs one Shared VPC: a private network with subnets in each region, firewall rules, and Cloud NAT so private machines can reach the internet from known addresses. Application projects attach to it, so services in different projects can talk privately.',
        'Services mostly run on Kubernetes. A GKE cluster is a fleet of virtual machines (nodes, grouped in node pools). A regional cluster spreads them over three zones of one region, so losing a zone does not take the service down. Namespaces split the cluster between teams. A Deployment says “run 6 copies of checkout-api version 2.14”; Kubernetes creates pods (running copies) and keeps that many alive. A Service gives those pods one stable name and sends traffic only to the ones that are ready.',
        'A request travels from the outside in. DNS turns the name into the load balancer’s address. The load balancer and the gateway check and route it. The Service picks a ready pod, and the pod calls Redis, Postgres or another service before answering. Every hop has an owner and its own way to fail.'
      ],
      diagram: {nodes: ['Click', 'DNS', 'Load balancer', 'Gateway', 'Service → pod', 'Redis · Postgres'], caption: 'The request journey. Every box has an owner and a way to fail.'},
      terms: [
        ['Organisation, folder, project', 'The cloud’s hierarchy. A project is the boundary for billing, IAM and quotas.', 'Top of the map'],
        ['Shared VPC', 'One private network, run by the platform team, that many projects attach to.', 'acme-net-host'],
        ['Region and zone', 'A region is a geographic area (us-central1); zones are separate data centres inside it.', 'Under the cluster'],
        ['GKE cluster and node pool', 'Managed Kubernetes: a control plane plus groups of VMs that run your containers.', 'acme-prod'],
        ['Namespace', 'A named area inside a cluster, usually one per team or service.', 'checkout, orders, agents'],
        ['Deployment', 'The desired state: which image, how many copies, how to roll out a new version.', 'Inside a namespace'],
        ['Pod', 'One running copy of a service: one or more containers sharing a network address.', 'Inside a namespace'],
        ['Service', 'A stable name and address that spreads traffic over the ready pods it selects by label.', 'In front of the pods'],
        ['Load balancer and gateway', 'The front door: the load balancer takes internet traffic; the gateway routes by host and path.', 'Before the Service'],
        ['Cloud NAT', 'Lets private machines open outbound connections to the internet from fixed addresses.', 'acme-net-host']
      ],
      learn: [
        {id: 'w1-l1', kind: 'choice', ask: 'Why does a company put prod and staging in separate projects?', options: ['A project is the boundary for permissions, billing and quotas, so a grant or mistake in staging does not reach prod.', 'Kubernetes can only run one environment per project.', 'Separate projects make requests faster.'], answer: 0, why: 'Projects are where IAM grants, budgets and quotas attach. Separating environments by project limits the blast radius of a mistake.'},
        {id: 'w1-l2', kind: 'choice', ask: 'A Deployment asks for 6 replicas. What actually serves customer traffic?', options: ['The pods that are running and ready, reached through the Service.', 'The Deployment object itself.', 'Every node in the cluster, equally.'], answer: 0, why: 'A Deployment is a description. Pods do the work, and the Service only sends traffic to pods whose readiness check passes.'},
        {id: 'w1-l3', kind: 'choice', ask: 'What does a regional GKE cluster protect you from?', options: ['Losing one zone: nodes and the control plane are spread over three zones in the region.', 'A whole region going down.', 'A bad deploy.'], answer: 0, why: 'Regional means multi-zone inside one region. Surviving a region outage needs a second region, which is a bigger and costlier decision.'}
      ],
      see: {
        intro: 'Follow one Pay click through the artifacts that configure each hop. Read the note on each highlighted line, then answer the two checks.',
        artifacts: [
          {id: 'w1-dns', title: 'The DNS record', hop: 'Hop 1 · DNS', code: ['api.acme.example.   300   IN   A   34.117.92.10'], notes: [[0, 'The name resolves to the global load balancer’s address. 300 is the TTL: clients may cache this answer for 5 minutes, which matters when you change it.']]},
          {id: 'w1-route', title: 'The gateway route (Gateway API HTTPRoute)', hop: 'Hops 2–3 · load balancer and gateway', code: [
            'apiVersion: gateway.networking.k8s.io/v1', 'kind: HTTPRoute', 'metadata:', '  name: checkout', '  namespace: checkout', 'spec:', '  parentRefs:', '  - name: external-gateway', '    namespace: gateway-infra',
            '  hostnames: ["api.acme.example"]', '  rules:', '  - matches:', '    - path: {type: PathPrefix, value: /checkout}', '    backendRefs:', '    - name: checkout-api', '      port: 80'],
            notes: [[7, 'The shared gateway this route attaches to. The platform team runs it; product teams add routes.'], [12, 'The routing rule: requests for /checkout on this host go to…'], [14, '…the Service called checkout-api.']]},
          {id: 'w1-svc', title: 'The Service', hop: 'Hop 4 · Service', code: ['apiVersion: v1', 'kind: Service', 'metadata:', '  name: checkout-api', '  namespace: checkout', 'spec:', '  selector:', '    app: checkout-api', '  ports:', '  - port: 80', '    targetPort: 3000'],
            notes: [[6, 'The selector picks pods by label. Any ready pod labelled app=checkout-api receives traffic.'], [10, 'Traffic arriving on port 80 goes to port 3000 inside the container.']]},
          {id: 'w1-deploy', title: 'The Deployment (excerpt)', hop: 'Hop 5 · pods', code: ['kind: Deployment', 'metadata: {name: checkout-api, namespace: checkout}', 'spec:', '  replicas: 6', '  template:', '    metadata: {labels: {app: checkout-api}}', '    spec:', '      serviceAccountName: checkout-api',
            '      containers:', '      - name: api', '        image: us-docker.pkg.dev/acme-delivery/apps/checkout-api:2.14.0', '        ports: [{containerPort: 3000}]', '        readinessProbe: {httpGet: {path: /ready, port: 3000}}'],
            notes: [[3, 'How many copies Kubernetes keeps alive.'], [5, 'This label is what the Service selector matches.'], [7, 'The pod’s identity. Week 2 follows it to the cloud.'], [10, 'The image comes from the delivery project’s registry. Week 3 follows how it got there.'], [12, 'Until /ready answers, the pod gets no traffic.']]},
          {id: 'w1-log', title: 'A log line from the pod', hop: 'Hop 6 · dependencies', code: ['{"severity":"INFO","msg":"payment authorised","order":"o_81f2","trace":"4bf92f3577b34da6","redis_ms":2,"db_ms":18,"provider_ms":412}'],
            notes: [[0, 'One request touched Redis (2 ms), Postgres (18 ms) and the payment provider (412 ms, out through Cloud NAT). The trace ID joins this line to the same request in other services. Week 4 follows it.']]}
        ],
        questions: [
          {id: 'w1-s1', kind: 'spot', artifact: 'w1-svc', ask: 'Which line connects the Service to its pods?', answer: 6, why: 'The selector. The Service sends traffic to ready pods whose labels match it, which is why a typo in a label silently leaves a Service with no endpoints.', hint: 'Look for the line that names a label, not a port.'},
          {id: 'w1-s2', kind: 'spot', artifact: 'w1-deploy', ask: 'Which line decides when a new pod may receive traffic?', answer: 12, why: 'The readiness probe. A pod that is Running but not Ready is removed from the Service’s endpoints.', hint: 'Running and ready are different states.'}
        ]
      },
      practise: {
        intro: 'Trace the journey, then place each failure on the map. Hints are free here: use them.',
        questions: [
          {id: 'w1-p1', kind: 'order', ask: 'Put the hops of a Pay click in order.', items: ['The browser resolves api.acme.example through DNS', 'It opens a TCP and TLS connection to the load balancer’s address', 'The load balancer picks a healthy backend', 'The gateway matches host and path and checks the token', 'The Service picks a ready checkout-api pod', 'The pod calls Redis and Postgres, then the payment provider through Cloud NAT', 'The response returns along the same connection'], why: 'Outside in: name, connection, front door, routing, a ready pod, its dependencies, then back. When something fails, finding the first hop that misbehaves is most of the diagnosis.', hint: 'Nothing can connect before the name is resolved.'},
          {id: 'w1-p2', kind: 'choice', ask: 'Customers see “site can’t be reached”, and `dig api.acme.example` returns NXDOMAIN. Where is the break?', options: ['DNS', 'The gateway route', 'The pods', 'Egress through Cloud NAT'], answer: 0, why: 'NXDOMAIN means the name does not exist in DNS. No request reached Acme at all.', hint: 'Which hop comes before any connection?'},
          {id: 'w1-p3', kind: 'choice', ask: 'Every checkout-api pod is Running, none is Ready, and customers get 503 from the load balancer. Where is the break?', options: ['Service → pod: there are no ready endpoints', 'DNS', 'The payment provider', 'Nothing is broken: Running means healthy'], answer: 0, why: 'Running only means the process started. With no pod passing readiness, the Service has nothing to send traffic to, and the front door returns 503.', hint: 'Look again at the Deployment’s last line in See it.'},
          {id: 'w1-p4', kind: 'choice', ask: 'Requests to /checkout get 404 at the gateway, while /catalog works. Where is the break?', options: ['The gateway route for /checkout', 'DNS', 'Cloud NAT', 'The Postgres database'], answer: 0, why: 'The host resolves and the gateway answers, so the fault is in its routing for one path: a deleted or mistyped HTTPRoute.', hint: 'One path works through the same front door.'},
          {id: 'w1-p5', kind: 'choice', ask: 'Only calls to the payment provider time out. Redis and Postgres are fast. Where do you look first?', options: ['Egress: the path out through Cloud NAT to the provider', 'DNS for api.acme.example', 'The Service selector', 'The gateway route'], answer: 0, why: 'Only traffic leaving the private network is affected. The outbound path (NAT, firewall, the provider itself) is where requests differ.', hint: 'Which calls leave Acme’s network?'},
          {id: 'w1-p6', kind: 'choice', ask: 'One zone’s nodes go down. checkout-api keeps working with fewer pods. What happened?', options: ['Nothing broke for customers: the regional cluster absorbed a zone loss, as designed', 'DNS failed over to another region', 'The Service stopped selecting pods', 'Cloud NAT rerouted traffic'], answer: 0, why: 'Pods in the other two zones kept serving. This is what “regional” buys. Kubernetes will reschedule the lost pods if there is spare capacity.', hint: 'Not every event is an incident.'}
        ]
      },
      bridge: {
        intro: 'Each question you asked this week has a real command. You do not need to type them yet: read what they answer. You will practise them from week 5.',
        commands: [
          ['Which projects sit under the prod folder?', 'gcloud projects list --filter="parent.id=FOLDER_ID"', 'Project IDs and names: the boxes on your map.'],
          ['Which clusters run in this project?', 'gcloud container clusters list --project acme-prod', 'Cluster names, location (a region means regional), node count.'],
          ['Point kubectl at that cluster', 'gcloud container clusters get-credentials prod-us-central1 --region us-central1 --project acme-prod', 'Nothing to read: it writes credentials for kubectl.'],
          ['Which checkout-api pods exist, and are they ready?', 'kubectl get pods -n checkout -l app=checkout-api', 'READY 1/1 means serving; 0/1 means no traffic.'],
          ['Which pods is the Service actually sending traffic to?', 'kubectl get endpointslices -n checkout -l kubernetes.io/service-name=checkout-api', 'Only ready pod addresses appear. Empty means 503s.'],
          ['What does DNS answer for the API?', 'dig +short api.acme.example', 'The load balancer’s address, or nothing.']
        ],
        labs: [['Open a free Kubernetes playground (look, don’t fix)', 'https://killercoda.com/playgrounds'], ['iximiuz Labs playgrounds', 'https://labs.iximiuz.com/playgrounds']],
        questions: [
          {id: 'w1-b1', kind: 'choice', ask: 'You want to know which pods a Service is sending traffic to right now. Which command answers that?', options: ['kubectl get endpointslices -n checkout -l kubernetes.io/service-name=checkout-api', 'kubectl get deployments -n checkout', 'kubectl describe nodes'], answer: 0, why: 'EndpointSlices list the ready pod addresses behind a Service. A Deployment shows what you asked for, not what is serving.', hint: 'Desired state and serving state live in different objects.'}
        ]
      },
      test: {
        intro: tidewell,
        questions: [
          {id: 'w1-t1', kind: 'order', ask: 'A patient books an appointment on app.tidewell.example. Put the hops in order.', items: ['DNS resolves app.tidewell.example to the load balancer', 'The load balancer picks a healthy backend', 'The gateway routes /appointments to the booking-api Service', 'The Service picks a ready booking-api pod', 'booking-api asks calendar-svc, another Service in the cluster, for free slots', 'booking-api writes the appointment to Postgres', 'The confirmation returns to the patient'], why: 'Same shape as Acme’s request, with one internal service-to-service call. Once you know the shape, a new company is the same journey with different names.'},
          {id: 'w1-t2', kind: 'spot', ask: 'Tidewell’s Service for booking-api. Which line starts the rule that picks the pods?', code: ['apiVersion: v1', 'kind: Service', 'metadata:', '  name: booking-api', '  namespace: bookings', 'spec:', '  selector:', '    app: booking-api', '    tier: web', '  ports:', '  - port: 80', '    targetPort: 8080'], answer: 6, why: 'The selector. Both labels must match: a pod labelled app=booking-api without tier=web gets no traffic.'},
          {id: 'w1-t3', kind: 'choice', ask: 'Tidewell keeps prod and staging in one project, separated only by namespace. What risk does that create?', options: ['Project-level IAM grants and quotas cover both, so a staging mistake or grant can reach prod.', 'Namespaces cannot run pods.', 'DNS becomes slower.'], answer: 0, why: 'Namespaces separate Kubernetes objects, but cloud IAM, billing and quotas attach to the project.'},
          {id: 'w1-t4', kind: 'choice', ask: 'After a config change, booking-api pods are Running but 0/3 Ready. What do patients see?', options: ['Errors such as 503 from the front door: the Service has no ready endpoints.', 'Normal service, because the pods are Running.', 'DNS failures.'], answer: 0, why: 'Readiness gates traffic. Running pods that never become ready leave the Service empty.'},
          {id: 'w1-t5', kind: 'choice', ask: 'Tidewell’s cluster is zonal: all nodes in one zone. That zone has an outage. What happens?', options: ['Everything in the cluster is down until the zone recovers. A regional cluster would have kept serving from other zones.', 'Kubernetes moves the pods to another zone automatically.', 'Only the database is affected.'], answer: 0, why: 'A zonal cluster has no nodes elsewhere to move pods to. Zones are failure domains: spread across them when you need to survive one.'}
        ]
      }
    },

    // ───────────────────────────── Week 2 ─────────────────────────────
    {
      n: 2, title: 'Identity, the glue: who or what can do what', short: 'Identity and access',
      hook: 'checkout-api must read one bucket of receipts. Nobody typed a password into it. How does the cloud know it is allowed?',
      primer: [
        'Every action in the cloud is done by a principal: a person (alice@acme.example), a group, or a service account, which is an identity for a program. IAM answers one question: may this principal do this action on this resource? The answer comes from role bindings. A binding joins a principal, a role (a bundle of permissions such as roles/storage.objectViewer) and a resource (a bucket, a project, a folder). Grants are inherited downward, so a role on a folder applies to every project inside it.',
        'Inside a cluster there is a second, separate permission system: Kubernetes RBAC. It controls actions on Kubernetes objects, such as listing pods, reading Secrets or applying a Deployment. Cloud IAM controls cloud resources: buckets, databases, Pub/Sub. Being allowed in one says nothing about the other. Engineers trip over this all the time.',
        'Programs need identities without stored passwords. Each pod runs as a Kubernetes service account. With Workload Identity Federation for GKE, that account maps to an IAM principal, so the pod receives short-lived Google credentials from the node’s metadata server. There is no key file to leak or rotate. CI works the same way: a GitHub Actions job proves who it is with a signed OIDC token and receives short-lived credentials.',
        'People get as little standing access as possible. Read-only in prod is common. When an incident needs more, they request just-in-time elevation: a justification, sometimes an approver, a time limit, and then the access expires on its own. Google Cloud calls this Privileged Access Manager; Azure calls it Privileged Identity Management; companies also use tools such as Teleport. Everything is written to audit logs. Break-glass is the emergency path when the normal one is unavailable, and using it alerts security.'
      ],
      diagram: {nodes: ['Pod', 'K8s service account', 'Workload Identity', 'IAM role on resource', 'Cloud API', 'Audit log'], caption: 'A workload’s identity. No passwords: short-lived credentials at every step.'},
      terms: [
        ['Principal', 'Who is acting: a user, a group or a service account.', 'Every arrow on the map'],
        ['Service account', 'An identity for a program, not a person.', 'One per workload'],
        ['Role and role binding', 'A role bundles permissions; a binding grants it to a principal on a resource.', 'On projects, buckets, databases'],
        ['Least privilege', 'Grant the narrowest role on the smallest resource that does the job.', 'Every binding'],
        ['Kubernetes RBAC', 'Permissions for Kubernetes objects (pods, Secrets, Deployments), separate from cloud IAM.', 'Inside the cluster'],
        ['Workload Identity Federation for GKE', 'Maps a Kubernetes service account to an IAM principal, so pods get short-lived cloud credentials.', 'Between pod and cloud'],
        ['OIDC federation for CI', 'CI proves its identity with a signed token instead of a stored key.', 'acme-delivery'],
        ['Secret Manager', 'Stores secrets with versions and access control; pods read them using their identity.', 'acme-prod'],
        ['Just-in-time privileged access', 'Time-boxed, justified, audited elevation instead of permanent admin rights.', 'People → prod'],
        ['Audit logs', 'Who did what, where and when, and whether it was allowed.', 'acme-observability']
      ],
      learn: [
        {id: 'w2-l1', kind: 'choice', ask: 'checkout-api needs to read one bucket. Which grant fits?', options: ['roles/storage.objectViewer on that bucket, for the workload’s own identity.', 'roles/editor on the whole project, to avoid future tickets.', 'A downloaded service account key baked into the image.'], answer: 0, why: 'Least privilege: the narrowest role on the smallest resource. Editor on a project covers almost everything; a key in an image leaks with the image.'},
        {id: 'w2-l2', kind: 'choice', ask: 'An engineer can run `kubectl get pods` in prod but gets 403 reading a Cloud Storage bucket. How can both be true?', options: ['Kubernetes RBAC and cloud IAM are separate systems with separate grants.', 'The bucket is down.', 'kubectl caches old credentials.'], answer: 0, why: 'RBAC allowed listing pods. IAM decides the bucket. Diagnose permission errors by first asking which system said no.'},
        {id: 'w2-l3', kind: 'choice', ask: 'Why do companies prefer just-in-time elevation over permanent admin access?', options: ['Standing privilege is a permanent risk; time-boxed, justified and audited access limits what a stolen account or a mistake can do.', 'It makes requests faster.', 'Audit logs only work with it.'], answer: 0, why: 'Most of the time nobody needs write access to prod. Granting it only when needed, for a short time, shrinks the blast radius and leaves a record.'}
      ],
      see: {
        intro: 'Follow checkout-api’s identity from the pod to the bucket, then see how a person gets access during an incident.',
        artifacts: [
          {id: 'w2-ksa', title: 'The Kubernetes service account', hop: 'Pod → Kubernetes service account', code: ['apiVersion: v1', 'kind: ServiceAccount', 'metadata:', '  name: checkout-api', '  namespace: checkout', '  annotations:', '    iam.gke.io/gcp-service-account: checkout-api@acme-prod.iam.gserviceaccount.com'],
            notes: [[3, 'The pod spec says serviceAccountName: checkout-api, so its pods run as this account.'], [6, 'Workload Identity: this Kubernetes account acts as a Google service account. Newer setups can also grant IAM roles to the Kubernetes account directly, as principal://…/subject/ns/checkout/sa/checkout-api.']]},
          {id: 'w2-iam', title: 'Two IAM bindings', hop: 'Workload Identity → IAM role on the bucket', code: ['# On the Google service account checkout-api@acme-prod.iam.gserviceaccount.com', '- role: roles/iam.workloadIdentityUser', '  members:', '  - serviceAccount:acme-prod.svc.id.goog[checkout/checkout-api]', '', '# On the bucket gs://acme-prod-receipts', '- role: roles/storage.objectViewer', '  members:', '  - serviceAccount:checkout-api@acme-prod.iam.gserviceaccount.com'],
            notes: [[3, 'Only the Kubernetes account checkout-api in namespace checkout may act as this Google account. The namespace is part of the name: move the workload and this stops matching.'], [6, 'Read objects in this one bucket: least privilege.']]},
          {id: 'w2-rbac', title: 'Kubernetes RBAC for the on-call group', hop: 'People → Kubernetes objects', code: ['kind: Role', 'metadata: {name: read-pods, namespace: checkout}', 'rules:', '- apiGroups: [""]', '  resources: ["pods", "pods/log"]', '  verbs: ["get", "list", "watch"]', '---', 'kind: RoleBinding', 'metadata: {name: oncall-read-pods, namespace: checkout}', 'subjects:', '- kind: Group', '  name: checkout-oncall@acme.example', 'roleRef: {kind: Role, name: read-pods, apiGroup: rbac.authorization.k8s.io}'],
            notes: [[4, 'Pods and their logs: yes. Secrets are not in this list, on purpose.'], [11, 'GKE can map Google Groups into RBAC, so membership is managed in one place.']]},
          {id: 'w2-pam', title: 'A privileged-access entitlement (simplified)', hop: 'A person’s access', code: ['entitlement: prod-checkout-operator', 'eligible: group checkout-oncall@acme.example', 'grants: roles/container.developer on project acme-prod', 'max duration: 2h', 'requires: a justification, plus approval from another on-call engineer', 'notify: #checkout-incidents'],
            notes: [[2, 'What the person may do once approved: change workloads in the prod cluster.'], [3, 'The grant expires by itself. Nobody has to remember to remove it.']]},
          {id: 'w2-audit', title: 'An audit log entry (simplified)', hop: 'Audit log', code: ['protoPayload.methodName: "storage.objects.get"', 'protoPayload.authenticationInfo.principalEmail: "checkout-api@acme-prod.iam.gserviceaccount.com"', 'protoPayload.authorizationInfo[0].permission: "storage.objects.get"', 'protoPayload.authorizationInfo[0].granted: false', 'resource.labels.bucket_name: "acme-prod-receipts"', 'protoPayload.status.code: 7    # PERMISSION_DENIED'],
            notes: [[1, 'Who made the call.'], [3, 'The decision. Admin Activity logs are always on; Data Access logs, like this read, must be enabled for most services.']]}
        ],
        questions: [
          {id: 'w2-s1', kind: 'spot', artifact: 'w2-iam', ask: 'Which line lets pods in namespace checkout act as the Google service account?', answer: 3, why: 'The workloadIdentityUser member names the project’s identity pool, the namespace and the Kubernetes service account.', hint: 'Look for a namespace and an account name in square brackets.'},
          {id: 'w2-s2', kind: 'spot', artifact: 'w2-audit', ask: 'Which line tells you who made the call?', answer: 1, why: 'principalEmail is the authenticated identity. In an access incident, that is the first thing to check.', hint: 'Authentication answers “who”.'}
        ]
      },
      practise: {
        intro: 'Trace both identity journeys, then decide what each failure means. Hints are free.',
        questions: [
          {id: 'w2-p1', kind: 'order', ask: 'checkout-api reads a receipt from Cloud Storage. Put the steps in order.', items: ['The pod starts with serviceAccountName: checkout-api', 'The pod asks the GKE metadata server for a token', 'Workload Identity maps checkout/checkout-api to its IAM identity', 'Google issues a short-lived access token', 'The pod calls the Cloud Storage API with the token', 'IAM checks the bucket’s policy: objectViewer is granted', 'The call and the decision are written to the audit log'], why: 'Identity first, then the token, then the call, then the policy check. A 403 means the chain broke at the policy check; an authentication error means it broke earlier.', hint: 'A token is needed before any API call.'},
          {id: 'w2-p2', kind: 'order', ask: 'It is 03:00 and an incident needs a write action in prod. Put the access steps in order.', items: ['The engineer signs in through SSO', 'Group membership gives read-only roles in prod', 'They request the prod operator entitlement, with the incident link', 'Another on-call engineer approves', 'Access is granted for two hours', 'Every action is written to audit logs', 'The access expires on its own'], why: 'Standing access stays small; elevation is requested, justified, time-boxed and recorded.', hint: 'Read-only comes before elevation.'},
          {id: 'w2-p3', kind: 'choice', ask: 'Pods get 403 PERMISSION_DENIED from Cloud Storage. Last week the team moved the Deployment from namespace orders to fulfilment. Most likely cause?', options: ['The Workload Identity binding names the old namespace, so the new pods no longer map to the Google account', 'Kubernetes RBAC blocks the bucket', 'The bucket was deleted', 'A firewall rule blocks Cloud Storage'], answer: 0, why: 'The member serviceAccount:PROJECT.svc.id.goog[orders/…] no longer matches pods in fulfilment. Fix the binding through the normal reviewed change.', hint: 'Look at what the binding’s member contains.'},
          {id: 'w2-p4', kind: 'choice', ask: '`kubectl get secrets -n payments` is Forbidden for an on-call engineer, who can still list pods. What is going on?', options: ['RBAC grants pods but not Secrets, probably on purpose; request elevation if the incident needs it', 'Cloud IAM is down', 'The Secrets were deleted', 'kubectl is misconfigured'], answer: 0, why: 'Secrets are usually excluded from read-only roles. A Forbidden here is the permission model working.', hint: 'Which permission system governs Kubernetes objects?'},
          {id: 'w2-p5', kind: 'choice', ask: 'The deploy job fails with “Permission iam.serviceAccounts.getAccessToken denied” right after the GitHub repository was renamed. Where is the break?', options: ['The OIDC federation condition still expects the old repository name', 'The container registry is full', 'Kubernetes RBAC', 'The load balancer'], answer: 0, why: 'Workload Identity Federation for CI trusts tokens whose claims, such as the repository, match a condition. Renaming the repository changed the claim.', hint: 'What does the CI token say about where it came from?'},
          {id: 'w2-p6', kind: 'choice', ask: 'A service account key file turns up in a public repository. What do you do first?', options: ['Disable the key, check the audit logs for its use, then move the workload to Workload Identity', 'Delete the repository and carry on', 'Rename the service account', 'Wait to see whether anyone uses it'], answer: 0, why: 'Contain first (disable), then find out what it was used for (audit logs), then remove the need for keys. A leaked key stays valid until it is disabled.', hint: 'Contain, investigate, prevent.'}
        ]
      },
      bridge: {
        intro: 'The questions behind identity work, and the commands that answer them. Read them; you will use them in week 11.',
        commands: [
          ['Which Kubernetes service account does this pod run as?', "kubectl get pod POD -n checkout -o jsonpath='{.spec.serviceAccountName}'", 'The account name. If empty or “default”, Workload Identity mappings will not match.'],
          ['Which Google service account does it map to?', 'kubectl get serviceaccount checkout-api -n checkout -o yaml', 'The iam.gke.io/gcp-service-account annotation.'],
          ['Who may act as that Google service account?', 'gcloud iam service-accounts get-iam-policy checkout-api@acme-prod.iam.gserviceaccount.com', 'The workloadIdentityUser members.'],
          ['Who can read this bucket?', 'gcloud storage buckets get-iam-policy gs://acme-prod-receipts', 'Each role and its members.'],
          ['Am I allowed to read Secrets here, without trying?', 'kubectl auth can-i get secrets -n payments', 'yes or no, from RBAC.'],
          ['What was denied in the last hour?', "gcloud logging read 'protoPayload.status.code=7' --freshness=1h --limit=5", 'Audit entries with the principal, permission and resource.']
        ],
        labs: [['Google Cloud: Workload Identity Federation for GKE', 'https://cloud.google.com/kubernetes-engine/docs/concepts/workload-identity'], ['Google Cloud: Privileged Access Manager overview', 'https://cloud.google.com/iam/docs/pam-overview']],
        questions: [
          {id: 'w2-b1', kind: 'choice', ask: 'You want to know whether you may read Secrets in namespace payments, without triggering a denial. Which command?', options: ['kubectl auth can-i get secrets -n payments', 'kubectl get secrets -n payments --force', 'gcloud projects get-iam-policy acme-prod'], answer: 0, why: 'can-i asks RBAC directly. The project IAM policy does not decide Kubernetes object access.', hint: 'Which system governs Secrets objects in the cluster?'}
        ]
      },
      test: {
        intro: tidewell,
        questions: [
          {id: 'w2-t1', kind: 'spot', ask: 'Tidewell’s IAM policy on project tidewell-prod. Which line grants far more than its job needs?', code: ['bindings:', '- role: roles/cloudsql.client', '  members:', '  - serviceAccount:booking-api@tidewell-prod.iam.gserviceaccount.com', '- role: roles/editor', '  members:', '  - serviceAccount:reports-job@tidewell-prod.iam.gserviceaccount.com', '- role: roles/viewer', '  members:', '  - group:oncall@tidewell.example'], answer: 4, why: 'Editor on the whole project lets a nightly reports job change almost anything. It needs read access to specific data.'},
          {id: 'w2-t2', kind: 'choice', ask: 'booking-api’s Google account has roles/cloudsql.client, yet its pods are denied. The pod spec has no serviceAccountName. Most likely?', options: ['The pods run as the namespace’s default Kubernetes service account, which is not mapped to booking-api’s Google account.', 'roles/cloudsql.client is not a real role.', 'The database is full.'], answer: 0, why: 'Without serviceAccountName, pods run as “default”. The Workload Identity mapping names a specific account, so it never applies.'},
          {id: 'w2-t3', kind: 'choice', ask: 'A Tidewell on-call engineer can read pod logs, but `kubectl get secrets` is Forbidden. Is this a bug?', options: ['Probably not: RBAC deliberately allows logs but not Secrets. Request elevation if the incident needs it.', 'Yes: on-call must see everything.', 'It means the cluster is down.'], answer: 0, why: 'Read-only on-call roles usually exclude Secrets.'},
          {id: 'w2-t4', kind: 'order', ask: 'Tidewell’s CI deploys without stored keys. Put the steps in order.', items: ['A GitHub Actions job starts on a merge to main', 'The job requests an OIDC token that names its repository and branch', 'Google’s token service checks the token against Tidewell’s workload identity provider', 'The job receives short-lived credentials for the deploy service account', 'The job pushes the image and updates the GitOps repository'], why: 'The token proves where the job came from; the provider’s conditions decide whether to trust it; the credentials expire on their own.'},
          {id: 'w2-t5', kind: 'choice', ask: 'Which of these is just-in-time access?', options: ['An engineer requests prod write access for one hour with a ticket link; a peer approves; the access expires.', 'A shared admin account whose password is in the team vault.', 'Everyone on the team has Owner on prod so incidents go faster.'], answer: 0, why: 'Justified, approved, time-boxed and attributable to one person. A shared account is not attributable; permanent Owner is standing privilege.'}
        ]
      }
    },

    // ───────────────────────────── Week 3 ─────────────────────────────
    {
      n: 3, title: 'How changes reach production: application and infrastructure', short: 'Application and infrastructure changes',
      hook: 'Errors started at 14:02. Before anything else, someone asks: “what changed?” Where would you look to answer?',
      primer: [
        'Two kinds of change reach production. An application change is new code, which becomes a new container image. An infrastructure change is a new bucket, a firewall rule or a bigger database. Both go through a pull request, automated checks and a reviewer. Most companies forbid hand-made changes in prod, often called click-ops, because nobody can review, repeat or undo them.',
        'An application change goes: pull request → CI runs tests, builds an image tagged with the commit, scans it and pushes it to the registry → CI updates the image tag in a GitOps repository → Argo CD notices the change and applies it to the cluster → the Deployment rolls out new pods, which receive traffic only after they pass readiness → old pods drain and stop. A canary sends a small share of traffic to the new version first and rolls back automatically if errors rise.',
        'An infrastructure change goes: pull request to the Terraform repository → CI runs `terraform plan` and posts the diff, listing what will be added, changed or destroyed → policy checks and a reviewer read it → after merge, CI runs `terraform apply` as a deploy service account, with short-lived credentials from OIDC → Terraform’s state records what now exists. Drift detection notices manual changes. The words to look for in a plan are “destroy” and “must be replaced”.',
        'Config and flags are changes too. A ConfigMap, a new Secret version or a feature-flag toggle can break production without any deploy. Good teams record them like deploys, so “what changed?” has one answer.'
      ],
      diagram: {nodes: ['Pull request', 'CI: test, build, scan', 'Registry', 'GitOps repo', 'Argo CD', 'Rollout'], caption: 'An application change. An infrastructure change is the same idea with plan and apply.'},
      terms: [
        ['CI', 'Automation that runs on every change: tests, build, scan, publish.', 'acme-delivery'],
        ['Image tag and digest', 'A tag is a movable name (2.14.0); a digest (sha256:…) identifies exact bytes.', 'Artifact Registry'],
        ['GitOps', 'The cluster’s desired state lives in Git; a tool keeps the cluster matching it.', 'Between CI and the cluster'],
        ['Argo CD', 'A GitOps tool that syncs Kubernetes manifests from Git and reports drift.', 'Platform team'],
        ['Rolling update and canary', 'Replace pods a few at a time; a canary sends a small share of traffic to the new version first.', 'The Deployment'],
        ['Rollback', 'Return to a previous version. With GitOps, revert in Git or the tool re-applies the bad one.', 'Every change'],
        ['Terraform plan and apply', 'plan shows the intended changes; apply makes them.', 'Infrastructure repository'],
        ['State and drift', 'State records what Terraform manages; drift is reality differing from it.', 'acme-delivery'],
        ['Feature flag', 'A switch that changes behaviour at runtime without a deploy.', 'Inside the application']
      ],
      learn: [
        {id: 'w3-l1', kind: 'choice', ask: 'The pipeline is green. How do you know which code is running?', options: ['Check the image digest in the running pods and match it to the commit CI built.', 'The newest tag in the registry is always the one running.', 'A green pipeline means it is deployed.'], answer: 0, why: 'CI can pass without a rollout finishing, and tags can move. The running pods’ image is the evidence.'},
        {id: 'w3-l2', kind: 'choice', ask: 'A plan shows `-/+ resource "google_sql_database_instance" "orders"` (must be replaced). What should the reviewer do?', options: ['Stop. Replacing a database instance destroys it and its data. Change the approach before applying.', 'Approve: the plan has no errors.', 'Apply, and restore from backup if needed.'], answer: 0, why: '-/+ means destroy, then create. For stateful resources that is data loss. Deletion protection and careful review exist for this.'},
        {id: 'w3-l3', kind: 'choice', ask: 'Why does a canary send 5% of traffic to the new version first?', options: ['Real traffic tests the version while most customers stay on the old one, with automatic rollback if metrics degrade.', 'It saves compute.', 'Kubernetes cannot start all pods at once.'], answer: 0, why: 'A canary limits the blast radius of a bad release and uses real traffic as the test.'}
      ],
      see: {
        intro: 'Follow version 2.14.0 of checkout-api from merge to traffic, then review an infrastructure plan. Warm-up: read the graph “Step after the deploy” afterwards.',
        graph: 'deploy-step',
        artifacts: [
          {id: 'w3-ci', title: 'The CI workflow (GitHub Actions, excerpt)', hop: 'CI: test, build, publish', code: ['permissions:', '  id-token: write      # lets the job request an OIDC token', '  contents: read', 'jobs:', '  build:', '    steps:', '    - uses: actions/checkout@v4', '    - run: npm ci && npm test', '    - uses: google-github-actions/auth@v2', '      with:', '        workload_identity_provider: projects/123456/locations/global/workloadIdentityPools/github/providers/acme', '        service_account: ci-builder@acme-delivery.iam.gserviceaccount.com', '    - run: docker build -t us-docker.pkg.dev/acme-delivery/apps/checkout-api:${{ github.sha }} .', '    - run: docker push us-docker.pkg.dev/acme-delivery/apps/checkout-api:${{ github.sha }}'],
            notes: [[1, 'No stored key: the job asks GitHub for a signed token (week 2).'], [10, 'Google trusts tokens from this provider, under its conditions.'], [12, 'The image is tagged with the commit, so you can trace a running image back to code.']]},
          {id: 'w3-gitops', title: 'The GitOps commit', hop: 'GitOps repository', code: ['# gitops/checkout-api/values-prod.yaml', '  image:', '-   tag: 2.13.4', '+   tag: 2.14.0'],
            notes: [[3, 'The deploy is this one-line change. Reverting it is the rollback.']]},
          {id: 'w3-argo', title: 'Argo CD’s view (simplified)', hop: 'Argo CD', code: ['Name:     checkout-api-prod', 'Sync:     Synced to main (a1b9c3e)', 'Health:   Progressing', 'Images:   us-docker.pkg.dev/acme-delivery/apps/checkout-api:2.14.0'],
            notes: [[1, 'The cluster matches Git.'], [2, 'But the rollout is not finished: synced is not healthy.']]},
          {id: 'w3-rollout', title: 'The rollout in progress', hop: 'Rollout', code: ['$ kubectl rollout status deployment/checkout-api -n checkout', 'Waiting for deployment "checkout-api" rollout to finish: 2 of 6 updated replicas are available...'],
            notes: [[1, 'New pods join traffic only when ready. If this number stops moving, the rollout is stuck. That is the Friday deploy shift in week 7.']]},
          {id: 'w3-plan', title: 'A Terraform plan for review', hop: 'Infrastructure change', code: ['  # google_storage_bucket.receipts will be updated in-place', '  ~ resource "google_storage_bucket" "receipts" {', '      ~ lifecycle_rule { condition { age = 30 -> 365 } }', '    }', '  # google_compute_firewall.allow_partner will be created', '  + resource "google_compute_firewall" "allow_partner" {', '      + network       = "acme-shared-vpc"', '      + source_ranges = ["0.0.0.0/0"]', '      + allow { protocol = "tcp", ports = ["5432"] }', '    }', 'Plan: 1 to add, 1 to change, 0 to destroy.'],
            notes: [[2, 'Keep receipts for 365 days instead of 30: storage cost, maybe a retention requirement.'], [7, 'From anywhere on the internet…'], [8, '…to the Postgres port. This should not pass review.']]}
        ],
        questions: [
          {id: 'w3-s1', kind: 'spot', artifact: 'w3-plan', ask: 'Which line should a reviewer stop on before this plan is applied?', answer: 7, why: 'source_ranges 0.0.0.0/0 opens the rule to the whole internet. Combined with port 5432, it exposes Postgres. Ask for the partner’s specific ranges.', hint: 'Who could connect through this rule?'},
          {id: 'w3-s2', kind: 'spot', artifact: 'w3-ci', ask: 'Which line makes it possible to trace a running image back to the exact commit?', answer: 12, why: 'Tagging with the commit SHA links image to code. Combined with the digest in the running pods, “what is running?” has a precise answer.', hint: 'Look at how the image is named.'}
        ]
      },
      practise: {
        intro: 'Trace both change journeys, then find where each one broke. Hints are free.',
        questions: [
          {id: 'w3-p1', kind: 'order', ask: 'Put the life of an application change in order.', items: ['The pull request is reviewed and merged', 'CI runs tests and builds an image tagged with the commit', 'The image is pushed to Artifact Registry', 'CI commits the new tag to the GitOps repository', 'Argo CD syncs the change to the cluster', 'New pods pass readiness and join the Service', 'Old pods drain and stop'], why: 'Code, artifact, desired state, cluster, traffic. Each arrow can fail on its own, and each has a different place to look.', hint: 'The image must exist before anything refers to it.'},
          {id: 'w3-p2', kind: 'order', ask: 'Put the life of an infrastructure change in order.', items: ['An engineer opens a pull request to the Terraform repository', 'CI runs terraform plan and posts the diff', 'Policy checks and a reviewer read the plan', 'The change is merged', 'CI runs terraform apply as the deploy service account', 'Drift detection later compares reality with the state'], why: 'Review happens on the plan, before anything changes. Apply runs from CI with its own identity, not from a laptop.', hint: 'Nothing is applied before review.'},
          {id: 'w3-p3', kind: 'choice', ask: 'New pods are stuck in ImagePullBackOff. Which hop failed?', options: ['Pulling the image from the registry: a missing tag or no permission to pull', 'Readiness', 'The gateway route', 'Terraform state'], answer: 0, why: 'The node could not fetch the image. Check that the tag exists and that the node’s identity may read the registry.', hint: 'The pod never started its container.'},
          {id: 'w3-p4', kind: 'choice', ask: 'A fix made with `kubectl edit` during an incident disappeared an hour later. Why?', options: ['Argo CD re-applied the version in Git; the fix must go through Git, or sync must be paused deliberately', 'Kubernetes forgets edits after an hour', 'Someone deleted the cluster', 'The image was rebuilt'], answer: 0, why: 'With GitOps, Git is the source of truth. Manual changes are drift, and the tool reverts them.', hint: 'Who keeps the cluster matching Git?'},
          {id: 'w3-p5', kind: 'choice', ask: 'Errors began at 14:02. No deploy since yesterday. The flag new-pricing was switched on at 14:01. Which journey is involved?', options: ['A configuration change: the feature flag', 'An application deploy', 'An infrastructure apply', 'Nothing changed: it must be traffic'], answer: 0, why: 'Flags change behaviour without a deploy. This is why changes of every kind belong on one timeline.', hint: 'Not every change is a deploy.'},
          {id: 'w3-p6', kind: 'choice', ask: 'After a resource is renamed in code, terraform plan wants to destroy and recreate the database. What now?', options: ['Do not apply. Tell Terraform the resource moved (a moved block or state move) so the plan shows no replacement', 'Apply quickly at night', 'Delete the state file', 'Approve, since the name is the only change'], answer: 0, why: 'Terraform tracks resources by address. A rename looks like delete plus create unless you tell it the object moved.', hint: 'The real database did not change; only its name in code did.'}
        ]
      },
      bridge: {
        intro: '“What changed?” is the first question in most incidents. These commands answer it for each kind of change.',
        commands: [
          ['Which image is the Deployment running?', 'kubectl get deployment checkout-api -n checkout -o wide', 'The IMAGES column.'],
          ['What did recent revisions change?', 'kubectl rollout history deployment/checkout-api -n checkout', 'Numbered revisions you can compare.'],
          ['Has the rollout finished?', 'kubectl rollout status deployment/checkout-api -n checkout', 'How many updated replicas are available.'],
          ['Is the cluster in sync with Git?', 'argocd app get checkout-api-prod', 'Sync and health, and the commit.'],
          ['What would this infrastructure change do?', 'terraform plan', 'Each resource to add, change, replace or destroy.'],
          ['Go back to the previous version (with GitOps)', 'git revert <commit> in the GitOps repository', 'Argo CD syncs the old tag. A kubectl rollback alone would be reverted.']
        ],
        labs: [['Argo CD: core concepts', 'https://argo-cd.readthedocs.io/en/stable/core_concepts/'], ['Terraform: the plan command', 'https://developer.hashicorp.com/terraform/cli/commands/plan']],
        questions: [
          {id: 'w3-b1', kind: 'choice', ask: 'Argo CD manages the cluster with auto-sync on. What is the durable way to roll back checkout-api?', options: ['Revert the commit in the GitOps repository', 'kubectl edit the Deployment’s image', 'Delete the new pods'], answer: 0, why: 'Change the source of truth. A manual edit is drift and will be undone; deleting pods recreates them from the same spec.', hint: 'Where does the desired state live?'}
        ]
      },
      test: {
        intro: tidewell,
        questions: [
          {id: 'w3-t1', kind: 'spot', ask: 'Tidewell’s Terraform plan. Which line explains why the database would be destroyed?', code: ['  # google_sql_database_instance.bookings must be replaced', '-/+ resource "google_sql_database_instance" "bookings" {', '      ~ name             = "bookings-prod" -> "bookings-primary" # forces replacement', '        database_version = "POSTGRES_15"', '    }', '  # google_storage_bucket.exports will be updated in-place', '  ~ resource "google_storage_bucket" "exports" {', '      ~ labels = { "team" = "data" -> "reporting" }', '    }', 'Plan: 1 to add, 1 to change, 1 to destroy.'], answer: 2, why: 'Renaming a Cloud SQL instance forces a new instance: destroy, then create. This plan would delete the bookings database.'},
          {id: 'w3-t2', kind: 'order', ask: 'Put Tidewell’s release of booking-api 4.2 in order.', items: ['The pull request is merged', 'CI tests and builds an image tagged with the commit', 'The image is pushed to the registry', 'CI updates the tag in the GitOps repository', 'Argo CD syncs the cluster', 'New pods pass readiness and receive traffic', 'Old pods drain'], why: 'The same journey as Acme’s. Different company, same shape.'},
          {id: 'w3-t3', kind: 'choice', ask: 'Errors began at 10:14. The last deploy was two days ago. What do you check next?', options: ['Other changes around 10:14: config, Secrets, feature flags, infrastructure applies.', 'Roll back the last deploy anyway.', 'Restart all pods.'], answer: 0, why: 'A deploy two days ago is unlikely to explain a step at 10:14. Look for the change that lines up with the symptom.'},
          {id: 'w3-t4', kind: 'choice', ask: 'An engineer fixed prod with `kubectl edit`, and the fix vanished. Tidewell uses Argo CD. Why?', options: ['Argo CD re-applied the Git version. The fix must go through Git.', 'kubectl edit only lasts until the next pod restart.', 'The registry reverted it.'], answer: 0, why: 'GitOps treats manual changes as drift and reverts them.'},
          {id: 'w3-t5', kind: 'choice', ask: 'How do you find out which booking-api version is actually serving?', options: ['Read the image (and digest) from the running pods or the Deployment.', 'Check the newest tag in the registry.', 'Look for the last green pipeline.'], answer: 0, why: 'Only the running pods show what is serving. Tags move, and pipelines can pass without a rollout finishing.'}
        ]
      }
    },

    // ───────────────────────────── Week 4 ─────────────────────────────
    {
      n: 4, title: 'Signals, data and who owns what', short: 'Signals, data and ownership', gate: true,
      hook: 'Checkout is slow, and you are on call for the first time. Which three things would you want to open, and whose phone would you ring?',
      primer: [
        'Every hop you have mapped emits signals. Metrics are numbers over time: request rate, errors, latency, saturation. Logs are individual events. Traces follow one request across services, with a timed span for each hop. An OpenTelemetry collector ships them to stores (Prometheus or Cloud Monitoring, Cloud Logging or ClickHouse, Tempo or Cloud Trace), and Grafana or the console reads them.',
        'Alerts are rules over those signals. A good page describes customer pain, such as “checkout is failing faster than the error budget allows”. It routes to the owning team’s on-call and links a runbook. Alerts on causes such as “CPU above 80%” usually belong on dashboards, not pagers.',
        'Data moves too. The product writes to an OLTP database (Cloud SQL Postgres). Changes are published as events (Pub/Sub) or captured by change data capture, and land in an analytics store (BigQuery or ClickHouse) minutes later. Redis holds short-lived state such as sessions, idempotency keys and cache. Each store does a different job, and each has an owner.',
        'Product teams own their services and data, and carry their pager. The platform team owns clusters, CI/CD and the paved paths. SRE owns the SLO and incident process. Security owns IAM policy, privileged access and audit. When you map a system, write the owner next to each box: that is who you call at 03:00. A service catalog usually records this.'
      ],
      diagram: {nodes: ['Code emits telemetry', 'Collector', 'Metrics · logs · traces', 'Alert rule', 'Pager', 'On-call engineer'], caption: 'A signal reaching a person. The data journey runs beside it.'},
      terms: [
        ['Metric, log, trace', 'Numbers over time; individual events; one request’s path with a timed span per hop.', 'acme-observability'],
        ['OpenTelemetry', 'The open standard and collector for emitting and shipping all three.', 'In every pod and node'],
        ['SLI and SLO', 'What you measure for users (an SLI) and the target for it (an SLO), such as 99.9% of checkouts succeed.', 'Per service'],
        ['Error budget and burn rate', 'The failure an SLO allows; burn rate is how fast you are spending it.', 'Alert rules'],
        ['Runbook', 'The first steps for an alert, written before the night it fires.', 'Linked from the alert'],
        ['OLTP and OLAP', 'Transactional stores for the product; analytical stores for questions across many rows.', 'acme-prod-data'],
        ['Pub/Sub and change data capture', 'Ways to move changes from the product database to other systems.', 'acme-prod-data'],
        ['Dead-letter queue', 'Where messages go after repeated failures, so they do not block the rest.', 'Next to each subscription'],
        ['Service owner and catalog', 'The team accountable for a service, recorded where everyone can find it.', 'Next to every box']
      ],
      learn: [
        {id: 'w4-l1', kind: 'choice', ask: 'Which alert should wake someone up at night?', options: ['Checkout requests failing fast enough to burn the month’s error budget in hours.', 'CPU above 80% on one node.', 'A disk at 50%.'], answer: 0, why: 'Page on customer impact that needs action now. Causes and slow trends belong on dashboards or tickets.'},
        {id: 'w4-l2', kind: 'choice', ask: 'Yesterday’s orders are on the analytics dashboard, but today’s are missing. Checkout works. Which part of the map is involved?', options: ['The path from the product database to analytics: events or change data capture.', 'The load balancer.', 'The checkout pods’ readiness.'], answer: 0, why: 'Customers are fine, so the request path works. The gap is in the data journey that feeds analytics.'},
        {id: 'w4-l3', kind: 'choice', ask: 'Who usually owns a GKE cluster upgrade, and who owns checkout-api’s error rate?', options: ['The platform team owns the cluster; the checkout team owns its service’s errors.', 'SRE owns both.', 'Whoever is on call that week.'], answer: 0, why: 'Ownership follows the boxes on the map. Shared platforms have a platform owner; services have product owners who carry their pager.'}
      ],
      see: {
        intro: 'Follow one slow checkout through its trace, the alert that fired, the data it produced, and the record that says who owns it.',
        graph: 'burn-rate',
        artifacts: [
          {id: 'w4-trace', title: 'One slow request’s trace', hop: 'Signals: traces', code: ['POST /checkout                          470 ms', '├─ gateway auth                            6 ms', '├─ checkout-api handler                  462 ms', '│  ├─ redis GET idem:o_81f2                2 ms', '│  ├─ postgres INSERT orders              18 ms', '│  └─ HTTP POST payments-provider        412 ms'],
            notes: [[5, 'Most of the time is spent waiting on the provider, outside Acme’s network. Your map tells you this call goes out through Cloud NAT.']]},
          {id: 'w4-alert', title: 'The alert rule (Prometheus format, simplified)', hop: 'Signals: alert', code: ['- alert: CheckoutErrorBudgetBurn', '  expr: |', '    sum(rate(http_requests_total{service="checkout-api",code=~"5.."}[1h]))', '      / sum(rate(http_requests_total{service="checkout-api"}[1h])) > 14.4 * 0.001', '  labels: {severity: page, team: checkout}', '  annotations:', '    runbook: https://runbooks.acme.example/checkout/errors'],
            notes: [[3, 'For a 99.9% SLO the error budget is 0.1%. Failing 14.4 times faster than that for an hour spends 2% of a 30-day budget. Real rules pair it with a shorter window.'], [4, 'Routes the page to the checkout team.'], [6, 'The first steps, written in advance.']]},
          {id: 'w4-data', title: 'Where order events go (simplified)', hop: 'Data', code: ['topic: orders-events', 'subscription: orders-to-bigquery', '  type: BigQuery subscription        # writes each message as a row', '  table: acme-prod-data.analytics.orders_raw', '  dead letter topic: orders-events-dlq (after 5 attempts)'],
            notes: [[2, 'Pub/Sub can write straight into BigQuery, with no consumer code.'], [4, 'Messages that keep failing land here instead of blocking the rest. A growing dead-letter topic means analytics is missing rows.']]},
          {id: 'w4-owner', title: 'The service catalog entry (Backstage format)', hop: 'Ownership', code: ['apiVersion: backstage.io/v1alpha1', 'kind: Component', 'metadata:', '  name: checkout-api', '  annotations:', '    pagerduty.com/service-id: PX1234', 'spec:', '  type: service', '  owner: team-checkout', '  system: payments', '  dependsOn: [resource:orders-db, resource:sessions-redis, component:payments-gateway]'],
            notes: [[8, 'Who is accountable.'], [10, 'What it depends on: the edges of your map.']]}
        ],
        questions: [
          {id: 'w4-s1', kind: 'spot', artifact: 'w4-trace', ask: 'Which line shows where the time goes?', answer: 5, why: 'The provider call takes 412 of 470 ms. Fixing anything else would barely change what the customer feels.', hint: 'Compare each span with the total.'},
          {id: 'w4-s2', kind: 'spot', artifact: 'w4-owner', ask: 'Which line tells you which team to involve?', answer: 8, why: 'owner names the accountable team. The PagerDuty annotation tells you how to reach its on-call.', hint: 'Accountability, not dependencies.'}
        ]
      },
      practise: {
        intro: 'Trace signals and data, then work out who to call. Hints are free.',
        questions: [
          {id: 'w4-p1', kind: 'order', ask: 'Put the journey from a failing request to a person in order.', items: ['checkout-api returns a 500 and records it', 'The OpenTelemetry collector exports the metric', 'The metrics store evaluates the alert rule', 'The burn-rate alert fires', 'The pager notifies checkout on-call', 'The engineer opens the runbook linked from the alert'], why: 'If nobody gets paged, one of these hops failed: no metric, no rule, a rule that never fires, or a route to nobody.', hint: 'A rule needs data before it can fire.'},
          {id: 'w4-p2', kind: 'order', ask: 'Put the journey of an order into analytics in order.', items: ['checkout-api writes the order to Postgres', 'An order event is published to Pub/Sub', 'The BigQuery subscription receives it', 'The row lands in the analytics table', 'The finance dashboard shows it'], why: 'Analytics is minutes behind the product by design. A gap at any hop shows up as missing or late numbers, while checkout keeps working.', hint: 'The product database comes first.'},
          {id: 'w4-p3', kind: 'choice', ask: 'p99 latency doubled. The trace shows the payment provider span grew from 400 ms to 3 s. What do you do?', options: ['Treat it as an external dependency problem: check the egress path and the provider’s status, and contact the payments owner', 'Restart checkout-api', 'Scale Postgres', 'Roll back the last deploy without checking'], answer: 0, why: 'The trace already located the slow hop. The next step is that hop’s owner and path, not changes to healthy parts.', hint: 'Which span grew?'},
          {id: 'w4-p4', kind: 'choice', ask: 'A 20-minute outage paged nobody. The alert fired into a chat channel nobody watches. Which hop failed?', options: ['Alert routing: the rule fired, but the route did not reach on-call', 'The metric was missing', 'The trace was sampled out', 'DNS'], answer: 0, why: 'Detection worked and notification did not. Route customer-impact alerts to the owning team’s pager.', hint: 'The alert did fire.'},
          {id: 'w4-p5', kind: 'choice', ask: 'Analytics totals lag six hours. Checkout is fine. The dead-letter topic holds 40,000 messages. Where is the break?', options: ['On the data journey: messages are failing to land in BigQuery', 'The request journey', 'Workload Identity for checkout-api', 'The load balancer'], answer: 0, why: 'Messages are being dead-lettered instead of written: often a schema mismatch or a permission problem on the table.', hint: 'Where do failing messages go?'},
          {id: 'w4-p6', kind: 'choice', ask: 'You find an unknown service connecting to orders-db, with no owner in the catalog. What is the right move?', options: ['Find the owner from labels, the repository and the audit logs, record it in the catalog, and decide together', 'Block it immediately without telling anyone', 'Ignore it: it works', 'Give it Owner so it keeps working'], answer: 0, why: 'An unowned dependency is a future incident. Identify, record and agree, unless it is actively harmful, in which case contain it and escalate.', hint: 'Ownership gaps are worth fixing.'}
        ]
      },
      bridge: {
        intro: 'Read the commands, then do the most useful exercise of the stage: map the company you work for.',
        commands: [
          ['Recent errors from one namespace', "gcloud logging read 'resource.type=\"k8s_container\" AND resource.labels.namespace_name=\"checkout\" AND severity>=ERROR' --freshness=30m --limit=20", 'Error log lines with pod and container.'],
          ['Which labels (team, owner) do these pods carry?', 'kubectl get pods -n checkout --show-labels', 'Ownership labels, if your company uses them.'],
          ['Where does this subscription deliver, and is anything dead-lettered?', 'gcloud pubsub subscriptions describe orders-to-bigquery', 'The destination table and dead-letter policy.'],
          ['Who owns this service?', 'Your service catalog (Backstage, OpsLevel or a spreadsheet)', 'Owner, on-call and dependencies.']
        ],
        labs: [['OpenTelemetry demo: a full system to explore', 'https://opentelemetry.io/docs/demo/'], ['Google SRE workbook: alerting on SLOs', 'https://sre.google/workbook/alerting-on-slos/']],
        fields: [
          {id: 'mine-layout', label: 'Your company’s layout', placeholder: 'Org, folders or accounts, environments, the main projects, clusters and namespaces you know of…'},
          {id: 'mine-request', label: 'Where a customer request enters and which hops it crosses', placeholder: 'DNS → CDN/LB → gateway → service → dependencies…'},
          {id: 'mine-identity', label: 'How a workload gets cloud permissions', placeholder: 'Workload Identity, IRSA, keys? Who reviews grants?'},
          {id: 'mine-access', label: 'How an engineer gets access to prod', placeholder: 'SSO, groups, read-only roles, just-in-time elevation, break-glass…'},
          {id: 'mine-change', label: 'How code and infrastructure changes reach prod', placeholder: 'CI system, registry, GitOps or pipeline deploys, Terraform workflow…'},
          {id: 'mine-signals', label: 'Where signals go and who gets paged', placeholder: 'Metrics, logs, traces stores; alert routing; on-call tool…'},
          {id: 'mine-owners', label: 'Owners: which team to call for each box', placeholder: 'Cluster, network, identity, your service, its database…'}
        ],
        questions: [
          {id: 'w4-b1', kind: 'choice', ask: 'You have written your company map. What makes it evidence rather than a guess?', options: ['An owner of each part reviewed it and corrected what was wrong.', 'It is long and detailed.', 'It matches the diagrams in this app.'], answer: 0, why: 'A map checked by the people who run the system is the first transfer evidence for this stage. Their corrections are the most valuable part.', hint: 'Who knows whether it is right?'}
        ]
      },
      test: {
        intro: 'Gate 0. ' + tidewell + ' This test mixes all four weeks. Pass mark: 70%.',
        questions: [
          {id: 'w4-t1', kind: 'order', ask: 'A booking-api error reaches a person. Put the hops in order.', items: ['booking-api returns a 500 and records it', 'The OpenTelemetry collector exports the metric', 'The metrics store evaluates the alert rule', 'The burn-rate alert fires', 'The pager notifies the bookings on-call', 'The engineer opens the linked runbook'], why: 'Telemetry, rule, route, person, runbook.'},
          {id: 'w4-t2', kind: 'spot', ask: 'A slow booking at Tidewell. Which line shows where the time goes?', code: ['POST /appointments                     2,840 ms', '├─ gateway auth                             5 ms', '├─ booking-api handler                  2,830 ms', '│  ├─ redis GET slot:clinic-42              1 ms', '│  ├─ calendar-svc GET /availability     2,610 ms', '│  └─ postgres INSERT appointments         19 ms'], answer: 4, why: 'calendar-svc takes 2.6 of 2.8 seconds. The next step is its owner and its own trace.'},
          {id: 'w4-t3', kind: 'choice', ask: 'calendar-svc is slow. The catalog says owner: team-scheduling. Who do you involve?', options: ['team-scheduling’s on-call, with the trace.', 'The platform team, because it runs the cluster.', 'Nobody yet; wait for it to recover.'], answer: 0, why: 'The owner of the slow hop has the context and the authority to act.'},
          {id: 'w4-t4', kind: 'choice', ask: 'Clinic dashboards stopped updating at 02:00. Bookings still work. The dead-letter topic is filling. Where is the break?', options: ['The path from events into the analytics store.', 'The booking request path.', 'DNS.'], answer: 0, why: 'The product works; the data journey does not.'},
          {id: 'w4-t5', kind: 'choice', ask: 'After reports-job moved to a new namespace, it gets 403 from BigQuery. Most likely?', options: ['Its Workload Identity binding still names the old namespace.', 'BigQuery is down.', 'Kubernetes RBAC blocks BigQuery.'], answer: 0, why: 'The namespace is part of the workload’s identity, so the old grant no longer matches.'},
          {id: 'w4-t6', kind: 'choice', ask: 'A plan shows: 0 to add, 0 to change, 1 to destroy: google_compute_firewall.allow_lb_health_checks. Approve?', options: ['No: the load balancer’s health checks would fail and it would mark every backend unhealthy.', 'Yes: removing a firewall rule only makes things safer.', 'Yes, if CI is green.'], answer: 0, why: 'Health checks reach backends through a firewall rule. Remove it and the front door sends traffic nowhere.'},
          {id: 'w4-t7', kind: 'choice', ask: 'Where would you expect Tidewell’s Cloud NAT and shared firewall rules to live?', options: ['In the shared network project run by the platform team.', 'Inside each pod.', 'In the analytics project.'], answer: 0, why: 'The network is shared infrastructure, usually in a host project with a platform owner.'},
          {id: 'w4-t8', kind: 'choice', ask: 'You need to restart a prod Deployment during an incident, and you have read-only access. Best path?', options: ['Request time-boxed elevation through the access tool, with the incident link.', 'Use a teammate’s credentials.', 'Create a service account key for yourself.'], answer: 0, why: 'Just-in-time access keeps the action attributable and time-boxed. The other two bypass the controls.'},
          {id: 'w4-t9', kind: 'choice', ask: 'Which of these should page Tidewell’s on-call?', options: ['Bookings failing fast enough to spend a month of error budget in a few hours.', 'One node at 85% CPU.', 'A nightly batch taking 10% longer than usual.'], answer: 0, why: 'Page on customer impact that needs action now.'},
          {id: 'w4-t10', kind: 'order', ask: 'booking-api reads an object from Cloud Storage. Put the identity steps in order.', items: ['The pod runs as its Kubernetes service account', 'It gets a token from the GKE metadata server', 'Workload Identity maps it to an IAM identity', 'It calls the Cloud Storage API with the token', 'IAM checks the bucket policy and the audit log records the decision'], why: 'Account, token, mapping, call, decision.'}
        ]
      }
    }
  ];

  root.SQ_COMPANY = {map, journeys, connections, rungs, weeks, passMark: 70};
})(globalThis);
