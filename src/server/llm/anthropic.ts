import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { LlmError, type LlmProvider, type StaffCallInput, type StaffCallOutput, type StructuredInput } from "./provider";

/**
 * Server-side refusal fallback ("default" routes by refusal category). Enabled by default;
 * remove these two fields to opt out.
 */
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };

function toLlmError(err: unknown): LlmError {
  if (err instanceof LlmError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new LlmError("Model credentials were rejected. Check ANTHROPIC_API_KEY.", false);
  if (err instanceof Anthropic.PermissionDeniedError) return new LlmError("This credential cannot use the configured model.", false);
  if (err instanceof Anthropic.NotFoundError) return new LlmError("The configured model was not found.", false);
  if (err instanceof Anthropic.BadRequestError) return new LlmError(`Model request rejected: ${err.message}`, false);
  if (err instanceof Anthropic.RateLimitError) return new LlmError("Rate limited by the model API — try again shortly.", true);
  if (err instanceof Anthropic.APIConnectionError) return new LlmError("Could not reach the model API.", true);
  if (err instanceof Anthropic.APIError) return new LlmError(`Model API error ${err.status ?? ""}: ${err.message}`, true);
  return new LlmError((err as Error)?.message ?? String(err), true);
}

/**
 * After a mid-output fallback, blocks of the declined partial that precede the last
 * `fallback` block must not be echoed back (thinking, redacted_thinking, tool_use,
 * unknown internal types). Text blocks and everything after the boundary echo normally.
 */
export function sanitizeForReplay(content: Anthropic.Beta.BetaContentBlock[]): Anthropic.Beta.BetaContentBlock[] {
  let boundary = -1;
  content.forEach((b, i) => {
    if ((b as { type: string }).type === "fallback") boundary = i;
  });
  if (boundary < 0) return content;
  return content.filter((b, i) => {
    if (i >= boundary) return true;
    const t = (b as { type: string }).type;
    return t === "text";
  });
}

export class AnthropicProvider implements LlmProvider {
  readonly mode = "anthropic" as const;
  private client = new Anthropic();

  async staffCall(input: StaffCallInput & { model: string }): Promise<StaffCallOutput> {
    try {
      const stream = this.client.beta.messages.stream(
        {
          model: input.model,
          max_tokens: 16000,
          system: input.system,
          messages: input.messages,
          tools: input.tools,
          thinking: { type: "adaptive" },
          output_config: { effort: "medium" },
          ...FALLBACK,
        },
        { signal: input.signal },
      );
      stream.on("text", (delta) => input.onText(delta));
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") {
        throw new LlmError("The Staff Engineer could not continue that reply.", true, "refusal");
      }
      const hasToolUse = message.content.some((b) => b.type === "tool_use");
      if (message.stop_reason === "max_tokens" && hasToolUse) {
        throw new LlmError("The reply was cut off before a tool call completed.", true, "truncated");
      }
      return { content: sanitizeForReplay(message.content), stopReason: message.stop_reason };
    } catch (err) {
      throw toLlmError(err);
    }
  }

  async structured<T>(input: StructuredInput<T>): Promise<T> {
    try {
      // Streamed so a long, high-effort review never hits an HTTP timeout; the JSON
      // conforms to the schema via structured outputs, and is re-validated with zod.
      const stream = this.client.beta.messages.stream({
        model: input.model,
        max_tokens: 32000,
        system: input.system,
        messages: [{ role: "user", content: input.user }],
        thinking: { type: "adaptive" },
        output_config: { effort: input.effort, format: betaZodOutputFormat(input.schema as any) },
        ...FALLBACK,
      });
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") throw new LlmError("The reviewer declined this request.", true, "refusal");
      if (message.stop_reason === "max_tokens") throw new LlmError("The review was cut off; retry.", true, "truncated");
      const text = message.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new LlmError("The reviewer returned output that was not valid JSON.", true, "invalid_output");
      }
      const parsed = input.schema.safeParse(raw);
      if (!parsed.success) throw new LlmError(`The reviewer output did not match the schema: ${parsed.error.message}`, true, "invalid_output");
      return parsed.data;
    } catch (err) {
      throw toLlmError(err);
    }
  }
}
