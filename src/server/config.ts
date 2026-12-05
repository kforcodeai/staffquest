import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "../..");
export const CONTENT_DIR = path.join(ROOT, "content");
export const DATA_DIR = path.resolve(process.env.STAFFQUEST_DATA_DIR || path.join(ROOT, "data"));
export const PORT = Number(process.env.PORT || 8787);

export const MODELS = {
  staff: process.env.STAFFQUEST_MODEL_STAFF || "claude-opus-5-5",
  judge: process.env.STAFFQUEST_MODEL_JUDGE || "claude-opus-5-5",
  coordinator: process.env.STAFFQUEST_MODEL_COORDINATOR || "claude-opus-5-5",
};

function hasCredentials(): boolean {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return true;
  // `ant auth login` stores a profile the SDK reads automatically.
  return fs.existsSync(path.join(os.homedir(), ".config", "anthropic"));
}

export function providerMode(): "anthropic" | "scripted" {
  const forced = process.env.STAFFQUEST_PROVIDER;
  if (forced === "anthropic" || forced === "scripted") return forced;
  return hasCredentials() ? "anthropic" : "scripted";
}
