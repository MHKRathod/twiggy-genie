import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";
import { getReferenceCoordinates } from "../apps/server/src/policy.js";
import type { User } from "../apps/server/src/types.js";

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

  it("adds the most recently selected cheapest result when the follow-up says add it", async () => {
    const { app, token } = await fixture();
    const first = await chat(app, token, "biryani");
    await chat(app, token, "show me the cheapest one", first.conversationId);
    const added = await chat(app, token, "add it to my cart", first.conversationId);
    expect(added.body).toContain('"tool":"add_to_cart"');
    const search = await request(app)
      .get("/api/restaurants/search")
      .query({ city: "Hyderabad", query: "biryani", diet: "nonveg" })
      .set("authorization", `Bearer ${token}`)
      .expect(200);
    const dishes = search.body.results.flatMap((entry: any) => entry.matchingDishes);
    const cheapest = [...dishes].sort((a, b) => a.price - b.price || b.rating - a.rating || a.id.localeCompare(b.id))[0];
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`).expect(200);
    expect(cart.body.cart.items[0].dishId).toBe(cheapest.id);
  });

  it("restores the latest authenticated conversation after a chat remount", async () => {
    const { app, token } = await fixture();
    const sent = await chat(app, token, "find dosa");
    const latest = await request(app).get("/api/conversations/latest").set("authorization", `Bearer ${token}`).expect(200);
    expect(latest.body.conversation.id).toBe(sent.conversationId);
    expect(latest.body.conversation.messages.map((message: any) => message.content)).toContain("find dosa");
    const other = (await request(app).post("/api/eval/token").send({ city: "Hyderabad", diet: "nonveg", allergens: [] })).body.token;
    await request(app)
      .get("/api/conversations/latest")
      .set("authorization", `Bearer ${other}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.conversation).toBeNull();
      });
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

  it("clarifies vague cravings and incomplete budget constraints", async () => {
    const { app, token } = await fixture();
    const surprise = await chat(app, token, "hungry, surprise me");
    expect(surprise.assistant).toContain("What would you like today");
    const incomplete = await chat(app, token, "biryani under");
    expect(incomplete.assistant).toContain("What budget should I use");
    expect(incomplete.body).not.toContain('"tool":"search_restaurants"');
  });

  it("requires explicit replacement for a cross-restaurant cart and rejects stale city coordinates", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const token = (await request(app).post("/api/eval/token").send({ city: "Bengaluru", diet: "veg", allergens: [], budget: 100000 })).body
      .token;
    const veg = store.dataset.dishes.filter((dish) => dish.veg_type === "veg");
    const first = veg[0];
    const second = veg.find((dish) => dish.restaurant_id !== first.restaurant_id)!;
    await request(app).post("/api/cart/items").set("authorization", `Bearer ${token}`).send({ dishId: first.id, quantity: 1 });
    const conflict = await request(app)
      .post("/api/cart/items")
      .set("authorization", `Bearer ${token}`)
      .send({ dishId: second.id, quantity: 1 });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("MULTI_RESTAURANT_CART");
    const replaced = await request(app)
      .post("/api/cart/items")
      .set("authorization", `Bearer ${token}`)
      .send({ dishId: second.id, quantity: 1, replaceCart: true });
    expect(replaced.status).toBe(201);
    expect(replaced.body.cart.items).toHaveLength(1);
    const stale = {
      id: "u",
      email: "u@example.com",
      passwordHash: "",
      city: "Bengaluru",
      diet: "veg",
      allergens: [],
      latitude: 28.6,
      longitude: 77.2,
      createdAt: new Date().toISOString(),
    } as User;
    expect(getReferenceCoordinates(stale)).toEqual([12.9716, 77.5946]);
  });
});
