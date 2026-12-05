import { Hono, type Context } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { DurationSchema, ModeSchema } from "../shared/content";
import type { LearnerProfile, SseEvent } from "../shared/api";
import type { SessionService } from "./engine/session-service";
import { DECISION_FIELDS } from "./engine/session-service";
import { createCard, homeView, progressView, providerStatus, saveWorkDecision, topicDetail, updateCard, updateQueueItem } from "./engine/views";
import { renderJournal } from "./engine/journal";
import { LlmError } from "./llm/provider";
import { recommend } from "./engine/recommender";

const body = async <T>(c: Context, schema: z.ZodType<T>): Promise<T> => {
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) throw Object.assign(new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")), { status: 400 });
  return parsed.data;
};

/** Runs a coordinator action and streams its events; errors become an error event. */
function sse(c: Context, run: (emit: (e: SseEvent) => void) => Promise<unknown>) {
  return streamSSE(c, async (stream) => {
    const emit = (e: SseEvent) => {
      void stream.writeSSE({ event: e.type, data: JSON.stringify(e) });
    };
    try {
      await run(emit);
    } catch (err) {
      const e = err as Error & { status?: number };
      const retryable = err instanceof LlmError ? err.retryable : !e.status || e.status >= 500;
      emit({ type: "error", message: e.message, retryable });
      if (!e.status) emit({ type: "save_failed", message: "The last step may not have been saved." });
    }
    emit({ type: "done" });
  });
}

