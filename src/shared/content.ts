/**
 * Content contracts: everything under content/ is validated against these schemas.
 * Public vs private: anything parsed from a case's private/ directory must never be
 * serialized to the learner surface (see server/content/repo.ts → toPublicCase).
 */
import { z } from "zod";

export const MODES = ["guided", "design_review", "mock", "debugging", "repo_dive", "quick"] as const;
export const ModeSchema = z.enum(MODES);
export type Mode = z.infer<typeof ModeSchema>;

export const DURATIONS = ["short", "focused", "full"] as const;
export const DurationSchema = z.enum(DURATIONS);
export type Duration = z.infer<typeof DurationSchema>;

export const DURATION_MINUTES: Record<Duration, { min: number; max: number; target: number }> = {
  short: { min: 10, max: 15, target: 12 },
  focused: { min: 25, max: 35, target: 30 },
  full: { min: 45, max: 60, target: 50 },
};

export const CASE_KINDS = ["design", "decision", "debugging", "repo_dive", "quick"] as const;
export const CaseKindSchema = z.enum(CASE_KINDS);
export type CaseKind = z.infer<typeof CaseKindSchema>;

/** Allocation bucket used by the recommender (plan §1: 70/20/10). */
export const kindBucket = (k: CaseKind): "design" | "debugging" | "concept" =>
  k === "design" || k === "decision" ? "design" : k === "quick" ? "concept" : "debugging";

export const DEPTHS = ["explain", "apply", "analyze", "transfer"] as const;
export const DepthSchema = z.enum(DEPTHS);
export type Depth = z.infer<typeof DepthSchema>;

export const DIMENSIONS = [
  "framing",
  "technical_understanding",
  "evidence_and_investigation",
  "quantitative_reasoning",
  "alternatives_and_economics",
  "reliability_and_correctness",
  "decision_and_verification",
  "communication_and_adaptation",
] as const;
export const INTERVIEW_DIMENSIONS = [
  "conversation_structure",
  "leading_ambiguity",
  "time_allocation",
  "depth_selection",
] as const;
export const ALL_DIMENSIONS = [...DIMENSIONS, ...INTERVIEW_DIMENSIONS] as const;
export const DimensionSchema = z.enum(ALL_DIMENSIONS);
export type Dimension = z.infer<typeof DimensionSchema>;

export const LABELS = ["needs_correction", "developing", "demonstrated", "not_observed"] as const;
export const LabelSchema = z.enum(LABELS);
export type Label = z.infer<typeof LabelSchema>;

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "kebab-case id");

// ───────────────────────── topics.yaml ─────────────────────────
export const TopicSchema = z.object({
  id,
  name: z.string(),
  prerequisites: z.array(id).default([]),
  depth_objectives: z
    .object({ explain: z.string(), apply: z.string(), analyze: z.string(), transfer: z.string() })
    .partial()
    .default({}),
  resources: z.array(id).default([]),
}).strict(); // strict: an unquoted comma in a YAML flow mapping creates a stray key
export const DomainSchema = z.object({
  id,
  name: z.string(),
  example_question: z.string(),
  topics: z.array(TopicSchema).min(1),
});
export const TopicMapSchema = z.object({ version: z.number(), domains: z.array(DomainSchema).min(1) });
export type TopicMap = z.infer<typeof TopicMapSchema>;
export type Topic = z.infer<typeof TopicSchema>;

// ───────────────────────── resources.yaml ─────────────────────────
export const ResourceSchema = z.object({
  id,
  title: z.string(),
  url: z.string().url(),
  need: z.string(),
  suggested_use: z.string(),
  sections: z.array(z.string()).default([]),
  free: z.boolean().default(true),
  checked: z.string(), // ISO date availability was checked
});
export const ResourcesSchema = z.object({ version: z.number(), resources: z.array(ResourceSchema) });
export type Resource = z.infer<typeof ResourceSchema>;

// ───────────────────────── rubric.yaml ─────────────────────────
export const RubricSchema = z.object({
  version: z.number(),
  labels: z.record(LabelSchema, z.string()),
  dimensions: z.array(
    z.object({ id: DimensionSchema, name: z.string(), strong: z.string(), interview_only: z.boolean().default(false) }),
  ),
  finding_requirements: z.array(z.string()),
  principles: z.array(z.string()),
});
export type Rubric = z.infer<typeof RubricSchema>;

// ───────────────────────── achievements.yaml ─────────────────────────
export const AchievementSchema = z.object({ id, name: z.string(), condition: z.string() });
export const AchievementsSchema = z.object({ version: z.number(), achievements: z.array(AchievementSchema) });
export type Achievement = z.infer<typeof AchievementSchema>;

