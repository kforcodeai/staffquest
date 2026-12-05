/**
 * Applies accepted reviews to the structured journal (idempotently) and renders the
 * human-readable learning-journal.md. Deliberately simple (plan §8, §16): observations
 * are kept on each gap; status is derived from them rather than a formal state machine.
 */
import crypto from "node:crypto";
import { DEPTHS, type CaseMeta, type Depth } from "../../shared/content";
import type { CampaignState, CoverageState, Gap, Journal, SessionState } from "../../shared/api";
import type { FinalReview, ReReview } from "../../shared/review";
import type { ContentRepo, LoadedCase } from "../content/repo";

const STATE_ORDER: CoverageState[] = ["unseen", "introduced", "practised", "demonstrated"];
const maxState = (a: CoverageState, b: CoverageState) => (STATE_ORDER.indexOf(a) >= STATE_ORDER.indexOf(b) ? a : b);
const maxDepth = (a: Depth | null, b: Depth) => (a && DEPTHS.indexOf(a) >= DEPTHS.indexOf(b) ? a : b);
const addDays = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * 86400000).toISOString();
const shortId = (p: string) => `${p}_${crypto.randomBytes(4).toString("hex")}`;

export const CAMPAIGN_CHECKS = [
  { id: "episode-records", label: "Complete episode decision records and review carried consequences" },
  { id: "fresh-mock", label: "Complete a fresh full-design mock interview with a defensible decision" },
  { id: "fresh-repo-dive", label: "Complete a fresh Repo Dive with a verified repair" },
  { id: "delayed-revisits", label: "Revisit two previously observed gaps in different contexts after 7–14 days" },
];

export interface ApplyInput {
  session: SessionState;
  caseData: LoadedCase;
  review: FinalReview;
  invalidFindingIds: string[];
  /** campaign effects from the fired event, already formatted */
  campaign?: { eventId: string | null; effects: CampaignEffects; outcome: "applied" | "pending" };
}

export interface CampaignEffects {
  engineeringTime: string[];
  operatingCost: string[];
  customerCommitments: string[];
  maintenance: string[];
  risks: string[];
}

export function reviewKey(sessionId: string) {
  return `final:${sessionId}`;
}

