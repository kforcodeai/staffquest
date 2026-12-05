import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { DEBUG_PHASES, DESIGN_PHASES, type Fact, type SessionView, type Turn } from "../../shared/api";
import { DURATION_MINUTES } from "../../shared/content";
import { ErrorBanner, MODE_LABEL, Markdown, Spinner } from "../components/ui";
import { useSession, type SaveState } from "./useSession";
import { DecisionDrawer } from "./DecisionDrawer";
import { RepoPanel } from "./RepoPanel";

const PHASE_LABEL: Record<string, string> = { frame: "Frame", explore: "Explore", decide: "Decide", adapt: "Adapt", investigate: "Investigate", fix: "Fix", verify: "Verify", debrief: "Debrief" };

export function SessionPage() {
  const { id = "new" } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const createParams = useMemo(() => (id === "new" ? params : undefined), [id, params]);
  const onCreated = useCallback((newId: string) => nav(`/session/${newId}`, { replace: true }), [nav]);
  const s = useSession(id, createParams, onCreated);
  const [leftTab, setLeftTab] = useState<"brief" | "facts" | "campaign">("brief");
  const [rightTab, setRightTab] = useState<"workspace" | "record" | "repo">("workspace");
  const [mobileTab, setMobileTab] = useState<"brief" | "chat" | "work">("chat");
  const [showWork, setShowWork] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const v = s.view;

  useEffect(() => {
    if (v?.state.repoDive) setRightTab("repo");
  }, [!!v?.state.repoDive]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (v && (v.state.status === "completed" || v.state.status === "reviewing")) nav(`/debrief/${v.state.id}`, { replace: true });
  }, [v?.state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const pause = async () => {
    if (v) await api.post(`/api/sessions/${v.state.id}/pause`).catch(() => undefined);
    nav("/");
  };
  const end = async () => {
    if (!v) return;
    await api.post(`/api/sessions/${v.state.id}/end`);
    nav(`/debrief/${v.state.id}?reflect=1`);
  };

  // Keyboard shortcuts (Alt+key avoids clashing with browser and OS shortcuts).
  const composerRef = useRef<ComposerHandle>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || !v || s.busy) return;
      const map: Record<string, () => void> = {
        KeyH: () => composerRef.current?.hint(),
        KeyE: () => composerRef.current?.explain(),
        KeyR: () => s.actions.checkpoint(),
        KeyD: () => setDrawer(true),
        KeyP: () => void pause(),
      };
      const fn = map[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!v)
    return (
      <div className="page">
        {s.error ? <ErrorBanner error={s.error} /> : <div className="row"><Spinner /> Preparing your session…</div>}
      </div>
    );

  const st = v.state;
  const debug = v.case.kind === "debugging" || v.case.kind === "repo_dive" || st.mode === "debugging";
  const phases = debug ? DEBUG_PHASES : DESIGN_PHASES;
  const phaseIdx = phases.indexOf(st.phase);

  return (
    <div className="session">
      <header className="sbar">
        <button className="btn ghost sm" onClick={pause} title="Pause and go home (Alt+P)">
          ← Home
        </button>
        <span className="title">{v.case.title}</span>
        <span className="chip">{MODE_LABEL[st.mode]}</span>
        {st.startedMode !== st.mode && <span className="chip info">switched from {MODE_LABEL[st.startedMode]}</span>}
        <nav className="phases" aria-label="Phase">
          {phases.map((p, i) => (
            <span key={p} className={i === phaseIdx ? "on" : i < phaseIdx ? "done" : ""}>
              {PHASE_LABEL[p]}
            </span>
          ))}
        </nav>
        <span style={{ flex: 1 }} />
        {st.timed && <Countdown state={st} />}
        {st.budget && <Budget budget={st.budget} />}
        <SaveIndicator save={s.save} onRetry={() => s.actions.reload()} />
        <button className="btn sm hide-mobile" onClick={() => setShowWork((x) => !x)} aria-pressed={showWork} title="Show workspace">
          Workspace
        </button>
        <SessionMenu
          canGuide={v.case.modes.includes("guided") && st.mode !== "guided"}
          onGuide={async () => {
            await api.post(`/api/sessions/${st.id}/mode`);
            s.actions.reload();
          }}
          onEnd={() => setConfirmEnd(true)}
        />
      </header>
      <div className="mobile-tabs" role="tablist">
        {(["brief", "chat", "work"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={mobileTab === t} onClick={() => setMobileTab(t)}>
            {t === "brief" ? "Brief" : t === "chat" ? "Chat" : "Work"}
          </button>
        ))}
      </div>
      <div className={`cols${showWork ? " show-work" : ""}`} data-tab={mobileTab}>
        <aside className="col side brief">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={leftTab === "brief"} onClick={() => setLeftTab("brief")}>
              Brief
            </button>
            <button role="tab" aria-selected={leftTab === "facts"} onClick={() => setLeftTab("facts")}>
              Known facts ({st.knownFacts.length})
            </button>
            {v.case.campaign && (
              <button role="tab" aria-selected={leftTab === "campaign"} onClick={() => setLeftTab("campaign")}>
                Campaign
              </button>
            )}
          </div>
          {leftTab === "brief" && <Markdown>{v.case.brief}</Markdown>}
          {leftTab === "facts" && <FactsPanel view={v} onChange={(state) => s.setView((x) => (x ? { ...x, state } : x))} />}
          {leftTab === "campaign" && <CampaignPanel view={v} />}
        </aside>

        <section className="col chat" aria-label="Conversation">
          <Stream view={v} streaming={s.streaming} busy={s.busy} onConfirm={(ok) => s.actions.investigation(ok)} />
          {s.error && (
            <div className="banner bad" style={{ margin: "0 16px 8px" }}>
              {s.error.message}{" "}
              {s.error.retryable && (
                <button className="btn sm" onClick={() => s.actions.retry()}>
                  Retry
                </button>
              )}
            </div>
          )}
          <Composer
            ref={composerRef}
            busy={s.busy}
            onSend={(t, a, c) => s.actions.send(t, a, c)}
            onReview={() => s.actions.checkpoint()}
            onCommit={() => setDrawer(true)}
            onPause={pause}
          />
        </section>

        <aside className="col side work">
          <div className="tabs" role="tablist">
            {st.repoDive && (
              <button role="tab" aria-selected={rightTab === "repo"} onClick={() => setRightTab("repo")}>
                Repo Dive
              </button>
            )}
            <button role="tab" aria-selected={rightTab === "workspace"} onClick={() => setRightTab("workspace")}>
              Workspace
            </button>
            <button role="tab" aria-selected={rightTab === "record"} onClick={() => setRightTab("record")}>
              Decision record
            </button>
            <button className="btn ghost sm" style={{ marginLeft: "auto" }} onClick={() => setShowWork(false)} aria-label="Close workspace">
              ✕
            </button>
          </div>
          {rightTab === "workspace" && <Workspace sessionId={st.id} initial={v.workspace} onSave={s.setSave} />}
          {rightTab === "record" && <RecordPanel view={v} onOpen={() => setDrawer(true)} />}
          {rightTab === "repo" && st.repoDive && <RepoPanel view={v} onUpdated={() => s.actions.reload()} />}
        </aside>
      </div>

      {drawer && (
        <DecisionDrawer
          view={v}
          onClose={() => setDrawer(false)}
          onCommit={async (fields, drafted) => {
            setDrawer(false);
            await s.actions.commit(fields, drafted);
          }}
        />
      )}
      {confirmEnd && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="End session">
          <div className="sheet stack">
            <h2 style={{ margin: 0 }}>End and get your debrief?</h2>
            <p className="muted" style={{ margin: 0 }}>
              The reviewer will look at the whole session. {st.decisionRecords.length ? "" : "You haven't committed a decision yet — that's fine, but the review will note it."}
            </p>
            <div className="row">
              <button className="btn primary" onClick={end}>
                End & debrief
              </button>
              <button className="btn" onClick={() => setConfirmEnd(false)}>
                Keep working
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SaveIndicator({ save, onRetry }: { save: SaveState; onRetry: () => void }) {
  if (save === "saving")
    return (
      <span className="save" aria-live="polite">
        <Spinner /> Saving…
      </span>
    );
  if (save === "failed")
    return (
      <span className="save bad" aria-live="assertive">
        ▲ Not saved —{" "}
        <button className="btn sm" onClick={onRetry}>
          Retry
        </button>
      </span>
    );
  return (
    <span className="save" aria-live="polite">
      ● Saved
    </span>
  );
}

function Budget({ budget }: { budget: NonNullable<SessionView["state"]["budget"]> }) {
  const left = budget.total - budget.spent;
  return (
    <span className="budget" title="Investigation budget remaining">
      Budget {left}/{budget.total} {budget.unit}
      <span className={`meter${left / budget.total < 0.25 ? " low" : ""}`}>
        <div style={{ width: `${(left / budget.total) * 100}%` }} />
      </span>
    </span>
  );
}

function Countdown({ state }: { state: SessionView["state"] }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const total = DURATION_MINUTES[state.duration].target * 60000;
  const live = state.status === "active" && state.lastResumedAt ? Math.min(now - new Date(state.lastResumedAt).getTime(), 5 * 60000) : 0;
  const left = Math.max(0, total - state.activeMs - live);
  const m = Math.floor(left / 60000);
  const sec = Math.floor((left % 60000) / 1000);
  return (
    <span className={`chip ${left < 5 * 60000 ? "warn" : ""}`} title="Time remaining in this timed attempt">
      ⏱ {m}:{String(sec).padStart(2, "0")}
    </span>
  );
}

function SessionMenu({ canGuide, onGuide, onEnd }: { canGuide: boolean; onGuide: () => void; onEnd: () => void }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      {canGuide && (
        <button className="btn sm" onClick={onGuide} title="Switch to guided mode — keeps your progress">
          Switch to guided
        </button>
      )}
      <button className="btn sm primary" onClick={onEnd}>
        End & debrief
      </button>
    </div>
  );
}

// ───────────────────────── conversation ─────────────────────────

function Stream({ view, streaming, busy, onConfirm }: { view: SessionView; streaming: string | null; busy: boolean; onConfirm: (ok: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [view.transcript.length, streaming]);
  const assisted = new Map(view.state.assistance.map((a) => [a.turn, a]));
  return (
    <div className="stream" ref={ref}>
      {view.transcript.map((t) => (
        <Message key={t.id} turn={t} view={view} assistedKind={assisted.get(t.id)?.kind} level={assisted.get(t.id)?.level} onConfirm={onConfirm} busy={busy} />
      ))}
      {streaming !== null && (
        <div className="msg staff">
          <div className="who">Staff Engineer</div>
          <div className="body">{streaming ? <Markdown>{streaming}</Markdown> : <Spinner />}</div>
        </div>
      )}
      {busy && streaming === null && view.transcript.at(-1)?.role === "learner" && (
        <div className="msg staff">
          <div className="body">
            <Spinner />
          </div>
        </div>
      )}
    </div>
  );
}

function Message({ turn: t, view, assistedKind, level, onConfirm, busy }: { turn: Turn; view: SessionView; assistedKind?: string; level?: number; onConfirm: (ok: boolean) => void; busy: boolean }) {
  const [expanded, setExpanded] = useState(false);
  if (t.role === "notice") return <div className="notice">{t.text}</div>;
  const long = t.text.length > 900;
  const body = <Markdown>{t.text}</Markdown>;
  switch (t.role) {
    case "learner":
      return (
        <div className="msg learner">
          <div className="who">
            {assistedKind === "hint" && <span className="chip info">Hint {level ?? ""} used</span>}
            {assistedKind === "explanation" && <span className="chip info">Explanation: {t.concept}</span>}
            You
          </div>
          <div className="body">{body}</div>
        </div>
      );
    case "staff":
      return (
        <div className="msg staff">
          <div className="who">{t.speaker ?? "Staff Engineer"}</div>
          <div className="body">{body}</div>
        </div>
      );
    case "evidence":
      return (
        <div className="msg evidence">
          <div className="who">
            <span className="chip info">Evidence · case data</span> {t.speaker}
          </div>
          <div className="body">
            <div className={long && !expanded ? "collapsible" : ""}>{body}</div>
            {long && (
              <button className="btn ghost sm" onClick={() => setExpanded((x) => !x)}>
                {expanded ? "Show less" : "Show all"}
              </button>
            )}
          </div>
        </div>
      );
    case "event":
      return (
        <div className="msg event">
          <div className="who">
            <span className="chip event">New information</span> {t.speaker}
          </div>
          <div className="body">{body}</div>
        </div>
      );
    case "checkpoint":
      return (
        <div className="msg checkpoint">
          <div className="who">Checkpoint {t.refs?.checkpoint}</div>
          <div className="body">{body}</div>
        </div>
      );
    case "decision":
      return (
        <div className="msg decision learner">
          <div className="who">
            <span className="chip accent">Decision committed</span>
          </div>
          <div className="body">
            <div className={!expanded ? "collapsible" : ""}>{body}</div>
            <button className="btn ghost sm" onClick={() => setExpanded((x) => !x)}>
              {expanded ? "Show less" : "Show all"}
            </button>
          </div>
        </div>
      );
    case "run":
      return (
        <div className="msg run">
          <div className="who">
            <span className="chip good">Executed</span> command run
          </div>
          <div className="body">{body}</div>
        </div>
      );
    case "proposal": {
      const pending = t.refs?.status === "pending" && view.pendingProposal;
      const p = view.pendingProposal;
      return (
        <div className="msg proposal">
          <div className="who">
            Proposed investigation {t.refs?.status !== "pending" && <span className="chip">{t.refs?.status}</span>}
          </div>
          <div className="body">
            {pending && p ? (
              <div className="stack" style={{ gap: 8 }}>
                <table className="tbl">
                  <tbody>
                    {p.items.map((i) => (
                      <tr key={i.id}>
                        <td>{i.title}</td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          {i.cost} {view.state.budget?.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="small">
                  Total <strong>{p.total}</strong> · Remaining after: <strong>{p.remainingAfter}</strong> / {view.state.budget?.total} {view.state.budget?.unit}
                  {p.remainingAfter < 0 && <span className="chip bad" style={{ marginLeft: 6 }}>over budget</span>}
                </div>
                <div className="row">
                  <button className="btn primary sm" disabled={busy || p.remainingAfter < 0} onClick={() => onConfirm(true)}>
                    Run investigation
                  </button>
                  <button className="btn sm" disabled={busy} onClick={() => onConfirm(false)}>
                    Change request
                  </button>
                </div>
              </div>
            ) : (
              body
            )}
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

interface ComposerHandle {
  hint: () => void;
  explain: () => void;
}

import { forwardRef, useImperativeHandle } from "react";

const Composer = forwardRef<ComposerHandle, { busy: boolean; onSend: (t: string, a: "none" | "hint" | "explain", c?: string) => void; onReview: () => void; onCommit: () => void; onPause: () => void }>(
  function Composer({ busy, onSend, onReview, onCommit, onPause }, ref) {
    const [text, setText] = useState("");
    const [explainOpen, setExplainOpen] = useState(false);
    const [concept, setConcept] = useState("");
    const ta = useRef<HTMLTextAreaElement>(null);
    const send = (action: "none" | "hint" | "explain" = "none", c?: string) => {
      if (busy) return;
      if (action === "none" && !text.trim()) return;
      onSend(text.trim(), action, c);
      setText("");
      setExplainOpen(false);
      setConcept("");
    };
    useImperativeHandle(ref, () => ({
      hint: () => send("hint"),
      explain: () => {
        const sel = window.getSelection()?.toString().trim();
        setConcept(sel || "");
        setExplainOpen(true);
      },
    }));
    useEffect(() => {
      if (!busy) ta.current?.focus();
    }, [busy]);
    return (
      <div className="composer">
        <div className="actions" role="toolbar" aria-label="Actions">
          <button className="btn sm" disabled={busy} onClick={() => send("hint")} title="Progressive hint, recorded as assistance">
            Hint <kbd>⌥H</kbd>
          </button>
          <button className="btn sm" disabled={busy} onClick={() => setExplainOpen((x) => !x)}>
            Explain concept <kbd>⌥E</kbd>
          </button>
          <button className="btn sm" disabled={busy} onClick={onReview} title="A private checkpoint review of your approach so far">
            Review my approach <kbd>⌥R</kbd>
          </button>
          <button className="btn sm primary" disabled={busy} onClick={onCommit}>
            Commit decision <kbd>⌥D</kbd>
          </button>
          <button className="btn sm ghost" onClick={onPause}>
            Pause <kbd>⌥P</kbd>
          </button>
        </div>
        {explainOpen && (
          <div className="row" style={{ marginBottom: 8 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="Explain what? e.g. token bucket vs sliding window"
              value={concept}
              autoFocus
              onChange={(e) => setConcept(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && concept.trim()) send("explain", concept.trim());
                if (e.key === "Escape") setExplainOpen(false);
              }}
            />
            <button className="btn sm" disabled={!concept.trim() || busy} onClick={() => send("explain", concept.trim())}>
              Explain
            </button>
          </div>
        )}
        <textarea
          ref={ta}
          aria-label="Your reply"
          placeholder={busy ? "The Staff Engineer is replying…" : "Type your reply… (Enter to send, Shift+Enter for a new line)"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
        />
      </div>
    );
  },
);

// ───────────────────────── side panels ─────────────────────────

const FACT_GROUPS: { kind: Fact["kind"]; label: string; icon: string }[] = [
  { kind: "supplied", label: "Supplied evidence", icon: "◆" },
  { kind: "constraint", label: "Constraints", icon: "▣" },
  { kind: "assumption", label: "Your assumptions", icon: "◇" },
  { kind: "open_question", label: "Open questions", icon: "?" },
  { kind: "decision", label: "Decisions", icon: "✓" },
];

function FactsPanel({ view, onChange }: { view: SessionView; onChange: (s: SessionView["state"]) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [newKind, setNewKind] = useState<Fact["kind"]>("assumption");
  const [newText, setNewText] = useState("");
  const sid = view.state.id;
  return (
    <div className="facts">
      <p className="muted small" style={{ margin: 0 }}>
        What's known so far, by source. Correct anything that's wrong — the Staff Engineer sees your corrections.
      </p>
      {FACT_GROUPS.map((g) => {
        const items = view.state.knownFacts.filter((f) => f.kind === g.kind);
        if (!items.length) return null;
        return (
          <div key={g.kind}>
            <div className="fact-group">{g.label}</div>
            {items.map((f) => (
              <div className="fact" key={f.id}>
                <span className="icon" aria-hidden>
                  {g.icon}
                </span>
                {editing === f.id ? (
                  <input
                    className="input"
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === "Enter" && draft.trim()) {
                        onChange(await api.patch(`/api/sessions/${sid}/facts/${f.id}`, { text: draft.trim() }));
                        setEditing(null);
                      }
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                ) : (
                  <span>
                    {f.text}{" "}
                    <span className="muted small">
                      {f.origin === "executed" ? "· executed" : f.origin === "case_data" ? "· case data" : ""} {f.sourceTurn && `· ${f.sourceTurn}`}
                      {f.editedByLearner ? " · edited" : ""}
                    </span>
                  </span>
                )}
                {f.kind !== "supplied" && editing !== f.id && (
                  <span className="ops">
                    <button
                      className="btn ghost sm"
                      aria-label="Edit"
                      onClick={() => {
                        setEditing(f.id);
                        setDraft(f.text);
                      }}
                    >
                      ✎
                    </button>
                    <button className="btn ghost sm" aria-label="Remove" onClick={async () => onChange(await api.del(`/api/sessions/${sid}/facts/${f.id}`))}>
                      ✕
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      })}
      {!view.state.knownFacts.length && <div className="empty small">Facts appear here as the conversation establishes them.</div>}
      <div className="fact-group">Add</div>
      <div className="row" style={{ gap: 6 }}>
        <select className="input" style={{ width: "auto" }} value={newKind} onChange={(e) => setNewKind(e.target.value as Fact["kind"])}>
          <option value="assumption">Assumption</option>
          <option value="open_question">Open question</option>
          <option value="constraint">Constraint</option>
        </select>
        <input
          className="input"
          style={{ flex: 1, minWidth: 120 }}
          value={newText}
          placeholder="e.g. peak is 3× average"
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={async (e) => {
            if (e.key === "Enter" && newText.trim()) {
              onChange(await api.post(`/api/sessions/${sid}/facts`, { kind: newKind, text: newText.trim() }));
              setNewText("");
            }
          }}
        />
      </div>
    </div>
  );
}

function CampaignPanel({ view }: { view: SessionView }) {
  const progress = useQuery({ queryKey: ["progress"], queryFn: () => api.get<import("../../shared/api").ProgressView>("/api/progress") });
  const camp = progress.data?.campaigns.find((c) => c.id === view.case.campaign?.id);
  return (
    <div className="stack small">
      <div>
        Episode {view.case.campaign?.episode} of the {view.case.campaign?.id} campaign.
      </div>
      {view.case.stakeholders.map((p) => (
        <div key={p.name}>
          <strong>
            {p.name} · {p.role}
          </strong>
          <div className="muted">{p.priority}</div>
        </div>
      ))}
      {camp ? (
        <table className="tbl">
          <tbody>
            {(
              [
                ["Engineering time", camp.commitments.engineeringTime],
                ["Operating cost", camp.commitments.operatingCost],
                ["Customer commitments", camp.commitments.customerCommitments],
                ["Maintenance", camp.commitments.maintenance],
                ["Unresolved risks", camp.commitments.risks],
              ] as const
            ).map(([k, vals]) => (
              <tr key={k}>
                <th>{k}</th>
                <td>{vals.length ? vals.join("; ") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="muted">Carried commitments appear after your first episode.</div>
      )}
    </div>
  );
}

function Workspace({ sessionId, initial, onSave }: { sessionId: string; initial: string; onSave: (s: SaveState) => void }) {
  const [text, setText] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setText(initial), [sessionId]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (t: string) => {
    setText(t);
    onSave("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      api
        .put(`/api/sessions/${sessionId}/workspace`, { text: t })
        .then(() => onSave("saved"))
        .catch(() => onSave("failed"));
    }, 700);
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="muted small">Notes, estimates, a sketch of the design. Markdown. The Staff Engineer sees changes with your next message.</span>
      <textarea className="workspace-editor" value={text} onChange={(e) => change(e.target.value)} placeholder={"## Estimates\n\n## Design\n\n## Risks"} aria-label="Workspace notes" />
    </div>
  );
}

function RecordPanel({ view, onOpen }: { view: SessionView; onOpen: () => void }) {
  const last = view.state.decisionRecords.at(-1);
  return (
    <div className="stack">
      {last ? (
        <>
          <div className="muted small">
            Version {last.version} · committed {new Date(last.at).toLocaleTimeString()}
          </div>
          {Object.entries(last.fields)
            .filter(([, v]) => v.trim())
            .map(([k, v]) => (
              <div key={k}>
                <div className="card-title" style={{ marginBottom: 2 }}>
                  {k.replace(/_/g, " ")}
                </div>
                <Markdown>{v}</Markdown>
              </div>
            ))}
          <button className="btn" onClick={onOpen}>
            Revise decision
          </button>
        </>
      ) : (
        <>
          <div className="empty small">No decision committed yet. When you're ready, commit one — it's what the stakeholders and the review respond to.</div>
          <button className="btn primary" onClick={onOpen}>
            Commit decision
          </button>
        </>
      )}
      <Link className="small" to={`/history/${view.state.id}`}>
        View full transcript
      </Link>
    </div>
  );
}
