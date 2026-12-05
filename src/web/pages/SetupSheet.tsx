import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { PublicCaseView } from "../../shared/api";
import type { Duration, Mode } from "../../shared/content";
import { DURATION_LABEL, DURATION_SHORT, MODE_LABEL, Markdown, Spinner } from "../components/ui";

const ALL_MODES: Mode[] = ["guided", "design_review", "mock", "debugging", "repo_dive", "quick"];

export function SetupSheet(props: { caseId: string; mode?: string; duration?: string; lockMock?: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const kase = useQuery({ queryKey: ["case", props.caseId], queryFn: () => api.get<PublicCaseView>(`/api/cases/${props.caseId}`) });
  const [mode, setMode] = useState<Mode>((props.mode as Mode) ?? "guided");
  const [duration, setDuration] = useState<Duration>((props.duration as Duration) ?? "focused");
  const [timed, setTimed] = useState(!!props.lockMock);
  const [budgeted, setBudgeted] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  useEffect(() => {
    const c = kase.data;
    if (!c) return;
    if (!c.modes.includes(mode)) setMode(c.modes[0]);
    if (!c.durations.includes(duration)) setDuration(c.durations[0]);
  }, [kase.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const c = kase.data;
  const begin = () => {
    const q = new URLSearchParams({ caseId: props.caseId, mode, duration, timed: String(timed && mode === "mock"), budgeted: String(budgeted && mode !== "guided" && !!c?.budget) });
    nav(`/session/new?${q}`);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Session setup" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className="sheet">
        {!c ? (
          <Spinner />
        ) : (
          <div className="stack">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2 style={{ margin: 0 }}>{c.title}</h2>
              <button className="btn ghost sm" onClick={props.onClose} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="field">
              Mode
              <div className="seg" role="group" aria-label="Mode">
                {ALL_MODES.filter((m) => !props.lockMock || m === "mock").map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} disabled={!c.modes.includes(m)} onClick={() => setMode(m)}>
                    {MODE_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              Time budget
              <div className="seg" role="group" aria-label="Time budget">
                {(["short", "focused", "full"] as Duration[]).map((d) => (
                  <button key={d} type="button" aria-pressed={duration === d} disabled={!c.durations.includes(d)} onClick={() => setDuration(d)}>
                    {DURATION_LABEL[d]}
                  </button>
                ))}
              </div>
            </div>
            {mode === "mock" && (
              <label className="toggle">
                <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} /> Timed — show a countdown for the agreed duration
              </label>
            )}
            {c.budget && mode !== "guided" && (
              <label className="toggle">
                <input type="checkbox" checked={budgeted} onChange={(e) => setBudgeted(e.target.checked)} /> Investigation budget — {c.budget.total} {c.budget.unit}; costs are shown before
                anything is revealed
              </label>
            )}
            <div className="card flat" style={{ maxHeight: 280, overflow: "auto" }}>
              <div className="card-title">Brief</div>
              <Markdown>{c.brief}</Markdown>
            </div>
            <div className="row">
              <button className="btn primary" onClick={begin}>
                Begin {duration} session ({DURATION_SHORT[duration]})
              </button>
              <span className="muted small">You can pause anytime; progress saves after every turn.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
