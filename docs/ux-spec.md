# StaffQuest — UX Specification

Status: **final for Milestone A + C (thin interactive UX)**, 10 November 2026.
Source of intent: [staffquest-adaptive-game-plan.md](../staffquest-adaptive-game-plan.md). Where this spec makes a product decision the plan left open, the decision is marked **Decision**.

---

## 1. Design principles

1. **One conversation is the game.** The learner talks to the Staff Engineer (who also voices stakeholders). Everything else — brief, known facts, workspace, budget — is supporting chrome that can be collapsed.
2. **The Judge is quiet.** It never speaks inside the conversation stream. It appears as a *checkpoint card* (when asked) and as the *debrief* (at the end).
3. **No learner administration.** The learner never copies transcripts, edits a journal, or handles private files. Saving is automatic and its state is always visible.
4. **Help is free and honest.** Hints and explanations cost nothing. They are recorded as assistance and shown back in the debrief, never as a penalty.
5. **Evidence over scores.** No score after messages. Every judgment can be expanded to the exact turn it came from and can be challenged.
6. **Labelled provenance.** Every fact shows where it came from: *case data* (simulated), *your assumption*, *executed* (a real command ran), or *open question*.
7. **Product language, not plumbing.** Models, prompts and storage never appear in the learning flow (Settings only).

---

## 2. Information architecture

```text
┌ Onboarding (first run only)
└ App shell  ── top nav: Home · Progress · Playbook · Resources · Work journal · History · ⚙
     ├ Home ─────────────► Session setup (sheet) ──► Session ──► Reflection ──► Debrief
     │      └ Resume ─────────────────────────────► Session
     ├ Progress (topic map, gaps, achievements, campaign)
     ├ Playbook (Staff Playbook cards)
     ├ Resources (reading queue)
     ├ Work journal (real decisions: predict → review)
     ├ History (past sessions → transcript + debrief)
     └ Settings (model/provider status, data folder, export)
```

The session route is full-screen (top nav collapses to a back arrow) so the problem gets the attention.

---

## 3. Primary user flows

### F1 — First run (≈60 s)

