import { createApp } from "./app.js";
import { attachMcp } from "./mcp.js";
import { loadDataset } from "./data.js";
import { MemoryStore } from "./store.js";
import { MongoPersistenceAdapter } from "./mongo-persistence.js";

const port = Number(process.env.PORT ?? 3000);
const persistenceMode = process.env.PERSISTENCE ?? (process.env.NODE_ENV === "production" ? "mongodb" : "memory");
if (persistenceMode !== "memory" && persistenceMode !== "mongodb") throw new Error(`Unsupported PERSISTENCE mode: ${persistenceMode}`);

async function start() {
  const dataset = loadDataset();
  const store = new MemoryStore(dataset);
  if (persistenceMode === "mongodb") {
    if (!process.env.MONGODB_URI) throw new Error("PERSISTENCE=mongodb requires MONGODB_URI; refusing to fall back to MemoryStore.");
    const adapter = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
    await adapter.seed(dataset);
    await adapter.hydrate(store);
    store.persistence = adapter;
  }
  const app = createApp(store);
  attachMcp(app, store);
  app.listen(port, () => console.log(`Twiggy Genie Commerce API listening on http://localhost:${port} (${persistenceMode})`));
}

void start().catch((error) => {
  console.error("Twiggy Genie failed to start", error);
  process.exitCode = 1;
});
