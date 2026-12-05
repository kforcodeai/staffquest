import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { HomeView, Recommendation } from "../../shared/api";
import { DURATION_SHORT, MODE_LABEL, Spinner, ErrorBanner } from "../components/ui";
import { SetupSheet } from "./SetupSheet";

export function HomePage() {
  const nav = useNavigate();
  const home = useQuery({ queryKey: ["home"], queryFn: () => api.get<HomeView>("/api/home") });
  const [setup, setSetup] = useState<{ caseId: string; mode?: string; duration?: string; lockMock?: boolean } | null>(null);
  const [showAlt, setShowAlt] = useState(false);

  useEffect(() => {
    if (home.data && !home.data.learner) nav("/welcome");
  }, [home.data, nav]);

  if (home.isLoading) return <main className="page"><Spinner /></main>;
  if (home.error || !home.data) return <main className="page"><ErrorBanner error={home.error} /></main>;
  const h = home.data;

  const startFrom = (r: Recommendation) => setSetup({ caseId: r.caseId, mode: r.mode, duration: r.duration });

  return (
    <main className="page">
      {h.provider.mode === "scripted" && <div className="banner">{h.provider.note}</div>}
      <h1>{h.learner?.name ? `Welcome back, ${h.learner.name}` : "Welcome back"}</h1>
      <p className="lede">One focused problem at a time. Pick up where you left off, or start the recommended challenge.</p>

      <div className="stack">
        {h.resume && (
          <div className="card accent">
            <div className="card-title">Resume</div>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <div style={{ fontWeight: 650 }}>{h.resume.caseTitle}</div>
                <div className="muted small">
                  {MODE_LABEL[h.resume.mode]} · {h.resume.activeMinutes} min in
                </div>
                {h.resume.lastDecision && <div className="small">Last decision: “{h.resume.lastDecision}”</div>}
                <div className="small">Next: {h.resume.nextAction}</div>
              </div>
              <Link className="btn primary" to={`/session/${h.resume.sessionId}`}>
                Resume ▸
              </Link>
            </div>
          </div>
        )}

        {h.pendingReviews.length > 0 && (
          <div className="banner info">
            Review pending for {h.pendingReviews.map((p) => p.caseTitle).join(", ")} —{" "}
            <Link to={`/debrief/${h.pendingReviews[0].sessionId}`}>open debrief</Link>
          </div>
        )}

        {h.recommendation && (
          <div className="card">
            <div className="card-title">Recommended</div>
            <RecCard r={h.recommendation} onStart={() => startFrom(h.recommendation!)} primary />
            {h.alternatives.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <button className="btn ghost sm" onClick={() => setShowAlt((x) => !x)} aria-expanded={showAlt}>
                  {showAlt ? "Hide" : "Other options"} ▾
                </button>
                {showAlt && (
                  <div className="stack" style={{ marginTop: 10 }}>
                    {h.alternatives.map((r) => (
                      <div key={r.caseId} className="card flat">
                        <RecCard r={r} onStart={() => startFrom(r)} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="row">
          <Link className="btn" to="/progress?pick=1">
            Explore topics
          </Link>
          <MockButton onPick={(caseId) => setSetup({ caseId, mode: "mock", duration: "full", lockMock: true })} />
          <RepoDiveButton onPick={(caseId) => setSetup({ caseId, mode: "repo_dive" })} />
          <Link className="btn" to="/work">
            Review a work decision{h.workDecisionsDue ? ` (${h.workDecisionsDue} due)` : ""}
          </Link>
        </div>

        <div className="grid2">
          <div className="card flat">
            <div className="card-title">Progress</div>
            {h.progress.sessionsCompleted === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>
                Your progress appears here after your first session.
              </p>
            ) : (
              <div className="stack small">
                <div>
                  <strong>Recent learning:</strong> {h.progress.recentLearning[0] ?? "—"}
                </div>
                <div>
                  <strong>Due revisit:</strong> {h.progress.dueRevisits.join(", ") || "none"}
                </div>
                <div>
                  <strong>Next useful gap:</strong> {h.progress.nextGap ?? "—"}
                </div>
                <Link to="/progress">See all progress →</Link>
              </div>
            )}
          </div>
          {h.campaign && (
            <div className="card flat">
              <div className="card-title">Campaign · {h.campaign.title}</div>
              <div className="episodes" aria-label="Campaign episodes">
                {h.campaign.episodes.map((e) => (
                  <div key={e.episode} className={`ep ${e.status}`} title={e.title}>
                    <span className="pip">{e.status === "done" ? "✓" : e.episode}</span>
                  </div>
                ))}
              </div>
              <div className="small muted" style={{ marginTop: 8 }}>
                Learning checks {h.campaign.checksMet}/{h.campaign.checksTotal} · Episode 1: {h.campaign.episodes[0]?.title}
              </div>
            </div>
          )}
        </div>
      </div>

      {setup && <SetupSheet {...setup} onClose={() => setSetup(null)} />}
    </main>
  );
}

function RecCard({ r, onStart, primary }: { r: Recommendation; onStart: () => void; primary?: boolean }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
      <div style={{ flex: 1, minWidth: 240 }}>
        <div className="row" style={{ gap: 8 }}>
          <span style={{ fontWeight: 650, fontSize: primary ? 17 : 15 }}>{r.title}</span>
          <span className="chip">{MODE_LABEL[r.mode]}</span>
          <span className="chip">{DURATION_SHORT[r.duration]}</span>
          {r.exposed && <span className="chip warn">Seen before</span>}
        </div>
        <div className="small" style={{ margin: "4px 0" }}>
          {r.summary}
        </div>
        <div className="small muted">Topics: {r.topics.join(" · ")}</div>
        <div className="small" style={{ marginTop: 6 }}>
          <strong>Why:</strong> {r.reason}
        </div>
      </div>
      <button className={`btn ${primary ? "primary" : ""}`} onClick={onStart}>
        Start
      </button>
    </div>
  );
}

function MockButton({ onPick }: { onPick: (caseId: string) => void }) {
  const recs = useQuery({ queryKey: ["recs", "mock"], queryFn: () => api.get<Recommendation[]>("/api/recommendations?mode=mock") });
  const first = recs.data?.[0];
  return (
    <button className="btn" disabled={!first} onClick={() => first && onPick(first.caseId)}>
      Mock interview
    </button>
  );
}

function RepoDiveButton({ onPick }: { onPick: (caseId: string) => void }) {
  const recs = useQuery({ queryKey: ["recs", "repo_dive"], queryFn: () => api.get<Recommendation[]>("/api/recommendations?mode=repo_dive") });
  const first = recs.data?.[0];
  return (
    <button className="btn" disabled={!first} title={first ? first.title : "No Repo Dive available"} onClick={() => first && onPick(first.caseId)}>
      Repo Dive
    </button>
  );
}
