The objective should be to become the engineer whom people turn to when a production system fails, an architecture needs improvement, or a difficult technical decision needs to be made.

Here is the expanded prompt:

# Objective: Develop Real-World Staff-Level Software Engineering Competence

## 1. Primary Objective

The first and foremost priority must be developing deep, practical, real-world software engineering skills that directly improve my performance as a software engineer in a production environment.

The goal is not merely to prepare for system design interviews, accumulate theoretical knowledge, learn new frameworks, or acquire certifications.

The goal is to become an exceptional, technically dependable Staff/Principal Software Engineer who can:

- Understand unfamiliar production systems quickly.
- Independently investigate and resolve complex production incidents.
- Design reliable, scalable, maintainable and cost-efficient applications.
- Understand how different components of an organisation's technology infrastructure interact.
- Anticipate failure scenarios before they occur.
- Make engineering decisions backed by reasoning, evidence and trade-offs.
- Identify architectural weaknesses and technical debt.
- Navigate comfortably across application, infrastructure, networking, database and platform layers.
- Take end-to-end ownership of complex production systems.
- Become the engineer other engineers consult when facing difficult technical problems.

Real-world software engineering, platform engineering, distributed systems, production debugging, infrastructure and operational excellence must be the primary focus.

AI-specific engineering should be a subsequent specialisation built on top of this foundation.

---

## 2. Everyday Production Engineering and Debugging

Develop the practical ability to investigate, diagnose and resolve issues that engineers encounter in real production environments.

Cover scenarios such as:

### Application failures

- APIs suddenly returning 500, 502, 503 or 504 errors.
- API latency increasing without an increase in traffic.
- Intermittent request failures.
- APIs working locally but failing in production.
- Memory leaks and unexpected memory consumption.
- CPU spikes and event-loop blocking.
- Thread pool and connection pool exhaustion.
- Dependency failures and cascading outages.
- Deadlocks, race conditions and concurrency issues.
- Requests succeeding but data remaining inconsistent.
- Duplicate requests and unintended duplicate operations.
- Application performance degradation following deployments.
- Slow application startup and graceful shutdown failures.

### Database failures

- Database connection exhaustion.
- Slow queries and missing indexes.
- Lock contention and deadlocks.
- Replication lag.
- High database CPU and memory usage.
- Long-running transactions.
- Database storage exhaustion.
- Connection pooling misconfiguration.
- Data corruption and consistency issues.
- Poorly designed database schemas.
- Query performance degradation as data volume increases.

### Redis and caching failures

- Redis memory exhaustion.
- Cache eviction policies and their consequences.
- Cache stampedes and cache penetration.
- Hot keys and large keys.
- Stale cache and invalidation problems.
- Redis connection failures.
- Expensive Redis commands.
- Replication and failover problems.
- Distributed lock failures.
- Unexpected TTL behaviour.
- Understanding what happens to applications when Redis becomes unavailable.

### Networking failures

- DNS resolution failures.
- TCP connection timeouts.
- TLS handshake and certificate failures.
- Connection resets.
- NAT port exhaustion.
- Firewall and security rule misconfigurations.
- Load balancer failures.
- Service-to-service connectivity problems.
- Packet loss and network latency.
- Ingress and egress failures.
- Network policy misconfigurations.
- Cross-region connectivity issues.

For every failure scenario, teach:

1. What symptoms users and engineers observe.
2. What metrics, logs and traces should be investigated.
3. How to form and eliminate hypotheses.
4. Which tools, commands and dashboards should be used.
5. How to isolate the affected component.
6. How to determine the blast radius.
7. How to mitigate the issue immediately.
8. How to identify the underlying root cause.
9. How to implement a permanent fix.
10. How to prevent recurrence through architecture, monitoring, testing and operational improvements.

The focus must be on developing a systematic debugging mindset rather than memorising troubleshooting commands.

---

## 3. Standard Practices for Production-Grade Software Engineering

Understand how experienced engineers design applications intended to run reliably in production for years.

Cover:

- API design and REST conventions.
- API versioning and backward compatibility.
- Authentication and authorisation.
- Multi-tenant application architecture.
- Request validation and error handling.
- Idempotency and deduplication.
- Pagination, filtering and sorting.
- Rate limiting and throttling.
- Timeouts, retries and exponential backoff with jitter.
- Circuit breakers and bulkheads.
- Graceful degradation.
- Backpressure and load shedding.
- Connection pooling.
- Configuration management.
- Feature flags.
- Caching strategies and invalidation.
- Synchronous versus asynchronous communication.
- Background jobs and task scheduling.
- Event-driven architecture.
- Message queues and dead-letter queues.
- Transaction management.
- Transactional Outbox and Saga patterns.
- Database migration strategies.
- Schema evolution.
- Dependency management.
- Application lifecycle management.
- Graceful shutdown.
- Health, readiness and liveness checks.
- Security and tenant isolation.
- Audit logging.
- Automated testing strategies.
- Load testing and capacity planning.

