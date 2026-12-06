# StaffQuest

Practise production engineering the way you will actually do it: get paged, investigate with real commands, mitigate safely, verify, write the update, then compare with how a staff engineer ran the same incident. StaffQuest is a free, static web app for junior engineers working toward the judgment of strong senior and staff engineers, with interview preparation built in.

**Live site:** https://staffquest.vercel.app (see [Deploy](#deploy)). You can also open [daily-practice/dist/index.html](daily-practice/dist/index.html) directly in a browser. It is plain HTML, CSS and JavaScript, with no build step and no account.

## How a day works

Today gives you a four-step loop of about 75 minutes. The page highlights the next step and ticks each one off as you finish it:

1. **Warm-up graph (2 min).** One dashboard from *Read the graph*. Pick the best first read before the reveal.
2. **Daily mission (≈45 min).** Learn one mechanism, try it in a lab, answer a short retrieval check, and keep a field note. There are 24 weeks and 120 missions, from processes and networking to Kubernetes, data, delivery, SLOs and distributed systems.
3. **Staff rep (8 min).** One judgment drill from the Staff Mindset Gym. Commit your call and reasoning before the expert analysis opens.
4. **Page or pull request (≈15 min).** Days alternate between an on-call shift and a pull request from the review queue, so you practise both preventing incidents and handling them.

XP, a practice rank, a streak, side quests and badges show momentum. They count reps, not competence. The page says so.

## What's inside

