import { useCallback, useEffect, useRef, useState } from "react";
import { api, postStream } from "../api";
import type { PublicCaseView, SessionView, SseEvent, Turn } from "../../shared/api";

export type SaveState = "saved" | "saving" | "failed";

/** Owns one session's live state: transcript, streaming reply, save status, and actions. */
export function useSession(id: string, createParams?: URLSearchParams, onCreated?: (id: string) => void) {
  const [view, setView] = useState<SessionView | null>(null);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [save, setSave] = useState<SaveState>("saved");
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const createdRef = useRef(false);
  const viewRef = useRef<SessionView | null>(null);
  viewRef.current = view;

  const reload = useCallback(async (sid: string) => {
    const v = await api.get<SessionView>(`/api/sessions/${sid}`);
    setView(v);
    return v;
  }, []);

  const onEvent = useCallback((e: SseEvent) => {
    switch (e.type) {
      case "delta":
        setStreaming((s) => (s ?? "") + e.text);
        break;
      case "turn":
        if (e.turn.role === "staff") setStreaming(null);
        setView((v) =>
          v
            ? {
                ...v,
                transcript: [
                  ...v.transcript.filter((t) => t.id !== e.turn.id && !(e.turn.role === "learner" && t.id.startsWith("pending-"))),
                  e.turn,
                ],
              }
            : v,
        );
        break;
      case "turn_update":
        setView((v) => (v ? { ...v, transcript: v.transcript.map((t) => (t.id === e.turn.id ? e.turn : t)) } : v));
        break;
      case "state":
        setView((v) => (v ? { ...v, state: e.state } : v));
        break;
      case "proposal":
        setView((v) => (v ? { ...v, pendingProposal: e.proposal } : v));
        break;
      case "saved":
        setSave("saved");
        break;
      case "save_failed":
        setSave("failed");
        break;
      case "error":
        setStreaming(null);
        setError({ message: e.message, retryable: e.retryable });
        break;
      case "done":
        setStreaming(null);
        break;
    }
  }, []);

  const stream = useCallback(
    async (url: string, body: unknown) => {
      setBusy(true);
      setError(null);
      setSave("saving");
      try {
        await postStream(url, body, onEvent);
      } catch (err) {
        setError({ message: (err as Error).message, retryable: true });
        setSave("failed");
      } finally {
        setBusy(false);
        setStreaming(null);
        const sid = viewRef.current?.state.id;
        if (sid) await reload(sid).catch(() => undefined);
      }
    },
    [onEvent, reload],
  );

  // Creation (/session/new?...) streams the opening message.
  useEffect(() => {
    if (id !== "new" || !createParams || createdRef.current) return;
    createdRef.current = true;
    const caseId = createParams.get("caseId")!;
    (async () => {
      const kase = await api.get<PublicCaseView>(`/api/cases/${caseId}`);
      setBusy(true);
      setSave("saving");
      let newId = "";
      try {
        await postStream(
          "/api/sessions",
          {
            caseId,
            mode: createParams.get("mode"),
            duration: createParams.get("duration"),
            timed: createParams.get("timed") === "true",
            budgeted: createParams.get("budgeted") === "true",
          },
          (e) => {
            if (e.type === "state" && !newId) {
              newId = e.state.id;
              setView({ state: e.state, case: kase, transcript: [], workspace: "", checkpointReviews: [] });
            }
            onEvent(e);
          },
        );
      } catch (err) {
        setError({ message: (err as Error).message, retryable: false });
      } finally {
        setBusy(false);
        if (newId) {
          await reload(newId);
          onCreated?.(newId);
        }
      }
    })();
  }, [id, createParams, onCreated, onEvent, reload]);

  useEffect(() => {
    if (id === "new") return;
    if (viewRef.current?.state.id === id) return;
    reload(id)
      .then((v) => {
        if (v.state.status === "paused") api.post(`/api/sessions/${id}/resume`).catch(() => undefined);
      })
      .catch((err) => setError({ message: (err as Error).message, retryable: false }));
  }, [id, reload]);

  const sid = view?.state.id;
  const actions = {
    send: (text: string, action: "none" | "hint" | "explain" = "none", concept?: string) => {
      // Optimistic learner bubble; replaced by the saved turn from the server.
      const temp: Turn = { id: `pending-${Date.now()}`, role: "learner", text: text || (action === "hint" ? "Could I have a hint?" : ""), at: new Date().toISOString(), action };
      setView((v) => (v ? { ...v, transcript: [...v.transcript, temp] } : v));
      return stream(`/api/sessions/${sid}/turns`, { text, action, concept }).then(() => undefined);
    },
    retry: () => stream(`/api/sessions/${sid}/retry`, {}),
    investigation: (confirm: boolean) => stream(`/api/sessions/${sid}/investigation`, { confirm }),
    commit: (fields: Record<string, string>, drafted: boolean) => stream(`/api/sessions/${sid}/decision`, { fields, drafted }),
    checkpoint: async () => {
      setBusy(true);
      setError(null);
      try {
        await api.post(`/api/sessions/${sid}/checkpoint`);
        await reload(sid!);
      } catch (err) {
        setError({ message: (err as Error).message, retryable: false });
      } finally {
        setBusy(false);
      }
    },
    reload: () => sid && reload(sid),
  };
  return { view, setView, streaming, busy, save, setSave, error, setError, actions };
}
