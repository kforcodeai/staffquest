/**
 * Judge output contracts. These zod schemas are sent to the model as structured-output
 * formats, so keep them flat and explicit (no unions of objects, no defaults).
 */
import { z } from "zod";
import { ALL_DIMENSIONS, DEPTHS, LABELS } from "./content";

export const ASSISTANCE_KINDS = ["none", "hint", "explanation", "summary", "coaching"] as const;
export const CONFIDENCE = ["low", "medium", "high"] as const;
export const EVIDENCE_KINDS = ["conversation", "code_or_config", "executed", "work_outcome"] as const;

export const FindingSchema = z.object({
  id: z.string().describe("short id, e.g. f1"),
  kind: z.enum(["strength", "gap", "observation"]),
  turn_ids: z.array(z.string()).describe("learner turn ids this finding cites, e.g. [\"t8\"]"),
  quote: z.string().describe("the learner's own words, copied verbatim from a cited turn (a short span)"),
  info_available: z.string().describe("what the learner knew at that point"),
  topic_id: z.string().describe("assessed concept: a topic id from the topic list"),
  dimension: z.enum(ALL_DIMENSIONS),
  label: z.enum(LABELS),
  why: z.string(),
  improvement: z.string().describe("a concrete stronger step or a question that would resolve the uncertainty"),
  assistance: z.enum(ASSISTANCE_KINDS),
  confidence: z.enum(CONFIDENCE),
  follow_up: z.string(),
  unresolved: z.boolean().describe("true when the evidence is ambiguous or the case itself may be flawed"),
});
export type Finding = z.infer<typeof FindingSchema>;

export const CheckpointReviewSchema = z.object({
  reviewed_decision: z.string().describe("one sentence naming the decision or approach being reviewed"),
  teaching_priority: z
    .string()
    .describe("guided mode: the single most useful thing to address next, phrased as a question or nudge; empty string if none"),
  observations: z.array(FindingSchema).describe("0-4 tentative findings; saved for the final review"),
});
export type CheckpointReview = z.infer<typeof CheckpointReviewSchema>;

export const FinalReviewSchema = z.object({
  summary: z.string().describe("one or two sentence result in plain language"),
  completed: z.boolean().describe("true if a substantive attempt and decision were made"),
  dimensions: z.array(
    z.object({
      dimension: z.enum(ALL_DIMENSIONS),
      label: z.enum(LABELS),
      confidence: z.enum(CONFIDENCE),
      note: z.string(),
    }),
  ),
  findings: z.array(FindingSchema),
  top_strength_ids: z.array(z.string()).describe("ids of the two most useful strengths"),
  priority_gap_ids: z.array(z.string()).describe("ids of at most two prioritized gaps"),
  stronger_step: z.object({
    turn_id: z.string(),
    original: z.string().describe("the learner's words"),
    stronger: z.string().describe("what a stronger step would have said or done"),
  }),
  topic_evidence: z.array(
    z.object({
      topic_id: z.string(),
      depth: z.enum(DEPTHS),
      state: z.enum(["introduced", "practised", "demonstrated"]),
      evidence_kind: z.enum(EVIDENCE_KINDS),
      independent: z.boolean(),
    }),
  ),
  achievements: z.array(z.object({ achievement_id: z.string(), finding_id: z.string() })),
  playbook_suggestion: z.object({
    principle_hint: z.string().describe("the principle this session evidenced; the learner writes the card in their own words"),
    finding_id: z.string(),
    independent: z.boolean(),
  }),
  study: z.object({
    gap_finding_id: z.string(),
    resource_id: z.string().describe("must be an id from the curated resource list, or empty string"),
    section: z.string(),
    why: z.string(),
    effort: z.string().describe("estimated effort range, e.g. 20-30 min"),
    follow_up_question: z.string(),
  }),
  next_probe: z.string().describe("what a fresh follow-up case should check"),
  campaign_notes: z.string().describe("consequences or risks to carry forward; empty if none"),
});
export type FinalReview = z.infer<typeof FinalReviewSchema>;

export const ReReviewSchema = z.object({
  resolution: z.enum(["upheld", "revised", "withdrawn"]),
  explanation: z.string(),
  revised_finding: FindingSchema.nullable(),
});
export type ReReview = z.infer<typeof ReReviewSchema>;

export const BranchSelectionSchema = z.object({
  event_id: z.string().describe("id of the prepared event whose trigger matches, or empty string if none fits"),
  rationale: z.string(),
});

export const DecisionDraftSchema = z.object({
  objective: z.string(),
  facts_assumptions: z.string(),
  decision: z.string(),
  key_calculation: z.string(),
  tradeoffs: z.string(),
  failure_handling: z.string(),
  verification: z.string(),
  observations: z.string(),
  hypotheses: z.string(),
  mitigation: z.string(),
  confidence: z.string(),
});