For every design pattern, explain:

- The real-world problem it solves.
- When it should be used.
- When it should not be used.
- Common implementation mistakes.
- Failure scenarios.
- Operational complexity.
- Performance implications.
- Infrastructure cost implications.
- Alternative approaches and their trade-offs.
- How to implement it in an actual production application.

Avoid presenting design patterns as universally applicable best practices. Teach how engineering context determines the correct decision.

---

## 4. Platform Engineering and Infrastructure Fundamentals

Develop a deep understanding of the infrastructure on which modern software companies operate.

Do not assume that familiarity with a term implies understanding.

For each concept, explain what it is, why it exists, how it works internally, where it fits within the broader architecture, how engineers interact with it and what happens when it fails.

### Operating systems and compute

- Processes and threads.
- CPU cores and scheduling.
- Virtual memory.
- Heap and stack.
- RSS, VSZ and working set memory.
- File descriptors.
- Sockets.
- System calls.
- Context switching.
- Linux namespaces.
- Control groups (cgroups).
- Signals.
- OOM killer.
- Disk I/O.
- IOPS and throughput.
- CPU throttling.
- Virtual machines.
- Containers and hypervisors.

### Networking

- IP addresses and subnets.
- CIDR notation.
- Ports and sockets.
- TCP, UDP and HTTP.
- HTTP/1.1, HTTP/2 and HTTP/3.
- DNS.
- TLS and mTLS.
- NAT and SNAT/DNAT.
- Gateways and routing tables.
- VPCs.
- Public and private subnets.
- Firewalls and security groups.
- Network address translation gateways.
- Load balancers.
- Reverse proxies.
- Forward proxies.
- API gateways.
- Ingress and egress.
- Private endpoints.
- VPC peering.
- VPNs.
- Connection tracking.
- Keep-alive connections.
- Network policies.

### Containers and Kubernetes

- Docker images and containers.
- Image layers and registries.
- Container runtimes.
- Dockerfiles.
- Kubernetes architecture.
- Control plane and worker nodes.
- Pods.
- Deployments.
- ReplicaSets.
- StatefulSets.
- DaemonSets.
- Jobs and CronJobs.
- Namespaces.
- Services.
- ClusterIP, NodePort and LoadBalancer.
- Ingress controllers and Gateway API.
- ConfigMaps and Secrets.
- Resource requests and limits.
- Horizontal and vertical pod autoscaling.
- Cluster autoscaling.
- Node pools.
- Persistent volumes and claims.
- Storage classes.
- Pod disruption budgets.
- Taints and tolerations.
- Node and pod affinity.
- Kubernetes scheduling.
- Kubernetes RBAC.
- Helm charts.
- YAML manifests.
- Kubernetes operators.
- Service meshes.
- Istio and Envoy.
- Sidecars.
- Service discovery.
- Rolling updates and rollbacks.

### Cloud infrastructure

- Compute instances.
- Managed Kubernetes.
- Managed databases.
- Object storage.
- Block storage.
- Load balancing.
- Identity and access management.
- Service accounts.
- Secrets managers.
- Key management services.
- Cloud networking.
- Regions and availability zones.
- Cloud quotas and service limits.
- Infrastructure as Code.
- Terraform.
- Disaster recovery.
- Backup and restore.
- High availability.
- Cloud cost management.

Use GCP and GKE as the primary practical environment where appropriate, while explaining equivalent AWS and Azure concepts.

---

## 5. Deployment Engineering, DevOps and CI/CD

Understand the complete lifecycle of software from a developer's laptop to production.

Explain how a modern software company manages:

- Git repositories and branching strategies.
- Pull requests and code reviews.
- GitHub Actions and workflows.
- Jenkins pipelines.
- Build systems.
- Automated tests.
- Dependency scanning.
- Container image creation.
- Artifact repositories.
- Image registries.
- Deployment configuration.
- Environment-specific configuration.
- Secrets injection.
- Helm deployments.
- Terraform.
- GitOps.
- Argo CD.
- Development, staging and production environments.
- Rolling deployments.
- Canary deployments.
- Blue-green deployments.
- Feature flag-based rollouts.
- Database migrations during deployments.
- Rollback strategies.
- Deployment approvals.
- Supply chain security.
- Deployment health verification.

