# StaffQuest — System Design

Status: implementation design for Milestones A–C, 10 November 2026. Companion to [ux-spec.md](ux-spec.md) and the [adaptive game plan](../staffquest-adaptive-game-plan.md).

## 1. Shape and constraints

- **Single learner, local-first.** Runs on the learner's machine (`npm run dev` → `http://localhost:5173`). No accounts, no hosting, no production integrations (plan §10).
- **Human-readable records.** Everything persists as JSON/JSONL/Markdown under `data/` (plan §16). A rendered `learning-journal.md` is regenerated after every accepted review.
- **Assessment separation.** Private case material never reaches the learner surface or the interviewer's context unless deliberately revealed (plan §11, §16). This is separation for honest assessment, not security against a learner reading local files.
- **Small, deferrable.** No database, no event log, no gap state machine, no reward ledger (plan §16 defers them). Interfaces are drawn so they can be added later.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (Node 22) everywhere | One language for server, web, content validation and scripts; matches the learner's daily stack |
| HTTP server | Hono + `@hono/node-server` | Tiny, typed, first-class SSE streaming |
| Web | React 18 + Vite + React Router + TanStack Query | Fast dev loop; streaming chat UI; cache/resume semantics |
| Markdown | `react-markdown` + `remark-gfm` | Briefs, evidence, tables, code |
| Validation | zod (shared by server, web, scripts) | One schema = runtime check + types |
| Content | YAML + Markdown (`yaml`) | Authorable by hand, diffable, reviewable |
| LLM | `@anthropic-ai/sdk`, `claude-opus-5-5` for all roles (configurable per role) | Streaming + client tools for the interviewer; structured outputs for the Judge |
| Offline | Scripted provider | Whole flow runs without credentials; deterministic tests |
| Tests | Vitest | Unit tests for recommender, review validation, journal application, privacy |

## 3. Architecture

```text
 Browser (React)                       Node server (Hono)                         Disk
┌──────────────┐  REST + SSE   ┌──────────────────────────────────────────┐   ┌───────────────┐
│ Home         │──────────────►│ routes/                                  │   │ content/ (git)│
│ Session      │◄──── SSE ─────│   SessionService (coordinator)           │──►│  cases/<id>/  │
│ Debrief      │               │     ├─ StaffEngineerAgent  (tools loop)  │   │   brief.md    │
│ Progress …   │               │     ├─ JudgeAgent          (structured)  │   │   private/…   │
└──────────────┘               │     ├─ CoordinatorAgent    (branching,   │   │  prompts/     │
                               │     │                       drafting)    │   │  rubric.yaml  │
                               │     ├─ ReviewValidator                   │   │  topics.yaml  │
                               │     ├─ JournalService (apply, render)    │   ├───────────────┤
                               │     ├─ Recommender                       │   │ data/ (local) │
                               │     └─ RepoDiveRunner (child_process)    │──►│  sessions/…   │
                               │   ContentRepo (load + validate + split)  │   │  journal.json │
                               │   Store (atomic JSON, append JSONL,      │   │  workspaces/… │
                               │          per-key mutex)                  │   └───────────────┘
                               │   LlmProvider: Anthropic | Scripted      │──► Claude API
                               └──────────────────────────────────────────┘
```

The **SessionService is the coordinator** from plan §3: loads cases, routes messages, maintains known facts and campaign commitments, invokes the Judge at checkpoints, validates and applies reviews, saves after every turn.

## 4. Role contexts (who sees what)

| Material | Learner UI | Staff Engineer | Judge | Coordinator |
|---|---|---|---|---|
| `brief.md`, public case metadata | ✓ | ✓ | ✓ | ✓ |
| `private/interviewer.md` (personas, basic facts, conduct) | – | ✓ | ✓ | – |
| `private/evidence.yaml` titles + costs | only after proposal | ✓ (catalogue) | ✓ | – |
| `private/evidence.yaml` **contents** | after reveal | **only via tool result** | revealed items only, marked with turn | – |
| `private/evaluator.md` (expected reasoning, faults, alternatives) | – | – | ✓ | – |
| `private/events.yaml` (conditional events) | after fired | the fired event only | fired events | ✓ (to select branch) |
| Rubric | public summary | – | ✓ | – |
| Learner journal | ✓ | one-line session objective only | – (forms judgment from this session) | ✓ |
| Self-rating | ✓ | – | **never** (plan §3) | – |

