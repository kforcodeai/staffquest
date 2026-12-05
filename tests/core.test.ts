import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// Isolate learner data before any server module reads config.
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sq-test-"));
process.env.STAFFQUEST_DATA_DIR = DATA;
process.env.STAFFQUEST_PROVIDER = "scripted";

const { ContentRepo } = await import("../src/server/content/repo");
const { SessionService } = await import("../src/server/engine/session-service");
const { ScriptedProvider } = await import("../src/server/llm/scripted");
const { staffSystem, judgeInput } = await import("../src/server/agents/context");
const { validateReview } = await import("../src/server/engine/review-validator");
const { applyReview, applyChallenge } = await import("../src/server/engine/journal");
const { emptyJournal } = await import("../src/server/store/learner");
const { recommend } = await import("../src/server/engine/recommender");
const { buildApp } = await import("../src/server/app");
type SseEvent = import("../src/shared/api").SseEvent;
type FinalReview = import("../src/shared/review").FinalReview;

const content = ContentRepo.load();
const svc = new SessionService(content, new ScriptedProvider());
const sink: SseEvent[] = [];
const emit = (e: SseEvent) => sink.push(e);

/** Long, distinctive lines from private material that must never reach the learner surface. */
function privateLines(caseId: string) {
  const c = content.getCase(caseId);
  const lines = [c.private.evaluator, ...c.private.evidence.items.map((i) => i.content)]
    .join("\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length >= 50 && !c.brief.includes(l));
  return lines;
}

describe("assessment separation", () => {
  it("public case views contain no evaluator notes or unrevealed evidence", () => {
    for (const c of content.playableCases()) {
      const pub = JSON.stringify(content.toPublicCase(c));
      for (const line of privateLines(c.meta.id)) expect(pub).not.toContain(line);
    }
  });

  it("the Staff Engineer never receives evaluator notes or evidence contents", () => {
    for (const c of content.playableCases()) {
      const s = { mode: "guided", duration: "focused", timed: false, budgeted: false } as any;
      const sys = staffSystem(content, c, s, "objective").map((b) => b.text).join("\n");
      const evaluatorLines = c.private.evaluator.split("\n").filter((l) => l.trim().length >= 60 && !c.private.interviewer.includes(l.trim()) && !c.brief.includes(l.trim()));
      for (const l of evaluatorLines) expect(sys).not.toContain(l.trim());
      for (const item of c.private.evidence.items) {
        const distinctive = item.content.split("\n").filter((l) => l.trim().length >= 60 && !c.private.interviewer.includes(l.trim()) && !c.brief.includes(l.trim()));
        for (const l of distinctive) expect(sys).not.toContain(l.trim());
      }
    }
  });

  it("hidden topics are not shown to the learner", () => {
    const c10 = content.getCase("c10-kb-renewal");
    const pub = content.toPublicCase(c10);
    expect(pub.topics.map((t) => t.id)).not.toContain("index-freshness");
    const recs = recommend(content, emptyJournal(), null);
    const r = recs.find((x) => x.caseId === "c10-kb-renewal")!;
    expect(r.topics.join(" ")).not.toMatch(/freshness/i);
  });
});

describe("scripted end-to-end session", () => {
  let id = "";
  it("creates a session and streams an opening", async () => {
    const s = await svc.create({ caseId: "c11-tenant-rate-limiter", mode: "guided", duration: "focused" }, emit);
    id = s.id;
    const v = await svc.view(id);
    expect(v.transcript[0].role).toBe("staff");
    expect(sink.some((e) => e.type === "delta")).toBe(true);
    expect(sink.some((e) => e.type === "saved")).toBe(true);
  });

  it("reveals evidence through the tool and records it as a supplied fact", async () => {
    await svc.learnerTurn(id, { text: "Could I see the traffic data per plan tier?" }, emit);
    const v = await svc.view(id);
    const ev = v.transcript.find((t) => t.role === "evidence");
    expect(ev).toBeDefined();
    expect(v.state.revealedEvidence.length).toBe(1);
    expect(v.state.knownFacts.some((f) => f.kind === "supplied" && f.origin === "case_data")).toBe(true);
  });

  it("records hints as assistance before the reply", async () => {
    await svc.learnerTurn(id, { text: "", action: "hint" }, emit);
    await svc.learnerTurn(id, { text: "", action: "hint" }, emit);
    const v = await svc.view(id);
    const hints = v.state.assistance.filter((a) => a.kind === "hint");
    expect(hints.map((h) => h.level)).toEqual([1, 2]);
  });

  it("checkpoints in guided mode with one teaching priority", async () => {
    const r = await svc.checkpoint(id);
    expect(r.turn.role).toBe("checkpoint");
    expect(r.turn.text).toContain("priority");
  });

  it("commits a decision and fires a prepared event", async () => {
    await svc.learnerTurn(id, { text: "I'd use a token bucket per tenant in Redis with a local deny cache." }, emit);
    await svc.commitDecision(id, { decision: "Central token bucket per tenant in Redis, local deny cache, fail open with a local fallback limit." }, false, emit);
    const v = await svc.view(id);
    expect(v.state.decisionRecords).toHaveLength(1);
    expect(v.state.firedEvents).toHaveLength(1);
    expect(v.transcript.some((t) => t.role === "event")).toBe(true);
  });

  it("the API history is valid: system messages always follow a user message", async () => {
    const history = await svc.sessions.apiHistory(id);
    expect(history[0].role).toBe("user");
    history.forEach((m, i) => {
      if ((m.role as string) === "system") expect(history[i - 1].role).toBe("user");
    });
  });

  it("ends, reviews and produces a debrief; scripted reviews never change the journal", async () => {
    await svc.end(id);
    await svc.runFinalReview(id);
    const d = await svc.debrief(id);
    expect(d.status).toBe("ready");
    expect(d.review?.findings.length).toBeGreaterThan(0);
    const j = await svc.learner.journal();
    expect(j.appliedReviews).toHaveLength(0);
  });

  it("resumes with full state from disk", async () => {
    const fresh = new SessionService(content, new ScriptedProvider());
    const v = await fresh.view(id);
    expect(v.state.status).toBe("completed");
    expect(v.transcript.length).toBeGreaterThan(5);
  });
});

describe("budgeted investigation", () => {
  it("shows costs before revealing, then charges the budget on confirm", async () => {
    const s = await svc.create({ caseId: "c10-kb-renewal", mode: "debugging", duration: "focused", budgeted: true }, emit);
    await svc.learnerTurn(s.id, { text: "Can I see the quality dashboard?" }, emit);
    let v = await svc.view(s.id);
    expect(v.state.pendingInvestigation).toBeDefined();
    expect(v.pendingProposal!.total).toBeGreaterThan(0);
    expect(v.transcript.some((t) => t.role === "evidence")).toBe(false);
    // the learner-facing state must not carry queued tool results
    expect((v.state.pendingInvestigation as any).otherResults).toBeUndefined();
    await svc.investigation(s.id, true, emit);
    v = await svc.view(s.id);
    expect(v.state.pendingInvestigation).toBeUndefined();
    expect(v.state.budget!.spent).toBe(v.state.revealedEvidence.reduce((n, r) => n + content.evidenceItem(content.getCase("c10-kb-renewal"), r.id)!.cost, 0));
    expect(v.transcript.some((t) => t.role === "evidence")).toBe(true);
  });
});

describe("Repo Dive", () => {
  it("runs declared commands, keeps hidden tests out of the workspace and out of learner payloads", async () => {
    const s = await svc.create({ caseId: "rd01-ferry-queue", mode: "repo_dive", duration: "focused" }, emit);
    const c = content.getCase("rd01-ferry-queue");
    const repro = await svc.repoRun(s.id, "reproduce");
    expect(repro.run.passed).toBe(false);
    const t = await svc.repoRun(s.id, "targeted");
    expect(t.run.output).toBe("");
    expect(t.turn.text).toMatch(/passed, \d+ failed/);
    const v = JSON.stringify(await svc.view(s.id));
    const hiddenName = fs.readdirSync(path.join(c.private.evaluatorTestsDir!, "test", "evaluator"))[0];
    expect(v).not.toContain(hiddenName);
    expect(fs.existsSync(path.join(s.repoDive!.workspacePath, "test", "evaluator"))).toBe(false);
    // the Judge does see the full output
    const st = await svc.sessions.get(s.id);
    expect(st.repoDive!.runs.find((r) => r.step === "targeted")!.output).toContain(hiddenName);
  });
});

describe("review validation and journal", () => {
  const c = content.getCase("c11-tenant-rate-limiter");
  const transcript = [
    { id: "t1", role: "staff", text: "Where would you start?", at: "" },
    { id: "t2", role: "learner", text: "I would estimate 60k req/s at peak across 40 replicas and size Redis for it.", at: "" },
    { id: "t3", role: "staff", text: "And the counter store?", at: "" },
    { id: "t4", role: "learner", text: "Eight replicas should be enough because each handles 1,500 req/s.", at: "" },
  ] as any[];
  const finding = (over: Partial<FinalReview["findings"][0]>) => ({
    id: "f1",
    kind: "gap" as const,
    turn_ids: ["t4"],
    quote: "Eight replicas should be enough",
    info_available: "x",
    topic_id: "capacity-estimation",
    dimension: "quantitative_reasoning" as const,
    label: "developing" as const,
    why: "Did not check the shared Redis limit.",
    improvement: "Bound total Redis ops.",
    assistance: "none" as const,
    confidence: "medium" as const,
    follow_up: "Estimate capacity with a constrained pool.",
    unresolved: false,
    ...over,
  });
  const review = (findings: any[]): FinalReview => ({
    summary: "s",
    completed: true,
    dimensions: [
      { dimension: "quantitative_reasoning", label: "developing", confidence: "medium", note: "" },
      { dimension: "time_allocation", label: "not_observed", confidence: "low", note: "" },
    ],
    findings,
    top_strength_ids: [],
    priority_gap_ids: ["f1", "f2", "f3"],
    stronger_step: { turn_id: "t4", original: "", stronger: "" },
    topic_evidence: [{ topic_id: "capacity-estimation", depth: "apply", state: "practised", evidence_kind: "conversation", independent: true }],
    achievements: [{ achievement_id: "useful-estimate", finding_id: "f1" }, { achievement_id: "made-up", finding_id: "f1" }],
    playbook_suggestion: { principle_hint: "", finding_id: "", independent: true },
    study: { gap_finding_id: "f1", resource_id: "not-a-resource", section: "", why: "", effort: "", follow_up_question: "" },
    next_probe: "",
    campaign_notes: "",
  });

  it("rejects invented quotes, non-learner turns, and unknown resources", () => {
    const r = review([finding({}), finding({ id: "f2", quote: "I never said this at all" }), finding({ id: "f3", turn_ids: ["t3"], quote: "And the counter store" })]);
    const { invalid } = validateReview(r, transcript, content, "guided");
    expect(Object.keys(invalid).sort()).toEqual(["f2", "f3"]);
    expect(r.study.resource_id).toBe("");
    expect(r.priority_gap_ids.length).toBeLessThanOrEqual(2);
    expect(r.achievements.map((a) => a.achievement_id)).toEqual(["useful-estimate"]);
    expect(r.dimensions.map((d) => d.dimension)).not.toContain("time_allocation");
  });

  it("applies a review once, creates a tentative gap, and records improvement later", () => {
    const j = emptyJournal();
    const s = { id: "s_a", startedMode: "guided", firedEvents: [] } as any;
    const r1 = review([finding({})]);
    expect(applyReview(j, { session: s, caseData: c, review: r1, invalidFindingIds: [] }, content).applied).toBe(true);
    expect(applyReview(j, { session: s, caseData: c, review: r1, invalidFindingIds: [] }, content).applied).toBe(false);
    expect(j.gaps).toHaveLength(1);
    expect(j.gaps[0].tentative).toBe(true);
    expect(j.gaps[0].observations).toHaveLength(1);

    const r2 = review([finding({ id: "f1", kind: "strength", label: "demonstrated" })]);
    applyReview(j, { session: { ...s, id: "s_b" }, caseData: c, review: r2, invalidFindingIds: [] }, content);
    expect(j.gaps[0].observations.at(-1)!.result).toBe("improved");
    expect(j.gaps[0].revisitDue).toBeDefined();
  });

  it("assisted demonstrations never count as independent", () => {
    const j = emptyJournal();
    const r = review([]);
    r.topic_evidence = [{ topic_id: "rate-limiting", depth: "analyze", state: "demonstrated", evidence_kind: "conversation", independent: false }];
    applyReview(j, { session: { id: "s_c", startedMode: "guided" } as any, caseData: c, review: r, invalidFindingIds: [] }, content);
    expect(j.topics["rate-limiting"].state).toBe("practised");
    expect(j.topics["rate-limiting"].depth).toBeNull();
  });

  it("a withdrawn challenge corrects the gap", () => {
    const j = emptyJournal();
    applyReview(j, { session: { id: "s_d", startedMode: "guided" } as any, caseData: c, review: review([finding({})]), invalidFindingIds: [] }, content);
    applyChallenge(j, "s_d", "f1", { resolution: "withdrawn", explanation: "ok", revised_finding: null });
    expect(j.gaps[0].closed).toBe(true);
  });
});

describe("recommender", () => {
  it("starts new learners on a guided classic design case", () => {
    const [top] = recommend(content, emptyJournal(), null);
    expect(content.getCase(top.caseId).meta.kind).toBe("design");
    expect(top.mode).toBe("guided");
    expect(top.reason).toMatch(/classic design/);
  });

  it("targets an evidenced gap with a plain-language reason", () => {
    const j = emptyJournal();
    j.sessionsLog.push({ sessionId: "x", caseId: "c11-tenant-rate-limiter", kind: "design", mode: "guided", at: "", summary: "" });
    j.gaps.push({ id: "g", topicId: "token-latency-budgets", dimension: "quantitative_reasoning", description: "d", observations: [{ sessionId: "x", turnIds: ["t4"], findingId: "f", at: "", assisted: false, label: "developing", result: "observed" }], lastSeen: "", nextProbe: "", latestResult: "", tentative: false });
    const recs = recommend(content, j, null);
    const c10 = recs.find((r) => r.caseId === "c10-kb-renewal")!;
    expect(recs[0].caseId).toBe("c10-kb-renewal");
    expect(c10.reason).toMatch(/Token and latency budgets/);
  });
});

describe("HTTP", () => {
  const app = buildApp(svc);
  it("serves home and the public case list without private material", async () => {
    const home = await (await app.request("/api/home")).json();
    expect(home.provider.mode).toBe("scripted");
    const cases = await (await app.request("/api/cases")).text();
    for (const line of privateLines("c10-kb-renewal")) expect(cases).not.toContain(line);
    const res = await app.request("/api/cases/ref01-url-shortener");
    expect(res.status).toBe(404);
  });
});
