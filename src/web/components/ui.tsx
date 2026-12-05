import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ReactNode } from "react";
import type { Label } from "../../shared/content";

export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`md ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: (p) => <a {...p} target="_blank" rel="noreferrer" /> }}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

export const Spinner = () => <span className="spinner" aria-hidden />;

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

const LABEL_META: Record<Label, { text: string; icon: string; cls: string }> = {
  demonstrated: { text: "Demonstrated", icon: "✓", cls: "good" },
  developing: { text: "Developing", icon: "△", cls: "warn" },
  needs_correction: { text: "Needs correction", icon: "✕", cls: "bad" },
  not_observed: { text: "Not observed", icon: "○", cls: "" },
};

export function LabelBadge({ label }: { label: Label }) {
  const m = LABEL_META[label];
  return (
    <span className={`chip ${m.cls}`}>
      <span aria-hidden>{m.icon}</span> {m.text}
    </span>
  );
}

export const MODE_LABEL: Record<string, string> = {
  guided: "Guided",
  design_review: "Design review",
  mock: "Mock interview",
  debugging: "Debugging",
  repo_dive: "Repo Dive",
  quick: "Quick question",
};
export const DURATION_LABEL: Record<string, string> = { short: "Short · 10–15 min", focused: "Focused · 25–35 min", full: "Full · 45–60 min" };
export const DURATION_SHORT: Record<string, string> = { short: "~12 min", focused: "~30 min", full: "~50 min" };

export const DIMENSION_LABEL: Record<string, string> = {
  framing: "Framing",
  technical_understanding: "Technical understanding",
  evidence_and_investigation: "Evidence and investigation",
  quantitative_reasoning: "Quantitative reasoning",
  alternatives_and_economics: "Alternatives and economics",
  reliability_and_correctness: "Reliability and correctness",
  decision_and_verification: "Decision and verification",
  communication_and_adaptation: "Communication and adaptation",
  conversation_structure: "Conversation structure",
  leading_ambiguity: "Leading ambiguity",
  time_allocation: "Time allocation",
  depth_selection: "Depth selection",
};

export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null;
  return <div className="banner bad">{(error as Error).message ?? String(error)}</div>;
}