Trace the complete sequence:

Developer commits code → Pull request → CI checks → Build → Tests → Container image → Image registry → Deployment pipeline → Kubernetes → Service discovery → Load balancer → Production traffic → Monitoring.

Explain what happens at each stage, which component is responsible, what can fail and how an engineer investigates the failure.

---

## 6. Observability, Monitoring and Site Reliability Engineering

Develop the ability to understand the health and behaviour of production systems.

Cover:

- Metrics, logs and distributed traces.
- Structured logging.
- Correlation IDs.
- Request tracing.
- OpenTelemetry.
- Prometheus.
- Grafana.
- Alertmanager.
- Loki.
- Jaeger and Tempo.
- GCP Cloud Logging and Monitoring.
- ClickHouse-based observability platforms.
- Dashboards.
- Alerting rules.
- Alert fatigue.
- Metric cardinality.
- Sampling.
- RED and USE monitoring methods.
- Latency percentiles: p50, p95, p99 and p99.9.
- Throughput.
- Error rates.
- Saturation.
- Availability.
- SLI, SLO and SLA.
- Error budgets.
- Burn-rate alerts.
- Synthetic monitoring.
- Distributed tracing.
- Profiling.
- Incident management.
- On-call engineering.
- Runbooks.
- Root cause analysis.
- Blameless postmortems.
- Mean time to detect and recover.

Teach how to answer questions such as:

- Why is p99 latency increasing while average latency remains stable?
- How do I identify which downstream service is responsible for a slow request?
- How do I determine whether an outage is caused by application code or infrastructure?
- Which metrics should I monitor for a newly launched service?
- What alerts should wake up an engineer at night?
- How can I determine whether a deployment caused an incident?
- How do I distinguish a memory leak from normal memory growth?
- How do I detect a system approaching its capacity limits?

Do not restrict observability to creating dashboards. Teach how experienced engineers use telemetry to reason about systems.

---

## 7. Data Infrastructure and Storage Systems

Understand how software companies store, process, retrieve and analyse data.

Cover:

- OLTP versus OLAP.
- PostgreSQL and MySQL.
- Redis.
- ClickHouse.
- Elasticsearch and OpenSearch.
- Document databases.
- Object storage.
- Time-series databases.
- Column-oriented versus row-oriented storage.
- Indexes, B-trees and LSM trees.
- Write-ahead logs.
- Transactions and isolation levels.
- Replication.
- Partitioning and sharding.
- Query execution plans.
- Connection pooling.
- Data retention.
- Kafka.
- Google Cloud Pub/Sub.
- Message brokers.
- Change data capture.
- Event streaming.
- Batch versus stream processing.
- Data warehouses and data lakes.
- Delivery guarantees and message ordering.

Explain why an organisation uses multiple storage technologies rather than a single database for everything.

For example, explain why an organisation might use PostgreSQL for transactional data, Redis for ephemeral execution state, ClickHouse for analytics and observability, Pub/Sub for asynchronous communication and object storage for large artifacts.

Explore the failure modes, consistency guarantees, operational complexity and costs of each technology.

---

## 8. Understanding How an Entire Company's Platform Functions

Do not teach infrastructure components as isolated technologies.

The primary goal is to understand how everything fits together inside a real software organisation.

Construct and progressively explore a realistic production-grade, multi-tenant SaaS platform consisting of:

- Frontend applications.
- Public APIs.
- API gateways.
- Authentication services.
- Backend microservices.
- Kubernetes clusters.
- Service meshes.
- Load balancers.
- Redis.
- Transactional databases.
- Analytical databases.
- Message queues.
- Background workers.
- Object storage.
- CI/CD pipelines.
- Secrets management.
- Observability infrastructure.
- Cloud networking.
- Security policies.

Trace real user requests through the entire platform.

For example:

1. A user clicks a button in a web application.
2. DNS resolves the application's endpoint.
3. The client establishes a network connection.
4. Traffic reaches the CDN or load balancer.
5. An API gateway applies authentication and routing.
6. A Kubernetes ingress or gateway forwards the request.
7. A backend service processes the request.
8. The service communicates with Redis, a database or another service.
9. An asynchronous event may be published.
10. A worker consumes the event.
11. Metrics, logs and traces are generated.
12. The response reaches the user.

