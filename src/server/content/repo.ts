/**
 * ContentRepo: loads and validates everything under content/, and is the single place
 * where a case is split into its learner-safe (public) and private parts.
 */
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { z } from "zod";
import { CONTENT_DIR } from "../config";
import {
  AchievementsSchema,
  CaseMetaSchema,
  EventsSchema,
  EvidenceSchema,
  ResourcesSchema,
  RubricSchema,
  TopicMapSchema,
  type Achievement,
  type CaseEvent,
  type CaseMeta,
  type EvidenceItem,
  type Resource,
  type Rubric,
  type Topic,
  type TopicMap,
} from "../../shared/content";
import type { PublicCaseView } from "../../shared/api";

export interface PrivateCase {
  interviewer: string;
  evaluator: string;
  evidence: { items: EvidenceItem[]; unavailable: { what: string; reply: string }[] };
  events: { default_event?: string; events: CaseEvent[] };
  repoDir?: string;
  evaluatorTestsDir?: string;
  referencePatch?: string;
}

export interface LoadedCase {
  meta: CaseMeta;
  brief: string;
  dir: string;
  private: PrivateCase;
}

export interface Prompts {
  staffEngineer: string;
  judge: string;
  coordinator: string;
}

export class ContentError extends Error {
  constructor(public problems: string[]) {
    super(`Content validation failed:\n- ${problems.join("\n- ")}`);
  }
}

