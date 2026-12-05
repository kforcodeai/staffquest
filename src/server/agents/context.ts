/**
 * Builds each role's context (system design §4). This file is where assessment
 * separation is enforced: the Staff Engineer never receives evaluator notes or unrevealed
 * evidence contents; the Judge never receives the self-rating or the learner journal.
 */
import { DURATION_MINUTES, type Mode } from "../../shared/content";
import type { CommandRun, SessionState, Turn } from "../../shared/api";
import type { CheckpointReview, FinalReview, Finding } from "../../shared/review";
import type { ContentRepo, LoadedCase } from "../content/repo";
import type { ApiTool } from "../llm/provider";
import type Anthropic from "@anthropic-ai/sdk";

const MODE_INSTRUCTIONS: Record<Mode, string> = {
  guided:
    "Guided design. The learner attempts the problem; offer explanations and progressive hints when they are stuck or ask. Teach when it helps, then hand the problem back. Use the recovery path: attempt → small hint → focused explanation → teach-back → fresh application.",
  design_review:
    "Design review. The learner presents a proposal; you probe assumptions, costs, failure behavior and verification. Do not teach unless asked; ask one probing question at a time.",
  mock:
    "Mock interview. The learner leads a complete design conversation as in a real interview. You are the interviewer: answer clarifying questions with case facts, let them drive, and push for a meaningful deep dive and failure discussion when the design is viable. Do not teach, coach, or give evaluative feedback during the attempt — that waits for the debrief. If they request a hint, give it briefly (it is recorded).",
  debugging:
    "Debugging case. The learner requests evidence, forms hypotheses, proposes experiments, and chooses a mitigation or fix. Reveal prepared evidence on request; never interpret it for them or name the cause. Recognize timely mitigation and well-founded uncertainty.",
  repo_dive:
    "Repo Dive. You are a teammate who knows this repository only at a high level. The learner works in a real local copy of the repository, runs commands, reads code, and patches it. Command results appear in the conversation as run reports. Discuss their observations and hypotheses; do not write the patch or name the root cause. Encourage reproducing first, testing competing explanations, and verifying with checks.",
  quick: "Quick question. Ask one focused estimate, prediction, or mechanism question, discuss the learner's answer briefly, and wrap up within a few minutes.",
};

export const STAFF_TOOLS: ApiTool[] = [
  {
    name: "request_evidence",
    description:
      "Reveal prepared case evidence the learner asked for. Pass the ids of catalogue items that match the request; expand broad requests into the specific items. Returns the item contents (simulated case data). In a budgeted challenge the learner first confirms the cost.",
    strict: true,
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        evidence_ids: { type: "array", items: { type: "string" }, description: "ids from the evidence catalogue" },
        rationale: { type: "string", description: "one line: which learner request this answers" },
      },
      required: ["evidence_ids", "rationale"],
      additionalProperties: false,
    },
  },
  {
    name: "record_fact",
    description:
      "Record a consequential learner assumption, an established constraint, an open question, or a committed decision in the session's Known facts. Use the learner's own words, briefly.",
    strict: true,
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["assumption", "open_question", "decision", "constraint"] },
        text: { type: "string" },
      },
      required: ["kind", "text"],
      additionalProperties: false,
    },
  },
  {
    name: "set_phase",
    description: "Update the session phase indicator when the conversation clearly moves on.",
    strict: true,
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: { phase: { type: "string", enum: ["frame", "explore", "decide", "adapt", "investigate", "fix", "verify"] } },
      required: ["phase"],
      additionalProperties: false,
    },
  },
];

export function staffSystem(content: ContentRepo, c: LoadedCase, s: SessionState, objective: string): Anthropic.Beta.BetaTextBlockParam[] {
  const minutes = DURATION_MINUTES[s.duration];
  const budget =
    s.budgeted && c.meta.budget
      ? `Investigation budget: ${c.meta.budget.total} ${c.meta.budget.unit} (${c.meta.budget.note}). Costs are shown to the learner before anything is revealed.`
      : "No investigation budget in this session; evidence is revealed on request.";
  const session = [
    "# This session",
    `Mode: ${MODE_INSTRUCTIONS[s.mode]}`,
    `Time budget: about ${minutes.target} minutes (${minutes.min}–${minutes.max}). Scope the problem so the learner can reach a decision in that time.${s.timed ? " This is a timed attempt." : ""}`,
    budget,
    `Session objective (keep in mind; do not announce it): ${objective}`,
    c.meta.stakeholders.length
      ? `Stakeholders you voice: ${c.meta.stakeholders.map((p) => `${p.name} (${p.role}) — ${p.priority}`).join("; ")}. Open the session as ${c.meta.opening_speaker}.`
      : `Open the session as ${c.meta.opening_speaker}.`,
  ].join("\n");
  const catalogue = [
    "# Evidence catalogue (contents are revealed only through request_evidence)",
    ...c.private.evidence.items.map((i) => `- ${i.id} — ${i.title}${s.budgeted ? ` — cost ${i.cost} ${c.meta.budget?.unit ?? ""}` : ""}`),
    "",
    "Not available in this case (answer like this if asked):",
    ...c.private.evidence.unavailable.map((u) => `- ${u.what}: ${u.reply}`),
  ].join("\n");
  return [
    { type: "text", text: content.prompts.staffEngineer },
    { type: "text", text: session },
    { type: "text", text: `# Case brief (the learner has this)\n\n${c.brief}` },
    { type: "text", text: `# Interviewer packet (private to you)\n\n${c.private.interviewer}` },
    { type: "text", text: catalogue, cache_control: { type: "ephemeral" } },
  ];
}

