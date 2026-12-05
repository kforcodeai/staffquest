# StaffQuest · Daily Practice

A simple daily notebook for becoming a dependable production engineer: read a short lesson, practise using an existing resource, check your understanding, and record what you learned.

**Open the private [StaffQuest daily hub](https://staffquest-daily-practice.highlevel-0017.chatgpt.site).** You can also open [daily-practice/dist/index.html](daily-practice/dist/index.html) directly in a browser. No npm install, backend, API key, build step, Docker, or cloud account is required.

- 24 weekly topics and 120 guided daily missions.
- Production debugging, platform engineering, Kubernetes, APIs, Redis, databases, delivery, observability, and later distributed systems.
- Short concept checks with explanations and first-attempt history.
- Manual notes, exercise/evidence references, time, practice type, and assistance.
- Browser-local progress, JSON backup/restore, and a downloadable learning journal.

Progress stays on the same browser/origin. Export regularly and import your backup to change devices. External providers run their own labs and may require accounts or paid access; the notebook does not run infrastructure or verify outside completion.

## Learning plan

Start with [the strategy](growth-program/strategy.md), [weekly roadmap](growth-program/roadmap.md), and [program index](growth-program/README.md). Supporting material covers the platform map, glossary, failure field guide, practical exercises, decisions, assessments, and interview preparation.

Source requirements: [growth-platform-engineer.md](growth-platform-engineer.md). The two video transcripts remain available as reference material.

## Files

The daily hub is plain HTML, CSS, and JavaScript in [daily-practice/dist](daily-practice/dist/index.html). It can be opened directly or hosted as static files. The small hosting manifest under daily-practice/.openai belongs to the private Site.

The previous application's source folders and configs remain at your request. Its node_modules, scripts, package.json, package-lock.json, and vitest.config.ts were removed as requested. That legacy scaffold is not needed by the daily hub.

Use the dependency-free checks with:

    node --test daily-practice/checks.test.mjs

The curriculum and quizzes are learning aids, not evidence of staff-level production ownership or a hiring guarantee. Operational competence needs repeated practical evidence and reviewed work.
