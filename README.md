# StaffQuest · Daily Practice

A production engineering apprenticeship for junior engineers. Build, debug, and operate services, then practise explaining the same work in interviews.

**Start the [Service journey](https://staffquest-daily-practice.highlevel-0017.chatgpt.site/#service).** You can also open [daily-practice/dist/index.html](daily-practice/dist/index.html) directly in a browser. The notebook runs with plain HTML, CSS and JavaScript.

- 24 weekly topics and 120 guided daily missions, each with a “system behind the symptom” diagram.
- **[Service journey](daily-practice/dist/index.html#service)** follows one checkout service from its first page through API design, runtime diagnosis, delivery, telemetry, data replay, zone loss, handoff and a mock interview. AI support operations are an elective after the production foundation.
- **[Growth plan](daily-practice/dist/index.html#coverage)** connects all 12 source sections to lessons and exercises. The **[lab playbook](daily-practice/dist/guides/lab-playbook.html)** offers one investigation plan for each of the 20 laboratory ideas.
- **[Rollout simulator](daily-practice/dist/index.html#rollout)** lets learners inspect cohort telemetry, traces and schema compatibility, then see the consequences of a rollout decision. The **[Kubernetes runtime lab](daily-practice/dist/guides/runtime-lab.html)** exercises startup exits, readiness and recovery on a local kind cluster.
- **[Staff Mindset Gym](daily-practice/dist/index.html#mindset)**: 18 reps, one per staff-level skill (first principles, symptoms vs causes, reversibility, trade-offs, ADRs, design review, incident command, migrations, operability…), plus 12 “when should we…?” judgment calls. You commit your call and reasoning before the expert analysis opens. Five formats: choose, sort, review a doc, prioritise, estimate.
- A daily staff rep on Today, a practice rank with XP, a streak and badges on Progress.
- Production debugging, platform engineering, Kubernetes, APIs, Redis, databases, delivery, observability, and later distributed systems.
- Short concept checks with explanations and first-attempt history.
- Manual notes, exercise/evidence references, time, practice type, and assistance.
- Browser-local progress, JSON backup/restore, and a downloadable learning journal.
- A searchable **[production field guide](daily-practice/dist/index.html#field)** with 24 scenario briefs, causal diagrams, and 44 connected failure guides.
- A connected platform explorer covering four journeys, 13 system stops, and searchable terminology.
- Seven incident packets cover routing, Redis pressure, egress, duplicate effects, rollout drain, pool waits, and stale analytics. First choices and assistance remain in the record.
- **[Checkout on call](daily-practice/dist/guides/checkout-lab.html)**, a runnable Node API and Redis lab with two fault variants and a correctness check.
- **[Order worker](daily-practice/dist/guides/order-worker.html)**, a runnable SQLite lab on atomic acceptance, crash recovery, and duplicate effects.
- **Decision desk** has 17 open-ended cases with expert reviews after submission and changed constraints after 14 days.
- A **[service ownership capstone](daily-practice/dist/guides/ownership.html)** and [checkout interview mock](daily-practice/dist/guides/interview-prep.html#checkout-mock) use the same practical evidence.
- A sanitized 24-week workplace path with tool-specific tasks, expected evidence, mentor fault variants, and four practical gates. It uses technology-level context only.

Backups include daily notes, staff mindset reps, incident history, decision practice, and workplace evidence. Journey progress comes from saved Decision Desk submissions. Export before changing browsers or origins.

Progress stays on the same browser/origin. Export regularly and import your backup to change devices. External providers may require an account. Checkout on call runs from a terminal with Node.js and Redis. Learners record outside exercise evidence in the notebook.

## Learning plan

Start with [the strategy](growth-program/strategy.md), [weekly roadmap](growth-program/roadmap.md), and [program index](growth-program/README.md). Supporting material covers the platform map, glossary, failure field guide, practical exercises, decisions, assessments, and interview preparation.

Source requirements: [growth-platform-engineer.md](growth-platform-engineer.md). The two video transcripts remain available as reference material. Read the [review and improvement plan](docs/learning-review.md) for the current assessment, scope, and rollout decisions.

## Files

The daily hub is plain HTML, CSS, and JavaScript in [daily-practice/dist](daily-practice/dist/index.html). It can be opened directly or hosted as static files. The small hosting manifest under daily-practice/.openai belongs to the private Site.

The previous application's source folders and configs remain at your request. Its node_modules, scripts, package.json, package-lock.json, and vitest.config.ts were removed as requested. That legacy scaffold is not needed by the daily hub.

Use the dependency-free checks with:

    node --test daily-practice/*.test.mjs

The checkout test exercises both Redis faults when Redis is installed. The worker tests require Node.js 22.13 or later and use its bundled SQLite API.

The curriculum and quizzes are learning aids, not evidence of staff-level production ownership or a hiring guarantee. Operational competence needs repeated practical evidence and reviewed work.