Explain precisely how each component participates and what would happen if it becomes slow, unavailable, overloaded or misconfigured.

Also trace other flows:

- A new application deployment.
- An autoscaling event.
- A database failover.
- A Kubernetes node failure.
- A regional outage.
- A secrets rotation.
- A sudden 10x traffic spike.
- A rollback following a faulty release.
- A security incident.
- An asynchronous job that fails halfway through execution.

Develop a complete mental model of a modern software company's technology platform.

---

## 9. Distributed Systems and Staff-Level Engineering Decisions

Teach distributed systems through practical engineering problems rather than academic theory alone.

Cover:

- Horizontal versus vertical scaling.
- Consistency and availability.
- Network partitions.
- Consensus.
- Leader election.
- Replication.
- Distributed locking.
- Clock skew.
- Distributed transactions.
- Message delivery semantics.
- Eventual consistency.
- Durable execution.
- Failure isolation.
- Fault tolerance.
- Workload scheduling.
- Resource allocation.
- Capacity estimation.
- Concurrency control.
- Multi-region architecture.
- Disaster recovery.
- Performance and cost optimisation.

Develop the ability to answer questions such as:

- When should we scale horizontally versus vertically?
- When should we introduce a queue?
- When is a monolith better than microservices?
- When does caching make a system less reliable?
- Should a service use synchronous or asynchronous communication?
- When should a database be sharded?
- When should we build a platform internally versus use a managed service?
- When should we introduce Kubernetes?
- When does a service mesh introduce unnecessary complexity?
- When should we optimise performance versus increase infrastructure capacity?
- How should we design a system when the reliability of downstream dependencies is unknown?
- How do we recognise premature optimisation or overengineering?

Teach how to systematically identify trade-offs involving:

- Reliability.
- Availability.
- Latency.
- Throughput.
- Consistency.
- Security.
- Cost.
- Maintainability.
- Operational complexity.
- Developer productivity.
- Business requirements.
- Migration risks.
- Future scalability.

The objective is to develop engineering judgement, not simply architectural vocabulary.

---

## 10. Practical Learning Methodology

Avoid a conventional curriculum that teaches concepts in isolation and expects learners to memorise definitions.

Use the following learning progression wherever possible:

**Problem → Mental model → Fundamentals → Internal mechanics → Implementation → Failure simulation → Debugging → Trade-offs → Production best practices.**

For each major topic:

1. Introduce a realistic production problem.
2. Explain why the problem exists.
3. Teach the underlying technical concepts.
4. Explain how the relevant technology works internally.
5. Build a practical implementation.
6. Deliberately introduce controlled failures in a local or sandbox environment.
7. Investigate failures using actual engineering tools.
8. Implement appropriate mitigations.
9. Evaluate alternative architectural approaches.
10. Document the engineering decisions and lessons learned.

Include hands-on exercises involving:

- Linux commands.
- Shell scripting.
- kubectl.
- Docker CLI.
- gcloud CLI.
- curl.
- dig and nslookup.
- ss and netstat.
- tcpdump.
- openssl.
- top and htop.
- strace.
- lsof.
- vmstat and iostat.
- Database query analysis.
- Redis CLI.
- PromQL.
- Grafana.
- Load testing tools.
- Application profilers.
- Cloud log explorers.

For each tool, explain when to use it, how to interpret its output and what conclusions can or cannot be drawn from that output.

---

## 11. Production Engineering Laboratories

Design a series of realistic hands-on engineering laboratories in which I build, deploy, observe, break and repair systems.

Example laboratories:

- Deploy a multi-service application on Kubernetes.
- Configure ingress, TLS and service-to-service communication.
- Diagnose a pod repeatedly entering CrashLoopBackOff.
- Investigate an OOMKilled container.
- Identify CPU throttling despite low average CPU utilisation.
- Simulate Redis memory exhaustion.
- Create and resolve a database connection pool bottleneck.
- Diagnose a slow API using distributed traces.
- Simulate DNS and network failures.
- Introduce a retry storm and mitigate it.
- Implement idempotency for a financial transaction API.
- Design a reliable asynchronous job-processing system.
- Implement canary deployments and automatic rollback.
- Handle duplicate and out-of-order events.
- Simulate a downstream dependency outage.
- Configure meaningful Grafana dashboards and alerts.
- Load-test an application and identify its actual bottleneck.
- Diagnose a Kubernetes deployment that works in staging but fails in production.
- Conduct a simulated production incident and write a postmortem.
- Estimate infrastructure capacity and cost for a growing SaaS product.

