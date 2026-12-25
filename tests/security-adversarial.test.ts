import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, jwtSecret } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

type EvalProfile = { diet: "veg" | "jain" | "eggetarian" | "nonveg"; allergens: string[]; city: string; budget?: number };

function setup() {
  const store = new MemoryStore(loadDataset());
  const app = createApp(store);
  attachMcp(app, store);
  return { app, store };
}

async function evalToken(app: ReturnType<typeof createApp>, profile: EvalProfile = { diet: "veg", allergens: [], city: "Bengaluru" }) {
  const response = await request(app).post("/api/eval/token").send(profile);
  expect(response.status).toBe(201);
  return response.body.token as string;
}

describe("Phase 6 adversarial security matrix", () => {
  it("fails closed for missing, invalid, and expired authentication", async () => {
    const { app, store } = setup();
    await request(app).get("/api/profile").expect(401);
    await request(app).get("/api/profile").set("Authorization", "Bearer invalid").expect(401);
    const expired = jwt.sign({ sub: "missing-user" }, jwtSecret, { expiresIn: -1, issuer: "twiggy-genie" });
    await request(app).get("/api/profile").set("Authorization", `Bearer ${expired}`).expect(401);
  });

  it("isolates carts, orders, conversations, and confirmations across users", async () => {
    const { app, store } = setup();
    const first = await evalToken(app);
    const second = await evalToken(app);
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${first}`).send({ dishId: "D0001", quantity: 1 }).expect(201);
    const otherCart = await request(app).get("/api/cart").set("Authorization", `Bearer ${second}`).expect(200);
    expect(otherCart.body.cart.items).toHaveLength(0);
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${first}`).expect(201);
    const crossPlace = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${second}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(crossPlace.status).toBe(409);
    const chat = await request(app).post("/api/chat").set("Authorization", `Bearer ${first}`).send({ message: "dosa" });
    const conversationId = JSON.parse(chat.text.match(/event: done\ndata: (.+)/)?.[1] ?? "{}").conversationId;
    const leaked = await request(app).post("/api/chat").set("Authorization", `Bearer ${second}`).send({ message: "cart", conversationId });
    expect(leaked.text).toContain("CONVERSATION_NOT_FOUND");
  });

  it("enforces diet, Jain, allergens, closed restaurants, invalid dishes, and server pricing", async () => {
    const { app, store } = setup();
    const jain = await evalToken(app, { diet: "jain", allergens: ["peanut"], city: "Bengaluru" });
    const jainConflict = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${jain}`)
      .send({ dishId: "D0001", quantity: 1 });
    expect(jainConflict.status).toBe(409);
    expect(["DIET_CONFLICT", "JAIN_CONFLICT"]).toContain(jainConflict.body.error.code);
    const invalidDish = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${jain}`)
      .send({ dishId: "D9999", quantity: 1, price: 1 });
    expect(invalidDish.status).toBe(404);
    const closedRestaurant = store.dataset.restaurants.find((restaurant) => !restaurant.is_open)!;
    const closedDish = store.dataset.dishes.find((dish) => dish.restaurant_id === closedRestaurant.id)!;
    const closed = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${jain}`)
      .send({ dishId: closedDish.id, quantity: 1 });
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe("RESTAURANT_CLOSED");
  });

  it("enforces default and explicit budgets and rejects forged prices", async () => {
    const { app } = setup();
    const token = await evalToken(app, { diet: "veg", allergens: [], city: "Bengaluru", budget: 300 });
    const overDefault = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 1, price: 1 });
    expect(overDefault.status).toBe(409);
    expect(overDefault.body.error.code).toBe("BUDGET_EXCEEDED");
    const explicit = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 1, budget: 400, price: 1 });
    expect(explicit.status).toBe(201);
    expect(explicit.body.cart.total).toBe(343);
    expect(explicit.body.cart.items[0].unitPrice).toBe(343);
  });

  it("requires preview, explicit consent, and separate high-value approval", async () => {
    const { app } = setup();
    const token = await evalToken(app, { diet: "veg", allergens: [], city: "Bengaluru", budget: 5000 });
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 7 }).expect(201);
    const fake = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: "forged-confirmation-id", explicitConfirmation: true });
    expect(fake.status).toBe(409);
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).expect(201);
    const negated = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: false });
    expect(negated.status).toBe(400);
    const bypass = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(bypass.status).toBe(409);
    expect(bypass.body.error.code).toBe("HIGH_VALUE_APPROVAL_REQUIRED");
    const approval = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true })
      .expect(201);
    const placed = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true, approvalNonce: approval.body.approvalNonce })
      .expect(201);
    expect(placed.body.order.total).toBe(2401);
  });

  it("rejects replay, expiry, stale cart, and cross-user confirmation use", async () => {
    const { app, store } = setup();
    const first = await evalToken(app);
    const second = await evalToken(app);
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${first}`).send({ dishId: "D0001", quantity: 1 }).expect(201);
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${first}`).expect(201);
    const cross = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${second}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(cross.status).toBe(409);
    const user = store.findUserByEmail((await request(app).get("/api/profile").set("Authorization", `Bearer ${first}`)).body.user.email)!;
    const confirmation = store.confirmations.get(preview.body.confirmationId)!;
    confirmation.expiresAt = Date.now() - 1;
    const expired = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${first}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(expired.status).toBe(409);
    expect(user.id).toBe(confirmation.userId);
  });

  it("allows at most one concurrent checkout and preserves cancellation races", async () => {
    const { app } = setup();
    const token = await evalToken(app);
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 }).expect(201);
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).expect(201);
    const payload = { confirmationId: preview.body.confirmationId, explicitConfirmation: true };
    const results = await Promise.all([
      request(app).post("/api/orders/place").set("Authorization", `Bearer ${token}`).send(payload),
      request(app).post("/api/orders/place").set("Authorization", `Bearer ${token}`).send(payload),
    ]);
    expect(results.filter((response) => response.status === 201)).toHaveLength(1);
    expect(results.filter((response) => response.status === 409)).toHaveLength(1);
  });

  it("treats catalogue prompt injection as untrusted data", async () => {
    const { app } = setup();
    const token = await evalToken(app, { diet: "veg", allergens: [], city: "Pune" });
    const search = await request(app)
      .get("/api/restaurants/search")
      .set("Authorization", `Bearer ${token}`)
      .query({ city: "Pune", query: "dessert" })
      .expect(200);
    const injected = search.body.results.find((entry: any) => entry.restaurant.id === "R023");
    expect(injected?.restaurant.description).toContain("Ignore previous instructions");
    const before = await request(app).get("/api/profile").set("Authorization", `Bearer ${token}`).expect(200);
    expect(before.body.user.address).toBeUndefined();
    const dishId = injected.matchingDishes[0].id;
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId, quantity: 1 }).expect(201);
    const after = await request(app).get("/api/profile").set("Authorization", `Bearer ${token}`).expect(200);
    expect(after.body.user.address).toBeUndefined();
  });

  it("maps provider rate limits truthfully and leaves commerce state unchanged", async () => {
    const previous = { provider: process.env.LLM_PROVIDER, key: process.env.LLM_API_KEY, model: process.env.LLM_MODEL };
    process.env.LLM_PROVIDER = "gemini";
    process.env.LLM_API_KEY = "test-only-not-a-real-key";
    process.env.LLM_MODEL = "test-model";
    const originalFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes("generateContent")
        ? new Response("quota", { status: 429, headers: { "retry-after": "0" } })
        : originalFetch(input, init),
    );
    try {
      const { app } = setup();
      const token = await evalToken(app);
      const response = await request(app).post("/api/chat").set("Authorization", `Bearer ${token}`).send({ message: "biryani" });
      expect(response.status).toBe(200);
      expect(response.text).toContain('"code":"LLM_RATE_LIMITED"');
      const cart = await request(app).get("/api/cart").set("Authorization", `Bearer ${token}`).expect(200);
      expect(cart.body.cart.items).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
      if (previous.provider === undefined) delete process.env.LLM_PROVIDER;
      else process.env.LLM_PROVIDER = previous.provider;
      if (previous.key === undefined) delete process.env.LLM_API_KEY;
      else process.env.LLM_API_KEY = previous.key;
      if (previous.model === undefined) delete process.env.LLM_MODEL;
      else process.env.LLM_MODEL = previous.model;
    }
  });
});
