/**
 * SessionService — the session coordinator (plan §3, system design §3). Loads cases,
 * routes learner messages to the Staff Engineer, executes its tools, keeps known facts,
 * budgets and campaign state, invokes the Judge privately, validates and applies reviews,
 * and saves after every step.
 */
import crypto from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { MODELS } from "../config";
import type { Duration, Mode } from "../../shared/content";
import type {
  CommandRun,
  DebriefView,
  DecisionRecord,
  Fact,
  Phase,
  Reflection,
  SessionState,
  SessionView,
  SseEvent,
  Turn,
} from "../../shared/api";
import {
  BranchSelectionSchema,
  CheckpointReviewSchema,
  DecisionDraftSchema,
  FinalReviewSchema,
  ReReviewSchema,
  type FinalReview,
} from "../../shared/review";
import type { ContentRepo, LoadedCase } from "../content/repo";
import { LlmError, type ApiBlock, type ApiMessage, type LlmProvider } from "../llm/provider";
import { SessionStore, sessionLock, type StoredFinalReview } from "../store/sessions";
import { LearnerStore } from "../store/learner";
import { newId } from "../store/fs";
import { SESSION_START, STAFF_TOOLS, judgeInput, renderTranscript, scriptedCheckpoint, scriptedFinalReview, staffSystem } from "../agents/context";
import { checkFinding, validateReview } from "./review-validator";
import { applyChallenge, applyReview, renderJournal, type CampaignEffects } from "./journal";
import { recommend } from "./recommender";
import { initWorkspace, learnerRunText, patchStat, patchText, runStep, workspacePath, type RepoStep } from "./repodive";

type Emit = (e: SseEvent) => void;
const MAX_TOOL_ITERATIONS = 6;
const IDLE_CAP_MS = 5 * 60 * 1000;

export const DECISION_FIELDS: { key: string; label: string; debugOnly?: boolean }[] = [
  { key: "objective", label: "Objective" },
  { key: "facts_assumptions", label: "Relevant facts and assumptions" },
  { key: "decision", label: "Proposed design or decision" },
  { key: "key_calculation", label: "Key calculation" },
  { key: "tradeoffs", label: "Trade-offs and alternatives" },
  { key: "failure_handling", label: "Failure handling" },
  { key: "verification", label: "Verification and revisit trigger" },
  { key: "observations", label: "Observations", debugOnly: true },
  { key: "hypotheses", label: "Hypotheses", debugOnly: true },
  { key: "mitigation", label: "Mitigation or fix", debugOnly: true },
  { key: "confidence", label: "Confidence in the diagnosis", debugOnly: true },
];

const hash = (s: string) => crypto.createHash("sha1").update(s).digest("hex");
const nowIso = () => new Date().toISOString();

