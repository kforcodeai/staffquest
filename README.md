# StaffQuest

Practise production engineering the way you will actually do it: get paged, investigate with real commands, mitigate safely, verify, write the update, then compare with how a staff engineer ran the same incident. StaffQuest is a free, static web app for junior engineers working toward the judgment of strong senior and staff engineers, with interview preparation built in.

**Live site:** https://staffquest.vercel.app (see [Deploy](#deploy)). You can also open [daily-practice/dist/index.html](daily-practice/dist/index.html) directly in a browser. It is plain HTML, CSS and JavaScript, with no build step and no account.

## How a day works

Today gives you one loop of about an hour:

1. **Daily mission (≈45 min).** Learn one mechanism, try it in a lab, answer a short retrieval check, and keep a field note. There are 24 weeks and 120 missions, from processes and networking to Kubernetes, data, delivery, SLOs and distributed systems.
2. **Staff rep (8 min).** One judgment drill from the Staff Mindset Gym. Commit your call and reasoning before the expert analysis opens.
3. **On-call shift (≈15 min).** One page from the simulator. Each shift trains the order of moves: impact, what changed, evidence, safe mitigation, verification and communication.

XP, a practice rank, a streak and badges show momentum. They count reps, not competence. The page says so.

## What's inside

- **[On-call simulator](daily-practice/dist/index.html#oncall)** (new). Eight shifts with a terminal that accepts real `kubectl`, `redis-cli`, `psql`, `gcloud`, `curl` and `git` commands and returns realistic output. Every command costs simulated minutes while a customer-impact counter climbs. Some actions make things worse (`FLUSHALL`, `seek` to now, scaling into a shared pool, dropping another team's replication slot). Each shift ends with a root-cause pick, a prevention pick and a written status update, then a scored review: your timeline next to the expert path, the mechanism, the trap, the staff move and the interview angle. Useful commands collect in your personal *toolbelt*.
  - Starter: CrashLoopBackOff after a deploy (missing secret) · OOMKilled sawtooth (unbounded cache)
  - Core: Redis evictions from a 1.3 GB key (UNLINK vs DEL vs FLUSHALL) · connection-pool starvation from an HTTP call inside a transaction · Pub/Sub poison message without a DLQ
  - Advanced: Cloud NAT port exhaustion with keep-alive disabled · LLM-gateway retry storm from a flag change · Postgres disk filled by an inactive replication slot
- **[Staff Mindset Gym](daily-practice/dist/index.html#mindset).** 18 staff-skill reps (first principles, symptoms vs causes, reversibility, trade-offs, ADRs, design review, incident command, migrations, operability…) and 12 “when should we…?” judgment calls, in five formats: choose, sort, review a doc, prioritise and estimate.
- **[Service journey](daily-practice/dist/index.html#service).** One checkout service from its first page through API design, runtime diagnosis, delivery, telemetry, data replay, zone loss, handoff and a mock interview.
- **Incident room and Decision desk.** Seven incident packets, and 17 open-ended decision cases with expert reviews and a changed constraint 14 days later.
- **[Field guide](daily-practice/dist/index.html#field)** and **[field manual](daily-practice/dist/guides/index.html).** 24 weekly briefs with causal diagrams, 44 failure guides, a platform map, a glossary with GCP/AWS/Azure equivalents, a debugging toolbox, patterns and decisions, and an interview guide.
- **Runnable labs.** [Checkout on call](daily-practice/dist/guides/checkout-lab.html) (Node API + Redis, two injected faults), the [order worker](daily-practice/dist/guides/order-worker.html) (SQLite, crash recovery and duplicate effects) and a [Kubernetes runtime lab](daily-practice/dist/guides/runtime-lab.html) on kind.
- **Two themes.** *Night shift* (dark, the default) and *Day shift* (light), switchable from the top bar on every page. Diagrams follow the theme.

Progress lives in your browser. Progress → Export backup saves everything (missions, mindset reps, on-call shifts, incidents, decisions and workplace evidence) as one JSON file, and Import restores it on another device. Nothing is sent to a server or an AI.

## Learning plan

Start with [the strategy](growth-program/strategy.md), the [weekly roadmap](growth-program/roadmap.md) and the [program index](growth-program/README.md). The source requirements are in [growth-platform-engineer.md](growth-platform-engineer.md). The [review and improvement plan](docs/learning-review.md) records each review's findings and the changes made.

## Develop

The hub is in [daily-practice/dist](daily-practice/dist): one module per feature (`oncall.js` with `oncall-data.js`, `mindset.js` with `mindset-data.js`, and so on), wired together by `app.js`. Theme tokens are in `styles.css`, and `theme.js` applies the saved theme before first paint.

Run the dependency-free checks (Node.js 22.13+):

    node --test daily-practice/*.test.mjs

The checkout test exercises both Redis faults when Redis is installed, and the worker tests use Node's bundled SQLite. `oncall.test.mjs` checks every shift for reachable clues, a safe fix, a tempting trap and an expert path that scores three stars within par. It also covers debrief gating, harm and data-loss scoring, and backup validation.

To add an on-call shift, append an object to `daily-practice/dist/oncall-data.js`. Give it a page, a brief, clues, commands (with `keys` to match, `out`, optional `when` variants, and `tag`, `sets`, `harm` and `verify`), cause and follow-up questions, and an expert section. The tests will tell you what is missing.

## Deploy

`vercel.json` serves `daily-practice/dist` as a static site with a strict Content-Security-Policy and other security headers. `.vercelignore` uploads only the hub. From the repo root:

    vercel deploy --prod

The legacy application scaffold (`src/`, `content/`, `tests/`, `vite.config.ts`) and planning documents remain for reference. They are not part of the deployed hub.

The curriculum, simulator and quizzes are learning aids. They are not evidence of staff-level ownership or a hiring guarantee. Operational competence comes from repeated practical work, reviewed by people who have done it.
