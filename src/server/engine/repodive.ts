/**
 * Repo Dive runner (system design §9). Runs only commands declared by the case. Hidden
 * evaluator tests are overlaid onto a temporary copy; they never enter the learner tree.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "../config";
import type { CommandRun } from "../../shared/api";
import type { LoadedCase } from "../content/repo";

const OUTPUT_CAP = 64 * 1024;
const GIT_ENV = { GIT_AUTHOR_NAME: "StaffQuest", GIT_AUTHOR_EMAIL: "staffquest@localhost", GIT_COMMITTER_NAME: "StaffQuest", GIT_COMMITTER_EMAIL: "staffquest@localhost" };

export type RepoStep = CommandRun["step"];

function git(cwd: string, args: string[]) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...GIT_ENV } });
  return { ok: r.status === 0, out: (r.stdout ?? "") + (r.stderr ?? "") };
}

export function workspacePath(sessionId: string) {
  return path.join(DATA_DIR, "workspaces", sessionId, "repo");
}

export async function initWorkspace(sessionId: string, c: LoadedCase): Promise<string> {
  const dest = workspacePath(sessionId);
  if (existsSync(dest)) return dest;
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.cp(c.private.repoDir!, dest, { recursive: true });
  // Baseline commit so `git diff` is exactly the learner's patch.
  if (git(dest, ["init", "-q"]).ok) {
    git(dest, ["add", "-A"]);
    git(dest, ["commit", "-q", "-m", `StaffQuest baseline: ${c.meta.id} v${c.meta.version}`]);
  }
  return dest;
}

export function patchStat(ws: string): string {
  if (!existsSync(path.join(ws, ".git"))) return "";
  git(ws, ["add", "-A", "--intent-to-add"]);
  return git(ws, ["diff", "--stat"]).out.trim();
}

export function patchText(ws: string, cap = 20000): string {
  if (!existsSync(path.join(ws, ".git"))) return "";
  git(ws, ["add", "-A", "--intent-to-add"]);
  const d = git(ws, ["diff"]).out;
  return d.length > cap ? d.slice(0, cap) + "\n…(patch truncated)" : d;
}

export function runCommand(command: string, cwd: string, timeoutSeconds: number): Promise<{ exitCode: number | null; timedOut: boolean; durationMs: number; output: string }> {
  return new Promise((resolve) => {
    const start = Date.now();
    let output = "";
    let timedOut = false;
    const child = spawn(command, { cwd, shell: true, env: { ...process.env, CI: "1", FORCE_COLOR: "0", NO_COLOR: "1" } });
    const take = (b: Buffer) => {
      output += b.toString("utf8");
      if (output.length > OUTPUT_CAP * 2) output = output.slice(-OUTPUT_CAP);
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutSeconds * 1000);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, timedOut, durationMs: Date.now() - start, output: output.slice(-OUTPUT_CAP) });
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ exitCode: null, timedOut, durationMs: Date.now() - start, output: `${output}\n${err.message}` });
    });
  });
}

async function tempCopy(ws: string, overlay?: string): Promise<string> {
  const tmp = path.join(os.tmpdir(), `staffquest-check-${crypto.randomBytes(4).toString("hex")}`);
  await fs.cp(ws, tmp, { recursive: true, filter: (src) => !src.includes(`${path.sep}.git${path.sep}`) && !src.endsWith(`${path.sep}.git`) });
  if (overlay) await fs.cp(overlay, tmp, { recursive: true, force: true });
  return tmp;
}

/** node:test / TAP summary → learner-safe counts (hidden test names stay private). */
export function summarizeCounts(output: string): { pass?: number; fail?: number } {
  const pass = /(?:^|\n)#?\s*(?:ℹ\s*)?pass\s+(\d+)/i.exec(output)?.[1];
  const fail = /(?:^|\n)#?\s*(?:ℹ\s*)?fail\s+(\d+)/i.exec(output)?.[1];
  return { pass: pass ? Number(pass) : undefined, fail: fail ? Number(fail) : undefined };
}

export async function runStep(sessionId: string, c: LoadedCase, step: RepoStep): Promise<CommandRun> {
  const cfg = c.meta.repo_dive!;
  const ws = workspacePath(sessionId);
  const command = cfg[step];
  let cwd = ws;
  let tmp: string | undefined;
  if (step === "targeted" || step === "regression") {
    tmp = await tempCopy(ws, step === "targeted" ? c.private.evaluatorTestsDir : undefined);
    cwd = tmp;
  }
  try {
    const r = await runCommand(command, cwd, cfg.timeout_seconds);
    return {
      id: `run_${crypto.randomBytes(3).toString("hex")}`,
      step,
      command,
      exitCode: r.exitCode,
      timedOut: r.timedOut,
      durationMs: r.durationMs,
      output: r.output,
      at: new Date().toISOString(),
      patchStat: patchStat(ws),
      passed: r.exitCode === 0 && !r.timedOut,
    };
  } finally {
    if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  }
}

/** Learner-visible rendering of a run. Hidden targeted output is reduced to counts. */
export function learnerRunText(run: CommandRun): string {
  const status = run.timedOut ? "timed out" : `exit ${run.exitCode}`;
  const head = `\`${run.step === "targeted" ? "hidden targeted checks" : run.command}\` → **${status}** (${(run.durationMs / 1000).toFixed(1)} s)`;
  if (run.step === "targeted") {
    const c = summarizeCounts(run.output);
    const counts = c.pass !== undefined || c.fail !== undefined ? ` — ${c.pass ?? "?"} passed, ${c.fail ?? "?"} failed` : "";
    return `${head}${counts}\n\n_The hidden check output is kept for the review; only the counts are shown here._`;
  }
  const tail = run.output.split("\n").slice(-40).join("\n").slice(-4000);
  return `${head}\n\n\`\`\`text\n${tail}\n\`\`\``;
}
