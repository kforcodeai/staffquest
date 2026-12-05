/** Learner-safe view models shared by server routes and the web client. */
import type { CaseKind, Depth, Dimension, Duration, Label, Mode } from "./content";
import type { CheckpointReview, FinalReview, Finding, ReReview } from "./review";

export type Phase = "frame" | "explore" | "decide" | "adapt" | "investigate" | "fix" | "verify" | "debrief";
export const DESIGN_PHASES: Phase[] = ["frame", "explore", "decide", "adapt", "debrief"];
export const DEBUG_PHASES: Phase[] = ["frame", "investigate", "fix", "verify", "debrief"];

export type TurnRole = "learner" | "staff" | "evidence" | "event" | "checkpoint" | "notice" | "proposal" | "run" | "decision";

export interface Turn {
  id: string; // t1, t2, ...
  role: TurnRole;
  speaker?: string;
  text: string;
  at: string;
  action?: "hint" | "explain" | "none";
  concept?: string;
  /** evidence/proposal/run/decision payload references */
  refs?: { evidenceIds?: string[]; eventId?: string; cost?: number; status?: "pending" | "confirmed" | "declined"; runId?: string; checkpoint?: number };
  failed?: boolean;
}

export type FactKind = "supplied" | "assumption" | "open_question" | "decision" | "constraint";
export interface Fact {
  id: string;
  kind: FactKind;
  text: string;
  sourceTurn: string;
  origin: "case_data" | "learner" | "executed";
  editedByLearner?: boolean;
}

export interface Assistance {
  turn: string;
  kind: "hint" | "explanation" | "summary" | "coaching";
  level?: number;
  concept?: string;
}

export interface DecisionRecord {
  version: number;
  at: string;
  turn: string;
  drafted: boolean;
  fields: Record<string, string>;
}

export interface CommandRun {
  id: string;
  step: "setup" | "reproduce" | "targeted" | "regression";
  command: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  output: string; // tail
  at: string;
  patchStat: string;
  passed: boolean;
}

export interface RepoDiveState {
  workspacePath: string;
  milestones: { setup: boolean; reproduced: boolean; investigated: boolean; patched: boolean; verified: boolean };
  runs: CommandRun[];
}

export type SessionStatus = "active" | "paused" | "reviewing" | "completed";

export interface SessionState {
  id: string;
  caseId: string;
  caseVersion: number;
  rubricVersion: number;
  mode: Mode;
  /** mode the session started in; switching to guided keeps this for honest records */
  startedMode: Mode;
  duration: Duration;
  timed: boolean;
  budgeted: boolean;
  status: SessionStatus;
  phase: Phase;
  createdAt: string;
  updatedAt: string;
  activeMs: number;
  lastResumedAt: string | null;
  budget?: { unit: string; total: number; spent: number };
  knownFacts: Fact[];
  revealedEvidence: { id: string; turn: string }[];
  assistance: Assistance[];
  firedEvents: { eventId: string; turn: string }[];
  decisionRecords: DecisionRecord[];
  pendingInvestigation?: { toolUseId: string; evidenceIds: string[]; cost: number; turn: string; otherResults?: unknown[] };
  /** coordinator notes queued for the Staff Engineer's next reply (server-only) */
  pendingNotes?: string[];
  workspaceSentHash?: string;
  repoDive?: RepoDiveState;
  campaignOutcome?: "applied" | "pending";
  checkpoints: number;
  finalReview: "none" | "pending" | "ready" | "failed";
  finalReviewError?: string;
  nextTurn: number;
  hintLevel: number;
  lastStaffFailed?: boolean;
}

export interface PublicCaseView {
  id: string;
  version: number;
  title: string;
  summary: string;
  kind: CaseKind;
  family: string;
  modes: Mode[];
  durations: Duration[];
  topics: { id: string; name: string; depth_target: Depth }[];
  learning_objectives: string[];
  stakeholders: { name: string; role: string; priority: string }[];
  budget?: { unit: string; total: number; note: string };
  campaign?: { id: string; episode: number };
  repoDive?: { language: string; setup: string; reproduce: string };
  brief: string;
}

export interface SessionView {
  state: SessionState;
  case: PublicCaseView;
  transcript: Turn[];
  workspace: string;
  checkpointReviews: { n: number; review: CheckpointReview; at: string }[];
  /** proposal titles/costs for a pending investigation (learner-safe) */
  pendingProposal?: { items: { id: string; title: string; cost: number }[]; total: number; remainingAfter: number };
}

export interface Recommendation {
  caseId: string;
  title: string;
  summary: string;
  mode: Mode;
  duration: Duration;
  topics: string[];
  reason: string;
  score: number;
  exposed: boolean;
}

export interface HomeView {
  learner: LearnerProfile | null;
  resume: null | { sessionId: string; caseTitle: string; mode: Mode; activeMinutes: number; lastDecision?: string; nextAction: string };
  recommendation: Recommendation | null;
  alternatives: Recommendation[];
  progress: { recentLearning: string[]; dueRevisits: string[]; nextGap?: string; sessionsCompleted: number };
  campaign: null | { id: string; title: string; episodes: { episode: number; caseId: string; title: string; status: "done" | "active" | "todo" }[]; checksMet: number; checksTotal: number };
  workDecisionsDue: number;
  pendingReviews: { sessionId: string; caseTitle: string }[];
  provider: ProviderStatus;
}

export interface ProviderStatus {
  mode: "anthropic" | "scripted";
  models: { staff: string; judge: string; coordinator: string };
  note: string;
}

