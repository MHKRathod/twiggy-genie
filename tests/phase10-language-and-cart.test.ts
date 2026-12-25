import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];
afterEach(async () => Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve())))));

async function fixture() {
  const store = new MemoryStore(loadDataset());
  const app = createApp(store);
  attachMcp(app, store);
  const server = app.listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const token = (await request(app).post("/api/eval/token").send({ city: "Hyderabad", diet: "nonveg", allergens: [], budget: 100000 })).body
    .token;
  return { app, token };
}

async function chat(app: ReturnType<typeof createApp>, token: string, message: string, conversationId?: string) {
  const response = await request(app)
    .post("/api/chat")
    .set("authorization", `Bearer ${token}`)
    .send({ message, ...(conversationId ? { conversationId } : {}) });
  const body = response.text;
  const done = body.match(/event: done\ndata: (.+)/)?.[1];
  const assistant = body.match(/event: assistant_message\ndata: (.+)/)?.[1];
  return {
    body,
    conversationId: done ? JSON.parse(done).conversationId : undefined,
    assistant: assistant ? JSON.parse(assistant).content : "",
  };
}

describe("Phase 10 language and cart regressions", () => {
  it("finds typoed dish requests and supports result-set follow-ups", async () => {
    const { app, token } = await fixture();
    const first = await chat(app, token, "i wnat biryani");
    expect(first.body).toContain('"tool":"search_restaurants"');
    expect(first.assistant.toLowerCase()).toContain("biryani");
    const all = await chat(app, token, "show me all options", first.conversationId);
    expect(all.assistant).toContain("matching options");
    const cheapest = await chat(app, token, "show me the cheapest one", first.conversationId);
    expect(cheapest.assistant).toContain("most affordable");
  });

  it("removes one unit without deleting a multi-unit cart line", async () => {
    const { app, token } = await fixture();
    const first = await chat(app, token, "biryani");
    await chat(app, token, "add the first one", first.conversationId);
    await chat(app, token, "make it two", first.conversationId);
    const removed = await chat(app, token, "remove one", first.conversationId);
    expect(removed.body).toContain('"operation":"remove"');
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items[0].quantity).toBe(1);
  });
});
