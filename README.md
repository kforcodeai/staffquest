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

On the public site, progress lives in your browser. Progress → Export backup saves everything (missions, mindset reps, on-call shifts, pull-request reviews, graph rounds, incidents, decisions and workplace evidence) as one JSON file, and Import restores it on another device. Nothing is sent to a server or an AI.

## Accounts for a small team

To follow a few learners' progress, run StaffQuest from the repository with its local server. It has no dependencies and keeps everything in one SQLite file:

    node daily-practice/server.mjs

Open http://localhost:8080. The first visit creates the **admin** account (for the lead or mentor). On their account page (their name in the top bar → *Team*), the admin adds up to **five learners**. StaffQuest makes each learner a temporary password to pass on, and they can change it on their own Account page. Everyone signs in with a username and password.

- **Progress is saved to your account.** The app still works from the browser, and every change is copied to the server within a second. Sign in on another browser and you carry on where you left off. If two browsers both changed progress, they are merged rather than overwritten. If the server is unreachable, work stays in the browser and is saved when it's back.
- **Signing out saves first, then clears the browser**, so a shared computer keeps nothing of yours.
- **The Team page** shows each person's missions, on-call shifts, PR reviews, graphs, staff reps, job readiness, XP, rank and streak, as of their last save. Learners see only their own account.
- **Data:** `daily-practice/data/staffquest.db`, with a `users` table (scrypt password hashes, never the passwords), `sessions` (HttpOnly, SameSite=Strict cookies; the database keeps only a hash of each token) and one `progress` row per person. The folder is ignored by git and never deployed.

Admin commands (run while the server is up or down):

    node daily-practice/server.mjs users                    # list accounts
    node daily-practice/server.mjs reset-password <user>    # print a new temporary password
    node daily-practice/server.mjs remove-user <user>       # delete an account and its progress
    node daily-practice/server.mjs backup                   # consistent copy in data/backups/

Settings: `PORT` (8080), `STAFFQUEST_MAX_LEARNERS` (5), `STAFFQUEST_DATA` (the data folder) and `HOST`. The server listens on this computer only. To let a team on the same trusted network use one server, start it with `HOST=0.0.0.0` and share the address. Traffic is plain HTTP, so don't expose it to the internet. Node prints a one-time notice that its built-in SQLite is experimental; the order-worker lab uses it too.

The public Vercel site doesn't change: it has no server, so it keeps progress in the browser.

## Learning plan

Start with [the strategy](growth-program/strategy.md), the [weekly roadmap](growth-program/roadmap.md) and the [program index](growth-program/README.md). The source requirements are in [growth-platform-engineer.md](growth-platform-engineer.md). The [review and improvement plan](docs/learning-review.md) records each review's findings and the changes made.

## Develop

The hub is in [daily-practice/dist](daily-practice/dist): one module per feature (`oncall.js` with `oncall-data.js`, `review.js` with `review-data.js`, `signals.js` with `signals-data.js`, `mindset.js` with `mindset-data.js`, and so on), wired together by `app.js`. `readiness.js` stores nothing: it reads the other modules' records. `sync.js` copies every `staffquest.*` localStorage key to the signed-in person's row when the page is served by `daily-practice/server.mjs`, which marks the page with `<html data-storage="server">`. Without that mark (the static site, `file://`) it does nothing. Theme tokens are in `styles.css`, and `theme.js` applies the saved theme before first paint.

Run the dependency-free checks (Node.js 22.13+):

    node --test daily-practice/*.test.mjs

The checkout test exercises both Redis faults when Redis is installed, and the worker tests use Node's bundled SQLite. `oncall.test.mjs` checks every shift for reachable clues, a safe fix, a tempting trap and an expert path that scores three stars within par. It also covers debrief gating, harm and data-loss scoring, and backup validation. `practice.test.mjs` checks every pull request and graph round for well-formed data, the review and graph flows, backups, readiness links and the Today loop. `sync.test.mjs` runs the server against a temporary database. It covers accounts, hashed passwords, sessions, rate limiting, the learner cap, cross-site and DNS-rebinding refusals, merges between browsers, offline work, sign-out and the command line.

To add an on-call shift, append an object to `daily-practice/dist/oncall-data.js`. Give it a page, a brief, clues, commands (with `keys` to match, `out`, optional `when` variants, and `tag`, `sets`, `harm` and `verify`), cause and follow-up questions, and an expert section. The tests will tell you what is missing.

To add a pull request, append to `daily-practice/dist/review-data.js`. Write each file's diff as unified-diff text and mark the lines that matter: `⟦id⟧` on a line that carries an issue (the id matches an entry in `issues`, with a severity, the incident it would cause, the fix and a staff comment) and `⟦~id⟧` on a decoy that looks risky but is fine (explained in `decoys`). The markers are stripped before display.

To add a graph round, append to `daily-practice/dist/signals-data.js`: one to three charts (series of points, optional `limit`, deploy `marks` and `stepped`), four options with the best read as `answer`, the `band` to highlight on reveal, and `why`, `check` and `misread` text. Options are shuffled for display, so write them in any order.

## Deploy

`vercel.json` serves `daily-practice/dist` as a static site with a strict Content-Security-Policy and other security headers. `.vercelignore` uploads only the hub. Pushing to GitHub does not deploy. From the repo root:

    npx vercel deploy --prod

The legacy application scaffold (`src/`, `content/`, `tests/`, `vite.config.ts`) and planning documents remain for reference. They are not part of the deployed hub.

The curriculum, simulator and quizzes are learning aids. They are not evidence of staff-level ownership or a hiring guarantee. Operational competence comes from repeated practical work, reviewed by people who have done it.
