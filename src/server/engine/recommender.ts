/**
 * Transparent recommendation rules (plan §8, system design §8). Every score component
 * carries a plain-language reason built from the learner's evidence — never from the
 * case's hidden content.
 */
import { kindBucket, type Duration, type Mode } from "../../shared/content";
import type { Journal, LearnerProfile, Recommendation } from "../../shared/api";
import type { ContentRepo, LoadedCase } from "../content/repo";

const TARGET = { design: 0.7, debugging: 0.2, concept: 0.1 };
const DIM_PLAIN: Record<string, string> = {
  framing: "framing",
  technical_understanding: "the mechanism",
  evidence_and_investigation: "choosing evidence",
  quantitative_reasoning: "estimates",
  alternatives_and_economics: "comparing options",
  reliability_and_correctness: "failure handling",
  decision_and_verification: "verification",
  communication_and_adaptation: "explaining and adapting",
  conversation_structure: "interview structure",
  leading_ambiguity: "leading ambiguity",
  time_allocation: "pacing",
  depth_selection: "choosing the deep dive",
};

export interface RecommendOptions {
  mode?: Mode;
  duration?: Duration;
  now?: string;
}

function defaultMode(c: LoadedCase, j: Journal): Mode {
  if (c.meta.kind === "repo_dive" && c.meta.modes.includes("repo_dive")) return "repo_dive";
  if (j.sessionsLog.length === 0 && c.meta.modes.includes("guided")) return "guided";
  return c.meta.modes[0];
}

export function allocation(j: Journal, content: ContentRepo) {
  const recent = j.sessionsLog.slice(-10);
  const counts = { design: 0, debugging: 0, concept: 0 };
  for (const s of recent) counts[kindBucket(s.kind)]++;
  return { counts, total: recent.length };
}

export function recommend(content: ContentRepo, j: Journal, learner: LearnerProfile | null, opts: RecommendOptions = {}): Recommendation[] {
  const now = opts.now ?? new Date().toISOString();
  const last = j.sessionsLog.at(-1);
  const lastFamily = last ? content.cases.get(last.caseId)?.meta.family : undefined;
  const { counts, total } = allocation(j, content);
  const openGaps = j.gaps.filter((g) => !g.closed);
  const out: Recommendation[] = [];

  for (const c of content.playableCases()) {
    const m = c.meta;
    if (opts.mode && !m.modes.includes(opts.mode)) continue;
    const mode = opts.mode ?? defaultMode(c, j);
    const pref = opts.duration ?? learner?.preferredDuration ?? "focused";
    const duration = m.durations.includes(pref) ? pref : m.durations[0];
    const caseTopics = new Set(m.topics.map((t) => t.id));
    for (const t of m.topics) for (const p of content.topics.get(t.id)?.prerequisites ?? []) caseTopics.add(p);

    const parts: { score: number; reason: string }[] = [];
    const exposure = j.exposure[m.id];
    const exposed = !!exposure?.answerSeen;

    const hiddenTopics = new Set(m.topics.filter((t) => t.hidden).map((t) => t.id));
    const gapHits = openGaps.filter((g) => caseTopics.has(g.topicId) && !hiddenTopics.has(g.topicId));
    if (gapHits.length) {
      const g = [...gapHits].sort((a, b) => b.observations.length - a.observations.length)[0];
      const n = g.observations.filter((o) => o.result === "observed").length;
      const topic = content.topicName(g.topicId);
      const where = lastFamily && lastFamily !== m.family ? ` in a different kind of system (${m.family.replace(/-/g, " ")})` : "";
      parts.push({
        score: g.tentative ? 2 : 3,
        reason:
          n > 1
            ? `Recommended because your last ${n} reviews found ${DIM_PLAIN[g.dimension] ?? g.dimension} on ${topic} still developing; this case tests the same idea${where}.`
            : `Recommended because a recent review found ${DIM_PLAIN[g.dimension] ?? g.dimension} on ${topic} still developing; this case checks it again${where}.`,
      });
    }
    const due = openGaps.filter((g) => g.revisitDue && g.revisitDue <= now && caseTopics.has(g.topicId) && !hiddenTopics.has(g.topicId));
    if (due.length) {
      parts.push({ score: 2, reason: `A revisit of ${content.topicName(due[0].topicId)} is due — this case checks whether your improvement holds in a new context.` });
    }
    const unseen = m.topics.filter((t) => !t.hidden && (!j.topics[t.id] || j.topics[t.id].state === "unseen"));
    if (unseen.length) {
      parts.push({
        score: 1,
        reason: `Covers ${unseen
          .slice(0, 2)
          .map((t) => content.topicName(t.id))
          .join(" and ")} — topics you haven't practised yet.`,
      });
    }
    const bucket = kindBucket(m.kind);
    if (total >= 2 && counts[bucket] / total < TARGET[bucket]) {
      parts.push({
        score: 1.5,
        reason:
          bucket === "design"
            ? `Keeps system design as the main focus (${counts.design} of your last ${total} sessions were design).`
            : bucket === "debugging"
              ? `Adds debugging practice (${counts.debugging} of your last ${total} sessions involved debugging).`
              : "A short concept check to round out recent sessions.",
      });
    }
    if (lastFamily && lastFamily !== m.family) parts.push({ score: 1, reason: "" });
    if (lastFamily && lastFamily === m.family) parts.push({ score: -1, reason: "" });
    if (exposed) parts.push({ score: -4, reason: "You've seen this case's debrief, so it's practice rather than a fresh check." });
    if (m.campaign) {
      const camp = j.campaigns[m.campaign.id];
      const nextEp = (camp?.episodesDone.length ?? 0) + 1;
      if (m.campaign.episode === nextEp) parts.push({ score: 0.5, reason: `Continues the ${m.campaign.id} campaign (episode ${m.campaign.episode}).` });
    }
    if (j.sessionsLog.length === 0) {
      if (m.kind === "design") parts.push({ score: 2, reason: "A fresh classic design problem to start with — guided, so hints and explanations are on hand." });
    }

    const score = parts.reduce((s, p) => s + p.score, 0);
    const reason =
      [...parts].filter((p) => p.reason).sort((a, b) => b.score - a.score)[0]?.reason ?? "A fresh case to broaden your coverage.";
    out.push({
      caseId: m.id,
      title: m.title,
      summary: m.summary,
      mode,
      duration,
      topics: m.topics.filter((t) => !t.hidden).map((t) => content.topicName(t.id)),
      reason,
      score: Math.round(score * 10) / 10,
      exposed,
    });
  }
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