The Staff Engineer sees evidence contents only through `request_evidence` tool results. Consequences:
1. Numbers the learner sees always come from the frozen case, not from the model (plan §11: "must not invent a new hidden cause").
2. The transcript records exactly *when* each fact became available, which the Judge needs to assess "information available at that moment" (plan §7).

### Public/private split in code

`ContentRepo` loads each case into two objects: `PublicCase` (brief + safe metadata) and `PrivateCase`. Only `PublicCase` has a serializer used by routes. A unit test asserts that no string from any `private/` file appears in any public route payload for any case.

## 5. Agents

### 5.1 Staff Engineer (interviewer, teammate, stakeholders)

- Streaming manual loop (`client.messages.stream` + `finalMessage()`), adaptive thinking, effort `medium`.
- System prompt (stable → cacheable): role prompt + mode instructions + brief + interviewer packet + evidence catalogue (id, title, cost). Cached with `cache_control`.
- Per-turn volatile context goes in the **user turn** (learner text + workspace diff) or as **mid-conversation `system` messages** for coordinator notes (checkpoint priority, fired event, mode switch, budget exhausted). History is append-only and the assistant's raw content blocks (including thinking) are replayed unchanged.
- Client tools (all `strict: true`):

| Tool | Effect |
|---|---|
| `request_evidence({evidence_ids, rationale})` | Guided/no budget → returns contents immediately and records *supplied evidence* facts. Budgeted → the turn suspends; the UI shows a confirmation card with costs; on confirm/decline the coordinator returns the `tool_result` and resumes the stream. Unknown ids → error result. |
| `record_fact({kind: assumption \| open_question \| decision \| constraint, text})` | Adds to Known facts with source turn |
| `set_phase({phase})` | Updates the phase indicator |

- Hint / Explain actions are sent as learner turns with a structured prefix the prompt understands; the coordinator logs assistance (kind, level, concept) *before* the model responds, so the record is honest even if the call fails.

### 5.2 Judge

- Non-streaming `messages.parse` with `output_config.format` from a zod schema; adaptive thinking, effort `high`.
- Inputs: rubric, brief, interviewer packet, evaluator notes, the transcript with stable turn ids (`t1…tn`), revealed evidence with reveal turn, fired events, assistance log, decision record, mode + timing, and curated resource ids. Never the self-rating, never the journal.
- Two calls:
  - **Checkpoint** → `{reviewed_decision, teaching_priority?, observations[]}`; stored; the priority is delivered to the Staff Engineer as a coordinator note (guided) or withheld (mock).
  - **Final review** → dimensions, findings, strengths, ≤2 priority gaps, stronger-step example, topic evidence, achievements, Playbook suggestion, study recommendation (resource id from the curated list only), next-case hint.
- **Re-review** (challenge) → `{resolution: upheld | revised | withdrawn, explanation, revised_finding?}`.

### 5.3 Coordinator helper calls

- **Branch selection** on Commit: given the decision record and the case's `events.yaml` triggers → `{event_id | null, rationale}`. `null` → outcome *pending*.
- **Draft decision record** from the learner's own turns only (assistance kind `summary`).

### 5.4 Review validation (before anything touches the journal)

`ReviewValidator` checks every finding: cited turn ids exist and are learner turns; the quote appears (normalized substring) in a cited turn; concept/topic ids exist; resource id is curated; label/dimension enums are valid; at most 2 priority gaps. Failing findings are kept but marked `unresolved` and are **not applied**. A review is applied once (`appliedAt`), so retries don't duplicate observations.

## 6. Data model (`data/`)

```text
data/
  learner.json                 profile + preferences
  journal.json                 structured journal (source of truth)
  learning-journal.md          rendered, human-readable (regenerated)
  sessions/<sessionId>/
    session.json               meta + live state (see below)
    transcript.jsonl           append-only turns (display + raw API blocks)
    workspace.md               learner notes
    reviews/checkpoint-<n>.json
    reviews/final.json
    reflection.json
  work-decisions/<id>.json
  workspaces/<sessionId>/repo  Repo Dive working copy (git-initialised)
```

`session.json` (abridged):