export function applyReview(j: Journal, input: ApplyInput, content: ContentRepo): { applied: boolean; gapIdsByFinding: Record<string, string> } {
  const { session, caseData, review } = input;
  const key = reviewKey(session.id);
  const gapIdsByFinding: Record<string, string> = {};
  if (j.appliedReviews.includes(key)) return { applied: false, gapIdsByFinding };
  const now = new Date().toISOString();
  const valid = review.findings.filter((f) => !input.invalidFindingIds.includes(f.id) && !f.unresolved);

  // Exposure: the debrief discusses expected reasoning, so the answer counts as seen.
  const ex = (j.exposure[caseData.meta.id] ??= { seen: true, answerSeen: false, sessions: [] });
  ex.seen = true;
  ex.answerSeen = true;
  if (!ex.sessions.includes(session.id)) ex.sessions.push(session.id);

  j.sessionsLog.push({ sessionId: session.id, caseId: caseData.meta.id, kind: caseData.meta.kind, mode: session.startedMode, at: now, summary: review.summary });

  // Topic coverage and depth. Assisted evidence can mark practice, never independent demonstration.
  for (const te of review.topic_evidence) {
    const tp = (j.topics[te.topic_id] ??= { state: "unseen", depth: null, evidenceKinds: [], sessions: [] });
    const state: CoverageState = te.independent ? te.state : te.state === "demonstrated" ? "practised" : te.state;
    tp.state = maxState(tp.state, state);
    if (!tp.evidenceKinds.includes(te.evidence_kind)) tp.evidenceKinds.push(te.evidence_kind);
    tp.sessions.push({ sessionId: session.id, at: now, depth: te.depth, state, independent: te.independent, evidenceKind: te.evidence_kind });
    if (te.independent && te.state === "demonstrated") {
      tp.depth = maxDepth(tp.depth, te.depth);
      tp.lastIndependent = { sessionId: session.id, at: now, depth: te.depth };
    }
  }
  // Topics the case covered but the review did not mention are at least introduced.
  for (const t of caseData.meta.topics) {
    const tp = (j.topics[t.id] ??= { state: "unseen", depth: null, evidenceKinds: [], sessions: [] });
    tp.state = maxState(tp.state, "introduced");
  }

  // Gaps: new observations, recurrence, and improvement after a fresh independent application.
  for (const f of valid) {
    const open = j.gaps.find((g) => !g.closed && g.topicId === f.topic_id && g.dimension === f.dimension);
    const assisted = f.assistance !== "none" && f.assistance !== "summary";
    if (f.kind === "gap" && (f.label === "needs_correction" || f.label === "developing")) {
      if (open) {
        open.observations.push({ sessionId: session.id, turnIds: f.turn_ids, findingId: f.id, at: now, assisted, label: f.label, result: "observed" });
        open.tentative = false;
        open.lastSeen = now;
        open.nextProbe = f.follow_up;
        open.latestResult = `Observed again in ${caseData.meta.title}${assisted ? " (with help)" : ""}`;
        gapIdsByFinding[f.id] = open.id;
      } else {
        const g: Gap = {
          id: shortId("gap"),
          topicId: f.topic_id,
          dimension: f.dimension,
          description: f.why.length > 220 ? f.why.slice(0, 217) + "…" : f.why,
          observations: [{ sessionId: session.id, turnIds: f.turn_ids, findingId: f.id, at: now, assisted, label: f.label, result: "observed" }],
          lastSeen: now,
          nextProbe: f.follow_up,
          latestResult: "Follow-up pending",
          tentative: true, // one observation is tentative, not an established weakness
        };
        j.gaps.push(g);
        gapIdsByFinding[f.id] = g.id;
      }
    } else if (open && f.label === "demonstrated" && !assisted) {
      const priorImproved = open.observations.some((o) => o.result === "improved");
      const due = open.revisitDue && open.revisitDue <= now;
      const result = priorImproved && due ? "retained" : "improved";
      open.observations.push({ sessionId: session.id, turnIds: f.turn_ids, findingId: f.id, at: now, assisted: false, label: f.label, result });
      open.lastSeen = now;
      if (result === "retained") {
        open.latestResult = `Retained after a delay (${caseData.meta.title})`;
        open.closed = true;
      } else {
        open.latestResult = `Improved: independent application in ${caseData.meta.title}; retention check pending`;
        open.revisitDue = addDays(now, 10);
      }
    }
  }

  for (const f of valid.filter((x) => x.kind === "strength")) {
    j.strengths.push({
      id: shortId("str"),
      topicId: f.topic_id,
      dimension: f.dimension,
      description: f.why,
      sessionId: session.id,
      findingId: f.id,
      at: now,
      independent: f.assistance === "none" || f.assistance === "summary",
    });
  }

  for (const a of review.achievements) {
    if (!j.achievements.some((e) => e.id === a.achievement_id)) {
      j.achievements.push({ id: a.achievement_id, sessionId: session.id, findingId: a.finding_id, at: now });
    }
  }

  if (review.study.resource_id && content.resources.has(review.study.resource_id)) {
    const gapId = gapIdsByFinding[review.study.gap_finding_id];
    if (gapId) {
      const g = j.gaps.find((x) => x.id === gapId);
      if (g) g.resourceId = review.study.resource_id;
    }
    j.resources.push({
      id: shortId("res"),
      resourceId: review.study.resource_id,
      section: review.study.section,
      why: review.study.why,
      gapId,
      effort: review.study.effort,
      followUpQuestion: review.study.follow_up_question,
      status: "queued",
      addedAt: now,
    });
  }

  if (caseData.meta.campaign) applyCampaign(j, caseData.meta, session, input.campaign, review);
  recomputeCampaignChecks(j);

  j.appliedReviews.push(key);
  return { applied: true, gapIdsByFinding };
}

