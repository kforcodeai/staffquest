import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { SessionView } from "../../shared/api";
import { Empty, MODE_LABEL, Markdown, Spinner, ErrorBanner } from "../components/ui";

interface SessionRow {
  id: string;
  caseTitle: string;
  mode: string;
  status: string;
  finalReview: string;
  createdAt: string;
  activeMinutes: number;
}

export function HistoryPage() {
  const list = useQuery({ queryKey: ["sessions"], queryFn: () => api.get<SessionRow[]>("/api/sessions") });
  return (
    <main className="page">
      <h1>History</h1>
      <p className="lede">Every session with its transcript, help used, decision record and review.</p>
      {list.isLoading ? (
        <Spinner />
      ) : !list.data?.length ? (
        <Empty>No sessions yet.</Empty>
      ) : (
        <div className="scroll-x">
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Case</th>
                <th>Mode</th>
                <th>Time</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td className="small">{s.createdAt.slice(0, 10)}</td>
                  <td>{s.caseTitle}</td>
                  <td className="small">{MODE_LABEL[s.mode]}</td>
                  <td className="small">{s.activeMinutes} min</td>
                  <td className="small">
                    {s.status}
                    {s.finalReview === "failed" ? " · review failed" : s.finalReview === "pending" ? " · reviewing" : ""}
                  </td>
                  <td className="row" style={{ gap: 6 }}>
                    {s.status === "active" || s.status === "paused" ? (
                      <Link className="btn sm" to={`/session/${s.id}`}>
                        Resume
                      </Link>
                    ) : (
                      <Link className="btn sm" to={`/debrief/${s.id}`}>
                        Debrief
                      </Link>
                    )}
                    <Link className="btn sm ghost" to={`/history/${s.id}`}>
                      Transcript
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export function TranscriptPage() {
  const { id = "" } = useParams();
  const v = useQuery({ queryKey: ["session", id], queryFn: () => api.get<SessionView>(`/api/sessions/${id}`) });
  if (v.isLoading) return <main className="page narrow"><Spinner /></main>;
  if (!v.data) return <main className="page narrow"><ErrorBanner error={v.error} /></main>;
  const s = v.data;
  const assisted = new Map(s.state.assistance.map((a) => [a.turn, a]));
  return (
    <main className="page narrow">
      <div className="muted small">
        <Link to="/history">History</Link> / {s.case.title}
      </div>
      <h1>Transcript</h1>
      <p className="lede">
        {MODE_LABEL[s.state.startedMode]} · {s.state.createdAt.slice(0, 16).replace("T", " ")} · {Math.round(s.state.activeMs / 60000)} min · case v{s.state.caseVersion}, rubric v{s.state.rubricVersion}
      </p>
      <div className="stack">
        {s.transcript.map((t) => {
          const a = assisted.get(t.id);
          return (
            <div key={t.id} id={t.id} className="card flat" style={{ padding: 12 }}>
              <div className="small muted" style={{ marginBottom: 4 }}>
                <strong>{t.id}</strong> · {t.role === "learner" ? "You" : t.speaker ?? t.role} {a && <span className="chip info">{a.kind}{a.level ? ` ${a.level}` : ""}</span>}
                {t.role === "evidence" && <span className="chip info">case data</span>}
                {t.role === "run" && <span className="chip good">executed</span>}
              </div>
              <Markdown>{t.text}</Markdown>
            </div>
          );
        })}
      </div>
    </main>
  );
}