- **[On-call simulator](daily-practice/dist/index.html#oncall).** Eleven shifts with a terminal that accepts real `kubectl`, `redis-cli`, `psql`, `gcloud`, `curl`, `openssl`, `helm` and `git` commands and returns realistic output. Every command costs simulated minutes while a customer-impact counter climbs. Some actions make things worse (`FLUSHALL`, `seek` to now, scaling into a shared pool, dropping another team's replication slot, deleting a TLS secret). Each shift ends with a root-cause pick, a prevention pick and a written status update, then a scored review: your timeline next to the expert path, the mechanism, the trap, the staff move and the interview angle. Useful commands collect in your personal *toolbelt*.
  - Starter: CrashLoopBackOff after a deploy (missing secret) · OOMKilled sawtooth (unbounded cache)
  - Core: Redis evictions from a 1.3 GB key (UNLINK vs DEL vs FLUSHALL) · connection-pool starvation from an HTTP call inside a transaction · Pub/Sub poison message without a DLQ · TLS certificate expiry behind green dashboards (cert-manager DNS-01 failing on a disabled key)
  - Advanced: Cloud NAT port exhaustion with keep-alive disabled · LLM-gateway retry storm from a flag change · Postgres disk filled by an inactive replication slot · five-second latency steps from `ndots:5` search-domain expansion and a node conntrack race · slow at 45% CPU (CFS throttling after a limit change, and an HPA that flaps without a scale-down stabilisation window)
- **[Review queue](daily-practice/dist/index.html#review)** (new). Ten realistic pull requests with diffs. Flag the lines that would cause an incident, choose request changes, comment or approve, and write the review comment you would leave. One PR is safe to approve, and every PR has decoys that look risky but aren't. The score rewards catches by severity and penalises noise. The reveal shows the incident each bug would cause, a staff engineer's review comment, and what to look for at work. Topics: retries without idempotency keys, side effects inside transactions, unsafe migrations (`CREATE INDEX` without `CONCURRENTLY`, renames without expand/contract), probes and memory limits, cache stampedes and `KEYS`, acking before processing, secrets and PII in logs, high-cardinality metrics, a public Terraform database with `roles/editor`, and prompt injection and unbounded tokens in an LLM feature.
- **[Read the graph](daily-practice/dist/index.html#signals)** (new). Twelve two-minute dashboard rounds: sawtooth memory, a step after a deploy, tail latency with idle CPU, a cache-hit cliff, a queue backlog, retry amplification, disk runway, a nightly alert, CPU throttling, one bad pod, NAT port exhaustion and burn-rate alerting. Charts have a crosshair tooltip, a legend and a data table. The reveal highlights the part of the chart that matters and names the next command to run. Speed earns a small bonus; the first answer is the one that counts.
- **[Job readiness](daily-practice/dist/index.html#ready)** (new). Twelve responsibilities production engineers carry every week (triage, container debugging, dashboards, code review, safe changes, dependencies, data systems, cloud networking and IAM, incident leadership, trade-off decisions, capacity, AI features). Each shows the reps that practise it, the interview loops it feeds, and one way to prove it on a real system.
- **[Staff Mindset Gym](daily-practice/dist/index.html#mindset).** 18 staff-skill reps (first principles, symptoms vs causes, reversibility, trade-offs, ADRs, design review, incident command, migrations, operability…) and 12 “when should we…?” judgment calls, in five formats: choose, sort, review a doc, prioritise and estimate.
- **[Service journey](daily-practice/dist/index.html#service).** One checkout service from its first page through API design, runtime diagnosis, delivery, telemetry, data replay, zone loss, handoff and a mock interview.
- **Incident room and Decision desk.** Seven incident packets, and 17 open-ended decision cases with expert reviews and a changed constraint 14 days later.
- **[Field guide](daily-practice/dist/index.html#field)** and **[field manual](daily-practice/dist/guides/index.html).** 24 weekly briefs with causal diagrams, 44 failure guides, a platform map, a glossary with GCP/AWS/Azure equivalents, a debugging toolbox, patterns and decisions, and an interview guide. Each week links the shifts, pull requests and graphs that practise it.
- **Runnable labs.** [Checkout on call](daily-practice/dist/guides/checkout-lab.html) (Node API + Redis, two injected faults), the [order worker](daily-practice/dist/guides/order-worker.html) (SQLite, crash recovery and duplicate effects) and a [Kubernetes runtime lab](daily-practice/dist/guides/runtime-lab.html) on kind.
- **Two themes.** *Night shift* (dark, the default: a graphite control room with amber signals) and *Day shift* (light: a warm paper field notebook with rust accents), switchable from the top bar on every page. Type is self-hosted Inter, Space Grotesk and JetBrains Mono (SIL Open Font License, in `dist/fonts/`), so the strict CSP stays intact. Diagrams and charts follow the theme.

Progress lives in your browser. Progress → Export backup saves everything (missions, mindset reps, on-call shifts, pull-request reviews, graph rounds, incidents, decisions and workplace evidence) as one JSON file, and Import restores it on another device. Nothing is sent to a server or an AI.

## Learning plan

Start with [the strategy](growth-program/strategy.md), the [weekly roadmap](growth-program/roadmap.md) and the [program index](growth-program/README.md). The source requirements are in [growth-platform-engineer.md](growth-platform-engineer.md). The [review and improvement plan](docs/learning-review.md) records each review's findings and the changes made.

## Develop

The hub is in [daily-practice/dist](daily-practice/dist): one module per feature (`oncall.js` with `oncall-data.js`, `review.js` with `review-data.js`, `signals.js` with `signals-data.js`, `mindset.js` with `mindset-data.js`, and so on), wired together by `app.js`. `readiness.js` stores nothing: it reads the other modules' records. Theme tokens are in `styles.css`, and `theme.js` applies the saved theme before first paint.

Run the dependency-free checks (Node.js 22.13+):

    node --test daily-practice/*.test.mjs

The checkout test exercises both Redis faults when Redis is installed, and the worker tests use Node's bundled SQLite. `oncall.test.mjs` checks every shift for reachable clues, a safe fix, a tempting trap and an expert path that scores three stars within par. It also covers debrief gating, harm and data-loss scoring, and backup validation. `practice.test.mjs` checks every pull request and graph round for well-formed data, the review and graph flows, backups, readiness links and the Today loop.

To add an on-call shift, append an object to `daily-practice/dist/oncall-data.js`. Give it a page, a brief, clues, commands (with `keys` to match, `out`, optional `when` variants, and `tag`, `sets`, `harm` and `verify`), cause and follow-up questions, and an expert section. The tests will tell you what is missing.

To add a pull request, append to `daily-practice/dist/review-data.js`. Write each file's diff as unified-diff text and mark the lines that matter: `⟦id⟧` on a line that carries an issue (the id matches an entry in `issues`, with a severity, the incident it would cause, the fix and a staff comment) and `⟦~id⟧` on a decoy that looks risky but is fine (explained in `decoys`). The markers are stripped before display.

To add a graph round, append to `daily-practice/dist/signals-data.js`: one to three charts (series of points, optional `limit`, deploy `marks` and `stepped`), four options with the best read as `answer`, the `band` to highlight on reveal, and `why`, `check` and `misread` text. Options are shuffled for display, so write them in any order.

## Deploy

`vercel.json` serves `daily-practice/dist` as a static site with a strict Content-Security-Policy and other security headers. `.vercelignore` uploads only the hub. Pushing to GitHub does not deploy. From the repo root:

    npx vercel deploy --prod

The legacy application scaffold (`src/`, `content/`, `tests/`, `vite.config.ts`) and planning documents remain for reference. They are not part of the deployed hub.

The curriculum, simulator and quizzes are learning aids. They are not evidence of staff-level ownership or a hiring guarantee. Operational competence comes from repeated practical work, reviewed by people who have done it.