export const SESSION_START = (c: LoadedCase) =>
  `[SESSION START] The learner has read the brief for "${c.meta.title}" and is ready. Open the session.`;

// ───────────────────────── Judge ─────────────────────────

export function renderTranscript(turns: Turn[]): string {
  const lines: string[] = [];
  for (const t of turns) {
    if (t.failed) continue;
    switch (t.role) {
      case "learner": {
        const tag = t.action === "hint" ? " (hint request)" : t.action === "explain" ? ` (asked to explain: ${t.concept ?? ""})` : "";
        lines.push(`[${t.id} learner${tag}]\n${t.text}`);
        break;
      }
      case "staff":
        lines.push(`[${t.id} staff${t.speaker && t.speaker !== "Staff Engineer" ? ` — ${t.speaker}` : ""}]\n${t.text}`);
        break;
      case "evidence":
        lines.push(`[${t.id} evidence revealed: ${t.refs?.evidenceIds?.join(", ")} — ${t.speaker ?? ""} (simulated case data)]\n${t.text}`);
        break;
      case "event":
        lines.push(`[${t.id} prepared event ${t.refs?.eventId ?? ""} — ${t.speaker ?? ""}]\n${t.text}`);
        break;
      case "decision":
        lines.push(`[${t.id} learner committed decision record]\n${t.text}`);
        break;
      case "checkpoint":
        lines.push(`[${t.id} checkpoint ${t.refs?.checkpoint ?? ""} shown to learner]\n${t.text}`);
        break;
      case "proposal":
        lines.push(`[${t.id} investigation proposal — ${t.refs?.status ?? "pending"}]\n${t.text}`);
        break;
      case "run":
        lines.push(`[${t.id} executed command (real run)]\n${t.text}`);
        break;
      case "notice":
        lines.push(`[${t.id} notice] ${t.text}`);
        break;
    }
  }
  return lines.join("\n\n");
}

function lists(content: ContentRepo) {
  const topics = [...content.topics.values()].map((t) => `${t.id}: ${t.name}`).join("\n");
  const resources = [...content.resources.values()].map((r) => `${r.id}: ${r.title} — ${r.need}`).join("\n");
  const achievements = [...content.achievements.values()].map((a) => `${a.id}: ${a.name} — ${a.condition}`).join("\n");
  return `# Topic ids\n${topics}\n\n# Curated resource ids\n${resources}\n\n# Achievement ids\n${achievements}`;
}

function rubricText(content: ContentRepo, mode: Mode) {
  const r = content.rubric;
  const dims = r.dimensions.filter((d) => mode === "mock" || !d.interview_only);
  return [
    `# Rubric v${r.version}`,
    "Labels:",
    ...Object.entries(r.labels).map(([k, v]) => `- ${k}: ${v}`),
    "Dimensions (what a strong step shows):",
    ...dims.map((d) => `- ${d.id} (${d.name}): ${d.strong}`),
    "Every finding must:",
    ...r.finding_requirements.map((x) => `- ${x}`),
    "Principles:",
    ...r.principles.map((x) => `- ${x}`),
  ].join("\n");
}

export interface JudgeMaterials {
  state: SessionState;
  caseData: LoadedCase;
  transcript: Turn[];
  runs?: CommandRun[];
  patch?: string;
  checkpoints?: CheckpointReview[];
}

