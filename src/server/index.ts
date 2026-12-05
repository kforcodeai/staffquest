import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { DATA_DIR, PORT, ROOT, providerMode } from "./config";
import { ContentRepo, ContentError } from "./content/repo";
import { AnthropicProvider } from "./llm/anthropic";
import { ScriptedProvider } from "./llm/scripted";
import { SessionService } from "./engine/session-service";
import { buildApp } from "./app";

let content: ContentRepo;
try {
  content = ContentRepo.load();
} catch (err) {
  if (err instanceof ContentError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}

const mode = providerMode();
const provider = mode === "anthropic" ? new AnthropicProvider() : new ScriptedProvider();
const svc = new SessionService(content, provider);
const app = buildApp(svc);

// Production: serve the built web app.
const webDist = path.join(ROOT, "dist", "web");
if (fs.existsSync(webDist)) {
  app.use("/*", serveStatic({ root: path.relative(process.cwd(), webDist) }));
  app.get("*", (c) => c.html(fs.readFileSync(path.join(webDist, "index.html"), "utf8")));
}

// Sessions left "reviewing" by a restart resume their review.
void svc.sessions.list().then((list) => {
  for (const s of list) if (s.finalReview === "pending") void svc.runFinalReview(s.id);
});

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`StaffQuest server on http://localhost:${PORT}`);
  console.log(`  provider: ${mode}${mode === "scripted" ? " (offline — set ANTHROPIC_API_KEY for real sessions)" : ""}`);
  console.log(`  cases: ${content.playableCases().length} playable · data: ${DATA_DIR}`);
});
