import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { QueueItem } from "../../shared/api";
import type { Resource } from "../../shared/content";
import { Empty, Spinner } from "../components/ui";

export function ResourcesPage() {
  const q = useQuery({ queryKey: ["queue"], queryFn: () => api.get<(QueueItem & { resource?: Resource })[]>("/api/resources/queue") });
  const all = useQuery({ queryKey: ["resources"], queryFn: () => api.get<Resource[]>("/api/resources") });
  const [sub, setSub] = useState<Record<string, string>>({});
  const update = async (id: string, patch: Partial<QueueItem>) => {
    await api.patch(`/api/resources/queue/${id}`, patch);
    q.refetch();
  };
  return (
    <main className="page">
      <h1>Resources</h1>
      <p className="lede">A short reading queue. Each item says why it was picked and the question to answer afterwards — reading counts as study; applying it in a later session is what shows learning.</p>
      {q.isLoading ? (
        <Spinner />
      ) : !q.data?.length ? (
        <Empty>Your queue is empty. Debriefs add one targeted reading at a time.</Empty>
      ) : (
        <div className="stack">
          {q.data.map((item) => (
            <div key={item.id} className="card flat stack" style={{ gap: 6 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <a href={item.resource?.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                    {item.resource?.title ?? item.resourceId}
                  </a>
                  {item.section && <span className="muted"> — {item.section}</span>}
                </div>
                <span className={`chip ${item.status === "applied" ? "good" : item.status === "read" ? "info" : ""}`}>{item.status}</span>
              </div>
              <div className="small">Why: {item.why}</div>
              <div className="small">
                <strong>Afterwards:</strong> {item.followUpQuestion} <span className="chip">{item.effort}</span>
              </div>
              {item.substitute && <div className="small muted">Using instead: {item.substitute}</div>}
              <div className="row">
                {item.status === "queued" && (
                  <button className="btn sm" onClick={() => update(item.id, { status: "read" })}>
                    Mark read
                  </button>
                )}
                <input
                  className="input"
                  style={{ maxWidth: 340 }}
                  placeholder="I'd rather use something I own…"
                  value={sub[item.id] ?? ""}
                  onChange={(e) => setSub({ ...sub, [item.id]: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && update(item.id, { substitute: sub[item.id] ?? "" })}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <h2>Curated collection</h2>
      <div className="scroll-x">
        <table className="tbl">
          <thead>
            <tr>
              <th>Resource</th>
              <th>Learning need</th>
              <th>Suggested use</th>
            </tr>
          </thead>
          <tbody>
            {all.data?.map((r) => (
              <tr key={r.id}>
                <td>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title}
                  </a>
                  {!r.free && <span className="chip" style={{ marginLeft: 6 }}>book</span>}
                </td>
                <td className="small">{r.need}</td>
                <td className="small">{r.suggested_use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
