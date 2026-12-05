import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { SessionView } from "../../shared/api";
import { ErrorBanner, Spinner } from "../components/ui";

type FieldDef = { key: string; label: string; debugOnly?: boolean };
const PLACEHOLDER: Record<string, string> = {
  objective: "What customer or business outcome does this serve?",
  facts_assumptions: "Facts you relied on (with source) and assumptions you made",
  decision: "What you will do — be specific",
  key_calculation: "The estimate that matters most, with units",
  tradeoffs: "Credible alternatives and why you chose this one",
  failure_handling: "What fails, how it's contained, how you recover",
  verification: "How you'll know it worked — and what would make you revisit",
  observations: "What you observed (and how)",
  hypotheses: "Competing explanations and how you tested them",
  mitigation: "Mitigation and/or fix",
  confidence: "How confident are you in the diagnosis, and why",
};

export function DecisionDrawer({ view, onClose, onCommit }: { view: SessionView; onClose: () => void; onCommit: (fields: Record<string, string>, drafted: boolean) => void }) {
  const status = useQuery({ queryKey: ["status"], queryFn: () => api.get<{ decisionFields: FieldDef[] }>("/api/status") });
  const debug = view.case.kind === "debugging" || view.case.kind === "repo_dive" || view.state.mode === "debugging";
  const fields = (status.data?.decisionFields ?? []).filter((f) => debug || !f.debugOnly);
  const last = view.state.decisionRecords.at(-1);
  const [values, setValues] = useState<Record<string, string>>(last?.fields ?? {});
  const [drafted, setDrafted] = useState<Set<string>>(new Set());
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const draft = async () => {
    setDrafting(true);
    setError(null);
    try {
      const d = await api.post<Record<string, string>>(`/api/sessions/${view.state.id}/decision/draft`);
      const filled = new Set(drafted);
      const next = { ...values };
      for (const [k, v] of Object.entries(d)) {
        if (v && !next[k]?.trim()) {
          next[k] = v;
          filled.add(k);
        }
      }
      setValues(next);
      setDrafted(filled);
    } catch (e) {
      setError(e);
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Decision record" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>{last ? `Revise decision (v${last.version + 1})` : "Commit a decision"}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          A short record of what you decided and why. Only “decision” is required. The stakeholders respond to what you commit.
        </p>
        <div className="row">
          <button className="btn sm" onClick={draft} disabled={drafting}>
            {drafting ? <Spinner /> : null} Draft from my conversation
          </button>
          <span className="muted small">Fills empty fields from your own words only — review before committing.</span>
        </div>
        <ErrorBanner error={error} />
        {fields.map((f) => (
          <label key={f.key} className="field">
            <span>
              {f.label}
              {f.key === "decision" && " *"} {drafted.has(f.key) && <span className="chip info">drafted — review</span>}
            </span>
            <textarea
              className="input"
              value={values[f.key] ?? ""}
              placeholder={PLACEHOLDER[f.key]}
              rows={f.key === "decision" ? 4 : 3}
              onChange={(e) => {
                setValues((v) => ({ ...v, [f.key]: e.target.value }));
                setDrafted((d) => {
                  const n = new Set(d);
                  n.delete(f.key);
                  return n;
                });
              }}
            />
          </label>
        ))}
        <div className="row">
          <button className="btn primary" disabled={!values.decision?.trim()} onClick={() => onCommit(values, drafted.size > 0)}>
            Commit decision
          </button>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