1. **Welcome** — one sentence on what StaffQuest is, plus "it records what you did with and without help, so feedback stays honest".
2. **About you** (all optional, editable later):
   - Name to use in conversation.
   - Current goal: *System design interviews* · *Grow staff-level judgment* · *Both* (default Both).
   - Preferred session length: *Short 10–15m* · *Focused 25–35m* (default) · *Full 45–60m*.
   - Familiar domains (multi-select chips from the topic map's domains) — used only to steer transfer checks *away* from home turf.
3. **Start** → Home with the first recommendation.

**Decision:** No placement test. The first recommendation is a fresh classic design case in Guided mode; the system learns from play.

### F2 — Start the recommended challenge (the 2-click path)

1. Home shows **one Recommended card**: title, mode, duration, topics, and the plain-language reason ("Recommended because …").
2. Click **Start** → *Session setup* sheet, pre-filled from the recommendation:
   - Mode (segmented): Guided · Design review · Mock interview · Debugging · Repo Dive · Quick question (only modes the case supports are enabled).
   - Time budget: Short · Focused · Full (case-supported only).
   - Challenge options (shown when relevant): *Timed* (mock only), *Investigation budget* (debugging/decision cases that declare one).
   - Public brief preview (customer, objective, constraints). Never private material.
3. Click **Begin** → Session. The Staff Engineer (or the lead stakeholder) opens.

Alternatives on Home: **Explore topics** (opens Progress topic map in "pick a case" mode), **Mock interview** (setup sheet locked to mock + full), **Repo Dive**, **Review a work decision**.

### F3 — Play a design session

The loop from plan §2, non-linear. The learner may move freely; the phase indicator only reflects where the conversation is.

| Phase | What the learner typically does | What the UI offers |
|---|---|---|
| Frame | Clarify objective, users, SLOs, constraints | Brief panel; facts get added to **Known facts** as the Staff Engineer confirms them |
| Explore | Propose approach, estimate, request evidence | Workspace (notes / estimates); evidence requests show provenance |
| Decide | Compare options, commit | **Commit decision** opens the decision record |
| Adapt | Respond to a prepared change in conditions | Event card ("New information") in the conversation |
| Debrief | Reflect, read feedback | Reflection → Debrief screen |

Actions bar (always visible above the composer, each with a keyboard shortcut):

| Action | Shortcut | Behavior |
|---|---|---|
| Hint | `Alt/⌥ H` | Sends a hint request. Progressive: 1st = nudge question, 2nd = focused pointer, 3rd = short explanation. Logged as assistance. |
| Explain concept | `Alt/⌥ E` | Small popover: "Explain what?" (free text, pre-filled with selected text). Concept teaching; logged as assistance (concept, not task-specific). |
| Review my approach | `Alt/⌥ R` | Checkpoint: Judge runs privately on the transcript so far. Guided → card with *what was reviewed* + *one teaching priority*. Mock → "Checkpoint saved" only. |
| Commit decision | `Alt/⌥ D` | Opens Decision record drawer (below). |
| Pause | `Alt/⌥ P` | Saves and returns Home; Home shows Resume. |
| End & debrief | menu | Confirms, then F5. |

Free text is always primary. `Enter` sends, `Shift+Enter` newline. **Decision:** shortcuts use Alt/⌥ because ⌘H (hide app) and ⌘R (reload) can't be overridden in a browser.

**Decision record drawer** (fields from plan §2; each is a plain textarea with placeholder guidance):
objective · relevant facts & assumptions · proposed design/decision · key calculation · trade-offs & alternatives · failure handling · verification & revisit trigger · (debugging adds) observations, hypotheses, experiments, mitigation, confidence.
- **Draft from my conversation** fills empty fields using only the learner's own statements, visibly marked "drafted — review before committing". Logged as a *summary* assistance (not task coaching).
- **Commit** saves the record, the Staff Engineer acknowledges it, and — if the case has a prepared event matching the decision — the event is presented (F4). If no prepared branch fits, the campaign outcome is marked *pending* and the Staff Engineer probes the decision instead of inventing a consequence.

### F4 — Evidence requests and investigation budgets (challenge mode)

1. The learner asks in free text ("Can I see p95 latency per tenant for the last week?").
2. The Staff Engineer maps the request onto prepared evidence. If the request is broad ("show me everything"), it expands into the concrete investigations.
3. **Guided mode / no budget:** the evidence is revealed immediately as an *Evidence card* (title, `case data` label, content).
4. **Budgeted challenge:** a **Confirm investigation card** appears instead:
   ```text
   ┌ Proposed investigation ─────────────────────────────┐
   │ • Per-tenant latency dashboard, 7 days      10 min  │
   │ • Retrieval logs sample (200 queries)       45 min  │
   │ Total 55 min · Remaining after: 65 / 120 min        │
   │ [Run investigation]  [Change request]               │
   └─────────────────────────────────────────────────────┘
   ```
   Costs are shown before commitment; the card never hints at the answer. Declining returns the turn to the learner.
5. Budget meter in the top bar. At zero: the Staff Engineer asks for a decision under uncertainty, or offers **Switch to guided** (keeps all progress; affected work is then recorded as guided).
6. Requests for unavailable information get an explicit "not available in this case" answer — never invented data.

### F5 — End, reflect, debrief

1. **End & debrief** → confirm dialog ("You can still continue later").
2. **Reflection** (single screen, 30 s, all optional): self-rating of the decision (Weak / Developing / Solid / Strong), "What would you do differently?", and the 3 trial questions (*Did you want to continue? Where did the interaction get in your way? Anything you'll apply?*).
   **Decision:** the Judge's final review starts *in parallel* with the reflection screen but never receives the self-rating; the comparison is shown in the debrief.
3. **Debrief** (see §4.5). While the Judge is running: skeleton with "Reviewing your session…". If it fails: "Review pending — your session is saved" + Retry; the conversation remains accessible.

### F6 — Challenge a finding

On any finding: **Challenge** → textarea "What did the review get wrong?" → the Judge re-reviews that finding against the transcript and sources → result inline: *Upheld* (with explanation), *Revised* (shows old → new), or *Withdrawn*. Both the original and resolution are retained; the journal is updated. Disagreeing is never itself recorded as a gap.

### F7 — Create a Playbook card (reward)

From the debrief's "Earn a Playbook card" panel: the Judge proposes *which* principle the session evidenced (not its wording). The learner writes it in their own words in the card editor:
principle · when to use · limits / counterexample · (auto) supporting evidence link · (auto) next application question.
Cards record whether the underlying evidence was independent or coached. Cards are revisited later (spaced follow-ups ask the learner to apply or revise them).

### F8 — Resume

Home → **Resume** card (case, mode, last activity, last decision, next suggested action) → Session restores the conversation scroll, brief, known facts, workspace, budget, timer (paused time excluded) and pending investigation card if any.

### F9 — Repo Dive

Same session screen; the right pane becomes the **Repo Dive panel**:

```text
Milestones   ① Setup  ② Reproduce  ③ Investigate  ④ Patch  ⑤ Verify
Workspace    ~/…/data/workspaces/<session>/repo     [Copy path] [Open in editor]
Commands     [Run setup]   [Run reproduction]
Your log     Observations · Hypotheses (competing explanations)
Verify       [Run targeted check] [Run regression checks]   → results with exit code + output tail
Patch        live `git diff --stat` of your changes
```

- The learner edits code in their own editor/terminal; the app runs only commands the case declares.
- Executed results are stored as **executed** evidence and visible to the Judge; they appear as cards in the conversation so the Staff Engineer can discuss them.
- The evaluator's hidden check runs against a temporary copy; hidden tests never enter the learner's workspace.
- Incidental environment failures are labelled "environment issue — not your mistake" when setup fails.

### F10 — Work decision journal

List of entries with status *Prediction recorded* / *Review due* / *Reviewed*. **New entry** form (plan §10 fields; the prediction and success condition are required before saving). On the review date the entry shows on Home ("1 work decision due for review"). The review form records observations and attribution limits; the Judge assesses the *original reasoning* first, then the outcome separately.

---

## 4. Screens

### 4.1 Home

```text
┌───────────────────────────────────────────────────────────────────────┐
│ StaffQuest                     Home Progress Playbook Resources …  ⚙ │
├───────────────────────────────────────────────────────────────────────┤
│ ┌ Resume ───────────────────────────────────────────────────────────┐ │
│ │ CedarDesk · Knowledge-base renewal · Guided · 18 min in           │ │
│ │ Last decision: "Measure retrieval recall before re-indexing"      │ │
│ │ Next: respond to Arjun's capacity concern          [Resume ▸]     │ │
│ └───────────────────────────────────────────────────────────────────┘ │
│ ┌ Recommended ──────────────────────────────────────────────────────┐ │
│ │ Multi-tenant API rate limiter          Design review · Focused 30m│ │
│ │ Topics: Traffic control · Distributed correctness                 │ │
│ │ Why: your last capacity estimate skipped a shared downstream      │ │
│ │ limit; this case tests the same idea in a different service.      │ │
│ │                                   [Start]   other options ▾       │ │
│ └───────────────────────────────────────────────────────────────────┘ │
│ [Explore topics] [Mock interview] [Repo Dive] [Review a work decision]│
│                                                                       │
│ Progress ─ recent learning · due revisit · next useful gap            │
│ Campaign: CedarDesk ── Ep1 ✓ ── Ep2 ◐ ── Ep3 ○ ── Ep4 ○   checks 1/4  │
└───────────────────────────────────────────────────────────────────────┘
```

- "Other options" reveals the next 2 ranked alternatives with their reasons.
- Never shows hidden targets; reasons talk about the learner's evidence, not the case's answer.
- Empty state (first run): Recommended card + "Your progress appears here after your first session."

### 4.2 Session setup (sheet)

Described in F2. The Begin button text includes duration: "Begin focused session (≈30 min)".

### 4.3 Session

Desktop (≥1100 px): three columns. Tablet: chat + one collapsible side panel. Phone (≤700 px): tabs **Brief · Chat · Work**.

```text
┌ ← Home │ Knowledge-base renewal │ Guided │ Frame›Explore›Decide›Adapt │ ⏱ 18:40 │ Budget 65/120 │ ● Saved ┐
├───────────────┬──────────────────────────────────────────┬────────────────────────┤
│ Brief | Facts │  Maya (Product): Northwind told us …      │ Workspace | Record     │
│ | Campaign    │                                          │                        │
│               │  You: What does "unreliable" mean here?  │ ## Estimates           │
│ Customer …    │                                          │ 4k queries/day × …     │
│ Objective …   │  Staff Engineer: Leena has examples …     │                        │
│ Constraints … │  ┌ Evidence · case data ───────────────┐ │                        │
│               │  │ 12 flagged answers (sample) …       │ │                        │
│ Known facts   │  └─────────────────────────────────────┘ │                        │
│ ◆ supplied    │  ┌ Checkpoint ─────────────────────────┐ │                        │
│ ◇ assumption  │  │ Reviewed: your quality definition   │ │                        │
│ ? open        │  │ Priority: separate retrieval from…  │ │                        │
│               │  └─────────────────────────────────────┘ │                        │
│               │ [Hint][Explain][Review approach][Commit][Pause]                   │
│               │ ┌──────────────────────────────────────┐ │                        │
│               │ │ Type your reply…                 ⏎   │ │                        │
└───────────────┴──────────────────────────────────────────┴────────────────────────┘
```

Message kinds rendered in the stream:

| Kind | Look |
|---|---|
| Learner | right-aligned bubble |
| Staff Engineer / stakeholder | left, speaker label (Maya · Product, Arjun · Eng Manager, Leena · Support, Staff Engineer) |
| Evidence | bordered card, `case data` / `executed` badge, collapsible |
| Investigation proposal | card with costs + Run / Change request (budgeted only) |
| Event ("New information") | accent card, appears after a commit when a branch fires |
| Checkpoint | quiet card from "Review", never shows a score |
| Assistance marker | small inline chip: "Hint 2 used", "Explanation: event loop" |
| System notice | grey line: mode switched, budget exhausted, save failure |

Known facts panel: three groups — *Supplied evidence* (◆), *Your assumptions* (◇), *Open questions* (?) plus *Decisions*. Each item: text, source turn link, ✎ edit, ✕ remove (learner corrections are recorded, not silently applied to evidence).

Save indicator states: `● Saved` · `◌ Saving…` · `▲ Not saved — Retry`. A failed model call leaves the learner's message in place with "Staff Engineer didn't respond — Retry".

Timer: only visible in timed mock (counts down agreed duration with checkpoint ticks) or when the learner enables "show elapsed".

### 4.4 Reflection

Single centred card, described in F5. "Skip" is a first-class button.

### 4.5 Debrief

```text
Result      "A defensible, measured plan; capacity reasoning still developing."
            Self-rating: Solid · Review: Developing on Quantitative reasoning
Strengths   ✓ Framed quality as two measurable properties (turn 4)        ▸ evidence
            ✓ Chose a cheap discriminating observation first (turn 9)     ▸ evidence
Gaps (≤2)   △ Latency budget ignored reranker cost at p95 (turn 14)       ▸ evidence · Challenge
            △ Rollback plan lacked a trigger metric (turn 18)             ▸ evidence · Challenge
Stronger step  At turn 14 you said … A stronger step: …
Study next  Hugging Face RAG Evaluation — "Build an evaluation dataset" · 20–30 min
            Afterwards answer: "…"                                       [Add to queue]
Next case   Tenant configuration cache (fresh) — tests freshness budgets [Start]
Campaign    Engineering time 3/5 days used · New risk: index lag unmonitored
Rewards     🏅 Useful Estimate   ✎ Earn a Playbook card ▸
Pending     Mock interview check · Repo Dive check
[Export decision record]  [View transcript]
```

Expanded finding: quote of the learner's statement + turn link · information available at that time · concept and dimension · why · concrete improvement · assistance received · confidence · follow-up. Findings marked *unresolved* show "The reviewer wasn't sure — no learning record was changed".

Dimension table (collapsible): eight shared dimensions (+ four interview dimensions in mock), each with label `needs correction / developing / demonstrated / not observed` as **text plus icon** (colour-independent).

### 4.6 Progress

- **Topic map**: domains as rows, topics as chips. Chip shows coverage state (unseen · introduced · practised · demonstrated) with text + shape, and depth reached (Explain → Apply → Analyze → Transfer). Filter: *uncovered*, *due for revisit*, *has gap*.
- Selecting a topic opens a drawer: depth ladder with evidence per rung (session + turn), evidence kind (conversation / code / executed / work outcome), last independent demonstration, linked gaps, resources, and **Practise this** (cases that cover it, fresh vs exposed marked).
- **Gaps table** (plan §8 columns): concept/gap · evidence · last seen · assistance · next probe · latest result.
- **Achievements**: earned (with evidence link) and available.
- **Campaign**: episodes, carried commitments table (engineering time, operating cost, customer commitments, maintenance, unresolved risks), learning checks with pending/met.
- Repo Dives show milestone history.

### 4.7 Playbook

Grid of cards: principle (learner's words), when to use, limits, evidence link, "coached" vs "independent" tag, next review date. Card detail shows revisit history.

### 4.8 Resources

Reading queue: resource, exact section, why selected (linked gap), effort range, follow-up question, status (*queued / read / applied*). "Mark read" records study activity only; *applied* is set when a later session demonstrates the concept. "I'd rather use something I own" lets the learner substitute a resource (free text).

### 4.9 Work journal

List + form per F10. Entry detail separates **Original decision (written <date>)** from **Observed outcome**.

### 4.10 History

Sessions list (case, mode, date, duration, result line, review status). Detail: transcript with turn ids, assistance log, decision record, checkpoint and final reviews, challenge resolutions.

### 4.11 Settings

Model provider status (connected / offline scripted mode), data folder path, export journal (Markdown), reset (with typed confirmation).

---

## 5. States and edge cases

| Situation | Behavior |
|---|---|
| No credentials | App runs in **offline scripted mode**; a banner explains feedback is canned and nothing is assessed |
| Model call fails mid-turn | Learner message kept; "Retry" on the failed reply; session state untouched |
| Judge fails | Debrief shows "Review pending"; journal unchanged until a valid review is accepted |
| Judge cites a turn/quote that doesn't exist | Finding auto-marked *unresolved*; it can't change the journal |
| Learner asks for the hidden answer | Staff Engineer declines in-character in assessment modes; offers guided mode |
| Decision outside prepared branches | Campaign outcome *pending*; no improvised punishment |
| Budget exhausted | Decide under uncertainty, or switch to guided (progress kept) |
| Case exposed (seen answer) | Allowed for practice; marked exposed; not used for independent checks |
| Disconnected during stream | Partial reply discarded; on reconnect the turn shows Retry |
| Two tabs | Last-writer-wins on workspace; transcript is append-only and serialized server-side |

## 6. Accessibility and input

Full keyboard operation (shortcuts above, visible focus rings, `Esc` closes drawers); status conveyed with text + icon, never colour alone; code and tables in horizontally scrollable containers; reduced-motion respected; WCAG AA contrast in light and dark themes; reflow to 360 px.

## 7. What is deliberately not in this release

Diagram editor (workspace is Markdown), numerical XP/tokens, radar charts, multi-user, hosted deployment, production integrations, automatic resource indexing, a formal gap state machine.
