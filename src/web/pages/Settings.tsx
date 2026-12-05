import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { ProviderStatus } from "../../shared/api";
import { Markdown, Spinner } from "../components/ui";

export function SettingsPage() {
  const status = useQuery({ queryKey: ["status"], queryFn: () => api.get<{ provider: ProviderStatus; version: string }>("/api/status") });
  const journal = useQuery({ queryKey: ["journal-md"], queryFn: () => api.get<string>("/api/journal.md") });
  const p = status.data?.provider;
  return (
    <main className="page narrow">
      <h1>Settings</h1>
      {!p ? (
        <Spinner />
      ) : (
        <div className="card stack">
          <div className="row">
            <strong>Model provider</strong>
            <span className={`chip ${p.mode === "anthropic" ? "good" : "warn"}`}>{p.mode === "anthropic" ? "Connected" : "Offline scripted mode"}</span>
          </div>
          <div className="small">{p.note}</div>
          <div className="small muted">
            Staff Engineer: <code>{p.models.staff}</code> · Judge: <code>{p.models.judge}</code> · Coordinator: <code>{p.models.coordinator}</code>
          </div>
          <div className="small muted">Your records live in the local <code>data/</code> folder as JSON and Markdown (override with STAFFQUEST_DATA_DIR).</div>
          <Link className="small" to="/welcome">
            Edit your profile
          </Link>
        </div>
      )}
      <h2>Learning journal (Markdown export)</h2>
      <p className="small muted">The same file is kept at data/learning-journal.md and regenerated after each review.</p>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="btn sm" onClick={() => journal.data && navigator.clipboard?.writeText(journal.data)}>
          Copy Markdown
        </button>
      </div>
      <div className="card flat">{journal.data ? <Markdown>{journal.data}</Markdown> : <Spinner />}</div>
    </main>
  );
}
