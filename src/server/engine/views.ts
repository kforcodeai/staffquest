import crypto from "node:crypto";
import type { HomeView, Journal, PlaybookCard, ProgressView, ProviderStatus, QueueItem, WorkDecision } from "../../shared/api";
import { MODELS } from "../config";
import type { ContentRepo } from "../content/repo";
import { allocation, recommend } from "./recommender";
import { CAMPAIGN_CHECKS, renderJournal } from "./journal";
import type { SessionService } from "./session-service";

export function providerStatus(mode: "anthropic" | "scripted"): ProviderStatus {
  return {
    mode,
    models: MODELS,
    note:
      mode === "anthropic"
        ? "Connected to the Claude API."
        : "Offline scripted mode: no model credentials were found, so replies are canned and nothing is assessed. Set ANTHROPIC_API_KEY (or run `ant auth login`) and restart.",
  };
}

const CAMPAIGN_TITLES: Record<string, string> = { cedardesk: "CedarDesk" };

export async function homeView(svc: SessionService): Promise<HomeView> {
  const content = svc.content;
  const [learner, journal, sessions, works] = await Promise.all([svc.learner.learner(), svc.learner.journal(), svc.sessions.list(), svc.learner.workDecisions()]);
  const active = sessions.find((s) => s.status === "active" || s.status === "paused");
  let resume: HomeView["resume"] = null;
  if (active) {
    const c = content.cases.get(active.caseId);
    const lastDecision = active.decisionRecords.at(-1)?.fields.decision;
    resume = {
      sessionId: active.id,
      caseTitle: c?.meta.title ?? active.caseId,
      mode: active.mode,
      activeMinutes: Math.round(active.activeMs / 60000),
      lastDecision: lastDecision ? lastDecision.slice(0, 140) : undefined,
      nextAction: active.pendingInvestigation
        ? "Confirm or change the proposed investigation"
        : active.decisionRecords.length
          ? "Respond to the latest development and wrap up"
          : "Continue the conversation toward a decision",
    };
  }
  const recs = recommend(content, journal, learner).filter((r) => r.caseId !== active?.caseId);
  const now = new Date().toISOString();
  const openGaps = journal.gaps.filter((g) => !g.closed);
  const nextGap = [...openGaps].sort((a, b) => b.observations.length - a.observations.length)[0];

  let campaign: HomeView["campaign"] = null;
  const campaignCases = content.playableCases().filter((c) => c.meta.campaign);
  if (campaignCases.length) {
    const id = campaignCases[0].meta.campaign!.id;
    const state = journal.campaigns[id];
    const byEp = new Map(campaignCases.filter((c) => c.meta.campaign!.id === id).map((c) => [c.meta.campaign!.episode, c]));
    const total = Math.max(4, ...byEp.keys());
    campaign = {
      id,
      title: CAMPAIGN_TITLES[id] ?? id,
      episodes: Array.from({ length: total }, (_, i) => {
        const ep = i + 1;
        const c = byEp.get(ep);
        const done = state?.episodesDone.includes(ep) ?? false;
        const isActive = !!c && sessions.some((s) => s.caseId === c.meta.id && (s.status === "active" || s.status === "paused"));
        return { episode: ep, caseId: c?.meta.id ?? "", title: c?.meta.title ?? "Not yet authored", status: done ? "done" : isActive ? "active" : "todo" };
      }),
      checksMet: state?.checks.filter((c) => c.met).length ?? 0,
      checksTotal: CAMPAIGN_CHECKS.length,
    };
  }

  return {
    learner,
    resume,
    recommendation: recs[0] ?? null,
    alternatives: recs.slice(1, 3),
    progress: {
      recentLearning: journal.strengths.slice(-3).reverse().map((s) => `${content.topicName(s.topicId)}: ${s.description.slice(0, 110)}`),
      dueRevisits: openGaps.filter((g) => g.revisitDue && g.revisitDue <= now).map((g) => content.topicName(g.topicId)),
      nextGap: nextGap ? `${content.topicName(nextGap.topicId)} — ${nextGap.description.slice(0, 120)}` : undefined,
      sessionsCompleted: sessions.filter((s) => s.status === "completed").length,
    },
    campaign,
    workDecisionsDue: works.filter((w) => !w.outcome && w.reviewDate && w.reviewDate <= now.slice(0, 10)).length,
    pendingReviews: sessions
      .filter((s) => s.finalReview === "failed" || s.finalReview === "pending")
      .map((s) => ({ sessionId: s.id, caseTitle: content.cases.get(s.caseId)?.meta.title ?? s.caseId })),
    provider: providerStatus(svc.provider.mode),
  };
}