function applyCampaign(j: Journal, meta: CaseMeta, session: SessionState, c: ApplyInput["campaign"], review: FinalReview) {
  const camp = ensureCampaign(j, meta.campaign!.id);
  if (!camp.episodesDone.includes(meta.campaign!.episode)) camp.episodesDone.push(meta.campaign!.episode);
  if (c) {
    camp.commitments.engineeringTime.push(...c.effects.engineeringTime);
    camp.commitments.operatingCost.push(...c.effects.operatingCost);
    camp.commitments.customerCommitments.push(...c.effects.customerCommitments);
    camp.commitments.maintenance.push(...c.effects.maintenance);
    camp.commitments.risks.push(...c.effects.risks);
  }
  camp.history.push({
    sessionId: session.id,
    eventId: c?.eventId ?? null,
    at: new Date().toISOString(),
    note: c?.outcome === "pending" ? "Decision outside prepared branches — campaign outcome pending" : review.campaign_notes || "Episode completed",
  });
}

export function ensureCampaign(j: Journal, id: string): CampaignState {
  return (j.campaigns[id] ??= {
    id,
    episodesDone: [],
    commitments: { engineeringTime: [], operatingCost: [], customerCommitments: [], maintenance: [], risks: [] },
    history: [],
    checks: CAMPAIGN_CHECKS.map((c) => ({ ...c, met: false })),
  });
}

/** Campaign learning checks (plan §13) derived from the session log and gap history. */
export function recomputeCampaignChecks(j: Journal) {
  const mockDone = j.sessionsLog.find((s) => s.mode === "mock");
  const repoDone = j.sessionsLog.find((s) => s.kind === "repo_dive");
  const revisits = j.gaps.filter((g) => g.observations.some((o) => o.result === "retained" || o.result === "improved")).length;
  for (const camp of Object.values(j.campaigns)) {
    for (const check of camp.checks) {
      if (check.id === "episode-records") check.met = camp.episodesDone.length >= 4;
      if (check.id === "fresh-mock") check.met = !!mockDone;
      if (check.id === "fresh-repo-dive") check.met = !!repoDone && j.achievements.some((a) => a.id === "verified-fix");
      if (check.id === "delayed-revisits") check.met = revisits >= 2 && j.gaps.filter((g) => g.closed).length >= 2;
    }
  }
}

export function applyChallenge(j: Journal, sessionId: string, findingId: string, result: ReReview) {
  for (const g of j.gaps) {
    for (const o of g.observations) {
      if (o.sessionId !== sessionId || o.findingId !== findingId) continue;
      if (result.resolution === "withdrawn") o.result = "corrected_by_challenge";
      if (result.resolution === "revised" && result.revised_finding) {
        o.label = result.revised_finding.label;
        if (result.revised_finding.label === "demonstrated") o.result = "corrected_by_challenge";
      }
    }
    if (g.observations.every((o) => o.result === "corrected_by_challenge")) {
      g.closed = true;
      g.latestResult = "Withdrawn after challenge";
    } else if (result.resolution !== "upheld" && g.observations.some((o) => o.findingId === findingId && o.sessionId === sessionId)) {
      g.latestResult = `Finding ${result.resolution} after challenge`;
    }
  }
  if (result.resolution === "withdrawn") {
    j.strengths = j.strengths.filter((s) => !(s.sessionId === sessionId && s.findingId === findingId));
    j.achievements = j.achievements.filter((a) => !(a.sessionId === sessionId && a.findingId === findingId));
  }
}

// ───────────────────────── Markdown rendering ─────────────────────────
const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const day = (iso?: string) => (iso ? iso.slice(0, 10) : "—");