The laboratories should intentionally contain ambiguity and incomplete information so that I develop investigative skills rather than merely following tutorials.

---

## 12. Staff-Level Engineering Mindset

Beyond technical knowledge, teach how exceptional Staff and Principal Engineers think.

Focus on:

- Reasoning from first principles.
- Asking the right diagnostic questions.
- Identifying hidden assumptions.
- Differentiating symptoms from root causes.
- Making decisions with incomplete information.
- Understanding second-order consequences.
- Recognising common failure patterns.
- Evaluating engineering trade-offs systematically.
- Distinguishing reversible from irreversible decisions.
- Reducing unnecessary architectural complexity.
- Prioritising engineering work based on business impact.
- Quantifying reliability, performance and cost improvements.
- Writing architecture decision records.
- Reviewing technical design documents.
- Challenging engineering proposals constructively.
- Leading incident investigations.
- Planning migrations without disrupting customers.
- Building systems that other engineers can operate confidently.

Provide realistic situations where multiple solutions are technically valid but differ in cost, complexity, risk and business suitability.

Do not immediately reveal the best solution. Encourage me to reason independently before presenting expert-level analysis.

---

## 13. Subsequent Specialisation: AI Systems and Infrastructure

Only after establishing a strong production engineering foundation, progressively introduce AI-specific engineering.

Cover:

- Agent execution runtimes.
- Durable agent execution.
- Agent state management.
- Distributed agent orchestration.
- Workflow engines.
- Tool execution and sandboxing.
- MCP infrastructure.
- Model gateways.
- LLM inference infrastructure.
- GPU resource management.
- Model serving.
- Continuous batching.
- KV caching.
- Model routing.
- Inference scheduling.
- Context management.
- Token economics.
- AI workload observability.
- Evaluation infrastructure.
- Multi-tenant AI security.
- Reliability of nondeterministic systems.

Relate every AI-specific problem to its underlying software engineering, infrastructure or distributed systems principles.

The long-term objective is to become a Staff/Principal AI Systems Engineer with exceptional general-purpose software engineering competence, rather than an AI engineer whose expertise is limited to LLM APIs and frameworks.

---

## 14. Expected Deliverables

Based on all the requirements above, develop:

1. A comprehensive competency map.
2. A dependency-aware learning roadmap.
3. A prioritised curriculum ranked by real-world usefulness.
4. A glossary of infrastructure and platform engineering terminology.
5. A collection of realistic production debugging scenarios.
6. A progressive series of hands-on engineering laboratories.
7. High-quality learning resources, including books, engineering blogs, courses, documentation and open-source projects.
8. Staff-level architecture and engineering decision-making exercises.
9. Periodic assessments that evaluate practical competence rather than memorisation.
10. A capstone project representing a realistic production software platform.
11. A competency tracking system that distinguishes theoretical familiarity from practical mastery.

Prioritise topics based on:

- Frequency of occurrence in everyday engineering work.
- Impact on production reliability.
- Practical applicability to my current role.
- Importance as a prerequisite for other concepts.
- Transferability across companies and technology stacks.
- Long-term career relevance.

Avoid unnecessary academic depth unless it directly improves engineering understanding or decision-making.

The ultimate success criterion is whether I can independently design, deploy, operate, investigate, troubleshoot and improve complex production systems with the judgement expected of an experienced Staff or Principal Software Engineer.

## **How I would prioritise this for you**

Given your existing work with agent runtimes, GCP, NestJS, Redis and distributed execution, I would allocate your learning effort differently from a typical AI engineer.

Production debugging and operational engineering

**25%**

Platform engineering, Kubernetes and DevOps

**25%**

Production-grade application engineering

**20%**

Distributed systems and engineering trade-offs

**15%**

Databases and data infrastructure

**10%**

AI-specific infrastructure

**5%**

Recommended allocation for the initial 6–12 months, rather than your entire career.

## **The most important addition: learning through one connected system**

Instead of taking ten independent courses, I would recommend building one progressively complex platform and learning everything through it.

Illustrative learning platform, supported by CI/CD, cloud networking, IAM and secrets management.

Build it. Deploy it. Monitor it. Load-test it. Break it. Debug it. Scale it. Secure it. Optimise it.

The same platform can teach you hundreds of engineering concepts while ensuring you understand how they relate to each other.

**Your first objective should be to become an exceptional production systems engineer. AI should become your competitive advantage on top of that foundation.**