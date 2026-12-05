import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { LearnerProfile } from "../../shared/api";
import type { TopicMap } from "../../shared/content";
import { DURATION_LABEL, ErrorBanner } from "../components/ui";

export function OnboardingPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const topics = useQuery({ queryKey: ["topics"], queryFn: () => api.get<TopicMap>("/api/topics") });
  const [name, setName] = useState("");
  const [goal, setGoal] = useState<LearnerProfile["goal"]>("both");
  const [duration, setDuration] = useState<LearnerProfile["preferredDuration"]>("focused");
  const [familiar, setFamiliar] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);

  async function save() {
    try {
      await api.put("/api/learner", { name, goal, preferredDuration: duration, familiarDomains: familiar });
      await qc.invalidateQueries({ queryKey: ["home"] });
      nav("/");
    } catch (e) {
      setError(e);
    }
  }

  return (
    <main className="page narrow">
      <h1>Welcome to StaffQuest</h1>
      <p className="lede">
        You'll work realistic engineering problems with a Staff Engineer. A separate reviewer looks at your reasoning afterwards and suggests what to practise next.
        Hints are always free — StaffQuest just records what you did with and without help, so feedback stays honest.
      </p>
      <ErrorBanner error={error} />
      <div className="card stack">
        <label className="field">
          What should the Staff Engineer call you? <span className="muted small">optional</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </label>
        <div className="field">
          Current goal
          <div className="seg" role="group" aria-label="Goal">
            {(
              [
                ["interviews", "System design interviews"],
                ["staff_judgment", "Staff-level judgment"],
                ["both", "Both"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={goal === v} onClick={() => setGoal(v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          Preferred session length
          <div className="seg" role="group" aria-label="Session length">
            {(["short", "focused", "full"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={duration === d} onClick={() => setDuration(d)}>
                {DURATION_LABEL[d]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          Domains you work in daily <span className="muted small">— used to pick unfamiliar contexts for transfer checks</span>
          <div>
            {topics.data?.domains.map((d) => {
              const on = familiar.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`tchip`}
                  data-state={on ? "demonstrated" : "unseen"}
                  aria-pressed={on}
                  onClick={() => setFamiliar((f) => (on ? f.filter((x) => x !== d.id) : [...f, d.id]))}
                >
                  {on ? "✓ " : ""}
                  {d.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="row">
          <button className="btn primary" onClick={save}>
            Start
          </button>
          <span className="muted small">No placement test — StaffQuest learns from how you play.</span>
        </div>
      </div>
    </main>
  );
}