export function renderJournal(j: Journal, content: ContentRepo): string {
  const out: string[] = [];
  out.push("# StaffQuest learning journal", "", `_Generated ${day(new Date().toISOString())} from journal.json. Edit through the app; this file is regenerated._`, "");

  out.push("## Gaps", "", "| Concept or gap | Evidence | Last seen | Assistance | Next probe or review | Latest result |", "|---|---|---|---|---|---|");
  const open = j.gaps.filter((g) => !g.closed);
  if (!open.length) out.push("| _none recorded yet_ | | | | | |");
  for (const g of open) {
    const ev = g.observations.map((o) => `${o.sessionId} ${o.turnIds.join(",")}`).join("; ");
    const assist = g.observations.some((o) => o.assisted) ? "Some with help" : "Independent";
    out.push(
      `| ${esc(content.topicName(g.topicId))}: ${esc(g.description)}${g.tentative ? " _(tentative)_" : ""} | ${esc(ev)} | ${day(g.lastSeen)} | ${assist} | ${esc(g.nextProbe)}${g.resourceId ? ` (read: ${g.resourceId})` : ""} | ${esc(g.latestResult)} |`,
    );
  }

  out.push("", "## Strengths", "");
  if (!j.strengths.length) out.push("_None recorded yet._");
  for (const s of j.strengths.slice(-12)) out.push(`- **${content.topicName(s.topicId)}** — ${s.description} (${s.sessionId}, ${s.independent ? "independent" : "with help"})`);

  out.push("", "## Topic coverage", "", "| Topic | State | Depth | Evidence kinds | Last independent |", "|---|---|---|---|---|");
  for (const [id, tp] of Object.entries(j.topics)) {
    out.push(`| ${esc(content.topicName(id))} | ${tp.state} | ${tp.depth ?? "—"} | ${tp.evidenceKinds.join(", ") || "—"} | ${day(tp.lastIndependent?.at)} |`);
  }

  out.push("", "## Staff Playbook", "");
  if (!j.playbook.length) out.push("_No cards yet._");
  for (const c of j.playbook) {
    out.push(`### ${c.principle}`, `- When to use: ${c.whenToUse}`, `- Limits: ${c.limits}`, `- Evidence: ${c.evidence.sessionId} ${c.evidence.turnIds.join(", ")} (${c.independent ? "independent" : "coached"})`, `- Next question: ${c.nextQuestion}`, "");
  }

  out.push("", "## Achievements", "");
  if (!j.achievements.length) out.push("_None yet._");
  for (const a of j.achievements) out.push(`- ${content.achievements.get(a.id)?.name ?? a.id} — ${a.sessionId} (${a.findingId}), ${day(a.at)}`);

  out.push("", "## Reading queue", "");
  if (!j.resources.length) out.push("_Empty._");
  for (const r of j.resources) {
    const res = content.resources.get(r.resourceId);
    out.push(`- [${r.status}] [${res?.title ?? r.resourceId}](${res?.url ?? ""}) — ${r.section}. Why: ${r.why}. Afterwards: ${r.followUpQuestion}`);
  }

  for (const camp of Object.values(j.campaigns)) {
    out.push("", `## Campaign: ${camp.id}`, "", `Episodes completed: ${camp.episodesDone.sort().join(", ") || "none"}`, "", "| Campaign item | What is retained |", "|---|---|");
    const c = camp.commitments;
    out.push(`| Engineering time | ${esc(c.engineeringTime.join("; ") || "—")} |`);
    out.push(`| Operating cost | ${esc(c.operatingCost.join("; ") || "—")} |`);
    out.push(`| Customer commitments | ${esc(c.customerCommitments.join("; ") || "—")} |`);
    out.push(`| Maintenance obligations | ${esc(c.maintenance.join("; ") || "—")} |`);
    out.push(`| Unresolved risks | ${esc(c.risks.join("; ") || "—")} |`);
    out.push("", "Learning checks:", ...camp.checks.map((ch) => `- [${ch.met ? "x" : " "}] ${ch.label}`));
  }

  out.push("", "## Sessions", "");
  for (const s of j.sessionsLog.slice(-20).reverse()) out.push(`- ${day(s.at)} · ${s.caseId} · ${s.mode} — ${s.summary}`);
  out.push("");
  return out.join("\n");
}