// ───────────────────────── cases/<id>/case.yaml (public metadata) ─────────────────────────
export const StakeholderSchema = z.object({
  name: z.string(),
  role: z.string(),
  priority: z.string(),
});

export const RepoDiveConfigSchema = z.object({
  language: z.string(),
  setup: z.string().describe("command run in the learner workspace"),
  reproduce: z.string().describe("command that shows the reported failure (learner-visible)"),
  targeted: z.string().describe("hidden bug-specific check, run in a temp copy with private/evaluator-tests overlaid"),
  regression: z.string().describe("existing checks that must keep passing"),
  timeout_seconds: z.number().int().positive().default(120),
});

export const CaseMetaSchema = z.object({
  id,
  version: z.number().int().positive(),
  title: z.string(),
  summary: z.string().describe("one learner-facing line for the Home card; no spoilers"),
  kind: CaseKindSchema,
  family: z.string().describe("case family for surface-change rules, e.g. rate-limiter"),
  modes: z.array(ModeSchema).min(1),
  durations: z.array(DurationSchema).min(1),
  topics: z
    .array(
      z.object({
        id,
        depth_target: DepthSchema,
        hidden: z.boolean().default(false).describe("assessed, but not shown to the learner because naming it would hint at the answer"),
      }),
    )
    .min(1),
  primary_dimensions: z.array(DimensionSchema).min(1),
  learning_objectives: z.array(z.string()).min(1),
  stakeholders: z.array(StakeholderSchema).default([]),
  opening_speaker: z.string().default("Staff Engineer"),
  budget: z
    .object({ unit: z.string(), total: z.number().positive(), note: z.string() })
    .optional()
    .describe("present only for cases that support budgeted challenge mode"),
  campaign: z.object({ id, episode: z.number().int().positive() }).optional(),
  repo_dive: RepoDiveConfigSchema.optional(),
  calibration_only: z.boolean().default(false),
  source: z.string().default("fictional").describe("fictional | adapted:<attribution>"),
});
export type CaseMeta = z.infer<typeof CaseMetaSchema>;

// ───────────────────────── cases/<id>/private/evidence.yaml ─────────────────────────
export const EvidenceItemSchema = z.object({
  id,
  title: z.string().describe("learner-facing action label; must not reveal the diagnosis"),
  cost: z.number().nonnegative().default(0),
  origin: z.enum(["case_data", "learner_supplied", "public_account"]).default("case_data"),
  content: z.string().describe("markdown revealed verbatim when requested"),
});
export const EvidenceSchema = z.object({
  items: z.array(EvidenceItemSchema),
  unavailable: z
    .array(z.object({ what: z.string(), reply: z.string() }))
    .default([])
    .describe("things the learner may ask for that do not exist in this case"),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

// ───────────────────────── cases/<id>/private/events.yaml ─────────────────────────
export const CampaignEffectSchema = z.object({
  engineering_time: z.string().optional(),
  operating_cost: z.string().optional(),
  customer_commitments: z.array(z.string()).default([]),
  maintenance: z.array(z.string()).default([]),
  risks: z.array(z.string()).default([]),
});
export const CaseEventSchema = z.object({
  id,
  trigger: z.string().describe("plain-language condition on the learner's committed decision"),
  speaker: z.string(),
  script: z.string().describe("what is presented to the learner (markdown)"),
  tests: z.string().describe("which assumption this event tests (evaluator-facing)"),
  campaign_effects: CampaignEffectSchema.optional(),
});
export const EventsSchema = z.object({
  default_event: id.optional().describe("event used when a decision fits no specific trigger; omit to leave outcome pending"),
  events: z.array(CaseEventSchema),
});
export type CaseEvent = z.infer<typeof CaseEventSchema>;

// ───────────────────────── calibration ─────────────────────────
export const CalibrationExpectationSchema = z.object({
  id,
  description: z.string(),
  transcript: z.string().describe("file name under transcripts/"),
  mode: ModeSchema,
  assistance: z
    .array(z.object({ turn: z.string(), kind: z.enum(["hint", "explanation", "summary", "coaching"]), level: z.number().optional() }))
    .default([]),
  expect: z.object({
    must_flag: z
      .array(z.object({ dimension: DimensionSchema, labels: z.array(LabelSchema), turn: z.string().optional(), about: z.string() }))
      .default([]),
    must_accept: z.array(z.object({ dimension: DimensionSchema, about: z.string() })).default([]),
    must_mark_assisted_turns: z.array(z.string()).default([]),
    must_leave_unresolved_or_not_observed: z.array(DimensionSchema).default([]),
  }),
});
export const CalibrationSetSchema = z.object({
  case_id: id,
  written_before_running: z.literal(true),
  checks: z.array(CalibrationExpectationSchema).min(5),
});
