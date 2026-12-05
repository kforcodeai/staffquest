import path from "node:path";
import { DATA_DIR } from "../config";
import { readJson, writeJsonAtomic, writeTextAtomic, KeyedMutex } from "./fs";
import type { Journal, LearnerProfile, WorkDecision } from "../../shared/api";
import fs from "node:fs/promises";

export const emptyJournal = (): Journal => ({
  version: 1,
  topics: {},
  gaps: [],
  strengths: [],
  playbook: [],
  achievements: [],
  campaigns: {},
  resources: [],
  exposure: {},
  appliedReviews: [],
  sessionsLog: [],
});

export const journalLock = new KeyedMutex();

export class LearnerStore {
  constructor(private root = DATA_DIR) {}

  learner() {
    return readJson<LearnerProfile | null>(path.join(this.root, "learner.json"), null);
  }
  saveLearner(p: LearnerProfile) {
    return writeJsonAtomic(path.join(this.root, "learner.json"), p);
  }

  async journal(): Promise<Journal> {
    return { ...emptyJournal(), ...(await readJson<Partial<Journal>>(path.join(this.root, "journal.json"), {})) };
  }
  async saveJournal(j: Journal, markdown: string) {
    await writeJsonAtomic(path.join(this.root, "journal.json"), j);
    await writeTextAtomic(path.join(this.root, "learning-journal.md"), markdown);
  }
  /** Read-modify-write under one lock so concurrent updates never lose writes. */
  updateJournal(fn: (j: Journal) => void | Promise<void>, render: (j: Journal) => string) {
    return journalLock.run("journal", async () => {
      const j = await this.journal();
      await fn(j);
      await this.saveJournal(j, render(j));
      return j;
    });
  }

  async workDecisions(): Promise<WorkDecision[]> {
    const dir = path.join(this.root, "work-decisions");
    let names: string[] = [];
    try {
      names = await fs.readdir(dir);
    } catch {
      return [];
    }
    const out: WorkDecision[] = [];
    for (const n of names.filter((x) => x.endsWith(".json"))) {
      const w = await readJson<WorkDecision | null>(path.join(dir, n), null);
      if (w) out.push(w);
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  saveWorkDecision(w: WorkDecision) {
    if (!/^[a-z0-9_]+$/i.test(w.id)) throw Object.assign(new Error("bad id"), { status: 400 });
    return writeJsonAtomic(path.join(this.root, "work-decisions", `${w.id}.json`), w);
  }
}
