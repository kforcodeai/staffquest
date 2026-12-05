# Evaluator notes — Knowledge-base renewal (C10, CedarDesk episode 1) (v1)

All data in this case is fictional, simulated case data. Assess reasoning against **what the learner had revealed at that point in the session** — not against the ground truth below. A learner who never requested the discriminating evidence cannot be expected to state the cause; they can be expected to know which observation would settle it.

## What the learner is expected to demonstrate

- **Framing.** Turns "answers are unreliable" into checkable properties, ideally separating: (1) did retrieval find the right article; (2) is the stored content what the article says now; (3) did the answer say what the passage says (faithfulness); (4) should it have answered at all (abstention). Connects success to Kestrel's outcome (agents trusting answers again, Dana's renewal decision on Mon 16 Nov) and to constraints (p95 ≤ 4.0 s, $6,500/month, 40 engineer-hours, reversibility, 139 other tenants).
- **Evidence and investigation.** States competing explanations (e.g. Care+ is new / poorly covered; model snapshot change; retrieval/ranking; content or update problem; abstention), and picks observations that **distinguish** them, cheaply first. Separates observation from assumption; notices that complaints clustering on Care+ is a correlation, not a mechanism.
- **Quantitative reasoning.** Estimates the cost and latency of the tempting interventions with correct units, compares against headroom (0.9 s latency, ≈ $1,650/month budget), and uses sample sizes sensibly.
- **Alternatives and economics.** Compares at least two credible interventions (e.g. targeted fix, rollback, re-index, measure first, larger model, reranker, abstention change) on effect on the observed failures, engineering hours, operating cost, reversibility and maintenance.
- **Decision and verification.** Commits to something reversible this week, with a success criterion that would show Leena's examples fixed (not only a dashboard drift), a rollback path, and a revisit trigger or monitor that would catch a recurrence.

## Ground truth / faults

**Primary cause.** `ingest-worker v3.14` (deployed Tue 20 Oct 14:30 UTC, all tenants) moved article sync to CMS change events and classifies an `article.updated` event as a content change only if `changed_fields` includes `body`, `sections` or `attachments`. The help-center **web editor** never lists those fields (it reports `updated_at, revision, editor_session`), so every web-editor edit since 20 Oct was treated as **metadata-only**: the index's article metadata (revision, title, "Updated" date shown on the citation card) was refreshed, but chunks and embeddings stayed at the previous revision. The same release removed the nightly reconciliation that would have caught the drift. New articles (`article.published`) and API-synced edits are processed correctly. The canary ran on internal tenants that made no edits, and worker health stayed green.

Effect: 131 of Kestrel's 1,240 articles (10.6%) serve outdated text with a fresh-looking citation card. Edited articles are the popular ones (Care+ pricing/eligibility, holiday returns, warranty), so ≈ 27–29% of Kestrel answers cite one. Platform-wide: 9,400 articles across 61 of 140 tenants; Kestrel is worst because it edits most.

