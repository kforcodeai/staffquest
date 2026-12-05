# Authoring a StaffQuest case

Cases are frozen, versioned packets. Schemas live in [src/shared/content.ts](../src/shared/content.ts); run `npm run validate` after any change.

```text
content/cases/<case-id>/
  case.yaml                 public metadata (CaseMetaSchema) — learner-visible
  brief.md                  public brief — learner-visible
  private/interviewer.md    Staff Engineer only: personas, basic facts it may state, conduct notes
  private/evidence.yaml     Staff Engineer catalogue (ids/titles/costs); contents revealed only via tool
  private/evaluator.md      Judge only: expected reasoning, faults, acceptable alternatives, calculations
  private/events.yaml       prepared conditional events / changed requirements
  repo/                     Repo Dive only: the learner's starting repository (no hidden tests!)
  private/evaluator-tests/  Repo Dive only: hidden bug-specific checks, overlaid in a temp copy
  private/reference.patch   Repo Dive only: a known-good repair (unified diff, applies with `git apply`)
```

## Rules (from the adaptive game plan §10–§11)

1. **Customer outcome, workload, constraints, and why the decision matters** must all be in `brief.md`.
2. **Facts are frozen.** Every number the learner may need is either in the brief, in `interviewer.md` (basic facts the Staff Engineer may state when asked), or in an evidence item. The Staff Engineer is told never to invent measurements.
3. **Evidence titles must not leak the diagnosis.** "Retrieval logs, 200-query sample" ✓ — "Logs showing the stale index" ✗.
4. **Evidence costs** are case assumptions in the case's budget unit (e.g. minutes of incident time). Cheap things (existing dashboards) are cheap; new instrumentation or long tests cost more.
5. **Label simulated data.** Every evidence item is `origin: case_data` unless it is quoted from a public account.
6. **Calculations in `evaluator.md` must be checked.** Show the arithmetic. Uncertain expectations are written as "uncertain — do not penalise".
7. **Plausible alternatives** that should succeed must be listed so the Judge accepts them. A justified simpler approach or deferral must be able to succeed.
8. **Events** change facts only through an explicit event. Each event says which assumption it `tests`. Provide a `default_event` only if it is relevant to almost every decision; otherwise unmatched decisions stay *pending*.
9. **No hidden answer in public files.** `case.yaml` `summary`, `title`, `learning_objectives` and `brief.md` are shown to the learner.
10. **Freeze before play**: bump `version` whenever facts change after a learner has played it.

## interviewer.md template

```markdown
# Interviewer packet — <title>
## Personas
- **Maya (Product)** — …voice, what she cares about, what she knows
## Facts you may state when asked
- …
## Facts you do not have (answer "not available in this case")
- …
## Conduct for this case
- Opening: …
- If the learner jumps to a solution before framing: …
- What a good deep dive here looks like (for follow-up questions, not for telling the learner): …
```

## evaluator.md template

```markdown
# Evaluator notes — <title> (v<n>)
## What the learner is expected to demonstrate
## Ground truth / faults (diagnostic cases)
## Key calculations (show arithmetic)
## Strong approaches (accept all of these)
## Common errors and how to label them
## Things that must NOT be penalised
## Suggested follow-ups and resources (resource ids from content/resources.yaml)
```
