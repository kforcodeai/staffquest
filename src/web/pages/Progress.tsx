import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { ProgressView } from "../../shared/api";
import { DIMENSION_LABEL, ErrorBanner, Spinner } from "../components/ui";
import { SetupSheet } from "./SetupSheet";

const STATE_ICON: Record<string, string> = { unseen: "○", introduced: "◔", practised: "◑", demonstrated: "●" };
const DEPTH_LABEL: Record<string, string> = { explain: "Explain", apply: "Apply", analyze: "Analyze", transfer: "Transfer" };

export function ProgressPage() {
  const [params] = useSearchParams();
  const picking = params.get("pick") === "1";
  const p = useQuery({ queryKey: ["progress"], queryFn: () => api.get<ProgressView>("/api/progress") });
  const [filter, setFilter] = useState<"all" | "uncovered" | "due" | "gap">("all");
  const [topic, setTopic] = useState<string | null>(null);
  if (p.isLoading) return <main className="page"><Spinner /></main>;
  if (!p.data) return <main className="page"><ErrorBanner error={p.error} /></main>;
  const d = p.data;
  const total = d.allocation.design + d.allocation.debugging + d.allocation.concept;

  return (
    <main className="page">
      <h1>{picking ? "Explore topics" : "Progress"}</h1>
      <p className="lede">
        {picking ? "Pick a topic to see cases that practise it." : "Coverage, depth and evidence — not a score. Visiting a topic isn't the same as demonstrating it."}
      </p>
      {total > 0 && (
        <p className="small muted">
          Last {total} sessions: {d.allocation.design} design · {d.allocation.debugging} debugging · {d.allocation.concept} concept (target ≈ 70/20/10)
        </p>
      )}
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label="Filter">
          {(
            [
              ["all", "All"],
              ["uncovered", "Uncovered"],
              ["due", "Due for revisit"],
              ["gap", "Has a gap"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
        <span className="small muted">
          {Object.entries(STATE_ICON).map(([k, i]) => (
            <span key={k} style={{ marginRight: 10 }}>
              {i} {k}
            </span>
          ))}
        </span>
      </div>
      <div className="topicmap card flat">
        {d.domains.map((dom) => {
          const topics = dom.topics.filter((t) => filter === "all" || (filter === "uncovered" && t.state === "unseen") || (filter === "due" && t.due) || (filter === "gap" && t.hasGap));
          if (!topics.length) return null;
          return (
            <div className="domain" key={dom.id}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{dom.name}</div>
              <div>
                {topics.map((t) => (
                  <button key={t.id} className="tchip" data-state={t.state} onClick={() => setTopic(t.id)} title={`${t.state}${t.depth ? ` · depth: ${t.depth}` : ""}`}>
                    <span className="dot" aria-hidden>
                      {STATE_ICON[t.state]}
                    </span>
                    {t.name}
                    {t.depth && <span className="small">· {DEPTH_LABEL[t.depth]}</span>}
                    {t.hasGap && <span aria-label="has a gap">△</span>}
                    {t.due && <span aria-label="revisit due">⟳</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {!picking && (
        <>
          <h2>Gaps</h2>
          {d.gaps.filter((g) => !g.closed).length === 0 ? (
            <div className="empty">No gaps recorded yet. One ambiguous answer won't create one — gaps start tentative.</div>
          ) : (
            <div className="scroll-x">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Concept or gap</th>
                    <th>Evidence</th>
                    <th>Last seen</th>
                    <th>Assistance</th>
                    <th>Next probe</th>
                    <th>Latest result</th>
                  </tr>
                </thead>
                <tbody>
                  {d.gaps
                    .filter((g) => !g.closed)
                    .map((g) => (
                      <tr key={g.id}>
                        <td>
                          <strong>{g.topicName}</strong> · {DIMENSION_LABEL[g.dimension]}
                          <div className="small">{g.description}</div>
                          {g.tentative && <span className="chip">tentative</span>}
                        </td>
                        <td className="small">
                          {g.observations.map((o) => (
                            <div key={o.sessionId + o.findingId}>
                              <Link to={`/history/${o.sessionId}`}>{o.turnIds.join(", ")}</Link> {o.result !== "observed" && `(${o.result.replace(/_/g, " ")})`}
                            </div>
                          ))}
                        </td>
                        <td className="small">{g.lastSeen.slice(0, 10)}</td>
                        <td className="small">{g.observations.some((o) => o.assisted) ? "Some with help" : "Independent"}</td>
                        <td className="small">{g.nextProbe}</td>
                        <td className="small">{g.latestResult}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          <h2>Achievements</h2>
          <div className="grid3">
            {d.achievements.map((a) => (
              <div key={a.id} className="card flat" style={{ opacity: a.earned ? 1 : 0.6 }}>
                <div style={{ fontWeight: 600 }}>
                  {a.earned ? "🏅 " : "○ "}
                  {a.name}
                </div>
                <div className="small muted">{a.condition}</div>
                {a.earned && (
                  <Link className="small" to={`/history/${a.earned.sessionId}`}>
                    Evidence ({a.earned.findingId}) →
                  </Link>
                )}
              </div>
            ))}
          </div>

          {d.campaigns.map((c) => (
            <div key={c.id}>
              <h2>Campaign · {c.title}</h2>
              <div className="grid2">
                <div className="card flat">
                  <div className="card-title">Carried commitments</div>
                  <table className="tbl">
                    <tbody>
                      {(
                        [
                          ["Engineering time", c.commitments.engineeringTime],
                          ["Operating cost", c.commitments.operatingCost],
                          ["Customer commitments", c.commitments.customerCommitments],
                          ["Maintenance", c.commitments.maintenance],
                          ["Unresolved risks", c.commitments.risks],
                        ] as const
                      ).map(([k, vals]) => (
                        <tr key={k}>
                          <th>{k}</th>
                          <td className="small">{vals.length ? vals.join("; ") : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="card flat">
                  <div className="card-title">Learning checks</div>
                  {c.checks.map((ch) => (
                    <div key={ch.id} className="small" style={{ marginBottom: 6 }}>
                      {ch.met ? "☑" : "☐"} {ch.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}

          {d.repoDives.length > 0 && (
            <>
              <h2>Repo Dives</h2>
              {d.repoDives.map((r) => (
                <div key={r.sessionId} className="row small" style={{ marginBottom: 6 }}>
                  <Link to={`/history/${r.sessionId}`}>{r.caseTitle}</Link>
                  {Object.entries(r.milestones).map(([k, v]) => (
                    <span key={k} className={`chip ${v ? "good" : ""}`}>
                      {v ? "✓" : "○"} {k}
                    </span>
                  ))}
                </div>
              ))}
            </>
          )}
        </>
      )}
      {topic && <TopicDrawer id={topic} onClose={() => setTopic(null)} />}
    </main>
  );
}

function TopicDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useQuery({ queryKey: ["topic", id], queryFn: () => api.get<any>(`/api/topics/${id}`) });
  const [setup, setSetup] = useState<string | null>(null);
  const d = t.data;
  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Topic" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>{d?.name ?? "…"}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {!d ? (
          <Spinner />
        ) : (
          <>
            <div className="muted small">{d.domain}</div>
            <div>
              <div className="card-title">Depth ladder</div>
              {(["explain", "apply", "analyze", "transfer"] as const).map((lvl) => {
                const ev = d.progress?.sessions.filter((s: any) => s.depth === lvl) ?? [];
                const independent = ev.some((s: any) => s.independent && s.state === "demonstrated");
                return (
                  <div key={lvl} className="small" style={{ marginBottom: 6 }}>
                    <strong>
                      {independent ? "●" : ev.length ? "◑" : "○"} {DEPTH_LABEL[lvl]}
                    </strong>
                    {d.depthObjectives?.[lvl] && <span className="muted"> — {d.depthObjectives[lvl]}</span>}
                    {ev.map((s: any) => (
                      <div key={s.sessionId + s.at} style={{ marginLeft: 16 }}>
                        <Link to={`/history/${s.sessionId}`}>{s.at.slice(0, 10)}</Link> · {s.state} · {s.evidenceKind} · {s.independent ? "independent" : "with help"}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            {d.prerequisites.length > 0 && <div className="small">Builds on: {d.prerequisites.map((p: any) => p.name).join(", ")}</div>}
            {d.resources.length > 0 && (
              <div>
                <div className="card-title">Resources</div>
                {d.resources.map((r: any) => (
                  <div key={r.id} className="small">
                    <a href={r.url} target="_blank" rel="noreferrer">
                      {r.title}
                    </a>{" "}
                    — {r.suggested_use}
                  </div>
                ))}
              </div>
            )}
            <div>
              <div className="card-title">Practise this</div>
              {d.cases.length ? (
                d.cases.map((c: any) => (
                  <div key={c.id} className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                    <span>
                      {c.title} {c.exposed && <span className="chip warn">seen before</span>}
                    </span>
                    <button className="btn sm" onClick={() => setSetup(c.id)}>
                      Start
                    </button>
                  </div>
                ))
              ) : (
                <div className="muted small">No case covers this topic yet — it's on the coverage backlog.</div>
              )}
            </div>
          </>
        )}
      </div>
      {setup && <SetupSheet caseId={setup} onClose={() => setSetup(null)} />}
    </div>
  );
}