export function buildApp(svc: SessionService) {
  const app = new Hono();
  const content = svc.content;

  app.onError((err, c) => {
    const status = (err as { status?: number }).status ?? 500;
    if (status >= 500) console.error(err);
    return c.json({ error: err.message }, status as 400);
  });

  app.get("/api/status", (c) => c.json({ provider: providerStatus(svc.provider.mode), version: "0.1.0", decisionFields: DECISION_FIELDS }));

  app.get("/api/learner", async (c) => c.json(await svc.learner.learner()));
  app.put("/api/learner", async (c) => {
    const b = await body(
      c,
      z.object({
        name: z.string().max(80).default(""),
        goal: z.enum(["interviews", "staff_judgment", "both"]).default("both"),
        preferredDuration: DurationSchema.default("focused"),
        familiarDomains: z.array(z.string()).default([]),
      }),
    );
    const existing = await svc.learner.learner();
    const p: LearnerProfile = { ...b, createdAt: existing?.createdAt ?? new Date().toISOString() };
    await svc.learner.saveLearner(p);
    return c.json(p);
  });

  app.get("/api/home", async (c) => c.json(await homeView(svc)));
  app.get("/api/recommendations", async (c) => {
    const mode = ModeSchema.safeParse(c.req.query("mode"));
    return c.json(recommend(content, await svc.learner.journal(), await svc.learner.learner(), { mode: mode.success ? mode.data : undefined }));
  });

  app.get("/api/cases", (c) => c.json(content.playableCases().map((x) => content.toPublicCase(x))));
  app.get("/api/cases/:id", (c) => {
    const k = content.getCase(c.req.param("id"));
    if (k.meta.calibration_only) throw Object.assign(new Error("Not found"), { status: 404 });
    return c.json(content.toPublicCase(k));
  });
  app.get("/api/topics", (c) => c.json(content.topicMap));
  app.get("/api/topics/:id", async (c) => c.json(await topicDetail(svc, c.req.param("id"))));
  app.get("/api/resources", (c) => c.json([...content.resources.values()]));

  // ── sessions ──
  app.get("/api/sessions", async (c) => {
    const list = await svc.sessions.list();
    return c.json(
      list.map((s) => ({
        id: s.id,
        caseId: s.caseId,
        caseTitle: content.cases.get(s.caseId)?.meta.title ?? s.caseId,
        mode: s.startedMode,
        status: s.status,
        finalReview: s.finalReview,
        createdAt: s.createdAt,
        activeMinutes: Math.round(s.activeMs / 60000),
      })),
    );
  });
  app.post("/api/sessions", async (c) => {
    const b = await body(c, z.object({ caseId: z.string(), mode: ModeSchema, duration: DurationSchema, timed: z.boolean().optional(), budgeted: z.boolean().optional() }));
    return sse(c, (emit) => svc.create(b, emit));
  });
  app.get("/api/sessions/:id", async (c) => c.json(await svc.view(c.req.param("id"))));
  app.post("/api/sessions/:id/turns", async (c) => {
    const b = await body(c, z.object({ text: z.string().max(20000), action: z.enum(["hint", "explain", "none"]).optional(), concept: z.string().max(200).optional() }));
    return sse(c, (emit) => svc.learnerTurn(c.req.param("id"), b, emit));
  });
  app.post("/api/sessions/:id/retry", (c) => sse(c, (emit) => svc.retry(c.req.param("id"), emit)));
  app.post("/api/sessions/:id/investigation", async (c) => {
    const b = await body(c, z.object({ confirm: z.boolean() }));
    return sse(c, (emit) => svc.investigation(c.req.param("id"), b.confirm, emit));
  });
  app.put("/api/sessions/:id/workspace", async (c) => {
    const b = await body(c, z.object({ text: z.string() }));
    await svc.saveWorkspace(c.req.param("id"), b.text);
    return c.json({ ok: true });
  });
  app.post("/api/sessions/:id/facts", async (c) => {
    const b = await body(c, z.object({ kind: z.enum(["assumption", "open_question", "decision", "constraint"]), text: z.string().min(1).max(400) }));
    return c.json(await svc.addFactByLearner(c.req.param("id"), b.kind, b.text));
  });
  app.patch("/api/sessions/:id/facts/:factId", async (c) => {
    const b = await body(c, z.object({ text: z.string().min(1).max(400) }));
    return c.json(await svc.editFact(c.req.param("id"), c.req.param("factId"), b.text));
  });
  app.delete("/api/sessions/:id/facts/:factId", async (c) => c.json(await svc.editFact(c.req.param("id"), c.req.param("factId"), null)));
  app.post("/api/sessions/:id/checkpoint", async (c) => c.json(await svc.checkpoint(c.req.param("id"))));
  app.post("/api/sessions/:id/decision/draft", async (c) => c.json(await svc.draftDecision(c.req.param("id"))));
  app.post("/api/sessions/:id/decision", async (c) => {
    const b = await body(c, z.object({ fields: z.record(z.string(), z.string()), drafted: z.boolean().default(false) }));
    return sse(c, (emit) => svc.commitDecision(c.req.param("id"), b.fields, b.drafted, emit));
  });
  app.post("/api/sessions/:id/mode", async (c) => c.json(await svc.switchToGuided(c.req.param("id"))));
  app.post("/api/sessions/:id/pause", async (c) => c.json(await svc.pause(c.req.param("id"))));
  app.post("/api/sessions/:id/resume", async (c) => c.json(await svc.resume(c.req.param("id"))));
  app.post("/api/sessions/:id/end", async (c) => c.json(await svc.end(c.req.param("id"))));
  app.put("/api/sessions/:id/reflection", async (c) => {
    const b = await body(
      c,
      z.object({
        selfRating: z.enum(["weak", "developing", "solid", "strong"]).optional(),
        differently: z.string().max(4000).optional(),
        wantedToContinue: z.string().max(2000).optional(),
        friction: z.string().max(2000).optional(),
        willApply: z.string().max(2000).optional(),
      }),
    );
    await svc.saveReflection(c.req.param("id"), b);
    return c.json({ ok: true });
  });
  app.get("/api/sessions/:id/debrief", async (c) => c.json(await svc.debrief(c.req.param("id"))));
  app.post("/api/sessions/:id/review/retry", async (c) => {
    await svc.retryReview(c.req.param("id"));
    return c.json({ ok: true });
  });
  app.post("/api/sessions/:id/findings/:fid/challenge", async (c) => {
    const b = await body(c, z.object({ objection: z.string().min(3).max(4000) }));
    return c.json(await svc.challenge(c.req.param("id"), c.req.param("fid"), b.objection));
  });
  app.post("/api/sessions/:id/repo/run", async (c) => {
    const b = await body(c, z.object({ step: z.enum(["setup", "reproduce", "targeted", "regression"]) }));
    return c.json(await svc.repoRun(c.req.param("id"), b.step));
  });
  app.get("/api/sessions/:id/repo/diff", async (c) => c.json(await svc.repoDiff(c.req.param("id"))));

  // ── progress & rewards ──
  app.get("/api/progress", async (c) => c.json(await progressView(svc)));
  app.get("/api/playbook", async (c) => c.json((await svc.learner.journal()).playbook));
  app.post("/api/playbook", async (c) => {
    const b = await body(
      c,
      z.object({
        sessionId: z.string(),
        findingId: z.string(),
        principle: z.string().min(3),
        whenToUse: z.string().default(""),
        limits: z.string().default(""),
        nextQuestion: z.string().default(""),
      }),
    );
    return c.json(await createCard(svc, b));
  });
  app.put("/api/playbook/:id", async (c) => {
    const b = await body(
      c,
      z.object({
        principle: z.string().optional(),
        whenToUse: z.string().optional(),
        limits: z.string().optional(),
        nextQuestion: z.string().optional(),
        revisit: z.enum(["applied", "revised", "not_yet"]).optional(),
      }),
    );
    return c.json(await updateCard(svc, c.req.param("id"), b));
  });
  app.get("/api/resources/queue", async (c) => {
    const j = await svc.learner.journal();
    return c.json(j.resources.map((q) => ({ ...q, resource: content.resources.get(q.resourceId) })));
  });
  app.patch("/api/resources/queue/:id", async (c) => {
    const b = await body(c, z.object({ status: z.enum(["queued", "read", "applied"]).optional(), substitute: z.string().optional() }));
    return c.json(await updateQueueItem(svc, c.req.param("id"), b));
  });
  app.post("/api/resources/queue", async (c) => {
    const b = await body(c, z.object({ sessionId: z.string() }));
    const d = await svc.debrief(b.sessionId);
    if (!d.study?.resource) throw Object.assign(new Error("This debrief has no study recommendation."), { status: 400 });
    const j = await svc.learner.journal();
    return c.json(j.resources.find((q) => q.resourceId === d.study!.resource!.id) ?? null);
  });

  app.get("/api/work-decisions", async (c) => c.json(await svc.learner.workDecisions()));
  app.post("/api/work-decisions", async (c) => c.json(await saveWorkDecision(svc, await c.req.json())));
  app.put("/api/work-decisions/:id", async (c) => c.json(await saveWorkDecision(svc, await c.req.json(), c.req.param("id"))));

  app.get("/api/journal.md", async (c) => {
    c.header("content-type", "text/markdown; charset=utf-8");
    return c.body(renderJournal(await svc.learner.journal(), content));
  });

  return app;
}
