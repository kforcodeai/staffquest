import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "../config";
import { appendJsonl, readJson, readJsonl, readText, writeJsonAtomic, writeTextAtomic, KeyedMutex } from "./fs";
import type { ChallengeRecord, Reflection, SessionState, Turn } from "../../shared/api";
import type { CheckpointReview, FinalReview } from "../../shared/review";
import type { ApiMessage } from "../llm/provider";

export interface StoredFinalReview {
  review: FinalReview;
  invalidFindingIds: string[];
  invalidReasons: Record<string, string>;
  at: string;
  caseVersion: number;
  rubricVersion: number;
  appliedAt?: string;
  challenges: ChallengeRecord[];
}

export const sessionLock = new KeyedMutex();

export class SessionStore {
  constructor(private root = path.join(DATA_DIR, "sessions")) {}

  dir(id: string) {
    if (!/^[a-z0-9_]+$/i.test(id)) throw Object.assign(new Error("bad session id"), { status: 400 });
    return path.join(this.root, id);
  }
  private f(id: string, name: string) {
    return path.join(this.dir(id), name);
  }

  async list(): Promise<SessionState[]> {
    let names: string[] = [];
    try {
      names = await fs.readdir(this.root);
    } catch {
      return [];
    }
    const out: SessionState[] = [];
    for (const n of names) {
      const s = await readJson<SessionState | null>(path.join(this.root, n, "session.json"), null);
      if (s) out.push(s);
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<SessionState> {
    const s = await readJson<SessionState | null>(this.f(id, "session.json"), null);
    if (!s) throw Object.assign(new Error(`Session ${id} not found`), { status: 404 });
    return s;
  }
  async save(s: SessionState) {
    s.updatedAt = new Date().toISOString();
    await writeJsonAtomic(this.f(s.id, "session.json"), s);
  }

  transcript(id: string) {
    return readJsonl<Turn>(this.f(id, "transcript.jsonl"));
  }
  appendTurn(id: string, turn: Turn) {
    return appendJsonl(this.f(id, "transcript.jsonl"), turn);
  }
  /** Turn corrections (e.g. proposal status) are appended; the latest line for an id wins. */
  async transcriptResolved(id: string): Promise<Turn[]> {
    const lines = await this.transcript(id);
    const byId = new Map<string, Turn>();
    const order: string[] = [];
    for (const t of lines) {
      if (!byId.has(t.id)) order.push(t.id);
      byId.set(t.id, t);
    }
    return order.map((i) => byId.get(i)!);
  }

  /** Exact API message history sent to the Staff Engineer (append-only). */
  apiHistory(id: string) {
    return readJsonl<ApiMessage>(this.f(id, "api.jsonl"));
  }
  appendApi(id: string, msg: ApiMessage) {
    return appendJsonl(this.f(id, "api.jsonl"), msg);
  }

  workspace(id: string) {
    return readText(this.f(id, "workspace.md"));
  }
  saveWorkspace(id: string, text: string) {
    return writeTextAtomic(this.f(id, "workspace.md"), text);
  }

  async checkpoints(id: string): Promise<{ n: number; review: CheckpointReview; at: string }[]> {
    const s = await this.get(id);
    const out = [];
    for (let n = 1; n <= s.checkpoints; n++) {
      const r = await readJson<{ review: CheckpointReview; at: string } | null>(this.f(id, `reviews/checkpoint-${n}.json`), null);
      if (r) out.push({ n, ...r });
    }
    return out;
  }
  saveCheckpoint(id: string, n: number, review: CheckpointReview) {
    return writeJsonAtomic(this.f(id, `reviews/checkpoint-${n}.json`), { review, at: new Date().toISOString() });
  }

  finalReview(id: string) {
    return readJson<StoredFinalReview | null>(this.f(id, "reviews/final.json"), null);
  }
  saveFinalReview(id: string, r: StoredFinalReview) {
    return writeJsonAtomic(this.f(id, "reviews/final.json"), r);
  }

  reflection(id: string) {
    return readJson<Reflection | null>(this.f(id, "reflection.json"), null);
  }
  saveReflection(id: string, r: Reflection) {
    return writeJsonAtomic(this.f(id, "reflection.json"), r);
  }
}
