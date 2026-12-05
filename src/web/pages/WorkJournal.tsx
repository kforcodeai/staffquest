import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { WorkDecision } from "../../shared/api";
import { Empty, ErrorBanner, Spinner } from "../components/ui";

const FIELDS: [keyof WorkDecision, string, string][] = [
  ["decision", "Decision *", "e.g. Cap worker concurrency at 8 per pod instead of adding replicas"],
  ["objective", "Customer objective", "Who benefits and how"],
  ["baseline", "Observed baseline", "What you measured before (with links)"],
  ["infoAvailable", "Information available now", ""],
  ["assumptions", "Important assumptions", ""],
  ["alternatives", "Credible alternatives", ""],
  ["chosenAction", "Chosen action", ""],
  ["expectedBenefit", "Expected benefit", ""],
  ["cost", "Delivery / operating cost", ""],
  ["risks", "Important risks", ""],
  ["prediction", "Prediction or success condition *", "A concrete, checkable prediction — written before the outcome"],
  ["howChecked", "How it will be checked", "Metric, dashboard, query"],
];

export function WorkJournalPage() {
  const list = useQuery({ queryKey: ["work"], queryFn: () => api.get<WorkDecision[]>("/api/work-decisions") });
  const [editing, setEditing] = useState<Partial<WorkDecision> | null>(null);
  const [reviewing, setReviewing] = useState<WorkDecision | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <main className="page">
      <h1>Work journal</h1>
      <p className="lede">
        Record a real decision — a PR, capacity change, incident response, migration — with a prediction <em>before</em> the outcome. Later, review what actually happened. The
        original reasoning and the outcome are assessed separately; a changed metric isn't automatic proof the decision caused it.
      </p>
      <button className="btn primary" onClick={() => setEditing({ date: today, reviewDate: "" })}>
        New entry
      </button>
      <div className="stack" style={{ marginTop: 16 }}>
        {list.isLoading ? (
          <Spinner />
        ) : !list.data?.length ? (
          <Empty>No entries yet. Good candidates: worker concurrency, tenant isolation, billing reads, agent execution changes.</Empty>
        ) : (
          list.data.map((w) => {
            const due = !w.outcome && w.reviewDate && w.reviewDate <= today;
            return (
              <div key={w.id} className="card flat">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{w.decision}</div>
                    <div className="small muted">
                      Written {w.date} · review {w.reviewDate || "—"}
                    </div>
                  </div>
                  <span className={`chip ${w.outcome ? "good" : due ? "warn" : ""}`}>{w.outcome ? "Reviewed" : due ? "Review due" : "Prediction recorded"}</span>
                </div>
                <div className="small" style={{ marginTop: 6 }}>
                  <strong>Prediction:</strong> {w.prediction}
                </div>
                {w.outcome && (
                  <div className="small" style={{ marginTop: 6 }}>
                    <strong>Observed ({w.outcome.at.slice(0, 10)}):</strong> {w.outcome.observations}
                    {w.outcome.attributionLimits && <div className="muted">Attribution limits: {w.outcome.attributionLimits}</div>}
                    {w.outcome.learning && <div>Learning: {w.outcome.learning}</div>}
                  </div>
                )}
                <div className="row" style={{ marginTop: 8 }}>
                  {!w.outcome && (
                    <>
                      <button className="btn sm" onClick={() => setEditing(w)}>
                        Edit
                      </button>
                      <button className="btn sm primary" onClick={() => setReviewing(w)}>
                        Review outcome
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      {editing && <EntryForm initial={editing} onClose={() => setEditing(null)} onSaved={() => list.refetch()} />}
      {reviewing && <OutcomeForm entry={reviewing} onClose={() => setReviewing(null)} onSaved={() => list.refetch()} />}
    </main>
  );
}

function EntryForm({ initial, onClose, onSaved }: { initial: Partial<WorkDecision>; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<Partial<WorkDecision>>(initial);
  const [error, setError] = useState<unknown>(null);
  const save = async () => {
    try {
      if (v.id) await api.put(`/api/work-decisions/${v.id}`, v);
      else await api.post("/api/work-decisions", v);
      onSaved();
      onClose();
    } catch (e) {
      setError(e);
    }
  };
  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Work decision" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer stack">
        <h2 style={{ margin: 0 }}>{v.id ? "Edit entry" : "New work decision"}</h2>
        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            Date
            <input className="input" type="date" value={v.date ?? ""} onChange={(e) => setV({ ...v, date: e.target.value })} />
          </label>
          <label className="field" style={{ flex: 1 }}>
            Review on
            <input className="input" type="date" value={v.reviewDate ?? ""} onChange={(e) => setV({ ...v, reviewDate: e.target.value })} />
          </label>
        </div>
        {FIELDS.map(([k, label, ph]) => (
          <label key={k} className="field">
            {label}
            <textarea className="input" rows={2} placeholder={ph} value={(v[k] as string) ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </label>
        ))}
        <ErrorBanner error={error} />
        <div className="row">
          <button className="btn primary" disabled={!v.decision?.trim() || !v.prediction?.trim()} onClick={save}>
            Save
          </button>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function OutcomeForm({ entry, onClose, onSaved }: { entry: WorkDecision; onClose: () => void; onSaved: () => void }) {
  const [o, setO] = useState({ observations: "", links: "", attributionLimits: "", surprises: "", learning: "" });
  const [error, setError] = useState<unknown>(null);
  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Review outcome" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer stack">
        <h2 style={{ margin: 0 }}>Review: {entry.decision}</h2>
        <div className="card flat small">
          <div className="card-title">Original decision ({entry.date})</div>
          <div>
            <strong>Prediction:</strong> {entry.prediction}
          </div>
          {entry.howChecked && (
            <div>
              <strong>Check:</strong> {entry.howChecked}
            </div>
          )}
        </div>
        {(
          [
            ["observations", "What was observed", "Measurements, with links where available. If no useful measurement exists, say so."],
            ["links", "Links to measurements or artifacts", ""],
            ["attributionLimits", "Attribution limits and competing explanations", "What else could explain the change?"],
            ["surprises", "Surprises", ""],
            ["learning", "Change in understanding", ""],
          ] as const
        ).map(([k, label, ph]) => (
          <label key={k} className="field">
            {label}
            <textarea className="input" rows={2} placeholder={ph} value={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.value })} />
          </label>
        ))}
        <ErrorBanner error={error} />
        <div className="row">
          <button
            className="btn primary"
            disabled={!o.observations.trim()}
            onClick={async () => {
              try {
                await api.put(`/api/work-decisions/${entry.id}`, { ...entry, outcome: o });
                onSaved();
                onClose();
              } catch (e) {
                setError(e);
              }
            }}
          >
            Save review
          </button>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