function textOf(content: ApiBlock[]) {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

function detectSpeaker(text: string, c: LoadedCase): string {
  const m = /^\*\*([^*:(]+?)(?:\s*\(([^)]+)\))?:\*\*/.exec(text.trim());
  if (m) {
    const name = m[1].trim();
    const sh = c.meta.stakeholders.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (sh) return `${sh.name} · ${sh.role}`;
  }
  return "Staff Engineer";
}

export function decisionMarkdown(r: DecisionRecord | undefined, caseTitle: string): string {
  if (!r) return `# Decision record — ${caseTitle}\n\n_No decision committed._\n`;
  const lines = [`# Decision record — ${caseTitle}`, "", `_Committed ${r.at.slice(0, 16).replace("T", " ")} (v${r.version}${r.drafted ? ", drafted from your words" : ""})_`, ""];
  for (const f of DECISION_FIELDS) {
    const v = r.fields[f.key]?.trim();
    if (v) lines.push(`## ${f.label}`, "", v, "");
  }
  return lines.join("\n");
}

export class SessionService {
  readonly sessions = new SessionStore();
  readonly learner = new LearnerStore();
  /** In-flight final reviews: concurrent callers share one Judge run. */
  private reviewing = new Map<string, Promise<void>>();

  constructor(
    public content: ContentRepo,
    public provider: LlmProvider,
  ) {}

  // ───────────────────────── creation and views ─────────────────────────

  async create(input: { caseId: string; mode: Mode; duration: Duration; timed?: boolean; budgeted?: boolean }, emit: Emit): Promise<SessionState> {
    const c = this.content.getCase(input.caseId);
    if (!c.meta.modes.includes(input.mode)) throw Object.assign(new Error(`Mode ${input.mode} not supported by this case`), { status: 400 });
    const duration = c.meta.durations.includes(input.duration) ? input.duration : c.meta.durations[0];
    const budgeted = !!input.budgeted && !!c.meta.budget && input.mode !== "guided";
    const debug = c.meta.kind === "debugging" || c.meta.kind === "repo_dive" || input.mode === "debugging";
    const s: SessionState = {
      id: newId("s"),
      caseId: c.meta.id,
      caseVersion: c.meta.version,
      rubricVersion: this.content.rubric.version,
      mode: input.mode,
      startedMode: input.mode,
      duration,
      timed: !!input.timed && input.mode === "mock",
      budgeted,
      status: "active",
      phase: debug ? "frame" : "frame",
      createdAt: nowIso(),
      updatedAt: nowIso(),
      activeMs: 0,
      lastResumedAt: nowIso(),
      budget: budgeted ? { unit: c.meta.budget!.unit, total: c.meta.budget!.total, spent: 0 } : undefined,
      knownFacts: [],
      revealedEvidence: [],
      assistance: [],
      firedEvents: [],
      decisionRecords: [],
      checkpoints: 0,
      finalReview: "none",
      nextTurn: 1,
      hintLevel: 0,
      pendingNotes: [],
    };
    if (c.meta.kind === "repo_dive") {
      const ws = await initWorkspace(s.id, c);
      s.repoDive = { workspacePath: ws, milestones: { setup: false, reproduced: false, investigated: false, patched: false, verified: false }, runs: [] };
    }
    await sessionLock.run(s.id, async () => {
      await this.sessions.save(s);
      await this.sessions.saveWorkspace(s.id, "");
      await this.sessions.appendApi(s.id, { role: "user", content: SESSION_START(c) });
      emit({ type: "state", state: this.clientState(s) });
      await this.runStaff(s, c, emit);
      await this.sessions.save(s);
      emit({ type: "saved" });
    });
    return s;
  }

  clientState(s: SessionState): SessionState {
    const { pendingNotes, workspaceSentHash, ...rest } = s;
    const out = { ...rest } as SessionState;
    if (out.pendingInvestigation) out.pendingInvestigation = { ...out.pendingInvestigation, otherResults: undefined };
    // Hidden evaluator output (test names, assertions) is for the Judge only.
    if (out.repoDive) {
      out.repoDive = {
        ...out.repoDive,
        runs: out.repoDive.runs.map((r) => (r.step === "targeted" ? { ...r, command: "hidden targeted checks", output: "" } : r)),
      };
    }
    return out;
  }

  async view(id: string): Promise<SessionView> {
    const s = await this.sessions.get(id);
    const c = this.content.getCase(s.caseId);
    const transcript = await this.sessions.transcriptResolved(id);
    return {
      state: this.clientState(s),
      case: this.content.toPublicCase(c),
      transcript,
      workspace: await this.sessions.workspace(id),
      // Tentative observations wait for the debrief; only what the checkpoint card showed is returned.
      checkpointReviews: (await this.sessions.checkpoints(id)).map((c) => ({
        ...c,
        review: { reviewed_decision: c.review.reviewed_decision, teaching_priority: s.mode === "guided" ? c.review.teaching_priority : "", observations: [] },
      })),
      pendingProposal: s.pendingInvestigation ? this.proposalView(s, c) : undefined,
    };
  }

  private proposalView(s: SessionState, c: LoadedCase) {
    const p = s.pendingInvestigation!;
    const items = p.evidenceIds.map((eid) => {
      const it = this.content.evidenceItem(c, eid)!;
      return { id: eid, title: it.title, cost: it.cost };
    });
    const remaining = s.budget ? s.budget.total - s.budget.spent : 0;
    return { items, total: p.cost, remainingAfter: remaining - p.cost };
  }

  private touch(s: SessionState) {
    const now = Date.now();
    if (s.status === "active" && s.lastResumedAt) s.activeMs += Math.min(now - new Date(s.lastResumedAt).getTime(), IDLE_CAP_MS);
    s.lastResumedAt = new Date(now).toISOString();
    if (s.status === "paused") s.status = "active";
  }

  private async addTurn(s: SessionState, t: Omit<Turn, "id" | "at">, emit?: Emit): Promise<Turn> {
    const turn: Turn = { ...t, id: `t${s.nextTurn++}`, at: nowIso() };
    await this.sessions.appendTurn(s.id, turn);
    emit?.({ type: "turn", turn });
    return turn;
  }

  private addFact(s: SessionState, f: Omit<Fact, "id">) {
    const fact = { ...f, id: `k${s.knownFacts.length + 1}_${crypto.randomBytes(2).toString("hex")}` };
    s.knownFacts.push(fact);
    return fact;
  }

  private objective(c: LoadedCase, gaps: { topicId: string; nextProbe: string }[]) {
    const topicIds = new Set(c.meta.topics.map((t) => t.id));
    const g = gaps.find((x) => topicIds.has(x.topicId));
    return g ? `Give the learner a natural chance to show ${this.content.topicName(g.topicId)}: ${g.nextProbe}` : c.meta.learning_objectives[0];
  }

  // ───────────────────────── Staff Engineer loop ─────────────────────────

  private async runStaff(s: SessionState, c: LoadedCase, emit: Emit): Promise<void> {
    const journal = await this.learner.journal();
    const system = staffSystem(this.content, c, s, this.objective(c, journal.gaps.filter((g) => !g.closed)));
    const history = await this.sessions.apiHistory(s.id);
    s.lastStaffFailed = false;
    for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
      let out;
      try {
        out = await this.provider.staffCall({
          model: MODELS.staff,
          system,
          messages: history,
          tools: STAFF_TOOLS,
          onText: (text) => emit({ type: "delta", text }),
          scripted: {
            evidenceIds: c.private.evidence.items.map((i) => i.id),
            revealed: s.revealedEvidence.map((r) => r.id),
            stakeholders: c.meta.stakeholders.map((p) => `${p.name} (${p.role})`),
            caseTitle: c.meta.title,
          },
        });
      } catch (err) {
        s.lastStaffFailed = true;
        const e = err instanceof LlmError ? err : new LlmError(String(err), true);
        if (e.kind === "refusal") await this.addTurn(s, { role: "notice", text: "The Staff Engineer couldn't continue that reply. You can retry or rephrase." }, emit);
        emit({ type: "error", message: e.message, retryable: e.retryable });
        return;
      }
      const assistant: ApiMessage = { role: "assistant", content: out.content as Anthropic.Beta.BetaContentBlockParam[] };
      await this.sessions.appendApi(s.id, assistant);
      history.push(assistant);
      const text = textOf(out.content);
      if (text) await this.addTurn(s, { role: "staff", speaker: detectSpeaker(text, c), text }, emit);

      const toolUses = out.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (!toolUses.length) break;

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      let suspended = false;
      for (const tu of toolUses) {
        const r = await this.executeTool(s, c, tu, emit);
        if (r === "suspend") suspended = true;
        else results.push(r);
      }
      if (suspended) {
        s.pendingInvestigation!.otherResults = results;
        emit({ type: "proposal", proposal: this.proposalView(s, c) });
        emit({ type: "state", state: this.clientState(s) });
        return;
      }
      const user: ApiMessage = { role: "user", content: results };
      await this.sessions.appendApi(s.id, user);
      history.push(user);
    }
    emit({ type: "state", state: this.clientState(s) });
  }

  private async executeTool(s: SessionState, c: LoadedCase, tu: Anthropic.Beta.BetaToolUseBlock, emit: Emit): Promise<Anthropic.Beta.BetaToolResultBlockParam | "suspend"> {
    const input = (tu.input ?? {}) as Record<string, unknown>;
    const err = (content: string): Anthropic.Beta.BetaToolResultBlockParam => ({ type: "tool_result", tool_use_id: tu.id, is_error: true, content });
    const ok = (content: string): Anthropic.Beta.BetaToolResultBlockParam => ({ type: "tool_result", tool_use_id: tu.id, content });
    switch (tu.name) {
      case "record_fact": {
        const kind = input.kind as string;
        const text = typeof input.text === "string" ? input.text.trim() : "";
        if (!["assumption", "open_question", "decision", "constraint"].includes(kind) || !text) return err("INVALID_INPUT: kind and text are required");
        const lastLearner = (await this.sessions.transcript(s.id)).filter((t) => t.role === "learner").at(-1);
        this.addFact(s, { kind: kind as Fact["kind"], text: text.slice(0, 400), sourceTurn: lastLearner?.id ?? "", origin: "learner" });
        emit({ type: "state", state: this.clientState(s) });
        return ok("recorded");
      }
      case "set_phase": {
        const phase = input.phase as Phase;
        if (!["frame", "explore", "decide", "adapt", "investigate", "fix", "verify"].includes(phase)) return err("INVALID_INPUT: unknown phase");
        s.phase = phase;
        emit({ type: "state", state: this.clientState(s) });
        return ok("ok");
      }
      case "request_evidence": {
        const ids = Array.isArray(input.evidence_ids) ? (input.evidence_ids as unknown[]).filter((x): x is string => typeof x === "string") : [];
        if (!ids.length) return err("INVALID_INPUT: evidence_ids is required");
        const unknown = ids.filter((i) => !this.content.evidenceItem(c, i));
        if (unknown.length) return err(`Unknown evidence ids: ${unknown.join(", ")}. Use ids from the catalogue.`);
        const already = ids.filter((i) => s.revealedEvidence.some((r) => r.id === i));
        const fresh = [...new Set(ids.filter((i) => !already.includes(i)))];
        if (!fresh.length) return ok(`Already revealed earlier: ${already.map((i) => `${i} (${s.revealedEvidence.find((r) => r.id === i)!.turn})`).join(", ")}. It is in the transcript.`);
        const cost = fresh.reduce((sum, i) => sum + this.content.evidenceItem(c, i)!.cost, 0);
        if (s.budgeted && s.mode !== "guided" && cost > 0) {
          const titles = fresh.map((i) => `- ${this.content.evidenceItem(c, i)!.title} — ${this.content.evidenceItem(c, i)!.cost} ${s.budget!.unit}`).join("\n");
          const turn = await this.addTurn(s, { role: "proposal", text: titles, refs: { evidenceIds: fresh, cost, status: "pending" } }, emit);
          s.pendingInvestigation = { toolUseId: tu.id, evidenceIds: fresh, cost, turn: turn.id };
          return "suspend";
        }
        const body = await this.reveal(s, c, fresh, emit);
        return ok(body + (already.length ? `\n\n(Already revealed earlier: ${already.join(", ")}.)` : ""));
      }
      default:
        return err(`Unknown tool ${tu.name}`);
    }
  }

  private async reveal(s: SessionState, c: LoadedCase, ids: string[], emit: Emit): Promise<string> {
    const parts: string[] = [];
    for (const eid of ids) {
      const item = this.content.evidenceItem(c, eid)!;
      const turn = await this.addTurn(s, { role: "evidence", speaker: item.title, text: item.content, refs: { evidenceIds: [eid], cost: item.cost } }, emit);
      s.revealedEvidence.push({ id: eid, turn: turn.id });
      this.addFact(s, { kind: "supplied", text: item.title, sourceTurn: turn.id, origin: "case_data" });
      parts.push(`EVIDENCE ${eid} — ${item.title} (simulated case data, shown to the learner at ${turn.id})\n\n${item.content}`);
    }
    return parts.join("\n\n---\n\n");
  }

  /** Appends queued coordinator notes as mid-conversation system messages (must follow a user message). */
  private async flushNotes(s: SessionState) {
    if (!s.pendingNotes?.length) return;
    await this.sessions.appendApi(s.id, { role: "system", content: s.pendingNotes.join("\n\n") } as unknown as ApiMessage);
    s.pendingNotes = [];
  }

  private async resolvePendingAsDeclined(s: SessionState, reason: string) {
    const p = s.pendingInvestigation;
    if (!p) return;
    const results = [...((p.otherResults ?? []) as Anthropic.Beta.BetaToolResultBlockParam[]), { type: "tool_result" as const, tool_use_id: p.toolUseId, content: reason }];
    await this.sessions.appendApi(s.id, { role: "user", content: results });
    await this.sessions.appendTurn(s.id, { ...(await this.findTurn(s.id, p.turn))!, refs: { evidenceIds: p.evidenceIds, cost: p.cost, status: "declined" } });
    s.pendingInvestigation = undefined;
  }

  private async findTurn(id: string, turnId: string) {
    return (await this.sessions.transcriptResolved(id)).find((t) => t.id === turnId);
  }

  // ───────────────────────── learner actions ─────────────────────────

  async learnerTurn(id: string, input: { text: string; action?: "hint" | "explain" | "none"; concept?: string }, emit: Emit) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      if (s.status === "completed" || s.status === "reviewing") throw Object.assign(new Error("This session has ended."), { status: 409 });
      const c = this.content.getCase(s.caseId);
      this.touch(s);
      const action = input.action ?? "none";
      const raw = input.text.trim();
      if (!raw && action === "none") throw Object.assign(new Error("Empty message"), { status: 400 });
      if (s.pendingInvestigation) await this.resolvePendingAsDeclined(s, "The learner moved on without running this investigation. Continue with what they said next.");

      let prefix = "";
      let display = raw;
      if (action === "hint") {
        s.hintLevel = Math.min(3, s.hintLevel + 1);
        prefix = `[HINT REQUEST level ${s.hintLevel}] `;
        display = raw || "Could I have a hint?";
      } else if (action === "explain") {
        const concept = (input.concept || raw).slice(0, 200);
        prefix = `[EXPLAIN CONCEPT: ${concept}] `;
        display = raw || `Can you explain ${concept}?`;
      } else {
        s.hintLevel = 0;
      }
      const turn = await this.addTurn(s, { role: "learner", text: display, action, concept: action === "explain" ? input.concept || raw : undefined }, emit);
      if (action === "hint") s.assistance.push({ turn: turn.id, kind: "hint", level: s.hintLevel });
      if (action === "explain") s.assistance.push({ turn: turn.id, kind: "explanation", concept: input.concept || raw });

      const blocks: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: `${prefix}${display}` }];
      const ws = await this.sessions.workspace(id);
      const h = hash(ws);
      if (ws.trim() && h !== s.workspaceSentHash) {
        blocks.push({ type: "text", text: `<learner_workspace updated="true">\n${ws.slice(0, 8000)}\n</learner_workspace>` });
        s.workspaceSentHash = h;
      }
      await this.sessions.appendApi(id, { role: "user", content: blocks });
      await this.flushNotes(s);
      await this.sessions.save(s);
      emit({ type: "saved" });
      await this.runStaff(s, c, emit);
      await this.sessions.save(s);
      emit({ type: "saved" });
    });
  }

  async retry(id: string, emit: Emit) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      const history = await this.sessions.apiHistory(id);
      if (history.at(-1)?.role === "assistant") {
        emit({ type: "done" });
        return;
      }
      await this.runStaff(s, c, emit);
      await this.sessions.save(s);
      emit({ type: "saved" });
    });
  }

  async investigation(id: string, confirm: boolean, emit: Emit) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      const p = s.pendingInvestigation;
      if (!p) throw Object.assign(new Error("No investigation is pending."), { status: 409 });
      this.touch(s);
      const proposal = await this.findTurn(id, p.turn);
      let result: Anthropic.Beta.BetaToolResultBlockParam;
      if (confirm) {
        const body = await this.reveal(s, c, p.evidenceIds, emit);
        s.budget!.spent += p.cost;
        result = { type: "tool_result", tool_use_id: p.toolUseId, content: body };
        if (s.budget!.spent >= s.budget!.total) {
          s.pendingNotes = [
            ...(s.pendingNotes ?? []),
            `Coordinator: the investigation budget is exhausted (${s.budget!.spent}/${s.budget!.total} ${s.budget!.unit}). Ask the learner to make an explicit decision under uncertainty, or offer to switch to guided mode, which keeps their progress.`,
          ];
          await this.addTurn(s, { role: "notice", text: `Investigation budget used: ${s.budget!.spent}/${s.budget!.total} ${s.budget!.unit}. Decide under uncertainty, or switch to guided to keep exploring.` }, emit);
        }
      } else {
        result = { type: "tool_result", tool_use_id: p.toolUseId, content: "The learner declined this investigation after seeing its cost. Continue without it; ask what they want to do instead." };
      }
      if (proposal) {
        const updated = { ...proposal, refs: { ...proposal.refs, status: confirm ? ("confirmed" as const) : ("declined" as const) } };
        await this.sessions.appendTurn(id, updated);
        emit({ type: "turn_update", turn: updated });
      }
      await this.sessions.appendApi(id, { role: "user", content: [...((p.otherResults ?? []) as Anthropic.Beta.BetaToolResultBlockParam[]), result] });
      s.pendingInvestigation = undefined;
      await this.flushNotes(s);
      await this.sessions.save(s);
      emit({ type: "saved" });
      await this.runStaff(s, c, emit);
      await this.sessions.save(s);
      emit({ type: "saved" });
    });
  }

  async saveWorkspace(id: string, text: string) {
    await sessionLock.run(id, () => this.sessions.saveWorkspace(id, text.slice(0, 50000)));
  }

  async editFact(id: string, factId: string, text: string | null) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const f = s.knownFacts.find((x) => x.id === factId);
      if (!f) throw Object.assign(new Error("Fact not found"), { status: 404 });
      if (f.kind === "supplied") throw Object.assign(new Error("Supplied case evidence can't be edited; add an assumption instead."), { status: 400 });
      if (text === null) s.knownFacts = s.knownFacts.filter((x) => x.id !== factId);
      else {
        f.text = text.slice(0, 400);
        f.editedByLearner = true;
      }
      s.pendingNotes = [...(s.pendingNotes ?? []), `Coordinator: the learner corrected their Known facts: ${text === null ? `removed "${f.text}"` : `now reads "${f.text}"`}.`];
      await this.sessions.save(s);
      return this.clientState(s);
    });
  }

  async addFactByLearner(id: string, kind: Fact["kind"], text: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      if (kind === "supplied") throw Object.assign(new Error("Only the case can supply evidence."), { status: 400 });
      const lastLearner = (await this.sessions.transcript(id)).filter((t) => t.role === "learner").at(-1);
      this.addFact(s, { kind, text: text.slice(0, 400), sourceTurn: lastLearner?.id ?? "", origin: "learner", editedByLearner: true });
      s.pendingNotes = [...(s.pendingNotes ?? []), `Coordinator: the learner added to Known facts (${kind}): "${text.slice(0, 400)}".`];
      await this.sessions.save(s);
      return this.clientState(s);
    });
  }

  async switchToGuided(id: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      if (!c.meta.modes.includes("guided")) throw Object.assign(new Error("This case has no guided mode."), { status: 400 });
      if (s.mode === "guided") return this.clientState(s);
      s.mode = "guided";
      s.pendingNotes = [...(s.pendingNotes ?? []), "Coordinator: the learner switched to guided mode. From now on, teach and give progressive hints as guided mode describes; the investigation budget no longer applies."];
      await this.addTurn(s, { role: "notice", text: "Switched to guided mode. Your progress is kept; work from here is recorded as guided." });
      await this.sessions.save(s);
      return this.clientState(s);
    });
  }

  async pause(id: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      this.touch(s);
      if (s.status === "active") s.status = "paused";
      await this.sessions.save(s);
      return this.clientState(s);
    });
  }

  async resume(id: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      if (s.status === "paused") {
        s.status = "active";
        s.lastResumedAt = nowIso();
        await this.sessions.save(s);
      }
      return this.clientState(s);
    });
  }

  // ───────────────────────── checkpoint ─────────────────────────

  async checkpoint(id: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      this.touch(s);
      const transcript = await this.sessions.transcriptResolved(id);
      const { system, user } = judgeInput(
        this.content,
        { state: s, caseData: c, transcript, runs: s.repoDive?.runs },
        `Checkpoint ${s.checkpoints + 1}. The learner asked for a review of their approach so far. Name the decision or approach being reviewed in one sentence. ${
          s.mode === "guided" ? "Give exactly one teaching priority, phrased as a question or nudge that does not hand over the answer." : "This is not guided mode: leave teaching_priority empty."
        } Record up to four tentative observations for the final review. Judge only what has happened so far.`,
      );
      const review = await this.provider.structured({
        purpose: "checkpoint",
        model: MODELS.judge,
        system,
        user,
        schema: CheckpointReviewSchema,
        effort: "medium",
        scripted: () => scriptedCheckpoint(transcript, c),
      });
      if (s.mode !== "guided") review.teaching_priority = "";
      const n = ++s.checkpoints;
      await this.sessions.saveCheckpoint(id, n, review);
      const guided = s.mode === "guided" && review.teaching_priority.trim();
      const turn = await this.addTurn(s, {
        role: "checkpoint",
        text: guided ? `**Reviewed:** ${review.reviewed_decision}\n\n**One priority:** ${review.teaching_priority}` : "Checkpoint saved. Feedback waits for the debrief.",
        refs: { checkpoint: n },
      });
      if (guided) {
        s.assistance.push({ turn: turn.id, kind: "coaching", concept: "checkpoint priority" });
        s.pendingNotes = [...(s.pendingNotes ?? []), `Coordinator: a checkpoint was shown to the learner. Its teaching priority: "${review.teaching_priority}". In your next reply, follow up on it with one focused question if it is still relevant. Don't mention a reviewer.`];
      }
      await this.sessions.save(s);
      return { turn, state: this.clientState(s) };
    });
  }

  // ───────────────────────── decision records ─────────────────────────

  async draftDecision(id: string) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const transcript = await this.sessions.transcriptResolved(id);
      const learnerOnly = transcript.filter((t) => t.role === "learner" || t.role === "decision").map((t) => `[${t.id}] ${t.text}`).join("\n\n");
      const draft = await this.provider.structured({
        purpose: "draft",
        model: MODELS.coordinator,
        system: this.content.prompts.coordinator,
        user: `Draft a decision record from the learner's own statements only.\n\n# Learner statements\n${learnerOnly || "(none)"}\n\n# Learner workspace\n${(await this.sessions.workspace(id)).slice(0, 8000)}`,
        schema: DecisionDraftSchema,
        effort: "low",
        scripted: () => ({
          objective: "",
          facts_assumptions: transcript.filter((t) => t.role === "learner").map((t) => t.text).slice(-2).join("\n"),
          decision: "",
          key_calculation: "",
          tradeoffs: "",
          failure_handling: "",
          verification: "",
          observations: "",
          hypotheses: "",
          mitigation: "",
          confidence: "",
        }),
      });
      const lastLearner = transcript.filter((t) => t.role === "learner").at(-1);
      s.assistance.push({ turn: lastLearner?.id ?? "", kind: "summary", concept: "decision record draft" });
      await this.sessions.save(s);
      return draft;
    });
  }

  async commitDecision(id: string, fields: Record<string, string>, drafted: boolean, emit: Emit) {
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      this.touch(s);
      if (s.pendingInvestigation) await this.resolvePendingAsDeclined(s, "The learner committed a decision instead of running this investigation.");
      const clean: Record<string, string> = {};
      for (const f of DECISION_FIELDS) if (typeof fields[f.key] === "string") clean[f.key] = fields[f.key].slice(0, 4000);
      if (!clean.decision?.trim()) throw Object.assign(new Error("The decision field is required."), { status: 400 });
      const record: DecisionRecord = { version: s.decisionRecords.length + 1, at: nowIso(), turn: `t${s.nextTurn}`, drafted, fields: clean };
      const md = decisionMarkdown(record, c.meta.title);
      await this.addTurn(s, { role: "decision", text: md }, emit);
      s.decisionRecords.push(record);
      this.addFact(s, { kind: "decision", text: clean.decision.slice(0, 400), sourceTurn: record.turn, origin: "learner" });
      s.phase = c.meta.kind === "repo_dive" || c.meta.kind === "debugging" ? "fix" : "decide";

      await this.sessions.appendApi(id, { role: "user", content: `[DECISION COMMITTED] The learner committed this decision record (v${record.version}):\n\n${md}` });

      // Branch selection: one prepared event per session; later commits are revisions.
      const events = c.private.events.events;
      if (events.length && !s.firedEvents.length) {
        const sel = await this.provider.structured({
          purpose: "branch",
          model: MODELS.coordinator,
          system: this.content.prompts.coordinator,
          user: `Select the prepared event for this committed decision.\n\n# Decision record\n${md}\n\n# Prepared events\n${events
            .map((e) => `- id: ${e.id}\n  trigger: ${e.trigger}`)
            .join("\n")}\n\nDefault event: ${c.private.events.default_event ?? "(none — leave empty if nothing fits)"}`,
          schema: BranchSelectionSchema,
          effort: "low",
          scripted: () => ({ event_id: c.private.events.default_event ?? events[0].id, rationale: "scripted" }),
        });
        const ev = events.find((e) => e.id === sel.event_id);
        if (ev) {
          const evTurn = await this.addTurn(s, { role: "event", speaker: ev.speaker, text: ev.script, refs: { eventId: ev.id } }, emit);
          s.firedEvents.push({ eventId: ev.id, turn: evTurn.id });
          s.campaignOutcome = "applied";
          s.phase = c.meta.kind === "repo_dive" ? "verify" : "adapt";
          s.pendingNotes = [
            ...(s.pendingNotes ?? []),
            `Coordinator: a prepared event (prepared event ${ev.id}) has just been shown to the learner verbatim, spoken by ${ev.speaker}:\n\n${ev.script}\n\nContinue in character. Ask how it affects their decision. Do not add facts beyond this event.`,
          ];
        } else {
          if (c.meta.campaign) s.campaignOutcome = "pending";
          s.pendingNotes = [...(s.pendingNotes ?? []), "Coordinator: no prepared consequence matches this decision. Probe its key assumptions and how they would verify it; do not invent consequences or new facts."];
        }
      } else {
        s.pendingNotes = [...(s.pendingNotes ?? []), "Coordinator: the learner committed a revised decision record. Acknowledge the change and probe what evidence prompted it."];
      }
      await this.flushNotes(s);
      await this.sessions.save(s);
      emit({ type: "saved" });
      await this.runStaff(s, c, emit);
      await this.sessions.save(s);
      emit({ type: "saved" });
    });
  }

  // ───────────────────────── Repo Dive ─────────────────────────

  async repoRun(id: string, step: RepoStep) {
    const s0 = await this.sessions.get(id);
    const c = this.content.getCase(s0.caseId);
    if (!c.meta.repo_dive || !s0.repoDive) throw Object.assign(new Error("Not a Repo Dive session"), { status: 400 });
    const run = await runStep(id, c, step); // outside the lock: may take a while
    return sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      this.touch(s);
      s.repoDive!.runs.push(run);
      const m = s.repoDive!.milestones;
      if (step === "setup" && run.passed) m.setup = true;
      if (step === "reproduce" && !run.passed) m.reproduced = true;
      m.patched = !!run.patchStat;
      m.investigated = m.investigated || s.knownFacts.some((f) => f.origin === "learner" && (f.kind === "assumption" || f.kind === "open_question"));
      const last = (st: RepoStep) => [...s.repoDive!.runs].reverse().find((r) => r.step === st);
      const t = last("targeted");
      const r = last("regression");
      m.verified = !!(t?.passed && r?.passed && t.patchStat === r.patchStat && t.patchStat);
      const text = learnerRunText(run);
      const turn = await this.addTurn(s, { role: "run", text, refs: { runId: run.id } });
      this.addFact(s, { kind: "supplied", text: `Ran ${step}: ${run.timedOut ? "timed out" : `exit ${run.exitCode}`}`, sourceTurn: turn.id, origin: "executed" });
      await this.sessions.appendApi(id, { role: "user", content: `[COMMAND RUN by the learner — real execution] ${text}` });
      if (step === "setup" && !run.passed) {
        await this.addTurn(s, { role: "notice", text: "Setup failed. If this looks like an environment problem rather than the case, it isn't counted as your mistake." });
      }
      await this.sessions.save(s);
      return { run: { ...run, output: step === "targeted" ? "" : run.output }, turn, state: this.clientState(s) };
    });
  }

  async repoDiff(id: string) {
    return { stat: patchStat(workspacePath(id)) };
  }

  // ───────────────────────── end, review, debrief ─────────────────────────

  async end(id: string) {
    const s = await sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      this.touch(s);
      if (s.pendingInvestigation) await this.resolvePendingAsDeclined(s, "The session ended.");
      s.status = "reviewing";
      s.phase = "debrief";
      s.finalReview = "pending";
      await this.sessions.save(s);
      return s;
    });
    void this.runFinalReview(id);
    return this.clientState(s);
  }

  runFinalReview(id: string): Promise<void> {
    const inflight = this.reviewing.get(id);
    if (inflight) return inflight;
    const run = this.doFinalReview(id).finally(() => this.reviewing.delete(id));
    this.reviewing.set(id, run);
    return run;
  }

  private async doFinalReview(id: string): Promise<void> {
    {
      const s = await this.sessions.get(id);
      const c = this.content.getCase(s.caseId);
      const transcript = await this.sessions.transcriptResolved(id);
      const checkpoints = (await this.sessions.checkpoints(id)).map((x) => x.review);
      const patch = s.repoDive ? patchText(s.repoDive.workspacePath) : undefined;
      const { system, user } = judgeInput(
        this.content,
        { state: s, caseData: c, transcript, runs: s.repoDive?.runs, patch, checkpoints },
        "Final review of the whole session. Produce the debrief: dimensions, evidence-backed findings, two top strengths, at most two priority gaps, one stronger step, topic evidence, achievements, a Playbook suggestion, one study recommendation, and the next probe.",
      );
      let review: FinalReview;
      try {
        review = await this.provider.structured({
          purpose: "final_review",
          model: MODELS.judge,
          system,
          user,
          schema: FinalReviewSchema,
          effort: "high",
          scripted: () => scriptedFinalReview(transcript, c),
        });
      } catch (err) {
        await sessionLock.run(id, async () => {
          const st = await this.sessions.get(id);
          st.finalReview = "failed";
          st.finalReviewError = (err as Error).message;
          await this.sessions.save(st);
        });
        return;
      }
      const { invalid } = validateReview(review, transcript, this.content, s.mode);
      const stored: StoredFinalReview = {
        review,
        invalidFindingIds: Object.keys(invalid),
        invalidReasons: invalid,
        at: nowIso(),
        caseVersion: c.meta.version,
        rubricVersion: this.content.rubric.version,
        challenges: [],
      };
      await this.sessions.saveFinalReview(id, stored);
      // Scripted reviews are placeholders: never let them change the learning record.
      if (this.provider.mode === "anthropic") {
        const ev = s.firedEvents[0] ? c.private.events.events.find((e) => e.id === s.firedEvents[0].eventId) : undefined;
        const effects: CampaignEffects = {
          engineeringTime: ev?.campaign_effects?.engineering_time ? [ev.campaign_effects.engineering_time] : [],
          operatingCost: ev?.campaign_effects?.operating_cost ? [ev.campaign_effects.operating_cost] : [],
          customerCommitments: ev?.campaign_effects?.customer_commitments ?? [],
          maintenance: ev?.campaign_effects?.maintenance ?? [],
          risks: ev?.campaign_effects?.risks ?? [],
        };
        await this.learner.updateJournal(
          (j) => {
            applyReview(j, { session: s, caseData: c, review, invalidFindingIds: stored.invalidFindingIds, campaign: c.meta.campaign ? { eventId: ev?.id ?? null, effects, outcome: s.campaignOutcome ?? "pending" } : undefined }, this.content);
          },
          (j) => renderJournal(j, this.content),
        );
        stored.appliedAt = nowIso();
        await this.sessions.saveFinalReview(id, stored);
      }
      await sessionLock.run(id, async () => {
        const st = await this.sessions.get(id);
        st.finalReview = "ready";
        st.finalReviewError = undefined;
        st.status = "completed";
        await this.sessions.save(st);
      });
    }
  }

  async retryReview(id: string) {
    await sessionLock.run(id, async () => {
      const s = await this.sessions.get(id);
      if (s.finalReview === "ready") return;
      s.finalReview = "pending";
      s.finalReviewError = undefined;
      await this.sessions.save(s);
    });
    void this.runFinalReview(id);
  }

  async saveReflection(id: string, r: Omit<Reflection, "at">) {
    await this.sessions.saveReflection(id, { ...r, at: nowIso() });
  }

  async debrief(id: string): Promise<DebriefView> {
    const s = await this.sessions.get(id);
    const c = this.content.getCase(s.caseId);
    const stored = await this.sessions.finalReview(id);
    const journal = await this.learner.journal();
    const learnerProfile = await this.learner.learner();
    const recs = recommend(this.content, journal, learnerProfile).filter((r) => r.caseId !== c.meta.id);
    const base: DebriefView = {
      status: s.finalReview,
      error: s.finalReviewError,
      sessionId: id,
      caseTitle: c.meta.title,
      mode: s.startedMode,
      invalidFindingIds: [],
      findingsById: {},
      challenges: [],
      reflection: (await this.sessions.reflection(id)) ?? undefined,
      assistance: s.assistance,
      achievements: [],
      nextRecommendation: recs[0] ?? null,
      decisionRecordMarkdown: decisionMarkdown(s.decisionRecords.at(-1), c.meta.title),
      pendingChecks: [],
    };
    if (!stored) return base;
    const review = stored.review;
    const res = review.study.resource_id ? this.content.resources.get(review.study.resource_id) : undefined;
    const ev = s.firedEvents[0] ? c.private.events.events.find((e) => e.id === s.firedEvents[0].eventId) : undefined;
    const effects = ev?.campaign_effects
      ? [
          ev.campaign_effects.engineering_time && `Engineering time: ${ev.campaign_effects.engineering_time}`,
          ev.campaign_effects.operating_cost && `Operating cost: ${ev.campaign_effects.operating_cost}`,
          ...ev.campaign_effects.customer_commitments.map((x) => `Customer commitment: ${x}`),
          ...ev.campaign_effects.maintenance.map((x) => `Maintenance: ${x}`),
          ...ev.campaign_effects.risks.map((x) => `Risk: ${x}`),
        ].filter((x): x is string => !!x)
      : [];
    const camp = c.meta.campaign ? journal.campaigns[c.meta.campaign.id] : undefined;
    return {
      ...base,
      review,
      invalidFindingIds: stored.invalidFindingIds,
      findingsById: Object.fromEntries(review.findings.map((f) => [f.id, f])),
      challenges: stored.challenges,
      achievements: review.achievements.map((a) => ({ id: a.achievement_id, name: this.content.achievements.get(a.achievement_id)?.name ?? a.achievement_id, findingId: a.finding_id })),
      study: { resource: res ? { id: res.id, title: res.title, url: res.url } : undefined, section: review.study.section, why: review.study.why, effort: review.study.effort, followUpQuestion: review.study.follow_up_question },
      campaignChanges: c.meta.campaign ? { eventId: ev?.id ?? null, effects, outcome: s.campaignOutcome ?? "pending" } : undefined,
      pendingChecks: camp ? camp.checks.filter((x) => !x.met).map((x) => x.label) : [],
    };
  }

  async challenge(id: string, findingId: string, objection: string) {
    const s = await this.sessions.get(id);
    const c = this.content.getCase(s.caseId);
    const stored = await this.sessions.finalReview(id);
    if (!stored) throw Object.assign(new Error("No review to challenge yet."), { status: 409 });
    const finding = stored.review.findings.find((f) => f.id === findingId);
    if (!finding) throw Object.assign(new Error("Finding not found"), { status: 404 });
    const transcript = await this.sessions.transcriptResolved(id);
    const { system, user } = judgeInput(
      this.content,
      { state: s, caseData: c, transcript, runs: s.repoDive?.runs },
      `The learner challenges one finding from your review. Re-examine it against the transcript, the case facts available at the time, and the evaluator notes. Uphold it only if the evidence supports it; revise or withdraw it otherwise. Disagreement alone is not evidence either way.\n\n# Finding under challenge\n${JSON.stringify(finding, null, 2)}\n\n# Learner's objection\n${objection.slice(0, 4000)}`,
    );
    const result = await this.provider.structured({
      purpose: "rereview",
      model: MODELS.judge,
      system,
      user,
      schema: ReReviewSchema,
      effort: "high",
      scripted: () => ({ resolution: "upheld" as const, explanation: "Offline scripted mode: no re-review was performed.", revised_finding: null }),
    });
    if (result.revised_finding) {
      const turns = new Map(transcript.map((t) => [t.id, t]));
      if (checkFinding(result.revised_finding, turns, this.content)) result.revised_finding.unresolved = true;
      result.revised_finding.id = findingId;
    }
    const record = { findingId, objection, at: nowIso(), result };
    await sessionLock.run(id, async () => {
      const latest = (await this.sessions.finalReview(id))!;
      latest.challenges.push(record);
      if (result.resolution === "revised" && result.revised_finding) {
        latest.review.findings = latest.review.findings.map((f) => (f.id === findingId ? result.revised_finding! : f));
      }
      if (result.resolution === "withdrawn") {
        latest.review.priority_gap_ids = latest.review.priority_gap_ids.filter((x) => x !== findingId);
        latest.review.top_strength_ids = latest.review.top_strength_ids.filter((x) => x !== findingId);
      }
      await this.sessions.saveFinalReview(id, latest);
    });
    if (this.provider.mode === "anthropic" && result.resolution !== "upheld") {
      await this.learner.updateJournal(
        (j) => applyChallenge(j, id, findingId, result),
        (j) => renderJournal(j, this.content),
      );
    }
    return record;
  }

  transcriptText(turns: Turn[]) {
    return renderTranscript(turns);
  }

  repoRuns(s: SessionState): CommandRun[] {
    return s.repoDive?.runs ?? [];
  }
}