export async function progressView(svc: SessionService): Promise<ProgressView> {
  const content = svc.content;
  const journal = await svc.learner.journal();
  const sessions = await svc.sessions.list();
  const now = new Date().toISOString();
  const open = journal.gaps.filter((g) => !g.closed);
  const alloc = allocation(journal, content);
  return {
    domains: content.topicMap.domains.map((d) => ({
      id: d.id,
      name: d.name,
      topics: d.topics.map((t) => ({
        id: t.id,
        name: t.name,
        state: journal.topics[t.id]?.state ?? "unseen",
        depth: journal.topics[t.id]?.depth ?? null,
        hasGap: open.some((g) => g.topicId === t.id),
        due: open.some((g) => g.topicId === t.id && !!g.revisitDue && g.revisitDue <= now),
      })),
    })),
    gaps: journal.gaps.map((g) => ({ ...g, topicName: content.topicName(g.topicId) })),
    achievements: [...content.achievements.values()].map((a) => ({ ...a, earned: journal.achievements.find((e) => e.id === a.id) })),
    campaigns: Object.values(journal.campaigns).map((c) => ({ ...c, title: CAMPAIGN_TITLES[c.id] ?? c.id })),
    repoDives: sessions
      .filter((s) => s.repoDive)
      .map((s) => ({ sessionId: s.id, caseTitle: content.cases.get(s.caseId)?.meta.title ?? s.caseId, milestones: s.repoDive!.milestones, at: s.createdAt })),
    allocation: { design: alloc.counts.design, debugging: alloc.counts.debugging, concept: alloc.counts.concept },
  };
}

export async function topicDetail(svc: SessionService, topicId: string) {
  const content = svc.content;
  const t = content.topics.get(topicId);
  if (!t) throw Object.assign(new Error("Unknown topic"), { status: 404 });
  const journal = await svc.learner.journal();
  const progress = journal.topics[topicId];
  const cases = content
    .playableCases()
    .filter((c) => c.meta.topics.some((x) => x.id === topicId))
    .map((c) => ({ id: c.meta.id, title: c.meta.title, exposed: !!journal.exposure[c.meta.id]?.answerSeen }));
  return {
    id: t.id,
    name: t.name,
    domain: t.domainName,
    depthObjectives: t.depth_objectives,
    prerequisites: t.prerequisites.map((p) => ({ id: p, name: content.topicName(p) })),
    progress: progress ?? null,
    gaps: journal.gaps.filter((g) => g.topicId === topicId),
    resources: t.resources.map((r) => content.resources.get(r)).filter(Boolean),
    cases,
  };
}

const shortId = (p: string) => `${p}_${crypto.randomBytes(4).toString("hex")}`;
const addDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString();