export interface LearnerProfile {
  name: string;
  goal: "interviews" | "staff_judgment" | "both";
  preferredDuration: Duration;
  familiarDomains: string[];
  createdAt: string;
}

// ───────── Journal (structured, source of truth) ─────────
export type CoverageState = "unseen" | "introduced" | "practised" | "demonstrated";

export interface TopicProgress {
  state: CoverageState;
  depth: Depth | null;
  evidenceKinds: string[];
  lastIndependent?: { sessionId: string; at: string; depth: Depth };
  sessions: { sessionId: string; at: string; depth: Depth; state: CoverageState; independent: boolean; evidenceKind: string }[];
}

export interface GapObservation {
  sessionId: string;
  turnIds: string[];
  findingId: string;
  at: string;
  assisted: boolean;
  label: Label;
  result: "observed" | "improved" | "retained" | "corrected_by_challenge";
}

export interface Gap {
  id: string;
  topicId: string;
  dimension: Dimension;
  description: string;
  observations: GapObservation[];
  lastSeen: string;
  nextProbe: string;
  latestResult: string;
  resourceId?: string;
  revisitDue?: string;
  tentative: boolean;
  closed?: boolean;
}

export interface Strength {
  id: string;
  topicId: string;
  dimension: Dimension;
  description: string;
  sessionId: string;
  findingId: string;
  at: string;
  independent: boolean;
}

export interface PlaybookCard {
  id: string;
  principle: string;
  whenToUse: string;
  limits: string;
  evidence: { sessionId: string; findingId: string; turnIds: string[] };
  independent: boolean;
  nextQuestion: string;
  createdAt: string;
  nextReview: string;
  revisits: { at: string; sessionId?: string; result: "applied" | "revised" | "not_yet" }[];
}

export interface EarnedAchievement {
  id: string;
  sessionId: string;
  findingId: string;
  at: string;
}

export interface CampaignState {
  id: string;
  episodesDone: number[];
  commitments: {
    engineeringTime: string[];
    operatingCost: string[];
    customerCommitments: string[];
    maintenance: string[];
    risks: string[];
  };
  history: { sessionId: string; eventId: string | null; at: string; note: string }[];
  checks: { id: string; label: string; met: boolean; evidence?: string }[];
}

export interface QueueItem {
  id: string;
  resourceId: string;
  section: string;
  why: string;
  gapId?: string;
  effort: string;
  followUpQuestion: string;
  status: "queued" | "read" | "applied";
  addedAt: string;
  substitute?: string;
}

export interface Journal {
  version: number;
  topics: Record<string, TopicProgress>;
  gaps: Gap[];
  strengths: Strength[];
  playbook: PlaybookCard[];
  achievements: EarnedAchievement[];
  campaigns: Record<string, CampaignState>;
  resources: QueueItem[];
  exposure: Record<string, { seen: boolean; answerSeen: boolean; sessions: string[] }>;
  appliedReviews: string[];
  sessionsLog: { sessionId: string; caseId: string; kind: CaseKind; mode: Mode; at: string; summary: string }[];
}

// ───────── Debrief ─────────
export interface ChallengeRecord {
  findingId: string;
  objection: string;
  at: string;
  result: ReReview;
}

export interface DebriefView {
  status: SessionState["finalReview"];
  error?: string;
  sessionId: string;
  caseTitle: string;
  mode: Mode;
  review?: FinalReview;
  invalidFindingIds: string[];
  findingsById: Record<string, Finding>;
  challenges: ChallengeRecord[];
  reflection?: Reflection;
  assistance: Assistance[];
  achievements: { id: string; name: string; findingId: string }[];
  study?: { resource?: { id: string; title: string; url: string }; section: string; why: string; effort: string; followUpQuestion: string };
  nextRecommendation: Recommendation | null;
  campaignChanges?: { eventId: string | null; effects: string[]; outcome: "applied" | "pending" };
  decisionRecordMarkdown: string;
  pendingChecks: string[];
}

export interface Reflection {
  selfRating?: "weak" | "developing" | "solid" | "strong";
  differently?: string;
  wantedToContinue?: string;
  friction?: string;
  willApply?: string;
  at: string;
}

export interface WorkDecision {
  id: string;
  createdAt: string;
  date: string;
  decision: string;
  objective: string;
  baseline: string;
  infoAvailable: string;
  assumptions: string;
  alternatives: string;
  chosenAction: string;
  expectedBenefit: string;
  cost: string;
  risks: string;
  prediction: string;
  howChecked: string;
  reviewDate: string;
  outcome?: { at: string; observations: string; links: string; attributionLimits: string; surprises: string; learning: string };
}

export interface ProgressView {
  domains: {
    id: string;
    name: string;
    topics: { id: string; name: string; state: CoverageState; depth: Depth | null; hasGap: boolean; due: boolean }[];
  }[];
  gaps: (Gap & { topicName: string })[];
  achievements: { id: string; name: string; condition: string; earned?: EarnedAchievement }[];
  campaigns: (CampaignState & { title: string })[];
  repoDives: { sessionId: string; caseTitle: string; milestones: RepoDiveState["milestones"]; at: string }[];
  allocation: { design: number; debugging: number; concept: number };
}

export type SseEvent =
  | { type: "delta"; text: string }
  | { type: "turn"; turn: Turn }
  | { type: "turn_update"; turn: Turn }
  | { type: "state"; state: SessionState }
  | { type: "proposal"; proposal: NonNullable<SessionView["pendingProposal"]> }
  | { type: "saved" }
  | { type: "save_failed"; message: string }
  | { type: "error"; message: string; retryable: boolean }
  | { type: "done" };
