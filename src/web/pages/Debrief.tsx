import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { DebriefView, Reflection } from "../../shared/api";
import type { Finding } from "../../shared/review";
import { DIMENSION_LABEL, ErrorBanner, LabelBadge, MODE_LABEL, Markdown, Spinner } from "../components/ui";

export function DebriefPage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const [reflecting, setReflecting] = useState(params.get("reflect") === "1");
  const d = useQuery({
    queryKey: ["debrief", id],
    queryFn: () => api.get<DebriefView>(`/api/sessions/${id}/debrief`),
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 2500 : false),
  });
  if (reflecting) return <ReflectionStep sessionId={id} onDone={() => setReflecting(false)} />;
  if (d.isLoading) return <main className="page narrow"><Spinner /></main>;
  if (!d.data) return <main className="page narrow"><ErrorBanner error={d.error} /></main>;
  return <DebriefBody d={d.data} onRefresh={() => d.refetch()} />;
}

function ReflectionStep({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const [r, setR] = useState<Omit<Reflection, "at">>({});
  const save = async () => {
    await api.put(`/api/sessions/${sessionId}/reflection`, r).catch(() => undefined);
    onDone();
  };
  const rating = ["weak", "developing", "solid", "strong"] as const;
  return (
    <main className="page narrow">
      <h1>Quick reflection</h1>
      <p className="lede">Optional, 30 seconds. Your review is being prepared in the meantime — it never sees your self-rating.</p>
      <div className="card stack">
        <div className="field">
          How would you rate your decision?
          <div className="seg" role="group">
            {rating.map((x) => (
              <button key={x} aria-pressed={r.selfRating === x} onClick={() => setR({ ...r, selfRating: x })}>
                {x[0].toUpperCase() + x.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          What would you do differently?
          <textarea className="input" value={r.differently ?? ""} onChange={(e) => setR({ ...r, differently: e.target.value })} />
        </label>
        <label className="field">
          Did you want to keep going?
          <input className="input" value={r.wantedToContinue ?? ""} onChange={(e) => setR({ ...r, wantedToContinue: e.target.value })} />
        </label>
        <label className="field">
          Where did the interaction get in your way?
          <input className="input" value={r.friction ?? ""} onChange={(e) => setR({ ...r, friction: e.target.value })} />
        </label>
        <label className="field">
          Anything you'll apply at work?
          <input className="input" value={r.willApply ?? ""} onChange={(e) => setR({ ...r, willApply: e.target.value })} />
        </label>
        <div className="row">
          <button className="btn primary" onClick={save}>
            See debrief
          </button>
          <button className="btn" onClick={onDone}>
            Skip
          </button>
        </div>
      </div>
    </main>
  );
}

function DebriefBody({ d, onRefresh }: { d: DebriefView; onRefresh: () => void }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  useEffect(() => {
    if (d.status === "ready") qc.invalidateQueries({ queryKey: ["home"] });
  }, [d.status, qc]);

  if (d.status === "pending" || d.status === "none")
    return (
      <main className="page narrow">
        <h1>Reviewing your session…</h1>
        <p className="lede">{d.caseTitle} · {MODE_LABEL[d.mode]}. This usually takes under a minute. Your session is saved.</p>
        <div className="stack">
          <div className="skeleton" style={{ width: "70%" }} />
          <div className="skeleton" style={{ width: "90%" }} />
          <div className="skeleton" style={{ width: "50%" }} />
        </div>
      </main>
    );
  if (d.status === "failed" || !d.review)
    return (
      <main className="page narrow">
        <h1>Review pending</h1>
        <p className="lede">The review couldn't be completed, but your session is saved and your learning record is unchanged.</p>
        {d.error && <div className="banner bad">{d.error}</div>}
        <div className="row">
          <button
            className="btn primary"
            onClick={async () => {
              await api.post(`/api/sessions/${d.sessionId}/review/retry`);
              onRefresh();
            }}
          >
            Retry review
          </button>
          <Link className="btn" to={`/history/${d.sessionId}`}>
            View transcript
          </Link>
        </div>
      </main>
    );

  const r = d.review;
  const strengths = r.top_strength_ids.map((x) => d.findingsById[x]).filter(Boolean);
  const gaps = r.priority_gap_ids.map((x) => d.findingsById[x]).filter(Boolean);
  const shown = new Set([...r.top_strength_ids, ...r.priority_gap_ids]);
  const others = r.findings.filter((f) => !shown.has(f.id));
  const selfRating = d.reflection?.selfRating;

  return (
    <main className="page narrow">
      <div className="muted small">
        {d.caseTitle} · {MODE_LABEL[d.mode]}
      </div>
      <h1>Debrief</h1>
      <div className="card accent">
        <div className="card-title">Result</div>
        <p style={{ margin: 0, fontSize: 16 }}>{r.summary}</p>
        {selfRating && <div className="small muted" style={{ marginTop: 6 }}>Your self-rating: {selfRating}</div>}
      </div>

      <h2>Strengths</h2>
      <div className="stack">{strengths.length ? strengths.map((f) => <FindingCard key={f.id} f={f} d={d} onChanged={onRefresh} />) : <div className="muted">No clear strengths were evidenced in this attempt.</div>}</div>

      <h2>Gaps to work on</h2>
      <div className="stack">{gaps.length ? gaps.map((f) => <FindingCard key={f.id} f={f} d={d} onChanged={onRefresh} />) : <div className="muted">No priority gaps.</div>}</div>

      {r.stronger_step.turn_id && (
        <>
          <h2>One stronger step</h2>
          <div className="card flat stack">
            <div className="quote">
              {r.stronger_step.turn_id}: “{r.stronger_step.original}”
            </div>
            <div>
              <strong>Stronger:</strong> {r.stronger_step.stronger}
            </div>
          </div>
        </>
      )}

      {d.study && (
        <>
          <h2>Study next</h2>
          <div className="card flat stack">
            {d.study.resource ? (
              <div>
                <a href={d.study.resource.url} target="_blank" rel="noreferrer">
                  {d.study.resource.title}
                </a>{" "}
                {d.study.section && <span className="muted">— {d.study.section}</span>} <span className="chip">{d.study.effort}</span>
              </div>
            ) : (
              <div className="muted">No curated resource fit this gap.</div>
            )}
            <div className="small">Why: {d.study.why}</div>
            <div className="small">
              <strong>Afterwards, answer:</strong> {d.study.followUpQuestion}
            </div>
            {d.study.resource && <Link className="small" to="/resources">It's in your reading queue →</Link>}
          </div>
        </>
      )}

      {d.campaignChanges && (
        <>
          <h2>Campaign</h2>
          <div className="card flat small">
            {d.campaignChanges.outcome === "pending" ? (
              <div>Your decision went beyond the prepared branches, so its campaign outcome is <strong>pending</strong>. Nothing was invented.</div>
            ) : d.campaignChanges.effects.length ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>{d.campaignChanges.effects.map((e) => <li key={e}>{e}</li>)}</ul>
            ) : (
              <div>No carried changes from this episode.</div>
            )}
            {r.campaign_notes && <div style={{ marginTop: 6 }}>{r.campaign_notes}</div>}
          </div>
        </>
      )}

      <h2>Rewards</h2>
      <div className="row">
        {d.achievements.length ? d.achievements.map((a) => <span key={a.id} className="chip accent">🏅 {a.name}</span>) : <span className="muted small">No achievement this time.</span>}
      </div>
      <PlaybookComposer d={d} />

      {d.pendingChecks.length > 0 && (
        <>
          <h2>Learning checks still pending</h2>
          <ul className="small">{d.pendingChecks.map((c) => <li key={c}>{c}</li>)}</ul>
        </>
      )}

      <details style={{ marginTop: 24 }}>
        <summary>All dimensions</summary>
        <table className="tbl" style={{ marginTop: 8 }}>
          <tbody>
            {r.dimensions.map((x) => (
              <tr key={x.dimension}>
                <td>{DIMENSION_LABEL[x.dimension]}</td>
                <td><LabelBadge label={x.label} /></td>
                <td className="small">{x.note} <span className="muted">({x.confidence} confidence)</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {others.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary>Other findings ({others.length})</summary>
          <div className="stack" style={{ marginTop: 8 }}>{others.map((f) => <FindingCard key={f.id} f={f} d={d} onChanged={onRefresh} />)}</div>
        </details>
      )}
      {d.assistance.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary>Help you used ({d.assistance.length})</summary>
          <ul className="small">{d.assistance.map((a, i) => <li key={i}>{a.turn}: {a.kind}{a.level ? ` (level ${a.level})` : ""}{a.concept ? ` — ${a.concept}` : ""}</li>)}</ul>
        </details>
      )}

      <h2>Next</h2>
      <div className="row">
        {d.nextRecommendation && (
          <button className="btn primary" onClick={() => nav("/")}>
            Next: {d.nextRecommendation.title}
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            navigator.clipboard?.writeText(d.decisionRecordMarkdown);
          }}
        >
          Copy decision record
        </button>
        <Link className="btn" to={`/history/${d.sessionId}`}>
          View transcript
        </Link>
      </div>
      {d.nextRecommendation && <p className="small muted">{d.nextRecommendation.reason}</p>}
    </main>
  );
}

function FindingCard({ f, d, onChanged }: { f: Finding; d: DebriefView; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [challenging, setChallenging] = useState(false);
  const [objection, setObjection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const invalid = d.invalidFindingIds.includes(f.id);
  const challenges = d.challenges.filter((c) => c.findingId === f.id);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/api/sessions/${d.sessionId}/findings/${f.id}/challenge`, { objection });
      setChallenging(false);
      onChanged();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="finding">
      <div className="head" onClick={() => setOpen((x) => !x)} role="button" aria-expanded={open} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen((x) => !x)}>
        <span aria-hidden>{f.kind === "strength" ? "✓" : f.kind === "gap" ? "△" : "•"}</span>
        <div className="grow">
          <div>{f.why}</div>
          <div className="small muted">
            {f.turn_ids.join(", ")} · {DIMENSION_LABEL[f.dimension]}
          </div>
        </div>
        <LabelBadge label={f.label} />
      </div>
      {(f.unresolved || invalid) && <div className="small muted" style={{ marginTop: 6 }}>The reviewer wasn't sure about this one — it didn't change your learning record.</div>}
      {open && (
        <dl>
          <dt>You said</dt>
          <dd className="quote">“{f.quote}”</dd>
          <dt>Known at the time</dt>
          <dd>{f.info_available}</dd>
          <dt>Stronger step</dt>
          <dd>{f.improvement}</dd>
          <dt>Help received</dt>
          <dd>{f.assistance === "none" ? "None — independent" : f.assistance}</dd>
          <dt>Confidence</dt>
          <dd>{f.confidence}</dd>
          <dt>Follow-up</dt>
          <dd>{f.follow_up}</dd>
        </dl>
      )}
      {challenges.map((c, i) => (
        <div key={i} className="banner info small" style={{ marginTop: 8, marginBottom: 0 }}>
          You challenged this: “{c.objection}” → <strong>{c.result.resolution}</strong>. {c.result.explanation}
        </div>
      ))}
      <div className="row" style={{ marginTop: 8 }}>
        {!challenging && (
          <button className="btn ghost sm" onClick={() => setChallenging(true)}>
            Challenge
          </button>
        )}
      </div>
      {challenging && (
        <div className="stack" style={{ marginTop: 8 }}>
          <textarea className="input" placeholder="What did the review get wrong? Point to what you said or what you knew." value={objection} onChange={(e) => setObjection(e.target.value)} />
          <ErrorBanner error={error} />
          <div className="row">
            <button className="btn sm primary" disabled={busy || objection.trim().length < 3} onClick={submit}>
              {busy ? <Spinner /> : null} Submit challenge
            </button>
            <button className="btn sm" onClick={() => setChallenging(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlaybookComposer({ d }: { d: DebriefView }) {
  const s = d.review!.playbook_suggestion;
  const [open, setOpen] = useState(false);
  const [principle, setPrinciple] = useState("");
  const [whenToUse, setWhen] = useState("");
  const [limits, setLimits] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!s.principle_hint || !s.finding_id) return null;
  if (saved) return <div className="banner info" style={{ marginTop: 10 }}>Card added to your Playbook. <Link to="/playbook">Open Playbook →</Link></div>;
  return (
    <div className="card flat" style={{ marginTop: 10 }}>
      {!open ? (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="small">
            <strong>Earn a Playbook card.</strong> This session evidenced: <em>{s.principle_hint}</em> {s.independent ? "" : <span className="chip">coached</span>}
          </div>
          <button className="btn sm" onClick={() => setOpen(true)}>
            Write it in my words
          </button>
        </div>
      ) : (
        <div className="stack">
          <div className="small muted">Write the principle in your own words — that's what makes it yours.</div>
          <label className="field">
            Principle
            <input className="input" value={principle} onChange={(e) => setPrinciple(e.target.value)} placeholder={s.principle_hint} />
          </label>
          <label className="field">
            When to use it
            <textarea className="input" value={whenToUse} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <label className="field">
            Limits or a counterexample
            <textarea className="input" value={limits} onChange={(e) => setLimits(e.target.value)} />
          </label>
          <ErrorBanner error={error} />
          <div className="row">
            <button
              className="btn primary sm"
              disabled={principle.trim().length < 3}
              onClick={async () => {
                try {
                  await api.post("/api/playbook", { sessionId: d.sessionId, findingId: s.finding_id, principle, whenToUse, limits, nextQuestion: "" });
                  setSaved(true);
                } catch (e) {
                  setError(e);
                }
              }}
            >
              Save card
            </button>
            <button className="btn sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { Markdown };