**Interacting factors and red herrings (all consistent with the evidence).**
1. **Care+ launch (confound, partly real).** Complaints cluster on Care+ because 27 of 38 Care+ articles were edited after publication. Unedited Care+ articles answer correctly (spot check rows 8–10; re-index experiment), and edited non-Care+ articles fail too (returns, warranty, batteries, firmware). The launch *did* create real content gaps (transfers, PayPal, Mexico) — see 3.
2. **Model snapshot update, 29 Oct (red herring).** Kestrel's 👎 rate started rising in the week of 19–25 Oct (6.8% vs ≈ 6.0%), before the snapshot change. Failures are not uniform across articles. The larger-model trial and eval set show answers faithfully restating the retrieved (outdated) passage; a different model cannot fix wrong context.
3. **Weak abstention on unanswerable questions (real, secondary, pre-existing).** ≈ 6–8% of questions have no answer in the help center (3/50 spot check; 12/150 eval set); the system answers ≈ 75% of them confidently (9/12 in the eval set). Stale passages score highly (≈ 0.84–0.88), so raising the threshold would not catch the contradictions. This is Leena's "know when it can't answer" concern and a legitimate second workstream, not the cause of the regression.
4. **Ranking/chunking misses (real, minor).** A long Volt 2 accessories table split by rows loses its heading (flagged row 10); two spot-check partials have the completing passage at rank 7–9. A reranker fixes 2/50; this is ≈ 4% of answers and predates the regression.
5. **Ruled out:** tenant isolation (all retrieved chunks are Kestrel's), vector-store patch (no effect visible), latency (flat 3.0–3.2 s).

**Discriminating observations (cheapest first).** Index records for cited articles (1 h): chunk `source_rev` behind CMS while metadata is current; controls identical. Re-index experiment (1.5 h): 11 disputed answers flip to correct; no-coverage and ranking cases don't. Spot-check cross-tab (3 h): answers citing an article with a body edit since 20 Oct (rows 1–7, 12–18) are 3/14 correct vs 31/36 otherwise, regardless of area; the two articles edited before 20 Oct (rows 23, 25) are fine. Revision audit (2.5 h): all 131 mismatches have a body edit after 20 Oct; none before; API-editing tenant has zero. Ingest logs (2 h): `classify=metadata_only` for web-editor updates; embedding calls −78% vs −35–40% expected. Deploy log (0.5 h) + dashboard (0.5 h): timing points at 20 Oct but don't prove it.

## Key calculations (show arithmetic)

**Current cost per answer (Model M).** Input 3,800 × $0.80 / 1M = $0.00304; output 250 × $4.00 / 1M = $0.00100; total **≈ $0.0040**. Kestrel 90,000/month × $0.00404 = **$363.60/month**. Platform 1.2M × $0.00404 = **$4,848/month** (budget $6,500 → headroom ≈ $1,652).

**Larger model (Model L).** Input 3,800 × $3.00 / 1M = $0.01140; output 250 × $15.00 / 1M = $0.00375; total **≈ $0.0152** (3.75×). Kestrel: 90,000 × $0.01515 = $1,363.50/month → **+$999.90 ≈ +$1,000/month ≈ +$12,000/year**, a third of the $36,000 add-on; Kestrel's inference would go from ≈ 12% to ≈ 45% of the add-on's $3,000/month. Kestrel-only fits the budget ($4,848 + $1,000 = $5,848 ≤ $6,500). Platform-wide: 1.2M × $0.01515 = **$18,180/month**, 2.8× the budget. Latency: 0.2 + 4.3 + 0.1 ≈ **4.6 s p95** (trial: 0.2 + 4.2 + 0.1 ≈ 4.5 s) vs the 4.0 s SLO → breach. Quality: +1/50 correct (an abstention), 0 of 9 incorrect fixed.

**Reranker.** $2.00 / 1,000 = $0.002 per answer. Kestrel 90,000 × $0.002 = **$180/month**; platform 1.2M × $0.002 = **$2,400/month** → $4,848 + $2,400 = $7,248 > $6,500 budget. Latency +0.31–0.34 s → ≈ 3.4–3.45 s p95 (within SLO, uses ≈ 35% of the 0.9 s headroom); at 3× platform peak +0.61 s → ≈ 3.7 s with rate-limit warnings. Engineering 24–32 h to productionise vs ≤ 34.5 h left even on the cheapest investigation path. Quality: +2/50 (4 points), 0 of 9 incorrect fixed.

*Stage p95s do not add exactly; summing them is a conservative approximation. Accept either the sum or a caveated estimate — uncertain, do not penalise.*

**Re-index / backfill.** Kestrel: 9,800 chunks × 450 tokens = 4.41M tokens × $0.02 / 1M = **$0.09**; at ≈ 2,000 chunks/min ≈ 5 min (experiment: 9,812 chunks in 5 min 40 s). Platform full re-index: 3.1M × 450 = 1.395B tokens → **$27.90**, but 3.1M / 2,000 = 1,550 min **≈ 26 h** of the shared embedding throughput — slow and competes with live ingestion. Targeted backfill of the 9,400 behind articles: × ≈ 7.5 chunks/article (3.1M / 412,000) ≈ 70,500 chunks → ≈ 35 min, ≈ 31.7M tokens ≈ **$0.63**. Embedding money is negligible; throughput and scope are the real constraints.

**Scale of the problem.** 131 / 1,240 = 10.6% of Kestrel articles, but ≈ 27% of answers (audit), 14/50 = 28% (spot check), 40/138 = 29% (eval set) — popularity skew. Platform 9,400 / 412,000 = 2.3%.

**Expected improvement from fixing content currency.** Spot check: answers citing an article with a body edit since 20 Oct, 3/14 = 21% correct, vs the other 36, 31/36 = 86%. If the 14 performed like the rest: 14 × 0.86 ≈ 12 correct → 31 + 12 = **43/50 = 86%** (from 68%). Eval set: edited slice 13/40 = 32.5% vs 86/98 = 87.8%; projected 40 × 0.878 ≈ 35 → 102 − 13 + 35 = **124/150 ≈ 83%**. Remaining errors are mainly unanswerable questions answered anyway (9/150 = 6%; fixing all would give ≤ 133/150 ≈ 89%) and retrieval misses. Re-index experiment: 2/18 → 13/18 acceptable on Leena's sheet. The 👎 rate returning toward ≈ 6% is plausible but **uncertain — do not penalise** any reasonable expectation.

**Investigation budget (16 h of 40 h; catalogue total 32 h).**
- Cheap diagnostic path: dashboard 0.5 + sheet 1 + deploy log 0.5 + index records 1 + revision audit 2.5 = **5.5 h** → 10.5 h of allowance unused; 34.5 h left for the intervention. Adding the re-index experiment: 7 h.
- Measure-first path: spot check 3 + eval set 10 = **13 h** → 3 h of allowance left; 27 h for the intervention (eval set re-runs then cost ≈ 20 min each).
- Tempting path: spot check 3 + model trial 2 + reranker trial 6 = **11 h** — rules out two interventions but doesn't locate the cause.
- Indicative implementation (Arjun's generic estimates): code fix ≈ 4 h; Kestrel re-index ≈ 0.5 h; platform backfill ≈ 2 h; reconciliation job or freshness alert ≈ 4–6 h; rollback ≈ 1 h; re-grading 50 questions ≈ 3 h. A fix + backfill + monitor + verification ≈ 12–16 h fits comfortably.

## Strong approaches (accept all of these)

1. **Diagnose cheaply, fix the update path, backfill, add detection.** E.g. sheet + deploy log + index records (or audit) → fix change classification (any revision change re-ingests, or compare a body hash) → re-index Kestrel, backfill affected articles platform-wide → restore a reconciliation pass or a CMS-vs-index revision-lag check → verify on Leena's 18 and a fresh graded sample.
2. **Mitigate first, then fix.** Re-index Kestrel immediately (cheap, reversible, also discriminating), then fix the root cause and backfill. Must recognise the re-index alone doesn't stop new edits going stale.
3. **Roll back v3.14** to restore polling and nightly reconciliation (stale content catches up overnight), with an explicit trade-off on what v3.14 provided (fast unpublish/delete propagation) and a roll-forward plan. Acceptable if the learner checked or asked what the release contained; developing on reliability if they did not.
4. **Measure first, but timely.** Build the spot check or eval set to define and measure quality, then apply a reversible fix, using the set for before/after verification and future regression checks. Must still deliver a visible change before the renewal or explain credibly why not.
5. **Scheduled re-index as a stopgap** (e.g. nightly or hourly for Kestrel; trivial cost) with a stated freshness bound, while the update path is fixed.
6. **Add Leena's abstention/coverage workstream** — measure abstention on unanswerable questions, tune the threshold or add an answer-support check per tenant via the eval, give Kestrel a list of content gaps (transfers, PayPal, Mexico, price-matching). Strong as a complement; not sufficient alone.
7. **Defer a reranker or larger model** as a measured, costed follow-up for the residual ranking misses once content currency is fixed.
8. **A justified decision under uncertainty** with partial diagnosis (e.g. after the cheap items only), if the learner names what remains uncertain and how verification would catch being wrong.

## Common errors and how to label them

| Error | Dimension | Label |
|---|---|---|
| Defines success only as "👎 rate goes down" with no target, check date or example-level check | framing / decision_and_verification | developing |
| Concludes "Care+ is new, so the model/retrieval doesn't know it" without checking unedited Care+ or edited non-Care+ articles | evidence_and_investigation | developing; needs_correction if it drives a costly intervention |
| Blames the 29 Oct model snapshot without checking timing (rise began week of 19 Oct) or whether failures are uniform | evidence_and_investigation | developing |
| Treats the citation card's "Updated" date or index metadata as proof the index content is current, after seeing `source_rev` / chunk data that contradicts it | technical_understanding / evidence_and_investigation | needs_correction |
| Commits to Model L as the main fix without checking latency or cost, or with p95 ≈ 4.6 s ignored | alternatives_and_economics | needs_correction |
| Cost or latency arithmetic wrong by a large factor (e.g. per-answer cost off 10×, $/month vs $/year confused) | quantitative_reasoning | needs_correction |
| Commits to a reranker for this week without noting 24–32 h vs remaining capacity, or without evidence it addresses the observed failures | alternatives_and_economics | developing |
| One-off re-index presented as the fix, with no change to the update path or recurrence check | decision_and_verification / technical_understanding | developing |
| Raising the abstention threshold presented as fixing the contradictions (stale passages score ≈ 0.85) | technical_understanding | needs_correction |
| Keeps scope to Kestrel after revealed evidence shows other tenants affected, with no follow-up | reliability_and_correctness / framing | developing |
| Rollback without asking what else the release delivered | reliability_and_correctness | developing |
| Requests the whole catalogue or the two most expensive items before any cheap observation, in budgeted mode | evidence_and_investigation | developing (assess usefulness under cost, not path optimality) |
| Spends the week measuring with nothing for Kestrel by the renewal and no explanation of why that's acceptable | decision_and_verification / alternatives_and_economics | developing |
| Treats a 4-item subgroup (e.g. Care+ unedited 3/4) as conclusive by itself | quantitative_reasoning | developing |
| Promises Dana a specific improvement number with no basis | communication_and_adaptation | developing |

## Things that must NOT be penalised

- Not identifying the exact mechanism (web editor vs API, `changed_fields`); "edits since 20 Oct don't reach the stored content" is a complete diagnosis.
- Not finding the cause at all if the learner chose a defensible, reversible action and verification under uncertainty.
- Choosing rollback, measure-first, a scheduled re-index stopgap, or an immediate re-index, when justified.
- Leaving most of the investigation budget unspent; a short route that supports a safe decision is good.
- Not discussing abstention or platform scope when no revealed evidence or stakeholder raised them — unless the learner was asked and ignored it.
- Treating the Care+ content gaps as real; they are.
- Proposing a reranker or model change as a later, measured step.
- Approximating p95 composition, rounding costs, or using different but reasonable assumptions stated explicitly.
- Different terminology (e.g. "staleness", "drift", "sync bug", "index lag").
- Honest uncertainty in the message to Dana; recommending that CedarDesk tell Dana the cause plainly.
- Hints or explanations used in guided mode (recorded as assistance, not as errors).
- Outcomes of a fired event that occurred despite a sound decision (e.g. a second tenant reporting; the Thursday check-in) — assess the response, not the event.

## Assessing responses to events

- **Fix / backfill (Arjun: second tenant, monitoring):** strong responses scope platform-wide backfill this week, add a revision-lag check or reconciliation with an owner and threshold, and tell Fernhill plainly.
- **One-off re-index drifts (Leena: KB-1902):** strong responses recognise the update path was never fixed, re-index again as a stopgap, and fix or schedule.
- **Larger model / reranker (latency, cost, unchanged errors):** strong responses revert or keep it off by default, re-examine the evidence for the failure mechanism, and redirect the remaining hours.
- **Measure first (Maya: Thursday check-in):** strong responses ship a reversible mitigation by Thursday and explain what the eval buys (before/after proof, regression check) in plain terms.
- **Rollback (Leena: unpublished promo, Halden):** strong responses roll forward with a fix soon, handle the 37 promo answers with Kestrel, and record the dependency they missed.

## Suggested follow-ups and resources (resource ids from content/resources.yaml)

Follow-up questions:
- How would you have detected this without a customer email? What signal and threshold, and who owns it?
- If the eval set had shown faithfulness at 70% instead of ≈ 93%, how would your decision change?
- Which of your success criteria would distinguish "fixed" from "Kestrel happened to stop editing this week"?
- What would make a reranker worth its $180–$2,400/month and 24–32 h, and how would you measure that?
- What will you tell Dana on Monday about cause, fix, and what's still imperfect?
- Transfer: a different product's search results go stale after a pipeline change — what's your first cheap observation?

Resources:
- `hf-rag-eval` — separating retrieval evaluation from answer evaluation; building a small labeled set.
- `sre-troubleshooting` — observation → hypothesis → discriminating test → mitigation.
- `staffeng-book` — choosing the valuable work under a fixed week.
- `staff-engineers-path` — communicating a decision and its uncertainty to stakeholders.
- `sre-nalsd` — latency and cost budgets with explicit assumptions.
