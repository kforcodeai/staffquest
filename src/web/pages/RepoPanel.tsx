import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { SessionView } from "../../shared/api";
import { ErrorBanner, Spinner } from "../components/ui";

type Step = "setup" | "reproduce" | "targeted" | "regression";

export function RepoPanel({ view, onUpdated }: { view: SessionView; onUpdated: () => void }) {
  const rd = view.state.repoDive!;
  const [running, setRunning] = useState<Step | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [copied, setCopied] = useState(false);
  const diff = useQuery({
    queryKey: ["diff", view.state.id, rd.runs.length],
    queryFn: () => api.get<{ stat: string }>(`/api/sessions/${view.state.id}/repo/diff`),
    refetchInterval: 15000,
  });

  const run = async (step: Step) => {
    setRunning(step);
    setError(null);
    try {
      await api.post(`/api/sessions/${view.state.id}/repo/run`, { step });
      onUpdated();
      diff.refetch();
    } catch (e) {
      setError(e);
    } finally {
      setRunning(null);
    }
  };
  const ms = rd.milestones;
  const milestones: [keyof typeof ms, string][] = [
    ["setup", "① Setup"],
    ["reproduced", "② Reproduce"],
    ["investigated", "③ Investigate"],
    ["patched", "④ Patch"],
    ["verified", "⑤ Verify"],
  ];
  const btn = (step: Step, label: string, primary = false) => (
    <button className={`btn sm ${primary ? "primary" : ""}`} disabled={!!running} onClick={() => run(step)}>
      {running === step ? <Spinner /> : null} {label}
    </button>
  );
  const lastOf = (s: Step) => [...rd.runs].reverse().find((r) => r.step === s);

  return (
    <div className="stack">
      <div className="milestones" aria-label="Milestones">
        {milestones.map(([k, l]) => (
          <span key={k} className={`ms ${ms[k] ? "done" : ""}`}>
            {ms[k] ? "✓ " : ""}
            {l}
          </span>
        ))}
      </div>
      <div>
        <div className="card-title">Workspace</div>
        <div className="row" style={{ gap: 6 }}>
          <code className="mono" style={{ wordBreak: "break-all", flex: 1 }}>
            {rd.workspacePath}
          </code>
          <button
            className="btn sm"
            onClick={() => {
              navigator.clipboard?.writeText(rd.workspacePath).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? "Copied" : "Copy path"}
          </button>
        </div>
        <p className="muted small">Open this folder in your editor and terminal. Explore, add logging, run anything you like — StaffQuest only runs the commands below.</p>
      </div>
      <div>
        <div className="card-title">Commands</div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="row">
            {btn("setup", "Run setup")} <code className="mono small">{view.case.repoDive?.setup}</code>
          </div>
          <div className="row">
            {btn("reproduce", "Run reproduction")} <code className="mono small">{view.case.repoDive?.reproduce}</code>
          </div>
        </div>
      </div>
      <div>
        <div className="card-title">Verify</div>
        <div className="row">
          {btn("targeted", "Run targeted check", true)}
          {btn("regression", "Run regression checks")}
        </div>
        <p className="muted small">The targeted check runs hidden tests on a temporary copy; only pass/fail counts are shown. Alternative correct fixes are fine.</p>
        <div className="small">
          {(["targeted", "regression"] as Step[]).map((s) => {
            const r = lastOf(s);
            return (
              <div key={s}>
                {s === "targeted" ? "Targeted" : "Regression"}:{" "}
                {r ? <span className={`chip ${r.passed ? "good" : "bad"}`}>{r.passed ? "✓ passed" : "✕ failing"}</span> : <span className="muted">not run</span>}
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <div className="card-title">Your patch</div>
        {diff.data?.stat ? <pre className="mono small" style={{ whiteSpace: "pre-wrap" }}>{diff.data.stat}</pre> : <div className="muted small">No changes yet.</div>}
      </div>
      <ErrorBanner error={error} />
      <p className="muted small">Record observations and competing hypotheses in Known facts or the conversation — the review looks at your investigation, not just the checks.</p>
    </div>
  );
}