function readYaml<T>(file: string, schema: z.ZodType<T>, problems: string[]): T | undefined {
  if (!fs.existsSync(file)) {
    problems.push(`missing ${path.relative(CONTENT_DIR, file)}`);
    return undefined;
  }
  let raw: unknown;
  try {
    raw = YAML.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    problems.push(`${path.relative(CONTENT_DIR, file)}: YAML parse error: ${(err as Error).message}`);
    return undefined;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      problems.push(`${path.relative(CONTENT_DIR, file)}: ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    return undefined;
  }
  return parsed.data;
}

function readText(file: string, problems: string[], required = true): string {
  if (!fs.existsSync(file)) {
    if (required) problems.push(`missing ${path.relative(CONTENT_DIR, file)}`);
    return "";
  }
  return fs.readFileSync(file, "utf8");
}

export function loadCaseDir(dir: string, problems: string[], checkDirName = true): LoadedCase | undefined {
  const before = problems.length;
  const meta = readYaml(path.join(dir, "case.yaml"), CaseMetaSchema, problems);
  const brief = readText(path.join(dir, "brief.md"), problems);
  const priv = path.join(dir, "private");
  const interviewer = readText(path.join(priv, "interviewer.md"), problems);
  const evaluator = readText(path.join(priv, "evaluator.md"), problems);
  const evidence = readYaml(path.join(priv, "evidence.yaml"), EvidenceSchema, problems);
  const events = fs.existsSync(path.join(priv, "events.yaml"))
    ? readYaml(path.join(priv, "events.yaml"), EventsSchema, problems)
    : { events: [] };
  if (!meta || !evidence || !events || problems.length > before) return undefined;

  const where = path.relative(CONTENT_DIR, dir);
  if (checkDirName && path.basename(dir) !== meta.id) problems.push(`${where}: directory name must equal case id "${meta.id}"`);
  const evIds = new Set<string>();
  for (const item of evidence.items) {
    if (evIds.has(item.id)) problems.push(`${where}: duplicate evidence id ${item.id}`);
    evIds.add(item.id);
  }
  const eventIds = new Set(events.events.map((e) => e.id));
  if (events.default_event && !eventIds.has(events.default_event)) {
    problems.push(`${where}: default_event ${events.default_event} is not defined`);
  }
  if (meta.budget && !evidence.items.some((i) => i.cost > 0)) {
    problems.push(`${where}: case declares a budget but no evidence item has a cost`);
  }

  const loaded: LoadedCase = {
    meta,
    brief,
    dir,
    private: { interviewer, evaluator, evidence, events },
  };
  if (meta.kind === "repo_dive") {
    if (!meta.repo_dive) problems.push(`${where}: repo_dive case needs a repo_dive config`);
    const repoDir = path.join(dir, "repo");
    const testsDir = path.join(priv, "evaluator-tests");
    const patch = path.join(priv, "reference.patch");
    if (!fs.existsSync(repoDir)) problems.push(`${where}: missing repo/`);
    if (!fs.existsSync(testsDir)) problems.push(`${where}: missing private/evaluator-tests/`);
    if (!fs.existsSync(patch)) problems.push(`${where}: missing private/reference.patch`);
    loaded.private.repoDir = repoDir;
    loaded.private.evaluatorTestsDir = testsDir;
    loaded.private.referencePatch = patch;
  }
  return loaded;
}

export class ContentRepo {
  topicMap!: TopicMap;
  topics = new Map<string, Topic & { domainId: string; domainName: string }>();
  resources = new Map<string, Resource>();
  rubric!: Rubric;
  achievements = new Map<string, Achievement>();
  cases = new Map<string, LoadedCase>();
  prompts!: Prompts;

  static load(root = CONTENT_DIR): ContentRepo {
    const repo = new ContentRepo();
    const problems: string[] = [];
    const topicMap = readYaml(path.join(root, "topics.yaml"), TopicMapSchema, problems);
    const resources = readYaml(path.join(root, "resources.yaml"), ResourcesSchema, problems);
    const rubric = readYaml(path.join(root, "rubric.yaml"), RubricSchema, problems);
    const achievements = readYaml(path.join(root, "achievements.yaml"), AchievementsSchema, problems);
    repo.prompts = {
      staffEngineer: readText(path.join(root, "prompts", "staff-engineer.md"), problems),
      judge: readText(path.join(root, "prompts", "judge.md"), problems),
      coordinator: readText(path.join(root, "prompts", "coordinator.md"), problems),
    };
    if (topicMap) {
      repo.topicMap = topicMap;
      for (const d of topicMap.domains)
        for (const t of d.topics) {
          if (repo.topics.has(t.id)) problems.push(`topics.yaml: duplicate topic id ${t.id}`);
          repo.topics.set(t.id, { ...t, domainId: d.id, domainName: d.name });
        }
    }
    resources?.resources.forEach((r) => repo.resources.set(r.id, r));
    if (rubric) repo.rubric = rubric;
    achievements?.achievements.forEach((a) => repo.achievements.set(a.id, a));

    for (const t of repo.topics.values()) {
      for (const p of t.prerequisites) if (!repo.topics.has(p)) problems.push(`topics.yaml: ${t.id} prerequisite ${p} unknown`);
      for (const r of t.resources) if (!repo.resources.has(r)) problems.push(`topics.yaml: ${t.id} resource ${r} unknown`);
    }

    const casesDir = path.join(root, "cases");
    if (fs.existsSync(casesDir)) {
      for (const name of fs.readdirSync(casesDir).sort()) {
        const dir = path.join(casesDir, name);
        if (!fs.statSync(dir).isDirectory()) continue;
        const c = loadCaseDir(dir, problems);
        if (!c) continue;
        for (const t of c.meta.topics)
          if (!repo.topics.has(t.id)) problems.push(`cases/${name}: unknown topic id ${t.id}`);
        repo.cases.set(c.meta.id, c);
      }
    }
    if (problems.length) throw new ContentError(problems);
    return repo;
  }

  playableCases(): LoadedCase[] {
    return [...this.cases.values()].filter((c) => !c.meta.calibration_only);
  }

  getCase(id: string): LoadedCase {
    const c = this.cases.get(id);
    if (!c) throw Object.assign(new Error(`Unknown case ${id}`), { status: 404 });
    return c;
  }

  topicName(id: string) {
    return this.topics.get(id)?.name ?? id;
  }

  /** The ONLY serializer for case data that reaches the learner surface. */
  toPublicCase(c: LoadedCase): PublicCaseView {
    const m = c.meta;
    return {
      id: m.id,
      version: m.version,
      title: m.title,
      summary: m.summary,
      kind: m.kind,
      family: m.family,
      modes: m.modes,
      durations: m.durations,
      topics: m.topics.filter((t) => !t.hidden).map((t) => ({ id: t.id, name: this.topicName(t.id), depth_target: t.depth_target })),
      learning_objectives: m.learning_objectives,
      stakeholders: m.stakeholders,
      budget: m.budget,
      campaign: m.campaign,
      repoDive: m.repo_dive ? { language: m.repo_dive.language, setup: m.repo_dive.setup, reproduce: m.repo_dive.reproduce } : undefined,
      brief: c.brief,
    };
  }

  evidenceItem(c: LoadedCase, id: string) {
    return c.private.evidence.items.find((i) => i.id === id);
  }
}