export async function createCard(svc: SessionService, input: Omit<PlaybookCard, "id" | "createdAt" | "nextReview" | "revisits" | "independent" | "evidence"> & { sessionId: string; findingId: string }) {
  const stored = await svc.sessions.finalReview(input.sessionId);
  const finding = stored?.review.findings.find((f) => f.id === input.findingId);
  const independent = stored?.review.playbook_suggestion.finding_id === input.findingId ? stored.review.playbook_suggestion.independent : finding ? finding.assistance === "none" : false;
  const card: PlaybookCard = {
    id: shortId("card"),
    principle: input.principle.slice(0, 300),
    whenToUse: input.whenToUse.slice(0, 600),
    limits: input.limits.slice(0, 600),
    evidence: { sessionId: input.sessionId, findingId: input.findingId, turnIds: finding?.turn_ids ?? [] },
    independent,
    nextQuestion: input.nextQuestion || stored?.review.next_probe || "",
    createdAt: new Date().toISOString(),
    nextReview: addDays(7),
    revisits: [],
  };
  await svc.learner.updateJournal(
    (j) => {
      j.playbook.push(card);
    },
    (j) => renderJournal(j, svc.content),
  );
  return card;
}

export async function updateCard(svc: SessionService, id: string, patch: Partial<Pick<PlaybookCard, "principle" | "whenToUse" | "limits" | "nextQuestion">> & { revisit?: "applied" | "revised" | "not_yet" }) {
  let out: PlaybookCard | undefined;
  await svc.learner.updateJournal(
    (j) => {
      const c = j.playbook.find((x) => x.id === id);
      if (!c) throw Object.assign(new Error("Card not found"), { status: 404 });
      for (const k of ["principle", "whenToUse", "limits", "nextQuestion"] as const) if (typeof patch[k] === "string") c[k] = patch[k]!.slice(0, 600);
      if (patch.revisit) {
        c.revisits.push({ at: new Date().toISOString(), result: patch.revisit });
        c.nextReview = addDays(patch.revisit === "applied" ? 21 : 7);
      }
      out = c;
    },
    (j) => renderJournal(j, svc.content),
  );
  return out!;
}

export async function updateQueueItem(svc: SessionService, id: string, patch: Partial<Pick<QueueItem, "status" | "substitute">>) {
  let out: QueueItem | undefined;
  await svc.learner.updateJournal(
    (j: Journal) => {
      const q = j.resources.find((x) => x.id === id);
      if (!q) throw Object.assign(new Error("Item not found"), { status: 404 });
      if (patch.status && ["queued", "read", "applied"].includes(patch.status)) q.status = patch.status;
      if (typeof patch.substitute === "string") q.substitute = patch.substitute.slice(0, 300);
      out = q;
    },
    (j) => renderJournal(j, svc.content),
  );
  return out!;
}

export async function saveWorkDecision(svc: SessionService, input: Partial<WorkDecision>, id?: string) {
  const existing = id ? (await svc.learner.workDecisions()).find((w) => w.id === id) : undefined;
  if (id && !existing) throw Object.assign(new Error("Not found"), { status: 404 });
  const s = (k: keyof WorkDecision) => (typeof input[k] === "string" ? (input[k] as string).slice(0, 4000) : ((existing?.[k] as string) ?? ""));
  const w: WorkDecision = {
    id: existing?.id ?? shortId("wd"),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    date: s("date") || new Date().toISOString().slice(0, 10),
    decision: s("decision"),
    objective: s("objective"),
    baseline: s("baseline"),
    infoAvailable: s("infoAvailable"),
    assumptions: s("assumptions"),
    alternatives: s("alternatives"),
    chosenAction: s("chosenAction"),
    expectedBenefit: s("expectedBenefit"),
    cost: s("cost"),
    risks: s("risks"),
    prediction: s("prediction"),
    howChecked: s("howChecked"),
    reviewDate: s("reviewDate"),
    outcome: input.outcome ? { ...input.outcome, at: new Date().toISOString() } : existing?.outcome,
  };
  if (!w.decision.trim() || !w.prediction.trim()) throw Object.assign(new Error("A decision and a prediction are required before saving."), { status: 400 });
  // The original reasoning is frozen once an outcome is recorded.
  if (existing?.outcome && !input.outcome) Object.assign(w, existing);
  await svc.learner.saveWorkDecision(w);
  return w;
}