export function judgeInput(content: ContentRepo, m: JudgeMaterials, task: string) {
  const { state: s, caseData: c } = m;
  const fired = s.firedEvents.map((f) => {
    const ev = c.private.events.events.find((e) => e.id === f.eventId);
    return `- ${f.eventId} at ${f.turn}: tests — ${ev?.tests ?? ""}`;
  });
  const assistance = s.assistance.map((a) => `- ${a.turn}: ${a.kind}${a.level ? ` level ${a.level}` : ""}${a.concept ? ` (${a.concept})` : ""}`);
  const records = s.decisionRecords.map(
    (r) => `## Decision record v${r.version} (${r.turn}${r.drafted ? ", drafted from the learner's words then confirmed" : ""})\n${Object.entries(r.fields)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => `- ${k}: ${v}`)
      .join("\n")}`,
  );
  const runs = (m.runs ?? []).map((r) => `- ${r.step} \`${r.command}\` exit=${r.exitCode}${r.timedOut ? " (timed out)" : ""} at ${r.at}; patch: ${r.patchStat || "none"}\n\`\`\`\n${r.output.slice(-3000)}\n\`\`\``);
  const timing = `Active time: ${Math.round(s.activeMs / 60000)} min of a ${s.duration} session (${DURATION_MINUTES[s.duration].target} min target).${s.timed ? " Timed attempt." : " Untimed; timing is approximate."}`;
  const user = [
    `# Task\n${task}`,
    `# Session\n- Mode: ${s.mode}${s.startedMode !== s.mode ? ` (started as ${s.startedMode}; switched to guided)` : ""}\n- ${timing}\n- Budget: ${s.budget ? `${s.budget.spent}/${s.budget.total} ${s.budget.unit} spent` : "none"}\n- Case: ${c.meta.id} v${c.meta.version}`,
    `# Case brief\n${c.brief}`,
    `# Interviewer packet\n${c.private.interviewer}`,
    `# Evaluator notes\n${c.private.evaluator}`,
    `# Prepared events fired\n${fired.join("\n") || "none"}`,
    `# Assistance log\n${assistance.join("\n") || "none"}`,
    `# Transcript\n${renderTranscript(m.transcript)}`,
    records.length ? `# Decision records\n${records.join("\n\n")}` : "# Decision records\nnone committed",
    runs.length ? `# Executed command runs\n${runs.join("\n")}\n\n# Learner patch\n\`\`\`diff\n${m.patch || "(no changes)"}\n\`\`\`` : "",
    m.checkpoints?.length ? `# Checkpoint observations so far (tentative)\n${JSON.stringify(m.checkpoints.map((x) => x.observations))}` : "",
    lists(content),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { system: `${content.prompts.judge}\n\n${rubricText(content, s.mode)}`, user };
}

// ───────────────────────── Scripted (offline) outputs ─────────────────────────

function learnerTurns(turns: Turn[]) {
  return turns.filter((t) => t.role === "learner" && t.text.trim().length >= 8);
}

function scriptedFinding(id: string, kind: Finding["kind"], t: Turn, topicId: string, label: Finding["label"]): Finding {
  return {
    id,
    kind,
    turn_ids: [t.id],
    quote: t.text.trim().split(/\s+/).slice(0, 8).join(" "),
    info_available: "Offline scripted review — no assessment was made.",
    topic_id: topicId,
    dimension: kind === "strength" ? "framing" : "decision_and_verification",
    label,
    why: "Placeholder finding generated in offline scripted mode.",
    improvement: "Connect a model provider to receive a real review.",
    assistance: t.action === "hint" ? "hint" : "none",
    confidence: "low",
    follow_up: "Repeat with a model provider connected.",
    unresolved: true,
  };
}

export function scriptedCheckpoint(turns: Turn[], c: LoadedCase): CheckpointReview {
  const lt = learnerTurns(turns).at(-1);
  return {
    reviewed_decision: lt ? `Your latest approach (${lt.id}).` : "No approach stated yet.",
    teaching_priority: "What would tell you this approach is failing in production?",
    observations: lt ? [scriptedFinding("c1", "observation", lt, c.meta.topics[0].id, "developing")] : [],
  };
}

export function scriptedFinalReview(turns: Turn[], c: LoadedCase): FinalReview {
  const lts = learnerTurns(turns);
  const first = lts[0];
  const last = lts.at(-1);
  const topic = c.meta.topics[0].id;
  const findings: Finding[] = [];
  if (first) findings.push(scriptedFinding("f1", "strength", first, topic, "demonstrated"));
  if (last && last !== first) findings.push(scriptedFinding("f2", "gap", last, topic, "developing"));
  return {
    summary: "Offline scripted mode: this placeholder review is not an assessment. Connect a model provider for real feedback.",
    completed: lts.length > 0,
    dimensions: [
      { dimension: "framing", label: "not_observed", confidence: "low", note: "Scripted mode." },
      { dimension: "decision_and_verification", label: "not_observed", confidence: "low", note: "Scripted mode." },
    ],
    findings,
    top_strength_ids: first ? ["f1"] : [],
    priority_gap_ids: findings.some((f) => f.id === "f2") ? ["f2"] : [],
    stronger_step: { turn_id: last?.id ?? "", original: last?.text.slice(0, 120) ?? "", stronger: "(scripted mode)" },
    topic_evidence: c.meta.topics.map((t) => ({ topic_id: t.id, depth: "explain" as const, state: "introduced" as const, evidence_kind: "conversation" as const, independent: true })),
    achievements: [],
    playbook_suggestion: { principle_hint: "State the assumption your decision depends on most.", finding_id: first ? "f1" : "", independent: true },
    study: {
      gap_finding_id: "f2",
      resource_id: [...c.meta.topics.map((t) => t.id)].map(() => "sre-nalsd")[0] ?? "",
      section: "Basic design",
      why: "Scripted placeholder recommendation.",
      effort: "20–30 min",
      follow_up_question: "What would you measure first to validate your main assumption?",
    },
    next_probe: "Repeat a comparable case with a provider connected.",
    campaign_notes: "",
  };
}
