import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";

export type ApiMessage = Anthropic.Beta.BetaMessageParam;
export type ApiTool = Anthropic.Beta.BetaTool;
export type ApiBlock = Anthropic.Beta.BetaContentBlock;
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface StaffCallInput {
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: ApiMessage[];
  tools: ApiTool[];
  onText: (delta: string) => void;
  signal?: AbortSignal;
  /** Only used by the scripted provider to produce plausible offline behavior. */
  scripted: { evidenceIds: string[]; revealed: string[]; stakeholders: string[]; caseTitle: string };
}

export interface StaffCallOutput {
  /** Assistant content blocks exactly as returned, for append-only replay. */
  content: ApiBlock[];
  stopReason: string | null;
}

export interface StructuredInput<T> {
  purpose: "checkpoint" | "final_review" | "rereview" | "branch" | "draft";
  model: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  effort: Effort;
  /** Canned output for offline scripted mode. */
  scripted: () => T;
}

export interface LlmProvider {
  readonly mode: "anthropic" | "scripted";
  staffCall(input: StaffCallInput & { model: string }): Promise<StaffCallOutput>;
  structured<T>(input: StructuredInput<T>): Promise<T>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    public retryable: boolean,
    public kind: "api" | "refusal" | "truncated" | "invalid_output" = "api",
  ) {
    super(message);
  }
}