```ts
{
  id, caseId, caseVersion, rubricVersion, mode, duration, timed, budgeted,
  status: "active" | "paused" | "reviewing" | "completed",
  phase, createdAt, updatedAt, activeMs, lastResumedAt,
  budget?: { unit, total, spent },
  knownFacts: Fact[],                // {id, kind, text, sourceTurn, origin: case_data|learner|executed, editedByLearner}
  revealedEvidence: {id, turn}[],
  assistance: Assistance[],          // {turn, kind: hint|explanation|summary|coaching, level?, concept?}
  firedEvents: {eventId, turn}[],
  decisionRecords: DecisionRecord[], // versions; last is current
  pendingInvestigation?: {toolUseId, evidenceIds, cost},
  repoDive?: { workspacePath, milestones, runs: CommandRun[] },
  campaignOutcome?: "applied" | "pending",
  checkpoints: number, finalReview: "none" | "pending" | "ready" | "failed"
}
```

Turn (`transcript.jsonl` line):

```ts
{ id: "t7", role: "learner" | "staff" | "evidence" | "event" | "checkpoint" | "notice" | "proposal" | "run",
  speaker?, text, at, assistance?, refs? , api?: ContentBlockParam[] /* raw, replayed to the model */ }
```

`journal.json`:

```ts
{
  version, topics: { [topicId]: { state, depth, evidenceKinds, lastIndependent?, sessions[] } },
  gaps: Gap[],          // plan §8 columns + observations[] (session, turn, finding, assisted, result)
  strengths: Strength[],
  playbook: Card[], achievements: Earned[],
  campaign: { [campaignId]: { episodes, commitments: {engineeringTime, operatingCost, customerCommitments[], maintenance[], risks[]}, checks[] } },
  resources: QueueItem[],
  exposure: { [caseId]: { seen: true, answerSeen: boolean, variants[] } },
  revisits: { gapId, dueAt }[],
  appliedReviews: string[]
}
```

**Writes:** `writeJsonAtomic` (temp file + `rename`), `appendJsonl` (single `appendFile` per turn), all serialized through a per-session async mutex. The client receives an explicit `saved` event after each write; failures surface as `save_failed`.

## 7. HTTP API

All JSON. Streaming endpoints return `text/event-stream`.

| Method & path | Purpose |
|---|---|
| `GET /api/status` | provider mode, version |
| `GET/PUT /api/learner` | profile |
| `GET /api/home` | resume card, recommendation + alternatives, progress summary, campaign strip, due work reviews |
| `GET /api/cases` · `GET /api/cases/:id` | public case list / public brief |
| `GET /api/topics` · `GET /api/resources` | topic map, curated resources |
| `POST /api/sessions` | `{caseId, mode, duration, timed, budgeted}` → session |
| `GET /api/sessions` · `GET /api/sessions/:id` | list / full learner-safe state + transcript |
| `POST /api/sessions/:id/turns` (SSE) | `{text, action?: hint \| explain \| none, concept?}` → `delta`, `turn`, `facts`, `phase`, `proposal`, `saved`, `error`, `done` |
| `POST /api/sessions/:id/investigation` (SSE) | `{confirm: boolean}` resolves a pending proposal and resumes |
| `POST /api/sessions/:id/retry` (SSE) | retries the last failed staff reply |
| `PUT /api/sessions/:id/workspace` | save notes |
| `PATCH /api/sessions/:id/facts/:factId` · `DELETE …` | learner correction |
| `POST /api/sessions/:id/checkpoint` | Judge checkpoint → card |
| `POST /api/sessions/:id/decision/draft` | drafted record |
| `POST /api/sessions/:id/decision` (SSE) | commit → branch selection → event presentation |
| `POST /api/sessions/:id/mode` | switch to guided |
| `POST /api/sessions/:id/pause` | pause |
| `POST /api/sessions/:id/end` | start final review (async) |
| `PUT /api/sessions/:id/reflection` | reflection |
| `GET /api/sessions/:id/debrief` | review status + debrief view model |
| `POST /api/sessions/:id/review/retry` | rerun the Judge |
| `POST /api/sessions/:id/findings/:fid/challenge` | re-review |
| `POST /api/sessions/:id/repo/run` | `{step: setup \| reproduce \| targeted \| regression}` |
| `GET /api/sessions/:id/repo/diff` | patch stat |
| `GET /api/progress` · `GET /api/progress/topics/:id` | topic map, gaps, achievements, campaign |
| `GET/POST/PUT /api/playbook` | cards |
| `GET/PATCH /api/resources/queue` | reading queue |
| `GET/POST/PUT /api/work-decisions` | work journal |
| `GET /api/journal.md` | export |

