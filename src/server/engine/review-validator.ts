/**
 * Validates a Judge review against the transcript and curated lists before it can touch
 * the learning journal (system design §5.4). Invalid findings are kept, but marked
 * unresolved and never applied.
 */
import type { Turn } from "../../shared/api";
import type { FinalReview, Finding } from "../../shared/review";
import type { ContentRepo } from "../content/repo";

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function checkFinding(f: Finding, turns: Map<string, Turn>, content: ContentRepo): string | null {
  if (!f.turn_ids.length) return "cites no turn";
  for (const id of f.turn_ids) {
    const t = turns.get(id);
    if (!t) return `cites unknown turn ${id}`;
    if (t.role !== "learner" && t.role !== "decision") return `cites ${id}, which is not a learner turn`;
  }
  const quote = norm(f.quote);
  if (quote.length < 4) return "quote is empty";
  const cited = f.turn_ids.map((id) => norm(turns.get(id)!.text)).join(" ");
  // Allow the Judge to elide with "..." between verbatim fragments.
  const fragments = quote.split(/\s*(?:\.\.\.|…)\s*/).filter((x) => x.length >= 4);
  if (!fragments.length || !fragments.every((fr) => cited.includes(fr))) return "quote does not appear in the cited turns";
  if (!content.topics.has(f.topic_id)) return `unknown topic ${f.topic_id}`;
  return null;
}

export function validateReview(review: FinalReview, transcript: Turn[], content: ContentRepo, mode: string) {
  const turns = new Map(transcript.map((t) => [t.id, t]));
  const invalid: Record<string, string> = {};
  const ids = new Set<string>();
  for (const f of review.findings) {
    if (ids.has(f.id)) invalid[f.id] = "duplicate finding id";
    ids.add(f.id);
    const problem = checkFinding(f, turns, content);
    if (problem) invalid[f.id] = problem;
    if (mode !== "mock" && ["conversation_structure", "leading_ambiguity", "time_allocation", "depth_selection"].includes(f.dimension)) {
      invalid[f.id] = "interview-only dimension outside a mock interview";
    }
  }
  // Normalize the review rather than rejecting it wholesale.
  review.priority_gap_ids = review.priority_gap_ids.filter((id) => ids.has(id)).slice(0, 2);
  review.top_strength_ids = review.top_strength_ids.filter((id) => ids.has(id)).slice(0, 2);
  review.achievements = review.achievements.filter(
    (a) => content.achievements.has(a.achievement_id) && ids.has(a.finding_id) && !invalid[a.finding_id],
  );
  review.topic_evidence = review.topic_evidence.filter((t) => content.topics.has(t.topic_id));
  if (review.study.resource_id && !content.resources.has(review.study.resource_id)) review.study.resource_id = "";
  if (mode !== "mock") {
    review.dimensions = review.dimensions.filter(
      (d) => !["conversation_structure", "leading_ambiguity", "time_allocation", "depth_selection"].includes(d.dimension),
    );
  }
  for (const f of review.findings) if (invalid[f.id]) f.unresolved = true;
  return { invalid };
}
