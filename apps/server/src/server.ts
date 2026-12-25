import express from "express";
import { createApp } from "./app.js";
import { attachMcp } from "./mcp.js";
import { loadDataset } from "./data.js";
import { MemoryStore } from "./store.js";
import { MongoPersistenceAdapter } from "./mongo-persistence.js";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { startOrderLifecycle } from "./order-lifecycle.js";

const port = Number(process.env.PORT ?? 3000);
const persistenceMode = process.env.PERSISTENCE ?? (process.env.NODE_ENV === "production" ? "mongodb" : "memory");
if (persistenceMode !== "memory" && persistenceMode !== "mongodb") throw new Error(`Unsupported PERSISTENCE mode: ${persistenceMode}`);
if (process.env.NODE_ENV === "production" && persistenceMode !== "mongodb")
  throw new Error("Production requires PERSISTENCE=mongodb; refusing memory fallback.");
if (process.env.NODE_ENV === "production" && process.env.LLM_PROVIDER !== "gemini")
  throw new Error("Production requires LLM_PROVIDER=gemini; refusing deterministic fallback.");

async function start() {
  const dataset = loadDataset();
  const store = new MemoryStore(dataset);
  let adapter: MongoPersistenceAdapter | undefined;
  if (persistenceMode === "mongodb") {
    if (!process.env.MONGODB_URI) throw new Error("PERSISTENCE=mongodb requires MONGODB_URI; refusing to fall back to MemoryStore.");
    adapter = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
    await adapter.seed(dataset);
    await adapter.hydrate(store);
    store.persistence = adapter;
  }
  const app = createApp(store);
  attachMcp(app, store);
  const webDistCandidates = [resolve(process.cwd(), "apps/web/dist"), resolve(process.cwd(), "dist/apps/web/dist")];
  const webDist = webDistCandidates.find((candidate) => existsSync(candidate));
  if (webDist) {
    app.use(express.static(webDist));
    app.use((req, res, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api") && req.path !== "/mcp" && req.path !== "/health")
        return res.sendFile(resolve(webDist, "index.html"));
      return next();
    });
  }
  const server = app.listen(port, "0.0.0.0", () =>
    console.log(`Twiggy Genie Commerce API listening on http://0.0.0.0:${port} (${persistenceMode})`),
  );
  const stopLifecycle = startOrderLifecycle(store);
  const shutdown = async () => {
    stopLifecycle();
    server.close();
    await adapter?.close();
  };
  process.once("SIGTERM", () => void shutdown());
  process.once("SIGINT", () => void shutdown());
}

void start().catch((error) => {
  console.error("Twiggy Genie failed to start", error);
  process.exitCode = 1;
});
