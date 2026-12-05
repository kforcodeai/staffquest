import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { PlaybookCard } from "../../shared/api";
import { Empty, Spinner } from "../components/ui";

export function PlaybookPage() {
  const cards = useQuery({ queryKey: ["playbook"], queryFn: () => api.get<PlaybookCard[]>("/api/playbook") });
  const now = new Date().toISOString();
  const revisit = async (id: string, result: "applied" | "revised" | "not_yet") => {
    await api.put(`/api/playbook/${id}`, { revisit: result });
    cards.refetch();
  };
  return (
    <main className="page">
      <h1>Staff Playbook</h1>
      <p className="lede">Principles in your own words, each tied to the session that evidenced it — with when it applies and when it doesn't. Collecting a card isn't mastery; applying it later is.</p>
      {cards.isLoading ? (
        <Spinner />
      ) : !cards.data?.length ? (
        <Empty>No cards yet. After a debrief, you can turn what the session showed into a card.</Empty>
      ) : (
        <div className="grid2">
          {cards.data.map((c) => (
            <div key={c.id} className="pbcard">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className={`chip ${c.independent ? "good" : ""}`}>{c.independent ? "Independent" : "Coached"}</span>
                {c.nextReview <= now && <span className="chip warn">Revisit due</span>}
              </div>
              <div className="principle">{c.principle}</div>
              {c.whenToUse && (
                <div className="small">
                  <strong>When to use:</strong> {c.whenToUse}
                </div>
              )}
              {c.limits && (
                <div className="small">
                  <strong>Limits:</strong> {c.limits}
                </div>
              )}
              {c.nextQuestion && (
                <div className="small muted">
                  <strong>Next application:</strong> {c.nextQuestion}
                </div>
              )}
              <div className="small">
                <Link to={`/history/${c.evidence.sessionId}`}>Evidence {c.evidence.turnIds.join(", ")}</Link>
                {c.revisits.length > 0 && <span className="muted"> · revisited {c.revisits.length}×, last: {c.revisits.at(-1)!.result.replace("_", " ")}</span>}
              </div>
              {c.nextReview <= now && (
                <div className="row">
                  <span className="small">Could you apply it recently?</span>
                  <button className="btn sm" onClick={() => revisit(c.id, "applied")}>
                    Applied it
                  </button>
                  <button className="btn sm" onClick={() => revisit(c.id, "revised")}>
                    Revised it
                  </button>
                  <button className="btn sm ghost" onClick={() => revisit(c.id, "not_yet")}>
                    Not yet
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
