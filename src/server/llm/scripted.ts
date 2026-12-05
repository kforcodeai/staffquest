/**
 * Offline provider: deterministic, canned behavior so the whole learning flow can be
 * exercised without credentials (and in tests). It never pretends to assess anything —
 * the UI shows a banner whenever this provider is active.
 */
import type { LlmProvider, StaffCallInput, StaffCallOutput, StructuredInput, ApiBlock } from "./provider";

const EVIDENCE_WORDS = /\b(show|see|look at|logs?|metrics?|dashboard|data|evidence|numbers|trace|sample|can i get|could i get|pull)\b/i;

function lastUserText(messages: StaffCallInput["messages"]): { text: string; role: string; isToolResult: boolean; toolText?: string } {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "assistant") break;
    if (typeof m.content === "string") return { text: m.content, role: m.role, isToolResult: false };
    const blocks = m.content as any[];
    if (blocks.some((b) => b.type === "tool_result")) {
      const toolText = blocks.map((b) => (typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? ""))).join("\n");
      return { text: "", role: m.role, isToolResult: true, toolText };
    }
    const text = blocks
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    if (m.role === "system") return { text, role: "system", isToolResult: false };
    return { text, role: m.role, isToolResult: false };
  }
  return { text: "", role: "user", isToolResult: false };
}

function emitText(text: string, onText: (d: string) => void) {
  for (const chunk of text.match(/.{1,24}(\s|$)/gs) ?? [text]) onText(chunk);
}

let toolCounter = 0;

export class ScriptedProvider implements LlmProvider {
  readonly mode = "scripted" as const;

  async staffCall(input: StaffCallInput & { model: string }): Promise<StaffCallOutput> {
    const { messages, scripted, onText } = input;
    const last = lastUserText(messages);
    const content: ApiBlock[] = [];
    const say = (text: string) => {
      emitText(text, onText);
      content.push({ type: "text", text, citations: null } as ApiBlock);
    };

    if (messages.length === 1) {
      const opener = scripted.stakeholders[0]
        ? `**${scripted.stakeholders[0]}:** Thanks for jumping on this. You've read the brief for *${scripted.caseTitle}*. Before we talk solutions — what would you want to clarify first?`
        : `Let's work through *${scripted.caseTitle}*. You've seen the brief. Where would you like to start — what do you need to clarify before proposing anything?`;
      say(`${opener}\n\n_(Offline scripted mode: replies are canned and nothing is assessed.)_`);
      return { content, stopReason: "end_turn" };
    }
    if (last.isToolResult) {
      say(
        /EVIDENCE/.test(last.toolText ?? "")
          ? "That's the case data you asked for. What does it tell you, and what would you check next?"
          : "Noted — I've added that to the known facts. What follows from it?",
      );
      return { content, stopReason: "end_turn" };
    }
    if (last.role === "system") {
      say(/prepared event/i.test(last.text) ? "How does this change your decision, if at all?" : "Understood. What would you like to do next?");
      return { content, stopReason: "end_turn" };
    }
    const text = last.text;
    if (/^\[HINT REQUEST level (\d)\]/.test(text)) {
      const level = Number(/level (\d)/.exec(text)?.[1] ?? 1);
      say(
        level === 1
          ? "Small nudge: which constraint in the brief would hurt most if you got it wrong?"
          : level === 2
            ? "Look specifically at the shared dependency every request touches. What's its limit?"
            : "Here's the idea: capacity is bounded by the tightest shared resource, not by the number of replicas. Can you explain that back in your own words and apply it here?",
      );
      return { content, stopReason: "end_turn" };
    }
    if (/^\[EXPLAIN CONCEPT:/.test(text)) {
      say("Here's the general mechanism with a small example from a different system… Now, how would that apply to our case?");
      return { content, stopReason: "end_turn" };
    }
    if (/^\[DECISION COMMITTED\]/.test(text)) {
      say("Decision recorded. Walk me through how you'd know within a week whether it's working.");
      return { content, stopReason: "end_turn" };
    }
    const unrevealed = scripted.evidenceIds.filter((id) => !scripted.revealed.includes(id));
    if (EVIDENCE_WORDS.test(text) && unrevealed.length) {
      say("Sure — let me pull that.");
      content.push({
        type: "tool_use",
        id: `toolu_scripted_${++toolCounter}`,
        name: "request_evidence",
        input: { evidence_ids: [unrevealed[0]], rationale: "Learner asked for supporting data." },
        caller: { type: "direct" },
      } as unknown as ApiBlock);
      return { content, stopReason: "tool_use" };
    }
    if (/\bassum/i.test(text)) {
      content.push({
        type: "tool_use",
        id: `toolu_scripted_${++toolCounter}`,
        name: "record_fact",
        input: { kind: "assumption", text: text.slice(0, 140) },
        caller: { type: "direct" },
      } as unknown as ApiBlock);
      return { content, stopReason: "tool_use" };
    }
    say("Okay. What's the mechanism behind that, and what would make it fail?");
    return { content, stopReason: "end_turn" };
  }

  async structured<T>(input: StructuredInput<T>): Promise<T> {
    return input.schema.parse(input.scripted());
  }
}