## 8. Recommender (transparent rules, plan §8)

For each fresh case compatible with the learner's chosen mode/time:

```text
score = 3·targetsOpenGap + 2·coversDueRevisit + 1·coversUnseenTopic
      + 1.5·restoresAllocation   (design 70 / debugging 20 / concept 10 over the last 10 sessions)
      + 1·surfaceChange          (different family/domain from the last session)
      − 4·exposed                (seen answer)  − 1·sameCaseFamilyAsLast
```

Ties break toward the campaign's next episode, then authoring order. The reason string is built from the highest-weighted contributing rule, using the learner's evidence ("your last two capacity estimates missed a shared limit"), never the case's hidden content. Top 1 is shown, next 2 are alternatives. The learner can always pick anything.

## 9. Repo Dive runner

- Case declares `repo_dive: { setup, reproduce, targeted, regression, timeoutSeconds }` — commands are **only** taken from case files, never from learner or model input.
- Start: copy `cases/<id>/repo/` → `data/workspaces/<sessionId>/repo`, `git init` + baseline commit (so `git diff` = learner's patch).
- `setup` / `reproduce` run in the learner's workspace.
- `targeted` / `regression` run in a **temp copy** of the workspace with `private/evaluator-tests/` overlaid, so hidden tests never enter the learner tree.
- Runs: `spawn` with `shell: true`, cwd confined, timeout, output capped (64 KB tail), recorded as `executed` evidence with exit code, duration, revision, and the patch at that moment.
- `npm run preflight -- <caseId>`: targeted fails on base, passes with `private/reference.patch`, regression passes in both.

## 10. Prompt caching and cost

- Interviewer system prompt is static per session → `cache_control: ephemeral` on the system block; the conversation is append-only so the history prefix caches too.
- Judge is called only at checkpoints and at the end (plan §16).
- Context control: sessions are bounded by time budget; full lifetime history is never sent — the interviewer gets a one-line session objective only.

## 11. Failure handling

| Failure | Handling |
|---|---|
| Interviewer call fails | learner turn already saved; `error` event; `POST /retry` replays from the saved history |
| Refusal | `stop_reason: refusal` → notice turn "the Staff Engineer couldn't continue that reply"; retry offered; server-side `fallbacks: "default"` enabled on Claude API |
| Truncated tool input (`max_tokens`) | never execute; retry |
| Invalid tool input | `is_error` tool result, loop continues |
| Judge fails / invalid output | `finalReview: failed`; debrief shows pending + retry; journal untouched |
| Save fails | `save_failed` event, UI "Not saved — Retry" |
| Server restart mid-proposal | `pendingInvestigation` persisted; UI re-renders the card on load |

## 12. Testing and validation

- `npm run validate` — loads every case/topic/resource/rubric through zod, checks cross-references (topic ids, evidence ids in events, resource ids).
- `npm test` — recommender scoring, review validator, journal application idempotency, privacy leak test, store atomicity, scripted end-to-end session (start → turns → evidence → commit → event → end → debrief → journal).
- `npm run calibrate` — Judge reference checks (plan §18) on the separate reference case: strong, fluent-but-wrong, defensible alternative, hinted, missing-information transcripts with expected findings written beforehand. Requires credentials.
- `npm run preflight -- <repo-dive-case>` — Repo Dive acceptance (plan §4).

## 13. Mapping to plan milestones

| Plan milestone | Covered by |
|---|---|
| 0 — trials | The app replaces the manual facilitator; the three trial cases ship (classic design, Repo Dive, C10). Judge calibration (`npm run calibrate`) must pass **before** trusting scores |
| A — automated release | SessionService, Judge, rubric, automatic saving, resume |
| B — adaptive follow-up | Recommender + gaps + revisits + carried campaign commitments + resource queue |
| C — thin UX | Home, Session, Debrief, Progress, Playbook, Resources |
| D/E | Content growth; no new architecture expected |

## 14. Deferred, with the seam that admits it later

| Deferred | Seam |
|---|---|
| Database | `Store` interface (`readJson/writeJson/appendJsonl`) |
| Hosted multi-user | `learner` is a single record; routes take no user id yet |
| Gap state machine | `Gap.observations[]` already holds the evidence it would derive from |
| Resource registry | `resources.yaml` ids |
| Diagram editor | workspace is Markdown with fenced `mermaid` allowed |
