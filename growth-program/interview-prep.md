# Interview Preparation Alongside Real Engineering

Interview readiness is a parallel outcome, not a replacement for operating competence. Use the same mechanisms in practical tasks and interview explanations, while training coding separately. No program can guarantee hiring or convert junior experience into staff-level scope in six months.

## Four strands

| Strand | Weekly practice | Evidence |
|---|---|---|
| Coding fundamentals | 60 minutes: one timed problem, tests/edge cases, explanation, review, later retry | Correct implementation, complexity reasoning, clear communication, recurring gaps |
| Practical engineering | Rotate into the 45-minute design slot: read unfamiliar code, reproduce a bug, patch, test | Actual changes and relevant checks, with assistance recorded |
| Systems/platform design | Other weeks' design slot: clarify constraints, estimate, choose, analyze failure, adapt | Coherent decision and handling of a changed constraint |
| Behavioral/ownership | Brief incident teach-back and periodic story review | Specific personal contribution, trade-off, evidence, outcome, learning |

Every fourth week, a 90-minute mock replaces the coding hour and mentor slot. Alternate coding/practical and design/behavioral focus; this is not a complete multi-round hiring loop every month. Six-week gates replace normal lab/incident work. The full weekly budget remains six hours.

## Coding sequence

- **Weeks 1–6:** arrays/maps/sets, strings, two pointers, sliding windows, sorting, binary search, test construction.
- **Weeks 7–12:** stacks/queues, linked structures, trees, BFS/DFS, heaps, common graph reasoning.
- **Weeks 13–18:** mixed problems; recursion/backtracking and dynamic programming where target roles require them; work on observed weaknesses.
- **Weeks 19–24:** unseen mixed tasks, explaining constraints, implementation quality, and timed mock recovery after a mistake.

Choose one language and one existing question source. Use worked examples only after an honest attempt, then retry later without the answer. Do not measure readiness by problem counts. One hour a week maintains a thread; learners starting far from the role's coding bar will need a longer program or a separate, explicitly budgeted application sprint. Do not hide that extra time inside the foundation schedule.

## Practical engineering tasks

Reuse existing provider/repository exercises. Select one small task rather than building a new application:

- Read an unfamiliar endpoint, reproduce a bug, and add a targeted regression check.
- Add validation and consistent error behavior while preserving a client contract.
- Diagnose a retry/idempotency defect with concurrent or interrupted requests.
- Implement a bounded worker pool or correct a queue acknowledgment bug in a prepared codebase.
- Read a workflow/Jenkinsfile, explain an image/config change, and diagnose one failed step.
- Review an API/schema change for compatibility and operational recovery.

Score code clarity, correctness, tests, debugging method, and explanation. Do not force a data-structure puzzle rubric onto a production-debugging task.

## Turn each mission into interview material

| Actual skill | Short question | Deeper follow-up |
|---|---|---|
| DNS/TCP/TLS | “Walk through an HTTP request.” | “Why does it work from your laptop but time out from this pod?” |
| RSS/container memory | “How do you investigate an OOM?” | “Why can heap usage look normal when the container is killed?” |
| Redis pressure | “What do you inspect first?” | “What if eviction can remove idempotency state and the DB cannot absorb misses?” |
| DB pools | “Where is this request waiting?” | “What changes when replica count doubles?” |
| Idempotency | “What guarantee does this key provide?” | “Crash after the external side effect but before local completion—what now?” |
| Delivery | “How would you release this safely?” | “What if the old binary cannot read the new schema?” |
| Observability | “Which signal narrows this fault?” | “What if sampling or delayed telemetry hides the failing requests?” |
| Capacity | “How did you estimate headroom?” | “Which measurement would invalidate your plan?” |

Use a five-minute explanation first, then one changed constraint. Avoid memorized architecture diagrams with no failure model.

## Role targeting, including Google, Microsoft, Anthropic, and OpenAI

Choose **a role and level**, not just a company. Backend product engineering, SRE, platform, distributed infrastructure, inference, and research roles require different evidence. The foundation transfers across many engineering roles; GPU kernels, model research, and large-scale training require separate specialization.

For an application, select two or three current official job descriptions and make a small requirement-to-evidence table. Add the interview format and assistance rules from the recruiter or official preparation material. Do not assume a company's process is constant across teams, levels, locations, or time.

Useful official starting points include [Microsoft's technical interviewing guidance](https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing.html), [Anthropic's hiring overview](https://www.anthropic.com/careers), [OpenAI's interview guide](https://openai.com/interview-guide/), and [Google's technical interview tips](https://blog.google/company-news/inside-google/life-at-google/google-engineer-shares-her-technical-interview-tips/). Check the actual invitation and role before scheduling targeted mocks. These links were reviewed on 5 December 2026; this guide does not assert a fixed company interview loop.

```text
Target role / level / official posting / date checked:
Requirement → my evidence → remaining gap:
Interview format confirmed by:
Allowed language, tools, documentation, AI assistance:
Next role-specific mock:
```

## Story bank

Aim for a small set of strong stories: an incident, a difficult bug, a reliability improvement, a design trade-off, an unsuccessful decision and correction, a cross-team disagreement, a delivery/migration, and helping someone else improve. These are prompts, not quotas that justify inventing experience.

Record context and stakes, personal responsibility, evidence, alternatives, decision, collaboration, outcome, and what changed afterward. Distinguish lab, shared project, and paid production work. Attribute team outcomes accurately and avoid sharing confidential incident/customer details in interviews.

## Readiness review and optional application sprint

Evaluate coding, practical work, design, and behavioral evidence separately on unseen role-relevant tasks. A reasonable internal check is two comparable mocks on different days, independent reasoning, working relevant solutions/checks, and clear handling of a changed constraint. Use actual role expectations; “two mediums in 45 minutes” is not a universal hiring standard.

If applications are near, replace ordinary lessons with a 6–8 week sprint. Budget three hours for coding and review, 90 minutes for design mocks, one hour for debugging/domain practice, and 30 minutes for behavioral stories. Keep one production drill in the debugging hour. Use the [Decision desk](../daily-practice/dist/index.html#decisions) to practise a written trade-off, then explain it aloud with a new constraint.

For junior roles, emphasize fundamentals, working code and tests, and examples from the scope you actually owned. Staff roles also require evidence of sustained cross-team influence and outcomes.
